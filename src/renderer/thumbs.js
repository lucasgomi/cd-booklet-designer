// Miniaturas en vivo de una plantilla con un estilo (con los datos del
// proyecto). Se pintan sólo al verse (IntersectionObserver) y se guardan en
// una caché pequeña: las usan la galería y el explorador de estilos.
import { store } from './store.js';
import { h } from './ui.js';
import { renderFitted, renderSheet, mountSheet } from '../shared/render.js';
import { cloneDesign } from '../shared/dom.js';
import { PANEL_MM, LAYOUT } from '../shared/model.js';

const PX_PER_MM = 96 / 25.4;
const CACHE_LIMIT = 220;
const cache = new Map(); // clave -> nodo ya maquetado (se clona al reutilizar)

function coverKey(state) {
  return JSON.stringify([state.booklet, state.images.cover]);
}

function dataKey(state) {
  return JSON.stringify([state.layout, state.disc, state.tracks, state.images.background, state.images.photos, state.images.views, state.groups, state.colorByGroup, state.customFonts, state.userFonts]);
}

/** Estado del proyecto con otra plantilla y otro estilo (sin librito ni stickers). */
export function stateWith(templateId, style, { booklet = false } = {}) {
  const s = store.state;
  return {
    ...s,
    templateId,
    layout: templateId === s.templateId ? s.layout : LAYOUT, // como quedará al elegirla
    styles: { ...s.styles, [templateId]: style },
    booklet: booklet ? { ...s.booklet, pages: 0 } : { ...s.booklet, enabled: false, pages: 0 },
    images: { ...s.images, stickers: [] },
    layers: [],
  };
}

/** El mismo estado, con la portada puesta (cada plantilla enseña la suya). */
function coverState(templateId, style) {
  const s = stateWith(templateId, style, { booklet: true });
  const old = s.booklet.coverDesign === 'legacy' && templateId !== store.state.templateId;
  return { ...s, booklet: { ...s.booklet, enabled: true, coverDesign: old ? '' : s.booklet.coverDesign } };
}

/** Pinta la miniatura dentro de `box` (que ya está en el DOM y visible). */
export function fillThumb(box) {
  const { templateId } = box.dataset;
  const cover = box.dataset.face === 'cover';
  const style = JSON.parse(box.dataset.style);
  const key = `${templateId}|${box.dataset.style}|${dataKey(store.state)}${cover ? `|${coverKey(store.state)}` : ''}`;
  const scale = box.clientWidth / (PANEL_MM * PX_PER_MM);
  let inner = cache.get(key);
  if (inner) {
    inner = cloneDesign(inner);
    inner.style.transform = `scale(${scale})`;
    box.replaceChildren(inner);
    box.classList.add('ready');
    return;
  }
  inner = h('div', { class: 'thumb-inner', style: { transform: `scale(${scale})` } });
  box.replaceChildren(inner);
  try {
    if (cover) mountSheet(inner, renderSheet(coverState(templateId, style), store.assets, { editor: false, face: 'cover' }));
    else renderFitted(stateWith(templateId, style), store.assets, { editor: false }, (sheet) => mountSheet(inner, sheet));
  } catch (err) {
    box.replaceChildren(h('span', { class: 'muted', text: 'Sin vista previa' }));
    console.warn(err);
    return;
  }
  box.classList.add('ready');
  cache.set(key, cloneDesign(inner));
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
}

// Con una lista larga, cada miniatura tarda: se pintan por turnos, las que quepan en un
// rato corto de cada fotograma, para que la app responda mientras tanto.
const queue = new Set();
let ticking = false;
function step() {
  const end = performance.now() + 10;
  for (const box of queue) {
    queue.delete(box);
    if (box.isConnected) fillThumb(box);
    if (performance.now() > end) break;
  }
  ticking = queue.size > 0;
  if (ticking) setTimeout(step, 0);
}

/** Observador que pinta cada miniatura al acercarse a la vista. */
export function thumbObserver(root) {
  const obs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      obs.unobserve(e.target);
      queue.add(e.target);
    }
    if (queue.size && !ticking) { ticking = true; requestAnimationFrame(step); }
  }, { root, rootMargin: '300px' });
  return obs;
}

/** face: 'cover' para ver la portada; sin él, el interior. */
export function thumbBox(templateId, style, observer, face = '') {
  const box = h('div', { class: 'thumb-box', 'data-template-id': templateId, 'data-style': JSON.stringify(style), 'data-face': face });
  observer?.observe(box);
  return box;
}

/** Tira de muestras de color. */
export function swatchStrip(colors, cls = 'swatches') {
  return h('span', { class: cls, 'aria-hidden': 'true' }, ...colors.map((c) => h('i', { style: { background: c } })));
}
