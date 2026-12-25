// Piezas comunes de las plantillas con carátula (portada) y contracarátula
// (lista): filas de canciones, columnas, texturas y la portada genérica.
import { h, fontStack, rgba } from '../dom.js';
import { fillTemplate } from '../text.js';
import { rowSizing, fitTitle, fitList, splitColumns, seeded, TEXT_EXTRAS, rowControls, COLUMNS_CONTROL } from './common.js';
import { toRoman } from '../text.js';

export { TEXT_EXTRAS, rowControls, COLUMNS_CONTROL };

export const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Texto con tipografía de la plantilla: font = [familia, grosor, tamaño en pt]. */
export function text(value, [family, weight, size], style = {}) {
  return h('div', { text: value, style: { fontFamily: fontStack(family), fontWeight: weight, fontSize: `${size}pt`, ...style } });
}

/**
 * Letra de partida para un título de portada: en una línea si queda grande; si
 * no, repartido en varias. `k`: lo que mide una línea (puntos × letras).
 */
export function coverSize(value, max, k, lines = 3) {
  const one = k / Math.max(5, String(value).length);
  let best = Math.min(max, one);
  for (let i = 2; i <= lines && best < Math.min(max, 26); i += 1) best = Math.max(best, Math.min(max * 0.85, one * i * 0.88));
  return Number(best.toFixed(2));
}

/** Título de portada: baja de tamaño hasta caber en su hueco (fit-headings.js). `height`, en mm. */
export function coverTitle(value, font, style = {}, lines = 3, height = 60) {
  const el = text(value, font, { minWidth: 0, maxWidth: '100%', ...style });
  el.dataset.fit = `${lines}:${height}`;
  return el;
}

/** Número de pista en varios formatos. */
export function trackNumber(n, kind) {
  if (kind === 'pad') return String(n).padStart(2, '0');
  if (kind === 'dot') return `${n}.`;
  if (kind === 'roman') return `${toRoman(n)}.`;
  if (kind === 'hash') return `#${n}`;
  return String(n);
}

/**
 * La lista en columnas. opts: { cols, font: [familia, grosor, tamaño], color,
 * numberColor, numberKind, upper, gap, durations, numberStyle, rowStyle,
 * minFactor, maxFactor, align ('center' | 'baseline'), leader }
 */
export function trackColumns(s, tracks, opts = {}) {
  const {
    cols = s._cols || 2, font, color, numberColor = color, numberKind = 'pad', upper = false, gap = '4mm', durations = true,
    numberStyle = {}, rowStyle = {}, durationStyle = {}, minFactor = 1.1, maxFactor = 2.4, align = 'center', leader = null,
  } = opts;
  const [family, weight, size] = font;
  const row = { fontFamily: fontStack(family), fontWeight: weight, fontSize: `${size}pt`, color, fontVariantNumeric: 'tabular-nums' };
  const columns = splitColumns(tracks, cols).map((part) => fitList(part.map((t) => h('div', {
    style: { ...row, ...rowSizing({ ...s, listSize: size }, { minFactor, maxFactor, size }), display: 'flex', alignItems: align, gap: '1.3mm', ...rowStyle },
  },
  h('span', { text: trackNumber(t.number, numberKind), style: { flex: 'none', color: t.numberColor || numberColor, ...numberStyle } }),
  fitTitle(t, leader ? { flex: '0 1 auto' } : {}, upper ? (x) => x.toUpperCase() : null),
  leader ? h('span', { text: leader.repeat(200), style: { flex: '1 1 0', minWidth: '1ch', overflow: 'hidden', whiteSpace: 'pre', direction: 'rtl', opacity: 0.4, margin: '0 0.8ch' } }) : null,
  durations ? h('span', { text: t.duration, style: { flex: 'none', opacity: 0.72, ...durationStyle } }) : null))));
  return h('div', { style: { flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', gap } }, ...columns);
}

/** Suciedad / grano: puntos y rayas en un único SVG (varias capas de degradado dejan el PNG en blanco). */
export function grain(color, { dots = 90, scratches = 0, seed = 7, opacity = 0.3 } = {}) {
  const r = seeded(seed);
  let body = '';
  for (let i = 0; i < dots; i += 1) body += `<circle cx="${(r() * 120).toFixed(1)}" cy="${(r() * 120).toFixed(1)}" r="${(0.08 + r() * 0.3).toFixed(2)}"/>`;
  for (let i = 0; i < scratches; i += 1) {
    const x = r() * 120;
    const y = r() * 120;
    body += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l${((r() - 0.5) * 40).toFixed(1)} ${((r() - 0.5) * 8).toFixed(1)}" stroke="${color}" stroke-width="${(0.08 + r() * 0.15).toFixed(2)}" fill="none"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" fill="${color}">${body}</svg>`;
  return h('div', { style: { position: 'absolute', inset: 0, pointerEvents: 'none', opacity, background: `${svgUrl(svg)} 0 0 / 100% 100%` } });
}

/** Capa absoluta que ocupa todo el panel. */
export const layer = (style = {}, ...children) => h('div', { style: { position: 'absolute', inset: 0, ...style } }, ...children);

/** Texto de un campo de la plantilla (con {placeholders}). */
export const fill = (tpl, values) => fillTemplate(tpl || '', values);

// ------------------------------------------------------------------
// Portada genérica: para las plantillas que no diseñan la suya, una
// portada tipográfica con sus colores y su letra.

const HEX = /^#[0-9a-f]{6}$/i;
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
function pick(style, patterns) {
  for (const re of patterns) {
    for (const [k, v] of Object.entries(style)) if (re.test(k) && typeof v === 'string' && HEX.test(v)) return v;
  }
  return null;
}

/** Colores principales de una plantilla cualquiera (fondo, texto y acento), deducidos de sus ajustes. */
export function palette(s) {
  const bg = pick(s, [/^bg/i, /^paper/i, /^background/i, /^sky/i, /^card/i, /^plate/i, /^floor/i, /^holo1/i, /^rays1/i, /^ray1/i, /^tile1/i, /^screen/i, /color$/i]) || '#1A1A1A';
  const dark = lum(bg) < 0.5;
  let ink = pick(s, [/^ink/i, /^text/i, /^title/i, /^face/i, /^chrome1/i]) || (dark ? '#FFFFFF' : '#111111');
  if (Math.abs(lum(ink) - lum(bg)) < 0.3) ink = dark ? '#FFFFFF' : '#111111';
  const accent = pick(s, [/^accent/i, /^number/i, /^neon/i, /^tag/i, /^sidebar/i, /^bubble/i, /^depth/i, /^burst/i, /^sun/i, /^gold/i, /^c1$/i, /^f1$/i]) || ink;
  return { bg, ink, accent };
}

export function genericCover(ctx) {
  const { style: s, values, state, asset } = ctx;
  const { bg, ink, accent } = palette(s);
  const font = s.titleFont || 'Montserrat';
  const title = fillTemplate('{titulo}', values) || fillTemplate('{artista}', values);
  const artist = title === fillTemplate('{artista}', values) ? '' : fillTemplate('{artista}', values);
  const photo = asset(state.images.background);
  return h('div', { style: { position: 'absolute', inset: 0, background: bg, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: '12mm', boxSizing: 'border-box', textAlign: 'center' } },
    photo ? h('img', { src: photo, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.35 } }) : null,
    h('div', { style: { position: 'relative', width: '22mm', height: '1mm', background: accent, marginBottom: '6mm' } }),
    h('div', { text: title, style: { position: 'relative', fontFamily: fontStack(font), fontWeight: s.titleWeight || 800, fontSize: `${Math.min(40, Math.max(18, 260 / Math.max(6, title.length)))}pt`, lineHeight: 1, color: ink, textWrap: 'balance' } }),
    artist ? h('div', { text: artist.toUpperCase(), style: { position: 'relative', marginTop: '5mm', fontFamily: fontStack(s.listFont || font), fontWeight: 600, fontSize: '9pt', letterSpacing: '0.25em', color: accent } }) : null);
}

/**
 * Controles estándar: colors = [[clave, etiqueta]], fonts = [[etiqueta, prefijo]]
 * (prefijo 'title' → titleFont/titleWeight/titleSize), texts = [[clave, etiqueta]].
 */
export function standardControls(colors, fonts, texts = [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)']], extra = []) {
  return [
    { section: 'Colores', items: colors.map(([key, label]) => ({ key, label, type: 'color' })) },
    { section: 'Tipografías', items: fonts.map(([label, p]) => ({ type: 'font', label, family: `${p}Font`, weight: `${p}Weight`, size: `${p}Size` })) },
    { section: 'Textos', items: [...texts.map(([key, label], i) => ({ key, label, type: 'text', ...(i === 0 ? { help: 'Campos: {artista} {titulo} {disco} {fecha} {pistas} {total}. Lo que va entre [corchetes] se oculta si un campo está vacío.' } : {}) })), ...extra, ...TEXT_EXTRAS] },
    { section: 'Espaciado', items: rowControls() },
  ];
}

/** Valores por defecto comunes a todas las plantillas con carátula. */
export const COMMON_DEFAULTS = {
  titleText: '{titulo}',
  artistText: '{artista}',
  infoText: '{pistas} temas · {total}[ · {fecha}]',
  useShortTitles: true,
  durationFormat: 'm:ss',
  totalFormat: 'h-min-lower',
  autoRowHeight: true,
  rowHeight: 3,
};
