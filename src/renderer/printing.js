// Lo que es del equipo y no del proyecto: la hoja de pegatinas que tienes en
// casa (formato, huecos gastados) y tus impresoras (por dónde se meten las
// hojas, qué cara imprimen y su ajuste fino). Aquí están los datos y lo que se
// manda a imprimir; la pantalla es spaces/print.js.
//
// Las combinaciones reales están explicadas en docs/rediseno/orientacion-papel.md.
import { getPref } from './prefs.js';
import { store, usedAssets } from './store.js';
import { toast } from './ui.js';
import { defaultSheetConfig, normalizeSheetConfig } from '../shared/disc-label.js';
import { normalizePrinter, normalizePrinters, effectiveSheet } from '../shared/printers.js';

const SHEET_KEY = 'cdb.labelSheet';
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
export function setSheet(patch) { sheet = { ...sheet, ...patch }; write(SHEET_KEY, sheet); emit(); }
export function chooseSheet(id) { sheet = defaultSheetConfig(id); write(SHEET_KEY, sheet); emit(); }

export const printerList = () => printers.list;
export const printer = () => printers.list.find((p) => p.id === printers.current) || printers.list[0];
function savePrinters() { write(PRINTERS_KEY, printers); emit(); }
export function setPrinter(patch) {
  const id = printer().id;
  printers.list = printers.list.map((p) => (p.id === id ? normalizePrinter({ ...p, ...patch }) : p));
  savePrinters();
}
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
  return { state: store.state, assets: usedAssets(), suggestedName: name, sheet: effectiveSheet(sheet, printer()), ...extra };
}

const PDF_TIP = 'PDF guardado. Imprime al 100 % / tamaño real, sin «ajustar a la página».';
const WEB_TIP = 'En el diálogo de imprimir elige «Guardar como PDF» (o tu impresora), escala 100 % / tamaño real y sin márgenes.';

/** Pegatinas (o la hoja de prueba) en PDF. Devuelve el resultado o null. */
export async function exportLabelsPdf(test = false) {
  if (!test && !sheet.selected.length) { toast('Elige al menos una pegatina de la hoja.', 'warn'); return null; }
  toast(test ? 'Generando hoja de prueba…' : 'Generando PDF de pegatinas…', 'info', 20000);
  try {
    const res = await window.api.exportLabels(labelPayload(), { test });
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(res.path ? PDF_TIP : WEB_TIP, 'ok', 10000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se pudo exportar: ${err.message}`, 'bad', 8000);
    return null;
  }
}

export async function exportLabelPng() {
  const dpi = getPref('dpi');
  toast(`Generando PNG a ${dpi} ppp…`, 'info', 20000);
  try {
    const res = await window.api.exportLabelPng({ ...labelPayload(), dpi });
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(`PNG guardado (${res.width} × ${res.height} px, ${dpi} ppp).`, 'ok', 6000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se pudo exportar el PNG: ${err.message}`, 'bad', 8000);
    return null;
  }
}
