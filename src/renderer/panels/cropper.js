// Encuadrar una foto como en un editor: la foto entera, medio transparente
// donde queda fuera, y el hueco de la plantilla con lo que se va a ver. Se
// arrastra, se pellizca, con la rueda, con las flechas o con el control. Va en
// el panel «Imágenes» y, en grande, en un diálogo. Las cuentas, en
// shared/photo-view.js.
import { store, commit, subscribe } from '../store.js';
import { h, button } from '../ui.js';
import { percent } from '../i18n.js';
import { lookButton } from '../photo-looks.js';
import { normalizeView, placePhoto, viewAt, zoomAt, photoFrames, MAX_ZOOM } from '../../shared/photo-view.js';
import { renderSheet, mountSheet } from '../../shared/render.js';
import { frameCss } from '../../shared/layers.js';

/** El hueco de la foto en la plantilla de ahora: { w, h, radius, x, y, z } (z: null si llena sin más), o null si no sale. */
export function photoSlot(id) {
  const { state, assets } = store;
  const url = assets[id];
  if (!url) return null;
  const host = h('div', { style: { position: 'fixed', left: '-30000px', top: 0 }, 'aria-hidden': 'true' });
  document.body.appendChild(host);
  try {
    const plain = { ...state, layers: [], detached: {}, images: { ...state.images, stickers: [], views: {} } };
    // Primero la hoja de la lista; si ahí no está, la portada.
    const tries = [[{ ...plain, booklet: { ...state.booklet, enabled: false, pages: 0 } }, {}]];
    if (state.booklet.enabled) tries.push([{ ...plain, booklet: { ...state.booklet, pages: 0 } }, { face: 'cover' }]);
    for (const [s, opts] of tries) {
      mountSheet(host, renderSheet(s, assets, { editor: false, ...opts }));
      const all = photoFrames(host, url).map(({ el, bg }) => ({ el, bg, w: bg ? el.clientWidth : el.offsetWidth, h: bg ? el.clientHeight : el.offsetHeight })).filter((f) => f.w && f.h);
      if (!all.length) continue;
      const f = all.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)); // si sale varias veces, el mayor
      const box = f.bg ? f.el : f.el.parentElement;
      const same = f.bg || Math.abs(box.clientWidth - f.w) < 3;
      const cs = getComputedStyle(f.el);
      const [px, py] = f.bg ? cs.backgroundPosition.split(',').pop().trim().split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) : 50)) : [50, 50];
      const size = f.bg ? cs.backgroundSize.split(',').pop().trim() : 'cover';
      return { w: f.w, h: f.h, radius: same ? getComputedStyle(box).borderTopLeftRadius : '0px', x: px, y: py, wide: /^[\d.]+% auto$/.test(size) ? parseFloat(size) / 100 : null };
    }
    return null;
  } catch (err) {
    console.warn(err);
    return null;
  } finally {
    host.remove();
  }
}

const MM = 96 / 25.4;
const layerOf = (id) => store.state.layers.find((l) => l.id === id);
/** El hueco de una capa con foto. */
function layerSlot(id) {
  const l = layerOf(id);
  if (!l) return null;
  const css = frameCss(l);
  return { w: l.w * MM, h: l.h * MM, radius: css.borderRadius === '50%' ? '50%' : `${(l.mask ? 0 : l.radius || 0) * MM}px`, clip: css.clipPath || '' };
}
/** El encuadre de una capa. En un gráfico, sumado al que tuviera en sus ajustes. */
function layerView(l, r) {
  const base = { x: 50, y: 50, z: 1, ...normalizeView(l.view || (l.type === 'gen' ? store.state.images.views?.[l.asset] : null)), r };
  const p = l.params;
  if (l.type !== 'gen' || p.zoom === undefined) return base;
  return normalizeView({ ...base, z: base.z * p.zoom, x: base.x + (p.cx - 50), y: base.y + (p.cy - 50) });
}
/** Guarda (o quita, con null) el encuadre de una capa. */
function putLayerView(id, v, opts) {
  commit((s) => {
    const l = s.layers.find((x) => x.id === id);
    if (!l) return;
    l.view = v;
    if (l.type === 'gen') l.params = { ...l.params, zoom: 1, cx: 50, cy: 50 };
  }, opts);
}

const ratios = new Map(); // id → proporción de la foto
async function photoRatio(id) {
  if (!ratios.has(id)) {
    const im = new Image();
    im.src = store.assets[id];
    try { await im.decode(); ratios.set(id, im.naturalWidth / im.naturalHeight || 1); } catch { return 1; }
  }
  return ratios.get(id);
}

/** El encuadre de ahora: el guardado o, si no se ha tocado, el que pone la plantilla. */
function currentView(id, slot, r) {
  const saved = normalizeView(store.state.images.views?.[id]);
  if (saved) return { ...saved, r };
  const base = { x: slot.x ?? 50, y: slot.y ?? 50, z: 1, r };
  const z = slot.wide ? Math.max(1, (slot.w * slot.wide) / placePhoto(base, slot.w, slot.h).w) : 1;
  return { ...base, z: Math.min(MAX_ZOOM, z) };
}

const live = new Set();
let timer = 0;
subscribe(() => {
  if (!live.size) return;
  clearTimeout(timer);
  // La plantilla puede haber cambiado el tamaño del hueco; y deshacer, el encuadre.
  timer = setTimeout(() => { for (const c of [...live]) { if (c.el.isConnected) c.refresh(); else live.delete(c); } }, 250);
});

/**
 * Editor del encuadre de la foto `id`. `slot`: hueco fijo (la portada) o nada
 * para buscarlo en la plantilla. Con `layer`, el de esa capa, que lleva su propio
 * encuadre. Con `big`, versión del diálogo. Devuelve null
 * si la plantilla no enseña esa foto.
 */
export function cropper(id, { slot: fixed = null, layer = null, big = false } = {}) {
  const findSlot = () => fixed || (layer ? layerSlot(layer) : photoSlot(id));
  let slot = findSlot();
  const url = store.assets[id];
  if (!slot || !url) return null;
  let view = null;
  let k = 1; // puntos de pantalla por punto del hueco
  let origin = [0, 0];
  const ghost = h('img', { class: 'crop-ghost', src: url, alt: '', draggable: false });
  const solid = h('img', { src: url, alt: '', draggable: false });
  const hole = h('div', { class: 'crop-hole' }, solid);
  const frame = h('div', { class: 'crop-frame' }, hole, h('i', { class: 'crop-grid' }));
  const stage = h('div', { class: 'crop-stage', tabindex: 0, role: 'group', 'aria-label': 'Encuadre de la foto. Usa las flechas para moverla y las teclas más y menos para el zoom.' }, ghost, frame);
  const range = h('input', { type: 'range', min: 100, max: MAX_ZOOM * 100, step: 1, 'aria-label': 'Zoom de la foto' });
  const pct = h('output', { class: 'crop-pct' });

  const paint = () => {
    if (!view || !stage.clientWidth) return;
    const p = placePhoto(view, slot.w, slot.h);
    const css = (el, x, y) => { el.style.cssText = `width:${p.w * k}px;height:${p.h * k}px;transform:translate(${x}px,${y}px)`; };
    css(ghost, origin[0] + p.left * k, origin[1] + p.top * k);
    css(solid, p.left * k, p.top * k);
    range.value = Math.round(view.z * 100);
    pct.textContent = percent(Math.round(view.z * 100));
  };
  // La foto sin zoom cabe entera, para ver lo que queda fuera.
  const layout = () => {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!view || !W) return;
    const p = placePhoto({ ...view, z: 1 }, slot.w, slot.h);
    k = Math.min((W - 24) / p.w, (H - 24) / p.h);
    const w = slot.w * k;
    const hh = slot.h * k;
    origin = [(W - w) / 2, (H - hh) / 2];
    frame.style.cssText = `left:${origin[0]}px;top:${origin[1]}px;width:${w}px;height:${hh}px;border-radius:${slot.radius?.endsWith('%') ? slot.radius : `${parseFloat(slot.radius || 0) * k}px`}`;
    hole.style.clipPath = slot.clip || '';
    paint();
  };

  // En la hoja se ve al momento, como mucho una vez por fotograma.
  let waiting = 0;
  const save = () => {
    waiting = 0;
    const round = (v) => Math.round(v * 1000) / 1000;
    const v = { x: round(view.x), y: round(view.y), z: round(view.z), r: round(view.r) };
    if (layer) putLayerView(layer, v, { key: `view.${layer}` });
    else commit((s) => { s.images.views = { ...s.images.views, [id]: v }; }, { key: `view.${id}` });
  };
  const set = (v) => { view = v; paint(); if (!waiting) waiting = requestAnimationFrame(save); };
  const zoom = (z, x, y) => set(zoomAt(view, slot.w, slot.h, z, x, y));

  const fingers = new Map();
  const local = (e) => { const b = stage.getBoundingClientRect(); return [(e.clientX - b.left - origin[0]) / k, (e.clientY - b.top - origin[1]) / k]; };
  const middle = () => { const [a, b = a] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; };
  stage.addEventListener('pointerdown', (e) => {
    if (!view || (e.pointerType === 'mouse' && e.button) || fingers.size > 1) return;
    stage.setPointerCapture(e.pointerId);
    stage.focus({ preventScroll: true });
    fingers.set(e.pointerId, local(e));
    stage.classList.add('moving');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const a = middle();
    fingers.set(e.pointerId, local(e));
    const b = middle();
    let v = view;
    if (a.d && b.d) v = zoomAt(v, slot.w, slot.h, v.z * (b.d / a.d), a.x, a.y);
    const p = placePhoto(v, slot.w, slot.h);
    set(viewAt(v, slot.w, slot.h, p.left + b.x - a.x, p.top + b.y - a.y));
  });
  const up = (e) => { fingers.delete(e.pointerId); if (!fingers.size) stage.classList.remove('moving'); };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  // En el panel, la rueda sigue desplazando hasta que se toca la foto.
  stage.addEventListener('wheel', (e) => { if (!view || !(big || e.ctrlKey || document.activeElement === stage)) return; e.preventDefault(); zoom(view.z * Math.exp(-e.deltaY * 0.0015), ...local(e)); }, { passive: false });
  stage.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 2;
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!view || (!move && !['+', '-'].includes(e.key))) return;
    e.preventDefault();
    e.stopPropagation(); // en el lienzo, las flechas mueven otras cosas
    if (!move) { zoom(view.z * (e.key === '+' ? 1.1 : 1 / 1.1)); return; }
    const p = placePhoto(view, slot.w, slot.h);
    set(viewAt(view, slot.w, slot.h, p.left + (move[0] * step * slot.w) / 100, p.top + (move[1] * step * slot.h) / 100));
  });
  range.addEventListener('input', () => { if (view) zoom(range.value / 100); });

  const load = async () => { const r = await photoRatio(id); if (layer && !layerOf(layer)) return; view = layer ? layerView(layerOf(layer), r) : currentView(id, slot, r); layout(); };
  const refresh = () => {
    if (fingers.size || waiting) return;
    const next = findSlot();
    if (!next) return;
    slot = next;
    load();
  };
  const reset = () => { if (layer) putLayerView(layer, null); else commit((s) => { const { [id]: _, ...rest } = s.images.views || {}; s.images.views = rest; }); refresh(); };
  const el = h('div', { class: `crop${big ? ' big' : ''}` }, stage,
    h('div', { class: 'crop-bar' },
      button('Alejar', () => view && zoom(view.z / 1.15), { class: 'icon ghost icon-only', icon: 'minus', title: 'Alejar' }), range,
      button('Acercar', () => view && zoom(view.z * 1.15), { class: 'icon ghost icon-only', icon: 'plus', title: 'Acercar' }), pct),
    h('div', { class: 'toolbar crop-actions' },
      big ? null : button('Ampliar', () => openCropper(id, { slot: fixed, layer }), { icon: 'expand', class: 'small' }),
      big ? null : lookButton(id),
      button('Restablecer', reset, { icon: 'rotate', class: 'small ghost' })));
  new ResizeObserver(layout).observe(stage);
  live.add({ el, refresh });
  load();
  return el;
}

/** El mismo editor en un diálogo (en el móvil, a pantalla completa). */
export function openCropper(id, opts = {}) {
  const body = cropper(id, { ...opts, big: true });
  if (!body) return;
  const dlg = h('dialog', { class: 'crop-dialog', 'aria-label': 'Encuadrar la foto' },
    h('header', {}, h('h2', { text: 'Encuadrar la foto' }), button('Cerrar', () => dlg.close(), { class: 'icon ghost icon-only', icon: 'x', title: 'Cerrar' })),
    h('p', { class: 'help', text: 'Arrastra para mover la foto y pellizca o usa la rueda para ampliarla. La parte atenuada queda fuera.' }),
    body, h('footer', { class: 'dialog-actions' }, button('Hecho', () => dlg.close(), { class: 'primary' })));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
}
