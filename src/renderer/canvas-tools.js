// Ayudas del lienzo que no se imprimen: reglas en milímetros, guías (se sacan
// arrastrando desde la regla), cuadrícula y la mano para mover la vista.
import { store, commit } from './store.js';
import { h } from './ui.js';
import { t } from './i18n.js';
import { getPref, setPref } from './prefs.js';
import { onThemeChange } from './theme.js';
import { visiblePanels, surface } from './surfaces.js';
import { panelSize } from '../shared/layers.js';
import { PANEL_MM } from '../shared/model.js';

const $ = (id) => document.getElementById(id);
let zoom = () => 1;
let mode = 'select';
let spaceDown = false;
const PX = 96 / 25.4;

export const viewOpt = (k) => !!$(k)?.checked;

// --------------------------------------------------------------- reglas

const STEPS = [1, 2, 5, 10, 20, 50, 100];

function drawRuler(cv, axis) {
  const box = cv.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(box.width * dpr);
  const hgt = Math.round(box.height * dpr);
  if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; }
  const g = cv.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const fg = css.getPropertyValue('--ruler-fg').trim();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, box.width, box.height);
  const fr = $('sheet-frame').getBoundingClientRect();
  const isX = axis === 'x';
  const origin = isX ? fr.left - box.left : fr.top - box.top;
  const len = isX ? box.width : box.height;
  const depth = isX ? box.height : box.width;
  const mm = PX * zoom();
  const s = surface();
  // Tramo que ocupa la hoja, marcado para leer la medida de un vistazo.
  g.fillStyle = css.getPropertyValue('--ink-soft').trim();
  const size = (isX ? s.w : s.h) * mm;
  if (isX) g.fillRect(origin, 0, size, depth); else g.fillRect(0, origin, depth, size);
  const major = STEPS.find((x) => x * mm >= 44) || 100;
  const minor = [major / 10, major / 5, major / 2].find((x) => x * mm >= 4) || major;
  g.strokeStyle = fg;
  g.fillStyle = fg;
  g.lineWidth = 1;
  g.font = `10px ${css.getPropertyValue('--font-ui')}`;
  g.textBaseline = 'top';
  const from = Math.floor(-origin / mm / minor) * minor;
  const to = (len - origin) / mm;
  for (let i = 0; from + i * minor <= to; i += 1) {
    const v = +(from + i * minor).toFixed(3);
    const p = Math.round(origin + v * mm) + 0.5;
    const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
    const isMid = !isMajor && Math.abs(v / (major / 2) - Math.round(v / (major / 2))) < 1e-6;
    const l = isMajor ? depth * 0.5 : isMid ? depth * 0.32 : depth * 0.2;
    g.globalAlpha = isMajor ? 0.9 : 0.5;
    g.beginPath();
    if (isX) { g.moveTo(p, depth); g.lineTo(p, depth - l); } else { g.moveTo(depth, p); g.lineTo(depth - l, p); }
    g.stroke();
    if (!isMajor) continue;
    g.globalAlpha = 1;
    if (isX) g.fillText(String(v), p + 3, 2);
    else { g.save(); g.translate(2, p - 3); g.rotate(-Math.PI / 2); g.fillText(String(v), 0, 0); g.restore(); }
  }
  g.globalAlpha = 1;
}

let queued = false;
export function redrawRulers() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if ($('canvas-wrap').classList.contains('no-rulers')) return;
    drawRuler($('ruler-x'), 'x');
    drawRuler($('ruler-y'), 'y');
  });
}

// ---------------------------------------------------------------- guías

/** Guías de un panel (mm desde su esquina): { x: [], y: [] }. */
export const guidesOf = (panel) => ({ x: [], y: [], ...(store.state.guides?.[panel] || {}) });

export function drawUserGuides() {
  const host = $('user-guides');
  host.hidden = !viewOpt('show-guides') || !['sheet', 'tray'].includes(surface().kind);
  const mm = PX * zoom();
  host.replaceChildren();
  if (host.hidden) return;
  for (const { panel, x } of visiblePanels()) {
    const g = guidesOf(panel);
    for (const axis of ['x', 'y']) {
      g[axis].forEach((at, i) => {
        const el = h('div', {
          class: `user-guide user-guide-${axis}`, title: `${at} mm`,
          style: axis === 'x' ? { left: `${(x + at) * mm}px` } : { top: `${at * mm}px`, left: `${x * mm}px`, width: `${panelSize(panel).w * mm}px` },
        });
        el.addEventListener('pointerdown', (e) => { e.stopPropagation(); dragGuide(e, axis, { panel, i }); });
        host.appendChild(el);
      });
    }
  }
}

/** Arrastra una guía nueva (from = null) o una que ya estaba; fuera de la hoja se quita. */
function dragGuide(e, axis, from = null) {
  if (e.button || !['sheet', 'tray'].includes(surface().kind)) return;
  e.preventDefault();
  const frame = $('sheet-frame');
  const ghost = h('div', { class: `user-guide user-guide-${axis} dragging` }, h('span', { class: 'guide-tag' }));
  $('user-guides').hidden = false;
  $('user-guides').appendChild(ghost);
  if (from) e.currentTarget.style.opacity = '0';
  let hit = null;
  const move = (ev) => {
    const r = frame.getBoundingClientRect();
    const mm = PX * zoom();
    const px = (ev.clientX - r.left) / mm;
    const py = (ev.clientY - r.top) / mm;
    const s = surface();
    const round = (v) => Math.round(v * 2) / 2;
    const p = [...visiblePanels()].reverse().find((q) => px >= q.x) || visiblePanels()[0];
    const inside = axis === 'x' ? px >= 0 && px <= s.w : py >= 0 && py <= s.h;
    hit = inside && p ? { panel: p.panel, at: axis === 'x' ? round(px - p.x) : round(py) } : null;
    ghost.style[axis === 'x' ? 'left' : 'top'] = `${(axis === 'x' ? px : py) * mm}px`;
    ghost.classList.toggle('out', !hit);
    ghost.firstChild.textContent = hit ? `${String(hit.at).replace('.', ',')} mm` : '×';
  };
  const end = () => {
    window.removeEventListener('pointermove', move);
    ghost.remove();
    if (!hit && !from) { drawUserGuides(); return; }
    $('show-guides').checked = true;
    commit((st) => {
      st.guides = { ...st.guides };
      const edit = (panel, fn) => { const g = { x: [], y: [], ...(st.guides[panel] || {}) }; st.guides[panel] = { ...g, [axis]: fn([...g[axis]]) }; };
      if (from) edit(from.panel, (l) => { l.splice(from.i, 1); return l; });
      if (hit) edit(hit.panel, (l) => [...new Set([...l, hit.at])].sort((a, b) => a - b));
    });
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end, { once: true });
  window.addEventListener('pointercancel', end, { once: true });
  move(e);
}

export function clearGuides() {
  const panels = visiblePanels().map((p) => p.panel);
  commit((s) => { s.guides = Object.fromEntries(Object.entries(s.guides || {}).filter(([k]) => !panels.includes(k))); });
}

// ------------------------------------------------------------- la mano

export const panning = () => mode === 'pan' || spaceDown;

function paintMode() {
  for (const b of document.querySelectorAll('[data-canvas-tool]')) {
    const on = b.dataset.canvasTool === mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }
  $('canvas').classList.toggle('can-pan', panning());
}
export function setCanvasMode(m) { mode = m; paintMode(); }

function setupPan() {
  const canvas = $('canvas');
  // En captura: con la mano puesta (o el botón central) nada se selecciona.
  canvas.addEventListener('pointerdown', (e) => {
    if (!panning() && e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    const from = { x: e.clientX, y: e.clientY, l: canvas.scrollLeft, t: canvas.scrollTop };
    canvas.classList.add('is-panning');
    const move = (ev) => { canvas.scrollLeft = from.l - (ev.clientX - from.x); canvas.scrollTop = from.t - (ev.clientY - from.y); };
    const up = () => { canvas.classList.remove('is-panning'); window.removeEventListener('pointermove', move); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', up, { once: true });
  }, true);
  const busy = (e) => e.target.closest?.('input, textarea, select, button, a, summary, dialog, [contenteditable]') || document.body.dataset.ws !== 'design';
  window.addEventListener('keydown', (e) => {
    if (busy(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') { e.preventDefault(); if (!spaceDown) { spaceDown = true; paintMode(); } }
    if (e.key.toLowerCase() === 'h') setCanvasMode('pan');
    if (e.key.toLowerCase() === 'v') setCanvasMode('select');
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space' && spaceDown) { spaceDown = false; paintMode(); } });
  window.addEventListener('blur', () => { spaceDown = false; paintMode(); });
}

/** getZoom: zoom actual del lienzo; onChange: redibujar la hoja. */
export function initCanvasTools({ getZoom, onChange }) {
  zoom = getZoom;
  const view = { 'show-safe': true, 'show-rulers': true, 'show-guides': true, 'show-grid': false, 'use-snap': true, ...(getPref('view') || {}) };
  const apply = () => {
    $('canvas-wrap').classList.toggle('no-rulers', !viewOpt('show-rulers'));
    $('sheet-grid').hidden = !viewOpt('show-grid');
    drawUserGuides();
    redrawRulers();
  };
  for (const [k, v] of Object.entries(view)) {
    const el = $(k);
    if (!el) continue;
    el.checked = v;
    el.addEventListener('change', () => { setPref('view', { ...(getPref('view') || {}), [k]: el.checked }); apply(); onChange(); });
  }
  for (const b of document.querySelectorAll('[data-canvas-tool]')) b.addEventListener('click', () => setCanvasMode(b.dataset.canvasTool));
  for (const [id, axis] of [['ruler-x', 'y'], ['ruler-y', 'x']]) {
    $(id).dataset.i18nTitle = 'canvas.rulerHint';
    $(id).title = t('canvas.rulerHint');
    $(id).addEventListener('pointerdown', (e) => dragGuide(e, axis));
  }
  $('canvas').addEventListener('scroll', redrawRulers, { passive: true });
  new ResizeObserver(redrawRulers).observe($('canvas-wrap'));
  onThemeChange(redrawRulers);
  setupPan();
  setCanvasMode('select');
  apply();
}
