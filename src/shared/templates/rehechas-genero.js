// Plantillas rehechas (géneros): sustituyen a la del mismo id sin «-2», que queda retirada.
// Cada una trae las cuatro piezas (lista, portada y disco; el lomo sale de sus colores).
import { template, h, fontStack, list, column, bgPhoto, fill, layer, svgUrl, grain, seeded, deco, panelOf } from './factory.js';
import { coverTitle } from './kit.js';

// ------------------------------------------------------------ herramientas

const n = (v) => Number(v.toFixed(2));
const up = (x) => String(x || '').toUpperCase();
const box = (style, ...kids) => h('div', { style: { position: 'absolute', ...style } }, ...kids);
const mm = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? `${n(v)}mm` : v]));

/** Dibujo SVG en milímetros, colocado en x, y. */
const draw = (w, hh, body, x = 0, y = 0) => box({ ...mm({ left: x, top: y, width: w, height: hh }), background: `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}">${body}</svg>`)} 0 0 / 100% 100% no-repeat` });
const rect = (x, y, w, hh, color, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(hh)}" fill="${color}" ${extra}/>`;
const circle = (x, y, r, color, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}" ${extra}/>`;
const ring = (r, w, color, x = 60, y = 60) => circle(x, y, r, 'none', `stroke="${color}" stroke-width="${w}"`);
const poly = (pts, color, extra = '') => `<path d="M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z" fill="${color}" ${extra}/>`;
/** Punto a distancia r y ángulo a (grados, 0 arriba, en el sentido del reloj). */
const at = (x, y, r, a) => [x + r * Math.sin((a * Math.PI) / 180), y - r * Math.cos((a * Math.PI) / 180)];

const page = (background, ...kids) => layer({ background, overflow: 'hidden' }, ...kids);
const photoIn = (url, style) => box({ overflow: 'hidden', ...style }, h('img', { src: url, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }));
/** Hueco fijo dentro de una columna. */
const space = (hh) => h('div', { style: { flex: 'none', height: `${hh}mm` } });

/** Reparte palabras en `k` renglones lo más parejos posible. */
function split(words, k) {
  const len = (a, b) => words.slice(a, b).join(' ').length;
  const memo = new Map();
  const best = (from, left) => {
    if (left === 1) return { cost: len(from) ** 2, cuts: [] };
    const key = `${from}:${left}`;
    if (memo.has(key)) return memo.get(key);
    let out = { cost: Infinity, cuts: [] };
    for (let i = from + 1; i <= words.length - left + 1; i += 1) {
      const r = best(i, left - 1);
      const cost = len(from, i) ** 2 + r.cost;
      if (cost < out.cost) out = { cost, cuts: [i, ...r.cuts] };
    }
    memo.set(key, out);
    return out;
  };
  const cuts = [0, ...best(0, k).cuts, words.length];
  return cuts.slice(1).map((c, i) => words.slice(cuts[i], c).join(' '));
}

/**
 * Título que llena su hueco de w × hh mm: se prueba en 1 a 6 renglones y se queda con el
 * reparto que lo hace más grande. Con `justify`, cada renglón ocupa todo el ancho (cartel de
 * tipos); si no, todos del mismo cuerpo. `em`: ancho medio de una letra. `dress(i, renglón)`
 * añade estilo a cada renglón (`pad`: lo que crece de alto, en em) y `max` es el cuerpo máximo, en pt.
 */
function block(ctx, value, [family, weight], { w, hh, color, lh = 0.92, em = 0.45, max = 150, justify = false, align = 'left', dress = null, gap = 0, pad = 0, rows = 6, style = {} }) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const PT = 25.4 / 72;
  let pick = null;
  for (let k = 1; k <= Math.min(rows, words.length); k += 1) {
    const lines = split(words, k);
    const sizes = lines.map((l) => Math.min(max * PT, w / (Math.max(1.5, l.length) * em)));
    const eq = Math.min(...sizes);
    const tall = (justify ? sizes.reduce((a, b) => a + b, 0) : eq * k) * (lh + pad) + gap * (k - 1);
    const fit = Math.min(1, hh / tall);
    const score = justify ? Math.min(tall / hh, fit) : eq * fit;
    if (!pick || score > pick.score + 0.001) pick = { score, lines };
  }
  const els = pick.lines.map((l, i) => h('div', { text: l, style: { width: 'max-content', whiteSpace: 'pre', fontFamily: fontStack(family), fontWeight: weight, fontSize: '40pt', lineHeight: lh, color, ...(dress ? dress(i, l) : {}) } }));
  const el = h('div', { 'data-bleed': '', style: { flex: 'none', ...mm({ width: w, gap }), display: 'flex', flexDirection: 'column', alignItems: { left: 'flex-start', center: 'center', right: 'flex-end' }[align], ...style } }, ...els);
  sizeLines(ctx, els, { w, room: hh - gap * (els.length - 1), tall: lh + pad, max, justify });
  return el;
}

/**
 * Cuerpo de cada renglón, medido ya montado: el ancho manda y, si no caben de alto, bajan todos.
 * Con `stretch`, los tipos se alargan o se ensanchan (como los de madera) para llenar el hueco.
 */
function sizeLines(ctx, els, { w, room, tall, max, justify, stretch = false }) {
  ctx.afterMount?.push(() => {
    const [px, PT] = [96 / 25.4, 25.4 / 72];
    let sizes = els.map((e) => { e.style.fontSize = '100pt'; return Math.min(max, (99.5 * w * px) / Math.max(1, e.offsetWidth)); });
    if (!justify) sizes = sizes.map(() => Math.min(...sizes));
    // El alto se calcula: Chromium no da el nuevo hasta el fotograma siguiente.
    const free = room / (sizes.reduce((a, b) => a + b, 0) * PT * tall);
    const k = Math.min(1, free);
    els.forEach((e, i) => { e.style.fontSize = `${(sizes[i] * k).toFixed(2)}pt`; });
    if (!stretch) return;
    const [sx, sy] = [Math.min(1.45, 1 / k), Math.min(1.75, Math.max(1, free))];
    els.forEach((e, i) => Object.assign(e.style, { height: `${n(sizes[i] * k * PT * tall * sy)}mm`, transform: `scale(${n(sx)}, ${n(sy)})`, transformOrigin: '50% 0' }));
  });
}

/** Un texto corto que baja de cuerpo hasta caber en sus líneas; vacío, no ocupa. */
const small = (value, font, style = {}, lines = 1, hh = 7) => (value ? coverTitle(value, font, { flex: 'none', lineHeight: 1.15, ...style }, lines, hh) : null);

/** Líneas para el artista en la lista: con muchas canciones, una. */
const few = (tracks) => (tracks.length > 18 ? 1 : 2);
/** Una medida según las canciones que haya: 1 o 2, hasta 6, un disco normal o más de 18. Con pocas, crece el dibujo. */
const bySongs = (tracks, ...sizes) => sizes[[2, 6, 18, Infinity].findIndex((k) => tracks.length <= k)];
/** Cuerpo máximo del título en la lista: con pocas canciones hay sitio para uno mayor. */
const headSize = (s, tracks) => s.titleSize * bySongs(tracks, 3.4, 1.7, 1, 1);

/** Título y artista de la portada; sin título, el artista ocupa su sitio. */
const heads = (s, values) => {
  const [title, artist] = [fill(s.titleText, values), fill(s.artistText, values)];
  return title ? { title, artist } : { title: artist, artist: '' };
};

const INFO = '{pistas} canciones · {total}[ · {fecha}]';
const TEXTS = [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)']];

// ------------------------------------------------------------------- jazz

/** Barras colgadas a distinta altura, con un círculo que cambia los colores a su paso. */
function bars(s, w, hh, { cx, cy, r, lens, widths, photo = false }) {
  const total = widths.reduce((a, b) => a + b, 0);
  let x = 0;
  let a = '';
  widths.forEach((k, i) => {
    const bw = (k / total) * w;
    if (i % 2 === 0) a += `<rect x="${n(x)}" y="-1" width="${n(bw)}" height="${n(lens[(i / 2) % lens.length] * hh + 1)}"/>`;
    x += bw;
  });
  return `<defs><clipPath id="c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs><g fill="${s.block}">${a}</g>${photo ? '' : `${circle(cx, cy, r, s.accent)}<g clip-path="url(#c)" fill="${s.bg}">${a}</g>`}`;
}
const SYNC = [5, 2, 2, 2, 8, 3, 2, 2, 3, 6, 5, 2, 2, 3, 8, 2, 2, 3, 4];
const DROPS = [0.62, 1, 0.8, 0.46, 0.94, 0.7, 1, 0.56, 0.86, 0.4];

const jazz = template({
  id: 'jazz-2',
  name: 'Jazz',
  category: 'Carátula + lista',
  description: 'Barras sincopadas y un círculo que les cambia el color, con letra condensada enorme.',
  colors: [['bg', 'Fondo', '#12284B'], ['ink', 'Texto', '#F6F1E4'], ['block', 'Barras', '#2F74C0'], ['accent', 'Círculo', '#F2A900']],
  fonts: [['Título', 'title', 'League Gothic', 400, 34], ['Lista', 'list', 'Barlow Condensed', 700, 9.6]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoBars', label: 'Barras y círculo' }],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  spine: (s) => ({ bg: s.bg, ink: s.ink }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Naranja', style: { bg: '#181614', ink: '#F4EDDD', block: '#D9481C', accent: '#F1DFB8' } },
    { name: 'Papel', style: { bg: '#F2EBDB', ink: '#161616', block: '#161616', accent: '#D2281E' } },
    { name: 'Verde', style: { bg: '#0E3A31', ink: '#F3EFDF', block: '#4DA57C', accent: '#F4D24B' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const side = bySongs(tracks, 62, 46, 31, 15);
    const wide = w - side - 15;
    return page(s.bg,
      deco(s, 'decoBars', () => draw(side, hh, bars(s, side, hh, { cx: side * 0.62, cy: hh * 0.63, r: Math.min(41, side * 0.9), widths: tracks.length > 18 ? [5, 2, 2, 2, 5, 3] : SYNC.slice(0, tracks.length <= 2 ? 19 : tracks.length <= 6 ? 13 : 9), lens: [0.86, 1, 0.74, 1, 0.9, 1, 0.8] }))),
      column({ ...mm({ left: side + 7, right: 8, top: 7, bottom: 6.5 }) },
        block(ctx, up(fill(s.titleText, values)), [s.titleFont, s.titleWeight], { w: wide, hh: bySongs(tracks, 60, 30, 21, 19), color: s.ink, em: 0.37, lh: 0.95, max: headSize(s, tracks), rows: 3 }),
        small(up(fill(s.artistText, values)), [s.listFont, s.listWeight, 9.5], { color: s.accent, letterSpacing: '0.12em', marginTop: '1mm' }, few(tracks), 9),
        space(3),
        list(s, tracks, { upper: true, minFactor: 1.12, maxFactor: 1.75 }),
        small(up(fill(s.infoText, values)), [s.listFont, s.listWeight, 7], { color: s.ink, letterSpacing: '0.12em', marginTop: '2mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const photo = bgPhoto(ctx);
    const c = { cx: 78, cy: 36, r: 29 };
    return page(s.bg,
      deco(s, 'decoBars', () => layer({}, draw(120, 68, bars(s, 120, 68, { ...c, widths: SYNC, lens: DROPS, photo: !!photo })),
        photo ? photoIn(photo, { ...mm({ left: c.cx - c.r, top: c.cy - c.r, width: c.r * 2, height: c.r * 2 }), borderRadius: '50%' }) : null)),
      column({ ...mm({ left: 7, right: 7, top: 71, bottom: 6.5 }), justifyContent: 'space-between' },
        block(ctx, up(title), [s.titleFont, s.titleWeight], { w: 106, hh: 35, color: s.ink, em: 0.37, lh: 0.95, max: 100, rows: 3 }),
        small(up(artist), [s.listFont, s.listWeight, 12], { color: s.accent, letterSpacing: '0.12em' })));
  },
  renderDisc: ({ style: s }) => page(s.bg, draw(120, 120, `<defs><clipPath id="d"><circle cx="60" cy="60" r="48"/></clipPath></defs><g clip-path="url(#d)"><svg x="12" y="12" width="96" height="96" viewBox="0 0 96 96">${bars(s, 96, 96, { cx: 48, cy: 48, r: 31, widths: SYNC, lens: DROPS })}</svg></g>`)),
  discText: (s) => ({ color: s.ink }),
});

// ----------------------------------------------------------------- bolero

/** Noche de cartel: rayos, luna redonda y su reflejo en el mar. */
function moon(s, w, hh, { cx = w / 2, cy, r, sea, bottom = hh, reflect = 7 }) {
  let b = rect(0, 0, w, hh, s.ray1);
  for (let i = 0; i < 24; i += 1) b += poly([[cx, cy], at(cx, cy, 200, i * 15 - 3.75), at(cx, cy, 200, i * 15 + 3.75)], s.ray2);
  b += circle(cx, cy, r, s.moon);
  b += rect(0, sea, w, hh - sea, s.bg);
  const step = (bottom - sea) / (reflect + 0.6);
  for (let i = 0; i < reflect; i += 1) {
    const half = r * (0.92 - i * 0.1) * (i % 2 ? 0.72 : 1);
    b += rect(cx - half, sea + step * (i + 0.45), half * 2, Math.max(0.5, step * (0.5 - i * 0.035)), s.moon, `rx="${n(step * 0.2)}"`);
  }
  return b;
}

const bolero = template({
  id: 'bolero-2',
  name: 'Bolero',
  category: 'Carátula + lista',
  description: 'Luna llena sobre el mar, con rayos y reflejo, como un cartel de los años cuarenta.',
  colors: [['bg', 'Mar', '#17324A'], ['card', 'Papel de la lista', '#FBF0DA'], ['ink', 'Texto de la lista', '#17324A'], ['accent', 'Números', '#B4322F'], ['ray1', 'Cielo', '#C9443A'], ['ray2', 'Rayos', '#D9604A'], ['moon', 'Luna', '#FBE3B4'], ['moonText', 'Título', '#17324A']],
  fonts: [['Título', 'title', 'Abril Fatface', 400, 20], ['Artista', 'artist', 'Yellowtail', 400, 21], ['Lista', 'list', 'Abril Fatface', 400, 8.6]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoMoon', label: 'Luna, rayos y mar' }],
  textOn: [['ink', ['card'], 4.5], ['accent', ['card'], 3.5], ['moon', ['bg'], 4.5], ['moonText', ['moon'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.moon }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Habana', style: { bg: '#0F4C4A', card: '#F8F0DD', ink: '#0F3533', accent: '#C4562B', ray1: '#1C7F78', ray2: '#2C968C', moon: '#F8C95C', moonText: '#0F3533' } },
    { name: 'Medianoche', style: { bg: '#121327', card: '#F3EBDC', ink: '#1A1B33', accent: '#8C2F4B', ray1: '#2B2C55', ray2: '#383A6B', moon: '#F2E4C4', moonText: '#8C2F4B' } },
    { name: 'Clavel', style: { bg: '#4A1020', card: '#FFF3E6', ink: '#4A1020', accent: '#B5272D', ray1: '#EFA28A', ray2: '#F5B8A0', moon: '#FFF3DC', moonText: '#A51F2B' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const top = bySongs(tracks, 64, 38, 25, 16);
    return page(s.card,
      deco(s, 'decoMoon', () => draw(w, top + 19, moon(s, w, top + 19, { cy: top - 1, r: top * 0.8, sea: top, reflect: 0 }))) || box({ left: 0, right: 0, top: 0, ...mm({ height: top + 19 }), background: s.bg }),
      column({ ...mm({ left: 7, right: 7, top: top + 1.5, height: 16.5 }), alignItems: 'center', justifyContent: 'center' },
        block(ctx, fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w - 14, hh: 9.5, color: s.moon, em: 0.52, lh: 1.02, max: headSize(s, tracks), rows: 2, align: 'center' }),
        small(fill(s.artistText, values), [s.artistFont, s.artistWeight, s.artistSize * 0.72], { color: s.moon }, 1, 8)),
      column({ ...mm({ left: 8, right: 8, top: top + 22.5, bottom: 6 }) },
        list(s, tracks, { minFactor: 1.12, maxFactor: 1.8, numberKind: 'plain' }),
        small(fill(s.infoText, values), [s.listFont, s.listWeight, 6.6], { color: s.accent, textAlign: 'center', letterSpacing: '0.04em', marginTop: '1.5mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    return page(s.bg,
      deco(s, 'decoMoon', () => draw(120, 120, moon(s, 120, 120, { cy: 45, r: 40, sea: 81, bottom: 104 }))),
      column({ ...mm({ left: 25, top: 9, width: 70, height: 68 }), alignItems: 'center', justifyContent: 'center' },
        block(ctx, title, [s.titleFont, s.titleWeight], { w: 66, hh: 46, color: s.moonText, em: 0.52, lh: 1, max: 52, align: 'center' })),
      column({ ...mm({ left: 8, right: 8, top: 101, bottom: 5 }), alignItems: 'center', justifyContent: 'center' },
        small(artist, [s.artistFont, s.artistWeight, 32], { color: s.moon, textAlign: 'center' }, 1, 14)));
  },
  renderDisc: ({ style: s }) => {
    let b = circle(60, 60, 48.5, s.ray1);
    for (let i = 0; i < 24; i += 1) b += poly([[60, 60], at(60, 60, 48.5, i * 15 - 3.75), at(60, 60, 48.5, i * 15 + 3.75)], s.ray2);
    b += `<defs><clipPath id="m"><circle cx="60" cy="60" r="48.5"/></clipPath></defs>${circle(60, 60, 33, s.moon)}<g clip-path="url(#m)">${rect(0, 72, 120, 60, s.bg)}`;
    for (let i = 0; i < 6; i += 1) { const half = 30 * (1 - i * 0.12) * (i % 2 ? 0.72 : 1); b += rect(60 - half, 74 + i * 5.4, half * 2, 2.6 - i * 0.2, s.moon, 'rx="1"'); }
    return page(s.bg, draw(120, 120, `${b}</g>${ring(48.5, 0.8, s.moon)}`));
  },
  discText: (s) => ({ color: s.moon }),
});

// ---------------------------------------------------------------- clásica

/** Un pentagrama que ondula y se retuerce como una cinta. */
function staff(w, y, color, { amp = 9, gap = 3.2, turns = 1.1, shift = 0, width = 0.6 } = {}) {
  let d = '';
  for (let i = -2; i <= 2; i += 1) {
    for (let x = -2; x <= w + 2; x += 1.5) {
      const t = (x / w) * Math.PI * 2 * turns + shift;
      d += `${x === -2 ? 'M' : 'L'}${n(x)} ${n(y + amp * Math.sin(t) + i * gap * (0.62 + 0.38 * Math.cos(t * 1.7 + 0.6)))}`;
    }
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
}
/** Cartela con las esquinas mordidas. */
const plate = (x, y, w, hh, c, extra) => `<path d="M${x + c} ${y}H${x + w - c}A${c} ${c} 0 0 0 ${x + w} ${y + c}V${y + hh - c}A${c} ${c} 0 0 0 ${x + w - c} ${y + hh}H${x + c}A${c} ${c} 0 0 0 ${x} ${y + hh - c}V${y + c}A${c} ${c} 0 0 0 ${x + c} ${y}Z" ${extra}/>`;

const clasica = template({
  id: 'clasica-2',
  name: 'Clásica',
  category: 'Carátula + lista',
  description: 'Pentagramas que ondulan sobre un color pleno y una cartela con autor y obra.',
  colors: [['bg', 'Papel', '#F6EFDF'], ['ink', 'Texto', '#241A16'], ['block', 'Color pleno', '#7B1F27'], ['accent', 'Pentagramas', '#E2BE73'], ['workText', 'Obra', '#7B1F27']],
  fonts: [['Autor', 'title', 'Playfair Display SC', 700, 20], ['Obra y lista', 'list', 'EB Garamond', 400, 9.6]],
  texts: [['artistText', 'Autor o intérprete'], ['titleText', 'Obra'], ['infoText', 'Datos (pie)']],
  options: [{ key: 'roman', label: 'Números romanos', type: 'toggle' }],
  defaults: { infoText: INFO, roman: true },
  decorations: [{ key: 'decoStaff', label: 'Pentagramas' }],
  textOn: [['ink', ['bg'], 4.5], ['workText', ['bg'], 4.5], ['accent', ['block'], 3]],
  spine: (s) => ({ bg: s.block, ink: s.bg }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Botella', style: { block: '#1D4338', accent: '#D9C48B', workText: '#1D4338', bg: '#F4F0E2' } },
    { name: 'Azul', style: { block: '#1F3A68', accent: '#E8D9B0', workText: '#1F3A68', bg: '#F5F1E6' } },
    { name: 'Amarillo', style: { block: '#EFC23A', accent: '#1C1A17', workText: '#8A5A00', bg: '#FFFDF5', ink: '#1C1A17' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const top = bySongs(tracks, 66, 36, 24, 15);
    return page(s.bg,
      box({ left: 0, right: 0, top: 0, ...mm({ height: top }), background: s.block }),
      deco(s, 'decoStaff', () => draw(w, top, staff(w, top * 0.42, s.accent, { amp: top * 0.17, gap: top * 0.12 }) + staff(w, top * 0.6, s.accent, { amp: top * 0.2, gap: top * 0.1, shift: 2.4, turns: 0.9 }))),
      column({ ...mm({ left: 9, right: 9, top: top + 4, bottom: 6 }) },
        small(fill(s.artistText, values), [s.titleFont, s.titleWeight, s.titleSize * 0.85], { color: s.ink, lineHeight: 1.05, textWrap: 'balance' }, 2, 13),
        small(fill(s.titleText, values), [s.listFont, 700, 12], { color: s.workText, fontStyle: 'italic', lineHeight: 1.1, textWrap: 'balance', marginTop: '0.6mm' }, 2, 10),
        h('div', { style: { flex: 'none', borderTop: `0.7mm solid ${s.ink}`, borderBottom: `0.25mm solid ${s.ink}`, height: '0.7mm', margin: '2.4mm 0 1.6mm' } }),
        list(s, tracks, { minFactor: 1.05, maxFactor: 1.6, numberKind: s.roman ? 'roman' : 'dot', numberColor: s.workText, numberStyle: { width: s.roman ? bySongs(tracks, '1.4em', '1.8em', '2.4em', '3.3em') : '1.6em' } }),
        small(fill(s.infoText, values), [s.listFont, 400, 7.6], { color: s.ink, fontStyle: 'italic', marginTop: '1.5mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const photo = bgPhoto(ctx);
    return page(s.block,
      photo ? photoIn(photo, mm({ left: 0, top: 0, width: 120, height: 80 })) : null,
      deco(s, 'decoStaff', () => draw(120, 120, photo ? staff(120, 110, s.accent, { amp: 3, gap: 2.4 })
        : staff(120, 26, s.accent, { amp: 11, gap: 5.2 }) + staff(120, 42, s.accent, { amp: 13, gap: 4.4, shift: 2.4, turns: 0.9 }) + staff(120, 106, s.accent, { amp: 5, gap: 4, shift: 1 }))),
      draw(120, 120, plate(10, 60, 100, 44, 5, `fill="${s.bg}"`) + plate(12, 62, 96, 40, 4.4, `fill="none" stroke="${s.ink}" stroke-width="0.7"`)),
      column({ ...mm({ left: 17, right: 17, top: 65, height: 34 }), alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
        block(ctx, artist || title, [s.titleFont, s.titleWeight], { w: 84, hh: 17, color: s.ink, em: 0.62, lh: 1.05, max: 36, rows: 3, align: 'center' }),
        artist && h('div', { style: { flex: 'none', width: '16mm', height: '0.7mm', background: s.workText, margin: '1.8mm 0 1.4mm' } }),
        small(artist && title, [s.listFont, 700, 17], { color: s.workText, fontStyle: 'italic', lineHeight: 1.08, textWrap: 'balance' }, 3, 13)));
  },
  renderDisc: ({ style: s }) => {
    let b = '';
    for (const [r0, amp, k, shift] of [[40, 2.6, 5, 0], [30.5, 2.4, 4, 1.4]]) {
      for (let i = -2; i <= 2; i += 1) {
        const pts = Array.from({ length: 180 }, (_, j) => { const t = (j * Math.PI * k) / 90 + shift; return at(60, 60, r0 + amp * Math.sin(t) + i * 1.7 * (0.62 + 0.38 * Math.cos(t + 0.6)), j * 2); });
        b += poly(pts, 'none', `stroke="${s.accent}" stroke-width="0.6"`);
      }
    }
    return page(s.bg, draw(120, 120, circle(60, 60, 49, s.block) + b + circle(60, 60, 22.5, s.bg) + ring(21, 0.6, s.ink)));
  },
  discText: (s) => ({ color: s.ink }),
});

// --------------------------------------------------------------- art déco

/** Pétalo de abanico: cuña con la punta redonda. */
function petal(cx, cy, a, half, r0, r1, attrs) {
  const k = r1 * Math.sin((half * Math.PI) / 180);
  const p = (r, x) => at(cx, cy, r, x).map(n).join(' ');
  return `<path d="M${p(r0, a - half)}L${p(r1, a - half)}A${n(k)} ${n(k)} 0 0 1 ${p(r1, a + half)}L${p(r0, a + half)}Z" ${attrs}/>`;
}
/** Abanico de tres órdenes de pétalos; `from`–`to` en grados, `R` el radio grande. */
function fan(s, cx, cy, R, from, to, count, hub = 0.27) {
  const step = (to - from) / count;
  const line = `fill="${s.bg}" stroke="${s.accent}" stroke-width="0.6"`;
  const full = to - from >= 360;
  let b = '';
  for (let i = 0; i < count; i += 1) {
    const a = from + step * (i + 0.5);
    b += petal(cx, cy, a, step / 2, 0, R, line) + petal(cx, cy, a, step * 0.27, R * 0.5, R * 0.96, `fill="${s.accent}"`);
  }
  for (let i = 0; i < count + (full ? 0 : 1); i += 1) {
    const a = from + step * i;
    b += petal(cx, cy, a, step / 2, 0, R * 0.7, line) + petal(cx, cy, a, step * 0.3, 0, R * 0.67, `fill="${s.jade}"`);
  }
  for (let i = 0; i < count; i += 1) b += petal(cx, cy, from + step * (i + 0.5), step / 2, 0, R * 0.44, `fill="${s.accent}" stroke="${s.bg}" stroke-width="0.6"`);
  return b + circle(cx, cy, R * hub, s.bg, `stroke="${s.accent}" stroke-width="0.6"`) + ring(n(R * hub * 0.82), 1.4, s.accent, cx, cy);
}
/** Marco de la lista: dos filetes con las esquinas en escalera. */
function steps(s, w, hh, top) {
  const path = (d, k) => { const [l, t, r, b] = [d, top + d - 4, w - d, hh - d]; return `M${l + 2 * k} ${t}H${r - 2 * k}V${t + k}H${r - k}V${t + 2 * k}H${r}V${b - 2 * k}H${r - k}V${b - k}H${r - 2 * k}V${b}H${l + 2 * k}V${b - k}H${l + k}V${b - 2 * k}H${l}V${t + 2 * k}H${l + k}V${t + k}H${l + 2 * k}Z`; };
  return `${rect(0, top, w, hh, s.bg)}<path d="${path(4.5, 2.4)}" fill="${s.bg}" stroke="${s.accent}" stroke-width="0.7"/><path d="${path(6, 2.4)}" fill="none" stroke="${s.accent}" stroke-width="0.35"/>`;
}

const artdeco = template({
  id: 'artdeco-2',
  name: 'Art déco',
  category: 'Estéticas',
  description: 'Un gran abanico de pétalos dorados sobre una cartela escalonada, como un cine de los años veinte.',
  colors: [['bg', 'Fondo', '#11161A'], ['ink', 'Texto', '#F4E9D0'], ['accent', 'Oro', '#D3A74F'], ['jade', 'Segundo color', '#1F6A5E']],
  fonts: [['Título', 'title', 'Josefin Sans', 700, 19], ['Lista', 'list', 'Josefin Sans', 700, 8.7]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoFan', label: 'Abanico' }, { key: 'decoSteps', label: 'Cartela escalonada' }],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.accent }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Marfil', style: { bg: '#F5ECD9', ink: '#1C1A17', accent: '#8F6420', jade: '#1C1A17' } },
    { name: 'Burdeos', style: { bg: '#2E0B14', ink: '#F8EAD6', accent: '#E0B568', jade: '#8A2434' } },
    { name: 'Medianoche', style: { bg: '#101A3A', ink: '#F1EBDA', accent: '#D9BE82', jade: '#3C5AA6' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const top = bySongs(tracks, 66, 40, 27, 15);
    return page(s.bg,
      deco(s, 'decoFan', () => draw(w, top, fan(s, w / 2, top * 1.35, top * 1.3, -90, 90, 15, 0.42))),
      deco(s, 'decoSteps', () => draw(w, hh, steps(s, w, hh, top))),
      column({ ...mm({ left: 11, right: 11, top: top + 3.2, bottom: 9 }) },
        block(ctx, up(fill(s.titleText, values)), [s.titleFont, s.titleWeight], { w: w - 26, hh: bySongs(tracks, 17, 14, 12, 12), color: s.accent, em: 0.66, lh: 1.08, max: headSize(s, tracks), rows: 2, align: 'center', style: { alignSelf: 'center' } }),
        small(up(fill(s.artistText, values)), [s.titleFont, s.titleWeight, 8.4], { color: s.ink, letterSpacing: '0.14em', textAlign: 'center', marginTop: '0.4mm' }, few(tracks), 8),
        h('div', { style: { flex: 'none', height: '0.6mm', background: s.accent, margin: '1.6mm 0' } }),
        list(s, tracks, { minFactor: 1.12, maxFactor: 1.8, numberKind: 'plain', numberStyle: { width: '1.7em' } }),
        small(up(fill(s.infoText, values)), [s.listFont, s.listWeight, 6.4], { color: s.accent, letterSpacing: '0.12em', textAlign: 'center', marginTop: '1.5mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    return page(s.bg,
      deco(s, 'decoFan', () => draw(120, 120, fan(s, 60, 80, 74, -98, 98, 15))),
      deco(s, 'decoSteps', () => draw(120, 120, [[4, 88], [14, 82], [24, 76]].map(([x, y]) => rect(x, y, 120 - x * 2, 130 - y, s.bg, `stroke="${s.accent}" stroke-width="0.7"`)).join('') + rect(4.4, 88.4, 111.2, 40, s.bg) + rect(14.4, 82.4, 91.2, 40, s.bg) + rect(24.4, 76.4, 71.2, 40, s.bg))),
      column({ ...mm({ left: 10, right: 10, top: 80, bottom: 6 }), alignItems: 'center', justifyContent: 'center' },
        block(ctx, up(title), [s.titleFont, s.titleWeight], { w: 92, hh: 23, color: s.accent, em: 0.66, lh: 1.05, max: 40, rows: 3, align: 'center' }),
        small(up(artist), [s.titleFont, s.titleWeight, 10], { color: s.ink, letterSpacing: '0.16em', textAlign: 'center', marginTop: '1.4mm' }, 2, 8)));
  },
  renderDisc: ({ style: s }) => page(s.bg, draw(120, 120, fan(s, 60, 60, 45, 0, 360, 24, 0.5) + ring(49.6, 0.7, s.accent))),
  discText: (s) => ({ color: s.accent }),
});

// ---------------------------------------------------------------- western

const LINKS = new Set('a al con de del e el en i la las los o para per por sin y the of and in on for to amb dels les els que un una'.split(' '));
/** Renglones de cartel: las palabras de enlace del medio van solas, pequeñas entre filetes. */
function billLines(value) {
  const words = up(value).split(/\s+/).filter(Boolean);
  const link = (w) => LINKS.has(w.toLowerCase());
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length) split(run, run.join(' ').length > 18 && run.length > 1 ? 2 : 1).forEach((l) => out.push({ text: l }));
    run = [];
  };
  words.forEach((w, i) => {
    const middle = link(w) && i < words.length - 1;
    if (middle && run.length && !run.every(link)) { flush(); out.push({ text: w, link: true }); } else if (middle && !run.length && out.at(-1)?.link) out.at(-1).text += ` ${w}`;
    else run.push(w);
  });
  flush();
  return out.length <= 7 ? out : split(words, 5).map((l) => ({ text: l }));
}
/** Orla de triángulos en el filo. */
function teeth(s, w, y, dir) {
  const k = Math.round(w / 5);
  let b = rect(0, dir > 0 ? y : y - 1.6, w, 1.6, s.ink);
  for (let i = 0; i < k; i += 1) b += poly([[(i * w) / k + 0.35, y + dir * 1.5], [((i + 1) * w) / k - 0.35, y + dir * 1.5], [((i + 0.5) * w) / k, y + dir * 5]], s.ink);
  return b;
}
/** El título como cartel: renglones a todo el ancho; los largos, con el tipo estrecho. */
function bill(ctx, value, w, hh, max) {
  const s = ctx.style;
  const words = up(value).split(/\s+/).filter(Boolean);
  // En poco alto no hay sitio para tantos renglones.
  const rows = hh < 20 && words.length ? split(words, words.length > 4 ? 2 : 1).map((l) => ({ text: l })) : billLines(value);
  if (!rows.length) return null;
  const big = rows.filter((r) => !r.link);
  const linkH = Math.min(8, hh * 0.105);
  const gap = Math.min(2, hh * 0.025);
  const els = big.map((r, i) => {
    const slim = r.text.length > 13;
    return h('div', { text: r.text, style: { width: 'max-content', whiteSpace: 'pre', lineHeight: 0.9, fontSize: '40pt', color: i % 2 ? s.accent : s.ink, fontFamily: fontStack(slim ? s.listFont : s.titleFont), fontWeight: slim ? s.listWeight : s.titleWeight } });
  });
  const rule = () => h('div', { style: { flex: '1 1 0', borderTop: `0.7mm solid ${s.ink}`, borderBottom: `0.35mm solid ${s.ink}`, height: '0.6mm' } });
  sizeLines(ctx, els, { w, room: hh - linkH * (rows.length - big.length) - gap * (rows.length - 1), tall: 0.9, max, justify: true, stretch: true });
  return h('div', { 'data-bleed': '', style: { flex: 'none', ...mm({ width: w, gap }), display: 'flex', flexDirection: 'column', alignItems: 'center' } }, ...rows.map((r) => (r.link
    ? h('div', { style: { flex: 'none', alignSelf: 'stretch', height: `${linkH}mm`, display: 'flex', alignItems: 'center', gap: '3mm' } }, rule(),
      h('div', { text: r.text, style: { fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${n(linkH * 2.75)}pt`, lineHeight: 1, letterSpacing: '0.08em', color: s.ink } }), rule())
    : els[big.indexOf(r)])));
}

const western = template({
  id: 'western-2',
  name: 'Western',
  category: 'Carátula + lista',
  description: 'Cartel de tipos de madera: cada renglón llena el ancho con un cuerpo distinto, entre filetes.',
  colors: [['bg', 'Papel', '#E9D3A6'], ['ink', 'Tinta', '#2A1A12'], ['accent', 'Segunda tinta', '#A62A1B']],
  fonts: [['Tipo ancho', 'title', 'Alfa Slab One', 400, 60], ['Tipo estrecho y lista', 'list', 'League Gothic', 400, 12]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoRules', label: 'Orlas' }, { key: 'decoWorn', label: 'Tinta gastada' }],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4]],
  spine: (s) => ({ bg: s.accent, ink: s.bg }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Periódico', style: { bg: '#F1EBDC', ink: '#171513', accent: '#171513' } },
    { name: 'Añil', style: { bg: '#EFE2C4', ink: '#1C2B4A', accent: '#B5341F' } },
    { name: 'Noche', style: { bg: '#221713', ink: '#F0DDB4', accent: '#E0843A' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tall = bySongs(tracks, 72, 42, 29, 14);
    return page(s.bg,
      deco(s, 'decoRules', () => draw(w, hh, teeth(s, w, 0, 1) + teeth(s, w, hh, -1))),
      column({ ...mm({ left: 8, right: 8, top: 8, bottom: 8 }) },
        small(up(fill(s.artistText, values)), [s.listFont, s.listWeight, 15], { color: s.accent, textAlign: 'center', letterSpacing: '0.06em', lineHeight: 1.1 }, 1, 8),
        space(1),
        bill(ctx, fill(s.titleText, values), w - 16, tall, headSize(s, tracks)),
        h('div', { style: { flex: 'none', borderTop: `1.2mm solid ${s.ink}`, borderBottom: `0.35mm solid ${s.ink}`, height: '0.8mm', margin: '2mm 0 1.4mm' } }),
        list(s, tracks, { upper: true, minFactor: 1.05, maxFactor: 1.6, numberKind: 'plain', numberStyle: { width: '1.2em' }, rowStyle: { letterSpacing: '0.035em' }, leader: '.', durationStyle: { opacity: 1 } }),
        small(up(fill(s.infoText, values)), [s.listFont, s.listWeight, 8], { color: s.accent, textAlign: 'center', letterSpacing: '0.1em', marginTop: '1.2mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    return page(s.bg,
      deco(s, 'decoRules', () => draw(120, 120, teeth(s, 120, 0, 1) + teeth(s, 120, 120, -1))),
      column({ ...mm({ left: 8, right: 8, top: 8, bottom: 8 }), justifyContent: 'space-between' },
        artist ? h('div', { style: { flex: 'none', background: s.accent, height: '13mm', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4mm' } },
          small(up(artist), [s.listFont, s.listWeight, 27], { color: s.bg, letterSpacing: '0.06em', textAlign: 'center', lineHeight: 1.05 }, 1, 12)) : null,
        bill(ctx, title, 104, artist ? 74 : 88, 170),
        h('div', { style: { flex: 'none', borderTop: `1.2mm solid ${s.ink}`, borderBottom: `0.35mm solid ${s.ink}`, height: '0.8mm' } }),
        small(up(fill(s.infoText, values)), [s.listFont, s.listWeight, 14], { color: s.ink, textAlign: 'center', letterSpacing: '0.12em', lineHeight: 1 })),
      deco(s, 'decoWorn', () => grain(s.bg, { dots: 420, scratches: 26, seed: 19, opacity: 0.75 })));
  },
  renderDisc: ({ style: s }) => {
    let b = circle(60, 60, 49, s.ink) + circle(60, 60, 47.2, s.bg) + circle(60, 60, 45.8, s.accent);
    for (let i = 0; i < 32; i += 1) b += poly([at(60, 60, 34.5, i * 11.25 - 5.3), at(60, 60, 44.6, i * 11.25), at(60, 60, 34.5, i * 11.25 + 5.3)], s.bg);
    b += circle(60, 60, 34, s.bg) + circle(60, 60, 32.8, s.ink);
    for (let i = 0; i < 16; i += 1) b += poly([at(60, 60, 21, i * 22.5 - 5), at(60, 60, 31.4, i * 22.5), at(60, 60, 21, i * 22.5 + 5)], s.bg);
    return page(s.bg, draw(120, 120, b + circle(60, 60, 22.6, s.bg) + ring(21.4, 0.6, s.ink)));
  },
  discText: (s) => ({ color: s.ink }),
});

// ------------------------------------------------------------ trap gótico

/** Recorrido por el borde de un rectángulo de esquinas redondas: [largo, s → [x, y, dx, dy]]. */
function roundPath(x, y, w, hh, r) {
  const arc = (Math.PI * r) / 2;
  const turn = (cx, cy, t, a0) => { const a = a0 + (t / r) * (180 / Math.PI); return [...at(cx, cy, r, a), ...at(0, 0, 1, a + 90)]; };
  const parts = [
    [w - 2 * r, (t) => [x + r + t, y, 1, 0]], [arc, (t) => turn(x + w - r, y + r, t, 0)],
    [hh - 2 * r, (t) => [x + w, y + r + t, 0, 1]], [arc, (t) => turn(x + w - r, y + hh - r, t, 90)],
    [w - 2 * r, (t) => [x + w - r - t, y + hh, -1, 0]], [arc, (t) => turn(x + r, y + hh - r, t, 180)],
    [hh - 2 * r, (t) => [x, y + hh - r - t, 0, -1]], [arc, (t) => turn(x + r, y + r, t, 270)]];
  const total = parts.reduce((a, p) => a + p[0], 0);
  return [total, (s) => {
    let t = ((s % total) + total) % total;
    for (const [l, f] of parts) { if (t <= l) return f(t); t -= l; }
    return parts[0][1](0);
  }];
}
const circlePath = (r) => [Math.PI * 2 * r, (s) => { const a = (s / r) * (180 / Math.PI); return [...at(60, 60, r, a), ...at(0, 0, 1, a + 90)]; }];

/** Alambre de espino a lo largo de un recorrido cerrado: dos hilos trenzados y púas. */
function wire([total, path], color, bg, { wave = 9, amp = 1.3, width = 0.9, every = 18, spike = 5 } = {}) {
  const turns = Math.round(total / wave);
  const half = total / turns / 2;
  const spot = (s, off) => { const [x, y, dx, dy] = path(s); return [x - dy * off, y + dx * off]; };
  const line = (pts, stroke, w) => `<path d="M${pts.map((p) => p.map(n).join(' ')).join('L')}" stroke="${stroke}" stroke-width="${n(w)}"/>`;
  const strand = (sign, k) => Array.from({ length: 9 }, (_, i) => { const u = k - 0.5 + i / 8; return spot(u * half, sign * amp * Math.sin(u * Math.PI)); });
  let b = '';
  for (let k = 0; k < turns * 2; k += 1) {
    const sign = k % 2 ? 1 : -1;
    b += line(strand(-sign, k), color, width) + line(strand(sign, k).slice(2, 7), bg, width * 1.9) + line(strand(sign, k), color, width);
  }
  const count = Math.round(total / every);
  for (let i = 0; i < count; i += 1) {
    const s = (i + 0.5) * (total / count);
    const [x, y, dx, dy] = path(s);
    const base = (Math.atan2(dx, -dy) * 180) / Math.PI;
    for (const [a, k] of [[38, 1], [142, 0.86], [218, 1], [322, 0.86]]) b += poly([at(x, y, width * 0.8, base + a - 90), at(x, y, spike * k, base + a), at(x, y, width * 0.8, base + a + 90)], color);
    for (const o of [-1.25, 0, 1.25]) {
      const coil = [spot(s + o * width - width * 0.35, -amp * 1.25), spot(s + o * width + width * 0.35, amp * 1.25)];
      b += line(coil, bg, width * 1.7) + line(coil, color, width);
    }
  }
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${b}</g>`;
}

const trap = template({
  id: 'trap-gotico-2',
  name: 'Trap gótico',
  category: 'Rap / trap',
  description: 'Letra gótica a toda la portada dentro de un marco de alambre de espino.',
  colors: [['bg', 'Fondo', '#0B0B0D'], ['ink', 'Título y lista', '#F2F0EB'], ['accent', 'Artista y números', '#E23A3A'], ['steel', 'Alambre', '#A9ADB5']],
  fonts: [['Título', 'title', 'Grenze Gotisch', 700, 44], ['Lista', 'list', 'Barlow Condensed', 700, 9.4]],
  texts: TEXTS,
  options: [{ key: 'photoCover', label: 'La imagen de fondo en la portada', type: 'toggle' }],
  defaults: { infoText: INFO, photoCover: true },
  decorations: [{ key: 'decoWire', label: 'Alambre de espino' }],
  textOn: [['ink', ['bg'], 7], ['accent', ['bg'], 4], ['steel', ['bg'], 3]],
  spine: (s) => ({ bg: s.bg, ink: s.ink }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Hueso', style: { bg: '#E9E4D8', ink: '#121212', accent: '#A3161E', steel: '#4A4A4C' } },
    { name: 'Sangre', style: { bg: '#5E0A12', ink: '#F7EDE4', accent: '#F2B8A8', steel: '#D9A79C' } },
    { name: 'Oro', style: { bg: '#0D0B08', ink: '#F3E6C4', accent: '#D6A63A', steel: '#B8923A' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tall = bySongs(tracks, 58, 32, 21, 12);
    return page(s.bg,
      deco(s, 'decoWire', () => draw(w, hh, wire(roundPath(6, 6, w - 12, hh - 12, 5), s.steel, s.bg, { wave: 7, amp: 0.95, width: 0.65, every: 15.5, spike: 3.7 }))),
      column({ ...mm({ left: 13, right: 13, top: 11.5, bottom: 11 }) },
        block(ctx, fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w - 26, hh: tall, color: s.ink, em: 0.47, lh: 1, max: headSize(s, tracks), rows: 2, align: 'center' }),
        small(up(fill(s.artistText, values)), [s.listFont, s.listWeight, 9], { color: s.accent, letterSpacing: '0.16em', textAlign: 'center', marginTop: '0.8mm' }, few(tracks), 8),
        space(2.4),
        list(s, tracks, { upper: true, minFactor: 1.12, maxFactor: 1.7 }),
        small(up(fill(s.infoText, values)), [s.listFont, s.listWeight, 6.8], { color: s.steel, letterSpacing: '0.14em', textAlign: 'center', marginTop: '1.4mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const photo = s.photoCover !== false && bgPhoto(ctx);
    return page(photo ? '#000000' : s.bg,
      photo ? photoIn(photo, { inset: 0 }) : null,
      photo ? layer({ background: 'rgba(0, 0, 0, 0.58)' }) : null,
      deco(s, 'decoWire', () => draw(120, 120, wire(roundPath(8, 8, 104, 104, 7), photo ? '#E6E6E6' : s.steel, photo ? '#1A1A1A' : s.bg, { wave: 10.5, amp: 1.5, width: 1.05, every: 20.5, spike: 6 }))),
      column({ inset: '17mm', alignItems: 'center', justifyContent: 'center' },
        block(ctx, title, [s.titleFont, s.titleWeight], { w: 86, hh: 72, color: photo ? '#FFFFFF' : s.ink, em: 0.47, lh: 0.95, max: 130, align: 'center' }),
        small(up(artist), [s.listFont, s.listWeight, 12], { color: photo ? '#FFFFFF' : s.accent, letterSpacing: '0.18em', textAlign: 'center', marginTop: '3mm' }, 2, 11)));
  },
  renderDisc: ({ style: s }) => page(s.bg, draw(120, 120, wire(circlePath(42.5), s.steel, s.bg, { wave: 10.3, amp: 1.5, width: 1.05, every: 20.5, spike: 5.8 }) + circle(60, 60, 31.5, s.accent) + wire(circlePath(26), s.bg, s.accent, { wave: 8, amp: 1.05, width: 0.8, every: 15.5, spike: 4.2 }))),
  discText: (s) => ({ color: s.ink }),
});

// -------------------------------------------------------- flyer de barrio

/** Lado roto entre dos puntos. */
function torn([x1, y1], [x2, y2], r, rough = 0.9) {
  const long = Math.hypot(x2 - x1, y2 - y1);
  const k = Math.max(2, Math.round(long / 1.8));
  const [nx, ny] = [-(y2 - y1) / long, (x2 - x1) / long];
  return Array.from({ length: k }, (_, i) => { const d = (r() - 0.5) * 2 * rough; return [x1 + ((x2 - x1) * i) / k + nx * d, y1 + ((y2 - y1) * i) / k + ny * d]; });
}
/** Resto de cartel arrancado: el color y, debajo, el filo claro del papel. */
function scrap(pts, color, edge, seed) {
  const r = seeded(seed);
  const all = pts.flatMap((p, i) => torn(p, pts[(i + 1) % pts.length], r));
  const [cx, cy] = [0, 1].map((j) => all.reduce((a, p) => a + p[j], 0) / all.length);
  const out = all.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy); const k = (d + 0.5 + r() * 1.3) / d; return [cx + (x - cx) * k, cy + (y - cy) * k]; });
  return poly(out, edge) + poly(all, color);
}
/** Trama de puntos que crece hacia abajo. */
function dots(x0, y0, w, hh, color, step = 2.6) {
  let b = '';
  const rows = Math.floor(hh / (step / 2));
  for (let j = 0; j < rows; j += 1) {
    const r = (step * 0.62 * j) / rows;
    if (r < 0.18) continue;
    for (let x = x0 + (j % 2 ? step / 2 : 0); x < x0 + w; x += step) b += `<circle cx="${n(x)}" cy="${n(y0 + (j * step) / 2)}" r="${n(r)}"/>`;
  }
  return `<g fill="${color}">${b}</g>`;
}
/** Palabras del título en tiras de tinta, cada una un poco torcida. */
const strips = (ctx, value, o) => block(ctx, up(value), [ctx.style.titleFont, ctx.style.titleWeight], {
  em: 0.5, lh: 1.16, pad: 0.06, ...o,
  dress: (i) => ({ background: ctx.style.ink, color: i % 3 === 1 ? ctx.style.accent : ctx.style.paper, padding: '0.01em 0.14em 0.05em', transform: `rotate(${[-1.6, 0.9, -0.7, 1.3][i % 4]}deg)`, marginLeft: `${[0, 3, 1, 2][i % 4]}mm` }),
});
/** La pared: restos de otros carteles en las esquinas. */
const wall = (s, w, hh) => scrap([[-6, -6], [w * 0.52, -6], [w * 0.46, hh * 0.3], [w * 0.2, hh * 0.36], [-6, hh * 0.5]], s.accent, s.paper, 5) + scrap([[w * 0.6, -6], [w + 6, -6], [w + 6, hh * 0.42], [w * 0.72, hh * 0.3]], s.tag, s.paper, 8)
  + scrap([[-6, hh * 0.62], [w * 0.4, hh * 0.7], [w * 0.5, hh + 6], [-6, hh + 6]], s.tag, s.paper, 12) + scrap([[w * 0.6, hh * 0.76], [w + 6, hh * 0.55], [w + 6, hh + 6], [w * 0.56, hh + 6]], s.accent, s.paper, 21);
const tapeBit = (s, pos, deg) => box({ ...mm({ width: 20, height: 5.4, ...pos }), background: s.tape, transform: `rotate(${deg}deg)` });
/** Pegatina redonda con texto (de fábrica, el año). */
const sticker = (s, value, pos, d) => (value ? deco(s, 'decoSticker', () => box({ ...mm({ ...pos, width: d, height: d }), borderRadius: '50%', background: s.accent, border: `0.9mm solid ${s.ink}`, boxSizing: 'border-box', display: 'grid', placeItems: 'center', transform: 'rotate(11deg)' },
  coverTitle(up(value), [s.titleFont, s.titleWeight, d * 0.86], { color: s.ink, lineHeight: 1.05, textAlign: 'center', maxWidth: `${n(d * 0.76)}mm` }, 3, d * 0.7))) : null);

const flyer = template({
  id: 'flyer-barrio-2',
  name: 'Flyer de barrio',
  category: 'Rap / trap',
  description: 'Un cartel fotocopiado y pegado con cinta en una pared llena de restos de otros carteles.',
  colors: [['paper', 'Cartel', '#EFEBDF'], ['ink', 'Tinta', '#141414'], ['accent', 'Destacado', '#FFD21A'], ['tag', 'Firma', '#D9202E'], ['wallShade', 'Pared', '#34363A'], ['tape', 'Cinta', '#CDBF8E']],
  fonts: [['Título', 'title', 'Anton', 400, 26], ['Firma', 'tag', 'Permanent Marker', 400, 20], ['Lista', 'list', 'Anton', 400, 8.8]],
  texts: [['titleText', 'Título'], ['artistText', 'Firma'], ['stickerText', 'Pegatina'], ['infoText', 'Banda de datos']],
  defaults: { infoText: INFO, stickerText: '{fecha}' },
  decorations: [{ key: 'decoWall', label: 'Restos de carteles' }, { key: 'decoTape', label: 'Cinta adhesiva' }, { key: 'decoSticker', label: 'Pegatina redonda' }, { key: 'decoDots', label: 'Trama de fotocopia' }],
  textOn: [['ink', ['paper', 'accent'], 4.5], ['tag', ['paper'], 3.5]],
  spine: (s) => ({ bg: s.ink, ink: s.accent }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Metro', style: { paper: '#F4F4F2', accent: '#38BDEB', tag: '#E1262F', wallShade: '#1F3A5F', tape: '#C9CDD2' } },
    { name: 'Butano', style: { paper: '#F6EAD2', accent: '#FF8A1F', tag: '#1E6B57', wallShade: '#2B211C', tape: '#D8C79A' } },
    { name: 'Chicle', style: { paper: '#FFF3F0', accent: '#FF7FB0', tag: '#2A46C8', wallShade: '#2A2342', tape: '#E3D3A6' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tall = bySongs(tracks, 60, 36, 25, 15);
    const badge = s.decoSticker !== false && fill(s.stickerText, values);
    const info = up(fill(s.infoText, values));
    return page(s.wallShade,
      deco(s, 'decoWall', () => draw(w, hh, wall(s, w, hh))),
      box({ ...mm({ left: 5, right: 5, top: 5.5, bottom: 4.5 }), background: s.paper, transform: 'rotate(-0.8deg)' }),
      deco(s, 'decoTape', () => layer({}, tapeBit(s, { left: -4, top: 3.5 }, -32), tapeBit(s, { left: w - 16, top: 3 }, 30))),
      column({ ...mm({ left: 10, right: 10, top: 9, bottom: 9 }), transform: 'rotate(-0.8deg)' },
        small(fill(s.artistText, values), [s.tagFont, s.tagWeight, s.tagSize * 0.8], { color: s.tag, lineHeight: 1.1, width: `${w - (badge ? 46 : 20)}mm` }, 1, 9),
        strips(ctx, fill(s.titleText, values), { w: w - (badge ? 50 : 26), hh: tall, max: headSize(s, tracks), rows: 3, gap: 0.4, style: { marginTop: '0.6mm' } }),
        space(badge && !fill(s.titleText, values) ? 13 : 2.6),
        list(s, tracks, { upper: true, minFactor: 1.2, maxFactor: 1.8, rowStyle: { letterSpacing: '0.03em' }, numberColor: s.accent, numberStyle: { background: s.ink, minWidth: '1.7em', textAlign: 'center', lineHeight: 1.3 }, durationStyle: { opacity: 1 } }),
        info ? h('div', { style: { flex: 'none', background: s.accent, marginTop: '1.8mm', padding: '0.7mm 2mm' } }, small(info, [s.listFont, s.listWeight, 7.4], { color: s.ink, letterSpacing: '0.14em', textAlign: 'center' })) : null),
      tracks.length > 18 ? sticker(s, badge, { right: 8, top: 7.5 }, 14) : sticker(s, badge, { right: 9, top: 10 }, 21));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const photo = bgPhoto(ctx);
    const badge = s.decoSticker !== false && fill(s.stickerText, values);
    return page(s.wallShade,
      deco(s, 'decoWall', () => draw(120, 120, wall(s, 120, 120))),
      box({ ...mm({ left: 11, top: 9, width: 98, height: 102 }), background: s.paper, transform: 'rotate(-2.4deg)', overflow: 'hidden' },
        photo ? photoIn(photo, mm({ left: 4, right: 4, top: 19, bottom: 4 })) : deco(s, 'decoDots', () => draw(98, 102, dots(0, 40, 98, 64, s.accent, 3.6))),
        column({ ...mm({ left: 5, right: 5, top: 3.5, bottom: 6 }), justifyContent: 'space-between' },
          small(artist, [s.tagFont, s.tagWeight, 30], { color: s.tag, lineHeight: 1.1, maxWidth: badge ? '66mm' : '100%' }, 2, 15) || space(1),
          strips(ctx, title, { w: 82, hh: photo ? 50 : 74, gap: 0.8, max: 84 }))),
      deco(s, 'decoTape', () => layer({}, tapeBit(s, { left: 1, top: 10 }, -38), tapeBit(s, { left: 98, top: 104 }, -36))),
      sticker(s, badge, { right: 6, top: 8 }, 26));
  },
  renderDisc: ({ style: s }) => page(s.ink, draw(120, 120, `<defs><clipPath id="f"><circle cx="60" cy="60" r="49"/></clipPath></defs><g clip-path="url(#f)">${rect(0, 0, 120, 120, s.accent)}${dots(8, 56, 104, 56, s.ink, 3.6)}${scrap([[4, 46], [116, 34], [116, 66], [4, 80]], s.paper, s.paper, 31)}${scrap([[4, 60], [116, 47], [116, 57], [4, 70]], s.tag, s.tag, 17)}</g>${ring(49, 0.8, s.paper)}`)),
  discText: (s) => ({ color: s.accent }),
});

// -------------------------------------------------------- hip hop de los 90

/** Cenefa de retales geométricos: dientes, zigzag, damero, rayas y rombos. */
function patches(s, w, hh, start = 0) {
  const c = [s.c1, s.c2, s.ink, s.c3];
  const k = Math.round(w / hh);
  const u = w / k;
  const [q, v] = [u / 4, hh / 4];
  const four = [0, 1, 2, 3];
  const kinds = [
    (x, z) => four.map((m) => poly([[x, m * v], [x + u, m * v + v / 2], [x, (m + 1) * v]], z)).join(''),
    (x, z) => [0, 1, 2].map((m) => `<path d="M${[0, 1, 2, 3, 4].map((t) => `${n(x + t * q)} ${n(hh * (0.24 + m * 0.3) + (t % 2 ? -v * 0.6 : v * 0.35))}`).join('L')}" fill="none" stroke="${z}" stroke-width="${n(hh * 0.095)}"/>`).join(''),
    (x, z) => four.flatMap((i) => four.map((m) => ((i + m) % 2 ? rect(x + m * q, i * v, q, v, z) : ''))).join(''),
    (x, z) => four.map((m) => rect(x, m * v, u, v / 2, z)).join(''),
    (x, z, a) => poly([[x + u / 2, 0], [x + u, hh / 2], [x + u / 2, hh], [x, hh / 2]], z) + poly([[x + u / 2, hh / 4], [x + u * 0.75, hh / 2], [x + u / 2, hh * 0.75], [x + q, hh / 2]], a)];
  return Array.from({ length: k }, (_, i) => {
    const j = i + start;
    return rect(i * u, 0, u + 0.1, hh, c[j % 4]) + kinds[j % 5](i * u, j % 4 === 1 || j % 4 === 3 ? s.ink : s.bg, c[j % 4]);
  }).join('');
}
/** Canto macizo de las letras. */
const slab = (color, depth = 0.11) => Array.from({ length: 12 }, (_, i) => `${n(((i + 1) * depth) / 12)}em ${n(((i + 1) * depth) / 12)}em 0 ${color}`).join(', ');

const hiphop = template({
  id: 'hiphop90-2',
  name: 'Hip hop de los 90',
  category: 'Carátula + lista',
  description: 'Letra gorda con canto macizo sobre una franja torcida y cenefas de retales geométricos.',
  colors: [['bg', 'Fondo', '#FFC62B'], ['ink', 'Tinta', '#17120F'], ['c1', 'Franja', '#5B2BB5'], ['c2', 'Retal 1', '#00A08F'], ['c3', 'Retal 2', '#EF4136'], ['bandText', 'Título', '#FFFFFF'], ['edge', 'Canto de las letras', '#17120F']],
  fonts: [['Título', 'title', 'Bowlby One', 400, 24], ['Lista', 'list', 'Barlow Condensed', 700, 9.6]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoPatches', label: 'Cenefas de retales' }],
  textOn: [['ink', ['bg'], 4.5], ['bandText', ['c1'], 4.5]],
  spine: (s) => ({ bg: s.c1, ink: s.bandText }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Cancha', style: { bg: '#F6EBD6', c1: '#D8362A', c2: '#1E56A8', c3: '#F2A51E' } },
    { name: 'Parque', style: { bg: '#8FD3C1', c1: '#17120F', c2: '#F2598B', c3: '#FFC62B', bandText: '#FFC62B', edge: '#C22E62' } },
    { name: 'Asfalto', style: { bg: '#1B1B20', ink: '#F7F2E6', c1: '#B93A1C', c2: '#2E9CCA', c3: '#F5C531', edge: '#1B1B20' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tall = bySongs(tracks, 60, 36, 25, 15);
    return page(s.bg,
      box({ left: '-5mm', right: '-5mm', top: '-8mm', ...mm({ height: tall + 16 }), background: s.c1, transform: 'rotate(-1.6deg)' }),
      deco(s, 'decoPatches', () => draw(w, 8, patches(s, w, 8), 0, hh - 8)),
      column({ ...mm({ left: 8, right: 8, top: 5.5, bottom: 10.5 }) },
        h('div', { style: { flex: 'none', height: `${tall}mm`, display: 'flex', flexDirection: 'column', justifyContent: 'center', transform: 'rotate(-1.6deg)' } },
          block(ctx, up(fill(s.titleText, values)), [s.titleFont, s.titleWeight], { w: w - 18, hh: tall - 7, color: s.bandText, em: 0.8, lh: 1.02, max: headSize(s, tracks), rows: 3, dress: () => ({ textShadow: slab(s.edge) }) }),
          small(up(fill(s.artistText, values)), [s.listFont, s.listWeight, 10.5], { color: s.bandText, letterSpacing: '0.1em', marginTop: '1mm' }, 1, 6)),
        space(4.5),
        list(s, tracks, { upper: true, minFactor: 1.12, maxFactor: 1.75, numberColor: s.ink }),
        small(up(fill(s.infoText, values)), [s.listFont, s.listWeight, 7], { color: s.ink, letterSpacing: '0.12em', marginTop: '1.4mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const photo = bgPhoto(ctx);
    return page(s.bg,
      photo ? photoIn(photo, mm({ left: 0, right: 0, top: 0, height: 60 })) : deco(s, 'decoPatches', () => draw(120, 30, patches(s, 120, 30))),
      deco(s, 'decoPatches', () => draw(120, 20, patches(s, 120, 20, 2), 0, 100)),
      box({ left: '-8mm', right: '-8mm', ...mm({ top: photo ? 38 : 22, height: photo ? 58 : 74 }), background: s.c1, borderTop: `2mm solid ${s.ink}`, borderBottom: `2mm solid ${s.ink}`, boxSizing: 'border-box', transform: 'rotate(-6deg)' }),
      column({ ...mm({ left: 7, right: 7, top: photo ? 42 : 26, height: photo ? 50 : 66 }), justifyContent: 'center', transform: 'rotate(-6deg)' },
        block(ctx, up(title), [s.titleFont, s.titleWeight], { w: 101, hh: photo ? 38 : 52, color: s.bandText, em: 0.8, lh: 1, max: 110, rows: 5, dress: () => ({ textShadow: slab(s.edge) }) }),
        small(up(artist), [s.listFont, s.listWeight, 17], { color: s.bandText, letterSpacing: '0.1em', marginTop: '2.4mm' }, 1, 9)));
  },
  renderDisc: ({ style: s }) => {
    let b = circle(60, 60, 49, s.ink) + circle(60, 60, 47.4, s.c1);
    for (let i = 0; i < 24; i += 1) b += poly([at(60, 60, 37, i * 15 - 7.5), at(60, 60, 47.4, i * 15), at(60, 60, 37, i * 15 + 7.5)], s.bg);
    b += circle(60, 60, 37.4, s.ink) + circle(60, 60, 35.8, s.c2);
    b += poly(Array.from({ length: 48 }, (_, i) => at(60, 60, i % 2 ? 33.6 : 30, i * 7.5)), 'none', `stroke="${s.ink}" stroke-width="1.7"`);
    b += circle(60, 60, 28, s.ink) + circle(60, 60, 26.4, s.c3);
    for (let i = 0; i < 24; i += 2) b += poly([at(60, 60, 20, i * 15), at(60, 60, 26.4, i * 15), at(60, 60, 26.4, (i + 1) * 15), at(60, 60, 20, (i + 1) * 15)], s.ink);
    return page(s.bg, draw(120, 120, b + circle(60, 60, 20.4, s.bg)));
  },
  discText: (s) => ({ color: s.ink }),
});

// ---------------------------------------------------------------- verbena

/** Farolillo de papel: gajos de dos colores, tapas y borla. */
function lantern(s, x, y, r, color, long = 1) {
  const cap = r * 0.42;
  const top = y - r * long;
  let b = rect(x - 0.25, top - r * 0.55, 0.5, r * 0.5, s.ink);
  [[1, color], [0.7, s.ink], [0.38, color]].forEach(([k, c]) => { b += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * k)}" ry="${n(r * long)}" fill="${c}"/>`; });
  b += rect(x - cap, top - r * 0.1, cap * 2, r * 0.22, s.ink) + rect(x - cap, y + r * long - r * 0.12, cap * 2, r * 0.22, s.ink);
  for (const o of [-0.22, 0, 0.22]) b += rect(x + o * r - 0.3, y + r * long, 0.6, r * (o ? 0.42 : 0.6), color);
  return b;
}
/** Cuerda con lo que cuelga: `put(x, y, i)` dibuja cada cosa. */
function cord(s, w, y, sag, count, put, off = 0) {
  const yy = (x) => y + sag * (1 - (2 * x / w - 1) ** 2);
  const pts = Array.from({ length: 25 }, (_, i) => { const x = (w * i) / 24; return `${n(x)} ${n(yy(x))}`; });
  let b = '';
  for (let i = 0; i < count; i += 1) { const x = ((i + 0.5 + off) * w) / count; b += put(x, yy(x), i); }
  return `${b}<path d="M${pts.join('L')}" fill="none" stroke="${s.ink}" stroke-width="0.6"/>`;
}
const flags = (s, w, y, sag, count, size) => cord(s, w, y, sag, count, (x, yy, i) => poly([[x - size * 0.5, yy], [x + size * 0.5, yy], [x, yy + size * 1.25]], [s.c1, s.c2, s.c3, s.ink][i % 4]));
const bulbs = (s, w, y, sag, count, r) => cord(s, w, y, sag, count, (x, yy) => rect(x - r * 0.45, yy, r * 0.9, r * 0.9, s.ink) + circle(x, yy + r * 1.7, r, s.c2));

const verbena = template({
  id: 'verbena-2',
  name: 'Verbena',
  category: 'Carátula + lista',
  description: 'Noche de fiesta: farolillos, banderines y bombillas colgados sobre un título gordo.',
  colors: [['bg', 'Noche', '#1B2F6B'], ['ink', 'Texto y cuerdas', '#FFF3D9'], ['c1', 'Rojo', '#F04B3C'], ['c2', 'Amarillo', '#FFC43A'], ['c3', 'Verde', '#25B49A']],
  fonts: [['Título', 'title', 'Chango', 400, 23], ['Lista', 'list', 'Lilita One', 400, 9]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoLanterns', label: 'Farolillos y bombillas' }, { key: 'decoFlags', label: 'Banderines' }],
  textOn: [['ink', ['bg'], 4.5], ['c2', ['bg'], 3.5]],
  spine: (s) => ({ bg: s.bg, ink: s.c2 }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'De día', style: { bg: '#FFF0CC', ink: '#26222E', c1: '#E0412F', c2: '#C8620E', c3: '#1C8C86' } },
    { name: 'Clavel', style: { bg: '#B3202E', ink: '#FFF1DC', c1: '#2A1A2E', c2: '#FFC845', c3: '#F58A6C' } },
    { name: 'Huerta', style: { bg: '#0E4B3F', ink: '#FBF3DC', c1: '#F2673C', c2: '#FFC93F', c3: '#6CC08B' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const top = bySongs(tracks, 54, 42, 25, 13);
    const r = top * 0.2;
    const count = tracks.length <= 6 ? 5 : Math.round(w / (r * 3.4));
    return page(s.bg,
      deco(s, 'decoLanterns', () => draw(w, top + 4, cord(s, w, 0, top * 0.18, count, (x, y, i) => lantern(s, x, y + r * 1.75, r * (i % 2 ? 0.82 : 1), [s.c1, s.c2, s.c3][i % 3], i % 2 ? 1.2 : 1)))),
      deco(s, 'decoFlags', () => draw(w, 9, flags(s, w, 0.4, 2.2, Math.round(w / 7), 5.6), 0, hh - 9)),
      column({ ...mm({ left: 8, right: 8, top: top + 2.5, bottom: 11 }) },
        block(ctx, up(fill(s.titleText, values)), [s.titleFont, s.titleWeight], { w: w - 16, hh: bySongs(tracks, 24, 17, 13, 9), color: s.c2, em: 0.78, lh: 1.04, max: headSize(s, tracks), rows: 2, align: 'center' }),
        small(fill(s.artistText, values), [s.listFont, s.listWeight, 11], { color: s.ink, letterSpacing: '0.05em', textAlign: 'center', marginTop: '0.6mm' }, few(tracks), 9),
        space(1.8),
        list(s, tracks, { minFactor: 1.12, maxFactor: 1.75, numberColor: s.c2, rowStyle: { letterSpacing: '0.02em' }, durationStyle: { opacity: 1 } }),
        small(fill(s.infoText, values), [s.listFont, s.listWeight, 7], { color: s.c2, letterSpacing: '0.06em', textAlign: 'center', marginTop: '1mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const c = [s.c1, s.c2, s.c3];
    return page(s.bg,
      deco(s, 'decoFlags', () => draw(120, 120, flags(s, 120, 1, 7, 13, 8) + flags(s, 120, 104, 5, 15, 7.4))),
      deco(s, 'decoLanterns', () => draw(120, 72, bulbs(s, 120, 17, 7, 14, 1.5) + cord(s, 120, 25, 7, 5, (x, y, i) => lantern(s, x, y + [15, 13, 17, 13, 15][i], [10, 7, 11.5, 7, 10][i], c[[0, 1, 2, 1, 0][i]], i % 2 ? 1.35 : 1)))),
      column({ ...mm({ left: 6, right: 6, top: 67, height: 36 }), alignItems: 'center', justifyContent: 'center' },
        block(ctx, up(title), [s.titleFont, s.titleWeight], { w: 108, hh: 27, color: s.c2, em: 0.78, lh: 1, max: 84, rows: 4, align: 'center' }),
        small(artist, [s.listFont, s.listWeight, 16], { color: s.ink, letterSpacing: '0.06em', textAlign: 'center', marginTop: '1.4mm' }, 1, 8)));
  },
  renderDisc: ({ style: s }) => {
    const c = [s.c1, s.c2, s.c3, s.ink];
    let b = ring(47.6, 0.6, s.ink);
    for (let i = 0; i < 24; i += 1) b += poly([at(60, 60, 47.6, i * 15 - 6.6), at(60, 60, 47.6, i * 15 + 6.6), at(60, 60, 36.5, i * 15)], c[i % 4]);
    for (let i = 0; i < 24; i += 1) b += circle(...at(60, 60, 37.2, i * 15 + 7.5), 1.3, s.c2);
    b += circle(60, 60, 34, s.c1);
    for (let i = 0; i < 16; i += 1) b += poly([at(60, 60, 21, i * 22.5 - 5.6), at(60, 60, 34, i * 22.5 - 5.6), at(60, 60, 34.3, i * 22.5), at(60, 60, 34, i * 22.5 + 5.6), at(60, 60, 21, i * 22.5 + 5.6)], s.ink);
    return page(s.bg, draw(120, 120, b + circle(60, 60, 22.6, s.bg) + ring(22.6, 1, s.c2)));
  },
  discText: (s) => ({ color: s.ink }),
});

// ---------------------------------------------------------------- setlist

/** Tarima del escenario: tablas con juntas y una cruz de cinta. */
function stage(s, w, hh) {
  let b = '';
  for (let i = 0; i * 17 < hh; i += 1) b += rect(0, i * 17, w, 0.7, s.plank) + rect(((i * 53) % w), i * 17, 0.7, 17, s.plank);
  return b;
}
/** Trozo de cinta americana con los cortes en diente. */
function gaffer(x, y, w, hh, deg, color) {
  const k = 5;
  const side = (x0, dir) => Array.from({ length: k * 2 + 1 }, (_, i) => [x0 + (i % 2 ? dir * 0.8 : 0), y + (hh * i) / (k * 2)]);
  return `<g transform="rotate(${deg} ${x + w / 2} ${y + hh / 2})">${poly([...side(x, 1), ...side(x + w, 1).reverse()], color)}</g>`;
}
const SHEET_FONT = (s) => [s.titleFont, s.titleWeight];

const setlist = template({
  id: 'setlist-2',
  name: 'Setlist',
  description: 'La hoja del repertorio, escrita a rotulador y pegada a la tarima con cinta americana.',
  colors: [['bg', 'Tarima', '#2B2623'], ['plank', 'Juntas de la tarima', '#171412'], ['paper', 'Papel', '#F8F5EC'], ['ink', 'Rotulador', '#18181B'], ['accent', 'Segundo rotulador', '#CF2B26'], ['rule', 'Renglones', '#A3BCDB'], ['tape', 'Cinta', '#B4B7BA'], ['core', 'Cartón del rollo', '#BE935C']],
  fonts: [['Rotulador', 'title', 'Permanent Marker', 400, 22], ['Lista', 'list', 'Permanent Marker', 400, 8.6]],
  texts: TEXTS,
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoRules', label: 'Renglones y margen' }, { key: 'decoTape', label: 'Cinta americana' }, { key: 'decoStage', label: 'Tarima' }],
  textOn: [['ink', ['paper'], 4.5], ['accent', ['paper'], 4]],
  spine: (s) => ({ bg: s.bg, ink: s.paper }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Rotulador azul', style: { ink: '#1C3C94', accent: '#17171A', rule: '#C9C6BC', tape: '#1D1D1F', bg: '#6B4A33', plank: '#4A3222' } },
    { name: 'Hoja amarilla', style: { paper: '#FBE58A', rule: '#9DB1A6', accent: '#B0241F', tape: '#E9E9E6', bg: '#232C38', plank: '#141A22' } },
    { name: 'Cartón', style: { paper: '#D8B98C', rule: '#A98558', accent: '#8E1F1A', tape: '#1F1D1C', bg: '#3D3B38', plank: '#262422', core: '#8A6238' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tall = bySongs(tracks, 58, 26, 13, 9);
    const line = s.decoRules === false ? {} : { background: `linear-gradient(${s.rule}, ${s.rule}) 0 calc(100% - 0.22em) / 100% 0.3mm no-repeat` };
    return page(s.bg,
      deco(s, 'decoStage', () => draw(w, hh, stage(s, w, hh))),
      box({ ...mm({ left: 6, right: 6, top: 5.5, bottom: 5 }), background: s.paper, transform: 'rotate(-0.9deg)' },
        deco(s, 'decoRules', () => box({ ...mm({ left: 12, top: 0, bottom: 0, width: 0.35 }), background: s.accent })),
        column({ ...mm({ left: 3.5, right: 6, top: 5, bottom: 3.5 }) },
          h('div', { style: { flex: 'none', paddingLeft: '11mm' } },
            block(ctx, fill(s.titleText, values), SHEET_FONT(s), { w: w - 33, hh: tall, color: s.ink, em: 0.62, lh: 1.05, max: headSize(s, tracks), rows: 2 }),
            small(fill(s.artistText, values), [...SHEET_FONT(s), 11], { color: s.accent }, few(tracks), 9)),
          space(1.4),
          list(s, tracks, { align: 'flex-end', minFactor: 1.24, maxFactor: 1.85, numberKind: 'plain', gap: '6mm', rowStyle: { gap: '3mm', ...line }, numberStyle: { width: '6.4mm', textAlign: 'right', lineHeight: 1.3 }, durationStyle: { opacity: 1, lineHeight: 1.3 } }),
          small(fill(s.infoText, values), [...SHEET_FONT(s), 7.4], { color: s.accent, textAlign: 'right', marginTop: '1.4mm' }))),
      deco(s, 'decoTape', () => draw(w, hh, gaffer(-3, 3.5, 21, 7.5, -36, s.tape) + gaffer(w - 18, 3, 21, 7.5, 36, s.tape))));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const lines = block(ctx, title, SHEET_FONT(s), { w: 76, hh: 74, color: s.ink, em: 0.62, lh: 1.22, max: 74 });
    // Las rayas van con la letra del título: dos por renglón, y la de abajo siempre a su pie.
    if (lines && s.decoRules !== false) {
      Object.assign(lines.firstChild.style, { position: 'relative' });
      lines.firstChild.append(box({ left: '-60mm', width: '240mm', top: `${n(0.97 - 0.61 * 12)}em`, height: `${n(0.61 * 36)}em`, background: `repeating-linear-gradient(${s.rule} 0 0.35mm, transparent 0.35mm 0.61em)`, zIndex: -1 }));
    }
    return page(s.bg,
      deco(s, 'decoStage', () => draw(120, 120, stage(s, 120, 120))),
      box({ ...mm({ left: 10, top: 9, width: 100, height: 103 }), background: s.paper, transform: 'rotate(-3deg)', overflow: 'hidden', zIndex: 0 },
        deco(s, 'decoRules', () => box({ ...mm({ left: 14, top: 0, bottom: 0, width: 0.45 }), background: s.accent })),
        column({ ...mm({ left: 18, right: 5, top: 9, bottom: 6 }), justifyContent: 'space-between' },
          small(artist, [...SHEET_FONT(s), 21], { color: s.accent }, 1, 10),
          lines,
          small(fill(s.infoText, values), [...SHEET_FONT(s), 9.5], { color: s.accent, background: s.paper, alignSelf: 'flex-end', padding: '0 1mm' }))),
      deco(s, 'decoTape', () => draw(120, 120, gaffer(-2, 8, 30, 11, -40, s.tape) + gaffer(91, 3, 30, 11, 37, s.tape) + gaffer(0, 106, 30, 11, 34, s.tape))));
  },
  renderDisc: ({ style: s }) => {
    let b = stage(s, 120, 120) + circle(60, 60, 59, s.bg) + circle(60, 60, 48.5, s.tape);
    for (let r = 47; r > 31; r -= 1.35) b += ring(n(r), n(0.25 + ((r * 7) % 3) * 0.09), s.plank);
    b += circle(60, 60, 30.4, s.core) + ring(30.4, 0.9, s.plank) + ring(27, 0.35, s.plank) + ring(24.4, 0.35, s.plank) + circle(60, 60, 21.6, s.bg);
    // El cabo de la cinta, despegado.
    const end = [at(60, 60, 48.5, 52), at(60, 60, 51.5, 60), at(60, 60, 52.4, 68), at(60, 60, 49.6, 69), at(60, 60, 47.2, 70), at(60, 60, 47, 60)];
    return page(s.bg, draw(120, 120, b + poly(end, s.tape)));
  },
  discText: (s) => ({ color: s.paper }),
});

// ---------------------------------------------------------------- bauhaus

/** Círculo, cuadrado y triángulo en una retícula de 20 (120 × 84); donde se pisan, la tinta. */
function shapes(s, photo = false) {
  const [cx, cy, r] = [76, 42, 38];
  return `<defs><clipPath id="o"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
    ${rect(0, 42, 57, 42, s.blue)}${circle(cx, cy, r, s.red)}
    <g clip-path="url(#o)">${rect(0, 42, 57, 42, s.ink)}</g>
    ${poly([[57, 84], [120, 84], [120, 21]], s.yellow)}<g clip-path="url(#o)">${photo ? '' : poly([[57, 84], [120, 84], [120, 21]], s.bg)}</g>
    ${photo ? '' : circle(cx, cy, 15, s.bg) + circle(cx, cy, 7.5, s.ink)}
    ${rect(0, 0, 5, 42, s.ink)}${rect(12, 0, 5, 42, s.ink)}${rect(24, 0, 5, 42, s.ink)}`;
}

const bauhaus = template({
  id: 'bauhaus-2',
  name: 'Bauhaus',
  category: 'Estéticas',
  description: 'Círculo, cuadrado y triángulo en colores primarios sobre una misma retícula en todas las piezas.',
  colors: [['bg', 'Papel', '#F2EBDC'], ['ink', 'Tinta', '#151515'], ['red', 'Círculo', '#D5281F'], ['blue', 'Cuadrado', '#1D4C9E'], ['yellow', 'Triángulo', '#F2B50C']],
  fonts: [['Título', 'title', 'Poppins', 800, 25], ['Lista', 'list', 'Poppins', 600, 8.7]],
  texts: TEXTS,
  options: [{ key: 'lower', label: 'Todo en minúsculas', type: 'toggle' }],
  defaults: { infoText: INFO, lower: false },
  decorations: [{ key: 'decoShapes', label: 'Formas' }],
  textOn: [['ink', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.ink, ink: s.bg }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Dos tintas', style: { red: '#E2401F', blue: '#8E8A80', yellow: '#CFC7B4' } },
    { name: 'Taller', style: { bg: '#E9E4D6', red: '#E3742A', blue: '#1F6F6B', yellow: '#E9C46A', ink: '#1B2430' } },
    { name: 'Negativo', style: { bg: '#161616', ink: '#F3ECDD', red: '#E0362B', blue: '#3A74D0', yellow: '#F2B50C' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    const tall = bySongs(tracks, 52, 52, 36, 22);
    const wide = (tall * 120) / 84;
    const free = w - wide - 13;
    const body = tracks.map((t) => (s.lower ? { ...t, title: tx(t.title) } : t));
    return page(s.bg,
      deco(s, 'decoShapes', () => { const el = draw(120, 84, shapes(s)); Object.assign(el.style, mm({ left: w - wide, top: 0, width: wide, height: tall })); return el; }),
      column({ ...mm({ left: 8, width: free, top: 6, height: tall - 7 }), justifyContent: 'space-between' },
        block(ctx, tx(fill(s.titleText, values)), [s.titleFont, s.titleWeight], { w: free, hh: (tall - 7) * (tracks.length > 18 ? 0.6 : 0.74), color: s.ink, em: 0.58, lh: 1.04, max: headSize(s, tracks), rows: 5 }),
        small(tx(fill(s.artistText, values)), [s.listFont, s.listWeight, 9], { color: s.ink, lineHeight: 1.1 }, 2, tracks.length > 18 ? 5.4 : 8)),
      box({ ...mm({ left: 0, right: 0, top: tall, height: 2.4 }), background: s.ink }),
      column({ ...mm({ left: 8, right: 8, top: tall + 5, bottom: 6 }) },
        list(s, body, { minFactor: 1.12, maxFactor: 1.75, numberColor: s.ink, numberKind: 'plain', numberStyle: { width: '1.9em', fontWeight: 800 }, durationStyle: { opacity: 1 } }),
        small(tx(fill(s.infoText, values)), [s.listFont, s.listWeight, 6.6], { color: s.ink, marginTop: '1.2mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const { title, artist } = heads(s, values);
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    const photo = bgPhoto(ctx);
    return page(s.bg,
      deco(s, 'decoShapes', () => layer({}, draw(120, 84, shapes(s, !!photo)), photo ? photoIn(photo, { ...mm({ left: 43, top: 9, width: 66, height: 66 }), borderRadius: '50%' }) : null)),
      box({ ...mm({ left: 0, right: 0, top: 84, height: 4 }), background: s.ink }),
      column({ ...mm({ left: 8, right: 8, top: 91, bottom: 6 }), justifyContent: 'space-between' },
        block(ctx, tx(title), [s.titleFont, s.titleWeight], { w: 104, hh: 16, color: s.ink, em: 0.58, lh: 1.04, max: 50, rows: 2 }),
        small(tx(artist), [s.listFont, s.listWeight, 11], { color: s.ink })));
  },
  renderDisc: ({ style: s }) => page(s.bg, draw(120, 120, `<defs><clipPath id="o"><circle cx="60" cy="60" r="49"/></clipPath></defs><g clip-path="url(#o)">${rect(0, 0, 120, 120, s.red)}${rect(0, 60, 60, 60, s.blue)}${poly([[60, 109], [109, 109], [109, 60], [60, 60]], s.yellow)}${poly([[60, 60], [109, 60], [60, 109]], s.bg)}${rect(60, 60, 60, 4, s.ink)}${rect(16, 0, 5, 60, s.ink)}${rect(28, 0, 5, 60, s.ink)}</g>${circle(60, 60, 29, s.bg)}${ring(25.5, 4, s.ink)}`)),
  discText: (s) => ({ color: s.ink }),
});

export default [jazz, bolero, clasica, artdeco, western, trap, flyer, hiphop, verbena, setlist, bauhaus];
