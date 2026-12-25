// Piezas que comparten el espacio «Imprimir» y el asistente de pegatinas:
// páginas a escala, mapa de la hoja y comprobaciones antes de imprimir.
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { buildPages } from '../print/pages.js';
import { verticalOverflow } from '../shared/render.js';
import { PANEL_MM } from '../shared/model.js';
import { store } from './store.js';
import { sheetConfig, setSheet, printer } from './printing.js';
import { isCalibrated } from '../shared/printers.js';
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
  new ResizeObserver(() => requestAnimationFrame(scale)).observe(host);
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
          toast(`La pegatina ${i + 1} vuelve a estar libre.`);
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
async function imageSide(asset) {
  if (!store.assets[asset]) return 0;
  if (!pixels.has(asset)) {
    pixels.set(asset, new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(Math.min(im.naturalWidth, im.naturalHeight));
      im.onerror = () => resolve(0);
      im.src = store.assets[asset];
    }));
  }
  return pixels.get(asset);
}

/** Lista de comprobaciones: [{ level: 'ok'|'warn'|'bad'|'info', text }]. */
export async function checksFor(kind, pages) {
  const { state } = store;
  const out = [];
  const add = (level, text) => out.push({ level, text });
  if (kind === 'calibration') return [{ level: 'info', text: 'No depende del proyecto: sirve para comprobar la escala de tu impresora.' }];
  if (kind !== 'label') {
    if (!state.tracks.length) add('warn', 'El proyecto no tiene canciones.');
    else if (pages?.some((p) => verticalOverflow(p))) add('bad', 'La lista de canciones no cabe entera.');
    else add('ok', 'La lista de canciones cabe entera.');
  }
  if (kind === 'label') {
    const sheet = sheetConfig();
    if (!sheet.selected.length) add('bad', 'No hay ninguna pegatina elegida.');
    else add('ok', `${sheet.selected.length === 1 ? 'Una pegatina elegida' : `${sheet.selected.length} pegatinas elegidas`}, ninguna usada.`);
    const p = printer();
    if (isCalibrated(p)) add('ok', `Se sabe cómo meter la hoja en «${p.name}».`); else add('warn', `Falta la prueba de las X en «${p.name}»: hazla antes de gastar pegatinas.`);
    const near = Math.min(...sheet.slots.flatMap((s) => [s.x, s.y, sheet.page.w - s.x, sheet.page.h - s.y])) - sheet.diameter / 2 - sheet.bleed;
    if (near < 3) add('info', 'Las pegatinas llegan muy cerca del borde: algunas impresoras no pintan los últimos milímetros.');
  }
  const cover = state.images.cover;
  const usesCover = kind === 'label' ? (state.label?.background || 'cover') === 'cover' : state.booklet.enabled;
  if (cover && usesCover) {
    const dpi = Math.round((await imageSide(cover)) / (PANEL_MM / 25.4));
    if (dpi && dpi < 150) add('bad', `La portada se verá pixelada: ${dpi} ppp a este tamaño (lo bueno son 300).`);
    else if (dpi && dpi < 240) add('warn', `La portada tiene ${dpi} ppp a este tamaño; con 300 se ve más nítida.`);
    else if (dpi) add('ok', `La portada tiene resolución de sobra (${dpi} ppp).`);
  }
  add('info', 'En el diálogo de impresión: escala 100 % o «tamaño real».');
  return out;
}

export function checkList(items) {
  const ic = { ok: 'check', warn: 'alert', bad: 'alert', info: 'info' };
  return h('ul', { class: 'checks' }, ...items.map((c) => h('li', { class: c.level }, icon(ic[c.level], { size: 16 }), h('span', { text: c.text }))));
}

