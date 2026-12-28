// Miniaturas en vivo de una plantilla con un estilo (con los datos del
// proyecto). Se pintan sólo al verse (IntersectionObserver) y se guardan en
// una caché pequeña: las usan la galería y el explorador de estilos.
import { store } from './store.js';
import { h } from './ui.js';
import { renderFitted, renderSheet, mountSheet } from '../shared/render.js';
import { cloneDesign } from '../shared/dom.js';
import { describeStyle } from '../shared/style-library.js';
import { renderTray, fitTray, TRAY } from '../shared/tray.js';
import { renderLabel } from '../shared/disc-label.js';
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
    detached: {},
  };
}

/** El mismo estado, con la portada puesta (cada plantilla enseña la suya). */
function coverState(templateId, style) {
  const s = stateWith(templateId, style, { booklet: true });
  const old = s.booklet.coverDesign === 'legacy' && templateId !== store.state.templateId;
  return { ...s, booklet: { ...s.booklet, enabled: true, coverDesign: old ? '' : s.booklet.coverDesign } };
}

// Medidas en mm de lo que no es una página cuadrada.
const FACE_MM = { tray: [TRAY.w, TRAY.h], disc: [117, 117] };

/** La contraportada y el CD con esa plantilla y ese estilo. */
function mountPiece(face, templateId, style, inner) {
  const { assets } = store;
  if (face === 'disc') { mountSheet(inner, renderLabel(coverState(templateId, style), assets, { diameter: 117, hole: 21 })); return; }
  const s = stateWith(templateId, style);
  const fit = renderFitted(s, assets, { editor: false }, (el) => mountSheet(inner, el));
  mountSheet(inner, renderTray(fitTray(s, assets, fit, (el) => mountSheet(inner, el)), assets));
}

/** Pinta la miniatura dentro de `box` (que ya está en el DOM y visible). */
export function fillThumb(box) {
  const { templateId } = box.dataset;
  const { face } = box.dataset;
  const cover = face === 'cover';
  const style = JSON.parse(box.dataset.style);
  const key = `${templateId}|${box.dataset.style}|${dataKey(store.state)}${face ? `|${face}|${coverKey(store.state)}` : ''}${face === 'disc' ? JSON.stringify(store.state.label) : ''}`;
  const scale = box.clientWidth / ((FACE_MM[face]?.[0] || PANEL_MM) * PX_PER_MM);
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
    if (FACE_MM[face]) mountPiece(face, templateId, style, inner);
    else if (cover) mountSheet(inner, renderSheet(coverState(templateId, style), store.assets, { editor: false, face: 'cover' }));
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

/** face: 'cover' (portada), 'tray' (contraportada) o 'disc' (CD); sin él, el interior. */
export function thumbBox(templateId, style, observer, face = '') {
  const box = h('div', { class: 'thumb-box', 'data-template-id': templateId, 'data-style': JSON.stringify(style), 'data-face': face });
  if (FACE_MM[face]) box.style.aspectRatio = FACE_MM[face].join(' / ');
  observer?.observe(box);
  return box;
}

/** Tira de muestras de color. */
export function swatchStrip(colors, cls = 'swatches') {
  return h('span', { class: cls, 'aria-hidden': 'true' }, ...colors.map((c) => h('i', { style: { background: c } })));
}

/** Tira de estilos de una plantilla: sus colores y su nombre, sin repetir el diseño. */
export function styleStrip(tpl, isOn, onPick) {
  const strip = h('div', { class: 'dv-styles', role: 'group', 'aria-label': 'Colores y tipografías' }, ...(tpl.presets || []).map((p) => {
    const on = isOn(p);
    const b = h('button', { type: 'button', class: `dv-style${on ? ' on' : ''}`, title: p.name, 'aria-pressed': String(on) }, swatchStrip(describeStyle(tpl, { ...tpl.defaults, ...p.style }, p).swatches.slice(0, 4)), h('span', { text: p.name, 'data-raw': '' }));
    b.addEventListener('click', () => onPick(p));
    return b;
  }));
  return strip;
}
