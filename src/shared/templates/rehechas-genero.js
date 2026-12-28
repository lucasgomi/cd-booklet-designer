// Plantillas rehechas (géneros): sustituyen a la del mismo id sin «-2», que queda retirada.
// Cada una trae las cuatro piezas (lista, portada y disco; el lomo sale de sus colores).
import { template, h, fontStack, list, column, bgPhoto, fill, layer, svgUrl, grain, deco, panelOf } from './factory.js';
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

// --------------------------------------------------------------- art déco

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

// -------------------------------------------------------- flyer de barrio

// -------------------------------------------------------- hip hop de los 90

// ---------------------------------------------------------------- verbena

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

export default [jazz, bolero, western, setlist, bauhaus];
