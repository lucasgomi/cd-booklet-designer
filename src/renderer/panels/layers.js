// Editor libre: lista de capas, piezas para añadir (las usan las herramientas
// «Elementos» y «Texto») y propiedades de la capa elegida (inspector.js).
import { store, commit, addAsset, originalAsset } from '../store.js';
import { lookButton } from '../photo-looks.js';
import { h, section, row, button, toggle, select, numberInput, opacityInput, colorInput, textArea, textInput, pickImages, imageSize, propSection, segButtons, toast } from '../ui.js';
import { icon } from '../icons.js';
import { fontButton } from '../fontpicker.js';
import { withCustomFont } from '../../shared/fonts.js';
import { makeLayer, layerLabel as rawLabel, fillPlaceholders, layerValues, panelSize, unknownFields, LAYER_NAMES } from '../../shared/layers.js';
import { alignUnits, moveBy, reorder, spreadUnits, tidyGroups, unionOf, unitsOf, withGroups } from '../../shared/layer-ops.js';
import { placeholderValues, currentStyle } from '../../shared/model.js';
import { isMultipage, pageCount, panelForPage, pageForPanel, listPage } from '../../shared/pages.js';
import { visiblePanels, showPanel, hasTray } from '../surfaces.js';
import { newId } from '../../shared/tracklist.js';
import { tr } from '../i18n.js';
import { colorOrNone, generatorSections } from './generators.js';
import { SHAPES, SHAPE_GROUPS } from '../../shared/shapes.js';
import { usesDesign } from '../../shared/disc-label.js';
import { errorText } from '../../shared/error-text.js';
import { saveResource } from './library.js';
import { cropper } from './cropper.js';
import { canUnite, uniteLayers, photoInside, setFrame, importFrame } from '../shape-tools.js';

/** Páginas donde puede ir una capa: [{ value: panel, label }]. */
function panelOptions(state) {
  const more = [...(hasTray(state) ? [{ value: 'tray', label: 'Contraportada' }] : []), { value: 'cd', label: 'CD' }];
  if (isMultipage(state)) {
    return [...Array.from({ length: pageCount(state) }, (_, i) => {
      const page = i + 1;
      const what = page === 1 ? ' (portada)' : page === listPage(state) ? ' (lista)' : page === pageCount(state) ? ' (última página)' : '';
      return { value: panelForPage(state, page), label: `Página ${page}${what}` };
    }), ...more];
  }
  return [{ value: 'list', label: 'Página de la lista' }, ...(state.booklet.enabled ? [{ value: 'cover', label: 'Portada' }] : []), ...more];
}

/** Nombre corto de la página de una capa, para la lista. */
function panelShort(state, panel) {
  if (panel === 'tray') return 'contraportada';
  if (panel === 'cd') return 'CD';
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
let picking = false; // «Elegir varias» en la lista: sin teclado no hay Mayús
let target = 'list'; // panel donde se añaden las capas nuevas
const listeners = new Set();

export const isPicking = () => picking;
/** Empieza a elegir varias (en el lienzo, dejando el dedo encima de una) o termina, sin soltar lo elegido. */
export function setPicking(on) { if (picking !== on) { picking = on; tell(); } }
export const getSelectedLayer = () => selected[selected.length - 1] || null;
export const getSelectedLayers = () => [...selected];
export function onLayerSelection(fn) { listeners.add(fn); }

const tell = () => { for (const fn of listeners) fn(); };

/** add: con Mayús/Ctrl se suma (o se quita) de la selección. group: con todo su grupo. */
export function selectLayer(id, { add = false, group = false } = {}) {
  const ids = id && group ? [...withGroups(store.state.layers, [id]).filter((x) => x !== id), id] : id ? [id] : [];
  if (!id) { selected = []; picking = false; }
  else if (add) selected = selected.includes(id) ? selected.filter((x) => !ids.includes(x)) : [...selected.filter((x) => !ids.includes(x)), ...ids];
  else selected = ids;
  tell();
}

/** Elige varias de golpe (el recuadro del ratón, Ctrl+A). */
export function selectLayers(ids, { add = false } = {}) {
  selected = [...new Set([...(add ? selected : []), ...withGroups(store.state.layers, ids)])];
  tell();
}
/** Todas las que se ven y se pueden mover. */
export function selectAllLayers() {
  const seen = visiblePanels().map((p) => p.panel);
  selectLayers(store.state.layers.filter((l) => seen.includes(l.panel) && !l.hidden && !l.locked).map((l) => l.id));
  return selected.length > 0;
}

/** Alto pintado de cada capa, en mm: un texto ocupa más de lo que dice si tiene varias líneas. */
export function paintedHeights(ids) {
  const out = {};
  for (const l of store.state.layers) {
    if (l.type !== 'text' || !ids.includes(l.id)) continue;
    const el = document.querySelector(`#sheet-host [data-layer-id="${l.id}"], #label-host [data-layer-id="${l.id}"]`);
    if (el?.offsetWidth) out[l.id] = (el.offsetHeight / el.offsetWidth) * l.w;
  }
  return out;
}

/** Quita de la selección las capas que ya no existen (tras deshacer, abrir…). */
export function pruneSelection() {
  const ids = new Set(store.state.layers.map((l) => l.id));
  const before = selected.length;
  selected = selected.filter((id) => ids.has(id));
  if (before && !selected.length) picking = false;
  return before !== selected.length;
}

const layerOf = (id) => store.state.layers.find((l) => l.id === id);

function setProp(id, key, value, opts = {}) {
  commit((s) => { const l = s.layers.find((x) => x.id === id); if (l) l[key] = value; }, { key: `ly.${id}.${key}`, ...opts });
}

// --------------------------------------------------------- operaciones

export function addLayer(type, props = {}) {
  if (!visiblePanels().length) showPanel('list'); // se estaba viendo el CD o la trasera
  const panel = addTarget();
  const n = store.state.layers.filter((l) => l.panel === panel).length;
  const page = panelSize(panel);
  const layer = makeLayer(type, { panel, x: page.w / 2 + (n % 5) * 4, y: page.h / 2 + (n % 5) * 4, ...props });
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
  commit((s) => { s.layers = tidyGroups(s.layers.filter((l) => !set.has(l.id))); }, { rebuild: 'layers' });
  selectLayer(null);
}

export function duplicateLayers(ids) {
  insertCopies(store.state.layers.filter((l) => ids.includes(l.id)), { shift: 4 });
}

/** Añade copias (con grupos propios y en el mismo orden) y las deja elegidas. */
function insertCopies(list, { shift = 0, panel = null, also = null } = {}) {
  const groups = new Map();
  const copies = list.map((l) => {
    if (l.group && !groups.has(l.group)) groups.set(l.group, newId('gr'));
    return { ...l, id: newId('ly'), x: +(l.x + shift).toFixed(2), y: +(l.y + shift).toFixed(2), locked: false, hidden: false, group: groups.get(l.group) || '', ...(panel ? { panel } : {}) };
  });
  commit((s) => { also?.(s); s.layers = tidyGroups([...s.layers, ...copies]); }, { rebuild: 'layers' });
  selected = copies.map((l) => l.id);
  tell();
}

export { insertCopies as insertLayers };
/** Panel donde caería ahora una capa nueva. */
export const currentPanel = () => addTarget();

// Portapapeles propio: sirve entre páginas y entre proyectos (con sus imágenes).
let clip = null;
export function copyLayers(ids) {
  const list = store.state.layers.filter((l) => ids.includes(l.id)).map((l) => ({ ...l }));
  if (!list.length) return false;
  clip = { list, times: 0, assets: Object.fromEntries(list.filter((l) => l.asset && store.assets[l.asset]).map((l) => [l.asset, originalAsset(l.asset)])),
    looks: Object.fromEntries(list.filter((l) => store.state.images.looks?.[l.asset]).map((l) => [l.asset, store.state.images.looks[l.asset]])) };
  return true;
}
export function pasteLayers() {
  if (!clip || !visiblePanels().length) return false;
  for (const [id, url] of Object.entries(clip.assets)) if (!store.assets[id]) { addAsset(id, url); if (clip.looks[id]) commit((s) => { s.images.looks = { ...s.images.looks, [id]: clip.looks[id] }; }); }
  const panel = addTarget();
  // En la misma página, un poco corridas para que se vean; en otra, en el mismo sitio.
  const same = clip.list.some((l) => l.panel === panel && layerOf(l.id));
  if (same) clip.times += 1;
  insertCopies(clip.list, { panel, shift: same ? clip.times * 4 : 0 });
  return true;
}

const panelsOf = (ids) => [...new Set(store.state.layers.filter((l) => ids.includes(l.id)).map((l) => l.panel))];
export const canGroup = (ids) => ids.length > 1 && panelsOf(ids).length === 1 && unitsOf(store.state.layers, ids).length > 1;
export const isGrouped = (ids) => store.state.layers.some((l) => l.group && ids.includes(l.id));
export function groupLayers(ids) {
  if (!canGroup(ids)) return;
  const group = newId('gr');
  commit((s) => {
    for (const l of s.layers) if (ids.includes(l.id)) l.group = group;
    // Juntas también en el orden, a la altura de la de delante.
    const mine = s.layers.filter((l) => ids.includes(l.id));
    const top = s.layers.indexOf(mine[mine.length - 1]);
    const under = s.layers.slice(0, top).filter((l) => !ids.includes(l.id));
    s.layers = tidyGroups([...under, ...mine, ...s.layers.slice(top + 1)]);
  }, { rebuild: 'layers' });
}
export function ungroupLayers(ids) {
  commit((s) => { for (const l of s.layers) if (ids.includes(l.id)) l.group = ''; tidyGroups(s.layers); }, { rebuild: 'layers' });
}

/** dir: 'up' | 'down' (un paso) | 'front' | 'back' (del todo). Acepta una o varias. */
export function reorderLayer(ids, dir) {
  commit((s) => { s.layers = reorder(s.layers, [ids].flat(), dir); }, { rebuild: 'layers' });
}

export function nudgeLayers(ids, dx, dy) {
  commit((s) => {
    for (const l of s.layers) if (ids.includes(l.id) && !l.locked) { l.x = +(l.x + dx).toFixed(2); l.y = +(l.y + dy).toFixed(2); }
  }, { key: `nudge.${ids.join()}`, rebuild: 'layers' });
}

/** Mueve lo elegido, página a página: `fn(piezas)` dice cuánto. Lo bloqueado no se toca. */
function moveUnits(fn) {
  const free = getSelectedLayers().filter((id) => !layerOf(id)?.locked);
  const heights = paintedHeights(free);
  commit((s) => {
    for (const panel of panelsOf(free)) {
      const ids = s.layers.filter((l) => l.panel === panel && free.includes(l.id)).map((l) => l.id);
      moveBy(s.layers, fn(unitsOf(s.layers, ids, heights)));
    }
  }, { rebuild: 'layers' });
}
/** Una pieza (o `toPage`) se alinea con la página; varias, entre ellas. */
const alignSelected = (how, toPage = false) => moveUnits((units) => alignUnits(units, how, toPage || units.length < 2 ? pageBox() : unionOf(units.map((u) => u.box))));
const distributeSelected = (axis) => moveUnits((units) => spreadUnits(units, axis));
const pageBox = () => { const { w, h: hh } = panelSize(layerOf(getSelectedLayer())?.panel); return { left: 0, top: 0, right: w, bottom: hh }; };
let toPage = false; // varias elegidas: alinear con la página en vez de entre ellas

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

const TYPE_ICON = { text: 'text', rect: 'square', ellipse: 'circle', line: 'line', image: 'images', qr: 'qr', shape: 'shapes', gen: 'sparkles' };

/** En qué panel se añade, si se ven dos a la vez. */
function whereRow() {
  const { state } = store;
  const seen = visiblePanels().map((p) => p.panel);
  if (seen.length < 2) return null;
  return row('Añadir en', select(addTarget(), panelOptions(state).filter((o) => seen.includes(o.value)), (v) => { target = v; }));
}

const PAGE_NAME = { list: 'la lista', cover: 'la portada', tray: 'la contraportada', cd: 'el CD' };
/** Pasar la página que se ve a piezas sueltas, o volver a la plantilla. */
export function piecesSection() {
  const { state } = store;
  const seen = visiblePanels().map((p) => p.panel).filter((p) => PAGE_NAME[p]);
  // Una foto puesta como portada o como fondo del CD no es de la plantilla.
  const photo = (p) => (p === 'cover' && state.images.cover && state.booklet.coverMode !== 'design') || (p === 'cd' && !usesDesign(state, store.assets));
  const list = seen.filter((p) => state.detached?.[p] || !photo(p));
  if (!list.length) return null;
  const out = list.map((p) => {
    const on = state.detached?.[p];
    if (!on) {
      return button(`Convertir ${PAGE_NAME[p]} en piezas`, async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          const n = await (await import('../detach.js')).detachPanel(p);
          toast(`${n} piezas. Ctrl+Z para deshacer.`, 'ok');
        } catch (err) { b.disabled = false; toast(errorText(err), 'error'); }
      }, { icon: 'shapes', class: 'wide-btn', 'data-detach': p });
    }
    return h('div', { class: 'pieces-on' },
      row(`Fondo de ${PAGE_NAME[p]}`, colorInput(on.bg, async (v) => (await import('../detach.js')).setDetachedBg(p, v))),
      p === 'list' || p === 'tray' ? on.tracks !== state.tracks.length ? h('p', { class: 'help warn', text: 'Ha cambiado el número de canciones. En una página en piezas las nuevas no se añaden solas: vuelve a la plantilla y conviértela otra vez.' }) : null : null,
      button('Volver a la plantilla', async () => { (await import('../detach.js')).attachPanel(p); toast('Se han quitado las piezas de la plantilla. Ctrl+Z para deshacer.', 'ok'); }, { icon: 'undo', class: 'wide-btn', 'data-attach': p }));
  });
  return section('Piezas de la plantilla', h('p', { class: 'help', text: 'Separa el diseño en textos, fotos y formas que puedes mover, cambiar o borrar. Los datos del disco siguen unidos a su texto. Los dibujos a toda página nacen bloqueados: se desbloquean en «Capas».' }), ...out);
}

/** Lo básico (herramienta «Elementos»); lo demás, en la biblioteca (library-panel.js). */
export function elementsSection() {
  return section('Básicos',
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
        h('span', { class: 'tp-sample', 'data-raw': '', style: { fontWeight: String(props.weight), textTransform: props.upper ? 'uppercase' : 'none', fontSize: `${Math.max(12, Math.min(22, props.size))}px` }, text: fillPlaceholders(sample, values) || tr(label) }),
        h('small', { text: label }));
      b.addEventListener('click', () => addLayer('text', props));
      return b;
    })),
    whereRow(),
    h('p', { class: 'help', text: 'Estos textos usan los datos del disco: si cambias el artista o el título, se actualizan.' }));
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
      h('span', { class: 'layer-name' }, h('b', { text: layerLabel(l), 'data-raw': '' }), h('small', { class: 'muted', text: `${LAYER_NAMES[l.type]}${booklet || l.panel !== 'list' ? ` · ${panelShort(state, l.panel)}` : ''}${l.group ? ' · en grupo' : ''}` })));
    main.addEventListener('click', (e) => {
      const add = picking || e.shiftKey || e.ctrlKey || e.metaKey;
      if (!add) showPanel(l.panel);
      selectLayer(l.id, { add });
    });
    list.appendChild(h('div', { class: `layer-row${on ? ' selected' : ''}${l.hidden ? ' is-hidden' : ''}${l.group ? ' in-group' : ''}`, role: 'listitem', 'data-id': l.id }, main,
      iconToggle(l.hidden ? 'eye-off' : 'eye', l.hidden ? 'Mostrar' : 'Ocultar', () => setProp(l.id, 'hidden', !l.hidden, { rebuild: 'layers' })),
      iconToggle(l.locked ? 'lock' : 'unlock', l.locked ? 'Desbloquear' : 'Bloquear (impide moverla y seleccionarla en el lienzo)', () => setProp(l.id, 'locked', !l.locked, { rebuild: 'layers' }), l.locked)));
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
  if (!layers.length) list.appendChild(h('p', { class: 'empty', text: 'No hay capas. Añade un texto, una forma, una imagen o un código QR: se superponen a la plantilla.' }));
  if (layers.length < 2) return list;
  const pick = h('div', { class: 'toolbar layer-pick' },
    button(picking ? 'Listo' : 'Seleccionar varias', () => { picking = !picking; tell(); }, { icon: picking ? 'check' : 'layers', class: `small${picking ? ' primary' : ''}`, 'aria-pressed': String(picking) }),
    canGroup(selected) ? button('Agrupar', () => { groupLayers(getSelectedLayers()); picking = false; tell(); }, { class: 'small' }) : null,
    canUnite(selected) ? button('Unir formas', () => { picking = false; uniteLayers(getSelectedLayers()); }, { class: 'small', title: 'Hace una sola forma con todas' }) : null);
  return h('div', { class: 'layer-box' }, pick, list);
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
      n ? h('p', { class: 'help', text: 'La primera capa de la lista queda delante: arrastra para cambiar el orden. Mantén Mayús o Ctrl para seleccionar varias.' }) : null),
    piecesSection() || '');
}

function iconToggle(name, title, fn, active = false) {
  const b = h('button', { type: 'button', class: `icon ghost layer-tg${active ? ' on' : ''}`, title, 'aria-label': title }, icon(name, { size: 17 }));
  b.addEventListener('click', fn);
  return b;
}

// ---------------------------------------------------------- propiedades

const FIELDS = [['artista', 'Artista'], ['titulo', 'Título'], ['disco', 'Disco'], ['fecha', 'Fecha'], ['año', 'Año'], ['pistas', 'Pistas'], ['total', 'Duración']];

/** El texto, con botones que meten donde está el cursor los datos del disco. */
function textField(l, onText) {
  const values = placeholderValues(store.state, currentStyle(store.state));
  const note = h('p', { class: 'help warn', hidden: true });
  const check = (text) => {
    const bad = unknownFields(text, values);
    note.hidden = !bad.length;
    note.textContent = bad.length ? `${bad.join(', ')} no es un campo del disco y se imprimirá tal como está escrito.` : '';
  };
  const area = textArea(l.text, (v) => { onText(v); check(v); }, { rows: 3, 'data-layer-text': '1' });
  check(l.text);
  const chips = FIELDS.map(([key, name]) => {
    const b = h('button', { type: 'button', class: 'small ghost field-chip', title: values[key] ? `Texto resultante: ${values[key]}` : 'El texto resultante está vacío' }, name);
    b.addEventListener('click', () => {
      area.setRangeText(`{${key}}`, area.selectionStart, area.selectionEnd, 'end');
      area.dispatchEvent(new Event('input', { bubbles: true }));
      area.focus();
    });
    return b;
  });
  return [row('Texto', area, { wide: true }), note,
    h('div', { class: 'field wide' }, h('span', { class: 'field-label', text: 'Datos del disco' }), h('div', { class: 'field-chips' }, ...chips))];
}

function seg(items) {
  return h('div', { class: 'insp-tools' }, ...items.map(([ic, title, fn]) => {
    const b = h('button', { type: 'button', class: 'icon ghost', title, 'aria-label': title }, icon(ic, { size: 18 }));
    b.addEventListener('click', fn);
    return b;
  }));
}

/** Cabecera del inspector: qué hay elegido. */
export function inspHead(ic, title, onClose) {
  const b = h('button', { type: 'button', class: 'icon ghost', title: 'Terminar la edición (Esc)', 'aria-label': 'Terminar la edición' }, icon('x', { size: 17 }));
  b.addEventListener('click', onClose);
  return h('div', { class: 'insp-head' }, h('span', { class: 'insp-ico' }, icon(ic, { size: 18 })), h('b', { text: title }), onClose ? b : null);
}

const shapeOptions = (groups) => groups.map(([g, label]) => ({ group: label, options: SHAPES.filter((x) => x.group === g).map((x) => ({ value: x.id, label: x.name })) }));
/** De qué forma se recorta una foto o un gráfico. */
function frameRows(l) {
  const now = l.mask ? l.maskId : l.clip === 'circle' ? 'ellipse' : '';
  const known = ['', 'ellipse'].includes(now) || SHAPES.some((x) => x.id === now && x.group !== 'icon');
  const options = [...(known ? [] : [{ value: now, label: 'A medida' }]), { value: '', label: 'Rectángulo' }, { value: 'ellipse', label: 'Círculo' }, ...shapeOptions(SHAPE_GROUPS.filter(([g]) => g !== 'icon'))];
  return [row('Forma del marco', select(now, options, (v) => { if (v !== 'custom') setFrame(l.id, v); }), { wide: true }),
    h('div', { class: 'field wide' }, button('Importar una forma…', () => importFrame(l.id), { icon: 'plus', class: 'wide-btn', title: 'Un PNG con fondo transparente o un SVG' }))];
}

/** Propiedades de las capas elegidas, o null si no hay ninguna. */
export function layerInspector() {
  pruneSelection();
  const ids = getSelectedLayers();
  if (!ids.length) return null;
  const alignTools = seg([
    ['al-left', 'Alinear a la izquierda', 'left'], ['al-center', 'Centrar en horizontal', 'center'], ['al-right', 'Alinear a la derecha', 'right'],
    ['al-top', 'Alinear arriba', 'top'], ['al-middle', 'Centrar en vertical', 'middle'], ['al-bottom', 'Alinear abajo', 'bottom'],
  ].map(([ic, title, how]) => [ic, title, () => alignSelected(how, toPage)]));

  if (ids.length > 1) {
    const all = store.state.layers.filter((l) => ids.includes(l.id));
    const units = unitsOf(store.state.layers, ids);
    const one = units.length === 1; // un grupo entero
    const locked = all.every((l) => l.locked);
    const setAll = (key, value, opts = {}) => commit((s) => { for (const l of s.layers) if (ids.includes(l.id) && key in l) l[key] = value; }, { key: `ly.${ids.join()}.${key}`, ...opts });
    const texts = all.filter((l) => l.type === 'text');
    return h('div', { class: 'inspector-body' },
      inspHead('layers', one ? `Grupo de ${ids.length} capas` : `${ids.length} capas seleccionadas`, () => selectLayer(null)),
      canUnite(ids) ? h('div', { class: 'insp-main' }, button('Unir formas', () => uniteLayers(ids), { icon: 'shapes', class: 'wide-btn', title: 'Hace una sola forma con todas' })) : null,
      propSection('Alineación', [
        one ? null : h('div', { class: 'field wide' }, toggle(toPage, (v) => { toPage = v; }, 'Alinear respecto a la página')),
        alignTools,
        units.length > 2 ? seg([['dist-h', 'Distribuir en horizontal', () => distributeSelected('x')], ['dist-v', 'Distribuir en vertical', () => distributeSelected('y')]]) : null,
        h('p', { class: 'help desk-only', text: 'En el lienzo, la esquina cambia el tamaño del conjunto y el control circular lo gira. Un doble clic en un grupo selecciona una sola capa.' }),
      ], { icon: 'al-center', open: true }),
      propSection('Aspecto', [
        texts.length ? row(texts.length === ids.length ? 'Color' : 'Color del texto', colorInput(texts[0].color, (v) => commit((s) => { for (const l of s.layers) if (l.type === 'text' && ids.includes(l.id)) l.color = v; }, { key: `ly.${ids.join()}.color` })), { wide: true }) : null,
        row('Opacidad', opacityInput(all[0].opacity, (v) => setAll('opacity', v)), { wide: true }),
      ], { icon: 'palette', open: true }),
      propSection('Orden', [seg([
        ['front', 'Traer al frente', () => reorderLayer(ids, 'front')], ['up', 'Subir un nivel', () => reorderLayer(ids, 'up')],
        ['down', 'Bajar un nivel', () => reorderLayer(ids, 'down')], ['back', 'Enviar al fondo', () => reorderLayer(ids, 'back')]])], { icon: 'layers' }),
      h('div', { class: 'insp-actions' },
        canGroup(ids) ? button('Agrupar', () => groupLayers(ids), { icon: 'layers', class: 'small', title: 'Agrupar (Ctrl+G)' }) : null,
        isGrouped(ids) ? button('Desagrupar', () => ungroupLayers(ids), { icon: 'layers', class: 'small', title: 'Desagrupar (Ctrl+Mayús+G)' }) : null,
        button(locked ? 'Desbloquear' : 'Bloquear', () => setAll('locked', !locked, { rebuild: 'layers' }), { icon: locked ? 'unlock' : 'lock', class: 'small' }),
        button('Duplicar', () => duplicateLayers(ids), { icon: 'copy', class: 'small' }),
        button('Guardar en la biblioteca', () => saveResource(ids), { icon: 'heart', class: 'small' }),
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
  const patch = (props) => commit((s) => { const x = s.layers.find((y) => y.id === id); if (x) Object.assign(x, props); }, re);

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
      ...textField(l, set('text')),
    ], { icon: 'text', open: true }));
    sections.push(propSection('Tipografía', [
      row('Tipografía', fontButton(l.font, (f) => commit((s) => {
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
      slider('Interlineado', 'lineHeight', { min: 0.7, max: 2.5, step: 0.05 }),
      slider('Relleno', 'pad', { min: 0, max: 10, step: 0.2, unit: 'mm' }),
    ], { icon: 'fonts' }));
  } else if (l.type === 'gen') {
    sections.push(...generatorSections(l, { set: patch, setParam: (key, v, { redraw = false, font = '' } = {}) => commit((s) => {
      const x = s.layers.find((y) => y.id === id);
      if (x) x.params = { ...x.params, [key]: v };
      if (font) s.customFonts = withCustomFont(s.customFonts, font);
    }, { key: `ly.${id}.p.${key}`, ...(redraw ? re : {}) }) }));
    sections.push(propSection('Opacidad y recorte', [
      row('Opacidad', opacityInput(l.opacity, set('opacity')), { wide: true }),
      ...frameRows(l),
      l.clip === 'rect' && !l.mask ? slider('Esquinas', 'radius', { min: 0, max: 60, step: 0.5, unit: 'mm' }) : null,
    ], { icon: 'palette' }));
  } else {
    const look = [];
    if (l.type === 'shape') look.push(row('Forma', select(l.shape, [...(l.shape === 'custom' ? [{ value: 'custom', label: 'A medida' }] : []), ...shapeOptions(SHAPE_GROUPS)], (v) => patch({ shape: v, ...(v === 'custom' ? {} : { d: '' }) })), { wide: true }), row('Relleno', colorOrNone(l.fill, set('fill')), { wide: true }));
    if (l.type === 'rect' || l.type === 'ellipse') look.push(row('Relleno', colorOrNone(l.fill, set('fill')), { wide: true }));
    if (l.type === 'line') look.push(row('Color', colorInput(l.fill, set('fill')), { wide: true }), slider('Grosor', 'h', { min: 0.1, max: 5, step: 0.1, unit: 'mm' }));
    if (l.type === 'image') {
      look.push(h('div', { class: 'field wide' }, button(l.asset ? 'Cambiar imagen…' : 'Elegir imagen…', async () => {
        const files = await pickImages({ multiple: false });
        if (!files.length) return;
        const aid = newId('img');
        addAsset(aid, files[0].url);
        commit((s) => { const x = s.layers.find((y) => y.id === id); if (x) { x.asset = aid; x.view = null; x.name = x.name || files[0].name; } }, re);
      }, { icon: 'images' })), row('Ajuste', select(l.fit, [{ value: 'cover', label: 'Rellenar (recorta la imagen)' }, { value: 'contain', label: 'Mostrar completa' }], set('fit', re)), { wide: true }));
      const crop = l.asset && l.fit === 'cover' ? cropper(l.asset, { layer: id }) : null;
      if (crop || l.asset) look.push(h('div', { class: 'field wide' }, crop || lookButton(l.asset, { class: '' })));
    }
    if (l.type === 'qr') {
      look.push(row('Enlace o texto', textInput(l.content, set('content'), { placeholder: 'https://…' }), { wide: true, help: 'Comprueba el código con el móvil antes de imprimir. Por debajo de 15 mm puede no leerse.' }),
        row('Color', colorInput(l.color, set('color')), { wide: true }), row('Fondo', colorOrNone(l.bg, set('bg')), { wide: true }));
    }
    look.push(row('Opacidad', opacityInput(l.opacity, set('opacity')), { wide: true }));
    if (['shape', 'rect', 'ellipse'].includes(l.type)) look.push(h('div', { class: 'field wide' }, button('Poner una foto dentro…', () => photoInside(id), { icon: 'images', class: 'wide-btn', title: 'Convierte la forma en el marco de una foto' })));
    sections.push(propSection(l.type === 'image' || l.type === 'qr' ? 'Contenido' : 'Color', look, { icon: TYPE_ICON[l.type], open: true }));
  }

  if (l.type === 'image') {
    sections.push(propSection('Marco', [...frameRows(l),
      l.asset ? h('div', { class: 'field wide' }, button('Usar la silueta de esta imagen…', () => photoInside(id), { icon: 'shapes', class: 'wide-btn', title: 'Convierte la imagen en un marco con su forma y pone dentro la foto que elijas' })) : null], { icon: 'shapes', open: true }));
  }

  const panelSel = panelOptions(store.state).length > 1
    ? row('Página', select(l.panel, panelOptions(store.state), (v) => { commit((s) => { const x = s.layers.find((y) => y.id === id); if (x) { x.panel = v; x.group = ''; tidyGroups(s.layers); } }, re); showPanel(v); selectLayer(id); }), { wide: true })
    : null;
  const geo = [
    alignTools,
    num('X (centro)', 'x', { min: -20, max: 140, step: 0.5, unit: 'mm' }),
    num('Y (centro)', 'y', { min: -20, max: 140, step: 0.5, unit: 'mm' }),
    num('Ancho', 'w', { min: 1, max: 240, step: 0.5, unit: 'mm' }),
  ];
  if (l.type !== 'text' && l.type !== 'line') geo.push(num('Alto', 'h', { min: 0.5, max: 240, step: 0.5, unit: 'mm' }));
  if (['image', 'gen', 'rect', 'shape', 'ellipse'].includes(l.type)) geo.push(h('div', { class: 'field wide' }, button('Ocupar toda la página', () => { const page = panelSize(l.panel); patch({ x: page.w / 2, y: page.h / 2, w: page.w, h: page.h, rot: 0 }); }, { icon: 'fit' })));
  geo.push(num('Giro', 'rot', { min: -180, max: 180, step: 1, unit: '°' }), panelSel);
  sections.push(propSection('Posición y tamaño', geo, { icon: 'fit' }));

  if (['rect', 'ellipse', 'image', 'text', 'shape'].includes(l.type)) {
    const border = l.type === 'text'
      ? [row('Contorno', colorOrNone(l.outline, set('outline', re)), { wide: true }), l.outline ? slider('Grosor', 'outlineW', { min: 0.05, max: 2, step: 0.05, unit: 'mm' }) : null]
      : [
        row('Borde', colorOrNone(l.stroke, set('stroke', re)), { wide: true }),
        l.stroke ? slider('Grosor', 'strokeW', { min: 0.1, max: 5, step: 0.1, unit: 'mm' }) : null,
        !['ellipse', 'shape'].includes(l.type) && !l.mask ? slider('Esquinas', 'radius', { min: 0, max: 60, step: 0.5, unit: 'mm' }) : null];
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
      ['up', 'Subir un nivel', () => reorderLayer(id, 'up')],
      ['down', 'Bajar un nivel', () => reorderLayer(id, 'down')],
      ['back', 'Enviar al fondo', () => reorderLayer(id, 'back')],
    ])),
    h('p', { class: 'help desk-only', text: 'Teclado: flechas para mover, Supr para borrar, Ctrl+C, X y V para copiar, cortar y pegar, Ctrl+D para duplicar, Ctrl+] y Ctrl+[ para subir o bajar un nivel, Mayús+clic (o un recuadro) para seleccionar varias y Ctrl+G para agrupar.' }),
  ], { icon: 'sliders' }));

  return h('div', { class: 'inspector-body' },
    inspHead(TYPE_ICON[l.type], layerLabel(l), () => selectLayer(null)),
    l.locked ? h('p', { class: 'help insp-note', text: 'Capa bloqueada: no se puede mover en el lienzo.' }) : null,
    ...sections,
    h('div', { class: 'insp-actions' },
      button(l.locked ? 'Desbloquear' : 'Bloquear', () => setProp(id, 'locked', !l.locked, re), { icon: l.locked ? 'unlock' : 'lock', class: 'small' }),
      button('Duplicar', () => duplicateLayers([id]), { icon: 'copy', class: 'small' }),
      button('Guardar en la biblioteca', () => saveResource([id]), { icon: 'heart', class: 'small' }),
      button('Borrar', () => removeLayers([id]), { icon: 'x', class: 'small danger' })));
}
