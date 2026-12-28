// Pegatina del CD: secciones que usan las herramientas de «Diseñar» cuando en
// el lienzo se ve el CD, propiedades del texto elegido y edición directa sobre
// el disco. La hoja de etiquetas y la impresora están en printing.js.
import { store, commit, addAsset } from '../store.js';
import { h, section, propSection, row, nameControls, textInput, textArea, toggle, select, colorInput, numberInput, opacityInput, button, pickImages, segButtons } from '../ui.js';
import { icon } from '../icons.js';
import { percent } from '../i18n.js';
import { renderLabel, matchingText, hiddenTexts, LABEL_PRESETS, applyLabelPreset, newLabelText, normalizeLabel } from '../../shared/disc-label.js';
import { currentStyle } from '../../shared/model.js';
import { mountSheet } from '../../shared/render.js';
import { fontWeights, withCustomFont, isBundled, loadCustomFonts } from '../../shared/fonts.js';
import { PLACEHOLDER_HELP } from '../../shared/text.js';
import { newId } from '../../shared/tracklist.js';
import { fontButton } from '../fontpicker.js';
import { sheetConfig } from '../printing.js';
import { closePanel } from '../workspace.js';
import { getSelectedLayers } from './layers.js';
import { layerGhost } from '../../shared/layers.js';

let selected = null; // id del texto seleccionado
let guides = { x: false };   // guía de centrado visible mientras se arrastra
let dragCount = 0;
let onSelect = () => {};
/** Avisa al elegir otro texto (o al soltarlo): fn({ focus }). */
export function onLabelSelection(fn) { onSelect = fn; }
export const getSelectedLabelText = () => selected;

const label = () => normalizeLabel(store.state.label);
const $ = (id) => document.getElementById(id);

/** Cambia la pegatina. `rebuild` redibuja los paneles (cambios de estructura). */
function setL(fn, { key = null, rebuild = false } = {}) {
  commit((s) => {
    s.label = normalizeLabel(s.label);
    fn(s.label, s);
  }, { key, rebuild: rebuild ? 'label' : false });
}
const setText = (id, patch, opts = {}) => setL((l) => { Object.assign(l.texts.find((t) => t.id === id) || {}, patch); }, { key: `label.${id}.${Object.keys(patch).join()}`, ...opts });

/** Elige un texto de la pegatina y enseña sus propiedades. */
export function selectText(id, { focus = false } = {}) {
  if (selected === id && !focus) return;
  selected = id;
  onSelect({ focus });
  refreshLabelPreview();
}

// ------------------------------------------------- lienzo del CD

let zoom = 1;
const PX_PER_MM = 96 / 25.4;

/** Redibuja la pegatina en la vista previa (se llama en cada cambio del proyecto). */
export function refreshLabelPreview() {
  const stage = $('label-stage');
  const host = $('label-host');
  if (!stage || stage.hidden || !stage.clientWidth) return;
  setupStage(stage);
  // El relleno de la plancha deja sitio a la barra de arriba.
  const cs = getComputedStyle(stage);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const avail = Math.max(120, Math.min(stage.clientWidth - padX, stage.clientHeight - padY));
  zoom = avail / (sheetConfig().diameter * PX_PER_MM);
  $('zoom-label').textContent = percent(Math.round(zoom * 100));
  stage.style.setProperty('--mm', `${PX_PER_MM * zoom}px`);
  host.style.zoom = String(zoom);
  mountSheet(host, renderLabel(store.state, store.assets, { diameter: sheetConfig().diameter, hole: sheetConfig().hole, bleed: 0, guides: true, editor: true }));
  drawSelection(host);
  // Marco de la capa elegida: fuera del disco, que recorta lo que se sale.
  const d = sheetConfig().diameter;
  const mine = store.state.layers.filter((l) => l.panel === 'cd' && getSelectedLayers().includes(l.id));
  const over = h('div', { class: 'cdb-layers cdb-layers-over', 'data-panel': 'cd', style: { transform: `scale(${d / 120})` } }, ...(mine.length === 1 ? mine.map(layerGhost) : []));
  host.append(over);
  document.dispatchEvent(new CustomEvent('cdb-label-drawn'));
}

/** Marco, tiradores y guías del texto seleccionado. */
function drawSelection(host) {
  const T = label().texts.find((t) => t.id === selected);
  const px = (n) => `${(n / zoom).toFixed(2)}px`; // tamaño fijo en pantalla pese al zoom
  const S = sheetConfig().diameter;
  const c = S / 2;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${S} ${S}`);
  svg.setAttribute('class', 'lt-overlay');
  const add = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    svg.appendChild(e);
  };
  const stroke = (1.2 / zoom / PX_PER_MM).toFixed(3);
  if (guides.x) add('line', { x1: c, y1: 0, x2: c, y2: S, stroke: '#E0006A', 'stroke-width': stroke, 'stroke-dasharray': `${stroke * 4} ${stroke * 3}` });
  host.firstElementChild?.appendChild(svg);
  if (!T) return;
  const el = host.querySelector(`[data-ltext="${T.id}"]`);
  if (!el) return;
  if (T.path === 'free') {
    el.classList.add('lt-selected');
    el.style.outlineWidth = px(1.5);
    el.style.outlineOffset = px(4);
    const handle = (kind, title) => {
      const hnd = h('span', { class: `lt-handle lt-${kind}`, 'data-h': kind, title });
      Object.assign(hnd.style, { width: px(16), height: px(16), margin: px(-8) });
      el.appendChild(hnd);
    };
    handle('size', 'Arrastra para cambiar el tamaño');
    handle('rot', 'Arrastra para girar');
    el.querySelector('.lt-rot').style.top = px(-30);
  } else {
    // El círculo por el que va el texto y un punto donde está su centro.
    const r = Number(el.getAttribute('data-r')) || c - 8;
    const a = ((T.path === 'top' ? -90 : 90) + (T.angle || 0)) * (Math.PI / 180);
    add('circle', { cx: c, cy: c, r, fill: 'none', stroke: '#4f7fd6', 'stroke-width': stroke, 'stroke-dasharray': `${stroke * 4} ${stroke * 3}` });
    add('circle', { cx: c + r * Math.cos(a), cy: c + r * Math.sin(a), r: (6 / zoom / PX_PER_MM).toFixed(3), fill: '#4f7fd6', stroke: '#fff', 'stroke-width': stroke });
  }
}

let stageReady = false;
function setupStage(stage) {
  if (stageReady) return;
  stageReady = true;
  document.addEventListener('cdb-label-off', () => { if (selected) selectText(null); });
  let drag = null;
  const host = $('label-host');
  const center = () => {
    const r = host.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, mmPerPx: sheetConfig().diameter / r.width };
  };
  stage.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-h]');
    const el = e.target.closest('[data-ltext]');
    const T = label().texts.find((t) => t.id === (handle ? selected : el?.dataset.ltext));
    if (!T) { if (selected) selectText(null); return; }
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    const { cx, cy, mmPerPx } = center();
    const target = handle ? handle.parentElement : el;
    const tr = target.getBoundingClientRect();
    const tx = tr.left + tr.width / 2;
    const ty = tr.top + tr.height / 2;
    dragCount += 1;
    drag = {
      T: { ...T }, mode: handle ? handle.dataset.h : 'move', x0: e.clientX, y0: e.clientY, cx, cy, mmPerPx, tx, ty,
      a0: Math.atan2(e.clientY - cy, e.clientX - cx), r0: Math.hypot(e.clientX - cx, e.clientY - cy) * mmPerPx,
      d0: Math.max(4, Math.hypot(e.clientX - tx, e.clientY - ty)), moved: !!handle, key: `label.drag.${dragCount}`,
    };
    if (!handle && selected !== T.id) selectText(T.id);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return; // un clic no mueve
    drag.moved = true;
    const { T, mmPerPx } = drag;
    const opts = { key: drag.key };
    if (drag.mode === 'size') {
      const d = Math.hypot(e.clientX - drag.tx, e.clientY - drag.ty);
      setText(T.id, { size: Math.min(80, Math.max(4, Math.round(T.size * (d / drag.d0) * 2) / 2)) }, opts);
    } else if (drag.mode === 'rot') {
      let angle = (Math.atan2(e.clientY - drag.ty, e.clientX - drag.tx) * 180) / Math.PI + 90;
      angle = e.shiftKey ? Math.round(angle / 15) * 15 : Math.round(angle);
      for (const k of [-180, -90, 0, 90, 180]) if (Math.abs(angle - k) < 5) angle = k;
      setText(T.id, { angle: ((angle + 540) % 360) - 180 }, opts);
    } else if (T.path === 'free') {
      let x = T.x + (e.clientX - drag.x0) * mmPerPx;
      const y = Math.round((T.y + (e.clientY - drag.y0) * mmPerPx) * 2) / 2;
      guides = { x: Math.abs(x) < 1.5 };
      x = guides.x ? 0 : Math.round(x * 2) / 2;
      setText(T.id, { x, y }, opts);
    } else {
      // En curva: alrededor del disco gira; hacia dentro o fuera cambia la distancia al borde.
      const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
      let angle = Math.round(T.angle + ((a - drag.a0) * 180) / Math.PI);
      angle = ((angle + 540) % 360) - 180;
      if (Math.abs(angle) < 3) angle = 0;
      const r = Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) * mmPerPx;
      const offset = Math.min(45, Math.max(0, Math.round(((T.offset ?? 4.5) - (r - drag.r0)) * 2) / 2));
      setText(T.id, { angle, offset }, opts);
    }
  });
  const end = () => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    if (guides.x) guides = { x: false };
    // Los números de las propiedades se ponen al día al soltar.
    if (moved) commit(() => {}, { rebuild: 'label' }); else refreshLabelPreview();
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('dblclick', (e) => {
    const el = e.target.closest('[data-ltext]');
    if (el) selectText(el.dataset.ltext, { focus: true });
  });
  // Rueda del ratón: tamaño del texto seleccionado.
  stage.addEventListener('wheel', (e) => {
    const T = label().texts.find((t) => t.id === selected);
    if (!T) return;
    e.preventDefault();
    setText(T.id, { size: Math.min(80, Math.max(4, T.size + (e.deltaY < 0 ? 0.5 : -0.5))) }, { key: `label.wheel.${T.id}` });
  }, { passive: false });
  // Teclado: flechas mueven (o giran/acercan los curvos), + y − cambian el tamaño.
  document.addEventListener('keydown', (e) => {
    if (stage.hidden || document.body.dataset.ws !== 'design' || !selected || e.target.closest('input, textarea, select, dialog')) return;
    const T = label().texts.find((t) => t.id === selected);
    if (!T) return;
    const step = e.shiftKey ? 2 : 0.5;
    const k = e.key;
    let patch = null;
    if (T.path === 'free') {
      if (k === 'ArrowLeft') patch = { x: T.x - step };
      if (k === 'ArrowRight') patch = { x: T.x + step };
      if (k === 'ArrowUp') patch = { y: T.y - step };
      if (k === 'ArrowDown') patch = { y: T.y + step };
    } else {
      if (k === 'ArrowLeft') patch = { angle: (T.angle || 0) - (e.shiftKey ? 5 : 1) };
      if (k === 'ArrowRight') patch = { angle: (T.angle || 0) + (e.shiftKey ? 5 : 1) };
      if (k === 'ArrowUp') patch = { offset: Math.max(0, (T.offset ?? 4.5) - step) };
      if (k === 'ArrowDown') patch = { offset: (T.offset ?? 4.5) + step };
    }
    if (k === '+' || k === '=') patch = { size: Math.min(80, T.size + 0.5) };
    if (k === '-') patch = { size: Math.max(4, T.size - 0.5) };
    if (k === 'Escape') { selectText(null); return; }
    if (k === 'Delete') { selected = null; setL((l) => { l.texts = l.texts.filter((t) => t.id !== T.id); }, { rebuild: true }); e.preventDefault(); return; }
    if (!patch) return;
    e.preventDefault();
    setText(T.id, patch, { key: `label.key.${T.id}.${Object.keys(patch)}` });
  });
  new ResizeObserver(() => requestAnimationFrame(refreshLabelPreview)).observe(stage);
}

export function labelPresetsSection() {
  const host = h('div', { class: 'label-presets' });
  for (const p of LABEL_PRESETS) {
    const mini = h('div', { class: 'lp-mini' });
    const b = h('button', { type: 'button', class: 'lp-card', title: p.name }, mini, h('span', { text: p.name }));
    b.addEventListener('click', async () => {
      selected = null;
      // Las tipografías del estilo que no vienen incluidas se descargan antes.
      const extra = p.make().texts?.map((t) => t.font).filter((f) => f && !isBundled(f)) || [];
      if (extra.length) await loadCustomFonts(extra);
      setL((l, s) => {
        const next = applyLabelPreset(l, p.id);
        s.label = next;
        for (const t of next.texts) s.customFonts = withCustomFont(s.customFonts, t.font);
      }, { rebuild: true });
      closePanel(); // en el móvil, a verla en grande
    });
    host.appendChild(b);
    // Miniatura: la pegatina con ese estilo y los datos de este disco.
    const st = { ...store.state, label: applyLabelPreset(label(), p.id) };
    const el = renderLabel(st, store.assets, { diameter: sheetConfig().diameter, hole: sheetConfig().hole });
    const inner = h('div', { style: { zoom: String(72 / (sheetConfig().diameter * 96 / 25.4)) } });
    mini.appendChild(inner);
    requestAnimationFrame(() => mountSheet(inner, el));
  }
  return section('Estilos rápidos', host, h('p', { class: 'help', text: 'Un punto de partida que puedes modificar con los controles siguientes.' }));
}

export function labelBackgroundSection() {
  const L = label();
  const hasCover = !!(store.state.images.cover && store.assets[store.state.images.cover]);
  const kind = L.background;
  const photo = kind === 'cover' || kind === 'image';
  return section('Fondo',
    row('Tipo', select(kind, [
      { value: 'cover', label: hasCover ? 'La portada' : 'La portada (sin foto, un diseño acorde con la plantilla)' },
      { value: 'design', label: 'Acorde con la plantilla' },
      { value: 'image', label: 'Una imagen propia' },
      { value: 'template', label: 'El diseño del interior, sin canciones' },
      { value: 'color', label: 'Color liso' },
      { value: 'gradient', label: 'Degradado' },
      { value: 'cdr', label: 'CD-R plateado' },
      { value: 'vinyl', label: 'Vinilo (surcos negros)' },
      { value: 'rays', label: 'Rayos de sol (años 70)' },
      { value: 'rings', label: 'Anillos de dos colores' },
      { value: 'rainbow', label: 'Arcoíris' },
      { value: 'holo', label: 'Holográfico' },
      { value: 'scene', label: 'Escena pintada (rock transgresivo)' },
    ], (v) => setL((l) => { l.background = v; }, { rebuild: true }))),
    kind === 'scene' ? row('Escena', select(L.scene || 'carretera', [
      { value: 'carretera', label: 'Carretera del desierto' }, { value: 'luna-llena', label: 'Luna llena' }, { value: 'hongo', label: 'Hongo atómico' },
      { value: 'naif', label: 'Pintura naíf' }, { value: 'alambrada', label: 'Alambrada' }, { value: 'arbol-rojo', label: 'Árbol rojo' }, { value: 'ley-latina', label: 'Papel de «Ley latina»' },
    ], (v) => setL((l) => { l.scene = v; }, { rebuild: true })), { help: 'Usa los colores de esa plantilla. Se cambian en «Colores», con la plantilla aplicada.' }) : null,
    kind === 'image' ? h('div', { class: 'toolbar' },
      button(L.image ? 'Cambiar imagen…' : 'Subir imagen…', async () => {
        const [f] = await pickImages();
        if (!f) return;
        const id = newId('img');
        addAsset(id, f.url);
        setL((l) => { l.image = id; }, { rebuild: true });
      }, { class: 'primary' })) : null,
    photo ? row('Zoom', numberInput(Math.round((L.imageScale || 1) * 100), { min: 50, max: 300, step: 1, unit: '%' }, (v) => setL((l) => { l.imageScale = v / 100; }, { key: 'label.imageScale' }))) : null,
    photo ? row('Mover en horizontal', numberInput(L.imageX, { min: -60, max: 60, step: 0.5, unit: 'mm' }, (v) => setL((l) => { l.imageX = v; }, { key: 'label.imageX' })), { half: true }) : null,
    photo ? row('Mover en vertical', numberInput(L.imageY, { min: -60, max: 60, step: 0.5, unit: 'mm' }, (v) => setL((l) => { l.imageY = v; }, { key: 'label.imageY' })), { half: true }) : null,
    ['color', 'gradient', 'rays', 'rings'].includes(kind) ? row(kind === 'color' ? 'Color' : 'Color 1', colorInput(L.color, (v) => setL((l) => { l.color = v; }, { key: 'label.color' }))) : null,
    ['gradient', 'rays', 'rings'].includes(kind) ? row('Color 2', colorInput(L.color2, (v) => setL((l) => { l.color2 = v; }, { key: 'label.color2' }))) : null,
    kind === 'rays' ? row('Girar los rayos', numberInput(L.angle || 0, { min: 0, max: 15, step: 0.5, unit: '°' }, (v) => setL((l) => { l.angle = v; }, { key: 'label.angle' }))) : null,
    kind === 'gradient' ? row('Forma', select(L.gradient, [
      { value: 'linear', label: 'Lineal' }, { value: 'radial', label: 'Radial' }, { value: 'conic', label: 'Cónico' },
    ], (v) => setL((l) => { l.gradient = v; }, { rebuild: true }))) : null,
    kind === 'gradient' && L.gradient !== 'radial' ? row('Ángulo', numberInput(L.angle, { min: 0, max: 360, step: 1, unit: '°' }, (v) => setL((l) => { l.angle = v; }, { key: 'label.angle' }))) : null,
    row('Oscurecer', opacityInput(L.dim, (v) => setL((l) => { l.dim = v; }, { key: 'label.dim' })), { help: 'Mejora la lectura de los textos sobre fotos.' }));
}

export function labelRingsSection() {
  const L = label();
  const hub = (patch, rebuild = false) => setL((l) => { Object.assign(l.hub, patch); }, { key: `label.hub.${Object.keys(patch)}`, rebuild });
  const edge = (patch, rebuild = false) => setL((l) => { Object.assign(l.edge, patch); }, { key: `label.edge.${Object.keys(patch)}`, rebuild });
  const frame = (patch, rebuild = false) => setL((l) => { Object.assign(l.frame, patch); }, { key: `label.frame.${Object.keys(patch)}`, rebuild });
  const F = L.frame;
  return section('Centro y borde',
    h('div', { class: 'field' }, toggle(F.show, (v) => frame({ show: v }, true), 'Marco alrededor de la imagen')),
    F.show ? row('Ancho del marco', numberInput(F.width, { min: 0, max: 25, step: 0.5, unit: 'mm' }, (v) => frame({ width: v })), { half: true }) : null,
    F.show ? row('Color del marco', colorInput(F.color, (v) => frame({ color: v })), { half: true }) : null,
    F.show ? row('Línea entre marco e imagen', numberInput(F.line, { min: 0, max: 3, step: 0.05, unit: 'mm' }, (v) => frame({ line: v }, true)), { half: true, help: '0 = sin línea' }) : null,
    F.show && F.line > 0 ? row('Color de la línea', colorInput(F.lineColor, (v) => frame({ lineColor: v })), { half: true }) : null,
    F.show ? row('Aro junto al agujero', numberInput(F.inner, { min: 0, max: 30, step: 0.5, unit: 'mm' }, (v) => frame({ inner: v }, true)), { half: true, help: '0 = sin aro' }) : null,
    F.show && F.inner > 0 ? row('Color del aro', colorInput(F.innerColor, (v) => frame({ innerColor: v })), { half: true }) : null,
    F.show ? h('div', { class: 'toolbar' }, button('Mismo color en ambos', () => frame({ innerColor: F.color }, true))) : null,
    h('div', { class: 'field' }, toggle(L.hub.show, (v) => hub({ show: v }, true), 'Círculo central (como la etiqueta de un vinilo)')),
    L.hub.show ? row('Color', colorInput(L.hub.color, (v) => hub({ color: v }))) : null,
    L.hub.show ? row('Diámetro', numberInput(L.hub.size, { min: 20, max: 100, step: 0.5, unit: 'mm' }, (v) => hub({ size: v }))) : null,
    L.hub.show ? row('Borde', numberInput(L.hub.border, { min: 0, max: 4, step: 0.1, unit: 'mm' }, (v) => hub({ border: v })), { half: true }) : null,
    L.hub.show && L.hub.border > 0 ? row('Color del borde', colorInput(L.hub.borderColor, (v) => hub({ borderColor: v })), { half: true }) : null,
    h('div', { class: 'field' }, toggle(L.edge.show, (v) => edge({ show: v }, true), 'Aro decorativo cerca del borde')),
    L.edge.show ? row('Color del aro', colorInput(L.edge.color, (v) => edge({ color: v }))) : null,
    L.edge.show ? row('Grosor', numberInput(L.edge.width, { min: 0.1, max: 4, step: 0.05, unit: 'mm' }, (v) => edge({ width: v })), { half: true }) : null,
    L.edge.show ? row('Distancia al borde', numberInput(L.edge.inset, { min: 0, max: 20, step: 0.5, unit: 'mm' }, (v) => edge({ inset: v })), { half: true }) : null);
}

function fontPick(current, onPick) {
  const style = currentStyle(store.state);
  return fontButton(current || style.titleFont, (f) => onPick(f), {});
}

const PATHS = [{ value: 'free', label: 'Recto' }, { value: 'top', label: 'Curva superior' }, { value: 'bottom', label: 'Curva inferior' }];

/** Textos de la pegatina (herramientas «Texto» y «Capas»). */
export function labelTextsSection() {
  const L = label();
  const hidden = hiddenTexts(store.state, store.assets);
  const add = (over) => { setL((l) => { const t = newLabelText(over); l.texts.push(t); selected = t.id; }, { rebuild: true }); onSelect({}); };
  return section('Textos de la pegatina',
    h('div', { class: 'toolbar' },
      button('Texto recto', () => add({ text: 'Texto', path: 'free', y: 30 }), { icon: 'plus', class: 'primary' }),
      button('Texto en curva', () => add({ text: '{fecha}', path: 'top', offset: 12, size: 9 }), { icon: 'plus' })),
    h('div', { class: 'layer-list lt-list' }, ...L.texts.map((T) => {
      const b = h('button', { type: 'button', class: 'layer-main ghost', 'aria-pressed': String(T.id === selected) },
        h('span', { class: 'layer-ico' }, icon(T.path === 'free' ? 'text' : 'rotate', { size: 18 })),
        h('span', { class: 'layer-name' }, h('b', { text: T.text.split('\n')[0] || 'Texto vacío' }), h('small', { class: 'muted', text: hidden.has(T.id) ? 'Oculto: el diseño ya lleva este dato' : PATHS.find((p) => p.value === T.path)?.label || '' })));
      b.addEventListener('click', () => selectText(T.id));
      return h('div', { class: `layer-row lt-card${T.id === selected ? ' selected' : ''}`, 'data-ltext-row': T.id }, b);
    })),
    L.texts.length ? null : h('p', { class: 'empty', text: 'La pegatina no contiene textos añadidos.' }),
    h('p', { class: 'help', text: `Arrastra los textos en el disco: los rectos se desplazan y los curvos giran alrededor del centro. ${PLACEHOLDER_HELP}` }));
}

/** Tipografía de cada texto y de la lista, juntas (herramienta «Tipografías»). */
export function labelFontsSection() {
  const L = label();
  return section('Tipografía de la pegatina',
    ...L.texts.map((T) => h('div', { class: 'field wide' }, h('span', { class: 'field-label', text: T.text.split('\n')[0].slice(0, 40) || 'Texto' }), textFont(T))),
    L.list.show ? h('div', { class: 'field wide' }, h('span', { class: 'field-label', text: 'Lista de canciones' }),
      fontPick(L.list.font, (f) => setL((l, s) => { l.list.font = f; s.customFonts = withCustomFont(s.customFonts, f); }, { rebuild: true }))) : null);
}

const textFont = (T) => fontPick(T.font, (f) => setL((l, s) => {
  const t = l.texts.find((x) => x.id === T.id);
  t.font = f;
  t.weight = fontWeights(f).reduce((a, b) => (Math.abs(b - t.weight) < Math.abs(a - t.weight) ? b : a));
  s.customFonts = withCustomFont(s.customFonts, f);
}, { rebuild: true }));

/** Propiedades del texto elegido en la pegatina, por secciones; null si no hay. */
const textAt = (id) => label().texts.findIndex((x) => x.id === id);
export function duplicateText(id) {
  const i = textAt(id);
  if (i < 0) return;
  setL((l) => { const copy = { ...l.texts[i], id: newLabelText().id, y: (l.texts[i].y || 0) + 8 }; l.texts.splice(i + 1, 0, copy); selected = copy.id; }, { rebuild: true });
  onSelect({});
}
/** Pone un texto por delante (1) o por detrás (-1) del siguiente. */
export function moveText(id, dir) {
  const i = textAt(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= label().texts.length) return;
  setL((l) => { l.texts.splice(j, 0, ...l.texts.splice(i, 1)); }, { rebuild: true });
}
export function removeText(id) {
  const i = textAt(id);
  if (i < 0) return;
  setL((l) => { l.texts.splice(i, 1); }, { rebuild: true });
  selectText(null);
}

export function labelTextSections() {
  const L = label();
  const i = L.texts.findIndex((t) => t.id === selected);
  if (i < 0) { selected = null; return null; }
  const T = L.texts[i];
  const arc = T.path !== 'free';
  // A juego con el diseño: al tocar un color, lo que se ve pasa a ser del usuario.
  const match = arc ? matchingText(store.state, store.assets) : null;
  const auto = T.auto === true && match;
  if (auto) Object.assign(T, { color: match.color, outline: false });
  const set = (patch, rebuild = false) => {
    const own = auto && ['color', 'outline', 'effect'].some((k) => k in patch);
    setText(T.id, own ? { color: T.color, outline: false, auto: 'band', ...patch } : patch, { rebuild });
  };
  const flag = (key, text, title, cls) => {
    const b = h('button', { type: 'button', class: `icon${T[key] ? ' on' : ''} ${cls}`, title, 'aria-label': title, 'aria-pressed': String(!!T[key]), text });
    b.addEventListener('click', () => set({ [key]: !T[key] }, true));
    return b;
  };
  return {
    title: T.text.split('\n')[0] || 'Texto',
    icon: 'text',
    sections: [
      propSection('Contenido', [
        row('Texto', textArea(T.text, (v) => set({ text: v }), { rows: 2, 'data-label-text': '1', placeholder: 'Texto o {titulo}, {artista}…' }), { wide: true }),
        row('Forma', select(T.path, PATHS, (v) => set({ path: v }, true)), { wide: true })], { icon: 'text', open: true }),
      propSection('Tipografía', [
        row('Tipografía', textFont(T), { wide: true }),
        row('Tamaño', numberInput(T.size, { min: 4, max: 60, step: 0.5, unit: 'pt' }, (v) => set({ size: v })), { half: true }),
        row('Grosor', select(T.weight, fontWeights(T.font || currentStyle(store.state).titleFont).map((w) => ({ value: w, label: String(w) })), (v) => set({ weight: Number(v) })), { half: true }),
        h('div', { class: 'field half' }, h('span', { class: 'field-label', text: 'Estilo' }), h('div', { class: 'btn-seg' }, flag('italic', 'I', 'Cursiva', 'st-i'), flag('uppercase', 'AA', 'Mayúsculas', 'st-u'))),
        !arc ? h('div', { class: 'field half' }, h('span', { class: 'field-label', text: 'Alineación' }), segButtons(T.align || 'center', [['left', 'txt-left', 'Izquierda'], ['center', 'txt-center', 'Centro'], ['right', 'txt-right', 'Derecha']], (v) => set({ align: v }, true))) : null,
      ], { icon: 'fonts', open: true }),
      propSection('Color', [
        match ? h('div', { class: 'field wide' }, toggle(T.auto === true, (v) => set({ auto: v ? true : 'band' }, true), 'A juego con el diseño')) : null,
        row('Texto', colorInput(T.color, (v) => set({ color: v })), { wide: true }),
        row('Opacidad', opacityInput(T.opacity ?? 1, (v) => set({ opacity: v })), { wide: true })], { icon: 'palette', open: true }),
      propSection('Espaciado', [
        row('Entre letras', numberInput(Math.round((T.spacing || 0) * 100), { min: -10, max: 80, step: 1, unit: '%' }, (v) => set({ spacing: v / 100 })), { wide: true })], { icon: 'fonts' }),
      propSection('Posición y tamaño', [
        arc ? row('Distancia al borde', numberInput(T.offset ?? 4.5, { min: 0, max: 40, step: 0.5, unit: 'mm' }, (v) => set({ offset: v })), { wide: true }) : null,
        !arc ? row('Horizontal', numberInput(T.x || 0, { min: -60, max: 60, step: 0.5, unit: 'mm' }, (v) => set({ x: v })), { half: true }) : null,
        !arc ? row('Vertical', numberInput(T.y || 0, { min: -60, max: 60, step: 0.5, unit: 'mm' }, (v) => set({ y: v })), { half: true }) : null,
        row('Girar', numberInput(T.angle || 0, { min: -180, max: 180, step: 1, unit: '°' }, (v) => set({ angle: v })), { wide: true })], { icon: 'fit' }),
      propSection('Bordes', [
        h('div', { class: 'field wide' }, toggle(T.outline, (v) => set({ outline: v }, true), 'Contorno')),
        T.outline ? row('Color', colorInput(T.outlineColor, (v) => set({ outlineColor: v })), { wide: true }) : null,
        T.outline ? row('Grosor', numberInput(Math.round((T.outlineWidth ?? 0.16) * 100), { min: 2, max: 40, step: 1, unit: '%' }, (v) => set({ outlineWidth: v / 100 })), { wide: true }) : null], { icon: 'square' }),
      propSection('Efectos', [
        row('Relieve y sombra', select(T.effect || 'none', [
          { value: 'none', label: 'Ninguno' }, { value: '3d', label: '3D (relieve)' }, { value: 'long', label: 'Sombra larga' },
          { value: 'shadow', label: 'Sombra' }, { value: 'double', label: 'Doble contorno' },
        ], (v) => set({ effect: v }, true)), { wide: true }),
        T.effect && T.effect !== 'none' ? row('Color del efecto', colorInput(T.effectColor || '#000000', (v) => set({ effectColor: v })), { wide: true }) : null,
        T.effect && T.effect !== 'none' ? row(T.effect === 'double' ? 'Grosor' : 'Profundidad', numberInput(T.effectDepth ?? 1.5, { min: 0.2, max: 8, step: 0.1, unit: 'mm' }, (v) => set({ effectDepth: v })), { half: true }) : null,
        T.effect && !['none', 'double'].includes(T.effect) ? row('Dirección', numberInput(T.effectAngle ?? 45, { min: 0, max: 360, step: 5, unit: '°' }, (v) => set({ effectAngle: v })), { half: true }) : null,
        row('Resplandor (neón)', opacityInput(T.glow || 0, (v) => set({ glow: v }, (v > 0) !== ((T.glow || 0) > 0))), { wide: true }),
        T.glow > 0 ? row('Color del resplandor', colorInput(T.glowColor || '#FFFFFF', (v) => set({ glowColor: v })), { wide: true }) : null], { icon: 'sun' }),
    ],
    actions: h('div', { class: 'insp-actions' },
      button('Duplicar', () => duplicateText(T.id), { icon: 'copy', class: 'small' }),
      i > 0 ? button('Detrás', () => moveText(T.id, -1), { icon: 'down', class: 'small', title: 'Colocarlo detrás de los demás' }) : null,
      i < L.texts.length - 1 ? button('Delante', () => moveText(T.id, 1), { icon: 'up', class: 'small' }) : null,
      button('Borrar', () => removeText(T.id), { icon: 'x', class: 'small danger' })),
  };
}

export function labelListSection() {
  const L = label();
  const Ls = L.list;
  const set = (patch, rebuild = false) => setL((l) => { Object.assign(l.list, patch); }, { key: `label.list.${Object.keys(patch)}`, rebuild });
  return section('Lista de canciones',
    h('div', { class: 'field' }, toggle(Ls.show, (v) => set({ show: v }, true), 'Incluir la lista en la pegatina')),
    Ls.show ? row('Posición', select(Ls.place, [
      { value: 'ring', label: 'En un anillo alrededor del agujero' },
      { value: 'sides', label: 'A los lados del agujero' },
      { value: 'below', label: 'Debajo del agujero (para discos cortos)' },
    ], (v) => set({ place: v }, true))) : null,
    Ls.show ? h('div', { class: 'font-control' },
      h('span', { class: 'field-label', text: 'Tipografía' }),
      h('div', { class: 'font-line' },
        fontPick(Ls.font, (f) => setL((l, s) => { l.list.font = f; s.customFonts = withCustomFont(s.customFonts, f); }, { rebuild: true })),
        nameControls(select(Ls.weight, fontWeights(Ls.font || currentStyle(store.state).titleFont).map((w) => ({ value: w, label: String(w) })), (v) => set({ weight: Number(v) })), 'Grosor de la letra'))) : null,
    Ls.show ? row('Tamaño máximo', numberInput(Ls.size, { min: 3, max: 10, step: 0.1, unit: 'pt' }, (v) => set({ size: v })), { help: 'Si no caben, la letra se reduce automáticamente.' }) : null,
    Ls.show ? row('Color', colorInput(Ls.color, (v) => set({ color: v }))) : null,
    Ls.show ? h('div', { class: 'field inline-toggles' },
      toggle(Ls.durations, (v) => set({ durations: v }), 'Duraciones'),
      toggle(Ls.outline, (v) => set({ outline: v }, true), 'Contorno')) : null,
    Ls.show && Ls.outline ? row('Color del contorno', colorInput(Ls.outlineColor, (v) => set({ outlineColor: v }))) : null);
}
