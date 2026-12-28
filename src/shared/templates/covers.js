// Diseños de portada que sirven para cualquier plantilla: se pintan con sus
// colores, sus letras y tus fotos. Cada plantilla sin portada propia tiene uno
// asignado (BY_TEMPLATE) y en «Imágenes» se puede elegir otro
// (`booklet.coverDesign`: '' es el de la plantilla).
import { h, fontStack, rgba } from '../dom.js';
import { fillTemplate } from '../text.js';
import { contrastRatio, ensureContrast } from '../palette.js';
import { seeded, hashSeed } from './common.js';
import { palette, svgUrl, layer, grain, genericCover, coverTitle, coverSize } from './kit.js';

export const abs = (style, ...kids) => h('div', { style: { position: 'absolute', ...style } }, ...kids);
export const svg = (body, style = {}) => abs({ inset: 0, background: `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${body}</svg>`)} 0 0 / 100% 100%`, ...style });
const n = (v) => Number(v.toFixed(2));
/** El primer color que se lea encima de `on`. */
export const over = (on, ...colors) => colors.find((c) => contrastRatio(c, on) >= 3) || ensureContrast(colors[0], on, 4);
export const mix = (a, b, k) => {
  const v = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [p, q] = [v(a), v(b)];
  return `#${p.map((c, i) => Math.round(c + (q[i] - c) * k).toString(16).padStart(2, '0')).join('')}`;
};

/** El color más vivo de la plantilla, para las que no declaran un acento. */
function vivid(s, fallback) {
  let best = fallback;
  let top = 0.35;
  for (const v of Object.values(s)) {
    if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) continue;
    const c = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
    const sat = Math.max(...c) - Math.min(...c);
    if (sat > top) { top = sat; best = v; }
  }
  return best;
}

/** Lo que necesita cualquier diseño: colores con contraste, letras, textos y fotos. */
export function coverData(ctx) {
  const { style: s, values, state, asset, tracks = [] } = ctx;
  const { bg, ink: rawInk, accent: named } = palette(s);
  const ink = over(bg, rawInk);
  const other = named === rawInk || contrastRatio(named, ink) < 1.15 ? vivid(s, named) : named;
  const accent = contrastRatio(other, bg) < 1.12 ? named : other;
  const title = fillTemplate('{titulo}', values) || fillTemplate('{artista}', values);
  const artist = title === fillTemplate('{artista}', values) ? '' : fillTemplate('{artista}', values);
  const photos = [...(state.images.photos || []), state.images.background].map((id) => asset(id)).filter(Boolean);
  return {
    s, bg, ink, accent, accentText: over(bg, accent, ink), title, artist, tracks,
    font: s.titleFont || 'Montserrat', weight: s.titleWeight || 800, small: s.listFont || s.titleFont || 'Montserrat',
    photo: asset(state.images.background) || photos[0] || null, photos, seed: hashSeed(`${title}|${artist}`),
  };
}

const big = (d, max, { lines = 3, height = 60, k = 420, ...style } = {}) => (d.title
  ? coverTitle(d.title, [d.font, d.weight, coverSize(d.title, max, k, lines)], { color: d.ink, lineHeight: 1, textWrap: 'balance', ...style }, lines, height) : null);
const small = (d, value, style = {}, size = 9) => (value
  ? coverTitle(value.toUpperCase(), [d.small, 600, size], { color: d.accentText, letterSpacing: '0.2em', lineHeight: 1.3, textWrap: 'balance', ...style }, 2, 12) : null);

/** Foto que llena su caja; sin foto, una composición de color. */
export function picture(d, style, i = 0) {
  const url = i ? d.photos[i % d.photos.length] : d.photo;
  if (url) return abs({ overflow: 'hidden', ...style }, h('img', { src: url, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }));
  const r = seeded(d.seed + i * 31);
  const tint = mix(d.accent, d.bg, 0.25 + r() * 0.35);
  return abs({ overflow: 'hidden', background: `radial-gradient(circle at ${Math.round(20 + r() * 60)}% ${Math.round(20 + r() * 60)}%, ${mix(tint, '#ffffff', 0.35)}, ${tint} 55%, ${mix(tint, '#000000', 0.3)})`, ...style });
}

const column = (style, ...kids) => abs({ display: 'flex', flexDirection: 'column', ...style }, ...kids);
export const page = (background, ...kids) => layer({ background, overflow: 'hidden' }, ...kids);

// ------------------------------------------------------------------ con foto

const sangre = (d) => page('#111111',
  picture(d, { inset: 0 }),
  abs({ inset: 0, background: `linear-gradient(transparent 35%, ${rgba('#000000', 0.78)})` }),
  column({ inset: '9mm', justifyContent: 'flex-end' },
    big(d, 40, { color: '#FFFFFF', height: 50 }),
    small(d, d.artist, { color: '#FFFFFF', marginTop: '3mm' })));

const marco = (d) => page(d.bg,
  picture(d, { left: '9mm', right: '9mm', top: '9mm', height: '76mm' }),
  column({ left: '9mm', right: '9mm', top: '88mm', bottom: '8mm', justifyContent: 'center' },
    big(d, 24, { lines: 2, height: 17 }),
    small(d, d.artist, { marginTop: '1.5mm' }, 8)));

const mitad = (d) => {
  const block = contrastRatio(d.accent, d.bg) >= 1.6 ? d.accent : mix(d.bg, d.ink, 0.85);
  const on = over(block, d.bg, d.ink);
  return page(d.bg,
    picture(d, { left: 0, right: 0, top: 0, height: '62mm' }),
    abs({ left: 0, right: 0, top: '62mm', bottom: 0, background: block }),
    column({ left: '9mm', right: '9mm', top: '66mm', bottom: '8mm', justifyContent: 'space-between' },
      big(d, 38, { color: on, height: 36, k: 520 }),
      small(d, d.artist, { color: on }, 8)));
};

const disco = (d) => page(d.bg,
  svg([43, 40, 37].map((r, i) => `<circle cx="60" cy="46" r="${r}" fill="none" stroke="${d.accent}" stroke-width="${0.25 + i * 0.25}" opacity="${0.35 + i * 0.25}"/>`).join('')),
  picture(d, { left: '26mm', top: '12mm', width: '68mm', height: '68mm', borderRadius: '50%' }),
  abs({ left: '54mm', top: '40mm', width: '12mm', height: '12mm', borderRadius: '50%', background: d.bg }),
  column({ left: '9mm', right: '9mm', top: '91mm', bottom: '7mm', justifyContent: 'center', alignItems: 'center', textAlign: 'center' },
    big(d, 22, { lines: 2, height: 15 }),
    small(d, d.artist, { marginTop: '1.2mm' }, 7.5)));

const etiqueta = (d) => page(d.bg,
  picture(d, { inset: 0 }),
  column({ left: '17mm', right: '17mm', top: '33mm', height: '54mm', background: d.bg, border: `0.5mm solid ${d.ink}`, outline: `1.6mm solid ${d.bg}`, justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '4mm 5mm', boxSizing: 'border-box', gap: '3mm' },
    big(d, 28, { height: 32, k: 330 }),
    abs({ position: 'static', width: '14mm', height: '0.7mm', background: d.accent, flex: 'none' }),
    small(d, d.artist, {}, 8)));

const mosaico = (d) => {
  const r = seeded(d.seed);
  const cells = Array.from({ length: 16 }, (_, i) => i);
  const tones = [d.accent, mix(d.accent, d.bg, 0.45), mix(d.bg, d.ink, 0.12), d.ink, mix(d.accent, d.ink, 0.35)];
  return page(d.bg,
    ...cells.slice(0, 12).map((i) => {
      const box = { left: `${(i % 4) * 30}mm`, top: `${Math.floor(i / 4) * 28}mm`, width: '30mm', height: '28mm' };
      const v = r();
      return v < 0.42 && d.photo ? picture(d, box, 1 + i) : abs({ ...box, background: tones[Math.floor(r() * tones.length)], borderRadius: v > 0.72 ? '0 28mm 0 0' : '0' });
    }),
    column({ left: '8mm', right: '8mm', top: '87mm', bottom: '6mm', justifyContent: 'center' },
      big(d, 26, { lines: 2, height: 18 }),
      small(d, d.artist, { marginTop: '1.4mm' }, 7.5)));
};

// ------------------------------------------------------------- tipográficas

const tipo = (d) => page(d.bg,
  column({ inset: '8mm', justifyContent: 'space-between' },
    small(d, d.artist, {}, 9),
    h('div', {},
      abs({ position: 'static', width: '100%', height: '1.2mm', background: d.accent, marginBottom: '5mm' }),
      big(d, 66, { height: 84, lines: 4, k: Infinity, lineHeight: 0.95 }))));

const eco = (d) => {
  const rows = 7;
  const word = d.title.toUpperCase();
  const size = Math.min(34, 330 / Math.max(6, word.length));
  // Un título largo no se lee entero en una fila: detrás va repetido y delante, completo.
  const long = word.length > 18;
  return page(d.bg,
    word ? h('div', { 'data-bleed': '', style: { position: 'absolute', left: '-6mm', top: long ? '34%' : '50%', transform: 'translateY(-50%) rotate(-7deg)', width: '134mm' } },
      ...Array.from({ length: rows }, (_, i) => h('div', {
        text: `${word} ${word} ${word} ${word}`,
        style: { fontFamily: fontStack(d.font), fontWeight: d.weight, fontSize: `${n(Math.max(15, size))}pt`, lineHeight: 1.18, whiteSpace: 'nowrap', marginLeft: `${-(i % 3) * 13}mm`, color: i === 3 && !long ? d.accentText : rgba(d.ink, 0.16) },
      }))) : null,
    long ? column({ left: '9mm', right: '9mm', bottom: d.artist ? '24mm' : '10mm' }, big(d, 30, { height: 42, color: d.accentText })) : null,
    d.artist ? column({ left: '9mm', bottom: '9mm', maxWidth: '100mm', background: d.ink, padding: '1.6mm 3mm' }, small(d, d.artist, { color: over(d.ink, d.bg) }, 9)) : null);
};

const editorial = (d) => page(d.bg,
  abs({ inset: '7mm', border: `0.35mm solid ${rgba(d.ink, 0.55)}` }),
  abs({ inset: '9mm', border: `0.9mm solid ${d.accent}` }),
  column({ inset: '17mm', justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: '5mm' },
    small(d, d.artist, {}, 9),
    abs({ position: 'static', display: 'flex', alignItems: 'center', gap: '2mm', flex: 'none' },
      ...[14, 0, 14].map((w) => (w ? abs({ position: 'static', width: `${w}mm`, height: '0.35mm', background: d.ink }) : abs({ position: 'static', width: '2.2mm', height: '2.2mm', background: d.accent, transform: 'rotate(45deg)' })))),
    big(d, 38, { height: 52, k: 360 })));

const ficha = (d) => {
  const line = `0.4mm solid ${d.ink}`;
  const cell = (label, value) => abs({ position: 'static', flex: '1 1 0', minWidth: 0, padding: '2mm 3mm', borderLeft: line, marginLeft: '-0.4mm' },
    h('div', { text: label.toUpperCase(), style: { fontFamily: fontStack(d.small), fontSize: '5pt', letterSpacing: '0.15em', color: d.ink, opacity: 0.65 } }),
    coverTitle(String(value || '—'), [d.small, 700, 9], { color: d.ink, lineHeight: 1.2, marginTop: '0.6mm' }, 2, 8));
  const secs = d.tracks.reduce((a, t) => a + (t.seconds || 0), 0);
  return page(d.bg,
    column({ inset: '8mm', border: line },
      abs({ position: 'static', height: '17mm', background: d.accent, borderBottom: line, flex: 'none' }),
      abs({ position: 'static', flex: '1 1 0', minHeight: 0, padding: '5mm', display: 'flex', alignItems: 'flex-end' }, big(d, 46, { height: 48, k: Infinity })),
      abs({ position: 'static', display: 'flex', borderTop: line, flex: 'none', height: '15mm', overflow: 'hidden' },
        cell('Artista', d.artist), cell('Pistas', d.tracks.length), cell('Minutos', Math.round(secs / 60)))));
};

const paleta = (d) => page(d.bg,
  abs({ left: 0, right: 0, top: '36mm', height: '48mm', background: d.ink }),
  abs({ left: 0, right: 0, top: '84mm', height: '5mm', background: d.accent }),
  column({ left: '9mm', right: '9mm', top: '36mm', height: '48mm', justifyContent: 'center' }, big(d, 44, { color: over(d.ink, d.bg), height: 40 })),
  column({ left: '9mm', right: '9mm', bottom: '9mm' }, small(d, d.artist, {}, 10)));

// -------------------------------------------------------------- geométricas

const sol = (d) => page(d.bg,
  svg(Array.from({ length: 9 }, (_, i) => `<circle cx="60" cy="126" r="${84 - i * 8.5}" fill="${i % 2 ? d.bg : mix(d.accent, d.ink, i * 0.05)}"/>`).join('')),
  column({ left: '9mm', right: '9mm', top: '9mm', height: '32mm', alignItems: 'center', textAlign: 'center' },
    big(d, 34, { height: 24, lines: 2 }),
    small(d, d.artist, { marginTop: '2mm' }, 8)));

const formas = (d) => {
  const r = seeded(d.seed);
  const tones = [d.accent, mix(d.accent, d.ink, 0.45), mix(d.accent, d.bg, 0.5), d.ink];
  let body = '';
  for (let i = 0; i < 9; i += 1) {
    const x = (i % 3) * 40;
    const y = Math.floor(i / 3) * 26;
    const c = tones[Math.floor(r() * tones.length)];
    body += [
      `<circle cx="${x + 20}" cy="${y + 13}" r="12" fill="${c}"/>`,
      `<path d="M${x} ${y + 26} A40 26 0 0 1 ${x + 40} ${y} L${x + 40} ${y + 26}Z" fill="${c}"/>`,
      `<path d="M${x} ${y} H${x + 40} L${x} ${y + 26}Z" fill="${c}"/>`,
      `<rect x="${x}" y="${y}" width="40" height="13" fill="${c}"/>`,
      `<path d="M${x} ${y + 26} A20 26 0 0 1 ${x + 40} ${y + 26}Z" fill="${c}"/>`,
    ][Math.floor(r() * 5)];
  }
  return page(d.bg, svg(body),
    column({ left: '9mm', right: '9mm', top: '82mm', bottom: '7mm', justifyContent: 'center' },
      big(d, 30, { lines: 2, height: 22 }),
      small(d, d.artist, { marginTop: '1.6mm' }, 8)));
};

/** Una barra por canción: el alto es lo que dura. */
const barras = (d) => {
  const list = d.tracks.length ? d.tracks : Array.from({ length: 12 }, (_, i) => ({ seconds: 120 + ((i * 53) % 150) }));
  const max = Math.max(1, ...list.map((t) => t.seconds || 0));
  const w = 102 / list.length;
  const body = list.map((t, i) => {
    const tall = 8 + ((t.seconds || max * 0.5) / max) * 50;
    return `<rect x="${n(9 + i * w)}" y="${n(76 - tall)}" width="${n(w * 0.68)}" height="${n(tall)}" rx="${n(Math.min(1.2, w * 0.3))}" fill="${mix(d.accent, d.ink, i % 3 === 1 ? 0.4 : 0)}"/>`;
  }).join('');
  return page(d.bg, svg(body),
    column({ left: '9mm', right: '9mm', top: '81mm', bottom: '8mm', justifyContent: 'center' },
      big(d, 30, { lines: 2, height: 22 }),
      small(d, d.artist, { marginTop: '1.6mm' }, 8)));
};

const papel = (d) => page(d.bg,
  abs({ inset: 0, background: `radial-gradient(circle at 80% 15%, ${mix(d.accent, d.bg, 0.55)}, transparent 55%), radial-gradient(circle at 10% 90%, ${mix(d.accent, d.bg, 0.7)}, transparent 50%)` }),
  grain(d.ink, { dots: 200, scratches: 12, opacity: 0.28, seed: 5 }),
  column({ inset: '11mm', justifyContent: 'center', transform: 'rotate(-4deg)' },
    big(d, 54, { height: 70, k: Infinity }),
    abs({ position: 'static', width: '46mm', height: '1.6mm', background: d.accent, margin: '4mm 0', borderRadius: '1mm' }),
    small(d, d.artist, {}, 10)));

export const COVER_DESIGNS = [
  { id: 'sangre', name: 'Foto entera', draw: sangre },
  { id: 'marco', name: 'Foto con marco', draw: marco },
  { id: 'mitad', name: 'Foto y bloque', draw: mitad },
  { id: 'disco', name: 'Foto redonda', draw: disco },
  { id: 'etiqueta', name: 'Etiqueta', draw: etiqueta },
  { id: 'mosaico', name: 'Mosaico', draw: mosaico },
  { id: 'tipo', name: 'Título grande', draw: tipo },
  { id: 'eco', name: 'Título repetido', draw: eco },
  { id: 'editorial', name: 'Clásica con filete', draw: editorial },
  { id: 'ficha', name: 'Ficha', draw: ficha },
  { id: 'paleta', name: 'Banda de color', draw: paleta },
  { id: 'sol', name: 'Arcos', draw: sol },
  { id: 'formas', name: 'Formas', draw: formas },
  { id: 'barras', name: 'Barras de canciones', draw: barras },
  { id: 'papel', name: 'Ajustes manuales', draw: papel },
];

export const BY_TEMPLATE = {
  'header-list': 'mitad', ticket: 'ficha', 'two-columns': 'marco', setlist: 'papel', lineup: 'tipo', terminal: 'barras',
  notes: 'paleta', coquette: 'editorial', acid: 'tipo', 'book-index': 'editorial', playlist: 'marco', y2k: 'sol',
  vinyl: 'disco', cassette: 'barras', polaroid: 'marco', 'gold-record': 'disco',
  fanzine: 'papel', brutalist: 'ficha', artdeco: 'editorial', synthwave: 'sol', bauhaus: 'formas', newspaper: 'mitad',
  boarding: 'ficha', gameboy: 'mosaico', postcard: 'sangre', menu: 'editorial', pop3d: 'sol', comic: 'eco',
  'trap-gotico': 'papel', 'flyer-barrio': 'eco', 'radio-pop': 'barras', 'collage-ls': 'mosaico',
  'b-blanco': 'tipo', 'b-suiza': 'tipo', 'b-editorial': 'mitad', 'b-ficha': 'ficha', 'b-centrada': 'editorial', 'b-bloque': 'paleta',
  'b-cuaderno': 'papel', 'b-archivo': 'etiqueta', 'b-degradado': 'sol', 'b-numeros': 'eco', 'b-duraciones': 'barras',
  'f-duotono': 'sangre', 'f-pelicula': 'marco', 'f-circulo': 'disco', 'f-trama': 'mitad',
  'c-polaroids': 'etiqueta', 'c-recortes': 'mitad', 'c-contactos': 'mosaico', 'c-bento': 'mosaico', 'c-franjas': 'sangre',
  'x-onda': 'barras', 'x-reloj': 'disco', 'x-barras': 'barras', 'x-metro': 'paleta', 'x-gigante': 'tipo', 'x-led': 'eco',
  'x-salidas': 'ficha', 'x-prospecto': 'ficha', 'x-nutricion': 'ficha', 'x-constelacion': 'editorial', 'x-ecualizador': 'barras',
  'x-pixel': 'mosaico', 'x-carta': 'editorial', 'x-anillos': 'sol',
};

const designOf = (id) => COVER_DESIGNS.find((c) => c.id === id);

/**
 * Portada diseñada: la que se haya elegido o la de la plantilla. Los proyectos
 * de antes de estos diseños llevan 'legacy' y conservan la portada que tenían.
 */
export function drawCover(tpl, ctx) {
  const chosen = ctx.state.booklet.coverDesign || '';
  const own = designOf(chosen);
  if (own) return own.draw(coverData(ctx));
  if (tpl.renderCover) return tpl.renderCover(ctx);
  if (chosen === 'legacy') return genericCover(ctx);
  return (designOf(BY_TEMPLATE[tpl.id]) || COVER_DESIGNS[6]).draw(coverData(ctx));
}
