// Navegación de la app: los cuatro espacios de trabajo (Inicio, Diseñar,
// Imprimir y Grabar) y las herramientas del raíl de «Diseñar». Aquí sólo está
// qué se ve; el contenido de cada herramienta lo pinta tools.js. Cambiar de
// espacio no toca el proyecto, la selección ni la parte que se estaba viendo.
import { h } from './ui.js';
import { icon } from './icons.js';
import { t, onLangChange } from './i18n.js';
import { getPref, setPref } from './prefs.js';

export const WORKSPACES = [
  { id: 'home', icon: 'home' },
  { id: 'design', icon: 'brush' },
  { id: 'print', icon: 'print' },
  { id: 'burn', icon: 'burn' },
];

// Una herramienta nueva = una entrada aquí y su función en tools.js.
// `mo`: su sitio en la fila del móvil (lo que más se usa, primero).
// `full`: en el móvil se abre a pantalla completa (listas largas y
// formularios); las demás salen en una hoja desde abajo, con el diseño a la vista.
export const TOOLS = [
  { id: 'project', icon: 'folder', mo: 3, full: true },
  { id: 'tracks', icon: 'tracks', mo: 4, full: true },
  { id: 'templates', icon: 'template', mo: 1, full: true },
  { id: 'elements', icon: 'shapes', mo: 9 },
  { id: 'images', icon: 'images', mo: 5 },
  { id: 'text', icon: 'text', mo: 8 },
  { id: 'layers', icon: 'layers', mo: 10 },
  { id: 'colors', icon: 'palette', mo: 6 },
  { id: 'fonts', icon: 'fonts', mo: 7 },
  // En el móvil las propiedades de lo elegido son una herramienta más.
  { id: 'props', icon: 'sliders', mo: 11, mobile: true },
];

const $ = (id) => document.getElementById(id);
const narrow = window.matchMedia('(max-width: 820px)');
export const isMobile = () => narrow.matches;

let ws = 'design';
let tool = 'templates';
let hooks = { onWorkspace() {}, onTool() {} };

export const currentWorkspace = () => ws;
export const currentTool = () => tool;

export function setWorkspace(id) {
  if (!WORKSPACES.some((w) => w.id === id)) return;
  const changed = id !== ws;
  ws = id;
  if (changed) closePanel({ focus: false });
  document.body.dataset.ws = id;
  for (const w of WORKSPACES) $(`ws-${w.id}`).hidden = w.id !== id;
  for (const b of $('workspaces').querySelectorAll('button')) {
    const on = b.dataset.ws === id;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  hooks.onWorkspace(id, changed);
}

export function setTool(id, { open = true } = {}) {
  if (!TOOLS.some((x) => x.id === id) || (id === 'props' && !isMobile())) return;
  tool = id;
  document.body.dataset.tool = id;
  for (const b of $('tabs').querySelectorAll('button[data-tab]')) {
    const on = b.dataset.tab === id;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
    if (on && isMobile()) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  if (isMobile()) { if (open || panelOpen) showPanel(); } else if (open && getPref('panelClosed')) togglePanel(true);
  hooks.onTool(id);
}

// ---------------------------------------- móvil: hoja y pantalla completa
// En el móvil el diseño ocupa la pantalla y el panel de la herramienta sólo
// sale al pedirlo: como hoja desde abajo o, si es de elegir o de rellenar, entero.

let panelOpen = false;
let watcher = null;
/** ¿Se ve el panel de la herramienta? (En el ordenador, siempre.) */
export const isPanelOpen = () => !isMobile() || panelOpen;

function paintPanelState() {
  const mobile = isMobile();
  const full = panelOpen && !!TOOLS.find((x) => x.id === tool)?.full;
  document.body.classList.toggle('mp-open', panelOpen);
  document.body.classList.toggle('mp-full', full);
  // Lo de detrás no se puede tocar ni recorrer con el teclado.
  for (const el of [document.querySelector('.topbar'), $('stage')]) el.inert = mobile && full;
}

function showPanel() {
  const was = panelOpen;
  panelOpen = true;
  paintPanelState();
  if (was) return;
  // El gesto o el botón «atrás» de Android cierra el panel, no la web.
  if ('CloseWatcher' in window) {
    try { watcher = new CloseWatcher(); watcher.onclose = () => { watcher = null; closePanel(); }; } catch { watcher = null; }
  }
  hooks.onLayout?.();
}

/** Cierra el panel del móvil y vuelve al diseño. */
export function closePanel({ focus = true } = {}) {
  if (!panelOpen) return;
  panelOpen = false;
  watcher?.destroy();
  watcher = null;
  paintPanelState();
  hooks.onLayout?.();
  if (focus) $('tabs').querySelector(`[data-tab="${tool}"]`)?.focus({ preventScroll: true });
}

/** Pliega o abre el panel de la herramienta. */
export function togglePanel(open = !!getPref('panelClosed')) {
  setPref('panelClosed', !open);
  document.body.classList.toggle('panel-closed', !open);
  hooks.onLayout?.();
}

function setPanelWidth(w, save = true) {
  const v = Math.round(Math.max(280, Math.min(560, w)));
  document.documentElement.style.setProperty('--panel-w', `${v}px`);
  $('panel-resizer').setAttribute('aria-valuenow', String(v));
  if (save) setPref('panelW', v);
  return v;
}

function setupResizer() {
  const el = $('panel-resizer');
  const panel = $('tool-panel');
  if (getPref('panelW')) setPanelWidth(getPref('panelW'), false);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const w0 = panel.offsetWidth;
    let w = w0;
    document.body.classList.add('resizing');
    const move = (ev) => { w = setPanelWidth(w0 + ev.clientX - x0, false); };
    const up = () => {
      el.removeEventListener('pointermove', move);
      document.body.classList.remove('resizing');
      if (w !== w0) setPanelWidth(w);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up, { once: true });
    el.addEventListener('pointercancel', up, { once: true });
  });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
    if (d) { e.preventDefault(); setPanelWidth(panel.offsetWidth + d); }
  });
  el.addEventListener('dblclick', () => { document.documentElement.style.removeProperty('--panel-w'); setPref('panelW', null); });
}

/** En el móvil, la hoja se estira por la barrita (o por su título) y, si se baja del todo, se cierra. */
function setupSheetGrip() {
  const el = $('stage-grip');
  const panel = $('tool-panel');
  const MIN = 170;
  const set = (v) => {
    const px = Math.round(Math.max(90, Math.min(innerHeight - 210, v)));
    document.documentElement.style.setProperty('--sheet-h', `${px}px`);
    return px;
  };
  const keep = (px) => setPref('sheetH', px / innerHeight);
  if (getPref('sheetH')) set(Math.max(MIN, getPref('sheetH') * innerHeight));
  const start = (e) => {
    if (!isMobile() || document.body.classList.contains('mp-full') || e.target.closest('button')) return;
    e.preventDefault();
    const at = e.currentTarget;
    at.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const h0 = panel.offsetHeight;
    let px = h0;
    const move = (ev) => { px = set(h0 - ev.clientY + y0); };
    const up = () => {
      at.removeEventListener('pointermove', move);
      at.removeEventListener('pointerup', up);
      at.removeEventListener('pointercancel', up);
      if (px === h0) return;
      if (px < MIN) { set(Math.max(MIN, h0)); closePanel(); } else { keep(px); hooks.onLayout?.(); }
    };
    at.addEventListener('pointermove', move);
    at.addEventListener('pointerup', up);
    at.addEventListener('pointercancel', up);
  };
  el.addEventListener('pointerdown', start);
  panel.querySelector('.tool-head').addEventListener('pointerdown', start);
  el.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 24, ArrowDown: -24 }[e.key];
    if (d) { e.preventDefault(); keep(set(Math.max(MIN, panel.offsetHeight + d))); hooks.onLayout?.(); }
  });
}

/** Flechas para recorrer una barra de botones. */
function arrows(nav, sel) {
  nav.addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const from = e.target.closest(sel);
    if (!d || !from) return;
    e.preventDefault();
    const all = [...nav.querySelectorAll(sel)].filter((b) => b.offsetParent);
    all[(all.indexOf(from) + d + all.length) % all.length].focus();
  });
}

export function initWorkspace(h2) {
  hooks = { ...hooks, ...h2 };
  const nav = $('workspaces');
  nav.replaceChildren(...WORKSPACES.map((w) => {
    const b = h('button', { type: 'button', class: 'ws-btn', 'data-ws': w.id }, icon(w.icon, { size: 20 }), h('span', { 'data-i18n': `ws.${w.id}`, text: t(`ws.${w.id}`) }));
    b.addEventListener('click', () => setWorkspace(w.id));
    return b;
  }));
  arrows(nav, 'button');
  const rail = $('tabs');
  const railBtn = (x) => {
    const b = h('button', { type: 'button', class: `rail-btn${x.mobile ? ' mobile-only' : ''}`, 'data-tab': x.id, 'aria-pressed': 'false' },
      icon(x.icon, { size: 22 }), h('span', { class: 'rail-text', 'data-i18n': `tool.${x.id}`, text: t(`tool.${x.id}`) }));
    b.style.setProperty('--mo', x.mo);
    b.addEventListener('click', () => {
      // Pulsar la que ya está abierta pliega el panel (y otra vez, lo abre).
      if (tool === x.id && !isMobile()) togglePanel(); else setTool(x.id);
    });
    return b;
  };
  const cmdBtn = (cmd, ic, key) => h('button', { type: 'button', class: 'rail-btn rail-foot desk-only', 'data-cmd': cmd }, icon(ic, { size: 20 }), h('span', { class: 'rail-text', 'data-i18n': key, text: t(key) }));
  // Los estilos tienen su propio explorador; en el móvil se abre desde la fila.
  const styles = h('button', { type: 'button', class: 'rail-btn rail-styles mobile-only', 'data-cmd': 'styles' }, icon('swatches', { size: 22 }), h('span', { class: 'rail-text', 'data-i18n': 'tool.styles', text: t('tool.styles') }));
  styles.style.setProperty('--mo', 2);
  rail.replaceChildren(...TOOLS.map(railBtn), styles, h('div', { class: 'rail-gap desk-only' }), h('div', { class: 'rail-vu desk-only', id: 'rail-vu' }),
    cmdBtn('help', 'help', 'cmd.help'), cmdBtn('settings', 'settings', 'cmd.settings'));
  arrows(rail, 'button');
  document.body.classList.toggle('panel-closed', !!getPref('panelClosed'));
  setupResizer();
  setupSheetGrip();
  $('tool-close').addEventListener('click', () => closePanel());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panelOpen && !watcher && !document.querySelector('dialog[open]')) closePanel(); });
  narrow.addEventListener('change', () => { closePanel({ focus: false }); paintPanelState(); if (!isMobile() && tool === 'props') setTool('templates'); else hooks.onTool(tool); hooks.onLayout?.(); });
  onLangChange(() => hooks.onTool(tool));
}

// ------------------------------------------------------------- menús

/** Botón que abre un menú de index.html (se cierra con Esc, fuera o al elegir). */
export function bindMenu(btnId, menuId, { place = 'below', keep = false } = {}) {
  const btn = $(btnId);
  const menu = $(menuId);
  const setOpen = (open, focus = false) => {
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (!open) { if (focus) btn.focus(); return; }
    const r = btn.getBoundingClientRect();
    const w = menu.offsetWidth;
    menu.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left))}px`;
    if (place === 'above') { menu.style.top = 'auto'; menu.style.bottom = `${innerHeight - r.top + 6}px`; } else { menu.style.top = `${r.bottom + 6}px`; menu.style.bottom = 'auto'; }
    if (focus) menu.querySelector('button, input, a')?.focus();
  };
  btn.addEventListener('click', (e) => setOpen(menu.hidden, e.detail === 0));
  menu.addEventListener('click', (e) => { if (!keep || e.target.closest('button')) { if (e.target.closest('button, a')) setOpen(false); } });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) setOpen(false); });
  // Esc lo cierra esté donde esté el foco; y si se abre un diálogo, no se queda detrás.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); e.preventDefault(); setOpen(false, true); } }, true);
  document.addEventListener('focusin', (e) => { if (!menu.hidden && e.target.closest?.('dialog')) setOpen(false); });
  menu.addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const all = [...menu.querySelectorAll('button, a, input')].filter((x) => x.offsetParent);
    all[(all.indexOf(document.activeElement) + d + all.length) % all.length]?.focus();
  });
  window.addEventListener('resize', () => { if (!menu.hidden) setOpen(false); });
}
