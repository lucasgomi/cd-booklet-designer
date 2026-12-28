// Temas de Disc Studio. Los trece comparten maqueta y componentes: un tema es
// un juego de tokens (styles/themes.css) más su ficha de aquí. La elección se
// guarda en este equipo (localStorage «cdb-theme»).
//
// Para añadir uno: su bloque :root[data-theme="…"] en themes.css y su entrada
// en THEMES. El selector, los ajustes y la prueba de contraste salen solos.
import { t, onLangChange } from './i18n.js';
import { themeIconSvg } from '../shared/theme-icons.js';

const KEY = 'cdb-theme';
const media = matchMedia('(prefers-color-scheme: light)');

/** swatches: fondo, panel, control, acento y texto (para la miniatura del selector). */
export const THEMES = [
  { id: 'graphite', name: 'Graphite Studio', scheme: 'dark', color: '#141518', swatches: ['#141518', '#25262b', '#35363c', '#b9a2ff', '#f0f0f3'] },
  { id: 'analog', name: 'Analog', scheme: 'dark', color: '#211f1b', swatches: ['#211f1b', '#34312b', '#575146', '#eba65d', '#ede5d5'] },
  { id: 'acid', name: 'Acid Disc', scheme: 'dark', color: '#101010', swatches: ['#101010', '#222222', '#383838', '#d0fa39', '#f5f5f5'] },
  { id: 'titanium', name: 'Titanium', scheme: 'dark', color: '#111820', swatches: ['#111820', '#202b36', '#384957', '#68b8f5', '#dce5ed'] },
  { id: 'swiss', name: 'Swiss Edition', scheme: 'light', color: '#f5f4f0', swatches: ['#f5f4f0', '#e4e2dc', '#ffffff', '#e63b32', '#222222'] },
  { id: 'pearl', name: 'Pearl', scheme: 'light', color: '#f7f8fa', swatches: ['#f7f8fa', '#e6e9ef', '#cbd1dc', '#5968d9', '#252938'] },
  { id: 'tide', name: 'Tide', scheme: 'dark', color: '#04090d', swatches: ['#04090d', '#0b151c', '#1d3441', '#6bd9c2', '#e9f3f2'] },
  { id: 'aurora', name: 'Aurora', scheme: 'dark', color: '#060914', swatches: ['#060914', '#0e1324', '#232d4d', '#4fe3a0', '#e9eefb'] },
  { id: 'sakura', name: 'Sakura', scheme: 'dark', color: '#0f080c', swatches: ['#0f080c', '#1b1016', '#3b2632', '#f79cbd', '#faecf1'] },
  { id: 'moonlight', name: 'Moonlight', scheme: 'dark', color: '#08090b', swatches: ['#08090b', '#121417', '#2c3037', '#dfe4ec', '#f0f2f5'] },
  { id: 'fireworks', name: 'Fireworks', scheme: 'dark', color: '#0a0807', swatches: ['#0a0807', '#17120e', '#372c21', '#f6bf5a', '#faf0e2'] },
  { id: 'phosphor', name: 'Phosphor', scheme: 'dark', color: '#060b07', swatches: ['#060b07', '#0d160f', '#203527', '#4dff88', '#d8ffe2'] },
  { id: 'riso', name: 'Riso', scheme: 'light', color: '#f6f0e4', swatches: ['#f6f0e4', '#fbf7ee', '#e6dccb', '#2b3fbf', '#1f2340'] },
];
export const DEFAULT_THEME = 'graphite';
// Lo que guardaban las versiones anteriores (sólo claro u oscuro).
const OLD = { light: 'pearl', dark: 'graphite' };
const byId = (id) => THEMES.find((x) => x.id === id);

function saved() {
  let v = null;
  try { v = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
  v = OLD[v] || v;
  return v === 'auto' || byId(v) ? v : null;
}

/** 'auto' (claro u oscuro según el sistema) o el id de un tema. */
export function themeChoice() { return saved() || DEFAULT_THEME; }

/** Ficha del tema que se está viendo. */
export function currentTheme() {
  const v = themeChoice();
  return byId(v === 'auto' ? (media.matches ? 'pearl' : 'graphite') : v) || byId(DEFAULT_THEME);
}

const listeners = new Set();
export function onThemeChange(fn) { listeners.add(fn); }

function apply() {
  const theme = currentTheme();
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.scheme = theme.scheme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.color);
  // El icono de la app va con el tema: el de la pestaña aquí; el de la ventana o el de la
  // web que se instale, cada versión a su manera.
  document.querySelector('link[rel="icon"]')?.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(themeIconSvg(theme.id, { big: true }))}`);
  window.api?.setThemeIcon?.(theme.id);
  for (const fn of listeners) fn(theme);
}

export function initTheme() {
  apply();
  media.addEventListener('change', () => { if (saved() === 'auto') apply(); });
  onLangChange(() => { for (const fn of listeners) fn(currentTheme()); });
}

export function setTheme(choice) {
  try { localStorage.setItem(KEY, choice); } catch { /* sin almacenamiento */ }
  apply();
}

/** Descripción corta de un tema en el idioma actual. */
export const themeNote = (id) => t(`theme.${id}`);
