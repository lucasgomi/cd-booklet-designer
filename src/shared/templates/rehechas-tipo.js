// Plantillas rehechas (tipografía, datos y fórmulas): sustituyen a la del mismo id sin «-2», que queda retirada.
// Cada una trae las cuatro piezas (lista, portada, disco y lomo).
import { template, h, fontStack, fill, layer, column, deco, panelOf } from './factory.js';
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

const INFO = '{pistas} canciones[ · {total}][ · {fecha}]';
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

export default [gigante, numeros, metro];
