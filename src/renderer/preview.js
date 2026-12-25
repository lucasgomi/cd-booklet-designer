// Vista previa en vivo, zoom, edición de stickers con el ratón y avisos.
import { photoFrames } from '../shared/photo-view.js';
import { icon } from './icons.js';
import { store, commit } from './store.js';
import { t } from './i18n.js';
import { renderFitted, renderSheet, scaledState, mountSheet, analyzeSheet, FIT_MIN_SCALE, h } from '../shared/render.js';
import { isMultipage, spreads, listPage } from '../shared/pages.js';
import { PANEL_MM, currentStyle } from '../shared/model.js';
import { renderTray, renderSpine } from '../shared/tray.js';
import { surface, showPanel, onSurfaceChange } from './surfaces.js';
import { initCanvasTools, redrawRulers, drawUserGuides, guidesOf, viewOpt } from './canvas-tools.js';
import { initStrip, refreshStrip } from './strip.js';
import { totalSeconds, formatTotal, CD_LIMIT_SECONDS } from '../shared/time.js';
import { getSelectedSticker, setSelectedSticker } from './panels/images.js';
import { button, toast } from './ui.js';
import { getTemplate } from '../shared/templates/index.js';
import { snapMove, PT_MM } from '../shared/layers.js';
import { getSelectedLayer, getSelectedLayers, selectLayer, removeLayers, duplicateLayers, reorderLayer, nudgeLayers } from './panels/layers.js';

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
  canvas.addEventListener('pointerdown', (e) => {
    if (e.target === canvas || e.target === frame) { select(null); if (getSelectedLayer()) selectLayer(null); hideDecoMenu(); }
  });
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });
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
    if (s.kind === 'tray') mountSheet(host, renderTray(scaled, assets, { editor: true }));
    else if (s.kind === 'spine') mountSheet(host, renderSpine(state));
    else if (s.kind === 'sheet') mountSheet(host, renderSheet(scaled, assets, opts));
    else host.replaceChildren();
  }
  // Varias capas elegidas: se marcan todas (sin tiradores).
  if (many.length > 1) for (const id of many) host.querySelector(`[data-layer-id="${id}"]`)?.classList.add('selected', 'multi');
  fitScale = fitted.scale;
  fitCols = fitted.cols;
  if (s.id !== lastWidth) { lastWidth = s.id; autoFit = true; }
  if (autoFit) fit(); else applyZoom();
  lastAnalysis = analyzeSheet(measured);
  if (!showsList) fitHost.replaceChildren();
  refreshStrip();
  renderWarnings();
}

function applyZoom() {
  canvas.parentElement.classList.toggle('zoomed', !autoFit);
  const s = surface();
  const k = PX_PER_MM * zoom;
  // El lomo se dibuja tumbado, para poder leerlo.
  host.style.transform = s.kind === 'spine' ? `translateY(${s.h * k}px) scale(${zoom}) rotate(-90deg)` : `scale(${zoom})`;
  frame.style.width = `${s.w * k}px`;
  frame.style.height = `${s.h * k}px`;
  if (s.kind !== 'cd') zoomLabel.textContent = `${Math.round(zoom * 100)} %`;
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
    toast(`«${label}» oculto. Ctrl+Z para recuperarlo, o en Propiedades → Adornos.`, 'ok', 5000);
  }, { class: 'small primary' }));
  canvas.appendChild(menu);
}

function onPointerDown(e) {
  hideDecoMenu();
  const layerEl = e.target.closest('.cdb-layer');
  if (layerEl) { onLayerPointerDown(e, layerEl); return; }
  const stickerEl = e.target.closest('.cdb-sticker');
  if (stickerEl && getSelectedLayer()) selectLayer(null);
  if (!stickerEl) {
    select(null);
    if (getSelectedLayer()) selectLayer(null);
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

/** Pinta las guías de los imanes dentro del grupo de capas del panel. */
function showGuides(panel, guides) {
  const group = host.querySelector(`.cdb-layers[data-panel="${panel}"]`);
  if (!group) return;
  group.querySelectorAll('.cdb-guide').forEach((g) => g.remove());
  for (const g of guides) {
    group.appendChild(h('div', { class: `cdb-guide cdb-guide-${g.axis}`, style: g.axis === 'x' ? { left: `${g.at}mm` } : { top: `${g.at}mm` } }));
  }
}

function onLayerPointerDown(e, layerEl) {
  e.preventDefault();
  if (getSelectedSticker()) select(null);
  const id = layerEl.dataset.layerId;
  const additive = e.shiftKey || e.ctrlKey || e.metaKey;
  if (additive) { selectLayer(id, { add: true }); return; }
  const selected = getSelectedLayers();
  // Pinchar una de las ya elegidas mueve todas; si no, se elige sólo ésta.
  const group = selected.includes(id) && selected.length > 1 ? selected : [id];
  if (!(selected.length === 1 && selected[0] === id) && group.length === 1) selectLayer(id);
  const layers = store.state.layers;
  const moving = group.map((x) => layers.find((l) => l.id === x)).filter((l) => l && !l.locked);
  const l = layers.find((x) => x.id === id);
  if (!l || l.locked) return;
  const handle = e.target.closest('.cdb-handle')?.dataset.handle || 'move';
  const rect = layerEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const start = { x: e.clientX, y: e.clientY, list: moving.map((m) => ({ m, x: m.x, y: m.y })), w: l.w, h: l.h, size: l.size, rot: l.rot || 0 };
  const dist0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
  const ang0 = Math.atan2(e.clientY - cy, e.clientX - cx);
  const scale = PX_PER_MM * zoom;
  const rad = ((l.rot || 0) * Math.PI) / 180;
  let moved = false;
  // Tras el primer redibujado el elemento cambia: se busca siempre el vivo.
  const live = (x) => host.querySelector(`[data-layer-id="${x}"]`);
  const place = (m) => { const el = live(m.id); if (el) { el.style.left = `${m.x}mm`; el.style.top = `${m.y}mm`; } };

  const move = (ev) => {
    if (ev.pointerId !== e.pointerId || pinching) return;
    if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 3) return;
    moved = true;
    const dx = (ev.clientX - start.x) / scale;
    const dy = (ev.clientY - start.y) / scale;
    if (handle === 'move') {
      if (start.list.length === 1) {
        const snap = ev.altKey || !viewOpt('use-snap')
          ? { x: start.list[0].x + dx, y: start.list[0].y + dy, guides: [] }
          : snapMove(l, start.list[0].x + dx, start.list[0].y + dy, layers, { threshold: 6 / scale, extra: viewOpt('show-guides') ? guidesOf(l.panel) : null });
        l.x = +snap.x.toFixed(2);
        l.y = +snap.y.toFixed(2);
        place(l);
        showGuides(l.panel, snap.guides);
      } else {
        for (const it of start.list) { it.m.x = +(it.x + dx).toFixed(2); it.m.y = +(it.y + dy).toFixed(2); place(it.m); }
      }
    } else if (handle === 'scale') {
      const ratio = Math.max(0.05, Math.hypot(ev.clientX - cx, ev.clientY - cy) / dist0);
      l.w = Math.max(1, +(start.w * ratio).toFixed(2));
      l.h = Math.max(0.2, +(start.h * ratio).toFixed(2));
      if (l.type === 'text') l.size = Math.max(2, +(start.size * ratio).toFixed(2));
      const el = live(l.id);
      if (el) {
        el.style.width = `${l.w}mm`;
        if (l.type === 'text') { el.style.minHeight = `${l.h}mm`; el.style.fontSize = `${l.size * PT_MM}mm`; } else el.style.height = `${l.h}mm`;
      }
    } else if (handle === 'width' || handle === 'height') {
      // Distancia al centro medida a lo largo del eje de la capa (aunque esté girada).
      const px = ev.clientX - cx;
      const py = ev.clientY - cy;
      const along = handle === 'width' ? px * Math.cos(rad) + py * Math.sin(rad) : -px * Math.sin(rad) + py * Math.cos(rad);
      const size = Math.max(1, +((2 * Math.abs(along)) / scale).toFixed(2));
      const el = live(l.id);
      if (handle === 'width') { l.w = size; if (el) el.style.width = `${l.w}mm`; } else { l.h = size; if (el) el.style.height = `${l.h}mm`; }
    } else if (handle === 'rotate') {
      let rot = start.rot + ((Math.atan2(ev.clientY - cy, ev.clientX - cx) - ang0) * 180) / Math.PI;
      rot = ((rot + 540) % 360) - 180;
      if (ev.shiftKey || Math.abs(rot % 90) < 2 || Math.abs(rot % 90) > 88) rot = ev.shiftKey ? Math.round(rot / 15) * 15 : Math.round(rot / 90) * 90;
      l.rot = +rot.toFixed(1);
      const el = live(l.id);
      if (el) el.style.transform = `translate(-50%, -50%) rotate(${l.rot}deg)`;
    }
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    showGuides(l.panel, []);
    if (moved) commit(() => {}, { rebuild: 'layers' });
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

/** Doble clic en un texto: se edita en el inspector. */
function onDoubleClick(e) {
  const el = e.target.closest('.cdb-layer-text');
  if (!el) return;
  selectLayer(el.dataset.layerId);
  document.dispatchEvent(new CustomEvent('cdb-edit'));
  requestAnimationFrame(() => {
    const ta = document.querySelector('#inspector [data-layer-text], #tool-body [data-layer-text]');
    if (ta && ta.offsetParent) { ta.focus(); ta.select(); }
  });
}

function onLayerKey(e) {
  const ids = getSelectedLayers();
  if (!ids.length) return false;
  const mod = e.ctrlKey || e.metaKey;
  const step = e.shiftKey ? 5 : 0.5;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (e.key === 'Delete' || e.key === 'Backspace') removeLayers(ids);
  else if (moves[e.key]) nudgeLayers(ids, ...moves[e.key]);
  else if (mod && e.key.toLowerCase() === 'd') duplicateLayers(ids);
  else if (mod && e.key === ']') reorderLayer(ids[ids.length - 1], e.shiftKey ? 'front' : 'up');
  else if (mod && e.key === '[') reorderLayer(ids[ids.length - 1], e.shiftKey ? 'back' : 'down');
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
    if (dpi < 150) out.push({ bad: true, text: `${name} (${size.w} × ${size.h} px) sale a ${dpi} ppp al imprimirla: se verá pixelada. Usa una más grande o con menos zoom.` });
    else if (dpi < 220) out.push({ bad: false, text: `${name} sale a ${dpi} ppp al imprimirla. Se verá bien, pero con más resolución quedaría más nítida.` });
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
    items.push(warning('bad', `El total (${formatTotal(total, 'mmss')}) supera los 80 minutos de un CD-R.`));
  }
  const missing = state.tracks.filter((t) => t.duration == null).length;
  if (missing) items.push(warning('warn', `${missing} ${missing === 1 ? 'canción no tiene' : 'canciones no tienen'} duración.`));
  if (lastAnalysis.vertical) {
    items.push(warning('bad', state.autoFit === false
      ? 'La lista no cabe en la página: activa «Ajustar la letra si no cabe» (Propiedades), o reduce el tamaño de letra, la altura de fila o los márgenes.'
      : `No caben ${state.tracks.length} canciones ni con la letra al ${Math.round(FIT_MIN_SCALE * 100)} %: prueba una plantilla de dos o tres columnas (Dos columnas, Periódico, Ticket…), reduce márgenes o reparte el disco en dos libritos.`));
  } else if (fitScale < 1 || fitCols > 1 && currentStyle(state).columns === 'auto') {
    const parts = [];
    if (fitCols > 1 && currentStyle(state).columns === 'auto') parts.push('la lista se ha repartido en dos columnas');
    if (fitScale < 1) parts.push(`la letra de la lista se ha reducido al ${Math.round(fitScale * 100)} % (igual en todas las filas)`);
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
      items.push(warning('warn', msg, button('Usar abreviatura', () => {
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
    items.unshift(warning('warn', `${lastAnalysis.overflow.length} títulos no caben. `, button('Usar todas las abreviaturas propuestas', () => {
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
