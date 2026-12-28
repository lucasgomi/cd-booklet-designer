// Plantillas rehechas (tipografía, datos y fórmulas): sustituyen a la del mismo id sin «-2», que queda retirada.
// Cada una trae las cuatro piezas (lista, portada, disco y lomo).
import { template, h, fontStack, rgba, text, fill, layer, column, deco, seeded, hashSeed, panelOf, bgPhoto } from './factory.js';
import { contrastRatio } from '../palette.js';
import { coverTitle } from './kit.js';
import { fitTitle, fitList, rowSizing, splitColumns } from './common.js';

const f = (v) => Number(v.toFixed(2));
const TAU = Math.PI * 2;
const COLOR = /^#[0-9a-f]{3,8}$/i;
const col = (c) => (COLOR.test(c) ? c : '#000000'); // va dentro del SVG: sólo colores
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fam = (family) => esc(fontStack(family));
const pad = (n) => String(n).padStart(2, '0');
const box = (style, ...kids) => h('div', { style: { position: 'absolute', ...style } }, ...kids);
const mm = (v) => `${f(v)}mm`;

/** Dibujo SVG de `w` × `hgt` mm, con sus medidas en milímetros. */
function art(w, hgt, body, style = {}) {
  const el = box({ left: 0, top: 0, width: mm(w), height: mm(hgt), overflow: 'hidden', ...style });
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${f(hgt)}" style="display:block;width:100%;height:100%">${body}</svg>`;
  return el;
}

const INFO = '{pistas} canciones · {total}[ · {fecha}]';
const secs = (tracks) => (tracks.length ? tracks : [{}]).map((t) => t.seconds || 180);

/** Título que baja de letra hasta caber: `size` en pt, `height` en mm. */
const title = (ctx, size, lines, height, style = {}) => {
  const { style: s, values } = ctx;
  const value = fill(s.titleText, values);
  return value ? coverTitle(value, [s.titleFont, s.titleWeight, f(size)], { color: s.ink, lineHeight: 1, textWrap: 'balance', ...style }, lines, height) : null;
};
/** Texto menor (artista, datos), también con su hueco. */
const small = (s, value, size, style = {}, lines = 2, height = 10) => (value
  ? coverTitle(value, [s.listFont, 700, size], { color: s.ink, lineHeight: 1.2, flex: 'none', ...style }, lines, height) : null);

/** Columnas de la lista: dos si pasa de `max` canciones, salvo que se elija otra cosa. */
const colsFor = (s, n, max = 18) => (s.columns === 'auto' ? (n > max || s._cols === 2 ? 2 : 1) : Number(s.columns) || 1);

/** La lista en filas: `cells(t, i, parte, columna)` da las celdas de cada canción. */
function rows(s, tracks, cells, { up = tracks.length <= 2 ? 1.6 : tracks.length <= 6 ? 1.3 : 1, cols = 1, min = 1.35, max = 3.2, gap = '6mm', row = {}, colStyle = () => ({}), style = {} } = {}) {
  const size = f(s.listSize * up); // con pocas canciones, letra mayor
  const look = {
    fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${size}pt`, color: s.ink, fontVariantNumeric: 'tabular-nums',
    ...rowSizing(s, { minFactor: min, maxFactor: max, size }), display: 'flex', alignItems: 'center', gap: '0.6em', boxSizing: 'border-box',
  };
  const parts = splitColumns(tracks, cols);
  const long = parts[0]?.length || 0;
  return h('div', { style: { flex: '1 1 0', minWidth: 0, minHeight: 0, display: 'flex', gap, ...style } }, ...parts.map((part, c) => {
    const items = part.map((t, i) => h('div', { style: { ...look, ...row } }, ...cells(t, i, part, c)));
    while (items.length < long) items.push(h('div', { style: { ...look, ...row, borderColor: 'transparent' } })); // así las filas de las dos columnas van a la par
    return fitList(items, colStyle(c));
  }));
}
const time = (t, style = {}) => h('span', { text: t.duration, style: { flex: 'none', opacity: 0.75, ...style } });
const num = (value, style = {}) => h('span', { text: value, style: { flex: 'none', ...style } });

/** Punto a `r` del centro; el ángulo 0 son las doce y crece como un reloj. */
const at = (cx, cy, r, a) => `${f(cx + Math.sin(a) * r)} ${f(cy - Math.cos(a) * r)}`;
const arc = (cx, cy, r, a0, a1) => `M${at(cx, cy, r, a0)}A${f(r)} ${f(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${at(cx, cy, r, a1)}`;
/** Sector de corona. Si da la vuelta entera, la corona. */
const sector = (cx, cy, r0, r1, a0, a1) => (a1 - a0 > TAU - 0.001
  ? [r0, r1].map((r) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`).join('')
  : `${arc(cx, cy, r1, a0, a1)}L${at(cx, cy, r0, a1)}A${f(r0)} ${f(r0)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 0 ${at(cx, cy, r0, a0)}Z`);

let pen = null;
/** Medidas de un texto con letra de tamaño 100: ancho, tinta a cada lado y alto por encima de la línea. */
function sizeOf(value, family, weight) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `${weight} 100px ${fontStack(family)}`;
  const m = pen.measureText(value);
  return { w: m.width, l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, down: Math.max(0, m.actualBoundingBoxDescent) };
}
/** Dibujo que necesita medir la letra: se rellena con la hoja ya montada. */
function later(ctx, w, hgt, make, style = {}) {
  const el = art(w, hgt, '', style);
  const paint = () => { el.firstElementChild.innerHTML = make(w, hgt); };
  if (ctx.afterMount) ctx.afterMount.push(paint); else paint();
  return el;
}
/** Un texto dentro del SVG con la letra del título. */
const word = (s, value, x, y, size, attrs = '') => `<text x="${f(x)}" y="${f(y)}" font-family="${fam(s.titleFont)}" font-weight="${Number(s.titleWeight) || 400}" font-size="${f(size)}" ${attrs}>${esc(value)}</text>`;

const photo = (url, style) => box({ overflow: 'hidden', ...style }, h('img', { src: url, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }));

// ------------------------------------------------------- Cabecera con lista

const cabecera = template({
  id: 'header-list-2', category: 'Clásicas', name: 'Cabecera con lista',
  description: 'Foto y bloque de color arriba, título grande y la lista limpia debajo.',
  colors: [['header', 'Cabecera', '#1F4FE0'], ['headerInk', 'Texto de la cabecera', '#FFFFFF'], ['bg', 'Papel', '#FFFFFF'], ['ink', 'Texto', '#14161C'], ['accent', 'Números', '#1F4FE0']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 30], ['Lista', 'list', 'DM Sans', 400, 8]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoPhoto', label: 'Foto de la cabecera' }],
  textOn: [['headerInk', ['header'], 4.5], ['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Azul', style: {} },
    { name: 'Tomate', style: { header: '#D93A24', headerInk: '#FFFFFF', bg: '#FBF6EF', ink: '#231815', accent: '#D2341F' } },
    { name: 'Limón', style: { header: '#F7D21E', headerInk: '#14161C', bg: '#FFFFFF', ink: '#14161C', accent: '#8A6D00' } },
    { name: 'Bosque', style: { header: '#123F33', headerInk: '#F3EAD6', bg: '#F8F3E8', ink: '#16241F', accent: '#B4552D' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const n = tracks.length;
    const top = n <= 2 ? 78 : n <= 6 ? 62 : n > 18 ? 34 : 42;
    const url = s.decoPhoto !== false && bgPhoto(ctx);
    const wide = url ? Math.min(top * 1.12, w * 0.46) : 0;
    const on = { color: s.headerInk };
    return layer({ background: s.bg },
      box({ left: 0, right: 0, top: 0, height: mm(top), background: s.header, overflow: 'hidden' },
        url ? deco(s, 'decoPhoto', () => photo(url, { right: 0, top: 0, bottom: 0, width: mm(wide) })) : null,
        column({ left: '8mm', top: '7mm', bottom: '6mm', right: mm(wide + 7), justifyContent: 'space-between', gap: '2mm' },
          small(s, fill(s.artistText, values), 8, on, 2, 8) || h('span'),
          title(ctx, s.titleSize * (url ? 1 : 1.25) * (top > 50 ? 1.9 : 1), 3, top - 24, { ...on, lineHeight: 0.96, letterSpacing: '-0.02em' }))),
      column({ left: '8mm', right: '8mm', top: mm(top + 4), bottom: '6mm' },
        rows(s, tracks, (t) => [num(t.number, { width: '1.5em', fontWeight: 700, color: t.numberColor || s.accent }), fitTitle(t), time(t)], {
          cols: colsFor(s, n), max: 3.4, row: { borderBottom: `0.25mm solid ${rgba(s.ink, 0.2)}` },
        }),
        small(s, fill(s.infoText, values), 6.5, { marginTop: '3mm', fontWeight: 400, opacity: 0.8 }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const url = bgPhoto(ctx);
    const on = { color: s.headerInk };
    const artist = fill(s.artistText, values);
    if (!url) {
      return layer({ background: s.header },
        column({ inset: '8mm', justifyContent: 'space-between', gap: '6mm' },
          small(s, artist, 13, on, 3, 18) || h('span'),
          title(ctx, s.titleSize * 4.6, 4, 84, { ...on, lineHeight: 0.92, letterSpacing: '-0.03em' })));
    }
    return layer({ background: s.header },
      photo(url, { left: '34mm', right: 0, top: 0, height: '79mm' }),
      column({ left: '8mm', width: '23mm', top: '8mm', height: '68mm' }, small(s, artist, 10, on, 8, 66)),
      column({ left: '8mm', right: '8mm', top: '82mm', bottom: '7mm', justifyContent: 'center' }, title(ctx, s.titleSize * 2.4, 2, 29, { ...on, lineHeight: 0.92, letterSpacing: '-0.025em' })));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const url = bgPhoto(ctx);
    return layer({ background: s.header },
      url ? photo(url, { left: '60mm', right: 0, top: 0, height: '60mm' }) : null,
      box({ left: 0, right: 0, top: '60mm', bottom: 0, background: s.bg }));
  },
  discText: (s) => ({ color: s.headerInk, band: s.header }),
  spine: (s) => ({ bg: s.header, ink: s.headerInk }),
});

// ------------------------------------------------------------ Tipo gigante

/** La palabra más larga: la que da el recorte. */
const longWord = (value) => (value.match(/[\p{L}\p{N}'’·]+/gu) || ['A']).reduce((a, b) => (b.length > a.length ? b : a));
const wordOf = (s, values) => (fill(s.wordText, values) || longWord(fill(s.titleText, values) || fill(s.artistText, values))).toUpperCase();
/** Letras más grandes que su hueco, cortadas por la hoja. */
function crop(s, value, w, hgt, over = 1.14) {
  const m = sizeOf(value, s.titleFont, s.titleWeight);
  const k = Math.max((hgt * over) / m.up, over > 1 ? (w * 1.1) / m.w : 0);
  const wide = m.w * k;
  const x = wide > w * 1.6 ? -w * 0.07 : (w - wide) / 2;
  return `<g transform="translate(${f(x)} ${f(hgt / 2 + (m.up * k) / 2)}) scale(${k.toFixed(4)})">${word(s, value, 0, 0, 100, `fill="${col(s.big)}"`)}</g>`;
}
const gigante = template({
  id: 'x-gigante-2', category: 'Experimentales', name: 'Tipo gigante',
  description: 'Letras del título tan grandes que la hoja las corta; la lista, en su sitio.',
  colors: [['bg', 'Fondo', '#FF5A1F'], ['big', 'Letras gigantes', '#140C08'], ['ink', 'Texto', '#140C08']],
  fonts: [['Letras gigantes', 'title', 'Anton', 400, 24], ['Lista', 'list', 'Inter', 600, 7.6]],
  texts: [['titleText', 'Título'], ['wordText', 'Palabra gigante (vacío: la más larga del título)'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)']],
  defaults: { infoText: INFO, wordText: '' },
  decorations: [{ key: 'decoBig', label: 'Letras gigantes de la lista' }],
  textOn: [['ink', ['bg'], 4.5], ['big', ['bg'], 2.2]],
  presets: [
    { name: 'Naranja', style: {} },
    { name: 'Rosa y rojo', style: { bg: '#F6B8CF', big: '#D3172B', ink: '#5A0712' } },
    { name: 'Azul eléctrico', style: { bg: '#1B2BD6', big: '#FF9BD2', ink: '#FFFFFF' } },
    { name: 'Tinta', style: { bg: '#F1EFE9', big: '#111111', ink: '#111111' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const zone = s.decoBig === false ? 0 : n <= 6 ? w * 0.42 : cols === 2 ? 22 : w * 0.34;
    return layer({ background: s.bg, overflow: 'hidden' },
      zone ? deco(s, 'decoBig', () => later(ctx, zone, H, () => `<g transform="translate(0 ${H}) rotate(-90)">${crop(s, wordOf(s, values), H, zone, 1.2)}</g>`, { left: mm(w - zone) })) : null,
      column({ left: '8mm', top: '7mm', bottom: '6mm', right: mm(zone + 7) },
        title(ctx, s.titleSize, cols === 2 ? 2 : 3, cols === 2 ? 17 : 26, { textTransform: 'uppercase', lineHeight: 1.05, flex: 'none' }),
        small(s, fill(s.artistText, values), 8, { margin: '1.5mm 0 4mm' }, 2, 8),
        rows(s, tracks, (t) => [num(pad(t.number), { fontWeight: 800, color: t.numberColor || s.ink }), fitTitle(t), time(t, { opacity: 1 })], { cols, max: n <= 6 ? 4.6 : 3.2, gap: '5mm' }),
        small(s, fill(s.infoText, values), 6.5, { marginTop: '3mm' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.bg },
      later(ctx, 120, 91, () => crop(s, wordOf(s, values), 120, 91)),
      column({ left: '8mm', right: '8mm', top: '95mm', bottom: '6mm', justifyContent: 'space-between' },
        title(ctx, s.titleSize * 1.2, 2, 14, { textTransform: 'uppercase', lineHeight: 1.08, textWrap: 'wrap' }),
        small(s, fill(s.artistText, values), 9, {}, 1, 5)));
  },
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.bg }, later(ctx, 120, 120, () => crop(s, wordOf(s, values)[0], 120, 120, 0.72)));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// ---------------------------------------------------------- Números grandes

const numeros = template({
  id: 'b-numeros-2', category: 'Básicas', name: 'Números grandes',
  description: 'La numeración manda: un número enorme en portada y uno grande por canción.',
  colors: [['bg', 'Fondo', '#101010'], ['ink', 'Texto', '#F5F5F0'], ['accent', 'Números', '#F5D90A']],
  fonts: [['Título y números', 'title', 'Archivo Black', 400, 20], ['Lista', 'list', 'Space Grotesk', 700, 8]],
  defaults: { infoText: INFO },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Amarillo', style: {} },
    { name: 'Papel y rojo', style: { bg: '#F2EFE8', ink: '#121212', accent: '#E8321A' } },
    { name: 'Azul y menta', style: { bg: '#12217A', ink: '#FFFFFF', accent: '#8CF0C8' } },
    { name: 'Rosa', style: { bg: '#F7B7CB', ink: '#2A0713', accent: '#B3123F' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const n = tracks.length;
    const cols = colsFor(s, n, 15);
    const big = n <= 2 ? 4.4 : n <= 6 ? 3 : cols === 2 ? 1.8 : 2.3;
    return layer({ background: s.bg },
      column({ left: '8mm', right: '8mm', top: '7mm', bottom: '6mm' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '5mm', flex: 'none', marginBottom: '3mm' } },
          title(ctx, s.titleSize * (n <= 6 ? 1.6 : 1), 2, n <= 6 ? 26 : 15, { textTransform: 'uppercase' }) || h('span'),
          small(s, fill(s.artistText, values), 8, { maxWidth: '38%', textAlign: 'right', color: s.accent, flex: '0 1 auto' }, 3, 12)),
        rows(s, tracks, (t) => [
          num(pad(t.number), { fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: `${big}em`, lineHeight: 0.8, width: '1.62em', letterSpacing: '-0.03em', color: 'transparent', WebkitTextStroke: `0.32mm ${t.numberColor || s.accent}` }),
          fitTitle(t), time(t, { opacity: 1 }),
        ], { cols, min: big * 0.84, max: big * 1.5, gap: '6mm' }),
        small(s, fill(s.infoText, values), 6.5, { marginTop: '2.5mm' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    const n = Math.max(1, tracks.length);
    return layer({ background: s.bg },
      later(ctx, 120, 90, (W, H) => {
        // Tantos contornos como canciones, uno detrás de otro; el último, macizo.
        const m = sizeOf(String(n), s.titleFont, s.titleWeight);
        const [dx, dy] = n > 1 ? [Math.min(30, n * 3), Math.min(17, n * 1.8)] : [0, 0];
        const k = Math.min((W - 16 - dx) / (m.r + m.l), (H - 12 - dy) / m.up);
        const step = Math.max(1, n - 1);
        return Array.from({ length: n }, (_, i) => {
          const back = 1 - i / step;
          return word(s, n, 8 + m.l * k + dx * back, H - 4 - dy * back, 100 * k, `fill="${col(i === n - 1 ? s.accent : s.bg)}" stroke="${col(s.accent)}" stroke-width="0.45" stroke-linejoin="round"`);
        }).join('');
      }),
      column({ left: '8mm', right: '8mm', top: '91mm', bottom: '6mm', justifyContent: 'space-between' },
        title(ctx, s.titleSize * 1.15, 2, 17, { textTransform: 'uppercase' }),
        small(s, fill(s.artistText, values), 9, {}, 1, 5)));
  },
  renderDisc(ctx) {
    const { style: s, tracks } = ctx;
    const n = Math.max(1, tracks.length);
    return layer({ background: s.bg }, later(ctx, 120, 120, () => {
      const m = sizeOf('00', s.titleFont, s.titleWeight);
      const rings = n > 18 ? [Math.ceil(n * 0.6), n - Math.ceil(n * 0.6)] : [n];
      const high = 25 / rings.length - (rings.length - 1);
      let i = 0;
      return rings.map((count, j) => {
        // Pegados al filo de su corona: cuanto más fuera, más grandes.
        const edge = 46.5 - j * (high + 2);
        const k = Math.min(high / m.up, (TAU * edge * 0.94) / (count * m.w + TAU * 0.94 * m.up));
        const base = edge - m.up * k;
        return Array.from({ length: count }, (_, c) => {
          i += 1;
          return `<g transform="rotate(${f((c * 360) / count)} 60 60)">${word(s, pad(i), 60, 60 - base, 100 * k, `text-anchor="middle" stroke="${col(s.accent)}" stroke-width="0.4" stroke-linejoin="round" fill="${i === 1 ? col(s.accent) : 'none'}"`)}</g>`;
        }).join('');
      }).join('');
    }));
  },
  discText: (s) => ({ color: s.ink }),
});

// --------------------------------------------------------- Panel de salidas

const flap = (s, x, y, w, hgt, on) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(hgt)}" rx="${f(w * 0.09)}" fill="${col(on || s.shade)}"/>`;
const slit = (s, x, y, w, hgt) => `<rect x="${f(x - 0.1)}" y="${f(y + hgt / 2 - 0.17)}" width="${f(w + 0.2)}" height="0.34" fill="${col(s.bg)}"/>`;
/** Palabras en líneas de `max` letras, sin partir ninguna. */
function wrap(value, max) {
  const out = [];
  for (const w of value.split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last && [...last].length + 1 + [...w].length <= max) out[out.length - 1] = `${last} ${w}`; else out.push(w);
  }
  return out;
}
/** Hora de la primera canción: [horas, minutos]. */
const startOf = (s, values) => (fill(s.startText, values).match(/(\d{1,2}):(\d{2})/) || [0, 21, 0]).slice(1).map(Number);
const salidas = template({
  id: 'x-salidas-2', category: 'Experimentales', name: 'Panel de salidas',
  description: 'Un panel de lamas de aeropuerto: cada canción sale a su hora.',
  colors: [['bg', 'Fondo', '#0E1013'], ['shade', 'Lamas', '#24282F'], ['ink', 'Letras', '#FFD53D'], ['accent', 'Rótulos', '#FFFFFF']],
  fonts: [['Lamas de portada', 'title', 'Oswald', 600, 14], ['Lista', 'list', 'JetBrains Mono', 700, 7.4]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['boardText', 'Rótulo del panel'], ['timeText', 'Columna de la hora'], ['songText', 'Columna de la canción'], ['longText', 'Columna de la duración'], ['startText', 'Hora de la primera (hh:mm)']],
  defaults: { infoText: INFO, boardText: 'Salidas', timeText: 'Hora', songText: 'Destino', longText: 'Dura', startText: '21:00' },
  textOn: [['ink', ['shade', 'bg'], 4.5], ['accent', ['bg', 'shade'], 4.5]],
  presets: [
    { name: 'Amarillo', style: {} },
    { name: 'Blanco', style: { bg: '#15171A', shade: '#2B2F35', ink: '#FFFFFF', accent: '#FF8A3D' } },
    { name: 'Azul terminal', style: { bg: '#0A2A66', shade: '#143C8A', ink: '#FFFFFF', accent: '#FFD53D' } },
    { name: 'Papel', style: { bg: '#E9E4D8', shade: '#FFFFFF', ink: '#17181A', accent: '#A8321C' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const n = tracks.length;
    const cols = colsFor(s, n);
    const [hh, mi] = startOf(s, values);
    let clock = (hh * 60 + mi) * 60;
    const start = tracks.map((t) => { const now = clock; clock += t.seconds || 0; return now; });
    const hm = (v) => `${pad(Math.floor(v / 3600) % 24)}:${pad(Math.floor(v / 60) % 60)}`;
    // Una lama por letra: la letra es de ancho fijo (0,6 em) y va separada 0,16 em.
    const flaps = { letterSpacing: '0.16em', background: `repeating-linear-gradient(90deg, ${s.shade} 0 0.7em, ${s.bg} 0.7em 0.76em)`, paddingLeft: '0.05em', lineHeight: 1.5, boxSizing: 'border-box' };
    const cell = (chars) => ({ ...flaps, flex: 'none', width: `${chars * 0.76}em`, overflow: 'hidden', whiteSpace: 'pre' });
    const head = (value, style = {}) => text(value, [s.listFont, 700, s.listSize], { color: s.accent, overflow: 'hidden', whiteSpace: 'nowrap', ...style });
    // Con pocas canciones, el panel se completa con líneas en blanco.
    const lines = tracks.concat(Array.from({ length: Math.max(0, (n <= 2 ? 6 : 9) - n) }, () => null));
    const heads = [s.timeText, s.songText, s.longText].map((v) => fill(v, values));
    const row = { fontSize: `${s.listSize}pt`, display: 'flex', gap: '0.76em', flex: '1 1 0', minWidth: 0 };
    return layer({ background: s.bg },
      column({ left: '6mm', right: '6mm', top: '6mm', bottom: '6mm' },
        h('div', { style: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '5mm', flex: 'none', marginBottom: '4mm' } },
          h('div', { style: { minWidth: 0, flex: '1 1 0' } },
            title(ctx, s.titleSize * (n <= 6 ? 2 : 1.4), 2, n <= 6 ? 26 : 14, { textTransform: 'uppercase', color: s.ink, lineHeight: 1.1 }),
            small(s, fill(s.artistText, values).toUpperCase(), 7.5, { color: s.accent, marginTop: '1mm' }, 2, 7)),
          fill(s.boardText, values) ? coverTitle(fill(s.boardText, values), [s.titleFont, s.titleWeight, s.titleSize], { flex: 'none', background: s.accent, color: s.bg, padding: '0.6mm 2.4mm 0.9mm', lineHeight: 1.2 }, 1, 9) : null),
        heads.some(Boolean) ? h('div', { style: { display: 'flex', gap: '5mm', flex: 'none', marginBottom: '1mm' } },
          ...Array.from({ length: cols }, () => h('div', { style: row }, head(heads[0], { width: `${5 * 0.76}em`, flex: 'none' }), head(heads[1], { flex: '1 1 0' }), cols === 1 ? head(heads[2], { width: `${5 * 0.76}em`, flex: 'none' }) : null))) : null,
        rows(s, lines, (t) => (!t ? [num(' ', cell(5)), num(' ', { ...flaps, flex: '1 1 auto', whiteSpace: 'pre' }), num(' ', cell(5))] : [
          num(hm(start[t.index]), cell(5)),
          fitTitle(t, { ...flaps, color: t.numberColor || s.ink }, (x) => x.toUpperCase()),
          cols === 1 ? num(String(t.duration).padStart(5), { ...cell(5), color: s.accent }) : null,
        ]), { up: 1, cols, min: 1.62, max: 2.6, gap: '5mm', row: { gap: '0.76em' } }),
        small(s, fill(s.infoText, values), 6.5, { marginTop: '3mm', color: s.accent }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const [name, artist] = [s.titleText, s.artistText].map((v) => fill(v, values).toUpperCase());
    const board = fill(s.boardText, values);
    const y0 = board ? 21 : 4;
    const longest = Math.max(6, ...`${name} ${artist}`.split(/\s+/).map((x) => [...x].length));
    let [n, lines, w, tall] = [];
    for (n = longest; ; n += 1) {
      w = 112 / n;
      tall = w * 1.42;
      const a = wrap(name, n);
      const b = wrap(artist, n);
      lines = [...a.map((v) => [v, s.ink]), ...(a.length && b.length ? [['', s.ink]] : []), ...b.map((v) => [v, s.accent])];
      if ((lines.length + 1) * tall <= 120 - y0 || n > 40) break;
    }
    const count = Math.max(lines.length, Math.floor((116 - y0) / tall));
    const from = Math.min(1, count - lines.length);
    const high = (116 - y0) / count;
    let body = '';
    for (let j = 0; j < count; j += 1) {
      const [line = '', color = s.ink] = lines[j - from] || [];
      [...line].concat(Array(n).fill(' ')).slice(0, n).forEach((ch, i) => {
        const [x, y] = [4 + i * w, y0 + j * high];
        const inner = [x + w * 0.04, y + high * 0.03, w * 0.92, high * 0.94];
        body += flap(s, ...inner);
        if (ch !== ' ') body += word(s, ch, x + w / 2, y + high * 0.5 + tall * 0.27, Math.min(tall * 0.68, w * 1.02), `text-anchor="middle" fill="${col(color)}"`);
        body += slit(s, ...inner);
      });
    }
    return layer({ background: s.bg },
      board ? column({ left: '4mm', right: '4mm', top: '4mm', height: '14mm', background: s.accent, justifyContent: 'center', padding: '0 4mm', boxSizing: 'border-box' }, coverTitle(board, [s.titleFont, s.titleWeight, 24], { color: s.bg, lineHeight: 1.15 }, 1, 13)) : null,
      art(120, 120, body));
  },
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    // La hora de salida en cuatro lamas alrededor del agujero.
    const [w, tall] = [30.5, 36.5];
    return layer({ background: s.bg }, later(ctx, 120, 120, () => [...startOf(s, values).map(pad).join('')].map((ch, i) => {
      const [x, y] = [60 + (i % 2 ? 0.5 : -w - 0.5), 60 + (i > 1 ? 0.5 : -tall - 0.5)];
      const m = sizeOf(ch, s.titleFont, s.titleWeight);
      const k = Math.min((tall * 0.76) / m.up, (w * 0.8) / m.w);
      return flap(s, x, y, w, tall) + word(s, ch, x + w / 2, y + tall / 2 + (m.up * k) / 2, 100 * k, `text-anchor="middle" fill="${col(s.ink)}"`) + slit(s, x, y, w, tall);
    }).join('')));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// -------------------------------------------------------------- Brutalista

/** Reparte las palabras en `k` líneas lo más parejas posible (por ancho). */
function even(words, k, wide) {
  const sum = (a, b) => wide(words.slice(a, b).join(' '));
  let best = null;
  const go = (from, left, cuts, worst) => {
    if (best && worst >= best.worst) return;
    if (left === 1) {
      const all = Math.max(worst, sum(from, words.length));
      if (!best || all < best.worst) best = { worst: all, cuts: [...cuts, words.length] };
      return;
    }
    for (let i = from + 1; i <= words.length - left + 1; i += 1) go(i, left - 1, [...cuts, i], Math.max(worst, sum(from, i)));
  };
  go(0, k, [], 0);
  return best.cuts.map((c, i) => words.slice(i ? best.cuts[i - 1] : 0, c).join(' '));
}
/** Título que llena una caja: cada línea, a todo el ancho; se elige el número de líneas que más llena. */
function poster(s, value, w, hgt, color, { gap = 0.1, tallest = 0.6, stretch = 1 } = {}) {
  const words = value.split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const wide = (v) => sizeOf(v, s.titleFont, s.titleWeight).w;
  let best = null;
  for (let k = 1; k <= Math.min(words.length, 7); k += 1) {
    const lines = even(words, k, wide).map((v) => {
      const m = sizeOf(v, s.titleFont, s.titleWeight);
      const size = Math.min(w / (m.l + m.r), (hgt * tallest) / (m.up + m.down));
      return { v, m, size, up: (m.up + m.down) * size };
    });
    const high = lines.reduce((a, l) => a + l.up * (1 + gap), 0) - lines[0].up * gap;
    const fit = Math.min(1, hgt / high);
    const ink = lines.reduce((a, l) => a + l.up * (l.m.l + l.m.r) * l.size, 0) * fit * fit;
    if (!best || ink > best.ink) best = { ink, lines, fit, high: high * fit };
  }
  // Si sobra alto, la letra se estira un poco hacia arriba (`stretch`, como mucho).
  const tall = Math.min(stretch, hgt / best.high);
  let y = 0;
  return `<g transform="translate(0 ${f(hgt)}) scale(1 ${f(tall)})">${best.lines.reverse().map(({ v, m, size, up }) => {
    const k = size * best.fit;
    const out = word(s, v, m.l * k, y - m.down * k, 100 * k, `fill="${col(color)}"`);
    y -= up * best.fit * (1 + gap);
    return out;
  }).join('')}</g>`;
}
/** Una cifra que llena su hueco, pegada arriba a la izquierda. */
function figure(s, n, w, hgt, color) {
  const m = sizeOf(String(n), s.titleFont, s.titleWeight);
  const k = Math.min(hgt / m.up, w / (m.l + m.r));
  return word(s, n, m.l * k, m.up * k, 100 * k, `fill="${col(color)}"`);
}
const brutalista = template({
  id: 'brutalist-2', category: 'Clásicas', name: 'Brutalista',
  description: 'Rejilla negra gruesa y el título a todo lo que da la casilla.',
  colors: [['bg', 'Fondo', '#F2F1EC'], ['ink', 'Texto y rejilla', '#0B0B0B'], ['accent', 'Casilla de color', '#FF4B12'], ['accentInk', 'Texto de la casilla', '#0B0B0B']],
  fonts: [['Título y cifras', 'title', 'Archivo Black', 400, 30], ['Lista', 'list', 'Space Grotesk', 700, 7.8]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos'], ['countText', 'Palabra de la casilla']],
  options: [{ key: 'line', label: 'Grosor de la rejilla', type: 'number', min: 0.6, max: 3, step: 0.1, unit: 'mm' }],
  defaults: { infoText: '{total}[ · {fecha}]', countText: 'canciones', line: 1.6 },
  textOn: [['ink', ['bg'], 7], ['accentInk', ['accent'], 4.5]],
  presets: [
    { name: 'Naranja', style: {} },
    { name: 'Rosa y verde', style: { bg: '#F7B9D4', ink: '#0C2A1C', accent: '#19B36B', accentInk: '#0C2A1C' } },
    { name: 'Azul', style: { bg: '#FFFFFF', ink: '#0A0A0A', accent: '#2438F0', accentInk: '#FFFFFF' } },
    { name: 'En negativo', style: { bg: '#0B0B0B', ink: '#F2F1EC', accent: '#E8FF3A', accentInk: '#0B0B0B' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const n = tracks.length;
    const B = `${s.line}mm solid ${s.ink}`;
    const thin = f(s.line * 0.35);
    const cols = colsFor(s, n, 7);
    const top = n <= 2 ? 64 : n <= 7 ? 50 : n > 18 ? 26 : 38;
    const side = w * 0.27;
    const info = [fill(s.artistText, values), fill(s.infoText, values)];
    const count = fill(`${n} ${s.countText || ''}`, values).replace(/^\d+\s*/, '');
    return layer({ background: s.bg },
      column({ inset: '5mm', border: B, boxSizing: 'border-box' },
        h('div', { style: { display: 'flex', flex: 'none', height: mm(top), borderBottom: B, boxSizing: 'border-box' } },
          h('div', { style: { flex: '1 1 0', position: 'relative' } },
            later(ctx, w - 10 - 3 * s.line - side - 5, top - s.line - 5, (a, b) => poster(s, fill(s.titleText, values).toUpperCase(), a, b, s.ink), { left: '2.5mm', top: '2.5mm' })),
          h('div', { style: { width: mm(side), flex: 'none', borderLeft: B, background: s.accent, position: 'relative' } },
            later(ctx, side - 5, Math.min(26, top * 0.5), (a, b) => figure(s, n, a, b, s.accentInk), { left: '2.5mm', top: '2.5mm' }),
            column({ left: '2.5mm', right: '2mm', bottom: '2mm' }, small(s, count, 8, { color: s.accentInk }, 1, 5)))),
        info.some(Boolean) ? h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '4mm', alignItems: 'center', flex: 'none', borderBottom: B, padding: '1.4mm 2.5mm' } },
          small(s, info[0], 8, { flex: '0 1 auto' }, 2, 7) || h('span'), small(s, info[1], 8, { flex: 'none' }, 1, 4)) : null,
        rows(s, tracks, (t) => [num(pad(t.number), { fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: '1.15em', width: '1.8em', color: t.numberColor || s.ink }), fitTitle(t), time(t, { opacity: 1 })], {
          cols, max: 99, min: 1.45, gap: 0, row: { padding: '0 2.5mm', borderBottom: `${thin}mm solid ${s.ink}` }, colStyle: (c) => ({ borderLeft: c ? B : 'none', marginBottom: `-${thin}mm` }),
        })));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    const B = `${f(s.line * 1.35)}mm solid ${s.ink}`;
    return layer({ background: s.bg },
      column({ inset: '5mm', border: B, boxSizing: 'border-box' },
        h('div', { style: { display: 'flex', flex: 'none', height: '29mm', borderBottom: B, boxSizing: 'border-box' } },
          h('div', { style: { width: '42mm', flex: 'none', background: s.accent, borderRight: B, position: 'relative' } },
            later(ctx, 34, 20.5, (a, b) => figure(s, tracks.length, a, b, s.accentInk), { left: '3mm', top: '3mm' })),
          h('div', { style: { flex: '1 1 0', minWidth: 0, padding: '3mm', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } },
            small(s, fill(s.artistText, values), 13, { lineHeight: 1.1 }, 4, 16) || h('span'), small(s, fill(s.infoText, values), 7.5, {}, 1, 4))),
        h('div', { style: { flex: '1 1 0', position: 'relative' } }, later(ctx, 99, 71, (a, b) => poster(s, fill(s.titleText, values).toUpperCase(), a, b, s.ink, { tallest: 1, stretch: 1.4 }), { left: '3.3mm', top: '3mm' }))));
  },
  renderDisc({ style: s }) {
    const L = s.line * 1.35;
    const bar = (x, y, w, H) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(H)}" fill="${col(s.ink)}"/>`;
    const ring = (r, inside) => `<circle cx="60" cy="60" r="${r}" fill="${inside}" stroke="${col(s.ink)}" stroke-width="${f(L)}"/>`;
    return layer({ background: s.bg }, art(120, 120, `<rect width="60" height="60" fill="${col(s.accent)}"/>${bar(78, 60, 42, 60)}`
      + bar(0, 60 - L / 2, 120, L) + bar(60 - L / 2, 0, L, 60) + bar(60, 32 - L / 2, 60, L) + bar(0, 86 - L / 2, 78, L) + ring(22, col(s.bg)) + ring(49.4, 'none')));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// ---------------------------------------------------------- Línea de metro

/** Recorrido con las esquinas redondeadas: el trazo y, para situar estaciones, el punto a la parte `k` del camino. */
function route(points, r = 9) {
  let d = `M${points[0].map(f).join(' ')}`;
  const dots = [points[0]];
  const go = ([ax, ay], [bx, by], k) => [ax + (bx - ax) * k, ay + (by - ay) * k];
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i];
    const next = points[i + 1];
    if (!next) { d += `L${p.map(f).join(' ')}`; dots.push(p); break; }
    const near = (q) => go(p, q, Math.min(0.5, r / Math.hypot(p[0] - q[0], p[1] - q[1])));
    const [a, b] = [near(points[i - 1]), near(next)];
    d += `L${a.map(f).join(' ')}Q${p.map(f).join(' ')} ${b.map(f).join(' ')}`;
    for (let k = 0; k <= 10; k += 1) dots.push(go(go(a, p, k / 10), go(p, b, k / 10), k / 10));
  }
  const steps = dots.slice(1).map((p, i) => Math.hypot(p[0] - dots[i][0], p[1] - dots[i][1]));
  const total = steps.reduce((a, b) => a + b, 0);
  const point = (k) => {
    let left = k * total;
    let i = 0;
    while (i < steps.length - 1 && left > steps[i]) { left -= steps[i]; i += 1; }
    return go(dots[i], dots[i + 1], steps[i] ? left / steps[i] : 0);
  };
  return { d, point };
}
const rail = (d, color, w = 4.6) => `<path d="${d}" fill="none" stroke="${col(color)}" stroke-width="${w}" stroke-linejoin="round"/>`;
const stop = ([x, y], s, r = 1.5) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col(s.bg)}"/>`;
const change = ([x, y], s, r = 4) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${col(s.bg)}" stroke="${col(s.ink)}" stroke-width="1.5"/>`;
const metro = template({
  id: 'x-metro-2', category: 'Experimentales', name: 'Línea de metro',
  description: 'El disco es una línea de metro: cada canción, una estación.',
  colors: [['bg', 'Fondo', '#FFFFFF'], ['c1', 'Línea del disco', '#E1251B'], ['c2', 'Línea 2', '#1E6FD9'], ['c3', 'Línea 3', '#F2B400'], ['ink', 'Texto', '#16181D']],
  fonts: [['Título', 'title', 'Poppins', 700, 24], ['Lista', 'list', 'Poppins', 500, 7.8]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoMap', label: 'Las otras líneas en la lista' }],
  textOn: [['ink', ['bg'], 4.5], ['c1', ['bg'], 2.2], ['c2', ['bg'], 1.8], ['c3', ['bg'], 1.5]],
  presets: [
    { name: 'Plano', style: {} },
    { name: 'Noche', style: { bg: '#14161B', c1: '#FFC21A', c2: '#3E8BFF', c3: '#F0503C', ink: '#F4F4F2' } },
    { name: 'Verde', style: { bg: '#F4F1E8', c1: '#0E8A5F', c2: '#F08A24', c3: '#7E4BB8', ink: '#1A2420' } },
    { name: 'Violeta', style: { bg: '#FFFFFF', c1: '#7A2BC2', c2: '#12B5A6', c3: '#FF7AA8', ink: '#1C1426' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const x = 11;
    const gap = 6;
    const top = n <= 6 ? 52 : n > 18 ? 33 : 39;
    const x2 = x + (w - 16 + gap) / 2; // la segunda columna
    // La línea baja del borde, pasa por el título y sigue por las canciones hasta salir por abajo.
    const line = (cols === 2 ? rail(route([[x, top - 5], [x2, top - 5], [x2, H + 4]]).d, s.c1) : '') + rail(`M${x} -4V${H + 4}`, s.c1) + change([x, (top - 5) / 2 + 3], s, 5);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoMap', () => art(w, H, rail(route([[w - 30, -4], [w - 30, 6], [w + 4, 40]]).d, s.c2) + rail(route([[w - 14, -4], [w - 14, 8], [w + 4, 26]]).d, s.c3))),
      art(w, H, line),
      column({ left: '20mm', right: '36mm', top: '6mm', height: mm(top - 11), justifyContent: 'center' },
        title(ctx, s.titleSize * (n <= 6 ? 1.3 : 1), 2, top - 21, { lineHeight: 1.05, letterSpacing: '-0.02em' }),
        small(s, fill(s.artistText, values), 8.5, { marginTop: '1.2mm' }, 2, 8)),
      column({ left: mm(x - 3), right: '8mm', top: mm(top), bottom: '11mm' },
        rows(s, tracks, (t) => {
          const end = t.index === 0 || t.index === n - 1;
          return [h('span', { style: { flex: 'none', width: '6mm', height: '6mm', margin: '-2mm 0', background: `radial-gradient(circle, ${s.bg} 0 ${end ? 1.9 : 1.35}mm, transparent ${end ? 1.95 : 1.4}mm)` } }),
            fitTitle(t, { fontWeight: end ? 700 : s.listWeight, color: t.numberColor || s.ink }), time(t)];
        }, { cols, max: n <= 6 ? 4.4 : 3.2, gap: mm(gap) })),
      column({ left: '18mm', right: '8mm', bottom: '5.5mm' }, small(s, fill(s.infoText, values), 6.5, { fontWeight: 500 }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    const main = route([[126, 14], [96, 14], [62, 48], [34, 48], [15, 67], [15, 99]], 10);
    const n = Math.max(1, tracks.length);
    const stops = Array.from({ length: n }, (_, i) => main.point(n === 1 ? 0.45 : 0.07 + (i / (n - 1)) * 0.75));
    return layer({ background: s.bg, overflow: 'hidden' },
      art(120, 120, rail(route([[-6, 22], [32, 22], [84, 74], [126, 74]], 10).d, s.c2, 6) + rail(route([[52, -6], [52, 14], [104, 66], [104, 90], [126, 112]], 10).d, s.c3, 6)
        + rail(main.d, s.c1, 6) + stops.map((p) => stop(p, s, n > 18 ? 1.35 : 1.8)).join('') + change([15, 99], s, 6)),
      column({ left: '27mm', right: '10mm', top: '80mm', bottom: '7mm', justifyContent: 'center' },
        title(ctx, s.titleSize * 1.25, 3, 23, { lineHeight: 1.02, letterSpacing: '-0.02em' }),
        small(s, fill(s.artistText, values), 9.5, { marginTop: '1.5mm' }, 2, 8)));
  },
  renderDisc(ctx) {
    const { style: s, tracks } = ctx;
    const n = Math.max(1, tracks.length);
    const stops = Array.from({ length: n }, (_, i) => at(60, 60, 36, (i / n) * TAU).split(' ').map(Number));
    return layer({ background: s.bg }, art(120, 120, rail(route([[-6, 26], [26, 26], [94, 94], [126, 94]], 12).d, s.c2, 6) + rail(route([[86, -6], [86, 34], [34, 86], [34, 126]], 12).d, s.c3, 6)
      + `<circle cx="60" cy="60" r="36" fill="none" stroke="${col(s.c1)}" stroke-width="7"/><circle cx="60" cy="60" r="22" fill="${col(s.bg)}" stroke="${col(s.ink)}" stroke-width="2"/>`
      + stops.map((p) => stop(p, s, n > 24 ? 1.6 : 2.1)).join('')));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// ----------------------------------------------------- Anillos por duración

/** Un anillo por canción, de fuera adentro; el más largo da tres cuartos de vuelta. */
function hoops(s, tracks, cx, cy, r0, r1, numbers = false) {
  const len = secs(tracks);
  const max = Math.max(...len);
  const step = (r1 - r0) / len.length;
  const w = Math.min(step * 0.74, 22);
  const inks = [s.c1, s.c2, s.c3];
  return len.map((v, i) => {
    const r = r1 - step * (i + 0.5);
    const a = (v / max) * TAU * 0.75;
    return `<path d="${arc(cx, cy, r, a, TAU * 0.75)}" fill="none" stroke="${col(s.ink)}" stroke-width="0.25" opacity="0.45"/><path d="${arc(cx, cy, r, 0, a)}" fill="none" stroke="${col(inks[i % 3])}" stroke-width="${f(w)}"/>`
      + (numbers && step > 1.7 ? `<text x="${f(cx - 1.2)}" y="${f(cy - r + Math.min(step * 0.3, 0.8))}" font-family="${fam(s.listFont)}" font-weight="700" font-size="${f(Math.min(step * 0.95, 2.4))}" text-anchor="end" fill="${col(s.ink)}">${i + 1}</text>` : '');
  }).join('');
}
const anillos = template({
  id: 'x-anillos-2', category: 'Experimentales', name: 'Anillos por duración',
  description: 'Un anillo por canción: cuanto más dura, más vuelta da.',
  colors: [['bg', 'Fondo', '#0F3D31'], ['c1', 'Anillo 1', '#F6C3D2'], ['c2', 'Anillo 2', '#F28C28'], ['c3', 'Anillo 3', '#F7EBD3'], ['ink', 'Texto', '#F7EBD3']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 700, 22], ['Lista', 'list', 'DM Sans', 700, 7.8]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoRings', label: 'Anillos de la lista' }],
  textOn: [['ink', ['bg'], 4.5], ['c1', ['bg'], 3], ['c2', ['bg'], 3], ['c3', ['bg'], 3]],
  presets: [
    { name: 'Verde y rosa', style: {} },
    { name: 'Papel', style: { bg: '#F3EEE2', c1: '#D9381E', c2: '#1D3C8F', c3: '#B87400', ink: '#1B1A17' } },
    { name: 'Vino', style: { bg: '#5B0F2B', c1: '#FF8A6B', c2: '#F9D7C3', c3: '#F07FC0', ink: '#FFF1E6' } },
    { name: 'Cielo', style: { bg: '#BFDDF2', c1: '#12306B', c2: '#D23318', c3: '#2E6FB0', ink: '#0E2350' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const info = small(s, fill(s.infoText, values), 6.5, {}, 1, 4);
    const songs = rows(s, tracks, (t) => [num(t.number, { width: '1.5em', color: t.numberColor || [s.c1, s.c2, s.c3][t.index % 3] }), fitTitle(t), time(t, { opacity: 1 })], { cols, max: n <= 6 ? 4.6 : 3.4 });
    if (cols === 2) {
      return layer({ background: s.bg },
        deco(s, 'decoRings', () => art(44, 40, hoops(s, tracks, 22, 20, 3.5, 19), { left: mm(w - 50), top: '4mm' })),
        column({ left: '8mm', right: '56mm', top: '7mm', height: '35mm', gap: '2mm' }, title(ctx, s.titleSize, 4, 23), small(s, fill(s.artistText, values), 8, {}, 3, 10)),
        column({ left: '8mm', right: '8mm', top: '46mm', bottom: '6mm', gap: '2mm' }, songs, info));
    }
    const side = w * 0.42;
    const R = side / 2 + 2;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoRings', () => art(side + 6, 2 * R, hoops(s, tracks, R, R, R * 0.16, R - 0.5, true), { left: mm(w - side - 6), top: mm(H - 2 * R - 5) })),
      column({ left: mm(w - side - 1), right: '7mm', top: '7mm', height: mm(H - 2 * R - 14), gap: '2mm' },
        title(ctx, s.titleSize, 4, H - 2 * R - 24, { lineHeight: 0.98, letterSpacing: '-0.02em' }), small(s, fill(s.artistText, values), 8, {}, 2, 7)),
      column({ left: '8mm', width: mm(w - side - 17), top: '7mm', bottom: '6mm', gap: '3mm' }, songs, info));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      art(120, 120, hoops(s, tracks, 58, 62, 9, 56)),
      column({ left: '7mm', width: '48mm', top: '7mm', height: '50mm', gap: '2.5mm' },
        title(ctx, s.titleSize * 1.3, 5, 36, { lineHeight: 0.96, letterSpacing: '-0.025em', textWrap: 'wrap' }),
        small(s, fill(s.artistText, values), 9.5, {}, 3, 12)));
  },
  renderDisc: ({ style: s, tracks }) => layer({ background: s.bg }, art(120, 120, hoops(s, tracks, 60, 60, 21.5, 48.5))),
  discText: (s) => ({ color: s.ink }),
});

// ------------------------------------------------------------------- Reloj

/** Blanco o negro, lo que se lea mejor sobre un color. */
const onTone = (hex) => (contrastRatio('#111111', col(hex)) > contrastRatio('#FFFFFF', col(hex)) ? '#111111' : '#FFFFFF');
/** La esfera: un sector por canción según lo que dura y, fuera, una raya por minuto. */
function dial(s, tracks, cx, cy, r0, r1, ticks = 5) {
  const len = secs(tracks);
  const total = len.reduce((a, b) => a + b, 0);
  const inks = [s.c1, s.c2, s.c3];
  const n = len.length;
  let [a, out] = [0, ''];
  len.forEach((v, i) => {
    const b = a + (v / total) * TAU;
    const tone = n > 1 && i === n - 1 && i % 3 === 0 ? s.c2 : inks[i % 3]; // la última no repite el color de la primera
    out += `<path d="${sector(cx, cy, r0, r1, a, b)}" fill="${col(tone)}" fill-rule="evenodd" stroke="${col(s.bg)}" stroke-width="${n > 1 ? 0.7 : 0}"/>`;
    const r = r0 + (r1 - r0) * 0.76;
    const size = Math.min((r1 - r0) * 0.26, (b - a) * r * 0.62, 5.2);
    if (size > 1.6) {
      const [x, y] = at(cx, cy, r, n > 1 ? (a + b) / 2 : 0).split(' ').map(Number);
      out += `<text x="${x}" y="${f(y + size * 0.36)}" font-family="${fam(s.listFont)}" font-weight="700" font-size="${f(size)}" text-anchor="middle" fill="${onTone(tone)}">${i + 1}</text>`;
    }
    a = b;
  });
  const minutes = Math.max(1, total / 60);
  const each = minutes > 90 ? 2 : minutes < 12 ? 0.25 : 1; // en un sencillo, cada cuarto de minuto
  const group = each < 1 ? 4 : 5;
  for (let i = 0; i * each < minutes - each * 0.4; i += 1) {
    const big = i % group === 0;
    const t = ((i * each) / minutes) * TAU;
    out += `<path d="M${at(cx, cy, r1 + 1.2, t)}L${at(cx, cy, r1 + (big ? ticks : ticks * 0.62), t)}" stroke="${col(s.ink)}" stroke-width="${big ? 0.9 : 0.3}"/>`;
  }
  return out;
}
const reloj = template({
  id: 'x-reloj-2', category: 'Experimentales', name: 'Reloj',
  description: 'El disco entero en una esfera: cada canción ocupa el tiempo que dura.',
  colors: [['bg', 'Fondo', '#F6F2E9'], ['c1', 'Color 1', '#17264D'], ['c2', 'Color 2', '#E4532F'], ['c3', 'Color 3', '#9CC3D5'], ['ink', 'Texto', '#141B30']],
  fonts: [['Título', 'title', 'DM Serif Display', 400, 26], ['Lista', 'list', 'DM Sans', 400, 7.8]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoDial', label: 'Esfera de la lista' }],
  textOn: [['ink', ['bg'], 4.5], ['c1', ['bg'], 1.8], ['c2', ['bg'], 1.8], ['c3', ['bg'], 1.4]],
  presets: [
    { name: 'Estación', style: {} },
    { name: 'Noche', style: { bg: '#121826', c1: '#F2C14E', c2: '#E8604C', c3: '#5C7FA8', ink: '#F4EFE2' } },
    { name: 'Ciruela', style: { bg: '#F7E3E6', c1: '#6A1B45', c2: '#E96A8D', c3: '#F0B34C', ink: '#3A0D26' } },
    { name: 'Oliva', style: { bg: '#EEF0E2', c1: '#3F5A2A', c2: '#D98A29', c3: '#A9BE8A', ink: '#1E2A14' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const n = tracks.length;
    const cols = colsFor(s, n, 8);
    const D = n <= 2 ? 74 : n <= 8 ? 62 : n > 18 ? 42 : 58;
    return layer({ background: s.bg },
      deco(s, 'decoDial', () => art(D, D, dial(s, tracks, D / 2, D / 2, D * 0.17, D / 2 - 4.4, 4.2), { left: '6mm', top: '6mm' })),
      column({ left: mm(s.decoDial === false ? 8 : D + 12), right: '8mm', top: '8mm', height: mm(D - 4), justifyContent: 'center', gap: '2.5mm' },
        title(ctx, s.titleSize * (n > 18 ? 0.8 : 1), 5, D - 24, { lineHeight: 1 }),
        small(s, fill(s.artistText, values), 8.5, {}, 3, 11),
        small(s, fill(s.infoText, values), 6.5, { fontWeight: 400 }, 2, 6)),
      column({ left: '8mm', right: '8mm', top: mm(D + 11), bottom: '6mm' },
        rows(s, tracks, (t) => [num(t.number, { width: '1.5em', fontWeight: 700, color: t.numberColor || s.ink }), fitTitle(t), time(t, { opacity: 1 })], { cols, max: 3.2, row: { borderTop: `0.25mm solid ${rgba(s.ink, 0.35)}` } })));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    return layer({ background: s.bg },
      art(120, 120, dial(s, tracks, 60, 60, 29, 50, 6)),
      column({ left: '37mm', width: '46mm', top: '38mm', height: '44mm', justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: '1.5mm' },
        title(ctx, s.titleSize * 0.85, 5, 27, { lineHeight: 0.98 }),
        small(s, fill(s.artistText, values), 8, { maxWidth: '36mm' }, 3, 10)));
  },
  renderDisc: ({ style: s, tracks }) => layer({ background: s.bg }, art(120, 120, dial(s, tracks, 60, 60, 21.5, 44, 5))),
  discText: (s) => ({ color: s.ink }),
});

// ------------------------------------------------------- Recibo de compra

/** Tira de papel cortada en picos por abajo. */
const strip = (color, x, w, hgt, tooth = 3) => {
  const n = Math.round(w / tooth);
  const step = w / n;
  const edge = Array.from({ length: n }, (_, i) => `L${f(x + w - (i + 0.5) * step)} ${f(hgt)}L${f(x + w - (i + 1) * step)} ${f(hgt - step * 0.7)}`).join('');
  return `<path d="M${f(x)} 0H${f(x + w)}V${f(hgt - step * 0.7)}${edge}Z" fill="${col(color)}"/>`;
};
/** Barras de un código de adorno: [inicio, grosor] de 0 a 1. Cada texto tiene el suyo. */
function bars(value, count = 46) {
  const r = seeded(hashSeed(value || 'disco'));
  const list = Array.from({ length: count }, () => [1 + Math.floor(r() * 3), 1 + Math.floor(r() * 2.4)]);
  const all = list.reduce((a, [b, g]) => a + b + g, 0);
  let x = 0;
  return list.map(([b, g]) => { const out = [x / all, b / all]; x += b + g; return out; });
}
const codeOf = (values) => `${values.artista} ${values.titulo}`;
const barcode = (s, values, w, hgt) => art(w, hgt, bars(codeOf(values)).map(([x, b]) => `<rect x="${f(x * w)}" y="0" width="${f(b * w)}" height="${f(hgt)}" fill="${col(s.ink)}"/>`).join(''), { position: 'relative', flex: 'none' });
const cutLine = (s, space = '2mm') => h('div', { style: { borderTop: `0.35mm dashed ${s.ink}`, margin: `${space} 0`, flex: 'none' } });
/** Línea del recibo: rótulo a la izquierda, cifra a la derecha y puntos en medio. */
const bill = (s, label, value, size, style = {}) => (value ? h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '1ch', flex: 'none', color: s.ink, fontFamily: fontStack(s.listFont), fontWeight: 700, fontSize: `${size}pt`, lineHeight: 1.25, ...style } },
  h('span', { text: label, style: { flex: 'none' } }), dots(s), h('span', { text: value, style: { flex: 'none' } })) : null);
const dots = (s) => h('span', { style: { flex: '1 1 0', minWidth: '0.8em', height: '0.35mm', background: `repeating-linear-gradient(90deg, ${s.ink} 0 0.35mm, transparent 0.35mm 1.4mm)`, opacity: 0.7 } });
const recibo = template({
  id: 'ticket-2', category: 'Clásicas', name: 'Recibo de compra',
  description: 'El disco como un recibo largo: título, canciones, total y código de barras.',
  colors: [['paper', 'Papel', '#FAF8F2'], ['ink', 'Tinta', '#1C1B22'], ['back', 'Fondo', '#F2567C']],
  fonts: [['Título', 'title', 'Space Mono', 700, 20], ['Lista', 'list', 'Space Mono', 400, 7.6]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Línea de datos'], ['countText', 'Rótulo de las canciones'], ['totalText', 'Rótulo del total'], ['thanksText', 'Despedida']],
  defaults: { infoText: '{fecha}[ · Nº {disco}]', countText: 'Canciones', totalText: 'Total', thanksText: '' },
  decorations: [{ key: 'decoCode', label: 'Código de barras' }],
  textOn: [['ink', ['paper'], 4.5]],
  presets: [
    { name: 'Rosa', style: {} },
    { name: 'Mostrador verde', style: { paper: '#FFFFFF', ink: '#14231C', back: '#1F7A55' } },
    { name: 'Copia amarilla', style: { paper: '#FBE28A', ink: '#2A2140', back: '#3A2D72' } },
    { name: 'Papel térmico', style: { paper: '#FFFFFF', ink: '#26282C', back: '#A9B4BE' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const x = 7;
    const center = { textAlign: 'center', alignSelf: 'center' };
    return layer({ background: s.back },
      art(w, H, strip(s.paper, x, w - 2 * x, H - 4)),
      column({ left: mm(x + 6), right: mm(x + 6), top: '6mm', bottom: '9mm' },
        title(ctx, s.titleSize * (n <= 6 ? 1.5 : 1), 2, n <= 6 ? 26 : 16, { ...center, textTransform: 'uppercase', lineHeight: 1.05, letterSpacing: '-0.03em', flex: 'none' }),
        small(s, fill(s.artistText, values), 9, { ...center, marginTop: '1mm' }, 2, 8),
        small(s, fill(s.infoText, values), 7, { ...center, fontWeight: 400 }, 1, 4),
        cutLine(s),
        rows(s, tracks, (t) => [num(pad(t.number), { color: t.numberColor || s.ink }), ...(cols === 2 ? [fitTitle(t)] : [fitTitle(t, { flex: '0 1 auto' }), dots(s)]), time(t, { opacity: 1 })], { cols, max: 3.1, gap: '5mm', row: { gap: '0.8em' } }),
        cutLine(s),
        bill(s, fill(s.countText, values), String(n), 8),
        bill(s, fill(s.totalText, values), values.total, 11),
        deco(s, 'decoCode', () => { const el = barcode(s, values, w - 2 * x - 12, n > 18 ? 5 : 8); el.style.marginTop = '2mm'; return el; }),
        small(s, fill(s.thanksText, values), 7, { ...center, marginTop: '1.5mm' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    return layer({ background: s.back },
      art(120, 120, strip(s.paper, 11, 98, 113, 4.2)),
      column({ left: '18mm', right: '18mm', top: '8mm', bottom: '15mm' },
        small(s, fill(s.artistText, values), 11, {}, 2, 11),
        cutLine(s, '3mm'),
        h('div', { style: { flex: '1 1 0', position: 'relative', minHeight: 0 } }, later(ctx, 84, 45, (a, b) => poster(s, fill(s.titleText, values).toUpperCase(), a, b, s.ink, { tallest: 0.8, gap: 0.16, stretch: 1.5 }))),
        cutLine(s, '3mm'),
        bill(s, fill(s.countText, values), String(tracks.length), 10),
        bill(s, fill(s.totalText, values), values.total, 10),
        deco(s, 'decoCode', () => { const el = barcode(s, values, 84, 13); el.style.marginTop = '4mm'; return el; })));
  },
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    // El código de barras, enrollado alrededor del agujero.
    const spin = bars(codeOf(values), 74).map(([x, b], i) => `<path d="${sector(60, 60, 25, i % 9 ? 44 : 46.5, x * TAU, (x + b) * TAU)}" fill="${col(s.ink)}"/>`).join('');
    const ring = (r) => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${col(s.ink)}" stroke-width="0.35" stroke-dasharray="1.6 1.2"/>`;
    return layer({ background: s.paper }, art(120, 120, spin + ring(22.6) + ring(48.4)));
  },
  discText: (s) => ({ color: onTone(s.back), band: s.back }),
  spine: (s) => ({ bg: s.back, ink: onTone(s.back) }),
});

// ------------------------------------------------ Información nutricional

const bar = (s, w, space = 0) => h('div', { style: { borderTop: `${w}mm solid ${s.ink}`, flex: 'none', margin: `${space}mm 0` } });
const fact = (s, label, value, size, font = [s.listFont, 700]) => (value ? h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '3mm', flex: 'none', color: s.ink, fontFamily: fontStack(font[0]), fontWeight: font[1], fontSize: `${size}pt`, lineHeight: 1.25 } },
  h('span', { text: label }), h('span', { text: value, style: { flex: 'none' } })) : null);
const nutricion = template({
  id: 'x-nutricion-2', category: 'Experimentales', name: 'Información nutricional',
  description: 'La etiqueta de un alimento: cada canción con su tanto por ciento del disco.',
  colors: [['bg', 'Etiqueta', '#FFFFFF'], ['ink', 'Tinta', '#0C0C0C'], ['pack', 'Envase', '#F5B700']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 26], ['Lista', 'list', 'Arimo', 500, 7.8]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['countText', 'Rótulo de las canciones'], ['totalText', 'Rótulo de la duración'], ['percentText', 'Rótulo del tanto por ciento'], ['noteText', 'Nota del pie']],
  defaults: { countText: 'Canciones por disco', totalText: 'Duración', percentText: '% del disco*', noteText: '* Porcentaje de la duración total.[ {fecha}.]' },
  textOn: [['ink', ['bg'], 7]],
  presets: [
    { name: 'Amarillo', style: {} },
    { name: 'Tomate', style: { bg: '#FFFFFF', ink: '#0C0C0C', pack: '#E23B24' } },
    { name: 'Menta', style: { bg: '#E9F6EC', ink: '#0B3A22', pack: '#2FA866' } },
    { name: 'Cacao', style: { bg: '#F6E9D7', ink: '#3A1A10', pack: '#6B2F1C' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const n = tracks.length;
    const cols = colsFor(s, n);
    const total = secs(tracks).reduce((a, b) => a + b, 0);
    const few = n <= 6;
    const heads = fill(s.percentText, values);
    return layer({ background: s.pack },
      column({ inset: '5mm', background: s.bg, border: `0.7mm solid ${s.ink}`, padding: '3mm 4mm 2.5mm', boxSizing: 'border-box' },
        title(ctx, s.titleSize * (few ? 1.5 : 1), 2, few ? 28 : 18, { flex: 'none', lineHeight: 0.98, letterSpacing: '-0.03em', textWrap: 'wrap' }),
        small(s, fill(s.artistText, values), 8.5, { marginTop: '1.2mm' }, 2, 8),
        bar(s, 0.3, 1),
        fact(s, fill(s.countText, values), String(n), 8.5),
        bar(s, 2.6, 0.8),
        fact(s, fill(s.totalText, values), values.total, few ? 18 : 14, [s.titleFont, s.titleWeight]),
        bar(s, 1.2, 0.8),
        heads ? h('div', { style: { display: 'flex', gap: '6mm', flex: 'none' } }, ...Array.from({ length: cols }, () => small(s, heads, 6.5, { flex: '1 1 0', textAlign: 'right' }, 1, 4))) : null,
        rows(s, tracks, (t) => [
          fitTitle(t, { fontWeight: 700, color: t.numberColor || s.ink }), time(t, { opacity: 1 }),
          num(`${Math.round(((t.seconds || 180) / total) * 100)} %`, { width: '2.9em', textAlign: 'right', fontWeight: 700 }),
        ], { cols, min: 1.3, max: 4, gap: '6mm', row: { borderTop: `0.25mm solid ${s.ink}` } }),
        bar(s, 1.2, 0.8),
        small(s, fill(s.noteText, values), 6, { fontWeight: 400 }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    return layer({ background: s.pack },
      column({ inset: '7mm', background: s.bg, border: `1.1mm solid ${s.ink}`, padding: '4mm 5mm', boxSizing: 'border-box' },
        h('div', { style: { flex: '1 1 0', position: 'relative', minHeight: 0 } }, later(ctx, 93.8, 47, (a, b) => poster(s, fill(s.titleText, values), a, b, s.ink, { tallest: 0.9, gap: 0.14, stretch: 1.25 }))),
        small(s, fill(s.artistText, values), 11, { marginTop: '3mm' }, 2, 11),
        bar(s, 5.5, 2),
        fact(s, fill(s.totalText, values), values.total, 21, [s.titleFont, s.titleWeight]),
        bar(s, 2, 1.2),
        fact(s, fill(s.countText, values), String(tracks.length), 11)));
  },
  renderDisc({ style: s }) {
    const line = (y, hgt) => `<rect x="0" y="${y}" width="120" height="${hgt}" fill="${col(s.ink)}"/>`;
    return layer({ background: s.bg }, art(120, 120, [[22, 0.5], [28, 9], [43, 0.5], [49, 0.5], [55, 3.4], [66, 0.5], [72, 0.5], [78, 0.5], [84, 0.5], [90, 0.5], [95, 3.4]].map((v) => line(...v)).join('')
      + `<circle cx="60" cy="60" r="22" fill="${col(s.bg)}" stroke="${col(s.ink)}" stroke-width="1.1"/><circle cx="60" cy="60" r="49.6" fill="none" stroke="${col(s.ink)}" stroke-width="1.1"/>`));
  },
  discText: (s) => ({ color: onTone(s.pack), band: s.pack }),
  spine: (s) => ({ bg: s.pack, ink: onTone(s.pack) }),
});

// ----------------------------------------------------------- Espirógrafo

/** Tres bolígrafos en ruedas distintas: curvas cerradas entre el radio `r0` y el `r1`. */
function wheels(ctx, cx, cy, r0, r1) {
  const { style: s, values } = ctx;
  const r = seeded(hashSeed(values.titulo || values.artista || 'disco') + (Number(s.seed) || 0) * 7919);
  // [puntas, vueltas] sin divisores comunes: la curva se cierra sola tras dar todas las vueltas.
  const gears = [[[19, 7], [23, 8], [25, 9], [29, 11]], [[13, 5], [17, 6], [16, 7], [19, 8]], [[11, 4], [13, 4], [9, 4], [14, 5]]];
  const bands = [[0.5, 1], [0.24, 0.74], [0, 0.46]];
  return bands.map(([from, to], i) => {
    const [tips, turns] = gears[i][Math.floor(r() * 4)];
    const shift = r() * TAU;
    return [0, 1, 2].map((j) => {
      const [low, high] = [r0 + (r1 - r0) * from, r0 + (r1 - r0) * to].map((v, k) => v + (k ? -1 : 1) * j * (r1 - r0) * 0.035);
      const [a, b] = [(high + low) / 2, (high - low) / 2];
      const steps = tips * 34;
      let d = '';
      for (let k = 0; k < steps; k += 1) {
        const t = (k / steps) * turns * TAU;
        const u = -(tips / turns - 1) * t + shift;
        d += `${k ? 'L' : 'M'}${f(cx + a * Math.cos(t) + b * Math.cos(u))} ${f(cy + a * Math.sin(t) + b * Math.sin(u))}`;
      }
      return `<path d="${d}Z" fill="none" stroke="${col([s.c1, s.c2, s.c3][i])}" stroke-width="0.3" stroke-linejoin="round"/>`;
    }).join('');
  }).join('');
}
const espiro = template({
  id: 'g-espiro-2', category: 'Generativas', name: 'Espirógrafo',
  description: 'Un dibujo de ruedas dentadas a tres bolígrafos, distinto para cada título.',
  colors: [['bg', 'Papel', '#FBFAF4'], ['c1', 'Bolígrafo 1', '#1F3FB0'], ['c2', 'Bolígrafo 2', '#E2342B'], ['c3', 'Bolígrafo 3', '#0F8A5B'], ['ink', 'Texto', '#1A1E33']],
  fonts: [['Título', 'title', 'Josefin Sans', 700, 24], ['Lista', 'list', 'DM Sans', 400, 7.8]],
  options: [{ key: 'seed', label: 'Dibujo', type: 'number', min: 0, max: 99, step: 1 }],
  defaults: { infoText: INFO, seed: 0 },
  decorations: [{ key: 'decoDraw', label: 'Dibujo de la lista' }],
  textOn: [['ink', ['bg'], 4.5], ['c1', ['bg'], 2.5], ['c2', ['bg'], 2.5], ['c3', ['bg'], 2.5]],
  presets: [
    { name: 'Bolígrafos', style: {} },
    { name: 'Tiza', style: { bg: '#15342B', c1: '#F6F1DF', c2: '#F7C64B', c3: '#F09A9A', ink: '#F6F1DF' } },
    { name: 'Azul copia', style: { bg: '#1C3FA0', c1: '#FFFFFF', c2: '#FFD84A', c3: '#9FD8FF', ink: '#FFFFFF' } },
    { name: 'Frambuesa', style: { bg: '#FBE3EA', c1: '#B0124E', c2: '#5A2A9A', c3: '#E8662A', ink: '#3E0A24' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const two = cols === 2;
    const off = s.decoDraw === false;
    const R = two ? 19 : 47;
    const right = mm(off ? 8 : two ? 48 : R + 11);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoDraw', () => art(w, H, two ? wheels(ctx, w - 26, 25, 5, R) : wheels(ctx, w - 5, H / 2, 13, R))),
      column({ left: '8mm', right, top: '7mm', height: two ? '34mm' : mm(n <= 6 ? 34 : 27), gap: '1.5mm' },
        title(ctx, s.titleSize * (n <= 6 ? 1.3 : 1), 3, n <= 6 ? 26 : 19, { lineHeight: 0.98, letterSpacing: '-0.02em' }), small(s, fill(s.artistText, values), 8.5, {}, 2, 8)),
      column({ left: '8mm', right: two ? '8mm' : right, top: two ? '45mm' : mm(n <= 6 ? 44 : 35), bottom: '6mm', gap: '3mm' },
        rows(s, tracks, (t) => [num(t.number, { width: '1.4em', fontWeight: 700, color: t.numberColor || s.c2 }), fitTitle(t), time(t, { opacity: 1 })], { cols, max: 3.2 }),
        small(s, fill(s.infoText, values), 6.5, { fontWeight: 400 }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.bg },
      art(120, 120, wheels(ctx, 60, 50, 11, 45.5)),
      box({ left: '8mm', right: '8mm', top: '99mm', bottom: '7mm', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '6mm' },
        title(ctx, s.titleSize * 1.05, 2, 14, { flex: '0 1 auto', lineHeight: 0.95, letterSpacing: '-0.02em' }) || h('span'),
        small(s, fill(s.artistText, values), 9, { flex: '0 0 auto', maxWidth: '36mm', textAlign: 'right' }, 3, 13)));
  },
  renderDisc: (ctx) => layer({ background: ctx.style.bg }, art(120, 120, wheels(ctx, 60, 60, 21.5, 48.5))),
  discText: (s) => ({ color: s.ink }),
});

export default [cabecera, gigante, numeros, salidas, brutalista, metro, anillos, reloj, recibo, nutricion, espiro];
