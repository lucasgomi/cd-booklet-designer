// Lo que es del equipo y no del proyecto: la hoja de pegatinas que tienes en
// casa (formato, huecos gastados) y tus impresoras (por dónde se meten las
// hojas, qué cara imprimen y su ajuste fino). Aquí están los datos y lo que se
// manda a imprimir; la pantalla es spaces/print.js.
//
// Las combinaciones reales están explicadas en docs/rediseno/orientacion-papel.md.
import { looksReady } from './photo-looks.js';
import { getPref } from './prefs.js';
import { store, usedAssets } from './store.js';
import { toast, hideToast } from './ui.js';
import { LABEL_SHEETS, defaultSheetConfig, normalizeSheetConfig } from '../shared/disc-label.js';
import { normalizePrinter, normalizePrinters, effectiveSheet, UNCALIBRATED } from '../shared/printers.js';
import { blocking, checkSheet } from '../shared/preflight.js';
import { encodeSheet, decodeSheet, newSheetId } from '../shared/sheet-code.js';
import { wayResult } from '../shared/print-trial.js';
import { errorText } from '../shared/error-text.js';

const SHEET_KEY = 'cdb.labelSheet';
const SHEETS_KEY = 'cdb-sheets';
const FORMATS_KEY = 'cdb-sheet-formats';
const PRINTERS_KEY = 'cdb-printers';
const OLD_FACE_KEY = 'cdb-printer-face';

const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

let sheet = (() => { try { return normalizeSheetConfig(read(SHEET_KEY)); } catch { return defaultSheetConfig(); } })();
let printers = (() => {
  const saved = read(PRINTERS_KEY);
  if (saved) return normalizePrinters(saved);
  // Primera vez con perfiles: se conserva lo que ya estaba calibrado.
  let face = '';
  try { face = localStorage.getItem(OLD_FACE_KEY) || ''; } catch { /* sin almacenamiento */ }
  return normalizePrinters({ list: [{ name: 'Mi impresora', face, offsetX: sheet.offsetX, offsetY: sheet.offsetY }] });
})();

const listeners = new Set();
/** Avisa cuando cambia la hoja o la impresora. */
export function onPrintingChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = () => { for (const fn of listeners) fn(); };

export const sheetConfig = () => sheet;
/** Hojas empezadas que conoce este equipo, por su identificador (los dos primeros caracteres del código). */
let sheets = (() => { const s = read(SHEETS_KEY); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; })();
const MAX_SHEETS = 40;
function saveSheet() {
  write(SHEET_KEY, sheet);
  if (!sheet.used.length && !sheets[sheet.id]) return; // sin estrenar: aún no hay nada que recordar
  delete sheets[sheet.id];
  sheets[sheet.id] = { ...sheet };
  sheets = Object.fromEntries(Object.entries(sheets).slice(-MAX_SHEETS));
  write(SHEETS_KEY, sheets);
}
const freshId = () => newSheetId([...Object.keys(sheets), sheet?.id]);
// Las hojas de versiones anteriores no llevaban identificador.
if (!sheet.id) sheet = { ...sheet, id: freshId() };
saveSheet();

// Otros discos de la colección en la misma hoja: hueco → { id, set, name, state, assets }. Sin apuntar, el abierto.
let designs = {};
export function setDesign(slot, design) { designs = { ...designs, [slot]: design || undefined }; emit(); }
/** El disco que va en un hueco, si no es el abierto. */
export function designAt(slot) {
  const d = designs[slot];
  return d && d.set === store.state.collection?.id && d.id !== store.projectId ? d : null;
}
export const otherDesigns = () => [...new Set(sheet.selected.map(designAt).filter(Boolean))];

export function setSheet(patch) { sheet = { ...sheet, ...patch }; saveSheet(); emit(); }
// Formatos propios: medidas de una marca que no viene en la app, con su nombre.
let formats = (() => { const l = read(FORMATS_KEY); return (Array.isArray(l) ? l : []).filter((f) => f?.id && f.name && Array.isArray(f.slots) && f.slots.length); })();
const formatConfig = (id) => {
  const own = formats.find((f) => f.id === id);
  return own ? normalizeSheetConfig({ ...own, sheetId: id, name: undefined, id: undefined, used: [], selected: [0] }) : defaultSheetConfig(id);
};
/** Formatos entre los que se puede elegir: { id, name, own }. */
export const sheetFormats = () => [...LABEL_SHEETS.map(({ id, name }) => ({ id, name })), ...formats.map(({ id, name }) => ({ id, name, own: true }))];
/** Guarda las medidas de la hoja de ahora como formato propio. */
export function saveFormat(name) {
  const id = `own-${Date.now().toString(36)}`;
  const { page, diameter, hole, slots, bleed } = sheet;
  formats = [...formats, { id, name: String(name).trim().slice(0, 60), page, diameter, hole, slots, bleed }];
  write(FORMATS_KEY, formats);
  setSheet({ sheetId: id });
}
export function removeFormat(id) {
  formats = formats.filter((f) => f.id !== id);
  write(FORMATS_KEY, formats);
  if (sheet.sheetId === id) chooseSheet(LABEL_SHEETS[0].id);
}
/** Cuántas pegatinas tiene la hoja: las nuevas salen en el centro, para colocarlas. */
export function setSlotCount(n) {
  const slots = Array.from({ length: Math.max(1, Math.min(8, Math.round(n) || 1)) }, (_, i) => sheet.slots[i] || { x: sheet.page.w / 2, y: sheet.page.h / 2 });
  const ok = (i) => i < slots.length;
  setSheet({ slots, used: sheet.used.filter(ok), selected: sheet.selected.filter(ok) });
}

/** Hoja sin estrenar de otro formato. Se sigue metiendo igual en la impresora. */
export function chooseSheet(id) { sheet = { ...formatConfig(id), id: freshId(), rotated: sheet.rotated, marks: sheet.marks }; saveSheet(); emit(); }
/** Otra hoja del mismo formato, sin estrenar. */
export function newSheet() { sheet = { ...sheet, id: freshId(), used: [], selected: [0] }; saveSheet(); emit(); }

const firstFree = (s) => s.slots.map((_, i) => i).filter((i) => !s.used.includes(i)).slice(0, 1);
/**
 * Coge una hoja empezada por su código. Si este equipo ya la conocía, valen
 * también las pegatinas que tuviera apuntadas (por si se escribe un código
 * viejo) y sus medidas. Devuelve la hoja, o null si el código no es bueno.
 */
export function openSheetCode(text) {
  const c = decodeSheet(text);
  if (!c) return null;
  const known = sheets[c.id]?.sheetId === c.sheetId ? normalizeSheetConfig(sheets[c.id]) : null;
  const next = known || { ...defaultSheetConfig(c.sheetId), rotated: sheet.rotated, marks: sheet.marks };
  next.used = [...new Set([...next.used, ...c.used])].sort((a, b) => a - b);
  sheet = { ...next, id: c.id, selected: firstFree(next) };
  saveSheet();
  emit();
  return sheet;
}
/** Hojas empezadas a las que les quedan pegatinas, la última primero (sin la de ahora). */
export const startedSheets = () => Object.values(sheets).filter((s) => s.id !== sheet.id && s.used?.length && s.used.length < s.slots?.length).reverse()
  .map((s) => ({ id: s.id, code: encodeSheet(s), left: s.slots.length - s.used.length, total: s.slots.length }));
/** Sigue con una hoja que este equipo ya conoce (las de formato propio no tienen código). */
export function openStarted(id) {
  if (!sheets[id]) return;
  const next = normalizeSheetConfig(sheets[id]);
  sheet = { ...next, id, selected: firstFree(next) };
  saveSheet();
  emit();
}
/** Olvida una hoja empezada (se ha tirado o perdido). */
export function forgetSheet(id) { delete sheets[id]; write(SHEETS_KEY, sheets); emit(); }
/** Código de la hoja como está o, con `after`, como quedará tras imprimir lo elegido. */
export const sheetCode = (after = false) => encodeSheet({ ...sheet, used: after ? [...new Set([...sheet.used, ...sheet.selected])] : sheet.used });

export const printerList = () => printers.list;
export const printer = () => printers.list.find((p) => p.id === printers.current) || printers.list[0];
function savePrinters() { write(PRINTERS_KEY, printers); emit(); }
export function setPrinter(patch) {
  const id = printer().id;
  printers.list = printers.list.map((p) => (p.id === id ? normalizePrinter({ ...p, ...patch }) : p));
  savePrinters();
}
/** Guarda lo que ha dicho la prueba de las X: así se mete la hoja en esta impresora. */
export function saveTrial(way) {
  const res = wayResult(way);
  setPrinter({ ...res.printer, checked: true });
  setSheet({ rotated: res.rotated });
}
/** Vuelve a no saber nada de esta impresora, para repetirlo todo. */
export function resetPrinter() { setPrinter(UNCALIBRATED); setSheet({ rotated: false }); }
/** Corrección de escala que va con cada trabajo. */
export const printScale = () => { const p = printer(); return { x: p.scaleX, y: p.scaleY }; };
export function usePrinter(id) { printers.current = id; savePrinters(); }
export function addPrinter(name) {
  const p = normalizePrinter({ name });
  printers.list.push(p);
  printers.current = p.id;
  savePrinters();
}
export function removePrinter(id) {
  if (printers.list.length < 2) return;
  printers.list = printers.list.filter((p) => p.id !== id);
  if (printers.current === id) printers.current = printers.list[0].id;
  savePrinters();
}

/** Huecos libres de la hoja y cómo queda después de imprimir. */
export const freeSlots = () => sheet.slots.map((_, i) => i).filter((i) => !(sheet.used || []).includes(i));
export function markPrinted() {
  const used = [...new Set([...(sheet.used || []), ...sheet.selected])].sort((a, b) => a - b);
  setSheet({ used, selected: sheet.slots.map((_, i) => i).filter((i) => !used.includes(i)).slice(0, 1) });
}

export function labelPayload(extra = {}) {
  const d = store.state.disc;
  const name = [d.artist, d.title].filter(Boolean).join(' - ') || 'disco';
  const others = sheet.selected.map((slot) => ({ slot, d: designAt(slot) })).filter((x) => x.d).map(({ slot, d }) => ({ slot, state: d.state, assets: d.assets }));
  return { state: store.state, assets: usedAssets(), others, suggestedName: name, sheet: { ...effectiveSheet(sheet, printer()), code: sheetCode(true) }, scale: printScale(), ...extra };
}

const PDF_TIP = 'PDF guardado. Imprímelo al 100 % (tamaño real), sin «ajustar a la página».';
/** Consejo tras imprimir desde la web: desde el menú del iPhone, en PDF, directo (Safari) o con el diálogo del navegador. */
export const webPrintHint = (res) => (res?.shared ? 'Comprueba que se ha impreso a tamaño real, sin ajustar al papel.'
  : res?.pdf ? 'PDF listo. Imprímelo al 100 %.'
  : res?.direct ? 'En el diálogo de impresión, selecciona el mismo tamaño de papel que en la vista previa.'
  : 'En el diálogo de impresión, elige tu impresora o «Guardar como PDF», escala del 100 % (tamaño real) y sin márgenes.');

/**
 * Pegatinas en PDF, la hoja de prueba (`test`) o la X número `trial` de la
 * prueba. `asPdf`: en Safari del Mac, guardar el PDF en vez de imprimir. Con `open`, en el escritorio se abre el PDF para imprimirlo ya.
 * Devuelve el resultado o null.
 */
export async function exportLabelsPdf(test = false, { trial = null, open = false, asPdf = false } = {}) {
  await looksReady();
  const isTrial = trial !== null;
  const stop = !test && !isTrial && blocking(checkSheet(sheet));
  if (stop) { toast(stop.text, 'warn', 6000); return null; }
  toast(test || isTrial ? 'Generando la hoja de prueba…' : 'Generando el PDF de pegatinas…', 'info', 20000);
  try {
    const res = await window.api.exportLabels(labelPayload(), { test, trial, asPdf });
    if (!res) { toast('Exportación cancelada.'); return null; }
    // En el asistente los consejos ya están en los pasos.
    if (open) { if (res.path) toast('PDF abierto. Imprímelo desde el visor.', 'ok', 4000); else hideToast(); }
    else toast(res.path ? PDF_TIP : webPrintHint(res), 'ok', 10000);
    if (res.path && !(await window.api.smokeDir())) { if (open) window.api.openPath(res.path); else window.api.showInFolder(res.path); }
    return res;
  } catch (err) {
    toast(`No se ha podido exportar. ${errorText(err)}`, 'bad', 8000);
    return null;
  }
}

export async function exportLabelPng() {
  await looksReady();
  const dpi = getPref('dpi');
  toast(`Generando PNG a ${dpi} ppp…`, 'info', 20000);
  try {
    const res = await window.api.exportLabelPng({ ...labelPayload(), dpi });
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(`PNG guardado (${res.width} × ${res.height} px, ${dpi} ppp).`, 'ok', 6000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se ha podido exportar el PNG. ${errorText(err)}`, 'bad', 8000);
    return null;
  }
}
