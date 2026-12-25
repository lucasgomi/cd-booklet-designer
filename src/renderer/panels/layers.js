// Editor libre: lista de capas, piezas para añadir (las usan las herramientas
// «Elementos» y «Texto») y propiedades de la capa elegida (inspector.js).
import { store, commit, addAsset } from '../store.js';
import { h, section, row, button, toggle, select, numberInput, opacityInput, colorInput, textArea, textInput, pickImages, imageSize, propSection, segButtons } from '../ui.js';
import { icon } from '../icons.js';
import { fontButton } from '../fontpicker.js';
import { withCustomFont } from '../../shared/fonts.js';
import { makeLayer, layerLabel as rawLabel, alignLayer, distributeLayers, fillPlaceholders, LAYER_NAMES } from '../../shared/layers.js';
import { placeholderValues, currentStyle } from '../../shared/model.js';
import { isMultipage, pageCount, panelForPage, pageForPanel, listPage } from '../../shared/pages.js';
import { visiblePanels, showPanel } from '../surfaces.js';
import { newId } from '../../shared/tracklist.js';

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

/** Panel donde se añade una capa nueva: el elegido, si se está viendo; si no, el que se ve. */
function addTarget() {
  const seen = visiblePanels().map((p) => p.panel);
  if (!seen.length) return 'list';
  return seen.includes(target) ? target : seen[seen.length - 1];
}

/** Nombre de la capa con los campos ya rellenados ({artista} → el artista). */
const layerLabel = (l) => (l.name ? l.name : fillPlaceholders(rawLabel(l), placeholderValues(store.state, currentStyle(store.state))) || rawLabel(l));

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
  if (!visiblePanels().length) showPanel('list'); // se estaba viendo el CD o la trasera
  const panel = addTarget();
  const n = store.state.layers.filter((l) => l.panel === panel).length;
  const layer = makeLayer(type, { panel, x: 60 + (n % 5) * 4, y: 60 + (n % 5) * 4, ...props });
  commit((s) => { s.layers.push(layer); }, { rebuild: 'layers' });
  selectLayer(layer.id);
  // Un texto o un QR se rellenan antes de colocarlos; lo demás se coloca ya.
  if (!['text', 'qr'].includes(type)) document.dispatchEvent(new CustomEvent('cdb-added'));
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

// --------------------------------------------------------- herramientas

const ADD = [
  ['text', 'Texto', 'text', () => addLayer('text', { text: 'Texto nuevo', size: 16, weight: 600 })],
  ['rect', 'Rectángulo', 'square', () => addLayer('rect')],
  ['ellipse', 'Círculo', 'circle', () => addLayer('ellipse')],
  ['line', 'Línea', 'line', () => addLayer('line')],
  ['image', 'Imagen', 'images', addImageLayer],
  ['qr', 'Código QR', 'qr', () => addLayer('qr')],
];

const PRESETS = [
  ['Artista', '{artista}', { text: '{artista}', size: 28, weight: 800, upper: true, spacing: 0.02, w: 100, h: 14 }],
  ['Título del disco', '{titulo}', { text: '{titulo}', size: 16, weight: 500, w: 100, h: 9 }],
  ['Pistas y duración', '{pistas} pistas · {total}', { text: '{pistas} pistas · {total}', size: 9, weight: 500, upper: true, spacing: 0.08, w: 80, h: 6 }],
  ['Fecha', '{fecha}', { text: '{fecha}', size: 11, weight: 500, w: 60, h: 6 }],
  ['Etiqueta', 'EDICIÓN ESPECIAL', { text: 'EDICIÓN ESPECIAL', size: 8, weight: 700, color: '#ffffff', bg: '#111111', pad: 1.2, spacing: 0.12, w: 40, h: 6 }],
];

const TYPE_ICON = { text: 'text', rect: 'square', ellipse: 'circle', line: 'line', image: 'images', qr: 'qr' };

/** En qué panel se añade, si se ven dos a la vez. */
function whereRow() {
  const { state } = store;
  const seen = visiblePanels().map((p) => p.panel);
  if (seen.length < 2) return null;
  return row('Añadir en', select(addTarget(), panelOptions(state).filter((o) => seen.includes(o.value)), (v) => { target = v; }));
}

/** Formas, imagen y QR (herramienta «Elementos»). */
export function elementsSection() {
  return section('Formas y códigos',
    h('div', { class: 'tile-grid' }, ...ADD.filter(([id]) => id !== 'text').map(([id, label, ic, fn]) => {
      const b = h('button', { type: 'button', class: 'tile', 'data-add': id }, icon(ic, { size: 26 }), h('span', { text: label }));
      b.addEventListener('click', fn);
      return b;
    })), whereRow());
}

/** Textos con los datos del disco (herramienta «Texto»). */
export function textSection() {
  const values = placeholderValues(store.state, currentStyle(store.state));
  return section('Añadir un texto',
    button('Texto libre', ADD[0][3], { icon: 'plus', class: 'primary wide-btn', 'data-add': 'text' }),
    h('div', { class: 'text-presets' }, ...PRESETS.map(([label, sample, props]) => {
      const b = h('button', { type: 'button', class: 'text-preset' },
        h('span', { class: 'tp-sample', style: { fontWeight: String(props.weight), textTransform: props.upper ? 'uppercase' : 'none', fontSize: `${Math.max(12, Math.min(22, props.size))}px` }, text: fillPlaceholders(sample, values) || label }),
        h('small', { text: label }));
      b.addEventListener('click', () => addLayer('text', props));
      return b;
    })),
    whereRow(),
    h('p', { class: 'help', text: 'Estos textos leen los datos del disco: si cambias el artista o el título, cambian solos.' }));
}

/** Lista de capas (herramienta «Capas» y segunda ficha del inspector). */
export function layerList() {
  const { state } = store;
  const booklet = state.booklet.enabled;
  const list = h('div', { class: 'layer-list', role: 'list' });
  const layers = [...state.layers].reverse(); // arriba, la que va delante
  for (const l of layers) {
    const on = selected.includes(l.id);
    const main = h('button', { type: 'button', class: 'layer-main ghost', 'aria-pressed': String(on) },
      h('span', { class: 'layer-ico' }, icon(TYPE_ICON[l.type], { size: 18 })),
      h('span', { class: 'layer-name' }, h('b', { text: layerLabel(l) }), h('small', { class: 'muted', text: `${LAYER_NAMES[l.type]}${booklet ? ` · ${panelShort(state, l.panel)}` : ''}` })));
    main.addEventListener('click', (e) => {
      const add = e.shiftKey || e.ctrlKey || e.metaKey;
      if (!add) showPanel(l.panel);
      selectLayer(l.id, { add });
    });
    list.appendChild(h('div', { class: `layer-row${on ? ' selected' : ''}${l.hidden ? ' is-hidden' : ''}`, role: 'listitem', 'data-id': l.id }, main,
      iconToggle(l.hidden ? 'eye-off' : 'eye', l.hidden ? 'Mostrar' : 'Ocultar', () => setProp(l.id, 'hidden', !l.hidden, { rebuild: 'layers' })),
      iconToggle(l.locked ? 'lock' : 'unlock', l.locked ? 'Desbloquear' : 'Bloquear (no se mueve ni se elige en el lienzo)', () => setProp(l.id, 'locked', !l.locked, { rebuild: 'layers' }), l.locked)));
  }
  if (window.Sortable && layers.length > 1) {
    window.Sortable.create(list, {
      animation: 140, delayOnTouchOnly: true, delay: 120, filter: '.layer-tg', preventOnFilter: false,
      onEnd: (e) => {
        if (e.oldIndex === e.newIndex) return;
        // La lista va al revés que el orden de pintado.
        const n = state.layers.length - 1;
        commit((s) => { const [m] = s.layers.splice(n - e.oldIndex, 1); s.layers.splice(n - e.newIndex, 0, m); }, { rebuild: 'layers' });
      },
    });
  }
  if (!layers.length) list.appendChild(h('p', { class: 'empty', text: 'Todavía no hay capas. Añade un texto, una forma, una imagen o un QR: van encima de la plantilla.' }));
  return list;
}

export function renderLayersPanel(root) {
  const n = store.state.layers.length;
  root.replaceChildren(
    h('div', { class: 'toolbar layer-add' }, ...ADD.map(([id, label, ic, fn]) => {
      const b = h('button', { type: 'button', class: 'icon', title: `Añadir ${label.toLowerCase()}`, 'aria-label': `Añadir ${label.toLowerCase()}`, 'data-add': id }, icon(ic, { size: 19 }));
      b.addEventListener('click', fn);
      return b;
    })),
    section(`Capas${n ? ` · ${n}` : ''}`, layerList(),
      n ? h('p', { class: 'help', text: 'Arriba, la que va delante: arrastra para cambiar el orden. Con Mayús o Ctrl eliges varias.' }) : null));
}

function iconToggle(name, title, fn, active = false) {
  const b = h('button', { type: 'button', class: `icon ghost layer-tg${active ? ' on' : ''}`, title, 'aria-label': title }, icon(name, { size: 17 }));
  b.addEventListener('click', fn);
  return b;
}

// ---------------------------------------------------------- propiedades

function seg(items) {
  return h('div', { class: 'insp-tools' }, ...items.map(([ic, title, fn]) => {
    const b = h('button', { type: 'button', class: 'icon ghost', title, 'aria-label': title }, icon(ic, { size: 18 }));
    b.addEventListener('click', fn);
    return b;
  }));
}

/** Cabecera del inspector: qué hay elegido. */
export function inspHead(ic, title, onClose) {
  const b = h('button', { type: 'button', class: 'icon ghost', title: 'Dejar de editar (Esc)', 'aria-label': 'Dejar de editar' }, icon('x', { size: 17 }));
  b.addEventListener('click', onClose);
  return h('div', { class: 'insp-head' }, h('span', { class: 'insp-ico' }, icon(ic, { size: 18 })), h('b', { text: title }), onClose ? b : null);
}

/** Propiedades de las capas elegidas, o null si no hay ninguna. */
export function layerInspector() {
  pruneSelection();
  const ids = getSelectedLayers();
  if (!ids.length) return null;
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
      inspHead('layers', `${ids.length} capas elegidas`, () => selectLayer(null)),
      propSection('Alineación', [
        h('p', { class: 'help', text: 'Se alinean entre ellas. Con tres o más, también se pueden repartir a la misma distancia.' }),
        alignTools,
        ids.length > 2 ? seg([['dist-h', 'Repartir en horizontal', () => distributeSelected('x')], ['dist-v', 'Repartir en vertical', () => distributeSelected('y')]]) : null], { icon: 'al-center', open: true }),
      h('div', { class: 'insp-actions' },
        button('Duplicar', () => duplicateLayers(ids), { icon: 'copy', class: 'small' }),
        button('Borrar', () => removeLayers(ids), { icon: 'x', class: 'small danger' })));
  }

  const l = layerOf(ids[0]);
  if (!l) return null;
  const id = l.id;
  const set = (key, opts) => (v) => setProp(id, key, v, opts);
  const re = { rebuild: 'layers' };
  const num = (label, key, range, opts = {}) => row(label, numberInput(+(+l[key]).toFixed(2), range, set(key)), { half: true, ...opts });
  const slider = (label, key, range) => row(label, numberInput(+(+l[key]).toFixed(2), range, set(key)), { wide: true });
  const sections = [];

  // Contenido y aspecto, según el tipo.
  if (l.type === 'text') {
    const flag = (key, label, title, cls) => {
      const b = h('button', { type: 'button', class: `icon${l[key] ? ' on' : ''} ${cls}`, title, 'aria-label': title, 'aria-pressed': String(!!l[key]), text: label });
      b.addEventListener('click', () => setProp(id, key, !l[key], re));
      return b;
    };
    const bold = h('button', { type: 'button', class: `icon${l.weight >= 700 ? ' on' : ''} st-b`, title: 'Negrita', 'aria-label': 'Negrita', 'aria-pressed': String(l.weight >= 700), text: 'B' });
    bold.addEventListener('click', () => setProp(id, 'weight', l.weight >= 700 ? 400 : 700, re));
    sections.push(propSection('Contenido', [
      row('Texto', textArea(l.text, set('text'), { rows: 3, 'data-layer-text': '1' }), { wide: true, help: 'Puedes usar {artista}, {titulo}, {disco}, {fecha}, {pistas} y {total}.' }),
    ], { icon: 'text', open: true }));
    sections.push(propSection('Tipografía', [
      row('Letra', fontButton(l.font, (f) => commit((s) => {
        const x = s.layers.find((y) => y.id === id); if (x) x.font = f;
        s.customFonts = withCustomFont(s.customFonts, f);
      }, re)), { wide: true }),
      num('Tamaño', 'size', { min: 4, max: 120, step: 0.5, unit: 'pt' }),
      row('Grosor', select(l.weight, [300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: w, label: String(w) })), (v) => setProp(id, 'weight', Number(v), re)), { half: true }),
      h('div', { class: 'field half' }, h('span', { class: 'field-label', text: 'Estilo' }), h('div', { class: 'btn-seg' }, bold, flag('italic', 'I', 'Cursiva', 'st-i'), flag('upper', 'AA', 'Mayúsculas', 'st-u'))),
      h('div', { class: 'field half' }, h('span', { class: 'field-label', text: 'Alineación' }), segButtons(l.align, [['left', 'txt-left', 'Izquierda'], ['center', 'txt-center', 'Centro'], ['right', 'txt-right', 'Derecha']], set('align', re))),
    ], { icon: 'fonts', open: true }));
    sections.push(propSection('Color', [
      row('Texto', colorInput(l.color, set('color')), { wide: true }),
      row('Fondo', colorOrNone(l.bg, set('bg')), { wide: true }),
      row('Opacidad', opacityInput(l.opacity, set('opacity')), { wide: true }),
    ], { icon: 'palette', open: true }));
    sections.push(propSection('Espaciado', [
      slider('Entre letras', 'spacing', { min: -0.1, max: 0.5, step: 0.01, unit: 'em' }),
      slider('Entre líneas', 'lineHeight', { min: 0.7, max: 2.5, step: 0.05 }),
      slider('Relleno', 'pad', { min: 0, max: 10, step: 0.2, unit: 'mm' }),
    ], { icon: 'fonts' }));
  } else {
    const look = [];
    if (l.type === 'rect' || l.type === 'ellipse') look.push(row('Relleno', colorOrNone(l.fill, set('fill')), { wide: true }));
    if (l.type === 'line') look.push(row('Color', colorInput(l.fill, set('fill')), { wide: true }), slider('Grosor', 'h', { min: 0.1, max: 5, step: 0.1, unit: 'mm' }));
    if (l.type === 'image') {
      look.push(h('div', { class: 'field wide' }, button(l.asset ? 'Cambiar imagen…' : 'Elegir imagen…', async () => {
        const files = await pickImages({ multiple: false });
        if (!files.length) return;
        const aid = newId('img');
        addAsset(aid, files[0].url);
        commit((s) => { const x = s.layers.find((y) => y.id === id); if (x) { x.asset = aid; x.name = x.name || files[0].name; } }, re);
      }, { icon: 'images' })), row('Encaje', select(l.fit, [{ value: 'cover', label: 'Llenar (recorta)' }, { value: 'contain', label: 'Entera' }], set('fit')), { wide: true }));
    }
    if (l.type === 'qr') {
      look.push(row('Enlace o texto', textInput(l.content, set('content'), { placeholder: 'https://…' }), { wide: true, help: 'Pruébalo con el móvil antes de imprimir: por debajo de 15 mm cuesta leerlo.' }),
        row('Color', colorInput(l.color, set('color')), { wide: true }), row('Fondo', colorOrNone(l.bg, set('bg')), { wide: true }));
    }
    look.push(row('Opacidad', opacityInput(l.opacity, set('opacity')), { wide: true }));
    sections.push(propSection(l.type === 'image' || l.type === 'qr' ? 'Contenido' : 'Color', look, { icon: TYPE_ICON[l.type], open: true }));
  }

  const panelSel = store.state.booklet.enabled
    ? row('Página', select(l.panel, panelOptions(store.state), (v) => { setProp(id, 'panel', v, re); showPanel(v); selectLayer(id); }), { wide: true })
    : null;
  const geo = [
    alignTools,
    num('X (centro)', 'x', { min: -20, max: 140, step: 0.5, unit: 'mm' }),
    num('Y (centro)', 'y', { min: -20, max: 140, step: 0.5, unit: 'mm' }),
    num('Ancho', 'w', { min: 1, max: 140, step: 0.5, unit: 'mm' }),
  ];
  if (l.type !== 'text' && l.type !== 'line') geo.push(num('Alto', 'h', { min: 0.5, max: 140, step: 0.5, unit: 'mm' }));
  geo.push(num('Giro', 'rot', { min: -180, max: 180, step: 1, unit: '°' }), panelSel);
  sections.push(propSection('Posición y tamaño', geo, { icon: 'fit' }));

  if (['rect', 'ellipse', 'image', 'text'].includes(l.type)) {
    const border = l.type === 'text'
      ? [row('Contorno', colorOrNone(l.outline, set('outline', re)), { wide: true }), l.outline ? slider('Grosor', 'outlineW', { min: 0.05, max: 2, step: 0.05, unit: 'mm' }) : null]
      : [
        l.type !== 'image' ? row('Borde', colorOrNone(l.stroke, set('stroke', re)), { wide: true }) : null,
        l.type !== 'image' && l.stroke ? slider('Grosor', 'strokeW', { min: 0.1, max: 5, step: 0.1, unit: 'mm' }) : null,
        l.type !== 'ellipse' ? slider('Esquinas', 'radius', { min: 0, max: 60, step: 0.5, unit: 'mm' }) : null];
    sections.push(propSection('Bordes', border, { icon: 'square' }));
  }
  sections.push(propSection('Efectos', [
    h('div', { class: 'field wide' }, toggle(l.shadow, set('shadow', re), 'Sombra')),
    ...(l.shadow ? [
      row('Color', colorInput(l.shadowColor, set('shadowColor')), { wide: true }),
      slider('Desenfoque', 'shadowBlur', { min: 0, max: 8, step: 0.1, unit: 'mm' }),
      row('Intensidad', opacityInput(l.shadowOpacity, set('shadowOpacity')), { wide: true }),
      num('Horizontal', 'shadowX', { min: -8, max: 8, step: 0.1, unit: 'mm' }),
      num('Vertical', 'shadowY', { min: -8, max: 8, step: 0.1, unit: 'mm' }),
    ] : []),
  ], { icon: 'sun' }));
  sections.push(propSection('Avanzado', [
    row('Nombre de la capa', textInput(l.name, set('name'), { placeholder: layerLabel(l) }), { wide: true }),
    h('div', { class: 'field wide' }, h('span', { class: 'field-label', text: 'Orden' }), seg([
      ['front', 'Traer al frente', () => reorderLayer(id, 'front')],
      ['up', 'Subir un puesto', () => reorderLayer(id, 'up')],
      ['down', 'Bajar un puesto', () => reorderLayer(id, 'down')],
      ['back', 'Enviar al fondo', () => reorderLayer(id, 'back')],
    ])),
    h('p', { class: 'help desk-only', text: 'Teclado: flechas para mover, Supr para borrar, Ctrl+D para duplicar, Ctrl+] y Ctrl+[ para subir o bajar, Mayús+clic para elegir varias.' }),
  ], { icon: 'sliders' }));

  return h('div', { class: 'inspector-body' },
    inspHead(TYPE_ICON[l.type], layerLabel(l), () => selectLayer(null)),
    l.locked ? h('p', { class: 'help insp-note', text: 'Bloqueada: no se mueve en el lienzo.' }) : null,
    ...sections,
    h('div', { class: 'insp-actions' },
      button(l.locked ? 'Desbloquear' : 'Bloquear', () => setProp(id, 'locked', !l.locked, re), { icon: l.locked ? 'unlock' : 'lock', class: 'small' }),
      button('Duplicar', () => duplicateLayers([id]), { icon: 'copy', class: 'small' }),
      button('Borrar', () => removeLayers([id]), { icon: 'x', class: 'small danger' })));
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

