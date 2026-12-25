// Tira de partes del disco (portada, interior, CD, trasera, lomos o los
// pliegos del librito) con miniaturas reales. Se repintan un momento después
// de cada cambio, y sólo si se están viendo.
import { store, commit } from './store.js';
import { h } from './ui.js';
import { icon } from './icons.js';
import { onLangChange } from './i18n.js';
import { surfaceList, surface, setSurface } from './surfaces.js';
import { renderSheet, scaledState, mountSheet } from '../shared/render.js';
import { renderTray, renderSpine, fitTray } from '../shared/tray.js';
import { renderLabel } from '../shared/disc-label.js';
import { isMobile } from './workspace.js';

const PX = 96 / 25.4;
let host = null;
let fit = () => ({ scale: 1, cols: undefined });
let timer = null;
let shape = '';
let dirty = true;

function draw(s, page) {
  const { state, assets } = store;
  const f = fit();
  if (s.kind === 'cd') return renderLabel(state, assets, { diameter: 117, hole: 15, bleed: 0 });
  if (s.kind === 'tray') return renderTray(fitTray(state, assets, f, (el) => mountSheet(page, el)), assets);
  if (s.kind === 'spine') return renderSpine(state);
  return renderSheet(scaledState(state, f.scale, f.cols), assets, { editor: false, spread: s.spread, face: s.face });
}

function paintThumb(box, s) {
  // Lo que mide la caja de la miniatura (el lomo se dibuja tumbado).
  const W = box.clientWidth;
  const H = box.clientHeight;
  if (!W || !H) return;
  const k = Math.min(W / (s.w * PX), H / (s.h * PX));
  const inner = h('div', { class: 'strip-paper', style: { width: `${s.w * PX * k}px`, height: `${s.h * PX * k}px` } });
  const page = h('div', { style: s.kind === 'spine'
    ? { transform: `translateY(${s.h * PX * k}px) scale(${k}) rotate(-90deg)`, transformOrigin: '0 0', width: 'max-content' }
    : { transform: `scale(${k})`, transformOrigin: '0 0', width: 'max-content' } });
  inner.appendChild(page);
  box.replaceChildren(inner);
  try { mountSheet(page, draw(s, page)); } catch (err) { console.warn(err); }
}

function paintAll() {
  if (!host?.offsetParent || isMobile()) return;
  dirty = false;
  const list = surfaceList();
  // Una por fotograma, para no frenar al escribir.
  const queue = list.filter((s) => s.kind !== 'add');
  const step = () => {
    const s = queue.shift();
    if (!s) return;
    const box = host.querySelector(`[data-surface="${s.id}"] .strip-thumb`);
    if (box) paintThumb(box, s);
    requestAnimationFrame(step);
  };
  step();
}

function build() {
  const list = surfaceList();
  const now = surface().id;
  const key = JSON.stringify(list.map((s) => [s.id, s.label]));
  if (key !== shape) {
    shape = key;
    dirty = true;
    host.replaceChildren(...list.map((s) => {
      const b = h('button', { type: 'button', class: `strip-card${s.spread ? ' spread-btn' : ''}${s.kind === 'add' ? ' add' : ''}`, 'data-surface': s.id },
        h('span', { class: 'strip-thumb', style: { '--ratio': String(s.kind === 'spine' ? 1 : s.w / s.h) } }, s.kind === 'add' ? icon('plus', { size: 22 }) : null),
        h('span', { class: 'strip-label' }, icon(s.icon, { size: 15, cls: 'mobile-only' }), h('span', { text: s.label })));
      b.addEventListener('click', () => {
        if (s.kind === 'add') { commit((st) => { st.booklet.enabled = true; }, { rebuild: true }); setSurface('cover'); } else setSurface(s.id);
      });
      return b;
    }));
  }
  for (const b of host.children) {
    const on = b.dataset.surface === now;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    if (on && isMobile()) b.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
}

/** Pone al día la tira (las miniaturas, un momento después del último cambio). */
export function refreshStrip({ thumbs = true } = {}) {
  if (!host) return;
  build();
  if (thumbs) dirty = true;
  if (!dirty) return;
  clearTimeout(timer);
  timer = setTimeout(paintAll, 280);
}

export function initStrip(getFit) {
  host = document.getElementById('spread-nav');
  fit = getFit;
  host.addEventListener('wheel', (e) => { if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) host.scrollLeft += e.deltaY; }, { passive: true });
  onLangChange(() => refreshStrip());
  refreshStrip();
}
