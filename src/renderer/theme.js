// Tema claro u oscuro. Por defecto sigue al sistema; si se cambia a mano,
// se recuerda en este equipo (localStorage «cdb-theme»).
import { icon } from './icons.js';
import { t, onLangChange } from './i18n.js';

const KEY = 'cdb-theme';
const media = matchMedia('(prefers-color-scheme: light)');

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function currentTheme() {
  return saved() || (media.matches ? 'light' : 'dark');
}

function apply() {
  const theme = currentTheme();
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#E6EBE9' : '#171B1A');
  // El botón enseña el tema al que se cambia.
  for (const b of document.querySelectorAll('.theme-btn')) {
    b.querySelector('svg')?.replaceWith(icon(theme === 'light' ? 'moon' : 'sun', { size: b.classList.contains('icon') ? 20 : 18 }));
    const text = b.querySelector('.theme-text');
    if (text) text.textContent = t(theme === 'light' ? 'cmd.themeDark' : 'cmd.themeLight');
  }
}

export function initTheme() {
  apply();
  media.addEventListener('change', () => { if (!saved()) apply(); });
  onLangChange(apply);
}

/** 'auto' (sigue al sistema), 'light' o 'dark'. */
export function themeChoice() { return saved() || 'auto'; }

export function setTheme(choice) {
  try {
    if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice);
  } catch { /* sin almacenamiento */ }
  apply();
}

export function toggleTheme() {
  try { localStorage.setItem(KEY, currentTheme() === 'light' ? 'dark' : 'light'); } catch { /* sin almacenamiento */ }
  apply();
}
