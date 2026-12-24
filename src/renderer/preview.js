// Vista previa en vivo, zoom, edición de stickers con el ratón y avisos.
import { store, commit } from './store.js';
import { t } from './i18n.js';
import { renderFitted, renderSheet, scaledState, mountSheet, analyzeSheet, FIT_MIN_SCALE, h } from '../shared/render.js';
import { isMultipage, spreads, spreadLabel, listPage, pageForPanel } from '../shared/pages.js';
import { sheetWidth, PANEL_MM, currentStyle } from '../shared/model.js';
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
const sizeLabel = document.getElementById('size-label');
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

// ------------------------------------------------ librito de varias páginas

let spreadIdx = null; // pliego que se ve (null = el de la lista)
let fitHost = null;   // hoja oculta donde se calcula el ajuste de la lista

/** Páginas del pliego que se ve, o null si el librito es de una sola hoja. */
export function getSpread() {
  const { state } = store;
  if (!isMultipage(state)) return null;
  const all = spreads(state);
  if (spreadIdx === null || spreadIdx >= all.length) spreadIdx = Math.max(0, all.findIndex((sp) => sp.includes(listPage(state))));
  return all[spreadIdx];
}

/** Lleva la vista al pliego donde está esa página. */
export function showPage(page) {
  if (!isMultipage(store.state) || !page) return;
  const i = spreads(store.state).findIndex((sp) => sp.includes(page));
  if (i >= 0 && i !== spreadIdx) { spreadIdx = i; autoFit = true; schedule(); }
}

function renderSpreadNav() {
  const nav = document.getElementById('spread-nav');
  if (!nav) return;
  const { state } = store;
  if (!isMultipage(state)) { nav.hidden = true; nav.replaceChildren(); return; }
  nav.hidden = false;
  const current = getSpread();
  nav.replaceChildren(...spreads(state).map((sp, i) => {
    const b = h('button', { type: 'button', class: `spread-btn${sp === current ? ' on' : ''}`, text: spreadLabel(state, sp), 'aria-pressed': String(sp === current), title: sp.length > 1 ? `Páginas ${sp[0]} y ${sp[1]}` : `Página ${sp[0]}` });
    b.addEventListener('click', () => { spreadIdx = i; autoFit = true; selectLayer(null); schedule(); });
    return b;
  }));
}

export function initPreview({ selectionChanged, editTrack }) {
  document.addEventListener('cdb-show-panel', (e) => showPage(pageForPanel(store.state, e.detail?.panel)));
  onSelectionChange = selectionChanged;
  onEditTrack = editTrack || onEditTrack;
  safeToggle.addEventListener('change', () => schedule());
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
  window.addEventListener('keydown', onKey);
  document.fonts.addEventListener('loadingdone', () => schedule());
}

export function toggleSafe() {
  safeToggle.checked = !safeToggle.checked;
  schedule();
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
  const opts = { editor: true, showSafe: safeToggle.checked, selectedSticker: getSelectedSticker(), selectedLayer: many.length === 1 ? many[0] : null };
  const spread = getSpread();
  let fitted;
  if (spread && !spread.includes(listPage(state))) {
    // La lista no está en este pliego: el ajuste se calcula aparte (para que
    // el PDF salga igual) y se pinta el pliego con esa escala.
    if (!fitHost) {
      fitHost = document.createElement('div');
      fitHost.style.cssText = 'position:fixed;left:-30000px;top:0;visibility:hidden';
      document.body.appendChild(fitHost);
    }
    const f = renderFitted(state, assets, { editor: false, spread: [listPage(state)] }, (s) => mountSheet(fitHost, s));
    const sheet = renderSheet(scaledState(state, f.scale, f.cols), assets, { ...opts, spread });
    mountSheet(host, sheet);
    fitHost.replaceChildren();
    fitted = { ...f, sheet };
  } else {
    fitted = renderFitted(state, assets, { ...opts, spread }, (s) => mountSheet(host, s));
  }
  const { sheet } = fitted;
  renderSpreadNav();
  // Varias capas elegidas: se marcan todas (sin tiradores).
  if (many.length > 1) for (const id of many) host.querySelector(`[data-layer-id="${id}"]`)?.classList.add('selected', 'multi');
  fitScale = fitted.scale;
  fitCols = fitted.cols;
  const W = sheetWidth(state, spread);
  sizeLabel.textContent = t(W > PANEL_MM ? 'stage.sizeBooklet' : 'stage.size', { w: W, h: PANEL_MM });
  if (W !== lastWidth) { lastWidth = W; autoFit = true; }
  if (autoFit) fit(); else applyZoom();
  lastAnalysis = analyzeSheet(sheet);
  renderWarnings();
}

function applyZoom() {
  const W = sheetWidth(store.state, getSpread()) * PX_PER_MM;
  const H = PANEL_MM * PX_PER_MM;
  host.style.transform = `scale(${zoom})`;
  frame.style.width = `${W * zoom}px`;
  frame.style.height = `${H * zoom}px`;
  zoomLabel.textContent = `${Math.round(zoom * 100)} %`;
  document.dispatchEvent(new CustomEvent('cdb-zoom', { detail: { zoom } }));
  // La cuadrícula de la plancha de corte va en milímetros reales.
  canvas.style.setProperty('--mm', `${PX_PER_MM * zoom}px`);
}

export function fit() {
  const W = sheetWidth(store.state, getSpread()) * PX_PER_MM;
  const H = PANEL_MM * PX_PER_MM;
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
export const zoomIn = () => setZoom(zoom * 1.2);
export const zoomOut = () => setZoom(zoom / 1.2);

// ------------------------------------------------------------ stickers

function select(id) {
  if (getSelectedSticker() === id) return;
  setSelectedSticker(id);
  schedule();
  onSelectionChange();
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
    toast(`«${label}» oculto. Ctrl+Z para recuperarlo, o en Diseño → Adornos.`, 'ok', 5000);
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
    if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 3) return;
    moved = true;
    const dx = (ev.clientX - start.x) / scale;
    const dy = (ev.clientY - start.y) / scale;
    if (handle === 'move') {
      if (start.list.length === 1) {
        const snap = ev.altKey
          ? { x: start.list[0].x + dx, y: start.list[0].y + dy, guides: [] }
          : snapMove(l, start.list[0].x + dx, start.list[0].y + dy, layers, { threshold: 6 / scale });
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
  requestAnimationFrame(() => {
    const ta = document.querySelector('#inspector:not([hidden]) [data-layer-text], .layer-inspector-inline [data-layer-text]');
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
  if (e.target.closest?.('input, textarea, select, [contenteditable], dialog')) return;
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
    const probe = url.slice(120, 220);
    let worst = Infinity;
    for (const el of sheet.querySelectorAll('img, [style*="background"]')) {
      const src = el.tagName === 'IMG' ? el.getAttribute('src') : el.style.backgroundImage;
      if (!src || !src.includes(probe)) continue;
      const r = el.getBoundingClientRect();
      const w = r.width * mmPerPx;
      const hgt = r.height * mmPerPx;
      if (w < 5 || hgt < 5) continue;
      const shownW = Math.max(w, hgt * (size.w / size.h)); // ancho de la imagen al cubrir la caja
      worst = Math.min(worst, size.w / (shownW / 25.4));
    }
    if (!Number.isFinite(worst)) continue;
    const dpi = Math.round(worst);
    if (dpi < 150) out.push({ bad: true, text: `⚠ ${name} (${size.w} × ${size.h} px) sale a ${dpi} ppp al imprimirla: se verá pixelada. Usa una más grande o con menos zoom.` });
    else if (dpi < 220) out.push({ bad: false, text: `${name} sale a ${dpi} ppp al imprimirla. Se verá bien, pero con más resolución quedaría más nítida.` });
  }
  return out;
}

function renderWarnings() {
  const { state } = store;
  const items = [];
  const total = totalSeconds(state.tracks);
  if (total > CD_LIMIT_SECONDS) {
    items.push(h('div', { class: 'warning bad' }, `⚠ El total (${formatTotal(total, 'mmss')}) supera los 80 minutos de un CD-R.`));
  }
  const missing = state.tracks.filter((t) => t.duration == null).length;
  if (missing) items.push(h('div', { class: 'warning' }, `${missing} ${missing === 1 ? 'canción no tiene' : 'canciones no tienen'} duración.`));
  if (lastAnalysis.vertical) {
    items.push(h('div', { class: 'warning bad' }, state.autoFit === false
      ? '⚠ La lista no cabe en la página: activa «Ajustar la letra si no cabe» (Diseño), o reduce el tamaño de letra, la altura de fila o los márgenes.'
      : `⚠ No caben ${state.tracks.length} canciones ni con la letra al ${Math.round(FIT_MIN_SCALE * 100)} %: prueba una plantilla de dos o tres columnas (Dos columnas, Periódico, Ticket…), reduce márgenes o reparte el disco en dos libritos.`));
  } else if (fitScale < 1 || fitCols > 1 && currentStyle(state).columns === 'auto') {
    const parts = [];
    if (fitCols > 1 && currentStyle(state).columns === 'auto') parts.push('la lista se ha repartido en dos columnas');
    if (fitScale < 1) parts.push(`la letra de la lista se ha reducido al ${Math.round(fitScale * 100)} % (igual en todas las filas)`);
    items.push(h('div', { class: 'warning info' }, `ℹ Para que quepan las ${state.tracks.length} canciones, ${parts.join(' y ')}. Se puede cambiar en «Diseño».`));
  }
  const style = currentStyle(state);
  for (const o of lastAnalysis.overflow) {
    const t = state.tracks[o.index];
    if (!t) continue;
    const msg = h('span', {}, h('a', { class: 'warn-link', text: `El título ${o.index + 1} «${o.title}»`, title: 'Ir a esta canción', href: '#' }), ' no cabe. ');
    msg.firstChild.addEventListener('click', (e) => { e.preventDefault(); onEditTrack(o.index); });
    if (o.suggestion) {
      msg.append('Propuesta: ', h('b', { text: `«${o.suggestion}»` }));
      items.push(h('div', { class: 'warning' }, msg, button('Usar abreviatura', () => {
        commit((s) => {
          s.tracks[o.index].shortTitle = o.suggestion;
          s.styles[s.templateId] = { ...currentStyle(s), useShortTitles: true };
        }, { rebuild: true });
      }, { class: 'small' })));
    } else {
      msg.append(style.useShortTitles && t.shortTitle ? 'La versión abreviada tampoco cabe.' : 'Escribe una versión abreviada en «Canciones».');
      items.push(h('div', { class: 'warning' }, msg));
    }
  }
  if (lastAnalysis.overflow.length > 1 && lastAnalysis.overflow.some((o) => o.suggestion)) {
    items.unshift(h('div', { class: 'warning' }, `${lastAnalysis.overflow.length} títulos no caben. `, button('Usar todas las abreviaturas propuestas', () => {
      commit((s) => {
        for (const o of lastAnalysis.overflow) if (o.suggestion && s.tracks[o.index]) s.tracks[o.index].shortTitle = o.suggestion;
        s.styles[s.templateId] = { ...currentStyle(s), useShortTitles: true };
      }, { rebuild: true });
    }, { class: 'small primary' })));
  }
  // Imágenes con poca resolución para el tamaño al que se imprimen.
  for (const w of lowResWarnings(state, host)) items.push(h('div', { class: `warning${w.bad ? ' bad' : ''}` }, w.text));
  warningsEl.replaceChildren(...items);
  warningsEl.hidden = !items.length;
  document.dispatchEvent(new CustomEvent('cdb-warnings', { detail: { count: items.length, bad: items.some((i) => i.classList.contains('bad')) } }));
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
