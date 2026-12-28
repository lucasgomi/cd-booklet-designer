// Revisión de las plantillas de foto y de género. El encargo, en TEMPLATE-ART-AUDIT.md.
// En cada una, las cuatro piezas son del mismo disco pero no la misma composición a otro tamaño.
import { template, h, fontStack, fill, layer, column, list, deco, bgPhoto, photoBox, panelOf, svgUrl } from './factory.js';
import { coverTitle } from './kit.js';
import { listColumns } from './common.js';
import { abs, page, mix } from './covers.js';
import { drawSlot } from './gen.js';
import { generatorEl } from '../generators/index.js';
import { contrastRatio, ensureContrast, luminance } from '../palette.js';
import { normalizeView, placePhoto } from '../photo-view.js';
import { fitBoxes } from '../fit-headings.js';
import transgresivo from './transgresivo.js';
import rehechas from './rehechas-foto.js';

// ------------------------------------------------------------ herramientas

const n = (v) => Number(v.toFixed(2));
const up = (x) => String(x || '').toUpperCase();
const mm = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? `${n(v)}mm` : v]));
/** Caja absoluta con las medidas en mm. */
const box = (at, ...kids) => abs(mm(at), ...kids);
const space = (hh) => h('div', { style: { flex: 'none', height: `${hh}mm` } });

/** Dibujo SVG de w × hh mm, colocado en x, y. */
const draw = (w, hh, body, x = 0, y = 0) => box({ left: x, top: y, width: w, height: hh, background: `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(hh)}" width="${n(w)}" height="${n(hh)}">${body}</svg>`)} 0 0 / 100% 100% no-repeat` });
const rect = (x, y, w, hh, color) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(hh)}" fill="${color}"/>`;
const poly = (pts, color) => `<path d="M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z" fill="${color}"/>`;
const clip = (pts) => `polygon(${pts.map(([x, y]) => `${n(x)}mm ${n(y)}mm`).join(',')})`;

/** El primer color que se lee sobre `on`; si no hay ninguno, el primero corregido. */
const lee = (on, ...colors) => colors.find((c) => contrastRatio(c, on) >= 4.5) || ensureContrast(colors[0], on, 4.5);
/** [oscuro, claro]. */
const orden = (a, b) => (luminance(a) <= luminance(b) ? [a, b] : [b, a]);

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
 * Título que llena su hueco de w × hh mm: se queda con el reparto en renglones que lo hace más
 * grande. Con `justify`, cada renglón ocupa todo el ancho; con `stretch`, además, los tipos se
 * alargan (como los de madera) hasta llenar el alto. `em`: ancho medio de una letra; `max`, en
 * pt; `dress(i, renglón, cuántos)`: estilo de cada renglón.
 */
function block(ctx, value, [family, weight], { w, hh, color, lh = 0.92, em = 0.45, max = 150, justify = false, stretch = 0, align = 'left', dress = null, gap = 0, rows = 6, style = {} }) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const PT = 25.4 / 72;
  let pick = null;
  for (let k = 1; k <= Math.min(rows, words.length); k += 1) {
    const lines = split(words, k);
    const sizes = lines.map((l) => Math.min(max * PT, w / (Math.max(1.5, l.length) * em)));
    const eq = Math.min(...sizes);
    const tall = (justify ? sizes.reduce((a, b) => a + b, 0) : eq * k) * lh + gap * (k - 1);
    const fit = Math.min(1, hh / tall);
    const score = justify ? Math.min(tall / hh, fit) : eq * fit;
    if (!pick || score > pick.score + 0.001) pick = { score, lines };
  }
  const els = pick.lines.map((l, i, all) => h('div', { text: l, style: { width: 'max-content', whiteSpace: 'pre', fontFamily: fontStack(family), fontWeight: weight, fontSize: '40pt', lineHeight: lh, color, ...(dress ? dress(i, l, all.length) : {}) } }));
  const el = h('div', { 'data-bleed': '', style: { flex: 'none', ...mm({ width: w, gap }), display: 'flex', flexDirection: 'column', alignItems: { left: 'flex-start', center: 'center', right: 'flex-end' }[align], ...style } }, ...els);
  sizeLines(ctx, els, { w, room: hh - gap * (els.length - 1), tall: lh, max, justify, stretch });
  return el;
}
/** Cuerpo de cada renglón, medido ya montado: el ancho manda y, si no caben de alto, bajan todos. */
function sizeLines(ctx, els, { w, room, tall, max, justify, stretch = 0 }) {
  ctx.afterMount?.push(() => {
    const [px, PT] = [96 / 25.4, 25.4 / 72];
    let sizes = els.map((e) => { e.style.fontSize = '100pt'; return Math.min(max, (99.5 * w * px) / Math.max(1, e.offsetWidth)); });
    if (!justify) sizes = sizes.map(() => Math.min(...sizes));
    // El alto se calcula: Chromium no da el nuevo hasta el fotograma siguiente.
    const free = room / (sizes.reduce((a, b) => a + b, 0) * PT * tall);
    const k = Math.min(1, free);
    els.forEach((e, i) => { e.style.fontSize = `${(sizes[i] * k).toFixed(2)}pt`; });
    if (!stretch) return;
    const [sx, sy] = [Math.min(1.45, 1 / k), Math.min(stretch, Math.max(1, free))];
    els.forEach((e, i) => Object.assign(e.style, { height: `${n(sizes[i] * k * PT * tall * sy)}mm`, transform: `scale(${n(sx)}, ${n(sy)})`, transformOrigin: `${{ 'flex-start': '0', 'flex-end': '100%' }[e.parentElement.style.alignItems] || '50%'} 0` }));
  });
}
/** Un texto corto que baja de cuerpo hasta caber en sus líneas; vacío, no ocupa. */
const small = (value, font, style = {}, lines = 1, hh = 7) => (value ? coverTitle(value, font, { flex: 'none', lineHeight: 1.15, ...style }, lines, hh) : null);

/** Una medida según las canciones que haya: 1 o 2, hasta 6, un disco normal o más de 18. */
const bySongs = (tracks, ...sizes) => sizes[[2, 6, 18, Infinity].findIndex((k) => tracks.length <= k)];
/** Cuerpo máximo del título en la lista: con pocas canciones hay sitio para uno mayor. */
const headSize = (s, tracks) => s.titleSize * bySongs(tracks, 3, 1.7, 1, 1);
/** Título, artista y datos; sin título, el artista ocupa su sitio. */
const heads = ({ style: s, values }) => {
  const [title, artist, info] = [s.titleText, s.artistText, s.infoText].map((x) => fill(x, values));
  return title ? { title, artist, info } : { title: artist, artist: '', info };
};
const INFO = '{pistas} canciones[ · {total}][ · {fecha}]';

// ------------------------------------------------------------------ fotos

const lona = (a, b) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(a)), height: Math.max(1, Math.round(b)) });
/** La foto ya cargada en un lienzo de k puntos por mm, con el encuadre del usuario. */
function encuadrada(ctx, img, w, hh, k) {
  const p = placePhoto({ x: 50, y: 50, z: 1, ...normalizeView(ctx.state.images.views?.[ctx.state.images.background]), r: img.naturalWidth / img.naturalHeight || 1 }, w, hh);
  let src = img;
  let [sw, sh] = [img.naturalWidth, img.naturalHeight];
  while (sw > p.w * k * 2 && sw > 16 && sh > 16) { // por mitades: de golpe se salta píxeles
    const half = lona(sw / 2, sh / 2);
    half.getContext('2d').drawImage(src, 0, 0, half.width, half.height);
    src = half;
    [sw, sh] = [half.width, half.height];
  }
  const c = lona(w * k, hh * k);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, p.left * k, p.top * k, p.w * k, p.h * k);
  return { c, g };
}
/** Avisa cuando la imagen se puede leer: ya, si está cargada. */
const cargada = (img, fn) => { if (img.complete && img.naturalWidth) fn(); else img.addEventListener('load', fn, { once: true }); };

/** La foto impresa con las tintas de la plantilla, siempre en positivo aunque el papel sea oscuro. */
const impresa = (ctx, slot, size, style) => drawSlot(ctx, slot, size, (p, gen) => {
  const [a, b] = { duotono: ['dark', 'light'], semitonos: ['c1', 'bg'] }[gen] || ['ink', 'bg'];
  if (luminance(p[a]) <= luminance(p[b])) return {};
  return gen === 'duotono' || gen === 'semitonos' ? { [a]: p[b], [b]: p[a] } : { invert: !p.invert };
}, style);

const PHOTO_FILTER = { key: 'photoFilter', label: 'Filtro de la foto', type: 'select', options: [
  { value: '', label: 'Ninguno' }, { value: 'grayscale(1)', label: 'Blanco y negro' }, { value: 'grayscale(1) contrast(1.35)', label: 'B/N con contraste' },
  { value: 'sepia(.6) saturate(1.2)', label: 'Sepia' }, { value: 'saturate(1.6) contrast(1.1)', label: 'Saturado' }, { value: 'contrast(.9) brightness(1.08) saturate(.75)', label: 'Lavado' }, { value: 'contrast(.55) brightness(1.4)', label: 'Muy clara' },
] };
/** Los filtros de CSS que usa esa lista, calculados aquí: así salen igual en el PDF y en Safari. */
function filtrar(px, filter) {
  const steps = [...filter.matchAll(/(\w+)\(([\d.]+)\)/g)].map(([, name, v]) => [name, Number(v)]);
  for (let i = 0; i < px.length; i += 4) {
    let [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    for (const [name, v] of steps) {
      if (name === 'contrast') [r, g, b] = [r, g, b].map((x) => (x - 127.5) * v + 127.5);
      else if (name === 'brightness') [r, g, b] = [r * v, g * v, b * v];
      else if (name === 'sepia') { const t = [0.393 * r + 0.769 * g + 0.189 * b, 0.349 * r + 0.686 * g + 0.168 * b, 0.272 * r + 0.534 * g + 0.131 * b]; [r, g, b] = [r + (t[0] - r) * v, g + (t[1] - g) * v, b + (t[2] - b) * v]; } else { const y = 0.2126 * r + 0.7152 * g + 0.0722 * b; const q = name === 'grayscale' ? 1 - v : v; [r, g, b] = [y + (r - y) * q, y + (g - y) * q, y + (b - y) * q]; }
      [r, g, b] = [r, g, b].map((x) => Math.min(255, Math.max(0, x)));
    }
    [px[i], px[i + 1], px[i + 2]] = [r, g, b];
  }
}
const FILTRADAS = new Map();
/** La foto de fondo en su caja, con el filtro elegido ya aplicado a los píxeles. */
function filtrada(ctx, { width: w, height: hh, ...at }, filter) {
  const url = bgPhoto(ctx);
  if (!url) return box({ width: w, height: hh, ...at, background: ctx.style.accent });
  const el = photoBox(url, { style: { position: 'absolute', overflow: 'hidden', ...mm({ width: w, height: hh, ...at }) } });
  if (!filter) return el;
  const img = el.querySelector('img');
  cargada(img, () => {
    const k = Math.min(12, Math.max(4, img.naturalWidth / w));
    const key = [filter, w, hh, url.length, url.slice(-40), JSON.stringify(ctx.state.images.views?.[ctx.state.images.background] || 0)].join('|');
    if (!FILTRADAS.has(key)) {
      if (FILTRADAS.size > 20) FILTRADAS.delete(FILTRADAS.keys().next().value);
      const { c, g } = encuadrada(ctx, img, w, hh, k);
      const data = g.getImageData(0, 0, c.width, c.height);
      filtrar(data.data, filter);
      g.putImageData(data, 0, 0);
      FILTRADAS.set(key, c);
    }
    const hecha = FILTRADAS.get(key);
    const c = lona(hecha.width, hecha.height);
    c.getContext('2d').drawImage(hecha, 0, 0);
    Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' });
    el.append(c);
  });
  return el;
}

// ------------------------------------------------------------ Foto a sangre

const lineal = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Luminancia de la foto, un punto por mm. */
function luces(ctx, img, w, hh) {
  const { g } = encuadrada(ctx, img, w, hh, 1);
  const px = g.getImageData(0, 0, w, hh).data;
  return Float32Array.from({ length: w * hh }, (_, i) => 0.2126 * lineal(px[i * 4] / 255) + 0.7152 * lineal(px[i * 4 + 1] / 255) + 0.0722 * lineal(px[i * 4 + 2] / 255));
}
/**
 * Lo que se lee un color sobre los renglones `rects` (en mm): el contraste del peor, sin contar
 * motas sueltas y rebajado si la foto tiene ahí mucho detalle, que confunde aunque contraste.
 */
const contraste = (lum, w, hh, rects, color) => Math.min(21, ...rects.map((r) => {
  const c = luminance(color);
  const all = [];
  let [sum, sq] = [0, 0];
  for (let y = Math.max(0, Math.floor(r.y)); y < Math.min(hh, r.y + r.h); y += 1) {
    for (let x = Math.max(0, Math.floor(r.x)); x < Math.min(w, r.x + r.w); x += 1) { const b = lum[y * w + x]; sum += Math.sqrt(b); sq += b; all.push((Math.max(b, c) + 0.05) / (Math.min(b, c) + 0.05)); }
  }
  if (!all.length) return 21;
  const detalle = Math.sqrt(Math.max(0, sq / all.length - (sum / all.length) ** 2));
  return all.sort((x, y) => x - y)[Math.floor(all.length * 0.1)] * (1 - Math.min(0.6, detalle * 1.8));
}));
/**
 * Coloca el texto sobre la foto: prueba los sitios de `modos` ya montados, mide la foto que
 * queda debajo de cada renglón y se queda con el primero que se lee, en claro o en oscuro. Si
 * ninguno se lee, `ultimo` (la franja). `compone(modo, color, ctx)` → capa con los textos.
 */
function sobreFoto(ctx, hoja, img, { w, h: hh, modos, ultimo, colores, compone }) {
  let capa = compone(modos[0], colores[0], ctx);
  hoja.append(capa);
  const decide = () => {
    if (!img.naturalWidth || !hoja.isConnected) return;
    const lum = luces(ctx, img, w, hh);
    const at = hoja.getBoundingClientRect();
    const k = w / (at.width || 1);
    const prueba = (modo, color) => {
      const cola = [];
      const nueva = compone(modo, color, { ...ctx, afterMount: cola });
      capa.replaceWith(nueva);
      capa = nueva;
      cola.forEach((fn) => fn());
      fitBoxes(nueva);
      return [...nueva.querySelectorAll('div')].filter((e) => !e.childElementCount && e.textContent.trim()).map((e) => { const r = e.getBoundingClientRect(); return { x: (r.left - at.left) * k, y: (r.top - at.top) * k, w: r.width * k, h: r.height * k }; });
    };
    let top = null;
    for (const modo of modos) {
      const rects = prueba(modo, colores[0]);
      const [v, color] = colores.map((c) => [contraste(lum, w, hh, rects, c), c]).sort((a, b) => b[0] - a[0])[0];
      if (!top || v > top.v) top = { v, modo, color };
      if (v >= 3) break;
    }
    prueba(ultimo && top.v < 2.8 ? ultimo : top.modo, top.color);
  };
  ctx.afterMount?.push(decide);
  if (!(img.complete && img.naturalWidth)) img.addEventListener('load', decide, { once: true });
  return hoja;
}

const TITLE_AT = { key: 'titleAt', label: 'Posición del título', type: 'select', options: [
  { value: 'auto', label: 'Automática, donde mejor se lea' }, { value: 'bottom', label: 'Abajo' }, { value: 'top', label: 'Arriba' }, { value: 'split', label: 'Título arriba y artista abajo' },
  { value: 'left', label: 'En vertical, a la izquierda' }, { value: 'right', label: 'En vertical, hacia la derecha' }, { value: 'band', label: 'En una franja de color' }], help: 'Si en un sitio fijo la foto no deja leer el título, usa la franja.' };
const TITLE_TONE = { key: 'titleTone', label: 'Color del título sobre la foto', type: 'select', options: [
  { value: 'auto', label: 'Automático, según la foto' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }, { value: 'accent', label: 'El de la plantilla' }] };
const tonos = (s) => { const [dark, light] = orden(s.bg, s.ink); return { light: [light], dark: [dark], accent: [s.accent] }[s.titleTone] || [light, dark]; };
const modos = (s, auto) => (s.titleAt === 'auto' ? auto : [s.titleAt]);

const sangre = template({
  id: 'f-sangre-2', category: 'Con foto', name: 'Foto a sangre',
  description: 'La foto llena la portada y el disco. El título busca la zona donde mejor se lee.',
  colors: [['bg', 'Fondo', '#15120F'], ['ink', 'Texto', '#F7F2E8'], ['accent', 'Color', '#F2B632']],
  fonts: [['Título', 'title', 'League Gothic', 400, 40], ['Lista', 'list', 'DM Sans', 700, 8]],
  options: [TITLE_AT, TITLE_TONE, { key: 'photoShare', label: 'Alto de la foto en la lista', type: 'number', min: 20, max: 65, step: 1, unit: '%' }],
  defaults: { titleAt: 'auto', titleTone: 'auto', photoShare: 42 },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Hueso y rojo', style: { bg: '#F4EFE6', ink: '#1A1613', accent: '#D8412B' } },
    { name: 'Pino', style: { bg: '#12302B', ink: '#F3EBD9', accent: '#EE8A5B' } },
    { name: 'Tinta y cielo', style: { bg: '#10203A', ink: '#F5F3EC', accent: '#8EC6E6' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const { title, artist, info } = heads(ctx);
    const url = bgPhoto(ctx);
    const wide = w > 130;
    const num = lee(s.bg, s.accent, s.ink);
    const font = [s.titleFont, s.titleWeight];
    const pie = (v, size, color, style, lines = 2) => small(v, [s.listFont, 700, size], { color, ...style }, lines, 8);
    // La contraportada: la foto manda y la lista va debajo, en dos columnas anchas.
    const tall = hh * Math.min(bySongs(tracks, 0.68, 0.62, 0.7, 0.18), (s.photoShare / 100) * (wide ? 1.36 : 1) * bySongs(tracks, 1.55, 1.3, 1, 1));
    const cols = wide && s.columns === 'auto' && tracks.length > 6 && tracks.length <= 18 ? 2 : listColumns(s);
    const largo = tracks.length > 18;
    const photo = url ? photoBox(url, { style: { position: 'absolute', left: 0, right: 0, top: 0, height: `${n(tall)}mm` } }) : box({ left: 0, right: 0, top: 0, height: tall, background: s.accent },
      // Sin foto, su sitio lo llena el título.
      box({ left: 7, top: 5 }, block(ctx, up(title), font, { w: w - 14, hh: tall - 9, color: lee(s.accent, s.bg, s.ink), em: 0.37, lh: 0.92, max: 260, justify: true, stretch: 1.4, rows: 3 })));
    const debajo = url ? up(title) : '';
    if (wide || largo) {
      return page(s.bg, photo, column(mm({ left: 8, right: 8, top: tall + 4, bottom: 6 }),
        h('div', { style: { flex: 'none', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '6mm', marginBottom: '2.5mm' } },
          block(ctx, debajo, font, { w: w * 0.6, hh: largo ? 9 : 10 * bySongs(tracks, 1.6, 1.3, 1, 1), color: s.ink, em: 0.37, lh: 0.95, max: s.titleSize, rows: 2 }) || h('div'),
          h('div', { style: { flex: '1 1 0', minWidth: 0, textAlign: 'right' } }, pie(artist, 8, num, {}, 2), pie(info, 6, s.ink, { fontWeight: 400 }, 1))),
        list(s, tracks, { numberColor: num, cols, gap: '5mm' })));
    }
    // El interior: título en una columna estrecha y la lista en la ancha.
    return page(s.bg, photo, column(mm({ left: 7, width: 36, top: tall + 6, bottom: 7 }),
      block(ctx, debajo, font, { w: 36, hh: hh - tall - 34, color: s.ink, em: 0.37, lh: 0.92, max: s.titleSize, rows: 5 }),
      pie(artist, 8, num, { marginTop: '1.5mm' }, 3), h('div', { style: { flex: '1 1 0' } }), pie(info, 6, s.ink, { fontWeight: 400 })),
    column(mm({ left: 50, right: 7, top: tall + 5, bottom: 6 }), list(s, tracks, { numberColor: num })));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const url = bgPhoto(ctx);
    const font = [s.titleFont, s.titleWeight];
    const pie = (v, color, style = {}) => small(v, [s.listFont, 700, 11], { color, ...style }, 2, 11);
    if (!url) {
      const on = lee(s.accent, s.bg, s.ink);
      return page(s.accent, column({ inset: '7mm 7mm 6mm', justifyContent: 'space-between' }, pie(artist, on) || h('div'),
        block(ctx, up(title), font, { w: 106, hh: 94, color: on, em: 0.37, lh: 0.86, max: 260, justify: true, stretch: 1.3 })));
    }
    const compone = (modo, color, c) => {
      const t = (w, hh, rows, col = color) => block(c, up(title), font, { w, hh, color: col, em: 0.37, lh: 0.88, max: 170, rows });
      if (modo === 'left' || modo === 'right') return layer({}, box({ left: modo === 'left' ? 6 : 114, top: modo === 'left' ? 113.5 : 6.5, width: 107, transformOrigin: '0 0', transform: `rotate(${modo === 'left' ? -90 : 90}deg)` }, t(107, 19, 2)), box({ [modo === 'left' ? 'right' : 'left']: 7, top: 6.5, width: 66, textAlign: modo === 'left' ? 'right' : 'left' }, pie(artist, color)));
      if (modo === 'band') { const on = lee(s.accent, s.bg, s.ink); return layer({}, box({ left: 0, right: 0, bottom: 0, background: s.accent, padding: '5mm 7mm' }, t(106, 24, 2, on), pie(artist, on, { marginTop: '0.8mm' }))); }
      return layer({}, column({ inset: '7mm 7mm 6mm', justifyContent: { top: 'flex-start', split: 'space-between' }[modo] || 'flex-end' }, t(106, 44, 3) || h('div'), pie(artist, color, { marginTop: '1.5mm' })));
    };
    const hoja = page(s.bg, photoBox(url, { style: { position: 'absolute', inset: 0 } }));
    return sobreFoto(ctx, hoja, hoja.querySelector('img'), { w: 120, h: 120, modos: modos(s, ['bottom', 'top', 'left', 'right']), ultimo: s.titleAt === 'auto' && 'band', colores: tonos(s), compone });
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const url = bgPhoto(ctx);
    const compone = (modo, color, c) => {
      const plano = modo === 'band' || !url;
      const col = plano ? lee(s.accent, s.bg, s.ink) : color;
      const nombre = small(artist, [s.listFont, 700, 8.5], { color: col, textAlign: 'center', width: '54mm' }, 2, 6);
      const t = block(c, up(title), [s.titleFont, s.titleWeight], { w: 72, hh: 15, color: col, em: 0.37, lh: 0.92, max: 60, rows: 2, align: 'center' });
      if (modo === 'split') return layer({}, column({ ...mm({ left: 24, width: 72, top: 19, height: 17 }), alignItems: 'center', justifyContent: 'flex-end' }, t), column({ ...mm({ left: 24, width: 72, top: 91 }), alignItems: 'center' }, nombre));
      const giro = { left: 90, right: -90 }[modo] || 0; // el mismo segmento, girado alrededor del agujero
      if (modo === 'top') return layer({}, column({ ...mm({ left: 24, width: 72, top: 14, height: 23 }), alignItems: 'center', justifyContent: 'flex-end' }, nombre, space(0.8), t));
      return layer({ transform: `rotate(${giro}deg)` }, plano ? box({ left: 0, right: 0, top: 82, bottom: 0, background: s.accent }) : null, column({ ...mm({ left: 24, width: 72, top: 85 }), alignItems: 'center' }, t, space(0.8), nombre));
    };
    if (!url) return page(s.bg, compone('band', s.ink, ctx));
    const hoja = page(s.bg, photoBox(url, { style: { position: 'absolute', inset: 0 } }));
    return sobreFoto(ctx, hoja, hoja.querySelector('img'), { w: 120, h: 120, modos: modos(s, ['bottom', 'top', 'left', 'right']), ultimo: s.titleAt === 'auto' && 'band', colores: tonos(s), compone });
  },
  discText: (s) => ({ color: lee(s.bg, s.ink) }),
});

// ------------------------------------------------------------ Media foto

const media = template({
  id: 'f-mitad-2', category: 'Con foto', name: 'Media foto',
  description: 'Foto en un lado y texto en el otro, con posición y ancho ajustables.',
  colors: [['bg', 'Fondo', '#F5F1EA'], ['ink', 'Texto', '#1A1A1A'], ['accent', 'Números', '#B83A0E']],
  fonts: [['Título', 'title', 'Young Serif', 400, 19], ['Lista', 'list', 'DM Sans', 500, 7.2]],
  options: [
    { key: 'side', label: 'Foto', type: 'select', options: [{ value: 'left', label: 'A la izquierda' }, { value: 'right', label: 'Hacia la derecha' }, { value: 'top', label: 'Arriba' }] },
    { key: 'photoShare', label: 'Tamaño de la foto', type: 'number', min: 25, max: 65, step: 1, unit: '%' },
    PHOTO_FILTER,
  ],
  defaults: { side: 'left', photoShare: 42, photoFilter: '' },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4.5]],
  presets: [{ name: 'Papel', style: {} }, { name: 'Negro', style: { bg: '#141414', ink: '#F4F1EA', accent: '#F59E0B' } }, { name: 'Arriba', style: { side: 'top', photoShare: 45 } }, { name: 'Salvia', style: { bg: '#E3E6DA', ink: '#22302A', accent: '#7A3B22', side: 'right' } }],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const { title, artist, info } = heads(ctx);
    const top = s.side === 'top';
    // Con muchas canciones la foto cede sitio a la lista.
    const part = Math.min(s.photoShare, bySongs(tracks, 65, 60, top ? (w > 130 ? 50 : 36) : 50, top ? 20 : 24)) / 100;
    const cols = top && w > 130 && s.columns === 'auto' && tracks.length > 8 ? 2 : listColumns(s);
    const at = top ? { left: 0, top: 0, width: w, height: hh * part } : { [s.side === 'right' ? 'right' : 'left']: 0, top: 0, width: w * part, height: hh };
    const zona = top ? { left: 8, right: 8, top: at.height + 6, bottom: 7 } : { top: 8, bottom: 7, [s.side === 'right' ? 'right' : 'left']: at.width + 8, [s.side === 'right' ? 'left' : 'right']: 8 };
    const wide = top ? w - 16 : w - at.width - 16;
    return page(s.bg, filtrada(ctx, at, s.photoFilter), column(mm(zona),
      block(ctx, title, [s.titleFont, s.titleWeight], { w: wide, hh: bySongs(tracks, 40, 26, top ? 10 : 18, 11), color: s.ink, em: 0.5, lh: 1.06, max: headSize(s, tracks), rows: 3 }),
      small(artist, [s.listFont, 700, 8], { color: s.accent, marginTop: '1.4mm' }, 2, 8),
      space(tracks.length > 18 ? 2.5 : top ? 3 : 6),
      list(s, tracks, { cols, numberKind: 'pad', gap: '7mm', maxFactor: 2.1, rowStyle: { gap: '2mm' } }),
      small(info, [s.listFont, 500, 6], { color: s.ink, marginTop: '3mm' })));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const top = s.side === 'top';
    const part = Math.min(0.7, (s.photoShare + 20) / 100);
    const at = top ? { left: 0, top: 0, width: 120, height: 120 * part } : { [s.side === 'right' ? 'right' : 'left']: 0, top: 0, width: 120 * part, height: 120 };
    const [w, hh] = top ? [104, 120 - at.height - 23] : [120 - at.width - 14, 88];
    const zona = top ? { left: 8, right: 8, top: at.height + 7, bottom: 8 } : { top: 8, bottom: 8, [s.side === 'right' ? 'right' : 'left']: at.width + 7, [s.side === 'right' ? 'left' : 'right']: 7 };
    const nombre = small(artist, [s.listFont, 700, 9], { color: s.accent }, 4, 16);
    const t = block(ctx, title, [s.titleFont, s.titleWeight], { w, hh, color: s.ink, em: 0.5, lh: 1.08, max: top ? 34 : 27, rows: top ? 2 : 6 });
    return page(s.bg, filtrada(ctx, at, s.photoFilter), column({ ...mm(zona), justifyContent: 'space-between' }, ...(top ? [t, nombre] : [nombre, t]).map((x) => x || h('div'))));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const top = s.side === 'top';
    const right = s.side === 'right';
    const at = top ? { left: 0, top: 0, width: 120, height: 60 } : { [right ? 'right' : 'left']: 0, top: 0, width: 60, height: 120 };
    const font = [s.titleFont, s.titleWeight];
    const nombre = (o) => small(artist, [s.listFont, 700, 8.5], { color: s.accent, ...o }, 2, 8);
    const side = right ? { left: 26, width: 30 } : { left: 64, width: 30 };
    const kids = top
      ? [column({ ...mm({ left: 26, width: 68, top: 84 }), alignItems: 'center', textAlign: 'center' }, block(ctx, title, font, { w: 68, hh: 13, color: s.ink, em: 0.5, lh: 1.05, max: 21, rows: 2, align: 'center' }), space(1.4), nombre({ width: '50mm' }))]
      : [column({ ...mm({ ...side, top: 16, height: 21 }), justifyContent: 'flex-end' }, block(ctx, title, font, { w: 30, hh: 20, color: s.ink, em: 0.5, lh: 1.06, max: 17, rows: 4 })), column(mm({ ...side, top: 84 }), nombre({}))];
    return page(s.bg, filtrada(ctx, at, s.photoFilter), ...kids);
  },
  discText: (s) => ({ color: s.ink }),
});

// ------------------------------------------------------------ Hoja de contactos

/** Vuelta de lápiz graso alrededor de un círculo: no se cierra y se pasa un poco. */
function vuelta(cx, cy, r, grueso, color, from = -0.6) {
  const pts = Array.from({ length: 40 }, (_, i) => { const a = from + (i / 39) * Math.PI * 2 * 1.12; const k = r * (1 + 0.012 * Math.sin(a * 3 + 1) + (i / 39) * 0.045); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.985]; });
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i += 1) d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n((pts[i][0] + pts[i + 1][0]) / 2)} ${n((pts[i][1] + pts[i + 1][1]) / 2)}`;
  return trazo(d, grueso, color);
}
const trazo = (d, grueso, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${grueso}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** La portada, la lista y la contraportada son las de siempre; el disco, la ampliación del fotograma elegido. */
const contactos = {
  ...rehechas.find((t) => t.id === 'c-contactos-2'),
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    const { background, photos = [] } = ctx.state.images;
    const ids = (photos.length ? photos : [background]).filter((id) => ctx.asset(id));
    const [film, papel] = orden(s.bg, s.ink);
    const foto = (i, w, hh, at, extra = {}) => {
      const id = ids[i % ids.length];
      if (!id) return box({ ...at, width: w, height: hh, background: mix(film, papel, [0.86, 0.5, 0.3, 0.66, 0.4][i % 5]) });
      const url = ctx.asset(id);
      if (s.color) return photoBox(url, { style: { position: 'absolute', ...mm({ ...at, width: w, height: hh }) } });
      const el = generatorEl('duotono', { dark: film, light: papel, contrast: 1.25, ...extra }, { w, h: hh }, { photo: { id, url }, view: ctx.state.images.views?.[id] });
      return Object.assign(el.style, { inset: 'auto', ...mm({ ...at, width: w, height: hh }) }) && el;
    };
    // Dos tiras rectas de contactos y, encima, el fotograma elegido como se ve en la lupa.
    const tira = (y, first) => {
      let holes = '';
      for (let x = 1; x < 130; x += 4) for (const q of [1.3, 28.3]) holes += `<rect x="${x}" y="${q}" width="2" height="2.6" rx="0.6" fill="${papel}"/>`;
      return box({ left: -4, top: y, width: 130, height: 32, background: film }, draw(130, 32, holes), ...[0, 1, 2, 3].map((i) => foto(first + i, 31.5, 21.6, { left: 1 + i * 33, top: 5.2 })));
    };
    const [cx, cy, r] = [67, 53, 36];
    const lapiz = lee(s.bg, s.accent, s.ink);
    const { title, artist } = heads({ style: s, values });
    return page(s.bg,
      layer({ transform: 'rotate(-7deg)' }, tira(-6, 2), tira(29, 0)),
      abs({ ...mm({ left: cx - r, top: cy - r, width: r * 2, height: r * 2 }), borderRadius: '50%', overflow: 'hidden', background: film }, foto(1, r * 2, r * 2, { left: 0, top: 0 })),
      deco(s, 'decoMark', () => draw(120, 120, vuelta(cx, cy, r + 0.6, 1.7, s.accent) + trazo('M9 48C15 54 20 60 26 67M25 46C20 53 15 60 10 68', 1.5, s.accent))),
      column({ ...mm({ left: 27, width: 60, top: 93 }) },
        block(ctx, title, [s.titleFont, s.titleWeight], { w: 60, hh: 9.5, color: lapiz, em: 0.6, lh: 1.05, max: 20, rows: 2, align: 'center' }),
        small(artist, [s.listFont, 700, 7.5], { color: s.ink, textAlign: 'center', marginTop: '0.4mm' }, 1, 4)));
  },
};

// ------------------------------------------------------------------- jazz

const FOTO_JAZZ = {
  key: 'foto', label: 'Foto impresa', gen: 'duotono', params: { contrast: 1.35 }, link: { dark: 'ink', light: 'tint' },
  choices: [{ value: 'duo', label: 'Dos tintas', gen: 'duotono' }, { value: 'trama', label: 'Trama de puntos', gen: 'trama', params: { size: 1.1, contrast: 1.4 }, link: { ink: 'ink', bg: 'tint' } }],
};
/**
 * La foto partida en franjas de distinto ancho y alto, como una frase con síncopas. `bars`:
 * [x, ancho, alto], en mm; `accent`: la que va en color liso. Crecen desde abajo o cuelgan.
 */
function franjas(ctx, w, hh, bars, { hang = false, accent = -1 } = {}) {
  const { style: s } = ctx;
  const [base, tip] = hang ? [0, (y) => y] : [hh, (y) => hh - y];
  const foto = bars.filter((_, i) => i !== accent);
  const pts = [[-0.2, base], ...foto.flatMap(([x, k, y]) => [[x, base], [x, tip(y)], [x + k, tip(y)], [x + k, base]])];
  const claro = contrastRatio(s.tint, s.bg) >= 1.35;
  const lisa = bars[accent];
  return layer({},
    bgPhoto(ctx) ? impresa(ctx, FOTO_JAZZ, { w, h: hh }, { left: 0, top: 0, clipPath: clip(pts) })
      : draw(w, hh, foto.map(([x, k, y], i) => rect(x, hang ? 0 : hh - y, k, y, i % 2 || !claro ? s.ink : s.tint)).join('')),
    lisa ? box({ left: lisa[0], width: lisa[1], height: lisa[2], [hang ? 'top' : 'bottom']: 0, background: s.accent }) : null);
}
const jazz = template({
  id: 'jazz-2', name: 'Jazz', category: 'Carátula + lista',
  description: 'Una foto a una tinta partida en franjas sincopadas, con mucho blanco y letra gruesa.',
  colors: [['bg', 'Papel', '#EEE7D8'], ['ink', 'Tinta', '#14181F'], ['tint', 'Color de la foto', '#8FB3C4'], ['accent', 'Color', '#D2401F']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 30], ['Lista', 'list', 'Bricolage Grotesque', 600, 8]],
  options: [{ key: 'lower', label: 'Títulos en minúsculas', type: 'toggle' }],
  defaults: { infoText: INFO, lower: true },
  decorations: [{ key: 'decoBars', label: 'Franjas' }],
  gens: [FOTO_JAZZ],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  spine: (s) => ({ bg: s.ink, ink: lee(s.ink, s.bg) }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Mostaza', style: { bg: '#E3A72F', ink: '#1B1512', tint: '#F6EAD0', accent: '#8C1F16' } },
    { name: 'Noche', style: { bg: '#13233D', ink: '#F2EBDC', tint: '#3F6E93', accent: '#F0A22E' } },
    { name: 'Blanco y negro', style: { bg: '#F6F4EF', ink: '#121212', tint: '#D9D5CC', accent: '#121212' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const { title, artist, info } = heads(ctx);
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    const num = lee(s.bg, s.accent, s.ink);
    const font = [s.titleFont, s.titleWeight];
    const lista = list(s, tracks, { numberColor: num, numberKind: 'plain', numberStyle: { width: '1.5em' }, maxFactor: 2.3, durationStyle: { opacity: 1 } });
    const pie = (v, size, color, lines = 1, o = {}) => small(v, [s.listFont, 700, size], { color, ...o }, lines, 9);
    const largo = tracks.length > 18;
    if (w > 130) {
      // Contraportada: las franjas suben por un lado; la lista, en la columna ancha.
      const k = bySongs(tracks, 1.5, 1.25, 1, 0.42);
      const bars = largo ? [[0, 9, 96], [11, 5, 60]] : [[0, 13, 74], [15, 4, 38], [21, 18, 104]].map(([x, a, y]) => [x * k, a * k, y]);
      const x = (largo ? 16 : 39 * k) + 8;
      return page(s.bg, deco(s, 'decoBars', () => franjas(ctx, x, hh, bars, { accent: 1 })),
        column(mm({ left: x, right: 8, top: 7, bottom: 6.5 }),
          h('div', { style: { flex: 'none', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '4mm' } },
            block(ctx, tx(title), font, { w: (w - x - 8) * 0.56, hh: bySongs(tracks, 34, 24, 15, 10), color: s.ink, em: 0.52, lh: 0.95, max: headSize(s, tracks) * 0.72, rows: 3 }) || h('div'),
            h('div', { style: { minWidth: 0, textAlign: 'right' } }, pie(artist, 8, num, 2, { textWrap: 'balance' }), pie(info, 6.2, s.ink, 2, { textWrap: 'balance' }))),
          space(largo ? 2 : 4), lista));
    }
    // Interior: las franjas cuelgan arriba y el título entra por debajo de las cortas.
    const k = bySongs(tracks, 1.75, 1.35, 1, 0.52);
    const bars = [[52, 9, 16], [63, 24, 41], [89, 5, 27], [96, 24, 34]].map(([x, a, y]) => [x, a, y * k]);
    return page(s.bg, deco(s, 'decoBars', () => franjas(ctx, 120, 42 * k, bars, { hang: true, accent: 2 })),
      column({ ...mm({ left: 7, width: largo ? 44 : 54, top: largo ? 4 : 7, height: 41 * k - (largo ? 4 : 7) }), justifyContent: 'space-between' },
        block(ctx, tx(title), font, { w: 43, hh: (41 * k - 7) * (largo ? 0.62 : 0.72), color: s.ink, em: 0.52, lh: 0.95, max: headSize(s, tracks), rows: 4 }) || h('div'), pie(artist, largo ? 7 : 8, num, 2, { maxWidth: '43mm' })),
      column(mm({ left: 7, right: 7, top: 42 * k + 5, bottom: 6 }), lista, pie(info, 6.2, s.ink, 1, { marginTop: '1.6mm' })));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    return page(s.bg,
      deco(s, 'decoBars', () => franjas(ctx, 120, 120, [[0, 17, 34], [19.5, 26, 50], [48, 7, 27], [57.5, 32, 66], [92, 28, 108]], { accent: 2 })),
      column(mm({ left: 7, width: 82, top: 7 }),
        block(ctx, tx(title), [s.titleFont, s.titleWeight], { w: 81, hh: 37, color: s.ink, em: 0.52, lh: 0.9, max: 76, rows: 4, dress: (i, l, all) => (i === all - 1 && all > 1 ? { color: s.accent } : {}) }),
        small(artist, [s.listFont, 700, 11], { color: s.ink, marginTop: '3mm', width: '46mm' }, 2, 12)));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    return page(s.bg,
      deco(s, 'decoBars', () => franjas(ctx, 120, 120, [[0, 25, 28], [27.5, 9, 44], [39, 28, 60], [69.5, 6, 78], [78, 42, 120]], { accent: 3 })),
      column({ ...mm({ left: 25, width: 50, top: 18, height: 19 }), justifyContent: 'flex-end' }, block(ctx, tx(title), [s.titleFont, s.titleWeight], { w: 43, hh: 18, color: s.ink, em: 0.52, lh: 0.94, max: 30, rows: 3 })),
      column(mm({ left: 11, width: 25, top: 48 }), small(artist, [s.listFont, 700, 8], { color: lee(s.bg, s.accent, s.ink) }, 3, 11)));
  },
  discText: (s) => ({ color: s.ink }),
});

// ----------------------------------------------------------------- bolero

const FOTO_BOLERO = {
  key: 'foto', label: 'Foto impresa', gen: 'semitonos', params: { size: 1, off: 0.35, contrast: 1.3, bright: 0.04 }, link: { c1: 'ink', c2: 'accent', bg: 'paper' },
  choices: [{ value: 'semi', label: 'Semitonos a dos tintas', gen: 'semitonos' }, { value: 'duo', label: 'Dos tintas lisas', gen: 'duotono', params: { contrast: 1.2 }, link: { dark: 'ink', light: 'paper' } }],
};
const GRANO = { key: 'grano', label: 'Grano de la tinta', gen: 'grano', params: { dense: 0.16, size: 0.3 }, link: { c1: 'paper' } };
/** Sin foto, la trama sola: puntos de imprenta que crecen hacia abajo. */
function trama(s, w, hh) {
  let d = '';
  for (let j = 0; j * 2.4 < hh + 3; j += 1) for (let i = 0; i * 4.8 < w + 5; i += 1) { const r = 0.35 + 1.75 * Math.min(1, (j * 2.4) / hh); const x = i * 4.8 + (j % 2) * 2.4; d += `M${n(x - r)} ${n(j * 2.4)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`; }
  return draw(w, hh, `${rect(0, 0, w, hh, s.paper)}<path d="${d}" fill="${s.accent}"/>`);
}
/** Plancha lisa con el borde en curva y una segunda tinta que la sigue. */
const curva = (w, hh, s, d, d2) => draw(w, hh, `<path d="${d2}" fill="${s.accent}"/><path d="${d}" fill="${s.bg}"/>`);
const bolero = template({
  id: 'bolero-2', name: 'Bolero', category: 'Carátula + lista',
  description: 'Foto en semitonos a dos tintas bajo una plancha curva, con el título en rotulación de pincel.',
  colors: [['bg', 'Plancha', '#0F4B4F'], ['paper', 'Papel', '#F5E8CF'], ['ink', 'Tinta', '#2A1612'], ['accent', 'Segunda tinta', '#D9583B']],
  fonts: [['Título', 'title', 'Lobster', 400, 34], ['Lista', 'list', 'Libre Baskerville', 700, 7.4]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoCurve', label: 'Plancha curva' }, { key: 'decoGrain', label: 'Grano de la tinta' }],
  gens: [FOTO_BOLERO, GRANO],
  textOn: [['paper', ['bg'], 4.5], ['ink', ['paper'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.paper, font: s.listFont }) /* la rotulada, en mayúsculas, no se lee */,
  presets: [
    { name: 'Original', style: {} },
    { name: 'Granate', style: { bg: '#6B1524', paper: '#F7E7CC', ink: '#2B1210', accent: '#D98B2B' } },
    { name: 'Añil', style: { bg: '#1E2F5C', paper: '#F3E9D6', ink: '#161B33', accent: '#E07A86' } },
    { name: 'Tabaco', style: { bg: '#4A2A18', paper: '#F2E0BD', ink: '#2A170D', accent: '#2F8F83' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const { title, artist, info } = heads(ctx);
    const num = lee(s.paper, s.accent, s.ink);
    const foto = (a, b, at) => impresa(ctx, FOTO_BOLERO, { w: a, h: b }, mm(at));
    const titulo = (a, b, color, o = {}) => block(ctx, title, [s.titleFont, s.titleWeight], { w: a, hh: b, color, em: 0.42, lh: 1.08, max: headSize(s, tracks), rows: 2, ...o });
    const lista = list(s, tracks, { numberColor: num, numberKind: 'plain', numberStyle: { width: '1.5em' }, maxFactor: 2.4, durationStyle: { opacity: 1 } });
    const pie = (v, size, color, o = {}) => small(v, [s.listFont, 700, size], { color, ...o }, 1, 6);
    if (w > 130) {
      // Contraportada: la curva va de arriba abajo y deja la foto a un lado.
      const a = bySongs(tracks, 74, 62, 44, 20);
      const x = w - a;
      return page(s.paper, bgPhoto(ctx) ? foto(a, hh, { left: x, top: 0 }) : box({ left: x, top: 0 }, trama(s, a, hh)),
        deco(s, 'decoCurve', () => draw(w, hh, `<path d="M0 0H${x + 14}C${x - 6} ${hh * 0.3} ${x - 4} ${hh * 0.72} ${x + 18} ${hh}H0Z" fill="${s.accent}"/><path d="M0 0H${x + 10}C${x - 10} ${hh * 0.3} ${x - 8} ${hh * 0.72} ${x + 14} ${hh}H0Z" fill="${s.paper}"/>`)),
        column(mm({ left: 8, width: x - 18, top: 7, bottom: 6.5 }), titulo(x - 18, bySongs(tracks, 34, 24, 14, 10), lee(s.paper, s.bg, s.ink), { max: headSize(s, tracks) * 0.75 }),
          pie(artist, 7.6, num, { marginTop: '1mm' }), space(3), lista, pie(info, 5.8, s.ink, { marginTop: '2mm' })));
    }
    const t = bySongs(tracks, 78, 58, 42, 25);
    return page(s.paper, bgPhoto(ctx) ? foto(w * 0.6, t, { left: w * 0.4, top: 0 }) : trama(s, w, t),
      deco(s, 'decoCurve', () => curva(w, t, s, `M0 0H${w}V${t * 0.16}C${w * 0.8} ${t * 0.3} ${w * 0.75} ${t * 0.72} ${w * 0.5} ${t}H0Z`, `M0 0H${w}V${t * 0.26}C${w * 0.84} ${t * 0.4} ${w * 0.79} ${t * 0.8} ${w * 0.56} ${t}H0Z`)),
      column({ ...mm({ left: 8, width: w * 0.62, top: 5, height: t - 9 }), justifyContent: 'space-between' }, titulo(w * 0.62, t - 17, s.paper) || h('div'), pie(artist, 8, s.paper, { maxWidth: '54mm' })),
      column(mm({ left: 8, right: 8, top: t + 4.5, bottom: 6 }), lista, pie(info, 5.8, num, { marginTop: '1.8mm' })));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { title, artist, info } = heads(ctx);
    return page(s.paper,
      bgPhoto(ctx) ? impresa(ctx, FOTO_BOLERO, { w: 120, h: 70 }, mm({ left: 0, top: 37 })) : box({ left: 0, top: 17 }, trama(s, 120, 90)),
      deco(s, 'decoCurve', () => curva(120, 120, s, 'M0 0H120V40C100 45 82 52 64 64C44 78 24 87 0 88Z', 'M0 0H120V47C102 52 86 59 68 71C48 85 26 94 0 95Z')),
      deco(s, 'decoGrain', () => drawSlot(ctx, GRANO, { w: 120, h: 107 }, {}, mm({ left: 0, top: 0 }))),
      abs({ ...mm({ left: 7, top: 6, width: 104, height: 56 }), display: 'flex', alignItems: 'center', transform: 'rotate(-13deg)', transformOrigin: '50% 50%' }, block(ctx, title, [s.titleFont, s.titleWeight], { w: 88, hh: 42, color: s.paper, em: 0.42, lh: 0.98, max: 130, rows: 3 })),
      abs({ ...mm({ left: 0, right: 0, bottom: 0, height: 14, padding: '0 7mm', gap: 6 }), background: s.paper, display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
        small(artist, [s.listFont, 700, 11], { color: s.ink, flex: '1 1 0' }, 2, 11), small(info, [s.listFont, 400, 6], { color: s.ink, textAlign: 'right' }, 1, 5)));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    return page(s.bg,
      bgPhoto(ctx) ? impresa(ctx, FOTO_BOLERO, { w: 120, h: 72 }, mm({ left: 0, top: 48 })) : box({ left: 0, top: 40 }, trama(s, 120, 80)),
      deco(s, 'decoCurve', () => curva(120, 120, s, 'M0 0H120V49C100 51 82 55 62 66C42 77 22 84 0 86Z', 'M0 0H120V55C102 57 84 61 66 72C46 83 24 91 0 93Z')),
      deco(s, 'decoGrain', () => drawSlot(ctx, GRANO, { w: 120, h: 120 }, {}, mm({ left: 0, top: 0 }))),
      abs({ ...mm({ left: 22, top: 17, width: 74, height: 21 }), display: 'flex', alignItems: 'center', transform: 'rotate(-6deg)' }, block(ctx, title, [s.titleFont, s.titleWeight], { w: 70, hh: 21, color: s.paper, em: 0.42, lh: 1, max: 56, rows: 2, align: 'center' })),
      column(mm({ left: 9, width: 27, top: 50 }), small(artist, [s.listFont, 700, 7.6], { color: s.paper }, 3, 12)));
  },
  discText: (s) => ({ color: s.paper }),
});

// -------------------------------------------------------------- rock duro

const FOTO_ROCK = {
  key: 'foto', label: 'Foto impresa', gen: 'lineas', params: { size: 1.1, angle: -8, thin: 0, contrast: 1.9, thick: 0.9 }, link: { ink: 'accent', bg: 'bg' },
  choices: [{ value: 'lines', label: 'Líneas', gen: 'lineas' }, { value: 'dots', label: 'Trama de puntos', gen: 'trama', params: { size: 1.3, contrast: 1.8 }, link: { ink: 'accent', bg: 'bg' } }, { value: 'duo', label: 'Dos tintas', gen: 'duotono', params: { contrast: 1.8 }, link: { dark: 'bg', light: 'accent' } }],
};
const DESGASTE = { key: 'desgaste', label: 'Desgaste', gen: 'desgaste', params: { scratches: 26, blots: 150, edges: 0, stroke: 0.22 }, link: { c1: 'bg' } };
/** Una pieza de w × h con el mismo desgaste por superficie que la portada, o una `parte` si la letra es pequeña. */
const gastado = (ctx, slot, w, hh, over = {}, parte = 1) => drawSlot(ctx, slot, { w, h: hh }, (p) => { const k = parte * Math.min(1, (w * hh) / 14400); return { scratches: p.scratches * k, blots: p.blots * k, ...over }; }, { left: 0, top: 0 });
/**
 * Un rótulo partido en dos por un tajo en diagonal: lo de abajo se corre y por la rendija asoma
 * el color. `a` y `b`: a qué altura corta por la izquierda y por la derecha, de 0 a 1.
 */
function tajo(ctx, make, { w, h: hh, a = 0.62, b = 0.42, x = 4, y = 2.2 }) {
  const { style: s } = ctx;
  if (s.decoCut === false || hh < 20) return box({ left: 0, top: 0, width: w, height: hh }, make());
  const [l, r] = [hh * a, hh * b];
  const [M, slope] = [30, (r - l) / w];
  const [ya, yb] = [l - slope * M, r + slope * M];
  const pieza = (pts, style = {}) => box({ left: 0, top: 0, width: w, height: hh, clipPath: clip(pts), ...style }, make());
  return box({ left: 0, top: 0, width: w, height: hh + y },
    pieza([[-M, -M], [w + M, -M], [w + M, yb], [-M, ya]]),
    pieza([[-M, ya], [w + M, yb], [w + M, hh + M], [-M, hh + M]], { transform: `translate(${x}mm, ${y}mm)` }),
    draw(w + 2 * M, hh + 2 * M, poly([[0, ya + M + y * 0.5], [w + 2 * M, yb + M + 0.35], [w + 2 * M, yb + M + y - slope * x - 0.35]], s.accent), -M, -M));
}
const rock = template({
  id: 'rock-duro-2', name: 'Rock duro', category: 'Carátula + lista',
  description: 'El nombre a toda página, en letra de cartel gastada y partida por un tajo.',
  colors: [['bg', 'Fondo', '#0E0D0C'], ['ink', 'Texto', '#ECE6D6'], ['accent', 'Color', '#C8141E']],
  fonts: [['Rótulo', 'title', 'Anton', 400, 44], ['Lista', 'list', 'Oswald', 600, 8.6]],
  decorations: [{ key: 'decoCut', label: 'Tajo' }, { key: 'decoWorn', label: 'Desgaste' }],
  gens: [FOTO_ROCK, DESGASTE],
  textOn: [['ink', ['bg', 'accent'], 4.5]],
  spine: (s) => ({ bg: s.accent, ink: lee(s.accent, s.ink, s.bg) }),
  presets: [
    { name: 'Negro y rojo', style: {} },
    { name: 'Hueso', style: { bg: '#E6DFCE', ink: '#121110', accent: '#C23A22' } },
    { name: 'Óxido', style: { bg: '#1D1410', ink: '#F0E2C8', accent: '#C4611C' } },
    { name: 'Acero', style: { bg: '#101418', ink: '#E8ECEE', accent: '#4F6B7A' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const { title, artist, info } = heads(ctx);
    const font = [s.titleFont, s.titleWeight];
    const num = lee(s.bg, s.accent, s.ink);
    const lista = list(s, tracks, { upper: true, numberColor: num, maxFactor: 2.1, durationStyle: { opacity: 1 } });
    const pie = (v, size, color, o = {}) => small(up(v), [s.listFont, 600, size], { color, letterSpacing: '0.06em', ...o }, 1, 7);
    if (w > 130) {
      // Contraportada: el rótulo, de pie y a sangre en una columna de color.
      const a = bySongs(tracks, 60, 46, 30, 17);
      const on = lee(s.accent, s.bg, s.ink);
      return page(s.bg,
        abs({ ...mm({ left: 0, top: 0, bottom: 0, width: a }), background: s.accent, overflow: 'hidden' },
          abs({ ...mm({ left: 3, top: hh - 4, width: hh - 8 }), transform: 'rotate(-90deg)', transformOrigin: '0 0' }, block(ctx, up(artist || title), font, { w: hh - 8, hh: a - 6, color: on, em: 0.44, lh: 1.16, max: 300, justify: true, stretch: 1.7, rows: a > 40 ? 3 : 2 })),
          deco(s, 'decoWorn', () => gastado(ctx, DESGASTE, a, hh, { c1: s.accent }))),
        column(mm({ left: a + 8, right: 8, top: 7, bottom: 6 }), artist ? block(ctx, up(title), font, { w: w - a - 16, hh: bySongs(tracks, 34, 24, 14, 10), color: s.ink, em: 0.44, lh: 1.12, max: headSize(s, tracks) * 0.7, rows: 2 }) : null,
          space(2.5), lista, pie(info, 6.6, num, { marginTop: '1.8mm' })));
    }
    const t = bySongs(tracks, 74, 50, 30, 17);
    return page(s.bg,
      box({ left: 7, top: 6, width: w - 14, height: t }, tajo(ctx, () => block(ctx, up(title), font, { w: w - 14, hh: t, color: s.ink, em: 0.44, lh: 1.14, max: 300, justify: true, stretch: 1.6, rows: 2 }), { w: w - 14, h: t, x: 1.8, y: 1.3, a: 0.42, b: 0.2 }),
        t < 20 ? null : deco(s, 'decoWorn', () => gastado(ctx, DESGASTE, w - 14, t))),
      column(mm({ left: 7, right: 7, top: t + 10.5, bottom: 6 }),
        h('div', { style: { flex: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '4mm', marginBottom: '2mm' } }, pie(artist, 9.5, num, { flex: '0 1 auto' }) || h('div'), pie(info, 6.6, s.ink)),
        lista));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const rotulo = up(artist || title);
    const hh = artist ? 92 : 104;
    return page(s.bg,
      bgPhoto(ctx) ? impresa(ctx, FOTO_ROCK, { w: 120, h: 120 }, { left: 0, top: 0 }) : null,
      box({ left: 6, top: 6, width: 108, height: hh }, tajo(ctx, () => block(ctx, rotulo, [s.titleFont, s.titleWeight], { w: 108, hh, color: s.ink, em: 0.44, lh: 1.12, max: 400, justify: true, stretch: 2, rows: 5 }), { w: 108, h: hh })),
      deco(s, 'decoWorn', () => drawSlot(ctx, DESGASTE, { w: 120, h: 104 }, {}, { left: 0, top: 0 })),
      artist ? box({ left: 0, right: 0, bottom: 0, height: 14, background: s.accent, display: 'flex', alignItems: 'center', padding: '0 7mm' }, small(up(title), [s.listFont, 600, 16], { color: lee(s.accent, s.ink, s.bg), letterSpacing: '0.04em', width: '100%' }, 2, 12)) : null);
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const font = [s.titleFont, s.titleWeight];
    const on = lee(s.accent, s.ink, s.bg);
    const corte = [[0, 74], [120, 48]];
    const t = (v, hh, color) => block(ctx, up(v), font, { w: 66, hh, color, em: 0.44, lh: 1.12, max: 200, justify: true, stretch: 2.3, rows: 2, align: 'center' });
    return page(s.accent,
      draw(120, 120, poly([...corte, [120, 120], [0, 120]], s.bg) + poly([[0, 73.8], [120, 47], [120, 50.4]], s.ink)),
      abs({ ...mm({ left: 27, width: 66, top: 15, height: 22 }), display: 'flex', alignItems: 'flex-end' }, t(artist || title, 22, on)),
      artist ? box({ left: 27, width: 66, top: 84 }, t(title, 18, s.ink)) : null,
      deco(s, 'decoWorn', () => layer({ clipPath: clip([[0, 0], [120, 0], [120, 47], [0, 73]]) }, gastado(ctx, DESGASTE, 120, 120, { c1: s.accent }, 0.3))),
      deco(s, 'decoWorn', () => layer({ clipPath: clip([[0, 75], [120, 51], [120, 120], [0, 120]]) }, gastado(ctx, DESGASTE, 120, 120, {}, 0.3))));
  },
  discText: (s) => ({ color: s.ink }),
});

// ---------------------------------------------------------------- western

const GRABADO = {
  key: 'foto', label: 'Foto grabada', gen: 'lineas', params: { size: 0.75, angle: 0, thin: 0.1, contrast: 1.5, bright: 0.04, thick: 0.95 }, link: { ink: 'ink', bg: 'bg' },
  choices: [{ value: 'lines', label: 'Grabado a líneas', gen: 'lineas' }, { value: 'dots', label: 'Trama de puntos', gen: 'trama', params: { size: 0.9 }, link: { ink: 'ink', bg: 'bg' } }],
};
const MADERA = { key: 'desgaste', label: 'Tinta gastada', gen: 'desgaste', params: { scratches: 14, blots: 260, edges: 0, stroke: 0.16 }, link: { c1: 'bg' } };
const LINKS = new Set('a al con de del e el en i la las los o para per por sin y the of and in on for to amb dels les els que un una'.split(' '));
/** Renglones de cartel: las palabras de enlace del medio van solas, pequeñas entre filetes. */
function billLines(value, most) {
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
  return out.length <= most ? out : split(words, Math.min(words.length, Math.max(1, most - 2))).map((l) => ({ text: l }));
}
const filete = (s, o = {}) => h('div', { style: { flex: 'none', borderTop: `1.1mm solid ${s.ink}`, borderBottom: `0.3mm solid ${s.ink}`, height: '0.7mm', ...o } });
/** El título como cartel: renglones a todo el ancho; los largos, con el tipo estrecho. */
function bill(ctx, value, w, hh, { max = 170, color = null, most = 7, flat = false } = {}) {
  const s = ctx.style;
  const words = up(value).split(/\s+/).filter(Boolean);
  const rows = flat && words.length ? split(words, words.length > 4 ? 2 : 1).map((l) => ({ text: l })) : billLines(value, most);
  if (!rows.length) return null;
  const big = rows.filter((r) => !r.link);
  const linkH = Math.min(8, hh * 0.105);
  const gap = Math.min(2, hh * 0.025);
  const els = big.map((r, i) => {
    const slim = r.text.length > 13;
    return h('div', { text: r.text, style: { width: 'max-content', whiteSpace: 'pre', lineHeight: 0.9, fontSize: '40pt', color: color || (i % 2 ? s.accent : s.ink), fontFamily: fontStack(slim ? s.listFont : s.titleFont), fontWeight: slim ? s.listWeight : s.titleWeight } });
  });
  const rule = () => h('div', { style: { flex: '1 1 0', borderTop: `0.5mm solid ${color || s.ink}` } });
  sizeLines(ctx, els, { w, room: hh - linkH * (rows.length - big.length) - gap * (rows.length - 1), tall: 0.9, max, justify: true, stretch: 1.75 });
  return h('div', { 'data-bleed': '', style: { flex: 'none', ...mm({ width: w, gap }), display: 'flex', flexDirection: 'column', alignItems: 'center' } }, ...rows.map((r) => (r.link
    ? h('div', { style: { flex: 'none', alignSelf: 'stretch', height: `${n(linkH)}mm`, display: 'flex', alignItems: 'center', gap: '3mm' } }, rule(),
      h('div', { text: r.text, style: { fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${n(linkH * 2.75)}pt`, lineHeight: 1, letterSpacing: '0.08em', color: color || s.ink } }), rule())
    : els[big.indexOf(r)])));
}
const western = template({
  id: 'western-2', name: 'Western', category: 'Carátula + lista',
  description: 'Cartel de imprenta de tipos de madera, con la foto como un grabado entre renglones.',
  colors: [['bg', 'Papel', '#E6D3AC'], ['ink', 'Tinta', '#261A13'], ['accent', 'Segunda tinta', '#9A2A1C']],
  fonts: [['Tipo ancho', 'title', 'Alfa Slab One', 400, 60], ['Tipo estrecho y lista', 'list', 'League Gothic', 400, 12]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoRules', label: 'Marco de filetes' }, { key: 'decoWorn', label: 'Tinta gastada' }],
  gens: [GRABADO, MADERA],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4]],
  spine: (s) => ({ bg: s.ink, ink: s.bg }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Periódico', style: { bg: '#F1EBDC', ink: '#171513', accent: '#171513' } },
    { name: 'Añil', style: { bg: '#EADFC6', ink: '#1C2B4A', accent: '#A8361F' } },
    { name: 'Noche', style: { bg: '#221713', ink: '#F0DDB4', accent: '#E0843A' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const { title, artist, info } = heads(ctx);
    const largo = tracks.length > 18;
    const letra = (v, size, color, o = {}, lines = 1, tall = 8) => small(up(v), [s.listFont, s.listWeight, size], { color, letterSpacing: '0.05em', ...o }, lines, tall);
    const lista = list(s, tracks, { upper: true, minFactor: 1.05, maxFactor: 1.65, numberKind: 'plain', numberStyle: { width: '1.2em' }, rowStyle: { letterSpacing: '0.035em' }, leader: '.', durationStyle: { opacity: 1 } });
    if (w > 130) {
      // Contraportada: programa de mano. El cartel, estrecho, y la lista sin nada que estorbe.
      const a = bySongs(tracks, 62, 52, 40, 24);
      return page(s.bg, column({ ...mm({ left: 7, width: a, top: 7, bottom: 7 }), justifyContent: 'space-between' },
        h('div', {}, filete(s), letra(artist, 13, s.accent, { textAlign: 'center', marginTop: '2.2mm' }, 3, 16)), bill(ctx, title, a, bySongs(tracks, 60, 60, 60, 50), { most: 5 }), h('div', {}, letra(info, 9, s.ink, { textAlign: 'center', marginBottom: '2.2mm' }, 3, 12), filete(s, { transform: 'scaleY(-1)' }))),
      box({ left: a + 11, top: 7, bottom: 7, width: 0.3, background: s.ink }),
      column(mm({ left: a + 15, right: 8, top: 6, bottom: 6 }), lista));
    }
    const t = bySongs(tracks, 70, 42, 28, 13);
    return page(s.bg, column(mm({ left: 8, right: 8, top: 7, bottom: 6.5 }),
      h('div', { style: { flex: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '4mm' } }, letra(artist, 13, s.accent, { flex: '0 1 auto' }) || h('div'), letra(info, 9, s.ink, { whiteSpace: 'nowrap' })),
      filete(s, { margin: '1.2mm 0 1.6mm' }), bill(ctx, title, w - 16, t, { flat: t < 30 }), filete(s, { margin: `${largo ? 1.4 : 2}mm 0 1.4mm`, transform: 'scaleY(-1)' }), lista));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const { title, artist, info } = heads(ctx);
    const url = bgPhoto(ctx);
    const letra = (v, size, color, o = {}) => small(up(v), [s.listFont, s.listWeight, size], { color, textAlign: 'center', letterSpacing: '0.05em', lineHeight: 1, ...o }, 1, 13);
    return page(s.bg,
      deco(s, 'decoRules', () => layer({}, abs({ inset: '4mm', border: `0.9mm solid ${s.ink}` }), abs({ inset: '5.6mm', border: `0.3mm solid ${s.ink}` }))),
      column({ inset: '8.5mm 9mm 8mm', justifyContent: 'space-between', alignItems: 'center' },
        letra(artist, 27, s.accent, { letterSpacing: '0.04em', maxWidth: '100%' }),
        artist ? filete(s, { alignSelf: 'stretch' }) : null,
        url ? abs({ position: 'relative', flex: 'none', ...mm({ width: 102, height: 34 }) }, impresa(ctx, GRABADO, { w: 102, h: 34 }, { left: 0, top: 0 })) : null,
        bill(ctx, title, 102, (artist ? 74 : 88) - (url ? 36 : 0), { most: url ? 5 : 7 }),
        filete(s, { alignSelf: 'stretch', transform: 'scaleY(-1)' }),
        letra(info, 13, s.ink, { letterSpacing: '0.1em' })),
      deco(s, 'decoWorn', () => layer({ clipPath: 'inset(18mm 0 17mm 0)' }, drawSlot(ctx, MADERA, { w: 120, h: 120 }, {}, { left: 0, top: 0 }))));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist, info } = heads(ctx);
    const letra = (v, size, w, color) => small(up(v), [s.listFont, s.listWeight, size], { color, textAlign: 'center', letterSpacing: '0.06em', lineHeight: 1.05, width: `${w}mm` }, 1, 9);
    // Partido por la mitad, como un taco a dos tintas: papel arriba y tinta abajo.
    return page(s.bg,
      box({ left: 0, right: 0, top: 60, bottom: 0, background: s.accent }), box({ left: 0, right: 0, top: 57, height: 1.4, background: s.ink }),
      column({ ...mm({ left: 25, width: 70, top: 13, height: 24 }), alignItems: 'center', justifyContent: 'flex-end' }, block(ctx, up(artist), [s.listFont, s.listWeight], { w: 64, hh: 20, color: s.ink, em: 0.37, lh: 0.95, max: 90, justify: true, stretch: 1.9, rows: 2, align: 'center' })),
      box({ left: 26, top: 83.5, width: 68 }, bill(ctx, title, 68, 17, { color: s.bg, flat: true })),
      column({ ...mm({ left: 32, width: 56, top: 103 }), alignItems: 'center' }, letra(info, 8, 48, s.bg)),
      deco(s, 'decoWorn', () => layer({ clipPath: 'inset(0 0 50% 0)' }, gastado(ctx, MADERA, 120, 120, {}, 0.3))),
      deco(s, 'decoWorn', () => layer({ clipPath: 'inset(50% 0 17mm 0)' }, gastado(ctx, MADERA, 120, 120, { c1: s.accent }, 0.3))));
  },
  discText: (s) => ({ color: s.ink }),
});

// ---------------------------------------------------------------- bauhaus

const FOTO_BAUHAUS = {
  key: 'foto', label: 'Foto impresa', gen: 'duotono', params: { contrast: 1.35 }, link: { dark: 'ink', light: 'bg' },
  choices: [{ value: 'duo', label: 'Blanco y negro', gen: 'duotono' }, { value: 'trama', label: 'Trama de puntos', gen: 'trama', params: { size: 1.1, contrast: 1.4 }, link: { ink: 'ink', bg: 'bg' } }],
};
/**
 * Medio círculo de radio r apoyado en un eje; `dir`: hacia dónde queda (left, right, up). Con
 * `foto`, lleva la imagen; si no hay, tinta.
 */
function medio(ctx, { x, y, r, dir, color = null }) {
  const w = dir === 'up' ? 2 * r : r;
  const hh = dir === 'up' ? r : 2 * r;
  const at = { left: dir === 'left' || dir === 'up' ? x - r : x, top: y - r, width: w, height: hh };
  const radius = { left: `${r}mm 0 0 ${r}mm`, right: `0 ${r}mm ${r}mm 0`, up: `${r}mm ${r}mm 0 0` }[dir];
  if (color || !bgPhoto(ctx)) return box({ ...at, background: color || ctx.style.ink, borderRadius: radius });
  return box({ ...at, overflow: 'hidden', borderRadius: radius }, impresa(ctx, FOTO_BAUHAUS, { w, h: hh }, { left: 0, top: 0 }));
}
const bauhaus = template({
  id: 'bauhaus-2', name: 'Bauhaus', category: 'Estéticas',
  description: 'Un círculo partido en dos que se desliza por un eje: media foto, medio color y mucho aire.',
  colors: [['bg', 'Papel', '#EFE8D9'], ['ink', 'Tinta', '#151515'], ['red', 'Color de la portada y del disco', '#D32B1E'], ['blue', 'Color del interior', '#1D4C9E'], ['yellow', 'Color de la contraportada', '#EDB012']],
  fonts: [['Título', 'title', 'Poppins', 700, 24], ['Lista', 'list', 'Poppins', 600, 7.8]],
  options: [{ key: 'lower', label: 'Todo en minúsculas', type: 'toggle' }],
  defaults: { infoText: INFO, lower: true },
  decorations: [{ key: 'decoShapes', label: 'Formas' }],
  gens: [FOTO_BAUHAUS],
  textOn: [['ink', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.ink, ink: s.bg }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Un color', style: { red: '#D8401F', blue: '#D8401F', yellow: '#D8401F' } },
    { name: 'Taller', style: { bg: '#E4E2D8', ink: '#1B2430', red: '#D9692A', blue: '#1F6F6B', yellow: '#D9A441' } },
    { name: 'Negativo', style: { bg: '#161616', ink: '#F3ECDD', red: '#E0362B', blue: '#3A74D0', yellow: '#F2B50C' } },
  ],
  render(ctx) {
    const { style: s, tracks } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    const { title, artist, info } = heads(ctx);
    const font = [s.titleFont, s.titleWeight];
    const body = tracks.map((t) => (s.lower ? { ...t, title: tx(t.title) } : t));
    const lista = list(s, body, { maxFactor: 2, numberColor: s.ink, numberKind: 'plain', numberStyle: { width: '1.9em', fontWeight: 800 }, durationStyle: { opacity: 1 } });
    const pie = (v, size, o = {}, lines = 2) => small(tx(v), [s.listFont, s.listWeight, size], { color: s.ink, ...o }, lines, 9);
    if (w > 130) {
      // Contraportada: el eje se tumba y los dos medios círculos se apoyan en él.
      const r = bySongs(tracks, 31, 30, 29, 13);
      const y = bySongs(tracks, 72, 56, 37, 18);
      return page(s.bg,
        deco(s, 'decoShapes', () => layer({}, medio(ctx, { x: w - 8 - r, y, r, dir: 'up' }), medio(ctx, { x: w - 8 - r * 2.5, y, r: r / 2, dir: 'up', color: s.yellow }))),
        box({ left: 0, right: 0, top: y, height: 2, background: s.ink }),
        column({ ...mm({ left: 8, width: w - 16 - r * 3 - 4, top: 6.5, height: y - 9 }), justifyContent: 'space-between' }, block(ctx, tx(title), font, { w: w - 20 - r * 3, hh: (y - 9) * 0.66, color: s.ink, em: 0.56, lh: 1.04, max: headSize(s, tracks), rows: 5 }) || h('div'), pie(artist, 7.4, {}, tracks.length > 18 ? 1 : 2)),
        column(mm({ left: 8, right: 8, top: y + 5.5, bottom: 6 }), lista, pie(info, 6, { marginTop: '1.6mm' }, 1)));
    }
    // Interior: el eje de la portada, a un cuarto, con las dos mitades a un lado.
    const x = bySongs(tracks, 30, 30, 30, 17);
    return page(s.bg,
      deco(s, 'decoShapes', () => layer({}, medio(ctx, { x, y: x + 7, r: x, dir: 'left' }), medio(ctx, { x, y: 120 - x, r: x, dir: 'left', color: s.blue }))),
      box({ left: x, top: 0, bottom: 0, width: 2, background: s.ink }),
      column(mm({ left: x + 9, right: 7, top: 6.5, bottom: 6 }), block(ctx, tx(title), font, { w: 104 - x, hh: bySongs(tracks, 40, 30, 18, 11), color: s.ink, em: 0.56, lh: 1.04, max: headSize(s, tracks), rows: 3 }), pie(artist, 8, { marginTop: '1mm' }, tracks.length > 18 ? 1 : 2), space(tracks.length > 18 ? 2 : 4), lista, pie(info, 6, { marginTop: '1.6mm' }, 1)));
  },
  renderCover(ctx) {
    const { style: s } = ctx;
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    const { title, artist } = heads(ctx);
    // Retícula de 15 mm: eje en la cuarta línea; el medio círculo de color baja tres módulos.
    return page(s.bg,
      deco(s, 'decoShapes', () => layer({}, medio(ctx, { x: 60, y: 45, r: 45, dir: 'left' }), medio(ctx, { x: 60, y: 75, r: 45, dir: 'right', color: s.red }))),
      box({ left: 58.5, top: 0, bottom: 0, width: 3, background: s.ink }),
      column({ ...mm({ left: 66, width: 48, top: 7 }) }, small(tx(artist), [s.listFont, s.listWeight, 11], { color: s.ink }, 3, 18)),
      column({ ...mm({ left: 7, width: 48, bottom: 6.5, height: 23 }), justifyContent: 'flex-end' }, block(ctx, tx(title), [s.titleFont, s.titleWeight], { w: 47, hh: 23, color: s.ink, em: 0.56, lh: 1, max: 46, rows: 5 })));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s } = ctx;
    const tx = (v) => (s.lower ? v.toLowerCase() : v);
    const { title, artist } = heads(ctx);
    const on = lee(s.red, s.bg, s.ink);
    // Aquí las dos mitades se cierran sobre el agujero, con el eje tumbado: la de color llega al filo.
    return page(s.bg,
      box({ left: 0, right: 0, top: 60, bottom: 0, background: s.red }),
      deco(s, 'decoShapes', () => medio(ctx, { x: 60, y: 60, r: 45, dir: 'up' })),
      box({ left: 0, right: 0, top: 59, height: 2, background: s.ink }),
      column(mm({ left: 25, width: 70, top: 83 }), block(ctx, tx(title), [s.titleFont, s.titleWeight], { w: 70, hh: 15, color: on, em: 0.56, lh: 1, max: 34, rows: 2 }), small(tx(artist), [s.listFont, s.listWeight, 8.5], { color: on, marginTop: '1mm', maxWidth: '60mm' }, 1, 6)));
  },
  discText: (s) => ({ color: s.ink }),
});

// -------------------------------------------------------------- ley latina

const ley = transgresivo.find((t) => t.id === 'ley-latina');
/** La portada, la lista y la contraportada son las de siempre; el disco se compone como un colofón. */
const leyLatina = {
  ...ley, id: 'ley-latina-2',
  render: (ctx) => ley.render({ ...ctx, style: { ...ctx.style, _cols: ctx.tracks.length <= 16 ? 1 : 2 } }),
  discOwn: true,
  discText: (s) => ({ color: s.ink }),
  renderDisc(ctx) {
    const { style: s } = ctx;
    const { title, artist } = heads(ctx);
    const [top, alto, R] = [83.5, 29, 53];
    // El texto se estrecha con el círculo, renglón a renglón, como los colofones antiguos.
    const lado = (dir) => {
      const pts = Array.from({ length: 15 }, (_, i) => { const y = (alto * i) / 14; const half = Math.sqrt(Math.max(0, R * R - (top + y - 60) ** 2)); return [dir === 'left' ? 50 - half : half, y]; });
      const out = dir === 'left' ? 0 : 50;
      return h('div', { style: { float: dir, width: '50mm', height: `${alto}mm`, shapeOutside: clip([[out, 0], ...pts, [out, alto]]) } });
    };
    const texto = h('span', { text: s.latinText || ley.defaults.latinText });
    const cuerpo = h('div', { lang: 'la', 'data-bleed': '', style: { position: 'absolute', ...mm({ left: 10, top, width: 100 }), fontFamily: fontStack(s.listFont), fontWeight: 600, fontSize: '12pt', lineHeight: 1.12, color: s.ink, textAlign: 'center' } }, lado('left'), lado('right'), texto);
    ctx.afterMount?.push(() => { for (let k = 13; k >= 6 && (k === 13 || texto.offsetTop + texto.offsetHeight > (alto * 96) / 25.4); k -= 0.25) cuerpo.style.fontSize = `${k}pt`; });
    return page(s.paper,
      column({ ...mm({ left: 22, width: 76, top: 14, height: 23 }), alignItems: 'center', justifyContent: 'flex-end' },
        small(artist, [s.listFont, 600, 10], { color: s.accent, fontStyle: 'italic', textAlign: 'center', width: '58mm' }, 1, 6), space(1),
        block(ctx, up(title), [s.titleFont, s.titleWeight], { w: 74, hh: 15, color: s.ink, em: 0.72, lh: 1.08, max: 19, rows: 3, align: 'center', dress: () => ({ letterSpacing: '0.1em', marginRight: '-0.1em' }) })),
      box({ left: 9, top: 59.85, width: 28, height: 0.3, background: s.ink }), box({ right: 9, top: 59.85, width: 28, height: 0.3, background: s.ink }),
      deco(s, 'decoLatin', () => cuerpo));
  },
};

export default [sangre, media, contactos, jazz, bolero, rock, western, bauhaus, leyLatina];
