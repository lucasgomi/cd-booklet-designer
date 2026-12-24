// Pestaña «Capas» (editor libre) e inspector de la capa elegida.
// En el ordenador el inspector va a la derecha de la vista previa
// (#inspector); en el móvil, dentro de esta pestaña, debajo de la lista.
import { store, commit, addAsset } from '../store.js';
import { h, section, row, button, toggle, select, numberInput, opacityInput, colorInput, textArea, textInput, pickImages, imageSize, toast } from '../ui.js';
import { icon } from '../icons.js';
import { fontButton } from '../fontpicker.js';
import { withCustomFont } from '../../shared/fonts.js';
import { makeLayer, layerLabel as rawLabel, alignLayer, distributeLayers, fillPlaceholders, LAYER_NAMES } from '../../shared/layers.js';
import { placeholderValues, currentStyle } from '../../shared/model.js';
import { isMultipage, pageCount, panelForPage, pageForPanel, listPage } from '../../shared/pages.js';
import { getSpread } from '../preview.js';

/** Páginas donde puede ir una capa: [{ value: panel, label }]. */
function panelOptions(state) {
  if (isMultipage(state)) {
    return Array.from({ length: pageCount(state) }, (_, i) => {
      const page = i + 1;
      const what = page === 1 ? ' (portada)' : page === listPage(state) ? ' (lista)' : page === pageCount(state) ? ' (contraportada)' : '';
      return { value: panelForPage(state, page), label: `Página ${page}${what}` };
    });
  }
  return [{ value: 'list', label: 'Página de la lista' }, { value: 'cover', label: 'Portada' }];
}

/** Nombre corto de la página de una capa, para la lista. */
function panelShort(state, panel) {
  if (isMultipage(state)) return `pág. ${pageForPanel(state, panel) ?? '?'}`;
  return panel === 'cover' ? 'portada' : 'lista';
}

/** Panel donde se añade una capa nueva: el elegido, o en un librito de varias páginas el que se ve. */
function addTarget(state) {
  if (isMultipage(state)) {
    const spread = getSpread() || [listPage(state)];
    const pages = spread.map((p) => panelForPage(state, p));
    return pages.includes(target) ? target : pages[pages.length - 1];
  }
  return target === 'cover' && state.booklet.enabled ? 'cover' : 'list';
}

/** Nombre de la capa con los campos ya rellenados ({artista} → el artista). */
const layerLabel = (l) => (l.name ? l.name : fillPlaceholders(rawLabel(l), placeholderValues(store.state, currentStyle(store.state))) || rawLabel(l));
import { newId } from '../../shared/tracklist.js';
import { getPref, setPref } from '../prefs.js';

// ------------------------------------------------------------ selección

let selected = []; // ids; la última es la principal
let target = 'list'; // panel donde se añaden las capas nuevas
const listeners = new Set();

export const getSelectedLayer = () => selected[selected.length - 1] || null;
export const getSelectedLayers = () => [...selected];
export function onLayerSelection(fn) { listeners.add(fn); }

/** add: con Mayús/Ctrl se suma (o se quita) de la selección. */
export function selectLayer(id, { add = false } = {}) {
  if (!id) selected = [];
  else if (add) selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
  else selected = [id];
  for (const fn of listeners) fn();
}

/** Quita de la selección las capas que ya no existen (tras deshacer, abrir…). */
export function pruneSelection() {
  const ids = new Set(store.state.layers.map((l) => l.id));
  const before = selected.length;
  selected = selected.filter((id) => ids.has(id));
  return before !== selected.length;
}

const idx = (id) => store.state.layers.findIndex((l) => l.id === id);
const layerOf = (id) => store.state.layers.find((l) => l.id === id);

function setProp(id, key, value, opts = {}) {
  commit((s) => { const l = s.layers.find((x) => x.id === id); if (l) l[key] = value; }, { key: `ly.${id}.${key}`, ...opts });
}

// --------------------------------------------------------- operaciones

export function addLayer(type, props = {}) {
  const panel = addTarget(store.state);
  const n = store.state.layers.filter((l) => l.panel === panel).length;
  const layer = makeLayer(type, { panel, x: 60 + (n % 5) * 4, y: 60 + (n % 5) * 4, ...props });
  commit((s) => { s.layers.push(layer); }, { rebuild: 'layers' });
  selectLayer(layer.id);
  return layer;
}

async function addImageLayer() {
  const files = await pickImages({ multiple: false });
  if (!files.length) return;
  const f = files[0];
  const id = newId('img');
  addAsset(id, f.url);
  const size = await imageSize(f.url);
  const ratio = size ? size.height / size.width : 1;
  const w = ratio > 1 ? 50 / ratio : 50;
  addLayer('image', { asset: id, w: +w.toFixed(1), h: +(w * ratio).toFixed(1), name: f.name });
}

export function removeLayers(ids) {
  const set = new Set(ids);
  commit((s) => { s.layers = s.layers.filter((l) => !set.has(l.id)); }, { rebuild: 'layers' });
  selectLayer(null);
}

export function duplicateLayers(ids) {
  const copies = [];
  commit((s) => {
    for (const id of ids) {
      const i = s.layers.findIndex((l) => l.id === id);
      if (i < 0) continue;
      const copy = { ...s.layers[i], id: newId('ly'), x: s.layers[i].x + 4, y: s.layers[i].y + 4, locked: false };
      s.layers.push(copy);
      copies.push(copy.id);
    }
  }, { rebuild: 'layers' });
  selected = copies;
  for (const fn of listeners) fn();
}

/** dir: 'up' | 'down' (un paso) | 'front' | 'back' (del todo). */
export function reorderLayer(id, dir) {
  commit((s) => {
    const i = s.layers.findIndex((l) => l.id === id);
    if (i < 0) return;
    const [l] = s.layers.splice(i, 1);
    const j = dir === 'front' ? s.layers.length : dir === 'back' ? 0 : dir === 'up' ? Math.min(s.layers.length, i + 1) : Math.max(0, i - 1);
    s.layers.splice(j, 0, l);
  }, { rebuild: 'layers' });
}

export function nudgeLayers(ids, dx, dy) {
  commit((s) => {
    for (const l of s.layers) if (ids.includes(l.id) && !l.locked) { l.x = +(l.x + dx).toFixed(2); l.y = +(l.y + dy).toFixed(2); }
  }, { key: `nudge.${ids.join()}`, rebuild: 'layers' });
}

function alignSelected(how) {
  const ids = getSelectedLayers();
  commit((s) => {
    const ls = s.layers.filter((l) => ids.includes(l.id) && !l.locked);
    if (ls.length > 1) {
      // Varias: se alinean entre ellas (con la caja que ocupan todas juntas).
      const minX = Math.min(...ls.map((l) => l.x - l.w / 2));
      const maxX = Math.max(...ls.map((l) => l.x + l.w / 2));
      const minY = Math.min(...ls.map((l) => l.y - l.h / 2));
      const maxY = Math.max(...ls.map((l) => l.y + l.h / 2));
      for (const l of ls) {
        if (how === 'left') l.x = minX + l.w / 2;
        if (how === 'center') l.x = (minX + maxX) / 2;
        if (how === 'right') l.x = maxX - l.w / 2;
        if (how === 'top') l.y = minY + l.h / 2;
        if (how === 'middle') l.y = (minY + maxY) / 2;
        if (how === 'bottom') l.y = maxY - l.h / 2;
      }
    } else {
      for (const l of ls) Object.assign(l, alignLayer(l, how));
    }
  }, { rebuild: 'layers' });
}

function distributeSelected(axis) {
  const ids = getSelectedLayers();
  commit((s) => {
    const pos = distributeLayers(s.layers.filter((l) => ids.includes(l.id) && !l.locked), axis);
    for (const l of s.layers) if (l.id in pos) l[axis] = pos[l.id];
  }, { rebuild: 'layers' });
}

// ------------------------------------------------------------ la pestaña

const ADD = [
  ['text', 'Texto', 'text', () => addLayer('text', { text: 'Texto nuevo', size: 16, weight: 600 })],
  ['rect', 'Rectángulo', 'square', () => addLayer('rect')],
  ['ellipse', 'Círculo', 'circle', () => addLayer('ellipse')],
  ['line', 'Línea', 'line', () => addLayer('line')],
  ['image', 'Imagen', 'images', addImageLayer],
  ['qr', 'Código QR', 'qr', () => addLayer('qr')],
];

const PRESETS = [
  ['Artista', { text: '{artista}', size: 28, weight: 800, upper: true, spacing: 0.02, w: 100, h: 14 }],
  ['Título del disco', { text: '{titulo}', size: 16, weight: 500, w: 100, h: 9 }],
  ['Pistas y duración', { text: '{pistas} pistas · {total}', size: 9, weight: 500, upper: true, spacing: 0.08, w: 80, h: 6 }],
  ['Etiqueta', { text: 'EDICIÓN ESPECIAL', size: 8, weight: 700, color: '#ffffff', bg: '#111111', pad: 1.2, spacing: 0.12, w: 40, h: 6 }],
];

const TYPE_ICON = { text: 'text', rect: 'square', ellipse: 'circle', line: 'line', image: 'images', qr: 'qr' };

export function renderLayersPanel(root) {
  const { state } = store;
  const booklet = state.booklet.enabled;
  if (!booklet) target = 'list';
  else target = addTarget(state);

  const addRow = h('div', { class: 'layer-add' }, ...ADD.map(([, label, ic, fn]) => button(label, fn, { icon: ic, class: 'small' })));
  const presets = h('div', { class: 'layer-presets' },
    h('span', { class: 'muted', text: 'Textos con los datos del disco:' }),
    ...PRESETS.map(([label, props]) => button(label, () => addLayer('text', props), { class: 'small ghost-btn' })));
  const where = booklet
    ? row('Añadir en', select(target, panelOptions(state), (v) => { target = v; document.dispatchEvent(new CustomEvent('cdb-show-panel', { detail: { panel: v } })); }), { help: 'Las capas van encima de la plantilla. Se mueven con el ratón o el dedo; las flechas del teclado las mueven 0,5 mm (con Mayús, 5 mm).' })
    : h('p', { class: 'help', text: 'Las capas van encima de la plantilla. Se mueven con el ratón o el dedo; las flechas del teclado las mueven 0,5 mm (con Mayús, 5 mm). Con el librito activado también puedes ponerlas en la portada.' });

  const list = h('div', { class: 'layer-list', role: 'list' });
  const layers = [...state.layers].reverse(); // arriba, la que va delante
  for (const l of layers) {
    const on = selected.includes(l.id);
    const rowEl = h('div', { class: `layer-row${on ? ' selected' : ''}${l.hidden ? ' is-hidden' : ''}`, role: 'listitem', 'data-id': l.id },
      h('span', { class: 'layer-ico' }, icon(TYPE_ICON[l.type], { size: 18 })),
      h('span', { class: 'layer-name' }, h('b', { text: layerLabel(l) }), h('small', { class: 'muted', text: `${LAYER_NAMES[l.type]}${booklet ? ` · ${panelShort(state, l.panel)}` : ''}` })),
      iconToggle(l.hidden ? 'eye-off' : 'eye', l.hidden ? 'Mostrar' : 'Ocultar', () => setProp(l.id, 'hidden', !l.hidden, { rebuild: 'layers' })),
      iconToggle(l.locked ? 'lock' : 'unlock', l.locked ? 'Desbloquear' : 'Bloquear (no se mueve ni se elige en la vista previa)', () => setProp(l.id, 'locked', !l.locked, { rebuild: 'layers' }), l.locked));
    rowEl.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      document.dispatchEvent(new CustomEvent('cdb-show-panel', { detail: { panel: l.panel } }));
      selectLayer(l.id, { add: e.shiftKey || e.ctrlKey || e.metaKey });
    });
    list.appendChild(rowEl);
  }
  if (!layers.length) list.appendChild(h('p', { class: 'muted empty', text: 'Todavía no hay capas. Añade un texto, una forma, una imagen o un código QR.' }));

  const modeToggle = toggle(getPref('editorMode') === 'advanced', (v) => { setPref('editorMode', v ? 'advanced' : 'basic'); renderInspectors(); }, 'Modo avanzado (más opciones en el inspector)');

  const inspectorHost = h('div', { class: 'mobile-only layer-inspector-inline' });
  root.replaceChildren(
    section('Añadir', addRow, presets, h('div', { class: 'fields' }, where)),
    section(`Capas${layers.length ? ` · ${layers.length}` : ''}`, list, h('div', { class: 'fields' }, modeToggle)),
    inspectorHost,
  );
  inlineHost = inspectorHost;
  renderInspectors();
}

function iconToggle(name, title, fn, active = false) {
  const b = h('button', { type: 'button', class: `icon ghost layer-tg${active ? ' on' : ''}`, title, 'aria-label': title }, icon(name, { size: 17 }));
  b.addEventListener('click', fn);
  return b;
}

// ------------------------------------------------------------ inspector

let inlineHost = null;

/** Pinta el inspector en el panel derecho (ordenador) y en la pestaña (móvil). */
export function renderInspectors() {
  pruneSelection();
  const side = document.getElementById('inspector');
  if (side) {
    const el = inspector();
    side.replaceChildren(...(el ? [el] : []));
    side.hidden = !el;
    document.body.classList.toggle('has-inspector', !!el);
  }
  if (inlineHost) {
    const el = inspector();
    inlineHost.replaceChildren(...(el ? [el] : []));
  }
}

function seg(items) {
  return h('div', { class: 'insp-tools' }, ...items.map(([ic, title, fn]) => {
    const b = h('button', { type: 'button', class: 'icon ghost', title, 'aria-label': title }, icon(ic, { size: 18 }));
    b.addEventListener('click', fn);
    return b;
  }));
}

function inspector() {
  const ids = getSelectedLayers();
  if (!ids.length) return null;
  const adv = getPref('editorMode') === 'advanced';
  const alignTools = seg([
    ['al-left', 'Alinear a la izquierda', () => alignSelected('left')],
    ['al-center', 'Centrar en horizontal', () => alignSelected('center')],
    ['al-right', 'Alinear a la derecha', () => alignSelected('right')],
    ['al-top', 'Alinear arriba', () => alignSelected('top')],
    ['al-middle', 'Centrar en vertical', () => alignSelected('middle')],
    ['al-bottom', 'Alinear abajo', () => alignSelected('bottom')],
  ]);

  if (ids.length > 1) {
    return h('div', { class: 'inspector-body' },
      h('div', { class: 'insp-head' }, h('b', { text: `${ids.length} capas elegidas` }), closeBtn()),
      h('p', { class: 'help', text: 'Se alinean entre ellas. Con tres o más, también se pueden repartir a la misma distancia.' }),
      alignTools,
      ids.length > 2 ? seg([['dist-h', 'Repartir en horizontal', () => distributeSelected('x')], ['dist-v', 'Repartir en vertical', () => distributeSelected('y')]]) : null,
      h('div', { class: 'insp-actions' },
        button('Duplicar', () => duplicateLayers(ids), { icon: 'copy', class: 'small' }),
        button('Borrar', () => removeLayers(ids), { icon: 'x', class: 'small danger' })));
  }

  const l = layerOf(ids[0]);
  if (!l) return null;
  const id = l.id;
  const set = (key, opts) => (v) => setProp(id, key, v, opts);
  const num = (label, key, range, opts = {}) => row(label, numberInput(+(+l[key]).toFixed(2), range, set(key)), { half: true, ...opts });
  const fields = [];

  // Contenido según el tipo.
  if (l.type === 'text') {
    fields.push(row('Texto', textArea(l.text, set('text'), { rows: 3, 'data-layer-text': '1' }), { wide: true, help: 'Puedes usar {artista}, {titulo}, {disco}, {fecha}, {pistas} y {total}.' }));
    fields.push(row('Tipografía', fontButton(l.font, (f) => commit((s) => {
      const x = s.layers.find((y) => y.id === id); if (x) x.font = f;
      s.customFonts = withCustomFont(s.customFonts, f);
    }, { rebuild: 'layers' })), { wide: true }));
    fields.push(num('Tamaño', 'size', { min: 4, max: 120, step: 0.5, unit: 'pt' }));
    fields.push(row('Grosor', select(l.weight, [300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: w, label: String(w) })), (v) => setProp(id, 'weight', Number(v))), { half: true }));
    fields.push(row('Color', colorInput(l.color, set('color')), { half: true }));
    fields.push(row('Alineación', select(l.align, [{ value: 'left', label: 'Izquierda' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Derecha' }], set('align')), { half: true }));
    fields.push(h('div', { class: 'field wide insp-toggles' }, toggle(l.italic, set('italic'), 'Cursiva'), toggle(l.upper, set('upper'), 'Mayúsculas')));
    if (adv) {
      fields.push(num('Espaciado', 'spacing', { min: -0.1, max: 0.5, step: 0.01, unit: 'em' }));
      fields.push(num('Interlineado', 'lineHeight', { min: 0.7, max: 2.5, step: 0.05 }));
      fields.push(row('Fondo', colorOrNone(l.bg, set('bg')), { half: true }));
      fields.push(num('Relleno', 'pad', { min: 0, max: 10, step: 0.2, unit: 'mm' }));
    }
  } else if (l.type === 'rect' || l.type === 'ellipse') {
    fields.push(row('Relleno', colorOrNone(l.fill, set('fill')), { half: true }));
    fields.push(row('Borde', colorOrNone(l.stroke, set('stroke')), { half: true }));
    if (l.stroke) fields.push(num('Grosor del borde', 'strokeW', { min: 0.1, max: 5, step: 0.1, unit: 'mm' }));
    if (l.type === 'rect') fields.push(num('Esquinas', 'radius', { min: 0, max: 30, step: 0.5, unit: 'mm' }));
  } else if (l.type === 'line') {
    fields.push(row('Color', colorInput(l.fill, set('fill')), { half: true }));
    fields.push(num('Grosor', 'h', { min: 0.1, max: 5, step: 0.1, unit: 'mm' }));
  } else if (l.type === 'image') {
    fields.push(h('div', { class: 'field wide' },
      button(l.asset ? 'Cambiar imagen…' : 'Elegir imagen…', async () => {
        const files = await pickImages({ multiple: false });
        if (!files.length) return;
        const aid = newId('img');
        addAsset(aid, files[0].url);
        commit((s) => { const x = s.layers.find((y) => y.id === id); if (x) { x.asset = aid; x.name = x.name || files[0].name; } }, { rebuild: 'layers' });
      }, { icon: 'images', class: 'small' })));
    fields.push(row('Encaje', select(l.fit, [{ value: 'cover', label: 'Llenar (recorta)' }, { value: 'contain', label: 'Entera' }], set('fit')), { half: true }));
    fields.push(num('Esquinas', 'radius', { min: 0, max: 60, step: 0.5, unit: 'mm' }));
  } else if (l.type === 'qr') {
    fields.push(row('Contenido', textInput(l.content, set('content'), { placeholder: 'https://…' }), { wide: true, help: 'Un enlace a la lista o al disco. Pruébalo con el móvil antes de imprimir: por debajo de 15 mm cuesta leerlo.' }));
    fields.push(row('Color', colorInput(l.color, set('color')), { half: true }));
    fields.push(row('Fondo', colorOrNone(l.bg, set('bg')), { half: true }));
  }

  // Posición y tamaño.
  const geo = [
    num('X (centro)', 'x', { min: -20, max: 140, step: 0.5, unit: 'mm' }),
    num('Y (centro)', 'y', { min: -20, max: 140, step: 0.5, unit: 'mm' }),
    num('Ancho', 'w', { min: 1, max: 140, step: 0.5, unit: 'mm' }),
  ];
  if (l.type !== 'text' && l.type !== 'line') geo.push(num('Alto', 'h', { min: 0.5, max: 140, step: 0.5, unit: 'mm' }));
  geo.push(num('Giro', 'rot', { min: -180, max: 180, step: 1, unit: '°' }));
  geo.push(row('Opacidad', opacityInput(l.opacity, set('opacity')), { half: true }));

  const panelSel = store.state.booklet.enabled
    ? row('Página', select(l.panel, panelOptions(store.state), (v) => { setProp(id, 'panel', v, { rebuild: 'layers' }); document.dispatchEvent(new CustomEvent('cdb-show-panel', { detail: { panel: v } })); }), { half: !isMultipage(store.state) })
    : null;

  return h('div', { class: 'inspector-body' },
    h('div', { class: 'insp-head' },
      h('span', { class: 'layer-ico' }, icon(TYPE_ICON[l.type], { size: 18 })),
      h('b', { text: layerLabel(l) }),
      closeBtn()),
    l.locked ? h('p', { class: 'help', text: 'Bloqueada: no se mueve ni se elige en la vista previa. Desbloquéala para moverla con el ratón.' }) : null,
    h('div', { class: 'fields' }, ...fields),
    h('h4', { class: 'insp-sub', text: 'Posición' }),
    alignTools,
    h('div', { class: 'fields' }, ...geo, panelSel,
      adv ? row('Nombre de la capa', textInput(l.name, set('name'), { placeholder: layerLabel(l) }), { wide: true }) : null),
    h('div', { class: 'insp-actions' },
      seg([
        ['front', 'Traer al frente', () => reorderLayer(id, 'front')],
        ['up', 'Subir un puesto', () => reorderLayer(id, 'up')],
        ['down', 'Bajar un puesto', () => reorderLayer(id, 'down')],
        ['back', 'Enviar al fondo', () => reorderLayer(id, 'back')],
      ]),
      button(l.locked ? 'Desbloquear' : 'Bloquear', () => setProp(id, 'locked', !l.locked, { rebuild: 'layers' }), { icon: l.locked ? 'unlock' : 'lock', class: 'small' }),
      button('Duplicar', () => duplicateLayers([id]), { icon: 'copy', class: 'small' }),
      button('Borrar', () => removeLayers([id]), { icon: 'x', class: 'small danger' })),
    h('p', { class: 'help insp-keys desk-only', text: 'Atajos: flechas para mover · Supr para borrar · Ctrl+D para duplicar · Ctrl+] / Ctrl+[ para subir o bajar · Esc para soltar · Mayús+clic para elegir varias.' }));
}

function closeBtn() {
  const b = h('button', { type: 'button', class: 'icon ghost', title: 'Dejar de editar (Esc)', 'aria-label': 'Dejar de editar' }, icon('x', { size: 17 }));
  b.addEventListener('click', () => selectLayer(null));
  return b;
}

/** Color con la opción «sin color» (cadena vacía). */
function colorOrNone(value, onChange) {
  let last = value || '#000000';
  const picker = colorInput(last, (v) => { last = v; if (on.checked) onChange(v); });
  const on = h('input', { type: 'checkbox', checked: !!value, title: 'Usar color' });
  picker.classList.toggle('off', !value);
  on.addEventListener('change', () => { picker.classList.toggle('off', !on.checked); onChange(on.checked ? last : ''); });
  return h('div', { class: 'color-none' }, on, picker);
}

export { toast };
