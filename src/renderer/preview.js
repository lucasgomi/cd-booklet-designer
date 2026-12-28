// Vista previa en vivo, zoom, edición de stickers con el ratón y avisos.
import { openCropper } from './panels/cropper.js';
import { photoFrames } from '../shared/photo-view.js';
import { icon } from './icons.js';
import { store, commit } from './store.js';
import { t, tr, percent } from './i18n.js';
import { renderFitted, renderSheet, scaledState, mountSheet, analyzeSheet, FIT_MIN_SCALE, h } from '../shared/render.js';
import { isMultipage, spreads, listPage } from '../shared/pages.js';
import { PANEL_MM, currentStyle } from '../shared/model.js';
import { renderTray, renderSpine, fitTray } from '../shared/tray.js';
import { surface, showPanel, onSurfaceChange } from './surfaces.js';
import { initCanvasTools, redrawRulers, drawUserGuides, guidesOf, viewOpt } from './canvas-tools.js';
import { initStrip, refreshStrip } from './strip.js';
import { totalSeconds, formatTotal, CD_LIMIT_SECONDS } from '../shared/time.js';
import { getSelectedSticker, setSelectedSticker } from './panels/images.js';
import { button, toast } from './ui.js';
import { getTemplate } from '../shared/templates/index.js';
import { PT_MM, panelSize } from '../shared/layers.js';
import { boundsOf, snapBox, transformAll, unionOf } from '../shared/layer-ops.js';
import { getSelectedLayer, getSelectedLayers, isPicking, setPicking, selectLayer, selectLayers, selectAllLayers, removeLayers, duplicateLayers, reorderLayer, nudgeLayers, copyLayers, pasteLayers, groupLayers, ungroupLayers, paintedHeights } from './panels/layers.js';

const PX_PER_MM = 96 / 25.4;

const canvas = document.getElementById('canvas');
const frame = document.getElementById('sheet-frame');
const host = document.getElementById('sheet-host');
const warningsEl = document.getElementById('warnings');
const zoomLabel = document.getElementById('zoom-label');
const safeToggle = document.getElementById('show-safe');

let zoom = 1;
let autoFit = true;
let lastWidth = null;
let pending = false;
let onSelectionChange = () => {};
let onEditTrack = () => {};
export let lastAnalysis = { overflow: [], vertical: false };
/** Escala aplicada por el ajuste automático (1 = tamaño elegido). */
export let fitScale = 1;
/** Columnas decididas por el ajuste automático (undefined = las de la plantilla). */
export let fitCols;

let fitHost = null;   // hoja oculta donde se calcula el ajuste de la lista

/** Páginas del pliego que se ve (o el de la lista, si se ve el CD…); null si el librito es de una sola hoja. */
export function getSpread() {
  const { state } = store;
  if (!isMultipage(state)) return null;
  return surface(state).spread || spreads(state).find((sp) => sp.includes(listPage(state)));
}

export function initPreview({ selectionChanged, editTrack }) {
  document.addEventListener('cdb-show-panel', (e) => showPanel(e.detail?.panel));
  onSurfaceChange(() => { autoFit = true; if (getSelectedLayer()) selectLayer(null); select(null); schedule(); });
  initCanvasTools({ getZoom: () => zoom, onChange: schedule });
  initStrip(() => ({ scale: fitScale, cols: fitCols }));
  onSelectionChange = selectionChanged;
  onEditTrack = editTrack || onEditTrack;
  new ResizeObserver(() => { if (autoFit) fit(); }).observe(canvas);
  host.addEventListener('pointerdown', onPointerDown);
  host.addEventListener('dblclick', onDoubleClick);
  // En el CD manda la pegatina (label.js): aquí sólo llega lo que toca a una capa.
  const cd = document.getElementById('label-stage');
  cd.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.cdb-layer, .cdb-multi')) { if (pickingByTouch(e)) e.stopImmediatePropagation(); else if (getSelectedLayer()) selectLayer(null); return; }
    e.stopImmediatePropagation();
    document.dispatchEvent(new CustomEvent('cdb-label-off'));
    onPointerDown(e);
  }, true);
  cd.addEventListener('dblclick', (e) => { if (e.target.closest('.cdb-layer')) { e.stopImmediatePropagation(); onDoubleClick(e); } }, true);
  canvas.addEventListener('pointerdown', (e) => {
    if ((e.target === canvas || e.target === frame) && !pickingByTouch(e)) { select(null); if (getSelectedLayer() && !e.shiftKey) selectLayer(null); hideDecoMenu(); startMarquee(e); }
  });
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });
  // El dedo quieto es para elegir varias, no para el menú de la imagen.
  for (const el of [host, cd]) el.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse' && e.target.closest('.cdb-layer')) e.preventDefault(); });
  setupPinch();
  window.addEventListener('keydown', onKey);
  document.fonts.addEventListener('loadingdone', () => schedule());
}

/** Dos dedos: acercar o alejar sin que se mueva lo que hay debajo. */
let pinching = false;
function setupPinch() {
  let from = null;
  const span = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
  const middle = ([a, b]) => { const r = canvas.getBoundingClientRect(); return { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top }; };
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) return;
    e.preventDefault();
    pinching = true;
    const m = middle(e.touches);
    // Punto de la hoja que queda entre los dedos, en proporción a su tamaño.
    from = { d: span(e.touches), zoom, u: (m.x + canvas.scrollLeft - frame.offsetLeft) / frame.offsetWidth, v: (m.y + canvas.scrollTop - frame.offsetTop) / frame.offsetHeight };
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (!from || e.touches.length !== 2) return;
    e.preventDefault();
    setZoom(from.zoom * span(e.touches) / from.d);
    const m = middle(e.touches);
    canvas.scrollLeft = frame.offsetLeft + from.u * frame.offsetWidth - m.x;
    canvas.scrollTop = frame.offsetTop + from.v * frame.offsetHeight - m.y;
  }, { passive: false });
  const end = (e) => {
    if (e.touches.length) return;
    pinching = false;
    if (!from) return;
    from = null;
    // Más pequeño que la pantalla no sirve de nada: se ajusta.
    if (frame.offsetWidth <= canvas.clientWidth && frame.offsetHeight <= canvas.clientHeight) fit();
  };
  canvas.addEventListener('touchend', end);
  canvas.addEventListener('touchcancel', end);
}

export function toggleSafe() {
  safeToggle.checked = !safeToggle.checked;
  safeToggle.dispatchEvent(new Event('change'));
}

/** Redibuja en el próximo fotograma (agrupa cambios seguidos). */
export function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    render();
  });
}

function render() {
  const { state, assets } = store;
  const many = getSelectedLayers();
  const s = surface(state);
  const opts = { editor: true, showSafe: safeToggle.checked, selectedSticker: getSelectedSticker(), selectedLayer: many.length === 1 ? many[0] : null, spread: s.spread, face: s.face };
  const listSpread = isMultipage(state) ? [listPage(state)] : null;
  const showsList = s.kind === 'sheet' && s.face !== 'cover' && (!s.spread || s.spread.includes(listPage(state)));
  let fitted;
  let measured;
  if (showsList) {
    fitted = renderFitted(state, assets, opts, (el) => mountSheet(host, el));
    measured = fitted.sheet;
  } else {
    // La lista no está a la vista: el ajuste se calcula aparte (para que el
    // PDF salga igual y los avisos sigan ahí) y se pinta lo que toque.
    if (!fitHost) {
      fitHost = document.createElement('div');
      fitHost.style.cssText = 'position:fixed;left:-30000px;top:0;visibility:hidden';
      document.body.appendChild(fitHost);
    }
    fitted = renderFitted(state, assets, { editor: false, spread: listSpread, face: 'list' }, (el) => mountSheet(fitHost, el));
    measured = fitted.sheet;
    const scaled = scaledState(state, fitted.scale, fitted.cols);
    if (s.kind === 'tray') mountSheet(host, renderTray(fitTray(state, assets, fitted, (el) => mountSheet(host, el)), assets, { editor: true, selectedLayer: opts.selectedLayer }));
    else if (s.kind === 'spine') mountSheet(host, renderSpine(state));
    else if (s.kind === 'sheet') mountSheet(host, renderSheet(scaled, assets, opts));
    else host.replaceChildren();
  }
  for (const el of host.querySelectorAll('.cdb-cover-placeholder')) el.textContent = tr(el.textContent);
  // Varias capas elegidas: se marcan todas, con una caja común para agrandarlas o girarlas.
  if (s.kind !== 'cd') markMany(many);
  fitScale = fitted.scale;
  fitCols = fitted.cols;
  if (s.id !== lastWidth) { lastWidth = s.id; autoFit = true; }
  if (autoFit) fit(); else applyZoom();
  lastAnalysis = analyzeSheet(measured);
  if (!showsList) fitHost.replaceChildren();
  refreshStrip();
  renderWarnings();
}

function markMany(many = getSelectedLayers()) {
  if (many.length < 2) return;
  for (const id of many) stage().querySelector(`[data-layer-id="${id}"]`)?.classList.add('selected', 'multi');
  paintMultiBox(many);
}
/** La pegatina se ha vuelto a pintar (label.js). */
document.addEventListener('cdb-label-drawn', () => markMany());

function applyZoom() {
  canvas.parentElement.classList.toggle('zoomed', !autoFit);
  const s = surface();
  const k = PX_PER_MM * zoom;
  // El lomo se dibuja tumbado, para poder leerlo.
  host.style.transform = s.kind === 'spine' ? `translateY(${s.h * k}px) scale(${zoom}) rotate(-90deg)` : `scale(${zoom})`;
  frame.style.width = `${s.w * k}px`;
  frame.style.height = `${s.h * k}px`;
  if (s.kind !== 'cd') zoomLabel.textContent = percent(Math.round(zoom * 100));
  // Cuadrícula y tiradores, en milímetros reales.
  canvas.style.setProperty('--mm', `${k}px`);
  drawUserGuides();
  redrawRulers();
}

export function fit() {
  const s = surface();
  const W = s.w * PX_PER_MM;
  const H = s.h * PX_PER_MM;
  if (!canvas.clientWidth) return; // sin sitio (otro espacio de trabajo o el CD)
  // Margen alrededor de la hoja: el relleno del lienzo (arriba deja sitio a la barra de zoom).
  const cs = getComputedStyle(canvas);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const z = Math.min((canvas.clientWidth - padX) / W, (canvas.clientHeight - padY) / H);
  zoom = Math.max(0.2, Math.min(6, z));
  autoFit = true;
  applyZoom();
}

export function setZoom(z) {
  zoom = Math.max(0.2, Math.min(8, z));
  autoFit = false;
  applyZoom();
}
export const zoomReal = () => setZoom(1);
export const zoomIn = () => setZoom(zoom * 1.2);
export const zoomOut = () => setZoom(zoom / 1.2);

// ------------------------------------------------------------ stickers

function select(id) {
  if (getSelectedSticker() === id) return;
  setSelectedSticker(id);
  schedule();
  onSelectionChange(id);
}

function hideDecoMenu() {
  document.getElementById('deco-menu')?.remove();
}

/** Botón flotante para ocultar el adorno pinchado. */
function showDecoMenu(decoEl, e) {
  hideDecoMenu();
  const key = decoEl.dataset.deco;
  const tpl = getTemplate(store.state.templateId);
  const label = tpl.decorations?.find((d) => d.key === key)?.label || 'este adorno';
  const rect = canvas.getBoundingClientRect();
  const menu = h('div', {
    id: 'deco-menu', class: 'deco-menu',
    style: { left: `${e.clientX - rect.left + canvas.scrollLeft + 8}px`, top: `${e.clientY - rect.top + canvas.scrollTop + 8}px` },
  }, h('span', { text: label }));
  menu.appendChild(button('Ocultar', () => {
    hideDecoMenu();
    commit((s) => { s.styles[s.templateId] = { ...currentStyle(s), [key]: false }; }, { rebuild: 'design' });
    toast(`«${label}» oculto. Ctrl+Z para recuperarlo, o Propiedades → Adornos.`, 'ok', 5000);
  }, { class: 'small primary' }));
  canvas.appendChild(menu);
}

function onPointerDown(e) {
  hideDecoMenu();
  if (e.target.closest('.cdb-multi')) { onMultiPointerDown(e); return; }
  const layerEl = e.target.closest('.cdb-layer');
  if (layerEl) { onLayerPointerDown(e, layerEl); return; }
  if (pickingByTouch(e)) return;
  const stickerEl = e.target.closest('.cdb-sticker');
  if (stickerEl && getSelectedLayer()) selectLayer(null);
  if (!stickerEl) {
    select(null);
    const adding = e.shiftKey || e.ctrlKey || e.metaKey;
    if (getSelectedLayer() && !adding) selectLayer(null);
    startMarquee(e);
    const decoEl = e.target.closest('.cdb-deco');
    if (decoEl) showDecoMenu(decoEl, e);
    return;
  }
  e.preventDefault();
  const id = stickerEl.dataset.stickerId;
  const idx = store.state.images.stickers.findIndex((s) => s.id === id);
  if (idx < 0) return;
  const handle = e.target.closest('.cdb-handle')?.dataset.handle || 'move';
  if (getSelectedSticker() !== id) select(id);
  const st = store.state.images.stickers[idx];
  const start = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y, w: st.w, rot: st.rot || 0 };
  const rect = stickerEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dist0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
  const ang0 = Math.atan2(e.clientY - cy, e.clientX - cx);
  const scale = PX_PER_MM * zoom;
  let moved = false;

  const move = (ev) => {
    if (ev.pointerId !== e.pointerId || pinching) return;
    moved = true;
    const live = host.querySelector(`[data-sticker-id="${id}"]`);
    if (handle === 'move') {
      st.x = +(start.sx + (ev.clientX - start.x) / scale).toFixed(2);
      st.y = +(start.sy + (ev.clientY - start.y) / scale).toFixed(2);
      if (live) { live.style.left = `${st.x}mm`; live.style.top = `${st.y}mm`; }
    } else if (handle === 'scale') {
      const ratio = Math.hypot(ev.clientX - cx, ev.clientY - cy) / dist0;
      st.w = Math.max(2, +(start.w * ratio).toFixed(2));
      if (live) live.style.width = `${st.w}mm`;
    } else if (handle === 'rotate') {
      let rot = start.rot + ((Math.atan2(ev.clientY - cy, ev.clientX - cx) - ang0) * 180) / Math.PI;
      rot = ((rot + 540) % 360) - 180;
      if (ev.shiftKey) rot = Math.round(rot / 15) * 15;
      st.rot = +rot.toFixed(1);
      if (live) live.style.transform = `translate(-50%, -50%) rotate(${st.rot}deg)`;
    }
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    if (moved) commit(() => {}, { rebuild: 'images' });
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

// ------------------------------------------------------- editor libre

/** Donde están pintadas las capas: la hoja o la pegatina del CD. */
const stage = () => (surface().kind === 'cd' ? document.getElementById('label-host') : host);
/** Píxeles de pantalla por milímetro de la capa. */
const unit = (panel) => {
  const el = stage().querySelector(`.cdb-layers[data-panel="${panel}"]`);
  return el ? el.getBoundingClientRect().width / panelSize(panel).w : PX_PER_MM * zoom;
};

/** Pinta las guías de los imanes dentro del grupo de capas del panel. */
function showGuides(panel, guides, gaps = []) {
  const group = stage().querySelector(`.cdb-layers[data-panel="${panel}"]`);
  if (!group) return;
  group.querySelectorAll('.cdb-guide, .cdb-gap').forEach((g) => g.remove());
  for (const g of guides) {
    group.appendChild(h('div', { class: `cdb-guide cdb-guide-${g.axis}`, style: g.axis === 'x' ? { left: `${g.at}mm` } : { top: `${g.at}mm` } }));
  }
  // Mismo hueco a los dos lados.
  for (const g of gaps) {
    const [pos, cross, size] = g.axis === 'x' ? ['left', 'top', 'width'] : ['top', 'left', 'height'];
    group.appendChild(h('div', { class: `cdb-gap cdb-gap-${g.axis}`, style: { [pos]: `${g.from}mm`, [cross]: `${g.at}mm`, [size]: `${g.to - g.from}mm` } }));
  }
}

// Tras el primer redibujado el elemento cambia: se busca siempre el vivo.
const liveLayers = (id) => stage().querySelectorAll(`[data-layer-id="${id}"]`);
/** Lleva al elemento pintado la posición y el tamaño de la capa, sin redibujar la hoja. */
function placeLayer(l) {
  for (const el of liveLayers(l.id)) place(el, l);
}
function place(el, l) {
  Object.assign(el.style, { left: `${l.x}mm`, top: `${l.y}mm`, width: `${l.w}mm`, transform: `translate(-50%, -50%) rotate(${l.rot || 0}deg)` });
  if (l.type === 'text') { el.style.minHeight = `${l.h}mm`; el.style.fontSize = `${l.size * PT_MM}mm`; } else el.style.height = `${l.h}mm`;
}

/** Caja de varias capas: { panel, list, box }, o null si están en páginas distintas o no se pueden mover. */
function multiBox(ids) {
  const list = store.state.layers.filter((l) => ids.includes(l.id) && !l.locked);
  if (list.length < 2 || list.some((l) => l.panel !== list[0].panel)) return null;
  const heights = paintedHeights(ids);
  return { panel: list[0].panel, list, box: unionOf(list.map((l) => boundsOf(l, heights[l.id]))) };
}
function paintMultiBox(ids) {
  stage().querySelector('.cdb-multi')?.remove();
  const m = multiBox(ids);
  const root = m && stage().querySelector(`.cdb-layers[data-panel="${m.panel}"]`);
  if (!root) return;
  const { left, top, right, bottom } = m.box;
  root.appendChild(h('div', { class: 'cdb-multi', style: { left: `${left}mm`, top: `${top}mm`, width: `${right - left}mm`, height: `${bottom - top}mm` } },
    h('div', { class: 'cdb-handle cdb-handle-scale', 'data-handle': 'scale' }), h('div', { class: 'cdb-handle cdb-handle-rotate', 'data-handle': 'rotate' })));
}

/** Sigue el puntero hasta que se suelta. Sólo cuenta como arrastre a partir de 3 px. */
function drag(e, onMove, onEnd, slop = 3) {
  let moved = false;
  const move = (ev) => {
    if (ev.pointerId !== e.pointerId || pinching) return;
    if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < slop) return;
    moved = true;
    onMove(ev);
  };
  const up = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    for (const [n, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) window.removeEventListener(n, fn);
    onEnd(moved, ev);
  };
  for (const [n, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) window.addEventListener(n, fn);
}

const angleTo = (ev, cx, cy) => (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI;

/** Agrandar o girar juntas las elegidas, desde el centro de su caja. */
function onMultiPointerDown(e) {
  e.preventDefault();
  const kind = e.target.dataset.handle;
  const m = multiBox(getSelectedLayers());
  if (!m) return;
  const r = e.target.closest('.cdb-multi').getBoundingClientRect();
  const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
  const center = { cx: (m.box.left + m.box.right) / 2, cy: (m.box.top + m.box.bottom) / 2 };
  const starts = m.list.map((l) => ({ ...l }));
  const ids = m.list.map((l) => l.id);
  const dist = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
  const angle = angleTo(e, cx, cy);
  drag(e, (ev) => {
    let rot = angleTo(ev, cx, cy) - angle;
    if (ev.shiftKey) rot = Math.round(rot / 15) * 15;
    const next = transformAll(starts, kind === 'rotate' ? { ...center, rot } : { ...center, k: Math.max(0.05, Math.hypot(ev.clientX - cx, ev.clientY - cy) / dist) });
    for (const n of next) { const l = store.state.layers.find((x) => x.id === n.id); if (l) { Object.assign(l, n); placeLayer(l); } }
    if (kind === 'scale') paintMultiBox(ids);
  }, (moved) => { if (moved) commit(() => {}, { rebuild: 'layers' }); });
}

/** Recuadro con el ratón sobre la hoja vacía: elige las capas que toca. */
function startMarquee(e) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || !stage().querySelector('.cdb-layer:not(.locked)')) return;
  const add = e.shiftKey || e.ctrlKey || e.metaKey;
  const box = h('div', { class: 'marquee' });
  let rect;
  drag(e, (ev) => {
    if (!box.isConnected) document.body.appendChild(box);
    getSelection()?.removeAllRanges();
    rect = { left: Math.min(e.clientX, ev.clientX), top: Math.min(e.clientY, ev.clientY), right: Math.max(e.clientX, ev.clientX), bottom: Math.max(e.clientY, ev.clientY) };
    Object.assign(box.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.right - rect.left}px`, height: `${rect.bottom - rect.top}px` });
  }, (moved, ev) => {
    box.remove();
    if (!moved || ev.type === 'pointercancel') return;
    const hit = [...stage().querySelectorAll('.cdb-layer:not(.locked)')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.left < rect.right && r.right > rect.left && r.top < rect.bottom && r.bottom > rect.top;
    });
    if (hit.length) selectLayers(hit.map((el) => el.dataset.layerId), { add });
  });
}

const HOLD_MS = 450;
/** Eligiendo varias con el dedo, tocar fuera (o desplazar la hoja) no suelta lo elegido: se sale con «Listo». */
const pickingByTouch = (e) => isPicking() && e.pointerType !== 'mouse' && !!getSelectedLayer();

function onLayerPointerDown(e, layerEl) {
  e.preventDefault();
  if (getSelectedSticker()) select(null);
  const id = layerEl.dataset.layerId;
  if (e.shiftKey || e.ctrlKey || e.metaKey) { selectLayer(id, { add: true, group: true }); return; }
  const handle = e.target.closest('.cdb-handle')?.dataset.handle || 'move';
  const touch = e.pointerType !== 'mouse';
  // Eligiendo varias: tocar una la suma; tocar otra vez, sin moverla, la quita.
  const picked = isPicking() && handle === 'move' && getSelectedLayers().includes(id);
  if (isPicking() && !getSelectedLayers().includes(id)) { selectLayer(id, { add: true, group: true }); return; }
  // Pinchar una de las ya elegidas mueve todas; si no, se elige ésta (con su grupo).
  if (!getSelectedLayers().includes(id)) selectLayer(id, { group: true });
  const ids = getSelectedLayers();
  const { layers } = store.state;
  const moving = ids.map((x) => layers.find((l) => l.id === x)).filter((l) => l && !l.locked);
  const l = layers.find((x) => x.id === id);
  // El dedo quieto encima de una: a elegir varias.
  let hold = touch && handle === 'move' && !isPicking() ? setTimeout(() => {
    hold = 0;
    if (pinching || !getSelectedLayers().includes(id)) return;
    navigator.vibrate?.(12);
    setPicking(true);
    toast('Toca otros objetos para seleccionarlos también.', 'info', 4000);
  }, HOLD_MS) : 0;
  const slop = touch && handle === 'move' ? 7 : 3; // un dedo quieto tiembla un poco
  if (!l || l.locked) { drag(e, () => clearTimeout(hold), () => { clearTimeout(hold); if (picked) unpick(id); }, slop); return; }
  const rect = layerEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const start = { list: moving.map((m) => ({ m, x: m.x, y: m.y })), w: l.w, h: l.h, size: l.size, rot: l.rot || 0 };
  const dist0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
  const ang0 = angleTo(e, cx, cy);
  const scale = unit(l.panel);
  const rad = ((l.rot || 0) * Math.PI) / 180;
  // Los imanes miran lo que ocupa todo lo que se mueve en la página de la capa pinchada.
  const heights = paintedHeights(layers.map((x) => x.id));
  const boxOf = (x) => boundsOf(x, heights[x.id]);
  const box0 = unionOf(moving.filter((m) => m.panel === l.panel).map(boxOf));
  const others = layers.filter((x) => x.panel === l.panel && !x.hidden && !ids.includes(x.id)).map(boxOf);

  drag(e, (ev) => {
    clearTimeout(hold);
    if (handle === 'move') {
      let dx = (ev.clientX - e.clientX) / scale;
      let dy = (ev.clientY - e.clientY) / scale;
      // Con Mayús, sólo en horizontal o en vertical.
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const at = { left: box0.left + dx, right: box0.right + dx, top: box0.top + dy, bottom: box0.bottom + dy };
      const snap = ev.altKey || !viewOpt('use-snap') ? { dx: 0, dy: 0, guides: [], gaps: [] }
        : snapBox(at, others, { size: panelSize(l.panel), threshold: 6 / scale, extra: viewOpt('show-guides') ? guidesOf(l.panel) : null });
      if (ev.shiftKey) { if (dy === 0) snap.dy = 0; else snap.dx = 0; }
      for (const it of start.list) { it.m.x = +(it.x + dx + snap.dx).toFixed(2); it.m.y = +(it.y + dy + snap.dy).toFixed(2); placeLayer(it.m); }
      if (start.list.length > 1) paintMultiBox(ids);
      showGuides(l.panel, snap.guides, snap.gaps);
      return;
    }
    if (handle === 'scale') {
      const ratio = Math.max(0.05, Math.hypot(ev.clientX - cx, ev.clientY - cy) / dist0);
      l.w = Math.max(1, +(start.w * ratio).toFixed(2));
      l.h = Math.max(0.2, +(start.h * ratio).toFixed(2));
      if (l.type === 'text') l.size = Math.max(2, +(start.size * ratio).toFixed(2));
    } else if (handle === 'width' || handle === 'height') {
      // Distancia al centro medida a lo largo del eje de la capa (aunque esté girada).
      const px = ev.clientX - cx;
      const py = ev.clientY - cy;
      const along = handle === 'width' ? px * Math.cos(rad) + py * Math.sin(rad) : -px * Math.sin(rad) + py * Math.cos(rad);
      l[handle === 'width' ? 'w' : 'h'] = Math.max(1, +((2 * Math.abs(along)) / scale).toFixed(2));
    } else if (handle === 'rotate') {
      let rot = start.rot + angleTo(ev, cx, cy) - ang0;
      rot = ((rot + 540) % 360) - 180;
      if (ev.shiftKey || Math.abs(rot % 90) < 2 || Math.abs(rot % 90) > 88) rot = ev.shiftKey ? Math.round(rot / 15) * 15 : Math.round(rot / 90) * 90;
      l.rot = +rot.toFixed(1);
    }
    placeLayer(l);
  }, (moved, ev) => {
    clearTimeout(hold);
    showGuides(l.panel, []);
    if (moved) commit(() => {}, { rebuild: 'layers' });
    else if (picked && ev.type === 'pointerup') unpick(id);
  }, slop);
}

/** Quita una (con su grupo) de las elegidas; al quitar la última, se acaba de elegir. */
let unpickedAt = 0;
function unpick(id) {
  unpickedAt = Date.now(); // dos toques seguidos son quitar, no un doble clic
  selectLayer(id, { add: true, group: true });
  if (!getSelectedLayer()) selectLayer(null);
}

/** Doble clic: en un grupo, elige sólo esa capa; si es un texto, se edita en el inspector. */
function onDoubleClick(e) {
  const el = e.target.closest('.cdb-layer');
  if (!el || isPicking() || Date.now() - unpickedAt < 600) return;
  selectLayer(el.dataset.layerId);
  const l = store.state.layers.find((x) => x.id === el.dataset.layerId);
  if (l?.asset && store.assets[l.asset] && (l.type === 'gen' || l.fit === 'cover')) { openCropper(l.asset, { layer: l.id }); return; }
  if (!el.matches('.cdb-layer-text')) return;
  document.dispatchEvent(new CustomEvent('cdb-edit'));
  requestAnimationFrame(() => {
    const ta = document.querySelector('#inspector [data-layer-text], #tool-body [data-layer-text]');
    if (ta && ta.offsetParent) { ta.focus(); ta.select(); }
  });
}

function onLayerKey(e) {
  const ids = getSelectedLayers();
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  // Pegar y elegir todo valen sin nada elegido.
  if (mod && !e.altKey && !e.shiftKey && ((key === 'v' && pasteLayers()) || (key === 'a' && selectAllLayers()))) { e.preventDefault(); return true; }
  if (!ids.length) return false;
  const step = e.shiftKey ? 5 : 0.5;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (e.key === 'Delete' || e.key === 'Backspace') removeLayers(ids);
  else if (moves[e.key]) nudgeLayers(ids, ...moves[e.key]);
  else if (mod && key === 'd') duplicateLayers(ids);
  else if (mod && (key === 'c' || key === 'x') && String(getSelection())) return false; // copia ese texto
  else if (mod && key === 'c') copyLayers(ids);
  else if (mod && key === 'x') { copyLayers(ids); removeLayers(ids); }
  else if (mod && key === 'g') { if (e.shiftKey) ungroupLayers(ids); else groupLayers(ids); }
  else if (mod && e.key === ']') reorderLayer(ids, e.shiftKey ? 'front' : 'up');
  else if (mod && e.key === '[') reorderLayer(ids, e.shiftKey ? 'back' : 'down');
  else if (e.key === 'Escape') selectLayer(null);
  else return false;
  e.preventDefault();
  return true;
}

function onKey(e) {
  if (e.target.closest?.('input, textarea, select, [contenteditable], dialog') || document.body.dataset.ws !== 'design') return;
  if (onLayerKey(e)) return;
  const id = getSelectedSticker();
  if (!id || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const idx = store.state.images.stickers.findIndex((s) => s.id === id);
  if (idx < 0) return;
  const step = e.shiftKey ? 5 : 0.5;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    setSelectedSticker(null);
    commit((s) => { s.images.stickers.splice(idx, 1); }, { rebuild: 'images' });
  } else if (moves[e.key]) {
    e.preventDefault();
    const [dx, dy] = moves[e.key];
    commit((s) => { s.images.stickers[idx].x += dx; s.images.stickers[idx].y += dy; }, { key: `nudge.${id}`, rebuild: 'images' });
  } else if (e.key === 'Escape') {
    select(null);
  }
}

// --------------------------------------------------------------- avisos

// Tamaño en píxeles de cada imagen (se mide una vez, al cargarla).
const imageSizes = new Map();
function imageSize(id) {
  if (imageSizes.has(id)) return imageSizes.get(id);
  const url = store.assets[id];
  if (!url) return null;
  imageSizes.set(id, null);
  const img = new Image();
  img.onload = () => { imageSizes.set(id, { w: img.naturalWidth, h: img.naturalHeight }); schedule(); };
  img.src = url;
  return null;
}

/**
 * Resolución efectiva de la imagen de fondo y la portada: se busca en la hoja
 * dónde se pinta cada una (como fondo CSS o como <img>), se mide su tamaño en
 * milímetros y se calcula a cuántos ppp sale con «cubrir».
 */
function lowResWarnings(state, sheet) {
  const out = [];
  const check = [['background', 'La imagen de fondo'], ['cover', 'La portada']];
  const mmPerPx = 1 / (PX_PER_MM * zoom);
  for (const [key, name] of check) {
    const id = state.images[key];
    const url = id && store.assets[id];
    if (!url) continue;
    const size = imageSize(id);
    if (!size) continue;
    let worst = Infinity;
    for (const { el, bg } of photoFrames(sheet, url)) {
      const r = el.getBoundingClientRect();
      const w = r.width * mmPerPx;
      const hgt = r.height * mmPerPx;
      if (w < 5 || hgt < 5) continue;
      // Ancho de la imagen: el zoom de un <img> ya va en su caja; el de un fondo CSS, en su tamaño.
      const zoomed = bg ? /([\d.]+)% auto$/.exec(el.style.backgroundSize) : null;
      const shownW = zoomed ? (w * parseFloat(zoomed[1])) / 100 : Math.max(w, hgt * (size.w / size.h));
      worst = Math.min(worst, size.w / (shownW / 25.4));
    }
    if (!Number.isFinite(worst)) continue;
    const dpi = Math.round(worst);
    if (dpi < 150) out.push({ bad: true, text: `${name} (${size.w} × ${size.h} px) se imprimirá a ${dpi} ppp y puede verse pixelada. Usa una imagen de mayor resolución o reduce el zoom.` });
    else if (dpi < 220) out.push({ bad: false, text: `${name} se imprimirá a ${dpi} ppp. Es una resolución aceptable; a 300 ppp tendría más nitidez.` });
  }
  return out;
}

function renderWarnings() {
  const { state } = store;
  const items = [];
  // Nivel: bad (saldrá mal), warn (conviene mirarlo) o info.
  const warning = (level, ...content) => h('div', { class: `warning ${level}`, 'data-level': level }, icon(level === 'info' ? 'info' : 'alert', { size: 16 }), h('div', {}, ...content));
  const total = totalSeconds(state.tracks);
  if (total > CD_LIMIT_SECONDS) {
    items.push(warning('bad', `La duración total (${formatTotal(total, 'mmss')}) supera los 80 minutos de un CD-R.`));
  }
  const missing = state.tracks.filter((t) => t.duration == null).length;
  if (missing) items.push(warning('warn', `${missing} ${missing === 1 ? 'canción no tiene' : 'canciones no tienen'} duración.`));
  if (lastAnalysis.vertical) {
    items.push(warning('bad', state.autoFit === false
      ? 'La lista no cabe en la página. Activa «Reducir la lista si no cabe» en «Propiedades», o reduce el tamaño de letra, la altura de fila o los márgenes.'
      : `Las ${state.tracks.length} canciones no caben ni con la letra al ${Math.round(FIT_MIN_SCALE * 100)} %. Prueba una plantilla de dos o tres columnas (Dos columnas, Periódico, Ticket…), reduce los márgenes o reparte el disco en dos libretos.`));
  } else if (fitScale < 1 || fitCols > 1 && currentStyle(state).columns === 'auto') {
    const parts = [];
    if (fitCols > 1 && currentStyle(state).columns === 'auto') parts.push('la lista se ha repartido en dos columnas');
    if (fitScale < 1) parts.push(`el texto de la lista se ha reducido al ${Math.round(fitScale * 100)} % (igual en todas las filas)`);
    items.push(warning('info', `Para que quepan las ${state.tracks.length} canciones, ${parts.join(' y ')}. Se puede cambiar en «Propiedades».`));
  }
  const style = currentStyle(state);
  for (const o of lastAnalysis.overflow) {
    const t = state.tracks[o.index];
    if (!t) continue;
    const msg = h('span', {}, h('a', { class: 'warn-link', text: `El título ${o.index + 1} «${o.title}»`, title: 'Ir a esta canción', href: '#' }), ' no cabe. ');
    msg.firstChild.addEventListener('click', (e) => { e.preventDefault(); onEditTrack(o.index); });
    if (o.suggestion) {
      msg.append('Propuesta: ', h('b', { text: `«${o.suggestion}»` }));
      items.push(warning('warn', msg, button('Usar la abreviatura', () => {
        commit((s) => {
          s.tracks[o.index].shortTitle = o.suggestion;
          s.styles[s.templateId] = { ...currentStyle(s), useShortTitles: true };
        }, { rebuild: true });
      }, { class: 'small' })));
    } else {
      msg.append(style.useShortTitles && t.shortTitle ? 'La versión abreviada tampoco cabe.' : 'Escribe una versión abreviada en «Canciones».');
      items.push(warning('warn', msg));
    }
  }
  if (lastAnalysis.overflow.length > 1 && lastAnalysis.overflow.some((o) => o.suggestion)) {
    items.unshift(warning('warn', `${lastAnalysis.overflow.length} títulos no caben en el diseño. `, button('Usar todas las abreviaturas propuestas', () => {
      commit((s) => {
        for (const o of lastAnalysis.overflow) if (o.suggestion && s.tracks[o.index]) s.tracks[o.index].shortTitle = o.suggestion;
        s.styles[s.templateId] = { ...currentStyle(s), useShortTitles: true };
      }, { rebuild: true });
    }, { class: 'small primary' })));
  }
  // Imágenes con poca resolución para el tamaño al que se imprimen.
  for (const w of lowResWarnings(state, host)) items.push(warning(w.bad ? 'bad' : 'warn', w.text));
  warningsEl.replaceChildren(...items);
  warningsEl.hidden = !items.length;
  const level = ['bad', 'warn', 'info'].find((l) => items.some((i) => i.dataset.level === l)) || 'ok';
  document.dispatchEvent(new CustomEvent('cdb-warnings', { detail: { count: items.length, level, empty: !state.tracks.length } }));
  markTrackRows();
}

/** Señala en la pestaña «Canciones» las filas cuyo título no cabe. */
export function markTrackRows() {
  const bad = new Map(lastAnalysis.overflow.map((o) => [store.state.tracks[o.index]?.id, o]));
  for (const row of document.querySelectorAll('.track-row')) {
    const o = bad.get(row.dataset.id);
    row.classList.toggle('overflow', !!o);
    row.title = o ? `No cabe en el diseño${o.suggestion ? `. Propuesta: «${o.suggestion}»` : ''}` : '';
  }
}
