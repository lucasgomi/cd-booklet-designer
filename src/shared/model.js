// Modelo del proyecto. El estado es JSON puro (sin imágenes): las imágenes
// viven en `assets` (id -> data URL) para que el historial de deshacer y
// las copias sean ligeras.
import { normalizeCollection } from './collection.js';
import { normalizeViews } from './photo-view.js';
import { normalizeLooks } from './photo-look.js';
import { ALL_TEMPLATES, FEATURED, getTemplate } from './templates/index.js';
import { newId } from './tracklist.js';
import { totalSeconds, formatTotal } from './time.js';

import { defaultLabel, normalizeLabel, autoLabelTexts } from './label-model.js';
import { normalizeDetached, normalizeLayers } from './layers.js';
import { isMultipage } from './pages.js';

export { defaultLabel, normalizeLabel };

export const FILE_FORMAT = 'cdbook';
export const FILE_VERSION = 1;

export const PANEL_MM = 120;

export const GROUP_PALETTE = [
  '#2A4E8F', '#E2766B', '#3E8E6A', '#B4572E', '#7A4DA8', '#C79A1E', '#2B8C9E', '#B23A6B',
];

/**
 * Reglas con las que se pinta un proyecto. 1: las de antes de la 4.1. 2: la contraportada
 * se compone a su medida (138 × 118 mm) y los títulos de canción largos ocupan dos líneas.
 * Un proyecto guardado sin este dato se queda en la 1: un disco ya hecho no cambia.
 */
export const LAYOUT = 2;

export function defaultState() {
  const tpl = getTemplate(FEATURED[0]);
  return {
    disc: {
      artist: '',
      title: '',
      discNumber: '',
      date: '',
      show: { artist: true, title: true, discNumber: true, date: false },
      totalFormat: 'h-min',
    },
    tracks: [],
    groups: {},               // nombre -> color
    colorByGroup: false,
    layout: LAYOUT,
    templateId: tpl.id,
    styles: { [tpl.id]: { ...tpl.defaults } }, // ajustes por plantilla
    images: {
      background: null,       // id de asset
      cover: null,
      stickers: [],           // { id, asset, x, y, w, rot, shadow, flip }
      photos: [],             // ids de asset: fotos de los collages
      looks: {},              // retoque de cada foto, por id de asset (photo-look.js)
      views: {},              // encuadre de cada foto, por id de asset (photo-view.js)
    },
    // coverMode: auto | design | image. coverDesign: '' (la de la plantilla) o
    // un diseño de covers.js; 'legacy', la portada de los proyectos antiguos.
    // pages: 0 (portada + lista en una hoja) o 4/8/12/16 páginas (pages.js); listPage: página de la lista.
    booklet: { enabled: false, coverSide: 'right', coverMode: 'auto', coverDesign: '', pages: 0, listPage: 2, pageColor: '#ffffff' },
    // Caja: 'jewel' (normal, con trasera y lomos), 'slim' (fina) o 'none' (sólo el disco).
    box: 'jewel',
    // Colección de varios discos: null o { id, name, discs } (collection.js).
    collection: null,
    // Trasera de caja normal: vacío = lo que diga la plantilla.
    tray: { spineText: '', spineBg: '', spineInk: '', spineFont: '', spineSize: 7 },
    // Guías del editor por cara (mm): { cover: { x: [..], y: [..] } }. No se imprimen.
    guides: {},
    label: defaultLabel(),    // pegatina del disco
    detached: {},             // páginas de la plantilla convertidas en piezas sueltas (layers.js)
    layers: [],               // editor libre: textos, formas, imágenes y QR (layers.js)
    autoFit: true,          // reducir la letra de la lista si no cabe
    autoGrow: true,         // agrandarla si hay pocas canciones
    customFonts: [],          // familias de Google Fonts cargadas en línea
    userFonts: [],            // tipografías subidas: { family, weight, style, format, asset, file }
  };
}

/** Rellena con valores por defecto lo que falte (proyectos antiguos). */
export function normalizeState(state) {
  const base = defaultState();
  const s = { ...base, ...state };
  s.disc = { ...base.disc, ...state.disc, show: { ...base.disc.show, ...(state.disc?.show || {}) } };
  s.images = { ...base.images, ...state.images };
  s.images.views = normalizeViews(s.images.views);
  s.images.looks = normalizeLooks(s.images.looks);
  s.booklet = { ...base.booklet, ...state.booklet };
  if (state.booklet?.enabled && state.booklet.coverDesign === undefined) s.booklet.coverDesign = 'legacy';
  // Los proyectos de antes de «autoGrow» se quedan con la letra que tenían.
  if (state.autoGrow === undefined && state.tracks?.length) s.autoGrow = false;
  s.layout = Number(state.layout) >= 2 ? LAYOUT : 1;
  s.collection = normalizeCollection(state.collection);
  s.tray = { ...base.tray, ...state.tray };
  s.guides = state.guides && typeof state.guides === 'object' ? state.guides : {};
  s.label = normalizeLabel(state.label);
  s.layers = normalizeLayers(state.layers);
  s.detached = normalizeDetached(state.detached);
  s.userFonts = Array.isArray(state.userFonts) ? state.userFonts.filter((f) => f && f.family && f.asset) : [];
  s.styles = { ...(state.styles || {}) };
  if (!getTemplate(s.templateId)) s.templateId = base.templateId;
  for (const tpl of ALL_TEMPLATES) {
    if (s.styles[tpl.id]) s.styles[tpl.id] = { ...tpl.defaults, ...s.styles[tpl.id] };
  }
  if (!s.styles[s.templateId]) s.styles[s.templateId] = { ...getTemplate(s.templateId).defaults };
  s.tracks = (s.tracks || []).map((t) => ({ id: t.id || newId('t'), title: '', shortTitle: '', duration: null, group: '', ...t }));
  return s;
}

export function currentStyle(state) {
  const tpl = getTemplate(state.templateId);
  return { ...tpl.defaults, ...(state.styles[state.templateId] || {}) };
}

/** Cambia de plantilla. El diseño nuevo se pinta con las reglas de ahora, aunque el proyecto sea antiguo. */
export function setTemplate(s, id) {
  if (s.templateId !== id) { s.layout = LAYOUT; autoLabelTexts(s.label); }
  // Otra plantilla: fuera las piezas de la anterior. Lo que se haya añadido se queda.
  if (s.templateId !== id && Object.keys(s.detached || {}).length) { s.layers = s.layers.filter((l) => !l.tpl); s.detached = {}; }
  if (s.booklet.coverDesign === 'legacy' && s.templateId !== id) s.booklet.coverDesign = '';
  s.templateId = id;
}

/** Valores para los placeholders {artista}, {titulo}... respetando los interruptores. */
export function placeholderValues(state, style = {}) {
  const d = state.disc;
  const total = totalSeconds(state.tracks);
  return {
    artista: d.show.artist ? d.artist : '',
    titulo: d.show.title ? d.title : '',
    disco: d.show.discNumber ? d.discNumber : '',
    discos: state.collection ? String(state.collection.discs) : '',
    coleccion: state.collection?.name || '',
    fecha: d.show.date ? d.date : '',
    año: d.show.date ? /(?:19|20)\d\d/.exec(d.date || '')?.[0] || '' : '',
    pistas: String(state.tracks.length),
    una: state.layout >= 2 && state.tracks.length === 1, // «1 tema», no «1 temas»
    // Sin duraciones no se imprime «0 min». Las plantillas publicadas antes siguen igual.
    total: total || !state.templateId?.endsWith('-2') ? formatTotal(total, style.totalFormat || d.totalFormat) : '',
  };
}

export function groupColor(state, group, i = 0) {
  return state.groups[group] || GROUP_PALETTE[i % GROUP_PALETTE.length];
}

/** Asegura que cada grupo usado tenga color. Devuelve true si cambió algo. */
export function syncGroups(state) {
  let changed = false;
  const used = [...new Set(state.tracks.map((t) => t.group.trim()).filter(Boolean))];
  used.forEach((g) => {
    if (!state.groups[g]) {
      const taken = new Set(Object.values(state.groups));
      state.groups[g] = GROUP_PALETTE.find((c) => !taken.has(c)) || GROUP_PALETTE[Object.keys(state.groups).length % GROUP_PALETTE.length];
      changed = true;
    }
  });
  return changed;
}

/** Ancho total de la hoja en mm. `face`: una sola cara del librito de una hoja. */
export function sheetWidth(state, spread = null, face = null) {
  if (isMultipage(state)) return (spread?.length || 1) * PANEL_MM;
  return state.booklet.enabled && !face ? PANEL_MM * 2 : PANEL_MM;
}
