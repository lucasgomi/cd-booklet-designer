// Piezas que comparten el espacio «Imprimir» y el asistente de pegatinas:
// páginas a escala, mapa de la hoja y comprobaciones antes de imprimir.
import { locale, tr } from './i18n.js';
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { buildPages, printOptions } from '../print/pages.js';
import { getPref } from './prefs.js';
import { verticalOverflow } from '../shared/render.js';
import { photoFrames } from '../shared/photo-view.js';
import { layerLabel } from '../shared/layers.js';
import { MIN_PT, checkContrast, checkLayers, checkPaper, checkSheet, sortChecks } from '../shared/preflight.js';
import { store } from './store.js';
import { sheetConfig, setSheet, printer } from './printing.js';
import { hasScale, isCalibrated } from '../shared/printers.js';
import { designLayer } from './design-pics.js';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Páginas del trabajo a escala dentro de `host`. Devuelve { setZoom, pages }.
 * zoom: 'fit' o un número (1 = tamaño real). `overlay(page)` puede devolver
 * un elemento que se pone encima, en milímetros.
 */
export function pageView(host, { overlay = null, onChange = null } = {}) {
  let zoom = 'fit';
  let frames = [];
  let turn = 0;
  const scale = () => {
    if (!frames.length || !host.clientWidth) return;
    const { page } = frames[0];
    const w = page.offsetWidth;
    const hh = page.offsetHeight;
    const pad = 48;
    const k = zoom === 'fit' ? Math.min((host.clientWidth - pad) / w, frames.length > 1 ? (host.clientWidth - pad) / w : (host.clientHeight - pad) / hh, 1.4) : zoom;
    for (const f of frames) {
      f.page.style.transform = `scale(${k})`;
      f.box.style.width = `${w * k}px`;
      f.box.style.height = `${hh * k}px`;
    }
    onChange?.(Math.round(k * 100));
  };
  let seen = false;
  new ResizeObserver(() => {
    // Al aparecer se ajusta ya: un fotograma después se vería la hoja sin reducir.
    if (host.clientWidth && !seen) scale(); else requestAnimationFrame(scale);
    seen = !!host.clientWidth;
  }).observe(host);
  return {
    async show(payload) {
      turn += 1;
      const mine = turn;
      // Se monta aparte y a la vista del navegador (hay que medir), pero fuera de pantalla.
      const work = h('div', { class: 'print-work', 'aria-hidden': 'true' });
      host.appendChild(work);
      try {
        const pages = await buildPages(work, payload, payload.state);
        if (mine !== turn) return null;
        host.replaceChildren();
        frames = pages.map((page, i) => {
          page.style.transformOrigin = '0 0';
          page.setAttribute('aria-hidden', 'true');
          const over = overlay?.(page, i);
          if (over) page.appendChild(over);
          const box = h('div', { class: 'print-sheet' }, page);
          host.appendChild(h('figure', { class: 'print-fig' }, box, h('figcaption', { text: page.dataset.label || '' })));
          return { box, page };
        });
        scale();
        return pages;
      } finally {
        work.remove();
      }
    },
    setZoom(z) { zoom = z; scale(); },
  };
}

/** Coloca un <svg> en milímetros con los huecos de la hoja, para tocarlos. */
export function sheetMap({ over = false, onChange = null } = {}) {
  const wrap = h('div', { class: `label-map-host${over ? ' over' : ''}` });
  const draw = () => {
    const sheet = sheetConfig();
    const { w, h: hh } = sheet.page;
    const used = sheet.used || [];
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    svg.setAttribute('class', `label-map${over ? ' over' : ''}`);
    const add = (tag, attrs, parent = svg, text = null) => {
      const e = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (text != null) e.textContent = text;
      parent.appendChild(e);
      return e;
    };
    if (!over) {
      add('rect', { x: 0.4, y: 0.4, width: w - 0.8, height: hh - 0.8, class: 'page' });
      // Centrado o, si ahí hay una pegatina (la hoja en zigzag), en la mitad libre.
      const x = sheet.slots.some((s) => s.x > w / 2 + 10 && s.y < hh / 3) ? w * 0.24 : w / 2;
      add('text', { x, y: 9, 'text-anchor': 'middle', class: 'arrow' }, svg, '▲ ARRIBA');
    }
    sheet.slots.forEach((s, i) => {
      const on = sheet.selected.includes(i);
      const gone = used.includes(i);
      const state = gone ? 'ya usada' : on ? 'se imprime' : 'libre';
      const g = add('g', { class: `slot${on ? ' on' : ''}${gone ? ' used' : ''}`, 'data-slot': i, role: 'button', tabindex: 0, 'aria-pressed': String(on), 'aria-label': `Pegatina ${i + 1}: ${state}` });
      add('circle', { cx: s.x, cy: s.y, r: sheet.diameter / 2 }, g);
      add('circle', { cx: s.x, cy: s.y, r: Math.max(5, sheet.hole / 2), class: 'hole' }, g);
      add('text', { x: s.x, y: s.y + 4, 'text-anchor': 'middle', class: 'n' }, g, String(i + 1));
      add('text', { x: s.x, y: s.y + Math.max(5, sheet.hole / 2) + 14, 'text-anchor': 'middle', class: 'st' }, g, gone ? 'usada' : on ? 'se imprime' : 'libre');
      const flip = () => {
        if (gone) {
          setSheet({ used: used.filter((x) => x !== i) });
          toast(`La pegatina ${i + 1} vuelve a estar disponible.`);
        } else {
          setSheet({ selected: on ? sheet.selected.filter((x) => x !== i) : [...sheet.selected, i].sort((a, b) => a - b) });
        }
        draw();
        wrap.querySelector(`[data-slot="${i}"]`)?.focus({ preventScroll: true });
        onChange?.();
      };
      g.addEventListener('click', flip);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    });
    // Encima, el diseño de verdad en las elegidas (en «Imprimir» ya está debajo, en la hoja).
    if (over) wrap.replaceChildren(svg);
    else wrap.replaceChildren(h('div', { class: 'label-map-box', style: { aspectRatio: `${w} / ${hh}`, width: `min(100%, 300px, ${((52 * w) / hh).toFixed(1)}vh)` } }, svg, designLayer(sheet, w, (x, y) => [x, y])));
  };
  draw();
  wrap.redraw = draw;
  return wrap;
}

// ------------------------------------------------------- comprobaciones

const pixels = new Map();
async function imageSize(id) {
  const src = store.assets[id];
  if (!pixels.has(src)) {
    pixels.set(src, new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => resolve(null);
      im.src = src;
    }));
  }
  return pixels.get(src);
}

const PX_MM = 96 / 25.4;
/** Las fotos de estas páginas que salen a menos puntos por pulgada, medidas donde se pintan. */
async function checkPhotos(state, pages) {
  const names = new Map();
  const put = (id, name) => { if (id && store.assets[id] && !names.has(id)) names.set(id, name); };
  put(state.images.cover, 'La portada');
  put(state.images.background, 'La imagen de fondo');
  put(state.label?.image, 'La imagen de la pegatina');
  for (const id of state.images.photos || []) put(id, 'Una foto');
  for (const s of state.images.stickers) put(s.asset, 'Una imagen añadida');
  for (const l of state.layers || []) put(l.asset, `La imagen «${layerLabel(l)}»`);
  const out = [];
  for (const [id, name] of names) {
    if (/^data:image\/svg/.test(store.assets[id])) continue; // no tiene píxeles
    let widest = 0; // mm que ocuparía entera
    const size = await imageSize(id);
    if (!size?.w) continue;
    for (const page of pages) {
      for (const { el, bg } of photoFrames(page, store.assets[id])) {
        const [w, hh] = [el.offsetWidth / PX_MM, el.offsetHeight / PX_MM];
        if (w < 5 || hh < 5) continue;
        const zoom = bg ? /([\d.]+)% auto$/.exec(el.style.backgroundSize) : null;
        const extra = bg ? 1 : Number(/scale\(([\d.]+)\)/.exec(el.style.transform)?.[1]) || 1;
        widest = Math.max(widest, zoom ? (w * zoom[1]) / 100 : Math.max(w, (hh * size.w) / size.h) * extra);
      }
    }
    if (widest) out.push({ name, dpi: Math.round(size.w / (widest / 25.4)) });
  }
  if (!out.length) return [];
  const bad = out.filter((x) => x.dpi < 200).map((x) => ({ level: x.dpi < 130 ? 'bad' : 'warn', text: x.dpi < 130 ? `${x.name} se verá pixelada: ${x.dpi} ppp a este tamaño (se recomiendan 300).` : `${x.name} se imprimirá a ${x.dpi} ppp; a 300 tendría más nitidez.` }));
  return bad.length ? bad : [{ level: 'ok', text: out.length === 1 ? `${out[0].name} tiene resolución suficiente (${out[0].dpi} ppp).` : 'Las imágenes tienen resolución suficiente.' }];
}

/** Textos de estas páginas más pequeños de lo que se lee impreso. */
function checkSmallText(pages) {
  const tiny = [];
  for (const page of pages) {
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.data.trim();
      const el = walk.currentNode.parentElement;
      if (!/[\p{L}\d]/u.test(text) || el.closest('.label-map, [data-print-note]')) continue;
      const pt = el.closest('svg') ? 99 : parseFloat(getComputedStyle(el).fontSize) * 0.75;
      if (pt < MIN_PT) tiny.push({ text, pt });
    }
  }
  if (!tiny.length) return [];
  const worst = tiny.reduce((m, t) => (t.pt < m.pt ? t : m));
  return [{ level: 'warn', text: `Hay texto muy pequeño (${worst.pt.toFixed(1).replace('.', ',')} pt): «${worst.text.slice(0, 30)}»${tiny.length > 1 ? ` y ${tiny.length - 1} más` : ''}.` }];
}

/** Lista de comprobaciones: [{ level: 'stop'|'bad'|'warn'|'ok'|'info', text }], lo serio primero. */
export async function checksFor(kind, pages) {
  const { state } = store;
  if (kind === 'calibration') return [{ level: 'info', text: 'Comprueba la escala de la impresora. No depende del proyecto.' }];
  const p = printer();
  const out = [];
  if (kind === 'label') {
    out.push(...checkSheet(sheetConfig()));
    out.push(isCalibrated(p) ? { level: 'ok', text: `La orientación de la hoja está calibrada en «${tr(p.name)}».` } : { level: 'warn', text: `Falta la prueba de orientación en «${tr(p.name)}». Hazla antes de imprimir sobre pegatinas.` });
  } else {
    if (!state.tracks.length) out.push({ level: 'warn', text: 'El proyecto no tiene canciones.' });
    else out.push(pages.some((x) => verticalOverflow(x)) ? { level: 'bad', text: 'La lista de canciones no cabe completa.' } : { level: 'ok', text: 'La lista de canciones cabe completa.' });
    out.push(...checkContrast(state), ...(kind === 'booklet' ? checkLayers(state.layers) : []), ...checkPaper(printOptions(getPref('print'))));
  }
  out.push(...checkSmallText(pages), ...await checkPhotos(state, pages));
  if (hasScale(p)) out.push({ level: 'info', text: `Escala corregida para «${p.name}»: ${scaleText(p)}.` });
  out.push({ level: 'info', text: 'En el diálogo de impresión, selecciona la escala del 100 % («tamaño real»).' });
  return sortChecks(out);
}

const pct = (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 2 })} %`;
export const scaleText = (p) => (p.scaleX === p.scaleY ? pct(p.scaleX) : `${pct(p.scaleX)} a lo ancho y ${pct(p.scaleY)} a lo alto`);

export function checkList(items) {
  const ic = { stop: 'x', ok: 'check', warn: 'alert', bad: 'alert', info: 'info' };
  return h('ul', { class: 'checks' }, ...items.map((c) => h('li', { class: c.level }, icon(ic[c.level], { size: 16 }), h('span', { text: c.text }))));
}

