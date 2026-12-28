// Revisión de las plantillas con dibujo generativo. El encargo, en TEMPLATE-ART-AUDIT.md.
// El dibujo de cada una va en `gens`: se edita en el inspector y lo que cambia en una pieza
// (recorte, sitio, otra manera de contar lo mismo) lo pone cada `drawSlot`.
import { template, h, fontStack, fill, layer, column, panelOf } from './factory.js';
import { coverTitle } from './kit.js';
import { fitTitle, fitList, rowSizing, splitColumns } from './common.js';
import { drawSlot, slotChoice, slotParams } from './gen.js';
import { fitBoxes } from '../fit-headings.js';
import { songs } from '../generators/music.js';
import { ensureContrast, luminance } from '../palette.js';

const f = (v) => Number(v.toFixed(2));
const mm = (v) => `${f(v)}mm`;
const INFO = '{pistas} canciones[ · {total}][ · {fecha}]';
const box = (style, ...kids) => h('div', { style: { position: 'absolute', ...style } }, ...kids);
/** Caja de texto en mm: [x, y, ancho, alto]. */
const zone = ([x, y, w, hh], style, ...kids) => column({ left: mm(x), top: mm(y), width: mm(w), height: mm(hh), ...style }, ...kids);

/** Título que baja de letra hasta caber: `size` en pt, `height` en mm. */
const title = ({ style: s, values }, size, lines, height, style = {}) => {
  const value = fill(s.titleText, values) || fill(s.artistText, values);
  // Un título de una o dos palabras cortas sale mayor; el hueco pone el límite.
  const k = value.length <= 6 ? 2.4 : value.length <= 11 ? 1.6 : 1;
  return value ? coverTitle(value, [s.titleFont, s.titleWeight, f(size * k)], { color: s.ink, lineHeight: 1, textWrap: 'balance', flex: 'none', ...style }, lines, height) : null;
};
const small = (s, value, size, style = {}, lines = 2, height = 9) => (value
  ? coverTitle(value, [s.listFont, 700, size], { color: s.ink, lineHeight: 1.2, flex: 'none', textWrap: 'balance', ...style }, lines, height) : null);
/** El artista, salvo que ya haga de título porque el disco no tiene. */
const artistOf = ({ style: s, values }) => (fill(s.titleText, values) ? fill(s.artistText, values) : '');
const artist = (ctx, size, style, lines, height) => small(ctx.style, artistOf(ctx), size, style, lines, height);
const info = (ctx, style = {}) => small(ctx.style, fill(ctx.style.infoText, ctx.values), 6.5, { fontWeight: 400, marginTop: '3mm', ...style }, 1, 4);

const colsFor = (s, n, max = 18) => (s.columns === 'auto' ? (n > max || s._cols === 2 ? 2 : 1) : Number(s.columns) || 1);
const num = (t, color, style = {}) => h('span', { text: t.number, style: { flex: 'none', width: '1.6em', fontWeight: 700, color: t.numberColor || color, ...style } });
const time = (t, style = {}) => h('span', { text: t.seconds ? t.duration : '', style: { flex: 'none', ...style } });

/** Fondo del CD con textos: se ajustan a su hueco como los de las hojas. */
function face(ctx, style, ...kids) {
  const el = layer(style, ...kids);
  ctx.afterMount?.push(() => fitBoxes(el));
  return el;
}

/** La lista en filas: `cells(t)` da las celdas de cada canción. */
function rows(s, tracks, cells, { cols = 1, max = 3.2, min = 1.35, gap = '6mm', color = s.ink, row = {}, up = tracks.length <= 2 ? 1.6 : tracks.length <= 6 ? 1.3 : 1 } = {}) {
  const size = f(s.listSize * up); // con pocas canciones, letra mayor
  const look = {
    fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${size}pt`, color, fontVariantNumeric: 'tabular-nums',
    ...rowSizing(s, { minFactor: min, maxFactor: max, size }), display: 'flex', alignItems: 'center', gap: '0.5em', boxSizing: 'border-box',
  };
  const parts = splitColumns(tracks, cols);
  return h('div', { style: { flex: '1 1 0', minWidth: 0, minHeight: 0, display: 'flex', gap } }, ...parts.map((part) => {
    const items = part.map((t) => h('div', { style: { ...look, ...row } }, ...cells(t)));
    while (items.length < parts[0].length) items.push(h('div', { style: { ...look, ...row, borderColor: 'transparent' } })); // las dos columnas, a la par
    return fitList(items);
  }));
}

// --------------------------------------------------------- Trama de puntos

const PUNTOS = { key: 'dibujo', label: 'Trama de puntos', gen: 'trama', params: { size: 2, angle: 45, contrast: 1.25, melt: 'down', meltTo: 'ink', reach: 46 }, link: { ink: 'ink' } };

/** Con la tinta más clara que el papel, los puntos hacen las luces: así la foto nunca sale en negativo. */
const puntos = (ctx, size, patch, style) => drawSlot(ctx, PUNTOS, size, (p) => ({ ...(typeof patch === 'function' ? patch(p) : patch), invert: p.invert !== (luminance(ctx.style.ink) > luminance(ctx.style.bg)) }), style);

const trama = template({
  id: 'g-trama-2', category: 'Con dibujo', name: 'Trama de puntos',
  description: 'La foto se deshace en puntos que crecen hasta juntarse en una mancha de tinta, donde va el título.',
  colors: [['bg', 'Papel', '#F7D417'], ['ink', 'Tinta', '#16130C']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 20], ['Lista', 'list', 'DM Sans', 700, 7.8]],
  defaults: { infoText: INFO },
  textOn: [['ink', ['bg'], 5]],
  gens: [PUNTOS],
  presets: [
    { name: 'Amarillo', style: {} },
    { name: 'Rosa y azul', style: { bg: '#F7B9CB', ink: '#1B2A8C' } },
    { name: 'Rojo sobre papel', style: { bg: '#F5EFE3', ink: '#BE1E14' } },
    { name: 'Menta y vino', style: { bg: '#A9DDC6', ink: '#4A0E2A' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const songs_ = (color) => rows(s, tracks, (t) => [num(t, color), fitTitle(t), time(t)], { cols, color, gap: '5mm' });
    // Contraportada: tinta por todo y la foto que asoma por la izquierda. Interior: papel y la foto por la derecha.
    if (w > 120) {
      const wide = cols === 2 ? 30 : n <= 6 ? 74 : 62;
      const on = { color: s.bg };
      return layer({ background: s.ink },
        puntos(ctx, { w: wide, h: H }, { melt: 'right', meltTo: 'ink', reach: 62 }, { left: 0, top: 0, background: s.bg }),
        column({ left: mm(wide + 1), right: '7mm', top: '8mm', bottom: '6mm' },
          title(ctx, s.titleSize * 0.8, 2, 15, { ...on, lineHeight: 1.02 }), artist(ctx, 7.5, { ...on, margin: '1.5mm 0 4mm' }, 2, 7), songs_(s.bg), info(ctx, on)));
    }
    if (cols === 2) {
      return layer({ background: s.bg },
        puntos(ctx, { w: 60, h: 44 }, { melt: 'left', meltTo: 'paper', reach: 60 }, { right: 0, top: 0 }),
        column({ left: '7mm', width: '60mm', top: '7mm', height: '36mm' }, title(ctx, s.titleSize * 0.9, 4, 23, { lineHeight: 1.02 }), artist(ctx, 7.5, { marginTop: '2mm' }, 2, 7)),
        column({ left: '7mm', right: '7mm', top: '47mm', bottom: '6mm' }, songs_(s.ink), info(ctx, { marginTop: '2mm' })));
    }
    const top = n <= 6 ? 66 : 0;
    return layer({ background: s.bg },
      top ? puntos(ctx, { w, h: top }, { melt: 'down', meltTo: 'paper', reach: 60 }, { left: 0, top: 0 })
        : puntos(ctx, { w: 58, h: H }, { melt: 'left', meltTo: 'paper', reach: 66 }, { right: 0, top: 0 }),
      column({ left: '7mm', right: top ? '7mm' : '43mm', top: mm(top ? top - 12 : 7), bottom: '6mm' },
        title(ctx, s.titleSize * (top ? 1.3 : 0.95), 3, 21, { lineHeight: 1.02 }), artist(ctx, 8, { margin: '1.5mm 0 4mm' }, 2, 7), songs_(s.ink), info(ctx)));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    return layer({ background: s.bg },
      puntos(ctx, { w: 120, h: 120 }, {}, { left: 0, top: 0 }),
      zone([7, 82, 106, 32], { justifyContent: 'flex-end' },
        title(ctx, s.titleSize * 2, 3, 25, { color: s.bg, lineHeight: 0.96, letterSpacing: '-0.02em' }), artist(ctx, 10, { color: s.bg, marginTop: '2.5mm' }, 1, 5)));
  },
  // Un detalle muy ampliado de la foto; la mancha de tinta empieza en el agujero.
  renderDisc(ctx) {
    const { style: s } = ctx;
    const on = { color: s.bg };
    return face(ctx, { background: s.bg },
      puntos(ctx, { w: 120, h: 120 }, (p) => ({ size: p.size * 1.7, melt: 'down', meltTo: 'ink', reach: 66 }), { left: 0, top: 0 }),
      zone([22, 84, 76, 23], { alignItems: 'center', textAlign: 'center' }, title(ctx, s.titleSize * 0.85, 2, 13, on), artist(ctx, 7, { ...on, marginTop: '1.5mm', maxWidth: '58mm' }, 2, 6)));
  },
  discOwn: true,
  discText: (s) => ({ color: s.bg, band: s.ink }),
  spine: (s) => ({ bg: s.ink, ink: s.bg }),
});

// ------------------------------------------------------------------ Moaré

const TRAMAS = { key: 'dibujo', label: 'Moaré', gen: 'moare', params: { size: 2.6, stroke: 1.3, radius: 60, cx: 64, cy: 27, dx: 50, dy: 16 }, link: { c1: 'c1', c2: 'c2' } };
/** Las mismas dos tramas en otro sitio y a otro tamaño: `k` escala el cruce. */
const cruce = (cx, cy, radius, k = 1, turn = 0) => (p) => {
  const [c, z] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return { cx, cy, radius: p.radius ? radius : 0, dx: (p.dx * c - p.dy * z) * k, dy: (p.dx * z + p.dy * c) * k };
};

const moare = template({
  id: 'g-moare-2', category: 'Con dibujo', name: 'Moaré',
  description: 'Dos tramas de líneas que se cruzan; donde se pisan aparece una tercera que no está dibujada.',
  colors: [['bg', 'Fondo', '#EDEBE4'], ['ink', 'Texto', '#14171F'], ['c1', 'Trama 1', '#E5341B'], ['c2', 'Trama 2', '#14171F']],
  fonts: [['Título', 'title', 'Space Grotesk', 700, 20], ['Lista', 'list', 'Space Grotesk', 700, 7.6]],
  defaults: { infoText: INFO },
  textOn: [['ink', ['bg'], 5], ['c1', ['bg'], 2.4], ['c2', ['bg'], 2.4]],
  gens: [TRAMAS],
  presets: [
    { name: 'Rojo y negro', style: {} },
    { name: 'Blanco y negro', style: { bg: '#FFFFFF', ink: '#0C0C0C', c1: '#0C0C0C', c2: '#0C0C0C' } },
    { name: 'Azul y rosa', style: { bg: '#1A2BC3', ink: '#FFFFFF', c1: '#FF9FCB', c2: '#FFFFFF' } },
    { name: 'Verde lima', style: { bg: '#C9E265', ink: '#102A20', c1: '#0F5B45', c2: '#102A20' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const list = rows(s, tracks, (t) => [num(t, s.ink), fitTitle(t), time(t)], { cols, gap: '5mm' });
    if (w > 120 || cols === 2) {
      // Cruce tumbado, cortado por arriba.
      const top = cols === 2 ? 36 : 40;
      return layer({ background: s.bg },
        drawSlot(ctx, TRAMAS, { w: w * 0.66, h: top }, (p) => ({ ...cruce(cols === 2 ? 68 : 56, 0, top - 1)(p), dx: (top - 1) * 0.72, dy: 0 }), { right: 0, top: 0 }),
        column({ left: '7mm', width: mm(w * 0.31), top: '7mm', height: mm(top - 5) }, title(ctx, s.titleSize * 0.85, 4, top - 16, { letterSpacing: '-0.02em' }), artist(ctx, 7.5, { marginTop: '2mm' }, 2, 7)),
        column({ left: '7mm', right: '7mm', top: mm(top + 4), bottom: '6mm' }, list, info(ctx, { marginTop: '2.5mm' })));
    }
    const wide = n <= 6 ? 50 : 40;
    return layer({ background: s.bg },
      drawSlot(ctx, TRAMAS, { w: wide, h: H }, cruce(104, 50, wide - 2, 1.05, 67), { right: 0, top: 0 }),
      column({ left: '7mm', right: mm(wide + 5), top: '7mm', bottom: '6mm' },
        title(ctx, s.titleSize, 3, 23, { letterSpacing: '-0.02em' }), artist(ctx, 8, { margin: '1.5mm 0 4mm' }, 2, 7), list, info(ctx)));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    // Sin radio, o con uno muy grande, la trama se corta antes del título.
    const { params: p } = slotParams(TRAMAS, s);
    return layer({ background: s.bg },
      drawSlot(ctx, TRAMAS, { w: 120, h: p.radius && p.radius <= 66 ? 120 : 82 }, {}, { left: 0, top: 0 }),
      zone([7, 84, 61, 30], { justifyContent: 'flex-end' }, artist(ctx, 9.5, { marginBottom: '2mm', maxWidth: '46mm' }, 2, 7), title(ctx, s.titleSize * 1.65, 3, 23, { lineHeight: 0.95, letterSpacing: '-0.035em' })));
  },
  // El agujero cae en el cruce; el texto, a su izquierda.
  renderDisc(ctx) {
    const { style: s } = ctx;
    return face(ctx, { background: s.bg },
      drawSlot(ctx, TRAMAS, { w: 82, h: 120 }, cruce(62, 50, 44, 0.62, 67), { right: 0, top: 0 }),
      zone([7, 46, 31, 28], { justifyContent: 'center' }, title(ctx, s.titleSize * 0.7, 4, 17, { letterSpacing: '-0.02em' }), artist(ctx, 6.5, { marginTop: '1.5mm' }, 3, 8)));
  },
  discOwn: true,
});

// --------------------------------------------------------------- Vidriera

const CRISTAL = { key: 'dibujo', label: 'Vidriera', gen: 'vidriera', params: { kind: 'window', size: 12, arches: 3, lead: 0.8, vary: 0.22 }, link: { leadInk: 'lead', c1: 'c1', c2: 'c2', c3: 'c3', c4: 'c4', c5: 'light' } };
/** Otra composición con los mismos cristales, si el trazado sigue siendo el ventanal. */
const otra = (patch) => (p) => (p.kind === 'window' ? patch : {});

const vidriera = template({
  id: 'g-vidriera-2', category: 'Con dibujo', name: 'Vidriera',
  description: 'Ventanal en la portada, arco en el interior, medio rosetón en la contraportada y rosetón en el CD.',
  colors: [['bg', 'Papel', '#F4ECD9'], ['ink', 'Texto', '#201A16'], ['lead', 'Plomo', '#17130F'], ['c1', 'Cristal 1', '#1D4E9B'], ['c2', 'Cristal 2', '#B7202D'], ['c3', 'Cristal 3', '#E9A820'], ['c4', 'Cristal 4', '#2A7D5C'], ['light', 'Cristal claro', '#F4ECD9']],
  fonts: [['Título', 'title', 'Grenze Gotisch', 700, 26], ['Lista', 'list', 'EB Garamond', 400, 8.8]],
  defaults: { infoText: INFO },
  textOn: [['ink', ['bg'], 5], ['c2', ['bg'], 3]],
  gens: [CRISTAL],
  presets: [
    { name: 'Catedral', style: {} },
    { name: 'Mar', style: { bg: '#E6F0EF', ink: '#0E2A3A', lead: '#0B1E2B', c1: '#0F5E86', c2: '#D9573A', c3: '#F2C265', c4: '#3FA39A', light: '#E6F0EF' } },
    { name: 'Malva', style: { bg: '#F6E6E4', ink: '#321329', lead: '#29101F', c1: '#5C3A8E', c2: '#C2316A', c3: '#F29A4B', c4: '#7E88C9', light: '#F6E6E4' } },
    { name: 'Otoño', style: { bg: '#F3E7CC', ink: '#2E1A0E', lead: '#23130A', c1: '#6B2D1A', c2: '#C94A1E', c3: '#E9B13B', c4: '#6E7A34', light: '#F3E7CC' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const list = rows(s, tracks, (t) => [num(t, s.c2), fitTitle(t), time(t)], { cols, max: 2.9, gap: '6mm' });
    if (w > 120 || cols === 2) {
      // Medio rosetón apoyado en la lista, con el título al lado.
      const top = cols === 2 ? 34 : n <= 6 ? 60 : 42;
      const wide = Math.min(w * 0.62, top * 2);
      return layer({ background: s.bg },
        drawSlot(ctx, CRISTAL, { w: wide, h: top }, otra({ kind: 'rose', cx: 50, cy: 100, size: top * 0.23, petals: 12, eye: top * 0.13 }), { right: 0, top: 0, borderBottom: `0.8mm solid ${s.lead}`, borderLeft: `0.8mm solid ${s.lead}`, boxSizing: 'border-box' }),
        column({ left: '7mm', width: mm(w - wide - 13), top: '6mm', height: mm(top - 5) }, title(ctx, s.titleSize * 0.9, 4, top - 15, { lineHeight: 0.92 }), artist(ctx, 8.5, { marginTop: '1.5mm' }, 2, 8)),
        column({ left: '7mm', right: '7mm', top: mm(top + 4), bottom: '5mm' }, list, info(ctx, { marginTop: '2mm', fontSize: '7pt' })));
    }
    const wide = n <= 6 ? 48 : 36;
    return layer({ background: s.bg },
      drawSlot(ctx, CRISTAL, { w: wide, h: H }, otra({ arches: 1, size: 15 }), { left: 0, top: 0, borderRight: `0.8mm solid ${s.lead}`, boxSizing: 'border-box' }),
      column({ left: mm(wide + 7), right: '7mm', top: '6mm', bottom: '5mm' },
        title(ctx, s.titleSize * 1.05, 3, 23, { lineHeight: 0.92 }), artist(ctx, 9, { margin: '1mm 0 3mm' }, 2, 8), list, info(ctx, { fontSize: '7pt' })));
  },
  // El título va donde las vidrieras llevan la inscripción: en los cristales claros de abajo.
  renderCover(ctx) {
    const { style: s } = ctx;
    return layer({ background: s.light },
      drawSlot(ctx, CRISTAL, { w: 120, h: 88 }, {}, { left: 0, top: 0 }),
      box({ left: 0, right: 0, top: '87.4mm', height: '1.2mm', background: s.lead }),
      zone([6, 90, 108, 25], { alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
        title(ctx, s.titleSize * 1.75, 2, 18, { color: ensureContrast(s.ink, s.light, 4.5), lineHeight: 0.9 }), artist(ctx, 10.5, { color: ensureContrast(s.ink, s.light, 4.5), marginTop: '1.5mm' }, 1, 5)));
  },
  renderDisc: (ctx) => layer({ background: ctx.style.lead },
    drawSlot(ctx, CRISTAL, { w: 120, h: 120 }, otra({ kind: 'rose', size: 12.5, petals: 12, eye: 20.5, cx: 50, cy: 50 }), { left: 0, top: 0 })),
  discText: (s) => ({ color: ensureContrast(s.light, s.lead, 4.5), band: s.lead }),
  spine: (s) => ({ bg: s.lead, ink: ensureContrast(s.light, s.lead, 4.5), font: s.listFont }) /* la gótica, en mayúsculas, no se lee */,
});

// ------------------------------------------------------ Ciudad isométrica

const CIUDAD = { key: 'dibujo', label: 'Ciudad', gen: 'ciudad', params: { cols: 7, rows: 7, from: 'random', plan: 'center', high: 40, low: 4, gap: 0.16, tops: 'mixed', detail: 'windows', scale: 1.3, dy: 14 }, link: { c1: 'shade', c2: 'sun', c3: 'inkSide', c4: 'light' } };
/** Un edificio por canción, en una planta casi cuadrada. */
const barrio = (ctx, p, patch) => ({ cols: Math.min(p.cols, Math.ceil(Math.sqrt(ctx.tracks.length || 1))), ...patch });
/** Un edificio por canción alrededor de la plaza: el borde de una cuadrícula de k × k. */
function manzana(ctx, p) {
  const n = ctx.tracks.length || 1;
  const k = Math.max(2, Math.ceil(n / 4) + 1);
  const secs = ctx.tracks.map((t) => t.seconds || 0);
  const top = Math.max(...secs, 1);
  const known = secs.some(Boolean);
  const heights = Array(k * k).fill(0);
  const edge = [...Array(k - 1).keys()].flatMap((i) => [[0, i], [1, i], [2, i], [3, i]]).sort((a, b) => a[0] - b[0])
    .map(([side, i]) => [[i, 0], [k - 1, i], [k - 1 - i, k - 1], [0, k - 1 - i]][side]);
  for (let i = 0; i < n; i += 1) { const [x, y] = edge[Math.floor((i * edge.length) / n)]; heights[y * k + x] = Math.max(p.low, 2, known ? (secs[i] / top) * 26 : 14); }
  return { from: 'hand', heights, cols: k, rows: k, scale: 1.06, dx: 0, dy: 11, high: 26 };
}
/** Texto pintado en el mismo plano que las fachadas: `side` −1 sube y 1 baja. */
const slope = (p, side) => ({ transform: `skewY(${f((side * Math.atan(p.tilt) * 180) / Math.PI)}deg)`, transformOrigin: side < 0 ? '0 100%' : '100% 100%' });

const ciudad = template({
  id: 'g-ciudad-2', category: 'Con dibujo', name: 'Ciudad isométrica',
  description: 'Una ciudad en perspectiva con el título en el mismo plano que las fachadas.',
  colors: [['bg', 'Cielo', '#F9DCC4'], ['ink', 'Texto', '#2C1638'], ['shade', 'Tejados', '#FFB07F'], ['sun', 'Fachada con sol', '#E5533D'], ['inkSide', 'Fachada en sombra', '#4A2459'], ['light', 'Ventanas', '#FFE9C9']],
  fonts: [['Título', 'title', 'Montserrat', 900, 20], ['Lista', 'list', 'Montserrat', 600, 7.4]],
  defaults: { infoText: INFO },
  textOn: [['ink', ['bg'], 5], ['light', ['inkSide'], 2.5]],
  gens: [CIUDAD],
  presets: [
    { name: 'Tarde', style: {} },
    { name: 'Noche', style: { bg: '#1B1B45', ink: '#F6EFD9', shade: '#6F6AC9', sun: '#4541A0', inkSide: '#0F0F2C', light: '#FFD84D' } },
    { name: 'Costa', style: { bg: '#8FD0E8', ink: '#10304A', shade: '#FFFFFF', sun: '#F4E3C1', inkSide: '#C2674A', light: '#1F6C92' } },
    { name: 'Hormigón', style: { bg: '#F2C230', ink: '#1B1B19', shade: '#EDEBE3', sun: '#A9A79F', inkSide: '#3F3E3A', light: '#1B1B19' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const list = rows(s, tracks, (t) => [num(t, s.ink), fitTitle(t), time(t)], { cols, gap: '5mm' });
    if (w > 120 || cols === 2) {
      // Contraportada: la ciudad de cerca, cortada por la esquina.
      const top = cols === 2 ? 32 : 0;
      const wide = cols === 2 ? 58 : n <= 6 ? 74 : 56;
      return layer({ background: s.bg },
        drawSlot(ctx, CIUDAD, { w: wide, h: top || H }, (p) => { const own = { scale: top ? 3 : 1.75, dy: top ? 18 : 24, dx: top ? 6 : 10, high: p.high * (top ? 0.42 : 0.9) }; return p.from === 'tracks' ? barrio(ctx, p, { ...own, scale: top ? 2.4 : 1.5, dx: 4 }) : own; }, { right: 0, top: 0 }),
        top ? column({ left: '7mm', width: mm(w - wide - 10), top: '7mm', height: '25mm' }, title(ctx, s.titleSize * 0.8, 4, 16), artist(ctx, 7.5, { marginTop: '2mm' }, 2, 7)) : null,
        column({ left: '7mm', right: mm(top ? 7 : wide + 4), top: mm(top ? top + 5 : 7), bottom: '6mm' },
          top ? null : title(ctx, s.titleSize * 0.9, 3, 21), top ? null : artist(ctx, 7.5, { margin: '1.5mm 0 4mm' }, 2, 7), list, info(ctx)));
    }
    // Interior: un puñado de torres altas en la esquina.
    const wide = n <= 6 ? 54 : 42;
    return layer({ background: s.bg },
      drawSlot(ctx, CIUDAD, { w: wide, h: H }, (p) => (p.from === 'tracks' ? { cols: 3, scale: 1.3, high: 56, dy: 22, dx: 0 } : { cols: 3, rows: 3, plan: 'skyline', scale: 1.05, high: 74, low: 14, dy: 22, dx: 0 }), { right: 0, top: 0 }),
      column({ left: '7mm', right: mm(wide + 3), top: '7mm', bottom: '6mm' },
        title(ctx, s.titleSize, 3, 22), artist(ctx, 8, { margin: '1.5mm 0 4mm' }, 2, 7), list, info(ctx)));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { params: p } = slotParams(CIUDAD, s, ctx.values.titulo || ctx.values.artista);
    return layer({ background: s.bg, overflow: 'hidden' },
      drawSlot(ctx, CIUDAD, { w: 120, h: 120 }, (q) => (q.from === 'tracks' ? barrio(ctx, q, { dy: q.dy + 6 }) : {}), { left: 0, top: 0 }),
      zone([7, 25, 76, 33], { justifyContent: 'flex-end', ...slope(p, -1) }, title(ctx, s.titleSize * 1.75, 3, 31, { lineHeight: 0.92, letterSpacing: '-0.03em', textWrap: 'balance' })),
      zone([78, 46, 36, 10], { justifyContent: 'flex-end', alignItems: 'flex-end', textAlign: 'right', ...slope(p, 1) }, artist(ctx, 9, {}, 3, 10)));
  },
  // El agujero es la plaza.
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { params: p } = slotParams(CIUDAD, s, ctx.values.titulo || ctx.values.artista);
    return face(ctx, { background: s.bg },
      drawSlot(ctx, CIUDAD, { w: 120, h: 120 }, (q) => (q.from === 'tracks' ? manzana(ctx, q) : { cols: 9, rows: 9, plan: 'plaza', high: 20, low: 3, scale: 1.16, dx: 0, dy: 11 }), { left: 0, top: 0 }),
      zone([14, 18, 50, 24], { justifyContent: 'flex-end', ...slope(p, -1) }, title(ctx, s.titleSize, 4, 20, { lineHeight: 0.95, letterSpacing: '-0.02em' })),
      zone([64, 22, 36, 14], { justifyContent: 'flex-end', alignItems: 'flex-end', textAlign: 'right', ...slope(p, 1) }, artist(ctx, 7, {}, 2, 7)));
  },
  discOwn: true,
  spine: (s) => ({ bg: s.inkSide, ink: ensureContrast(s.light, s.inkSide, 4.5) }),
});

// ------------------------------------------------------------- Duraciones

// Siete maneras de dibujar los mismos minutos. En `params`, la de la portada.
const MINUTOS = {
  key: 'dibujo', label: 'Duraciones', gen: 'anillos', params: { gap: 0.6 }, link: { c1: 'c1', c2: 'c2', c3: 'c3', c4: 'c4' },
  choices: [
    { value: 'rings', label: 'Anillos concéntricos', gen: 'anillos', params: { kind: 'rings', cx: 100, cy: 100, inner: 0.16, outer: 1.62, thick: 1 } },
    { value: 'arcs', label: 'Arcos proporcionales', gen: 'anillos', params: { kind: 'arcs', cx: 49, cy: 51, inner: 0.13, outer: 1.12, thick: 0.86, sweep: 0.75 } },
    { value: 'segments', label: 'Segmentos circulares', gen: 'anillos', params: { kind: 'segments', cx: 0, cy: 100, inner: 0.47, outer: 2.9, open: 0.25, gap: 0 } },
    { value: 'up', label: 'Barras verticales', gen: 'barras', params: { dir: 'up', from: 'start', thick: 1 } },
    { value: 'side', label: 'Barras horizontales', gen: 'barras', params: { dir: 'side', from: 'start', thick: 1 } },
    { value: 'radial', label: 'Distribución radial', gen: 'sol', params: { kind: 'wedge', cx: 50, cy: 100, inner: 0.2, outer: 1.36, open: 0.5, turn: 270, thick: 1, scale: 'soft' } },
    { value: 'line', label: 'Línea temporal continua', gen: 'linea', params: { kind: 'snake', rows: 5, thick: 0.62, gap: 0.8 } },
  ],
};
// Portada: hueco del dibujo y sitios del título [x, y, ancho, alto, líneas] y del artista.
const PORTADA = {
  arcs: { art: [0, 0, 120, 120], title: [7, 7, 46, 34, 4], from: 'top' },
  rings: { art: [0, 0, 120, 120], title: [7, 7, 58, 34, 4], from: 'top' },
  segments: { art: [0, 0, 120, 120], title: [7, 72, 54, 41, 4], from: 'bottom' },
  up: { art: [0, 0, 120, 84], title: [7, 85, 106, 28, 2], from: 'bottom' },
  side: { art: [0, 36, 120, 84], title: [7, 7, 106, 27, 2], from: 'top' },
  radial: { art: [0, 0, 120, 120], title: [7, 7, 106, 28, 2], from: 'top' },
  line: { art: [6, 7, 108, 74], title: [7, 84, 106, 29, 2], from: 'bottom' },
};
/** En el CD todo va alrededor del agujero, en tres cuartos de vuelta; en el otro, los textos. */
const RUEDA = { cx: 50, cy: 50, outer: 0.965, inner: 0.375 };
const enDisco = {
  arcs: { ...RUEDA, sweep: 0.75 },
  rings: { ...RUEDA, open: 0.75 },
  segments: { ...RUEDA, open: 0.75, gap: 0.8 },
  up: { ...RUEDA, gen: 'sol', kind: 'bars', open: 0.75, turn: 0, thick: 0.92 },
  side: { ...RUEDA, gen: 'anillos', kind: 'arcs', sweep: 0.75, turn: 0 },
  radial: { ...RUEDA, open: 0.75, turn: 0 },
  line: { kind: 'arc', rows: 3, inner: 0.36, open: 0.75 },
};
/** Contraportada: en una banda ancha o, las redondas, asomando por la derecha. */
const enBanda = {
  arcs: { cx: 100, cy: 100, inner: 0.24, outer: 3, sweep: 0.25, turn: 270 },
  rings: { cx: 100, cy: 100, inner: 0.24, outer: 1.9 },
  segments: { cx: 50, cy: 100, inner: 0.8, outer: 1.9, open: 0.5, turn: 270, gap: 0.6 },
  up: {}, side: {},
  radial: { cx: 50, cy: 100, inner: 0.3, outer: 1.9, open: 0.5, turn: 270 },
  line: { rows: 2 },
};

const duraciones = template({
  id: 'b-duraciones-2', category: 'Con dibujo', name: 'Duraciones',
  description: 'Lo que dura cada canción es el dibujo del disco. Se actualiza solo al cambiar la lista.',
  colors: [['bg', 'Fondo', '#0F3D31'], ['ink', 'Texto', '#F8ECD2'], ['c1', 'Color 1', '#F6BFD0'], ['c2', 'Color 2', '#F2872B'], ['c3', 'Color 3', '#F8ECD2'], ['c4', 'Color 4', '#5FA98A']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 22], ['Lista', 'list', 'DM Sans', 700, 7.8]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoBars', label: 'Barras de la lista' }],
  textOn: [['ink', ['bg'], 5], ['c1', ['bg'], 2.2], ['c2', ['bg'], 2.2], ['c3', ['bg'], 2.2], ['c4', ['bg'], 2]],
  gens: [MINUTOS],
  presets: [
    { name: 'Verde y rosa', style: {} },
    { name: 'Papel', style: { bg: '#F3ECDD', ink: '#1B1A17', c1: '#DB3A1E', c2: '#1D3F94', c3: '#E9A21C', c4: '#1B1A17' } },
    { name: 'Vino', style: { bg: '#5B0F2B', ink: '#FFF0E3', c1: '#FF7F5C', c2: '#F9D7C3', c3: '#EE77B8', c4: '#FFC24B' } },
    { name: 'Una tinta', style: { bg: '#F2C9D3', ink: '#1A2466', c1: '#1A2466', c2: '#E8492C', c3: '#1A2466', c4: '#E8492C' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const { params: p } = slotParams(MINUTOS, s, '');
    const kind = slotChoice(MINUTOS, s).value;
    const byIndex = new Map(songs({ ...p, order: p.order || 'disc' }, tracks).map((x) => [x.i, x]));
    if (w > 120) {
      const top = n <= 6 ? 56 : cols === 2 ? 30 : 38;
      const wide = ['up', 'side', 'line'].includes(kind) ? w * 0.6 : Math.min(w * 0.62, top * 2);
      const pad = kind === 'line' ? 5 : 0;
      return layer({ background: s.bg },
        drawSlot(ctx, MINUTOS, { w: wide - pad * 2, h: top - pad * 2 }, enBanda[kind], { right: mm(pad), top: mm(pad) }),
        column({ left: '7mm', width: mm(w - wide - 12), top: '7mm', height: mm(top - 5) }, title(ctx, s.titleSize * 0.85, 4, top - 16, { lineHeight: 0.96, letterSpacing: '-0.02em' }), artist(ctx, 7.5, { marginTop: '2mm' }, 2, 7)),
        column({ left: '7mm', right: '7mm', top: mm(top + 4), bottom: '6mm' }, rows(s, tracks, (t) => [num(t, s.ink), fitTitle(t), time(t)], { cols }), info(ctx, { marginTop: '2.5mm' })));
    }
    // Interior: cada canción con su barra, que entra desde el borde de la hoja.
    const bars = s.decoBars !== false;
    const long = cols === 2 ? 0 : n <= 6 ? 50 : 40;
    const bar = (t) => {
      const x = byIndex.get(t.index) || { k: 0, color: s.c1 };
      return h('span', { class: 'cdb-deco', 'data-deco': 'decoBars', style: { flex: `0 0 ${long}mm`, alignSelf: 'stretch', display: 'flex', justifyContent: 'flex-end', marginLeft: '2mm' } },
        h('span', { style: { width: mm(Math.max(1.2, x.k * long)), background: x.color, margin: '0 0 0.25mm' } }));
    };
    const under = (t) => { const x = byIndex.get(t.index) || { k: 0, color: s.c1 }; return h('span', { class: 'cdb-deco', 'data-deco': 'decoBars', style: { position: 'absolute', left: 0, bottom: 0, height: '0.6mm', width: `${f(Math.max(2, x.k * 100))}%`, background: x.color } }); };
    return layer({ background: s.bg },
      column({ left: '7mm', right: '7mm', top: '7mm', height: '23mm' }, title(ctx, s.titleSize, 2, 16, { lineHeight: 0.98, letterSpacing: '-0.02em' }), artist(ctx, 8, { marginTop: '1.5mm' }, 1, 5)),
      column({ left: '7mm', right: long ? 0 : '7mm', top: '32mm', bottom: '11mm' },
        rows(s, tracks, (t) => [num(t, s.ink), fitTitle(t), time(t), bars ? (long ? bar(t) : under(t)) : null], { cols, row: { position: 'relative', ...(long ? {} : { paddingBottom: '0.7mm' }) }, max: 4 })),
      column({ left: '7mm', right: '7mm', bottom: '6mm' }, info(ctx, { marginTop: 0 })));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const at = PORTADA[slotChoice(MINUTOS, s).value];
    const [x, y, w, H, lines] = at.title;
    const head = title(ctx, s.titleSize * 1.7, lines, H - 10, { lineHeight: 0.93, letterSpacing: '-0.035em' });
    const who = artist(ctx, 10, { [at.from === 'top' ? 'marginTop' : 'marginBottom']: '2.5mm' }, 2, 8);
    return layer({ background: s.bg },
      drawSlot(ctx, MINUTOS, { w: at.art[2], h: at.art[3] }, {}, { left: mm(at.art[0]), top: mm(at.art[1]) }),
      zone([x, y, w, H], { justifyContent: at.from === 'top' ? 'flex-start' : 'flex-end' }, ...(at.from === 'top' ? [head, who] : [who, head])));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    return face(ctx, { background: s.bg },
      drawSlot(ctx, MINUTOS, { w: 120, h: 120 }, enDisco[slotChoice(MINUTOS, s).value], { left: 0, top: 0 }),
      zone([22, 20, 35, 19], { justifyContent: 'flex-end', textAlign: 'right' }, title(ctx, s.titleSize * 0.7, 5, 18, { lineHeight: 0.95, letterSpacing: '-0.02em' })),
      zone([9, 42, 28, 13], { textAlign: 'right' }, artist(ctx, 6.5, {}, 3, 9)));
  },
  discOwn: true,
});

export default [trama, moare, vidriera, ciudad, duraciones];
