// Preferencias de este equipo (no van en el proyecto): resolución de
// exportación, calidad del JPEG y animaciones. localStorage «cdb-prefs».
const KEY = 'cdb-prefs';
export const DPI_OPTIONS = [150, 300, 600];
const DEFAULTS = { dpi: 300, jpgQuality: 92, reduceMotion: false, beta: false, print: { paper: 'a4', copies: 1, marks: true, bleed: 3 } };

let prefs = load();
const listeners = new Set();

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}

export const getPref = (k) => prefs[k];

export function setPref(k, v) {
  prefs = { ...prefs, [k]: v };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ }
  applyPrefs();
  for (const fn of listeners) fn(k, v);
}

export function onPrefChange(fn) { listeners.add(fn); }

export function applyPrefs() {
  document.documentElement.classList.toggle('reduce-motion', !!prefs.reduceMotion);
}
