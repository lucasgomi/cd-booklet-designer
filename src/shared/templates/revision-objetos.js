// Revisión de las plantillas de objeto y de ficha. El encargo, en TEMPLATE-ART-AUDIT.md.
// Cada una es un disco entero: portada, interior, contraportada y CD de la misma familia, con
// composiciones distintas. Los textos grandes se miden y se escriben en SVG, en milímetros.
import { template, h, fontStack, rgba, fill, layer, column, deco, seeded, hashSeed, panelOf, svgUrl } from './factory.js';
import { contrastRatio, luminance, hexToRgb } from '../palette.js';
import { stripAccents } from '../text.js';
import { coverTitle } from './kit.js';
import { fitTitle, fitList, rowSizing, splitColumns } from './common.js';
import { mix } from './covers.js';

// ------------------------------------------------------------------ medidas y dibujo

const f = (v) => Number(v.toFixed(2));
const TAU = Math.PI * 2;
const PT = 0.3528; // mm
const COLOR = /^#[0-9a-f]{3,8}$/i;
const col = (c) => (COLOR.test(c) ? c : '#000000'); // va dentro del SVG: sólo colores
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
const mm = (v) => `${f(v)}mm`;
const box = (style, ...kids) => h('div', { style: { position: 'absolute', ...style } }, ...kids);
const upper = (v) => String(v || '').toLocaleUpperCase('es');
/** Una medida según las canciones: 1 o 2, hasta 6, un disco normal o más de 18. */
const bySongs = (tracks, ...sizes) => sizes[[2, 6, 18, Infinity].findIndex((k) => tracks.length <= k)];
const isTray = (ctx) => panelOf(ctx).w > 130;
/** El primer color que se lee sobre `on`; si no hay ninguno, blanco o negro. */
const reads = (on, min, ...colors) => colors.find((c) => contrastRatio(c, on) >= min) || (contrastRatio('#111111', on) > contrastRatio('#FFFFFF', on) ? '#111111' : '#FFFFFF');

/** Dibujo SVG de `w` × `hgt` mm, con sus medidas en milímetros. */
function art(w, hgt, body, style = {}) {
  const el = box({ left: style.right ? 'auto' : 0, top: style.bottom && !style.height ? 'auto' : 0, width: mm(w), height: mm(hgt), overflow: 'hidden', ...style });
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${f(hgt)}" style="display:block;width:100%;height:100%;overflow:visible">${body}</svg>`;
  return el;
}
/** Dibujo que necesita medir la letra: se rellena con la hoja ya montada. */
function later(ctx, w, hgt, make, style = {}) {
  const el = art(w, hgt, '', style);
  const paint = () => { el.firstElementChild.innerHTML = make(w, hgt); };
  if (ctx.afterMount) ctx.afterMount.push(paint); else paint();
  return el;
}
const rect = (x, y, w, hgt, color, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(hgt)}" fill="${color === 'none' ? 'none' : col(color)}" ${more}/>`;
const circle = (x, y, r, color, more = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${color === 'none' ? 'none' : col(color)}" ${more}/>`;
const ring = (x, y, r, w, color, more = '') => circle(x, y, r, 'none', `stroke="${col(color)}" stroke-width="${f(w)}" ${more}`);
const seg = (x1, y1, x2, y2, color, w = 0.25, more = '') => `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" fill="none" stroke="${col(color)}" stroke-width="${f(w)}" ${more}/>`;
/** Punto a `r` del centro; el ángulo 0 son las doce y crece como un reloj. */
const at = (cx, cy, r, a) => [cx + Math.sin(a) * r, cy - Math.cos(a) * r];

// ------------------------------------------------------------------ letra medida

let pen = null;
/** Medidas de un texto con letra de tamaño 1: ancho, tinta a cada lado, alto y bajo la línea. font = [familia, grosor, cursiva]. */
function sizeOf(value, [family, weight, italic]) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `${italic ? 'italic ' : ''}${weight} 100px ${fontStack(family)}`;
  const m = pen.measureText(value);
  return { w: m.width / 100, l: m.actualBoundingBoxLeft / 100, r: m.actualBoundingBoxRight / 100, up: m.actualBoundingBoxAscent / 100, down: Math.max(0, m.actualBoundingBoxDescent) / 100 };
}
const face = ([family, weight, italic]) => `font-family="${esc(fontStack(family))}" font-weight="${Number(weight) || 400}"${italic ? ' font-style="italic"' : ''}`;
/** Un renglón en SVG; `size`, en mm. */
const line = (value, x, y, size, font, color, more = '') => `<text x="${f(x)}" y="${f(y)}" ${face(font)} font-size="${f(size)}" fill="${col(color)}" xml:space="preserve" ${more}>${esc(value)}</text>`;

/**
 * El cuerpo más grande (en mm, hasta `max`) con el que un texto cabe en w × hgt sin partir
 * palabras. `indent`: sangría de todos los renglones menos el primero. `ls`: espacio entre letras, en em.
 */
function compose(value, font, { w, h: hgt, max = 99, lh = 1, lines = 4, indent = 0, ls = 0 }) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const wide = (v) => sizeOf(v, font).w + ls * v.length;
  const each = words.map(wide);
  const gap = wide(' ');
  const cap = sizeOf('H', font).up;
  const tail = sizeOf('gjpqy', font).down;
  const long = (a, b) => each.slice(a, b).reduce((x, y) => x + y, 0) + gap * (b - a - 1);
  const break_ = (size, room = (i) => (i ? w - indent : w)) => {
    const cuts = [0];
    for (let i = 1; i <= words.length; i += 1) {
      if (i < words.length && long(cuts[cuts.length - 1], i + 1) * size <= room(cuts.length - 1)) continue;
      if (long(cuts[cuts.length - 1], i) * size > room(cuts.length - 1) + 0.01) return null;
      cuts.push(i);
    }
    return cuts;
  };
  const high = (k) => cap + tail * 0.8 + (k - 1) * lh;
  let size = Math.min(max, hgt / high(1));
  let cuts = null;
  for (let i = 0; i < 120; i += 1, size *= 0.965) {
    cuts = break_(size);
    if (cuts && cuts.length - 1 <= lines && high(cuts.length - 1) * size <= hgt + 0.01) break;
  }
  if (!cuts) return null;
  // Los renglones, parejos: se estrecha la caja mientras no haga falta uno más.
  const k = cuts.length;
  if (k > 2 && !indent) {
    for (let room = w * 0.97; room > w * 0.4; room *= 0.97) {
      const next = break_(size, () => room);
      if (!next || next.length > k) break;
      cuts = next;
    }
  }
  const rows = cuts.slice(1).map((c, i) => ({ v: words.slice(cuts[i], c).join(' '), w: long(cuts[i], c) * size, x: i ? indent : 0 }));
  return { size, rows, cap: cap * size, tail: tail * size, step: lh * size, high: high(rows.length) * size };
}
/** Texto compuesto dentro de su caja, listo para `later`. `y` y `x`: esquina de la caja. */
function block(value, font, color, { x = 0, y = 0, align = 'left', valign = 'top', ls = 0, ...room }) {
  const c = compose(value, font, { ls, ...room });
  if (!c) return '';
  const top = y + { top: 0, middle: (room.h - c.high) / 2, bottom: room.h - c.high }[valign];
  return c.rows.map((r, i) => line(r.v, x + r.x + { left: 0, center: (room.w - r.w) / 2, right: room.w - r.w }[align], top + c.cap + i * c.step, c.size, font, color, ls ? `letter-spacing="${f(ls * c.size)}"` : '')).join('');
}
/** Una caja con un texto medido. */
const set = (ctx, value, font, color, style, room) => (value ? later(ctx, room.w, room.h, () => block(value, font, color, room), { overflow: 'visible', ...style }) : null);

/** Texto menor (artista, datos) en HTML: baja de letra hasta caber en `lines` y `height` mm. Vacío, no ocupa. */
const small = (s, value, size, style = {}, lines = 2, height = 10) => (value
  ? coverTitle(value, [s.listFont, 700, size], { color: s.ink, lineHeight: 1.2, flex: 'none', ...style }, lines, height) : null);

// ------------------------------------------------------------------ lista

const colsFor = (s, n, max = 18) => (s.columns === 'auto' ? (n > max || s._cols === 2 ? 2 : 1) : Number(s.columns) || 1);
/** La lista en filas: `cells(t, i, parte, columna)` da las celdas. `parts`: reparto propio (caras de un vinilo). */
function rows(s, tracks, cells, { up = bySongs(tracks, 1.6, 1.3, 1, 1), cols = 1, parts = splitColumns(tracks, cols), min = 1.35, max = 3.2, gap = '6mm', row = {}, colStyle = () => ({}), style = {}, head = null } = {}) {
  const size = f(s.listSize * up);
  const look = {
    fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${size}pt`, color: s.ink, fontVariantNumeric: 'tabular-nums',
    ...rowSizing(s, { minFactor: min, maxFactor: max, size }), display: 'flex', alignItems: 'center', gap: '0.6em', boxSizing: 'border-box',
  };
  const long = Math.max(0, ...parts.map((p) => p.length));
  return h('div', { style: { flex: '1 1 0', minWidth: 0, minHeight: 0, display: 'flex', gap, ...style } }, ...parts.map((part, c) => {
    const items = part.map((t, i) => h('div', { style: { ...look, ...row } }, ...cells(t, i, part, c)));
    while (items.length < long) items.push(h('div', { style: { ...look, ...row, borderColor: 'transparent' } })); // las filas de las columnas van a la par
    const list = fitList(items, colStyle(c));
    return head ? h('div', { style: { flex: '1 1 0', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' } }, head(c), list) : list;
  }));
}
const time = (t, style = {}) => h('span', { text: t.duration, style: { flex: 'none', ...style } });
const num = (value, style = {}) => h('span', { text: value, style: { flex: 'none', ...style } });

// ------------------------------------------------------------------ fotos

const photo = (url, style) => box({ overflow: 'hidden', ...style }, h('img', { src: url, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }));
/** La foto elegida para una pieza: 'bg' (la de fondo), un número (las del collage) o 'none'. Si falta, la que haya. */
function pic(ctx, which = 'bg') {
  if (which === 'none') return null;
  const { background, photos = [] } = ctx.state.images;
  return ctx.asset(which === 'bg' ? background : photos[Number(which) - 1]) || ctx.asset(background) || ctx.asset(photos[0]);
}
const PHOTOS = [{ value: 'bg', label: 'La foto de fondo' }, ...[1, 2, 3, 4].map((n) => ({ value: String(n), label: `Foto ${n} de la lista de fotos` })), { value: 'none', label: 'Sin foto' }];
const photoControl = (key, label) => ({ key, label, type: 'select', options: PHOTOS });

const INFO = '{pistas} canciones[ · {total}][ · {fecha}]';

// ------------------------------------------------------- Cabecera con lista

/** El papel entra en la foto con la forma del título: un escalón por renglón, pegado a la izquierda y abajo. */
function bite(ctx, { W, H, x = 8, w, h: hgt, max, artist = 9, foot = 0, note = '', cross = 0 }) {
  const { style: s, values } = ctx;
  const font = [s.titleFont, s.titleWeight];
  const name = fill(s.artistText, values);
  const bold = [s.listFont, 700];
  return later(ctx, W, H, () => {
    const fit = (lines) => compose(fill(s.titleText, values), font, { w, h: hgt, max: max * PT * (s.titleSize / 30), lh: 0.98, lines, ls: -0.02 });
    // `cross`: si en un solo renglón llega a ese cuerpo (pt), mejor uno, que cruce la foto.
    const one = cross ? fit(1) : null;
    const c = one && one.size >= cross * PT ? one : fit(4);
    const a = compose(name, bold, { w: Math.min(w, 72), h: 9, max: artist * PT, lh: 1.15, lines: 2 });
    const thin = [s.listFont, s.listWeight];
    const small_ = note && foot > 6 ? compose(note, thin, { w, h: 4, max: 6.5 * PT, lines: 1 }) : null;
    let y = H - foot;
    let out = small_ ? rect(-1, H - foot - 1, x + 3 + small_.rows[0].w, foot + 2, s.bg) : '';
    let type = '';
    const step = (row, tall, base, draw) => {
      out += rect(-1, y - tall, x + 1 + row.w + tall * 0.24 + 1.6, tall + (y === H - foot ? foot + 1 : 0.2), s.bg);
      type += draw(y - tall + base);
      y -= tall;
    };
    [...(c?.rows || [])].reverse().forEach((r, i, all) => {
      const more = i === all.length - 1 && !a ? c.size * 0.16 : 0;
      step(r, c.step + more, more + c.step * 0.5 + c.cap * 0.5, (b) => line(r.v, x, b, c.size, font, s.ink, `letter-spacing="${f(-0.02 * c.size)}"`));
    });
    [...(a?.rows || [])].reverse().forEach((r, i, all) => {
      const more = i === all.length - 1 ? a.size * 0.7 : 0;
      step(r, a.step + more, more + a.cap + a.size * 0.12, (b) => line(r.v, x, b, a.size, bold, s.accent));
    });
    return out + type + (small_ ? block(note, thin, s.ink, { x, y: H - foot + 1.5, w, h: 4, max: 6.5 * PT, lines: 1 }) : '');
  });
}
/** Lo que se ve detrás del título: la foto o, si no hay, un disco enorme en dos tintas. */
const scene = (ctx, W, H, [cx, cy, R]) => {
  const { style: s } = ctx;
  const url = s.decoPhoto !== false && pic(ctx);
  return url ? deco(s, 'decoPhoto', () => photo(url, { left: 0, top: 0, width: mm(W), height: mm(H) }))
    : art(W, H, rect(0, 0, W, H, s.header) + circle(cx, cy, R, s.shape) + circle(cx, cy, R * 0.3, s.header) + circle(cx, cy, R * 0.12, s.shape));
};
const cabecera = template({
  id: 'header-list-2', category: 'Con foto', name: 'Cabecera con lista',
  description: 'La foto llega hasta los bordes y el título entra en ella; debajo, la lista limpia.',
  colors: [['bg', 'Papel', '#FFFDF8'], ['ink', 'Texto', '#1B1613'], ['accent', 'Artista y números', '#D13A1E'], ['header', 'Fondo sin foto', '#F6B8C4'], ['shape', 'Disco sin foto', '#E2401F']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 30], ['Lista', 'list', 'DM Sans', 400, 8]],
  defaults: { infoText: INFO },
  decorations: [{ key: 'decoPhoto', label: 'Foto' }],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.ink }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Azul y limón', style: { bg: '#FFFFFF', ink: '#12182B', accent: '#1F46D8', header: '#F4D93A', shape: '#1F46D8' } },
    { name: 'Bosque', style: { bg: '#F6F0E2', ink: '#16241F', accent: '#A5491F', header: '#1D4A3C', shape: '#E9A23B' } },
    { name: 'Noche', style: { bg: '#15151B', ink: '#F5F1E8', accent: '#FF9A6B', header: '#3A2F6B', shape: '#FF9A6B' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const songs = rows(s, tracks, (t) => [num(t.number, { width: '1.4em', fontWeight: 700, color: t.numberColor || s.accent }), fitTitle(t), time(t)], { cols, max: 3.2, gap: '7mm' });
    const info = small(s, fill(s.infoText, values), 6.5, { marginTop: '3mm', fontWeight: 400 }, 1, 4);
    if (isTray(ctx)) {
      // Atrás, la foto es una columna y el título la cruza.
      const side = cols === 2 ? 25 : 50;
      const top = bySongs(tracks, 62, 46, 36, 28);
      return layer({ background: s.bg, overflow: 'hidden' },
        box({ right: 0, top: 0, bottom: 0, width: mm(side), overflow: 'hidden' }, scene(ctx, side, H, [side * 0.9, H * 0.66, side * 0.86])),
        bite(ctx, { W: w, H: top, w: w - 22, h: top - 13, max: bySongs(tracks, 130, 72, 40, 26), artist: 9, cross: 22 }),
        column({ left: '8mm', right: mm(side + 7), top: mm(top + 4), bottom: '6mm' }, songs, info));
    }
    const top = bySongs(tracks, 82, 68, 48, 38);
    return layer({ background: s.bg, overflow: 'hidden' },
      scene(ctx, w, top, [w * 0.74, top * 0.42, top * 0.62]),
      bite(ctx, { W: w, H: top + 1, w: w - 26, h: top * 0.5, max: bySongs(tracks, 54, 42, 30, 22), artist: 8.5 }),
      column({ left: '8mm', right: '8mm', top: mm(top + 4), bottom: '6mm' }, songs, info));
  },
  renderCover: (ctx) => layer({ background: ctx.style.bg, overflow: 'hidden' },
    scene(ctx, 120, 120, [78, 44, 58]),
    bite(ctx, { W: 120, H: 120, w: 98, h: 64, max: 66, artist: 13, foot: 4.5 })),
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.header },
      scene(ctx, 120, 120, [60, 60, 46]),
      bite(ctx, { W: 120, H: 120, x: 29, w: 60, h: 17, max: 25, artist: 8, foot: 15.5, note: fill(s.infoText, values) }));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// -------------------------------------------------------------- Brutalista

const longWord = (value) => (value.match(/[\p{L}\p{N}'’·]+/gu) || ['']).reduce((a, b) => (b.length > a.length ? b : a));
const slabWord = (ctx) => upper(fill(ctx.style.wordText, ctx.values) || longWord(fill(ctx.style.titleText, ctx.values)) || longWord(fill(ctx.style.artistText, ctx.values)));
/** Una palabra estirada hasta llenar su bloque de w × hgt: letras como vigas. `up`: de pie, leída de abajo arriba. */
function slab(ctx, value, color, { x, y, w, h: hgt, up = false, most = 5 }) {
  const { style: s } = ctx;
  if (!value) return '';
  const font = [s.titleFont, s.titleWeight];
  const m = sizeOf(value, font);
  const [long, tall] = up ? [hgt, w] : [w, hgt];
  let sx = long / (m.l + m.r);
  let sy = tall / (m.up + m.down);
  sy = Math.min(sy, sx * most); // más alargada ya no se lee
  sx = Math.min(sx, sy * 2.2);
  const move = up ? `translate(${f(x)} ${f(y + hgt)}) rotate(-90)` : `translate(${f(x)} ${f(y)})`;
  return `<g transform="${move} scale(${f(sx * 100) / 100} ${f(sy * 100) / 100}) translate(${f(m.l * 100) / 100} ${f(m.up * 100) / 100})">${line(value, 0, 0, 1, font, color)}</g>`;
}
const brutalista = template({
  id: 'brutalist-2', category: 'Con letra', name: 'Brutalista',
  description: 'Una palabra del título estirada como una viga de hormigón y todo lo demás, pequeño y a un lado.',
  colors: [['bg', 'Fondo', '#DAD7D0'], ['ink', 'Negro', '#0A0A0A'], ['accent', 'Color de la portada', '#FF4A1C'], ['accentInk', 'Texto sobre el color', '#0A0A0A']],
  fonts: [['Palabra gigante', 'title', 'Archivo Black', 400, 30], ['Lista', 'list', 'Inter', 800, 8]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos'], ['wordText', 'Palabra gigante (vacía, la más larga del título)']],
  options: [{ key: 'slab', label: 'Ancho de la palabra en la portada', type: 'number', min: 30, max: 84, step: 1, unit: 'mm' }],
  defaults: { infoText: INFO, wordText: '', slab: 70 },
  textOn: [['ink', ['bg'], 4.5], ['accentInk', ['accent'], 4.5]],
  spine: (s) => ({ bg: s.ink, ink: s.bg }),
  presets: [
    { name: 'Naranja', style: {} },
    { name: 'Hormigón', style: { bg: '#C9C6BF', ink: '#111111', accent: '#C9C6BF', accentInk: '#111111' } },
    { name: 'Azul', style: { bg: '#F1F1EE', ink: '#0A0A0A', accent: '#2B3BFF', accentInk: '#FFFFFF' } },
    { name: 'Amarillo', style: { bg: '#EDEBE4', ink: '#101010', accent: '#F4F000', accentInk: '#101010' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const word = slabWord(ctx);
    const list = [s.listFont, s.listWeight];
    const [name, artist, info] = [s.titleText, s.artistText, s.infoText].map((v) => fill(v, values));
    const songs = (color) => rows(s, tracks, (t) => [num(t.number, { width: '1.7em', color: t.numberColor || color }), fitTitle(t), time(t)], { cols, up: bySongs(tracks, 1.7, 1.5, 1, 1), min: 1.25, max: bySongs(tracks, 2.2, 2, 2.4, 2), gap: '5mm', row: { color, letterSpacing: '-0.01em' } });
    if (isTray(ctx)) {
      // Un muro negro con la lista; la palabra, tumbada, aguanta todo por abajo.
      const tall = bySongs(tracks, 62, 48, 30, 20);
      const wall = w - (cols === 2 ? 28 : 34);
      return layer({ background: s.accent, overflow: 'hidden' },
        box({ right: 0, top: 0, width: mm(wall), height: mm(H - tall - 6), background: s.ink }),
        later(ctx, w, H, () => slab(ctx, word, s.accentInk, { x: 5, y: H - tall - 1, w: w - 10, h: tall - 4 })
          + block(name, list, s.accentInk, { x: 5, y: 6, w: w - wall - 7, h: 34, max: 9 * PT, lines: 9, lh: 1.05 })
          + block(artist, list, s.accentInk, { x: 5, y: H - tall - 27, w: w - wall - 7, h: 21, max: 7 * PT, lines: 7, lh: 1.1, valign: 'bottom' })),
        column({ right: '6mm', width: mm(wall - 12), top: '5.5mm', height: mm(H - tall - 15.5) }, songs(s.bg),
          small(s, info, 6, { color: s.bg, fontWeight: 400, marginTop: '2mm' }, 1, 4)));
    }
    // Dentro, la palabra pesa arriba y la lista cuelga de su mitad derecha.
    const tall = bySongs(tracks, 66, 52, 34, 20);
    const left = cols === 2 ? 5 : 35;
    const top = tall + (cols === 2 ? 17 : 10);
    return layer({ background: s.bg, overflow: 'hidden' },
      later(ctx, w, H, () => slab(ctx, word, s.ink, { x: 5, y: 5, w: w - 10, h: tall })
        + (cols === 2 ? block(name, list, s.ink, { x: 5, y: tall + 8, w: 66, h: 7, max: 8 * PT, lines: 2, lh: 1.1 }) + block(artist, list, s.ink, { x: 76, y: tall + 8, w: 39, h: 7, max: 8 * PT, lines: 3, lh: 1.1, align: 'right' })
          : block(name, list, s.ink, { x: 5, y: top + 1, w: 25, h: 26, max: 8 * PT, lines: 8, lh: 1.1 }) + block(artist, list, s.ink, { x: 5, y: H - 26, w: 25, h: 20.5, max: 7 * PT, lines: 6, lh: 1.15, valign: 'bottom' }))),
      column({ left: mm(left), right: '5mm', top: mm(top), bottom: '5.5mm' }, songs(s.ink),
        small(s, info, 6, { fontWeight: 400, marginTop: '2mm' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const list = [s.listFont, s.listWeight];
    const [name, artist] = [s.titleText, s.artistText].map((v) => fill(v, values));
    const free = 120 - s.slab - 15;
    return layer({ background: s.accent, overflow: 'hidden' },
      later(ctx, 120, 120, () => slab(ctx, slabWord(ctx), s.accentInk, { x: 115 - s.slab, y: 5, w: s.slab, h: 110, up: true, most: 6 })
        + block(name, list, s.accentInk, { x: 5, y: 5, w: free, h: 60, max: 13 * PT, lines: 12, lh: 1.02 })
        + block(artist, list, s.accentInk, { x: 5, y: 75, w: free, h: 40, max: 9 * PT, lines: 8, lh: 1.1, valign: 'bottom' })));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, values, tracks } = ctx;
    const list = [s.listFont, s.listWeight];
    const [name, artist] = [s.titleText, s.artistText].map((v) => fill(v, values));
    // Un corte recto junto al agujero: a la izquierda la viga; a la derecha, los datos.
    return layer({ background: s.ink },
      box({ left: 0, top: 0, bottom: 0, width: '38mm', background: s.accent }),
      later(ctx, 120, 120, () => slab(ctx, slabWord(ctx), s.accentInk, { x: 15, y: 27, w: 20, h: 66, up: true, most: 6 })
        + slab(ctx, String(tracks.length), s.bg, { x: 43, y: 11, w: 26, h: 24, most: 1.6 })
        + block(name, list, s.bg, { x: 43, y: 83, w: 47, h: 16, max: 17 * PT, lines: 4, lh: 1.02 })
        + block(artist, list, s.bg, { x: 43, y: 100.5, w: 32, h: 7, max: 7 * PT, lines: 2, lh: 1.1 })));
  },
  discText: (s) => ({ color: s.bg, band: s.ink }),
});

// ------------------------------------------------------------ Ficha técnica

/**
 * Radio (mm) al que llega la grabación de un CD a los `t` segundos: empieza en 25 mm y la espiral
 * avanza 1,6 µm por vuelta a 1,2 m/s, los valores nominales de la norma del CD de audio.
 */
const radius = (t) => Math.min(58, Math.sqrt(625 + (t * 1200 * 0.0016) / Math.PI));
/** [{ t, from, to, a, b }]: cada canción con su minuto de inicio y los dos radios de su corona. */
function layout(tracks) {
  let clock = 0;
  const total = tracks.reduce((a, t) => a + (t.seconds || 0), 0);
  const k = Math.min(1, 4300 / Math.max(1, total)); // más de 72 minutos caben con la espiral más apretada
  return tracks.map((t) => {
    const from = clock;
    clock += t.seconds || 0;
    return { t, from, to: clock, a: radius(from * k), b: radius(clock * k) };
  });
}
const clockOf = (v) => `${Math.floor(v / 60)}:${pad(Math.round(v) % 60)}`;
const dec = (v) => v.toFixed(1).replace('.', ',');
const DASH = 'stroke-dasharray="5 1 1 1"'; // línea de eje
const arrow = (x, y, a, color) => { const p = (r, k) => [x - Math.cos(a + k) * r, y - Math.sin(a + k) * r].map(f).join(' '); return `<path d="M${f(x)} ${f(y)}L${p(2.4, 0.17)}L${p(2.4, -0.17)}Z" fill="${col(color)}"/>`; };
/** Cota entre dos puntos, con su cifra en medio sobre el papel. */
function gauge(s, [x1, y1], [x2, y2], value, size = 2.5) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const font = [s.listFont, 500];
  const w = sizeOf(value, font).w * size + 1.6;
  const [cx, cy] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const turn = (a * 180) / Math.PI;
  return seg(x1, y1, x2, y2, s.accent, 0.25) + arrow(x2, y2, a, s.accent) + arrow(x1, y1, a + Math.PI, s.accent)
    + `<g transform="rotate(${f(turn)} ${f(cx)} ${f(cy)})">${rect(cx - w / 2, cy - size * 0.6, w, size * 1.2, s.bg)}${line(value, cx, cy + size * 0.35, size, font, s.accent, 'text-anchor="middle"')}</g>`;
}
/** El CD visto de frente, a escala `k`: una corona por canción, donde de verdad cae, y su número. */
function drawing(s, tracks, cx, cy, k, { from = -2.1, to = 2.1, size = 2.1, most = 99 } = {}) {
  const list = layout(tracks);
  const n = list.length;
  const tint = mix(s.bg, s.ink, 0.13);
  let out = '';
  list.forEach(({ a, b }, i) => {
    if (b - a < 0.02) return;
    if (i % 2 === 0) out += ring(cx, cy, ((a + b) / 2) * k, (b - a) * k, tint);
    out += ring(cx, cy, a * k, 0.25, s.ink);
  });
  const end = list.length ? list[n - 1].b : 25;
  out += ring(cx, cy, end * k, 0.5, s.accent) + ring(cx, cy, 25 * k, 0.5, s.ink);
  // Los números suben en espiral: cada uno, en su corona.
  const space = (Math.abs(to - from) * 30 * k) / 2.1;
  const every = [1, 5, 10].find((v) => space / Math.max(1, n / v) >= 1.55) || 99; // si no caben todos, de cinco en cinco
  const r = Math.min(size * 0.95, space / Math.max(1, n / every));
  const font = [s.listFont, 600];
  list.forEach(({ t, a, b }, i) => {
    if (t.number % every && i) return;
    const [x, y] = at(cx, cy, Math.min(most, ((a + b) / 2) * k), n > 1 ? from + ((to - from) * i) / (n - 1) : from * 0.4);
    out += circle(x, y, r, s.bg, `stroke="${col(s.ink)}" stroke-width="0.25"`) + line(t.number, x, y + r * 0.44, r * 1.22, font, s.ink, 'text-anchor="middle"');
  });
  return out;
}
/** Marco de plano: doble línea con las referencias de zona (1, 2, 3… y A, B, C…). */
function sheet(s, w, hgt, m = 4) {
  const [cols, lines] = [Math.round((w - 2 * m) / 28), Math.round((hgt - 2 * m) / 28)];
  const [x1, y1] = [w - m, hgt - m];
  const font = [s.listFont, 500];
  let out = `<rect x="${m + 3}" y="${m + 3}" width="${f(w - 2 * m - 6)}" height="${f(hgt - 2 * m - 6)}" fill="none" stroke="${col(s.ink)}" stroke-width="0.5"/>`
    + `<rect x="${m}" y="${m}" width="${f(w - 2 * m)}" height="${f(hgt - 2 * m)}" fill="none" stroke="${col(s.ink)}" stroke-width="0.25"/>`;
  const cell = (i, n, long) => m + ((i + 0.5) * long) / n;
  for (let i = 0; i < cols; i += 1) {
    const x = cell(i, cols, w - 2 * m);
    for (const y of [m + 1.5, y1 - 1.5]) out += line(i + 1, x, y + 0.75, 2.1, font, s.ink, 'text-anchor="middle"');
    if (i) { const c = m + (i * (w - 2 * m)) / cols; out += seg(c, m, c, m + 3, s.ink) + seg(c, y1 - 3, c, y1, s.ink); }
  }
  for (let i = 0; i < lines; i += 1) {
    const y = cell(i, lines, hgt - 2 * m);
    for (const x of [m + 1.5, x1 - 1.5]) out += line('ABCDEF'[i], x, y + 0.75, 2.1, font, s.ink, 'text-anchor="middle"');
    if (i) { const c = m + (i * (hgt - 2 * m)) / lines; out += seg(m, c, m + 3, c, s.ink) + seg(x1 - 3, c, x1, c, s.ink); }
  }
  return out;
}
/** Cajetín: casillas con rótulo y dato, a `w` mm de ancho. rows: [[alto, [[rótulo, valor, parte, cuerpo]]]]. Las vacías desaparecen. */
function stamp(s, x, y, w, lines) {
  const font = [s.titleFont, s.titleWeight];
  const height = lines.reduce((a, [tall, cells]) => a + (cells.some(([, v]) => v) ? tall : 0), 0);
  if (!height) return '';
  let out = rect(x, y, w, height, s.bg);
  let top = y;
  for (const [tall, cells] of lines) {
    const full = cells.filter(([, v]) => v);
    if (!full.length) continue;
    const all = full.reduce((a, c) => a + c[2], 0);
    let left = x;
    full.forEach(([label, value, part, size], i) => {
      const wide = (w * part) / all;
      if (i) out += seg(left, top, left, top + tall, s.ink, 0.25);
      const head = label ? 2.5 : 0;
      if (label) out += block(label, [s.listFont, 400], s.ink, { x: left + 1.5, y: top + 1.2, w: wide - 2.5, h: 2.3, max: 1.95, lines: 1 });
      out += block(value, font, s.ink, { x: left + 1.5, y: top + 1.6 + head, w: wide - 3, h: tall - 2.4 - head, max: size * PT, lines: 4, lh: 1.02, valign: 'middle' });
      left += wide;
    });
    top += tall;
    out += seg(x, top, x + w, top, s.ink, 0.25);
  }
  return out + `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(top - y)}" fill="none" stroke="${col(s.ink)}" stroke-width="0.5"/>`;
}
/** Tira de tiempo: el disco entero de izquierda a derecha, con un tramo por canción y los minutos debajo. */
function strip(s, tracks, x, y, w, tall) {
  const list = layout(tracks);
  const total = list.length ? list[list.length - 1].to : 0;
  if (!total) return '';
  const font = [s.listFont, 500];
  const tint = mix(s.bg, s.ink, 0.13);
  let out = '';
  let last = -9;
  list.forEach(({ t, from, to }, i) => {
    const [a, b] = [x + (from / total) * w, x + (to / total) * w];
    if (i % 2 === 0) out += rect(a, y, b - a, tall, tint);
    out += seg(a, y, a, y + tall, s.ink);
    const mid = (a + b) / 2;
    if (mid - last > 3.2) { out += line(t.number, mid, y + tall / 2 + 0.75, 2.1, font, s.ink, 'text-anchor="middle"'); last = mid; }
  });
  out += rect(x, y, w, tall, 'none', `stroke="${col(s.ink)}" stroke-width="0.4"`);
  const each = [1, 2, 5, 10, 20].find((v) => (v * 60 * w) / total > 9) || 30;
  for (let v = 0; v * 60 <= total; v += each) { const p = x + ((v * 60) / total) * w; out += seg(p, y + tall, p, y + tall + 1.6, s.accent) + line(`${v}′`, p, y + tall + 4, 2, font, s.accent, 'text-anchor="middle"'); }
  return out;
}
const ficha = template({
  id: 'b-ficha-2', category: 'Con letra', name: 'Ficha técnica',
  description: 'El plano del disco: cada canción, dibujada en el sitio que ocupa en el CD, con sus cotas y su tabla.',
  colors: [['bg', 'Papel', '#EEF0EC'], ['ink', 'Líneas y texto', '#17242E'], ['accent', 'Cotas', '#D6401C']],
  fonts: [['Rótulos', 'title', 'Barlow Condensed', 600, 18], ['Lista', 'list', 'IBM Plex Mono', 500, 7]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos'], ['titleLabel', 'Rótulo del título'], ['artistLabel', 'Rótulo del artista'], ['infoLabel', 'Rótulo de los datos'], ['dateLabel', 'Rótulo de la fecha'], ['numberLabel', 'Columna del número'], ['songLabel', 'Columna de la canción'], ['startLabel', 'Columna del inicio'], ['radiusLabel', 'Columna del radio'], ['timeLabel', 'Columna de la duración'], ['refText', 'Referencia'], ['refLabel', 'Rótulo de la referencia']],
  options: [{ key: 'showStart', label: 'Columna con el minuto de inicio', type: 'toggle' }, { key: 'showRadius', label: 'Columna con el radio en el disco', type: 'toggle' }],
  defaults: {
    infoText: '{pistas} canciones[ · {total}]', titleLabel: 'Título', artistLabel: 'Artista', infoLabel: 'Contenido', dateLabel: 'Fecha', refText: '{disco}', refLabel: 'Ref.',
    numberLabel: 'N.º', songLabel: 'Canción', startLabel: 'Inicio', radiusLabel: 'R (mm)', timeLabel: 'Dur.', showStart: true, showRadius: true,
  },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.ink }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Cianotipo', style: { bg: '#123F7A', ink: '#EAF2FF', accent: '#FFD24A' } },
    { name: 'Papel vegetal', style: { bg: '#EFE6CF', ink: '#2B2118', accent: '#1D5FA8' } },
    { name: 'Pizarra', style: { bg: '#1C2321', ink: '#E6EDE8', accent: '#FF8A5C' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const v = (key) => fill(s[key], values);
    const cols = colsFor(s, n);
    const tray = isTray(ctx);
    const wide = cols === 1;
    const known = tracks.every((t) => t.seconds); // sin todas las duraciones no hay inicio ni radio que dar
    const [start, rad] = [s.showStart && wide && known, s.showRadius && wide && known];
    const list = layout(tracks);
    const X = 7;
    const cell = (value, width, style = {}) => num(value, { width: `${width}em`, textAlign: 'right', ...style });
    const line_ = `0.25mm solid ${rgba(s.ink, 0.45)}`;
    const headRow = () => h('div', { style: { display: 'flex', gap: '0.6em', flex: 'none', fontFamily: fontStack(s.listFont), fontWeight: 400, fontSize: `${Math.min(6, s.listSize)}pt`, color: s.ink, borderBottom: `0.5mm solid ${s.ink}`, padding: '0.6mm 1.5mm', lineHeight: 1.2, whiteSpace: 'pre' } },
      num(v('numberLabel'), { width: `${wide ? 2.6 : 2.4}em` }), h('span', { text: v('songLabel'), style: { flex: '1 1 0', overflow: 'hidden' } }),
      start ? cell(v('startLabel'), 4.2) : null, rad ? cell(v('radiusLabel'), 4.6) : null, cell(v('timeLabel'), 3.4));
    const songs = rows(s, tracks, (t) => [
      num(pad(t.number), { width: '2.2em', color: t.numberColor || s.ink }), fitTitle(t),
      start ? cell(clockOf(list[t.index].from), 3.6) : null, rad ? cell(dec(list[t.index].a), 4, { color: s.accent }) : null, cell(t.duration, 3),
    ], { cols, up: bySongs(tracks, 1.4, 1.15, 1, 1), min: 1.3, max: bySongs(tracks, 2.4, 3, 3, 3), gap: 0, head: headRow, row: { borderBottom: line_, padding: '0 1.5mm' }, style: {} });
    const table = (style) => column({ borderTop: `0.5mm solid ${s.ink}`, ...style }, songs);
    if (tray) {
      // Atrás: la cinta de tiempo de lado a lado, la tabla y el cajetín en columna, a la derecha.
      const side = cols === 2 ? 0 : 38;
      const top = cols === 2 ? 38 : bySongs(tracks, 50, 34, 24, 24);
      const tall = bySongs(tracks, 24, 12, 8, 8);
      return layer({ background: s.bg },
        later(ctx, w, H, () => sheet(s, w, H) + strip(s, tracks, X + 5, X + 4, w - 2 * X - 10, tall)
          + (side ? seg(w - X - side, top, w - X - side, H - X, s.ink, 0.5) + seg(X, top, w - X, top, s.ink, 0.5)
            + stamp(s, w - X - side, top, side, [
              [bySongs(tracks, 24, 34, 38, 38), [[v('titleLabel'), v('titleText'), 1, 19]]], [bySongs(tracks, 14, 18, 20, 20), [[v('artistLabel'), v('artistText'), 1, 12]]],
              [11, [[v('infoLabel'), v('infoText'), 1, 9]]], [H - X - top - bySongs(tracks, 49, 63, 69, 69), [[v('dateLabel'), fill('{fecha}', values), 1, 9], [v('refLabel'), v('refText'), 1, 9]]],
            ])
            : stamp(s, X, 24, w - 2 * X, [[14, [[v('titleLabel'), v('titleText'), 4, 12], [v('artistLabel'), v('artistText'), 3, 9], [v('infoLabel'), v('infoText'), 2, 8], [v('dateLabel'), fill('{fecha}', values), 1, 8]]]]))),
        table({ left: mm(X), right: mm(X + side), top: mm(top), bottom: mm(X) }));
    }
    // Dentro: un cuarto del plano arriba, con el cajetín al lado, y debajo la tabla.
    const top = bySongs(tracks, 72, 58, 40, 36);
    const half = n > 18 ? 74 : 50;
    return layer({ background: s.bg },
      later(ctx, w, H, () => {
        const [cx, cy] = [w - X - 6, X + 4];
        const k = (top - X - 6) / 58;
        const end = list.length ? list[n - 1].b : 25;
        return `<svg x="${X}" y="${X}" width="${f(w - 2 * X)}" height="${f(top - X)}" viewBox="${X} ${X} ${f(w - 2 * X)} ${f(top - X)}">${ring(cx, cy, 60 * k, 0.5, s.ink)}${drawing(s, tracks, cx, cy, k, { from: -1.66, to: -3.0, size: 1.9 })}${ring(cx, cy, 7.5 * k, 0.5, s.ink)}
          ${seg(cx - 64 * k, cy, cx + 9, cy, s.ink, 0.25, DASH)}${seg(cx, cy - 9, cx, cy + 64 * k, s.ink, 0.25, DASH)}</svg>${gauge(s, at(cx, cy, 7.5 * k, -2.36), at(cx, cy, end * k, -2.36), `R ${dec(end)}`, 2.2)}`
          + sheet(s, w, H) + stamp(s, X, X, half, [
          [(top - X) * 0.42, [[v('titleLabel'), v('titleText'), 1, 18 * (n <= 6 ? 1.6 : 1)]]], [(top - X) * 0.31, [[v('artistLabel'), v('artistText'), 1, 11]]],
          [(top - X) * 0.27, [[v('infoLabel'), v('infoText'), 3, 8], [v('dateLabel'), fill('{fecha}', values), 1.4, 8], [v('refLabel'), v('refText'), 1.2, 8]]],
        ]);
      }),
      table({ left: mm(X), right: mm(X), top: mm(top), bottom: mm(X) }));
  },
  renderCover(ctx) {
    const { style: s, tracks, values } = ctx;
    const v = (key) => fill(s[key], values);
    return layer({ background: s.bg }, later(ctx, 120, 120, () => {
      // A escala 1:1, así que el disco no cabe entero: se ve lo que ocupa la grabación.
      const [cx, cy] = [77, 41];
      const list = layout(tracks);
      const end = list.length ? list[list.length - 1].b : 25;
      return `<svg x="7" y="7" width="106" height="106" viewBox="7 7 106 106">${ring(cx, cy, 60, 0.6, s.ink)}${ring(cx, cy, 59, 0.25, s.ink)}${drawing(s, tracks, cx, cy, 1, { from: -2.95, to: -0.85, size: 2.3 })}
        ${seg(cx - end, cy, cx - end, 76, s.accent)}${ring(cx, cy, 22.5, 0.25, s.ink)}${ring(cx, cy, 7.5, 0.6, s.ink)}${seg(0, cy, 120, cy, s.ink, 0.25, DASH)}${seg(cx, 0, cx, 120, s.ink, 0.25, DASH)}</svg>`
        + gauge(s, at(cx, cy, 7.5, -Math.PI * 0.25), at(cx, cy, 7.5, Math.PI * 0.75), '⌀ 15', 2.3) + gauge(s, [cx - end, 74.5], [cx, 74.5], `R ${dec(end)}`, 2.3)
        + sheet(s, 120, 120) + stamp(s, 7, 79, 106, [
        [22, [[v('titleLabel'), v('titleText'), 1, s.titleSize * 2.1]]],
        [12, [[v('artistLabel'), v('artistText'), 5, 13], [v('infoLabel'), v('infoText'), 4, 11], [v('dateLabel'), fill('{fecha}', values), 1.7, 11], [v('refLabel'), v('refText'), 1.5, 11]]],
      ]);
    }));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, tracks, values } = ctx;
    const v = (key) => fill(s[key], values);
    return layer({ background: s.bg }, later(ctx, 120, 120, () => {
      const list = layout(tracks);
      const end = list.length ? list[list.length - 1].b : 25;
      let ticks = '';
      for (let i = 0; i < 72; i += 1) { const a = (i * TAU) / 72; const [p, q] = [at(60, 60, 58.6, a), at(60, 60, i % 6 ? 57.8 : 57, a)]; ticks += seg(...p, ...q, s.ink, i % 6 ? 0.25 : 0.4); }
      return drawing(s, tracks, 60, 60, 1, { from: -1.9, to: 1.9, size: 2.3, most: 53 }) + ticks + ring(60, 60, 22.5, 0.25, s.ink)
        + seg(0, 60, 120, 60, s.ink, 0.25, DASH) + seg(60, 0, 60, 120, s.ink, 0.25, DASH)
        + gauge(s, at(60, 60, 25, 2.12), at(60, 60, end, 2.12), `R ${dec(end)}`, 2.3)
        + stamp(s, 33, 83, 54, [[12, [[v('titleLabel'), v('titleText'), 1, 17]]], [10, [[v('artistLabel'), v('artistText'), 3, 8.5], [v('infoLabel'), v('infoText'), 2.4, 7]]]]);
    }));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// ---------------------------------------------------------------- Editorial

const editorial = template({
  id: 'b-editorial-2', category: 'Con foto', name: 'Editorial',
  description: 'Un catálogo de exposición: la foto como lámina, un título en serif y los datos en los márgenes.',
  colors: [['bg', 'Papel', '#F4F1EA'], ['ink', 'Texto', '#1D1B18'], ['accent', 'Lámina sin foto', '#9E3B25']],
  fonts: [['Título', 'title', 'Cormorant Garamond', 500, 30], ['Lista', 'list', 'Cormorant Garamond', 600, 9.4], ['Notas al margen', 'note', 'Inter', 500, 6]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos'], ['captionText', 'Pie de foto'], ['folioText', 'Pie de página'], ['creditText', 'Créditos (contraportada)']],
  options: [photoControl('coverPhoto', 'Foto de la portada'), photoControl('innerPhoto', 'Foto del interior'), photoControl('backPhoto', 'Foto de la contraportada'), { key: 'italic', label: 'Título en cursiva', type: 'toggle' }],
  defaults: { infoText: INFO, captionText: '{artista}[, {titulo}][, {fecha}]', folioText: '{titulo}', creditText: '', coverPhoto: 'bg', innerPhoto: '1', backPhoto: '2', italic: false },
  decorations: [{ key: 'decoRules', label: 'Filetes' }],
  textOn: [['ink', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.ink }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Tela verde', style: { bg: '#24382F', ink: '#F1EBDC', accent: '#D8A24A' } },
    { name: 'Gris de galería', style: { bg: '#DADBD8', ink: '#15171A', accent: '#2F4B8F' } },
    { name: 'Rosa seco', style: { bg: '#EBCFC6', ink: '#33161A', accent: '#7A1F33' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const v = (key) => fill(s[key], values);
    const font = [s.titleFont, s.titleWeight, s.italic];
    const note = [s.noteFont, s.noteWeight];
    const M = s.noteSize * PT;
    const rule = (x, y, wide) => deco(s, 'decoRules', () => box({ left: mm(x), top: mm(y), width: mm(wide), height: '0.25mm', background: s.ink }));
    const songs = (min, max) => rows(s, tracks, (t) => [num(t.number, { width: '2.6em', fontFamily: fontStack(s.noteFont), fontWeight: s.noteWeight, fontSize: '0.66em', color: t.numberColor || s.ink }), fitTitle(t), time(t, { fontFamily: fontStack(s.noteFont), fontWeight: s.noteWeight, fontSize: '0.7em' })], { cols, up: bySongs(tracks, 2, 1.5, 1, 1), min, max, gap: '7mm', row: { alignItems: 'baseline', gap: '0.3em' } });
    if (isTray(ctx)) {
      // Atrás: lámina a sangre abajo a la izquierda, título de lado a lado y la lista a su derecha.
      const url = pic(ctx, s.backPhoto);
      const x = cols === 2 ? 36 : 54;
      const top = bySongs(tracks, 44, 38, 30, 24);
      const plate = cols === 2 ? 28 : 46;
      return layer({ background: s.bg, overflow: 'hidden' },
        set(ctx, v('titleText'), font, s.ink, { left: '7mm', top: '6mm' }, { w: w - 14, h: top - 10, max: s.titleSize * PT * bySongs(tracks, 2.3, 1.9, 1.35, 0.85), lines: 2, lh: 0.95, ls: -0.015 }),
        rule(7, top, w - 14),
        set(ctx, v('artistText'), note, s.ink, { left: '7mm', top: mm(top + 3) }, { w: plate - 9, h: 12, max: M * 1.15, lines: 4, lh: 1.3 }),
        url ? photo(url, { left: 0, bottom: 0, width: mm(plate), height: mm(H - top - 18) }) : later(ctx, plate, H - top - 18, (a, b) => plateArt(s, values, a, b), { left: 0, top: mm(top + 18) }),
        column({ left: mm(x), right: '7mm', top: mm(top + 2.2), bottom: '6mm' }, songs(1.2, 2.4),
          h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '6mm', flex: 'none', marginTop: '2.5mm' } },
            small(s, v('creditText'), s.noteSize, { fontFamily: fontStack(s.noteFont), fontWeight: s.noteWeight, flex: '1 1 0' }, 3, 9) || h('span'),
            small(s, v('infoText'), s.noteSize, { fontFamily: fontStack(s.noteFont), fontWeight: s.noteWeight, textAlign: 'right' }, 1, 4))));
    }
    // Dentro: una página de texto con el margen ancho, donde van la lámina y su pie.
    const x = cols === 2 ? 8 : 41;
    const url = pic(ctx, s.innerPhoto);
    const top = bySongs(tracks, 60, 46, 31, 27);
    return layer({ background: s.bg, overflow: 'hidden' },
      set(ctx, v('titleText'), font, s.ink, { left: '41mm', top: '8mm' }, { w: w - 49, h: top - 12, max: s.titleSize * PT * bySongs(tracks, 2, 1.6, 1, 0.75), lines: 4, lh: 0.95, ls: -0.01 }),
      set(ctx, v('artistText'), note, s.ink, { left: '8mm', top: '8.6mm' }, { w: 28, h: 12, max: M * 1.15, lines: 4, lh: 1.3 }),
      cols === 2 ? null : url ? photo(url, { left: '8mm', top: mm(top + 1.4), width: '27mm', height: '36mm' }) : later(ctx, 27, 36, (a, b) => plateArt(s, values, a, b), { left: '8mm', top: mm(top + 1.4) }),
      cols === 2 ? null : set(ctx, v('captionText'), note, s.ink, { left: '8mm', top: mm(top + 39.6) }, { w: 27, h: 14, max: M, lines: 5, lh: 1.35 }),
      column({ left: mm(x), right: '8mm', top: mm(top), bottom: '14mm' }, songs(1.2, 2.5)),
      rule(8, 109, 104),
      set(ctx, v('folioText'), note, s.ink, { left: '8mm', top: '111mm' }, { w: 52, h: 5, max: M, lines: 2, lh: 1.15 }),
      set(ctx, v('infoText'), note, s.ink, { left: '66mm', top: '111mm' }, { w: 46, h: 3, max: M, lines: 1, align: 'right' }));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const v = (key) => fill(s[key], values);
    const font = [s.titleFont, s.titleWeight, s.italic];
    const note = [s.noteFont, s.noteWeight];
    const M = s.noteSize * PT;
    const url = pic(ctx, s.coverPhoto);
    return layer({ background: s.bg, overflow: 'hidden' },
      url ? photo(url, { left: '41mm', top: 0, right: 0, height: '76mm' }) : later(ctx, 79, 76, (a, b) => plateArt(s, values, a, b), { left: '41mm' }),
      set(ctx, v('artistText'), note, s.ink, { left: '8mm', top: '8mm' }, { w: 28, h: 40, max: M * 1.5, lines: 8, lh: 1.25 }),
      set(ctx, v('captionText'), note, s.ink, { left: '8mm', top: '60mm' }, { w: 27, h: 16.2, max: M, lines: 6, lh: 1.35, valign: 'bottom' }),
      set(ctx, v('titleText'), font, s.ink, { left: '8mm', top: '81mm' }, { w: 104, h: 32, max: s.titleSize * PT * 2, lines: 3, lh: 0.88, indent: 33, ls: -0.02 }));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    const v = (key) => fill(s[key], values);
    const note = [s.noteFont, s.noteWeight];
    const M = s.noteSize * PT;
    const url = pic(ctx, s.coverPhoto);
    // La lámina entra por la derecha hasta el agujero; el título, solo, en el papel.
    return layer({ background: s.bg },
      url ? photo(url, { left: '60mm', top: 0, right: 0, height: '60mm' }) : later(ctx, 60, 60, (a, b) => plateArt(s, values, a, b), { left: '60mm' }),
      set(ctx, v('artistText'), note, s.ink, { left: '21mm', top: '25mm' }, { w: 30, h: 12, max: M * 1.25, lines: 4, lh: 1.3 }),
      set(ctx, v('titleText'), [s.titleFont, s.titleWeight, s.italic], s.ink, { left: '21mm', top: '82mm' }, { w: 76, h: 18, max: s.titleSize * PT * 0.95, lines: 3, lh: 0.9, ls: -0.01 }),
      set(ctx, v('infoText'), note, s.ink, { left: '60mm', top: '103.4mm' }, { w: 30, h: 3, max: M, lines: 1 }));
  },
  discText: (s) => ({ color: s.ink }),
});
/** Lámina sin foto: la inicial del título, enorme y cortada, en el color de la plantilla. */
function plateArt(s, values, w, hgt) {
  const font = [s.titleFont, s.titleWeight, true];
  const letter = longWord(fill(s.titleText, values) || fill(s.artistText, values)).slice(0, 1).toLocaleUpperCase('es');
  const paint = mix(s.accent, s.bg, contrastRatio(s.accent, s.bg) < 1.5 ? 0.5 : 0.82);
  const m = sizeOf(letter || 'O', font);
  const size = Math.max((hgt * 1.25) / m.up, (w * 0.8) / m.w);
  return rect(0, 0, w, hgt, s.accent) + (letter ? line(letter, w * 0.5 - (m.w * size) / 2, hgt * 0.5 + (m.up * size) / 2, size, font, paint) : '');
}

// ------------------------------------------------------- Recibo de compra

// Code 128 (ISO/IEC 15417): anchos de barra y hueco de cada símbolo, del 0 al 105, y el de parada.
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 '
  + '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 '
  + '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 '
  + '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
/** Módulos (1 barra, 0 hueco) de un texto en Code 128, juegos B y C. */
export function code128(value) {
  const symbols = [];
  let set_ = '';
  const use = (next) => { if (set_ !== next) symbols.push(set_ ? { B: 100, C: 99 }[next] : { B: 104, C: 105 }[next]); set_ = next; };
  for (let i = 0; i < value.length;) {
    const run = /^\d*/.exec(value.slice(i))[0].length;
    const edge = i === 0 || i + run === value.length;
    if (run >= (edge ? 4 : 6) || (set_ === 'C' && run >= 2)) {
      if (run % 2 && set_ !== 'C') { use('B'); symbols.push(value.charCodeAt(i) - 32); i += 1; }
      use('C');
      for (let k = Math.floor(run / 2); k > 0; k -= 1, i += 2) symbols.push(Number(value.slice(i, i + 2)));
    } else { use('B'); symbols.push(value.charCodeAt(i) - 32); i += 1; }
  }
  const check = symbols.reduce((sum, v, i) => sum + v * Math.max(1, i), 0) % 103;
  return [...symbols, check, 106].map((v) => [...C128[v]].map((x, i) => (i % 2 ? '0' : '1').repeat(Number(x))).join('')).join('');
}
const checkDigit = (d) => String((10 - ([...d.slice(0, 12)].reduce((a, x, i) => a + Number(x) * (i % 2 ? 3 : 1), 0) % 10)) % 10);
/** Los trece dígitos de un EAN-13, con su control, o '' si el texto no lo es. */
export function ean13(value) {
  const d = String(value).replace(/[\s-]/g, '');
  if (/^\d{12}$/.test(d)) return d + checkDigit(d);
  return /^\d{13}$/.test(d) && d[12] === checkDigit(d) ? d : '';
}
/** Módulos de un EAN-13 (ISO/IEC 15420). */
export function eanBars(d) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const not = (v) => [...v].map((x) => (x === '1' ? '0' : '1')).join('');
  const G = L.map((v) => [...not(v)].reverse().join(''));
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][d[0]];
  return `101${[...d.slice(1, 7)].map((x, i) => (parity[i] === 'L' ? L : G)[x]).join('')}01010${[...d.slice(7)].map((x) => not(L[x])).join('')}101`;
}
const MODULE = 0.25; // mm: más fina, ni la impresora ni el lector responden
/** El código que cabe en `room` mm: { bits, m (mm por módulo), quiet: [izquierda, derecha] en módulos, text } o null si no puede ser escaneable. */
export function scannable(s, values, room) {
  const raw = fill(s.codeText, values);
  const make = (bits, text, quiet, least = MODULE, cap = 99) => {
    const m = Math.min(Math.max(least, Number(s.codeModule) || 0.5), cap, room / (bits.length + quiet[0] + quiet[1]));
    return m >= least ? { bits, m, quiet, text } : null;
  };
  const d = s.codeFormat === 'ean13' ? ean13(raw) : '';
  if (d) { const out = make(eanBars(d), `${d[0]} ${d.slice(1, 7)} ${d.slice(7)}`, [11, 7], 0.264, 0.66); if (out) return out; }
  const plain = stripAccents(raw).replace(/[·–—]/g, '-').replace(/[^\x20-\x7E]/g, '').trim();
  return plain ? make(code128(plain), plain, [10, 10]) : null;
}
/** Barras de adorno: salen de las duraciones, cifra a cifra, así que cada disco tiene las suyas. [inicio, grosor] de 0 a 1. */
function trimBars(tracks, count) {
  const digits = (tracks.map((t) => t.seconds || 0).join('') || '0').repeat(count).slice(0, count);
  const list = [...digits].map((x, i) => [1 + (Number(x) % 4), 1 + ((Number(x) + i) % 3)]);
  const all = list.reduce((a, [b, g]) => a + b + g, 0);
  let x = 0;
  return list.map(([b, g]) => { const out = [x / all, b / all]; x += b + g; return out; });
}
/** El código en `w` mm de ancho y `tall` de alto. Un lector ve en rojo: si la tinta o el papel no valen, va en negro sobre blanco. */
function barcode(ctx, w, tall) {
  const { style: s, values, tracks } = ctx;
  const c = s.codeMode === 'deco' ? null : scannable(s, values, w);
  if (!c) return art(w, tall, trimBars(tracks, 46).map(([x, b]) => rect(x * w, 0, b * w, tall, s.ink)).join(''), { position: 'relative', flex: 'none' });
  const red = (hex) => hexToRgb(hex).r / 255;
  const fine = red(s.paper) - red(s.ink) > 0.5;
  const wide = c.m * (c.bits.length + c.quiet[0] + c.quiet[1]);
  const x0 = (w - wide) / 2;
  const label = s.codeLabel !== false ? 3.1 : 0;
  // Coordenadas sin redondear a la centésima: aquí el grosor es el dato.
  const bars = [...c.bits.matchAll(/1+/g)].map((m) => `<rect x="${(x0 + (c.quiet[0] + m.index) * c.m).toFixed(4)}" y="${fine ? 0 : 1}" width="${(m[0].length * c.m).toFixed(4)}" height="${f(tall - label - (fine ? 0 : 1))}"/>`).join('');
  return art(w, tall, (fine ? '' : rect(x0, 0, wide, tall, '#FFFFFF')) + `<g fill="${fine ? col(s.ink) : '#000000'}" shape-rendering="crispEdges">${bars}</g>`
    + (label ? line(c.text, w / 2, tall - 0.4, Math.min(2.5, (wide * 0.96) / (0.62 * c.text.length)), [s.listFont, 400], fine ? s.ink : '#000000', 'text-anchor="middle"') : ''), { position: 'relative', flex: 'none' });
}
/** Tira de papel cortada en picos por abajo. */
const paperStrip = (color, x, w, hgt, tooth = 3) => {
  const n = Math.round(w / tooth);
  const step = w / n;
  const edge = Array.from({ length: n }, (_, i) => `L${f(x + w - (i + 0.5) * step)} ${f(hgt)}L${f(x + w - (i + 1) * step)} ${f(hgt - step * 0.7)}`).join('');
  return `<path d="M${f(x)} 0H${f(x + w)}V${f(hgt - step * 0.7)}${edge}Z" fill="${col(color)}"/>`;
};
const cutLine = (s, space = '2mm') => h('div', { style: { borderTop: `0.35mm dashed ${s.ink}`, margin: `${space} 0`, flex: 'none' } });
const dots = (s) => h('span', { style: { flex: '1 1 0', minWidth: '0.8em', height: '0.35mm', background: `repeating-linear-gradient(90deg, ${s.ink} 0 0.35mm, transparent 0.35mm 1.4mm)`, opacity: 0.7 } });
/** Línea del recibo: rótulo a la izquierda, cifra a la derecha y puntos en medio. */
const bill = (s, label, value, size, style = {}) => (value ? h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '1ch', flex: 'none', color: s.ink, fontFamily: fontStack(s.listFont), fontWeight: 700, fontSize: `${size}pt`, lineHeight: 1.25, ...style } },
  h('span', { text: label, style: { flex: 'none' } }), dots(s), h('span', { text: value, style: { flex: 'none' } })) : null);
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
  const font = [s.titleFont, s.titleWeight];
  let best = null;
  for (let k = 1; k <= Math.min(words.length, 6); k += 1) {
    const lines = even(words, k, (v) => sizeOf(v, font).w).map((v) => {
      const m = sizeOf(v, font);
      const size = Math.min(w / (m.l + m.r), (hgt * tallest) / (m.up + m.down));
      return { v, m, size, up: (m.up + m.down) * size };
    });
    const space = gap * Math.max(...lines.map((l) => l.up));
    const high = lines.reduce((a, l) => a + l.up, 0) + space * (k - 1);
    const fit = Math.min(1, hgt / high);
    const ink = lines.reduce((a, l) => a + l.up * (l.m.l + l.m.r) * l.size, 0) * fit * fit;
    if (!best || ink > best.ink) best = { ink, lines, fit, space: space * fit, high: high * fit };
  }
  const tall = Math.min(stretch, hgt / best.high); // si sobra alto, la letra se estira un poco
  let y = 0;
  return `<g transform="translate(0 ${f(hgt)}) scale(1 ${f(tall)})">${best.lines.reverse().map(({ v, m, size, up }) => {
    const k = size * best.fit;
    const out = line(v, m.l * k, y - m.down * k, k, font, color);
    y -= up * best.fit + best.space;
    return out;
  }).join('')}</g>`;
}
const isScan = (s) => s.codeMode !== 'deco';
const recibo = template({
  id: 'ticket-2', category: 'Objetos', name: 'Recibo de compra',
  description: 'El disco como un recibo largo: título, canciones, total y un código de barras que se puede leer.',
  colors: [['paper', 'Papel', '#FAF8F2'], ['ink', 'Tinta', '#1C1B22'], ['back', 'Fondo', '#F2567C']],
  fonts: [['Título', 'title', 'Space Mono', 700, 20], ['Lista', 'list', 'Space Mono', 400, 7.6]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Línea de datos'], ['countText', 'Rótulo de las canciones'], ['totalText', 'Rótulo del total'], ['thanksText', 'Despedida']],
  options: [
    { key: 'codeMode', label: 'Código de barras', type: 'select', options: [{ value: 'scan', label: 'Escaneable' }, { value: 'deco', label: 'Decorativo (no se puede leer)' }] },
    { key: 'codeFormat', label: 'Formato del código', type: 'select', options: [{ value: 'code128', label: 'Code 128 (texto y números)' }, { value: 'ean13', label: 'EAN-13 (12 o 13 cifras)' }], when: isScan },
    { key: 'codeText', label: 'Contenido del código', type: 'text', maxLength: 60, when: isScan, help: 'Admite los campos {pistas}, {total}, {artista}, {titulo}, {disco} y {fecha}. Code 128 no lleva tildes ni eñes: se cambian por la letra sin signo. En EAN-13, la última cifra se calcula sola; si el número no es válido, se usa Code 128. Si el texto es tan largo que no se podría leer, el código pasa a ser decorativo.' },
    { key: 'codeModule', label: 'Grosor de la barra más fina', type: 'number', min: 0.25, max: 0.66, step: 0.01, unit: 'mm', when: isScan, help: 'Por debajo de 0,25 mm los lectores fallan. Se reduce sola si el código no cabe.' },
    { key: 'codeHeight', label: 'Altura del código', type: 'number', min: 6, max: 24, step: 0.5, unit: 'mm' },
    { key: 'codeLabel', label: 'Contenido escrito debajo del código', type: 'toggle', when: isScan },
  ],
  defaults: { infoText: '{fecha}[ · Nº {disco}]', countText: 'Canciones', totalText: 'Total', thanksText: '', codeMode: 'scan', codeFormat: 'code128', codeText: '{pistas}[ - {total}]', codeModule: 0.5, codeHeight: 13, codeLabel: true },
  decorations: [{ key: 'decoCode', label: 'Código de barras' }],
  textOn: [['ink', ['paper'], 4.5]],
  spine: (s) => ({ bg: s.back, ink: reads(s.back, 4.5, s.paper, s.ink) }),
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
    const name = fill(s.titleText, values);
    return layer({ background: s.back },
      art(w, H, paperStrip(s.paper, x, w - 2 * x, H - 4)),
      column({ left: mm(x + 6), right: mm(x + 6), top: '6mm', bottom: '9mm' },
        name ? coverTitle(upper(name), [s.titleFont, s.titleWeight, f(s.titleSize * (n <= 6 ? 1.5 : 1))], { color: s.ink, ...center, textWrap: 'balance', lineHeight: 1.05, letterSpacing: '-0.03em', flex: 'none' }, 2, bySongs(tracks, 26, 26, 14, 11)) : null,
        small(s, fill(s.artistText, values), n > 18 ? 7.5 : 9, { ...center, marginTop: '1mm' }, 2, 8),
        small(s, fill(s.infoText, values), 7, { ...center, fontWeight: 400 }, 1, 4),
        cutLine(s, n > 6 ? '1.6mm' : '2mm'),
        rows(s, tracks, (t) => [num(pad(t.number), { color: t.numberColor || s.ink }), ...(cols === 2 ? [fitTitle(t)] : [fitTitle(t, { flex: '0 1 auto' }), dots(s)]), time(t)], { cols, min: n > 6 ? 1.22 : 1.35, max: 3.1, gap: '5mm', row: { gap: '0.8em' } }),
        cutLine(s, n > 6 ? '1.6mm' : '2mm'),
        ...(n > 18 ? [h('div', { style: { display: 'flex', gap: '5mm', flex: 'none' } }, ...[[s.countText, String(n)], [s.totalText, values.total]].map(([a, b]) => bill(s, fill(a, values), b, 8, { flex: '1 1 0' })))]
          : [bill(s, fill(s.countText, values), String(n), 8), bill(s, fill(s.totalText, values), values.total, 11)]),
        deco(s, 'decoCode', () => { const el = barcode(ctx, w - 2 * x - 12, Math.min(s.codeHeight, bySongs(tracks, 24, 20, 10, 8))); el.style.marginTop = '1.6mm'; return el; }),
        small(s, fill(s.thanksText, values), 7, { ...center, marginTop: '1.5mm' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    return layer({ background: s.back },
      art(120, 120, paperStrip(s.paper, 11, 98, 113, 4.2)),
      column({ left: '18mm', right: '18mm', top: '8mm', bottom: '13mm' },
        small(s, fill(s.artistText, values), 11, {}, 2, 11),
        cutLine(s, '3mm'),
        h('div', { style: { flex: '1 1 0', position: 'relative', minHeight: 0 } }, later(ctx, 84, 60 - s.codeHeight, (a, b) => poster(s, upper(fill(s.titleText, values)), a, b, s.ink, { tallest: 1, gap: 0.14, stretch: 2.4 }), { bottom: 0, height: '100%' })),
        cutLine(s, '3mm'),
        bill(s, fill(s.countText, values), String(tracks.length), 10),
        bill(s, fill(s.totalText, values), values.total, 10),
        deco(s, 'decoCode', () => { const el = barcode(ctx, 84, s.codeHeight); el.style.marginTop = '3mm'; return el; })));
  },
  renderDisc({ style: s, tracks }) {
    // El código, enrollado: un tramo por canción, tan largo como ella, y dentro sus barras.
    const list = tracks.length ? tracks : [{ seconds: 1 }];
    const total = list.reduce((a, t) => a + (t.seconds || 60), 0);
    const wedge = (r0, r1, a0, a1) => { const p = (r, a) => at(60, 60, r, a).map(f).join(' '); const big = a1 - a0 > Math.PI ? 1 : 0; return `<path d="M${p(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${p(r0, a0)}Z" fill="${col(s.ink)}"/>`; };
    let a = 0;
    let out = '';
    for (const t of list) {
      const turn = ((t.seconds || 60) / total) * TAU;
      const gap = list.length > 1 ? Math.min(0.045, turn * 0.25) : 0;
      const count = Math.max(1, Math.round((turn - gap) / 0.085));
      const r = seeded(hashSeed(`${t.title}${t.seconds}`));
      const bars = Array.from({ length: count }, () => [1 + Math.floor(r() * 3), 1 + Math.floor(r() * 2.4)]);
      const all = bars.reduce((sum, [b, g]) => sum + b + g, 0) - bars[count - 1][1];
      let at_ = a;
      bars.forEach(([b, g], i) => { const k = (turn - gap) / all; out += wedge(25, i ? 44 : 46.5, at_, at_ + Math.min(b * k, 3)); at_ += (b + g) * k; });
      a += turn;
    }
    const hoop = (r) => ring(60, 60, r, 0.35, s.ink, 'stroke-dasharray="1.6 1.2"');
    return layer({ background: s.paper }, art(120, 120, out + hoop(22.6) + hoop(48.4)));
  },
  discText: (s) => ({ color: reads(s.back, 4.5, s.paper, s.ink), band: s.back }),
});

// ------------------------------------------------------------------ Vinilo

/** El reparto en dos caras: por duración (la mitad del tiempo), por número de canciones o sin caras. */
function sides(s, tracks) {
  if (s.sides === 'none' || tracks.length < 2) return [tracks];
  if (s.sides === 'half') return splitColumns(tracks, 2);
  const total = tracks.reduce((a, t) => a + (t.seconds || 180), 0);
  let sum = 0;
  let [cut, least] = [1, Infinity];
  tracks.slice(0, -1).forEach((t, i) => { sum += t.seconds || 180; const d = Math.abs(total / 2 - sum); if (d < least) [cut, least] = [i + 1, d]; });
  return [tracks.slice(0, cut), tracks.slice(cut)];
}
/**
 * Un vinilo de frente: surcos de hilo desigual (los pasajes fuertes se ven más), una separación
 * lisa entre canciones según lo que duran, la entrada, la salida en espiral y el reflejo de la luz.
 */
function record(s, tracks, { cx = 60, cy = 60, R = 58, label = 34, edge = R } = {}) {
  const base = s.vinyl;
  const to = luminance(base) > 0.35 ? '#000000' : '#FFFFFF';
  const k = R / 58;
  const [out, inn] = [R - 2.4 * k, label + 3.4 * k];
  const secs = (tracks.length ? tracks : [{}]).map((t) => t.seconds || 180);
  const total = secs.reduce((a, b) => a + b, 0);
  let sum = 0;
  const gaps = secs.slice(0, -1).map((x) => { sum += x; return out - ((out - inn) * sum) / total; });
  const wide = Math.min(0.95 * k, ((out - inn) / secs.length) * 0.42); // surco de separación
  const pitch = Math.max(0.3, 0.42 * k);
  const r = seeded(hashSeed(secs.join()));
  let grooves = '';
  let loud = 0.5;
  for (let q = out; q > inn; q -= pitch) {
    loud = Math.min(1, Math.max(0, loud + (r() - 0.5) * 0.5));
    if (!gaps.some((g) => Math.abs(g - q) < wide * 0.75)) grooves += ring(cx, cy, q, pitch * (0.35 + loud * 0.25), mix(base, to, 0.08 + loud * 0.13));
  }
  // El reflejo: cuñas finas una encima de otra, más juntas hacia el centro del brillo.
  const cone = (a, half) => { const p = (v) => at(cx, cy, edge * 1.5, v).map(f).join(' '); return `M${f(cx)} ${f(cy)}L${p(a - half)}L${p(a)}L${p(a + half)}Z`; };
  let shine = '';
  for (const [a, spread, power] of [[0.72, 0.52, 0.036], [0.72 + Math.PI, 0.52, 0.036], [2.45, 0.2, 0.02], [2.45 + Math.PI, 0.2, 0.02]]) for (let i = 1; i <= 9; i += 1) shine += `<path d="${cone(a, spread * (i / 9) ** 1.5)}" fill="${to}" fill-opacity="${power}"/>`;
  const id = `v${f(R)}-${f(label)}-${f(cx)}-${f(cy)}`.replace(/[^\w-]/g, '_');
  const spiral = Array.from({ length: 49 }, (_, i) => at(cx, cy, inn - (inn - label - 0.8 * k) * (i / 48), 1 + (i / 48) * TAU * 1.5));
  return `<defs><clipPath id="${id}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(edge)}"/></clipPath></defs><g clip-path="url(#${id})">${circle(cx, cy, edge, base)}${grooves}
    <path d="M${spiral.map((p) => p.map(f).join(' ')).join('L')}" fill="none" stroke="${mix(base, to, 0.22)}" stroke-width="${f(0.2 * Math.max(1, k))}"/>${shine}
    ${gaps.map((g) => ring(cx, cy, g, wide * 0.55, mix(base, to, 0.045))).join('')}${ring(cx, cy, R - 0.3 * k, 0.3, mix(base, to, 0.2))}</g>${circle(cx, cy, label, s.second)}${ring(cx, cy, label, 0.3, mix(base, '#000000', 0.4))}`;
}
const labelInk = (s) => reads(s.second, 4.5, s.ink, s.vinyl, s.bg);
const vinyl = template({
  id: 'vinyl-2', category: 'Objetos', name: 'Vinilo',
  description: 'Un LP completo: la portada con su foto, la funda interior con el agujero, el dorso con las dos caras y un CD que parece un vinilo.',
  colors: [['bg', 'Papel de las fundas', '#F1E9DA'], ['ink', 'Texto', '#231A15'], ['accent', 'Color de la funda', '#B93A1E'], ['second', 'Galleta', '#F0B24A'], ['vinyl', 'Vinilo', '#141313']],
  fonts: [['Título', 'title', 'Barlow Condensed', 700, 24], ['Lista', 'list', 'DM Sans', 500, 7.8]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos'], ['sideA', 'Primera cara'], ['sideB', 'Segunda cara'], ['cornerText', 'Referencia (esquina del dorso)'], ['notesText', 'Notas del dorso']],
  options: [
    { key: 'coverText', label: 'Texto de la portada', type: 'select', options: [{ value: 'top', label: 'Franja superior' }, { value: 'obi', label: 'Faja vertical' }, { value: 'none', label: 'Sin texto, solo la foto' }] },
    photoControl('coverPhoto', 'Foto de la portada'), photoControl('innerPhoto', 'Foto de la funda interior'), photoControl('backPhoto', 'Foto del dorso'),
    { key: 'sides', label: 'Caras', type: 'select', options: [{ value: 'time', label: 'Dos, con la misma duración' }, { value: 'half', label: 'Dos, con las mismas canciones' }, { value: 'none', label: 'Sin dividir' }] },
  ],
  defaults: { infoText: INFO, sideA: 'Cara A', sideB: 'Cara B', cornerText: '{disco}', notesText: '', coverText: 'top', coverPhoto: 'bg', innerPhoto: '1', backPhoto: '2', sides: 'time' },
  decorations: [{ key: 'decoDisc', label: 'Vinilo de la funda interior' }],
  textOn: [['ink', ['bg'], 4.5]],
  spine: (s) => ({ bg: s.accent, ink: reads(s.accent, 4.5, s.bg, s.ink) }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Azul noche', style: { bg: '#E8ECEC', ink: '#14233A', accent: '#1D4E89', second: '#E9C46A', vinyl: '#121416' } },
    { name: 'Vinilo rojo', style: { bg: '#F4EFE6', ink: '#1E1512', accent: '#1E1512', second: '#F4EFE6', vinyl: '#A3182A' } },
    { name: 'Botella', style: { bg: '#EFEBDC', ink: '#1C2B22', accent: '#1F4D3A', second: '#C9D3A8', vinyl: '#101512' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: H } = panelOf(ctx);
    const v = (key) => fill(s[key], values);
    const n = tracks.length;
    const parts = sides(s, tracks);
    const two = parts.length === 2;
    const cols = two ? parts : splitColumns(tracks, colsFor(s, n));
    const font = [s.titleFont, s.titleWeight];
    const bold = [s.listFont, 700];
    const names = [v('sideA'), v('sideB')];
    const big = bySongs(tracks, 1.7, 1.35, 1, 1);
    const side = (c) => (two && names[c] ? h('div', { text: names[c], style: { flex: 'none', fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: `${f(Math.min(12, s.listSize * 1.45))}pt`, lineHeight: 1.2, color: s.ink, borderBottom: `0.4mm solid ${s.ink}`, paddingBottom: '0.5mm', marginBottom: '0.6mm', whiteSpace: 'pre', overflow: 'hidden' } }) : h('span', { style: { flex: 'none' } }));
    const cells = (t) => [num(t.number, { width: '1.4em', color: t.numberColor || s.ink }), fitTitle(t), time(t)];
    if (isTray(ctx)) {
      // El dorso: cabecera de lado a lado, las caras en columnas y la foto pequeña con las notas.
      const url = pic(ctx, s.backPhoto);
      const pw = two && n < 3 ? 40 : bySongs(tracks, 66, 40, 34, 0);
      const top = bySongs(tracks, 40, 34, 27, 24);
      const corner = v('cornerText');
      return layer({ background: s.bg },
        set(ctx, v('titleText'), font, s.ink, { left: '7mm', top: '6mm' }, { w: corner ? 100 : 124, h: top - 13, max: s.titleSize * PT * bySongs(tracks, 2.3, 1.9, 1.25, 1), lines: 2, lh: 0.95 }),
        corner ? set(ctx, corner, bold, s.ink, { right: '7mm', top: '6mm' }, { w: 20, h: 4, max: 8 * PT, lines: 1, align: 'right' }) : null,
        set(ctx, v('artistText'), bold, s.ink, { left: '7mm', top: mm(top - 6) }, { w: 124, h: 4, max: 9 * PT, lines: 1 }),
        box({ left: '7mm', right: '7mm', top: mm(top), height: '0.8mm', background: s.ink }),
        pw && url ? photo(url, { left: '7mm', top: mm(top + 5), width: mm(pw - 5), height: mm(pw - 5) }) : pw ? later(ctx, pw - 5, pw - 5, (a) => record(s, tracks, { cx: a / 2, cy: a / 2, R: a / 2, label: a * 0.18 }) + circle(a / 2, a / 2, a * 0.02, s.bg), { left: '7mm', top: mm(top + 5) }) : null,
        pw ? set(ctx, v('notesText'), [s.listFont, 500], s.ink, { left: '7mm', top: mm(top + pw + 3) }, { w: pw - 5, h: H - top - pw - 16, max: 6.5 * PT, lines: 14, lh: 1.3 }) : null,
        column({ left: mm(7 + pw), right: '7mm', top: mm(top + 4), bottom: '12mm' }, rows(s, tracks, cells, { parts: cols, up: two && n < 3 ? 1.35 : big, max: bySongs(tracks, 3, 2.8, 3.1, 2.4), min: 1.25, gap: '5mm', head: side })),
        set(ctx, v('infoText'), bold, s.ink, { left: '7mm', bottom: '5.5mm' }, { w: 124, h: 3, max: 6.5 * PT, lines: 1 }));
    }
    // La funda interior: el agujero deja ver la galleta, que hace de título. La lista, debajo.
    const top = bySongs(tracks, 78, 66, 56, 42);
    const R = top * (n > 18 ? 0.42 : 0.35);
    const cy = top * 0.5;
    const url = pic(ctx, s.innerPhoto);
    const on = labelInk(s);
    const L = R * 0.8;
    return layer({ background: s.bg, overflow: 'hidden' },
      box({ left: 0, right: 0, top: 0, height: mm(top), background: s.accent }),
      url ? photo(url, { left: 0, right: 0, top: 0, height: mm(top) }) : null,
      deco(s, 'decoDisc', () => later(ctx, w, top, () => circle(w / 2, cy, R + 0.9, s.bg) + `<svg x="${f(w / 2 - R)}" y="${f(cy - R)}" width="${f(2 * R)}" height="${f(2 * R)}" viewBox="${f(w / 2 - R)} ${f(cy - R)} ${f(2 * R)} ${f(2 * R)}">${record(s, tracks, { cx: w / 2, cy, R: L * 2.6, label: L, edge: R })}</svg>`
        + circle(w / 2, cy, 1.3, s.vinyl)
        + block(v('titleText'), font, on, { x: w / 2 - L * 0.78, y: cy - L * 0.68, w: L * 1.56, h: L * 0.56, max: 20 * PT, lines: 4, lh: 0.98, align: 'center', valign: 'middle' })
        + block(v('artistText'), bold, on, { x: w / 2 - L * 0.72, y: cy + L * 0.2, w: L * 1.44, h: L * 0.46, max: 9 * PT, lines: 3, lh: 1.1, align: 'center', valign: 'middle' }))),
      column({ left: '7mm', right: '7mm', top: mm(top + 4), bottom: '5.5mm' },
        rows(s, tracks, cells, { parts: cols, up: big, max: bySongs(tracks, 3, 2.6, 2.4, 2.4), min: 1.2, gap: '6mm', head: side }),
        small(s, v('infoText'), 6, { marginTop: '1.6mm' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks } = ctx;
    const v = (key) => fill(s[key], values);
    const url = pic(ctx, s.coverPhoto);
    const on = reads(s.accent, 4.5, s.bg, s.ink);
    const font = [s.titleFont, s.titleWeight];
    const bold = [s.listFont, 700];
    // Sin foto, el propio disco, tan cerca que se sale de la funda.
    const back = url ? photo(url, { inset: 0 }) : later(ctx, 120, 120, () => record({ ...s, bg: s.accent }, tracks, { cx: 78, cy: 84, R: 88, label: 34 }) + circle(78, 84, 3, s.accent));
    const page = (...kids) => layer({ background: s.accent, overflow: 'hidden' }, back, ...kids);
    if (s.coverText === 'none') return page();
    if (s.coverText === 'obi') {
      return page(box({ left: 0, top: 0, bottom: 0, width: '27mm', background: s.accent }),
        later(ctx, 27, 120, () => `<g transform="translate(5 113) rotate(-90)">${block(v('titleText'), font, on, { w: 106, h: 11, max: 30 * PT, lines: 2, lh: 0.95 })}${block(v('artistText'), bold, on, { y: 13, w: 106, h: 5, max: 9 * PT, lines: 1 })}</g>`));
    }
    return page(box({ left: 0, right: 0, top: 0, height: '23mm', background: s.accent }),
      set(ctx, v('titleText'), font, on, { left: '6mm', top: '5.5mm' }, { w: 72, h: 13, max: 34 * PT, lines: 3, lh: 0.92, valign: 'middle' }),
      set(ctx, v('artistText'), bold, on, { right: '6mm', top: '5.5mm' }, { w: 32, h: 13, max: 9 * PT, lines: 4, lh: 1.15, align: 'right', valign: 'middle' }));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, tracks, values } = ctx;
    const v = (key) => fill(s[key], values);
    const on = labelInk(s);
    const font = [s.titleFont, s.titleWeight];
    const bold = [s.listFont, 700];
    // Con un agujero de 41 mm aún queda galleta de sobra: es grande, como la de un sencillo.
    return layer({ background: s.vinyl }, later(ctx, 120, 120, () => record(s, tracks, { R: 58.2, label: 37, edge: 86 })
      + block(v('titleText'), font, on, { x: 42, y: 27.4, w: 36, h: 10, max: 20 * PT, lines: 3, lh: 0.98, align: 'center', valign: 'middle' })
      + block(v('artistText'), bold, on, { x: 38, y: 82.5, w: 44, h: 6, max: 8.5 * PT, lines: 2, lh: 1.1, align: 'center', valign: 'middle' })
      + block(v('infoText'), bold, on, { x: 45, y: 90, w: 30, h: 3, max: 5.6 * PT, lines: 1, align: 'center' })
      + (() => { const p = sides(s, tracks); const span = (l) => (l?.length ? `${l[0].number}${l.length > 1 ? `–${l[l.length - 1].number}` : ''}` : ''); return p.length < 2 ? '' : seg(24.5, 60, 37, 60, on, 0.3) + seg(83, 60, 95.5, 60, on, 0.3)
        + block(v('sideA'), font, on, { x: 25, y: 54, w: 12.5, h: 5, max: 10 * PT, lines: 1, align: 'center', valign: 'bottom' })
        + block(v('sideB'), font, on, { x: 82.5, y: 54, w: 12.5, h: 5, max: 10 * PT, lines: 1, align: 'center', valign: 'bottom' })
        + block(span(p[0]), bold, on, { x: 25, y: 61.5, w: 12.5, h: 3.4, max: 7 * PT, lines: 1, align: 'center' }) + block(span(p[1]), bold, on, { x: 82.5, y: 61.5, w: 12.5, h: 3.4, max: 7 * PT, lines: 1, align: 'center' }); })()));
  },
  discText: (s) => ({ color: reads(s.vinyl, 4.5, s.second, s.bg) }),
});

// ----------------------------------------------------------------- Setlist

/** Ruido fijo de la mano: los mismos datos dan siempre la misma letra. De -1 a 1. */
const shaky = (key) => { const r = seeded(hashSeed(key)); return () => r() * 2 - 1; };
/** Un texto escrito a mano en SVG: cada letra con su giro, su altura y su tamaño, y el renglón algo torcido. */
function scrawl(value, x, y, size, font, color, { tilt = 0.7, spread = 1 } = {}) {
  const r = shaky(`${value}${f(x)}${f(y)}`);
  let left = x;
  let wave = 0;
  const body = [...value].map((ch, i, all) => {
    const w = (sizeOf(all.slice(0, i + 1).join(''), font).w - sizeOf(all.slice(0, i).join(''), font).w) * size;
    const [turn, dy, k] = [r() * 4.2 * spread, (wave = wave * 0.6 + r() * 0.022 * spread), 1 + r() * 0.05 * spread];
    const out = ch === ' ' ? '' : `<text transform="translate(${f(left + w / 2)} ${f(y + dy * size)}) rotate(${f(turn)}) scale(${f(k)} ${f(1 + r() * 0.06 * spread)})" ${face(font)} font-size="${f(size)}" text-anchor="middle" fill="${col(color)}">${esc(ch)}</text>`;
    left += w * (1 + r() * 0.03);
    return out;
  }).join('');
  return `<g transform="rotate(${f(r() * tilt)} ${f(x)} ${f(y)})">${body}</g>`;
}
/** Un bloque manuscrito: como `block`, pero letra a letra. */
function written(value, font, color, { x = 0, y = 0, align = 'left', valign = 'top', ...room }) {
  const c = compose(value, font, { ...room, w: room.w * 0.97 });
  if (!c) return { svg: '', rows: [], size: 0, high: 0 };
  const top = y + { top: 0, middle: (room.h - c.high) / 2, bottom: room.h - c.high }[valign];
  const at_ = c.rows.map((r, i) => ({ ...r, x: x + { left: 0, center: (room.w - r.w) / 2, right: room.w - r.w }[align], y: top + c.cap + i * c.step }));
  return { svg: at_.map((r) => scrawl(r.v, r.x, r.y, c.size, font, color)).join(''), rows: at_, size: c.size, high: c.high };
}
/** Trazo de rotulador: una línea temblona que engorda y adelgaza. */
function stroke(x1, y1, x2, y2, w, color, key = '', bow = 0) {
  const r = shaky(`${key}${f(x1)}${f(y1)}`);
  const n = 7;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k + r() * w * 0.32 + Math.sin(k * Math.PI) * bow, (w / 2) * (0.82 + r() * 0.2) * (i === n ? 0.6 : 1)]; });
  return `<path d="M${pts.map(([x, y, t]) => `${f(x)} ${f(y - t)}`).join('L')}L${pts.reverse().map(([x, y, t]) => `${f(x)} ${f(y + t)}`).join('L')}Z" fill="${col(color)}" stroke="${col(color)}" stroke-width="${f(w * 0.25)}" stroke-linejoin="round"/>`;
}
/** Las letras de una canción, cada una en su sitio torcido. Las palabras no se parten. `whole`: en listas largas basta con mover las palabras. */
function handTitle(t, style, whole = false) {
  const el = fitTitle(t, style);
  const r = shaky(`${t.title}${t.number}`);
  el.replaceChildren(...t.title.split(/(\s+)/).filter(Boolean).map((word) => (/^\s/.test(word) ? document.createTextNode(' ')
    : h('span', { style: { display: 'inline-block', whiteSpace: 'nowrap', transform: `translateY(${f(r() * 0.035)}em) rotate(${f(r() * 0.8)}deg)` } },
      ...(whole ? [word] : [...word].map((ch) => h('span', { text: ch, style: { display: 'inline-block', transform: `translateY(${f(r() * 0.035)}em) rotate(${f(r() * 4)}deg) scale(${f(1 + r() * 0.05)}, ${f(1 + r() * 0.07)})` } })))))));
  return el;
}
/** «3, 7-9» → las canciones 3, 7, 8 y 9. */
const numbers = (text) => new Set((String(text || '').match(/\d+(\s*-\s*\d+)?/g) || []).flatMap((x) => { const [a, b = a] = x.split('-').map(Number); return Array.from({ length: Math.min(99, Math.max(0, b - a) + 1) }, (_, i) => a + i); }));
/** «3: acústica», una por línea → Map(3 → 'acústica'). */
const notesOf = (text) => new Map(String(text || '').split('\n').map((x) => /^\s*(\d+)\s*[:.\-–)]\s*(.+)$/.exec(x)).filter(Boolean).map((m) => [Number(m[1]), m[2].trim()]));
/** Dibujo estirado sobre un texto: tachón o cerco. */
const overlay = (body, inset) => { const el = box({ inset, pointerEvents: 'none' }); el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20" preserveAspectRatio="none" style="display:block;width:100%;height:100%;overflow:visible">${body}</svg>`; return el; };
const pathOver = (d, color, w) => `<path d="${d}" fill="none" stroke="${col(color)}" stroke-width="${w}mm" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;

/** Tablas del escenario con sus juntas. */
function stage(s, w, hh) {
  let b = '';
  for (let i = 0; i * 17 < hh; i += 1) b += rect(0, i * 17, w, 0.7, s.plank) + rect((i * 53) % w, i * 17, 0.7, 17, s.plank);
  return b;
}
/** Trozo de cinta americana con los cortes en diente y las arrugas del tejido. */
function gaffer(s, x, y, w, hh, deg) {
  const k = 6;
  const r = shaky(`${x}${y}`);
  const side = (x0, dir) => Array.from({ length: k * 2 + 1 }, (_, i) => [x0 + (i % 2 ? dir * (0.6 + Math.abs(r()) * 0.5) : 0), y + (hh * i) / (k * 2)]);
  const pts = [...side(x, 1), ...side(x + w, 1).reverse()];
  const weave = mix(s.tape, luminance(s.tape) > 0.4 ? '#000000' : '#FFFFFF', 0.12);
  return `<g transform="rotate(${deg} ${f(x + w / 2)} ${f(y + hh / 2)})"><path d="M${pts.map((p) => p.map(f).join(' ')).join('L')}Z" fill="${col(s.tape)}"/>${[0.25, 0.5, 0.75].map((q) => seg(x + 1.4, y + hh * q, x + w - 0.4, y + hh * q + r() * 0.2, weave, 0.25)).join('')}</g>`;
}
/** La hoja: papel, renglones cada `step` mm con el primero en `from`, margen y los dos dobleces de llevarla en el bolsillo. */
function leaf(s, w, hh, step, from, margin) {
  let b = rect(0, 0, w, hh, s.paper);
  if (s.decoRules !== false && step) for (let y = from; y < hh - 1; y += step) b += seg(0, y, w, y, s.rule, 0.3);
  if (s.decoRules !== false && margin) b += seg(margin, 0, margin, hh, s.accent, 0.35);
  return b;
}
const setlist = template({
  id: 'setlist-2', category: 'Objetos', name: 'Setlist',
  description: 'La hoja del repertorio escrita a rotulador, con sus anotaciones, pegada al escenario con cinta.',
  colors: [['bg', 'Escenario', '#26221F'], ['plank', 'Juntas de las tablas', '#141110'], ['paper', 'Papel', '#F7F4EA'], ['ink', 'Rotulador', '#17171A'], ['accent', 'Segundo rotulador', '#CC2A22'], ['rule', 'Renglones', '#B4C6DD'], ['tape', 'Cinta', '#B9BBBC']],
  fonts: [['Rotulador', 'title', 'Permanent Marker', 400, 22], ['Lista', 'list', 'Permanent Marker', 400, 8.6], ['Anotaciones', 'note', 'Caveat', 700, 10]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['gigText', 'Nombre del concierto'], ['venueText', 'Sala o ciudad'], ['dateText', 'Fecha del concierto']],
  options: [
    { key: 'songNotes', label: 'Anotaciones junto a las canciones', type: 'textarea', help: 'Una por línea, con el número de la canción: «3: acústica».' },
    { key: 'strikes', label: 'Canciones tachadas', type: 'text', help: 'Números separados por comas: «3, 7-9».' },
    { key: 'rounds', label: 'Canciones rodeadas', type: 'text', help: 'Números separados por comas. Escribe un 0 para no rodear ninguna; vacío, se rodea la más larga.' },
    { key: 'sheetNote', label: 'Nota al margen (portada)', type: 'text' },
  ],
  defaults: { infoText: '{pistas} canciones[ · {total}]', gigText: '', venueText: '', dateText: '{fecha}', songNotes: '', strikes: '', rounds: '', sheetNote: '' },
  decorations: [{ key: 'decoRules', label: 'Renglones y margen' }, { key: 'decoTape', label: 'Cinta americana' }, { key: 'decoMarks', label: 'Subrayados y marcas' }, { key: 'decoStage', label: 'Tablas del escenario' }],
  textOn: [['ink', ['paper'], 4.5], ['accent', ['paper'], 4]],
  spine: (s) => ({ bg: s.bg, ink: s.paper }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Rotulador azul', style: { ink: '#1C3C94', accent: '#17171A', rule: '#CFCBC0', tape: '#1D1D1F', bg: '#6B4A33', plank: '#4A3222' } },
    { name: 'Hoja amarilla', style: { paper: '#FBE58A', rule: '#C9BE86', accent: '#B0241F', tape: '#E9E9E6', bg: '#232C38', plank: '#141A22' } },
    { name: 'Cartón', style: { paper: '#D9BD93', rule: '#B99A6E', accent: '#8E1F1A', tape: '#1F1D1C', bg: '#3D3B38', plank: '#262422' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: hh } = panelOf(ctx);
    const v = (key) => fill(s[key], values);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const marker = [s.titleFont, s.titleWeight];
    const tray = isTray(ctx);
    const [L, T] = tray ? [5, 4.5] : [6, 5.5];
    const [pw, ph] = [w - 2 * L, hh - 2 * T];
    const tall = bySongs(tracks, 38, 23, 15, 11);
    const gig = [v('gigText'), v('venueText'), v('dateText')].filter(Boolean).join(' · ');
    const second = gig ? 5.4 : 0;
    const from = 5 + tall + 6 + second + 1.5;
    const notes = notesOf(s.songNotes);
    const out = numbers(s.strikes);
    const longest = tracks.reduce((a, t) => (t.seconds > (a?.seconds || 0) ? t : a), null);
    const round = String(s.rounds || '').trim() ? numbers(s.rounds) : new Set(n > 2 && longest ? [longest.number] : []);
    const marks = s.decoMarks !== false;
    const ruled = s.decoRules === false ? {} : { backgroundImage: `linear-gradient(${s.rule}, ${s.rule})`, backgroundPosition: '0 calc(100% - 0.2em)', backgroundSize: '100% 0.3mm', backgroundRepeat: 'no-repeat' };
    const cells = (t) => {
      const r = shaky(`fila${t.number}${t.title}`);
      const note = notes.get(t.number);
      return [
        num(t.number, { width: '6mm', textAlign: 'right', color: t.numberColor || s.accent, lineHeight: 1.3, transform: `rotate(${f(r() * 5)}deg) translateY(${f(r() * 0.05)}em)` }),
        h('div', { style: { flex: note ? '0 1 auto' : '1 1 auto', minWidth: 0, display: 'flex', transform: `translate(${f(r() * 0.5 + 0.4)}mm, 0) rotate(${f(r() * 0.35)}deg)`, transformOrigin: '0 100%' } },
          h('div', { style: { position: 'relative', minWidth: 0, flex: '0 1 auto', display: 'flex' } }, handTitle(t, { flex: '0 1 auto', padding: '0 0.12em' }, n > 18),
            marks && out.has(t.number) ? deco(s, 'decoMarks', () => overlay(pathOver(`M-1 ${f(11 + r())}L30 ${f(9.6 + r())}L64 ${f(11 + r())}L101 ${f(9 + r())}M4 ${f(13 + r())}L52 ${f(12 + r())}L97 ${f(12.6 + r())}`, s.accent, 0.5), '0')) : null,
            marks && round.has(t.number) ? deco(s, 'decoMarks', () => overlay(pathOver('M88 2.4C62 -1.4 20 -1 4 4.6C-4 8.4 -2 15.6 10 18.4C38 22 82 21.6 97 15.4C105 10.6 98 3.4 78 0.8', s.accent, 0.42), '-0.02em -0.5em -0.02em -0.35em')) : null)),
        note ? h('span', { text: note, style: { flex: '1 1 0', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', marginLeft: '0.6em', color: s.accent, fontFamily: fontStack(s.noteFont), fontWeight: s.noteWeight, fontSize: `${f(s.noteSize / s.listSize)}em`, lineHeight: 1 } }) : null,
        time(t, { lineHeight: 1.3, transform: `rotate(${f(r() * 2)}deg) translateY(${f(r() * 0.05)}em)` }),
      ];
    };
    const songs = rows(s, tracks, cells, { cols, min: 1.24, max: 2, gap: '6mm', row: { alignItems: 'flex-end', gap: '2.2mm', ...ruled } });
    const info = v('infoText');
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoStage', () => art(w, hh, stage(s, w, hh))),
      box({ left: mm(L), top: mm(T), width: mm(pw), height: mm(ph), transform: `rotate(${tray ? 0.5 : -0.8}deg)` },
        art(pw, ph, leaf(s, pw, ph, 0, 0, cols === 2 ? 0 : 11)),
        // Con la cinta en las esquinas, el título empieza más adentro.
        later(ctx, pw, ph, () => {
          const t = written(v('titleText'), marker, s.ink, { x: 14, y: 5, w: pw - 30, h: tall, max: s.titleSize * PT * bySongs(tracks, 3.4, 1.9, 1, 0.8), lines: 2, lh: 1.08, valign: 'bottom' });
          const last = t.rows[t.rows.length - 1];
          return t.svg + (marks && last ? stroke(last.x, last.y + Math.min(1.7, t.size * 0.24), last.x + last.w * 1.02, last.y + Math.min(1.1, t.size * 0.17), 0.6, s.accent, 'sub') : '')
            + written(v('artistText'), marker, s.accent, { x: 14, y: 5 + tall + 2.6, w: pw - 28, h: 4.4, max: 10 * PT, lines: 1 }).svg
            + written(gig, marker, s.ink, { x: 14, y: 5 + tall + 8, w: pw - 28, h: 3.6, max: 7.5 * PT, lines: 1 }).svg
            + written(info, marker, s.accent, { x: pw / 2, y: ph - 6.8, w: pw / 2 - 6, h: 3.6, max: 7.2 * PT, lines: 1, align: 'right' }).svg;
        }),
        column({ left: '3mm', right: '6mm', top: mm(from), bottom: mm(info ? 8 : 4) }, songs)),
      deco(s, 'decoTape', () => art(w, hh, gaffer(s, -5, 1.5, 19, 8, -40) + gaffer(s, w - 14, 1.5, 19, 8, 40))));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const v = (key) => fill(s[key], values);
    const marker = [s.titleFont, s.titleWeight];
    const gig = [v('gigText'), v('venueText'), v('dateText')].filter(Boolean);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoStage', () => art(120, 120, stage(s, 120, 120))),
      later(ctx, 102, 106, (w, hh) => {
        const lh = 1.16;
        const foot = gig.length ? gig : [v('infoText')].filter(Boolean);
        const t = written(v('titleText'), marker, s.ink, { x: 18, y: 24, w: 78, h: 69 - foot.length * 5, max: s.titleSize * PT * 5, lines: 5, lh });
        const last = t.rows[t.rows.length - 1];
        const step = t.size ? t.size * lh * (t.size > 14 ? 0.5 : 1) : 8;
        const base = last ? last.y + t.size * 0.04 : 30; // los renglones, al pie de la letra
        const mark = last && s.decoMarks !== false ? stroke(last.x, last.y + t.size * 0.2, last.x + last.w, last.y + t.size * 0.13, Math.max(0.8, t.size * 0.055), s.accent, 'a') + stroke(last.x + last.w * 0.22, last.y + t.size * 0.31, last.x + last.w * 0.94, last.y + t.size * 0.25, Math.max(0.7, t.size * 0.045), s.accent, 'b') : '';
        return leaf(s, w, hh, step, base - Math.floor(base / step) * step, 14) + written(v('artistText'), marker, s.accent, { x: 18, y: 10, w: 70, h: 10, max: 19 * PT, lines: 2, lh: 1.05 }).svg + mark + t.svg
          + foot.map((x, i) => written(x, marker, s.accent, { x: 36, y: hh - 5 - (foot.length - i) * 5, w: 60, h: 4.6, max: 10 * PT, lines: 1, align: 'right' }).svg).join('')
          + (v('sheetNote') ? `<g transform="rotate(-5 18 ${hh - 8})">${block(v('sheetNote'), [s.noteFont, s.noteWeight], s.ink, { x: 17, y: hh - 18, w: 32, h: 13, max: s.noteSize * 1.4 * PT, lines: 3, lh: 0.95, valign: 'bottom' })}</g>` : '');
      }, { left: '9mm', top: '8mm', transform: 'rotate(-2.6deg)' }),
      deco(s, 'decoTape', () => art(120, 120, gaffer(s, -5, 6, 27, 10.5, -42) + gaffer(s, 97, 1, 27, 10.5, 40) + gaffer(s, 96, 106, 28, 10.5, -44))));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, values } = ctx;
    const v = (key) => fill(s[key], values);
    const marker = [s.titleFont, s.titleWeight];
    // La misma hoja, recortada en redondo y escrita alrededor del agujero.
    return layer({ background: s.paper, overflow: 'hidden' },
      later(ctx, 120, 120, () => {
        const t = written(v('titleText'), marker, s.ink, { x: 25, y: 17, w: 70, h: 20, max: s.titleSize * PT * 1.5, lines: 2, lh: 1.08, align: 'center', valign: 'middle' });
        const last = t.rows[t.rows.length - 1];
        const gig = [v('gigText'), v('venueText'), v('dateText')].filter(Boolean).join(' · ');
        return leaf(s, 120, 120, 6.2, 3.4, 0) + (s.decoRules === false ? '' : seg(13.5, 0, 13.5, 120, s.accent, 0.35)) + t.svg
          + (last && s.decoMarks !== false ? stroke(last.x, last.y + t.size * 0.24, last.x + last.w, last.y + t.size * 0.17, 0.7, s.accent, 'd') : '')
          + written(v('artistText'), marker, s.accent, { x: 24, y: 83.5, w: 72, h: 8, max: 15 * PT, lines: 2, lh: 1.05, align: 'center' }).svg
          + written(v('infoText'), marker, s.ink, { x: 28, y: 93.5, w: 64, h: 4.4, max: 9 * PT, lines: 1, align: 'center' }).svg
          + written(gig, marker, s.ink, { x: 33, y: 101, w: 54, h: 4, max: 8 * PT, lines: 1, align: 'center' }).svg;
      }),
      deco(s, 'decoTape', () => art(120, 120, gaffer(s, 101, 46, 24, 12, 78))));
  },
  discText: (s) => ({ color: s.ink, band: s.paper }),
});

// --------------------------------------------------------- Panel de salidas

/** El fondo de una casilla: dos lamas con la bisagra a los lados. Se repite tantas veces como letras. */
const flapTile = (s, front = false) => {
  const cut = `<rect x="0" y="9.7" width="10" height=".6" fill="${col(s.bg)}"/>`;
  if (front) return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 20" width="50" height="100" preserveAspectRatio="none">${cut}</svg>`);
  const low = mix(s.shade, luminance(s.shade) > 0.4 ? '#000000' : '#FFFFFF', 0.07);
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 20" width="50" height="100" preserveAspectRatio="none"><path d="M.4 9.8V2Q.4 .8 1.4 .8H8.6Q9.6 .8 9.6 2V9.8Z" fill="${col(s.shade)}"/><path d="M.4 10.2V18Q.4 19.2 1.4 19.2H8.6Q9.6 19.2 9.6 18V10.2Z" fill="${low}"/></svg>`);
};
/** Una casilla suelta con su letra, en SVG. */
function flap(s, x, y, w, hgt, ch = ' ', color = s.ink) {
  const g = Math.min(0.5, w * 0.045);
  const [a, b, r, mid] = [x + g, y + g, Math.min(1, w * 0.09), y + hgt / 2];
  const low = mix(s.shade, luminance(s.shade) > 0.4 ? '#000000' : '#FFFFFF', 0.07);
  const slit = Math.max(0.25, hgt * 0.026);
  const pin = hgt * 0.1;
  const font = [s.titleFont, s.titleWeight];
  let type = '';
  if (ch !== ' ') {
    const cap = sizeOf('H', font).up;
    const m = sizeOf(ch, font);
    const size = Math.min((hgt * 0.62) / cap, (w * 0.8) / m.w);
    type = line(ch, x + w / 2, mid + (cap * size) / 2, size, font, color, 'text-anchor="middle"');
  }
  return rect(a, b, w - 2 * g, hgt - 2 * g, low, `rx="${f(r)}"`) + `<path d="M${f(a)} ${f(mid)}V${f(b + r)}q0 ${f(-r)} ${f(r)} ${f(-r)}H${f(x + w - g - r)}q${f(r)} 0 ${f(r)} ${f(r)}V${f(mid)}Z" fill="${col(s.shade)}"/>${type}`
    + rect(x, mid - slit / 2, w, slit, s.bg) + rect(a, mid - pin / 2, w * 0.045, pin, s.bg) + rect(x + w - g - w * 0.045, mid - pin / 2, w * 0.045, pin, s.bg);
}
/** Palabras en líneas de `max` letras (o de las que diga `max(línea)`), sin partir ninguna. null si no caben. */
function wrap(value, max) {
  const room = typeof max === 'function' ? max : () => max;
  const out = [];
  for (const w of value.split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last !== undefined && [...last].length + 1 + [...w].length <= room(out.length - 1)) { out[out.length - 1] = `${last} ${w}`; continue; }
    if ([...w].length > room(out.length)) return null;
    out.push(w);
  }
  return out;
}
const salidas = template({
  id: 'x-salidas-2', category: 'Objetos', name: 'Panel de salidas',
  description: 'Un panel de lamas de estación: cada canción, con el minuto del disco en el que sale.',
  colors: [['bg', 'Fondo', '#0B0C0E'], ['shade', 'Lamas', '#23262B'], ['ink', 'Letras', '#FFFFFF'], ['accent', 'Rótulos y minutos', '#FFC928']],
  fonts: [['Lamas grandes', 'title', 'Barlow Condensed', 600, 14], ['Lista', 'list', 'JetBrains Mono', 700, 7.4]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['boardText', 'Rótulo del panel'], ['timeText', 'Columna del minuto o la hora'], ['songText', 'Columna de la canción'], ['longText', 'Columna de la duración'], ['extraText', 'Columna extra: rótulo'], ['unitMany', 'CD: rótulo de las canciones'], ['unitOne', 'CD: rótulo con una sola canción'], ['unitTime', 'CD: rótulo de la duración']],
  options: [
    { key: 'clock', label: 'Primera columna', type: 'select', options: [{ value: 'track', label: 'Número de la canción' }, { value: 'disc', label: 'Minuto del disco en el que empieza' }, { value: 'hour', label: 'Hora, desde la que elijas' }] },
    { key: 'startText', label: 'Hora de la primera canción (hh:mm)', type: 'text', maxLength: 5, when: (s) => s.clock === 'hour' },
    { key: 'extraList', label: 'Columna extra: datos', type: 'textarea', help: 'Una línea por canción, en su orden, de seis letras como mucho. Vacía, la columna no sale.' },
  ],
  defaults: { infoText: INFO, boardText: 'Salidas', timeText: 'Min.', songText: 'Canción', longText: 'Dura', extraText: '', extraList: '', clock: 'disc', startText: '21:00', unitMany: 'Canciones', unitOne: 'Canción', unitTime: 'Minutos' },
  decorations: [{ key: 'decoBlank', label: 'Líneas vacías del panel' }],
  textOn: [['ink', ['shade', 'bg'], 4.5], ['accent', ['bg', 'shade'], 4.5]],
  spine: (s) => ({ bg: s.bg, ink: s.accent }),
  presets: [
    { name: 'Original', style: {} },
    { name: 'Todo amarillo', style: { bg: '#101114', shade: '#26282C', ink: '#FFD53D', accent: '#FFFFFF' } },
    { name: 'Azul de estación', style: { bg: '#0A2A66', shade: '#163E8C', ink: '#FFFFFF', accent: '#FFD53D' } },
    { name: 'Claro', style: { bg: '#D9D4C7', shade: '#FBFAF5', ink: '#17181A', accent: '#A02C17' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const v = (key) => fill(s[key], values);
    const n = tracks.length;
    const cols = colsFor(s, n);
    const EM = cols === 2 ? 0.68 : 0.76; // ancho de una casilla de la lista, en em: 0,6 de la letra y la separación
    const tray = isTray(ctx);
    const start = layout(tracks).map((x) => x.from);
    const [hh, mi] = (v('startText').match(/(\d{1,2}):(\d{2})/) || [0, 21, 0]).slice(1).map(Number);
    // Si falta alguna duración no se sabe cuándo empieza cada canción: se pone su número.
    const clock = tracks.every((t) => t.seconds) ? s.clock : 'track';
    const first = (t) => (clock === 'track' ? pad(t.number) : clock === 'hour' ? `${pad(Math.floor(hh + (mi * 60 + start[t.index]) / 3600) % 24)}:${pad(Math.floor(mi + start[t.index] / 60) % 60)}` : cols === 2 ? String(Math.floor(start[t.index] / 60)) : clockOf(start[t.index]));
    const extra = String(s.extraList || '').split('\n').map((x) => [...upper(x.trim())].slice(0, 6).join(''));
    const ew = Math.max(0, ...extra.map((x) => [...x].length), extra.some(Boolean) ? Math.min(6, [...v('extraText')].length) : 0);
    const [fw, dw] = [Math.max(2, ...tracks.map((t) => first(t).length)), Math.max(4, ...tracks.map((t) => String(t.duration).length))];
    // Una casilla por letra: letra de ancho fijo con separación, y la lama repetida detrás y su corte delante.
    const tile = (front) => ({ backgroundImage: flapTile(s, front), backgroundSize: `${EM}em 1.5em`, backgroundRepeat: 'round repeat' });
    const type = { letterSpacing: `${f(EM - 0.6)}em`, textIndent: `${f((EM - 0.6) / 2)}em`, lineHeight: 1.5, whiteSpace: 'pre' };
    const cell = (chars, child, style = {}) => {
      const el = h('div', { style: { position: 'relative', flex: 'none', width: chars ? `${f(chars * EM)}em` : 'auto', minWidth: 0, display: 'flex', overflow: 'hidden', ...tile(false), ...style } }, child, box({ inset: 0, pointerEvents: 'none', ...tile(true) }));
      return el;
    };
    const plain = (value, chars, color) => cell(chars, h('span', { text: String(value ?? '').padStart(chars), style: { ...type, color } }));
    const song = (t) => {
      const el = cell(0, t ? fitTitle(t, { ...type, color: t.numberColor || s.ink }, upper) : h('span', { text: ' ', style: type }), { flex: '1 1 0' });
      // Casillas enteras: se ajusta el ancho a un número justo. Si el título pasa a dos líneas, las lamas van con él.
      ctx.afterMount?.push(() => {
        const em = parseFloat(getComputedStyle(el).fontSize) * EM;
        Object.assign(el.style, { flex: '0 0 auto', width: `${Math.floor((el.clientWidth + 0.5) / em) * em}px`, marginRight: 'auto' });
        ctx.afterMount.push(() => { if (el.querySelector('[data-wrapped]')) for (const x of [el, el.lastElementChild]) x.style.backgroundSize = `${EM}em 1.15em`; });
      });
      return el;
    };
    const blank = s.decoBlank === false ? 0 : Math.max(0, bySongs(tracks, 6, 8, 0, 0) - n);
    const lines = tracks.concat(Array.from({ length: blank }, () => null));
    const heads = [clock !== 'disc' && s.timeText === 'Min.' ? (clock === 'hour' ? 'Hora' : 'N.º') : v('timeText'), v('songText'), v('longText'), v('extraText')];
    const gap = `${EM * 0.7}em`;
    const headFont = { fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: `${f(s.listSize * 1.1 * bySongs(tracks, 1.5, 1.2, 1, 1))}pt`, color: s.accent, overflow: 'hidden', whiteSpace: 'pre', lineHeight: 1.2 };
    const k = 1 / 1.1;
    const head = () => (heads.some(Boolean) ? h('div', { style: { display: 'flex', flex: 'none', gap: `${f(EM * 0.7 * k)}em`, fontSize: headFont.fontSize, marginBottom: '0.8mm' } },
      h('span', { text: heads[0], style: { ...headFont, fontSize: 'inherit', flex: 'none', width: `${f(fw * EM * k)}em`, textAlign: 'right' } }), h('span', { text: heads[1], style: { ...headFont, fontSize: 'inherit', flex: '1 1 0' } }),
      ew ? h('span', { text: heads[3], style: { ...headFont, fontSize: 'inherit', flex: 'none', width: `${f(ew * EM * k)}em` } }) : null, h('span', { text: heads[2], style: { ...headFont, fontSize: 'inherit', flex: 'none', width: `${f(dw * EM * k)}em`, textAlign: 'right' } })) : h('span'));
    const songs = rows(s, lines, (t) => [plain(t ? first(t) : '', fw, s.accent), song(t), ew ? cell(ew, h('span', { text: t ? extra[t.index] || ' ' : ' ', style: { ...type, color: s.ink } })) : null, plain(t ? t.duration : '', dw, s.ink)],
      { up: bySongs(tracks, 1.5, 1.2, 1, 1), cols, min: 1.6, max: 2.6, gap: '4mm', row: { gap }, head });
    const top = bySongs(tracks, 40, 32, 18, tray ? 24 : 17);
    const board = v('boardText');
    return layer({ background: s.bg },
      // Arriba, el rótulo en su placa; el título, en casillas grandes (dentro) o en letra corrida (atrás).
      board ? box({ left: tray ? 'auto' : '6mm', right: '6mm', top: '6mm', width: tray ? '30mm' : 'auto', height: tray ? mm(top - 6) : '6.5mm', background: s.accent }) : null,
      later(ctx, w, top + 12, () => {
        const font = [s.titleFont, s.titleWeight];
        if (tray) {
          return block(v('titleText'), font, s.ink, { x: 6, y: 6, w: w - (board ? 48 : 12), h: top - 12, max: s.titleSize * PT * bySongs(tracks, 3.4, 2.8, 1.9, 1.5), lines: 2, lh: 1 }) + block(v('artistText'), font, s.accent, { x: 6, y: top - 4.4, w: w - (board ? 48 : 12), h: 4.4, max: 10 * PT, lines: 1, valign: 'bottom' })
            + (board ? block(board, font, s.bg, { x: w - 34, y: 6, w: 26, h: top - 6, max: 20 * PT, lines: 2, valign: 'middle', align: 'center' }) : '');
        }
        const y0 = board ? 6 : 0;
        return (board ? block(board, font, s.bg, { x: 8, y: 6, w: 50, h: 6.5, max: 12 * PT, lines: 1, valign: 'middle' }) : '') + block(v('artistText'), font, board ? s.bg : s.accent, { x: 60, y: board ? 6 : 2, w: 52, h: board ? 6.5 : 4, max: 10 * PT, lines: 1, align: 'right', valign: 'middle' })
          + grid(s, upper(v('titleText')), s.ink, { x: 6, y: y0 + 8, w: w - 12, h: top - y0 - 2 + (board ? 0 : 0), rows: 3, least: bySongs(tracks, 7, 9, 14, 14) });
      }),
      column({ left: '6mm', right: '6mm', top: mm(top + (tray ? 4 : 9.5)), bottom: '6mm' }, songs, small(s, v('infoText'), 6.5, { marginTop: '2.4mm', color: s.accent, fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: '8pt' }, 1, 4)));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const [name, artist] = [s.titleText, s.artistText].map((v) => upper(fill(v, values)));
    const board = fill(s.boardText, values);
    return layer({ background: s.bg }, later(ctx, 120, 120, () => {
      const y0 = board ? 20 : 5;
      const words = `${name} ${artist}`.split(/\s+/).map((x) => [...x].length);
      let [n, lines, w, tall] = [];
      for (n = Math.max(6, ...words); ; n += 1) {
        w = 110 / n;
        tall = w * 1.5;
        const [a, b] = [wrap(name, n), wrap(artist, n)];
        lines = [...a.map((v) => [v, s.ink]), ...(a.length && b.length ? [['', s.ink]] : []), ...b.map((v) => [v, s.accent])];
        if (lines.length * tall <= 115 - y0 || n > 44) break;
      }
      const count = Math.max(lines.length, Math.floor((115 - y0) / tall));
      const from = Math.floor((count - lines.length) / 2);
      const high = (115 - y0) / count;
      let body = board ? rect(5, 5, 110, 12, s.accent) + block(board, [s.titleFont, s.titleWeight], s.bg, { x: 8, y: 5, w: 104, h: 12, max: 27 * PT, lines: 1, valign: 'middle' }) : '';
      for (let j = 0; j < count; j += 1) {
        const [text = '', color = s.ink] = lines[j - from] || [];
        const chars = [...text].concat(Array(n).fill(' ')).slice(0, n);
        if (s.decoBlank === false && !text) continue;
        chars.forEach((ch, i) => { body += flap(s, 5 + i * w, y0 + j * high, w, high, ch, color); });
      }
      return body;
    }));
  },
  discOwn: true,
  renderDisc(ctx) {
    const { style: s, values, tracks } = ctx;
    const [name, artist] = [s.titleText, s.artistText].map((v) => upper(fill(v, values)));
    // Un panel redondo: en cada línea caben las casillas que deja el círculo.
    return layer({ background: s.bg }, later(ctx, 120, 120, () => {
      for (let w = 9.6; w > 1.6; w *= 0.95) {
        const tall = w * 1.45;
        const half = Math.floor(34 / tall); // líneas por encima y por debajo del agujero
        if (half < 1) continue;
        const mid = 40 + (34 - half * tall) * 0.6; // alto de la banda del agujero
        const top = 60 - mid / 2 - half * tall;
        const room = (dy) => { const c = Math.floor((2 * Math.sqrt(Math.max(0, 55.2 ** 2 - dy ** 2))) / w); return Math.max(0, c); };
        const ups = Array.from({ length: half }, (_, j) => ({ y: top + j * tall, c: room(60 - (top + j * tall)) }));
        const downs = Array.from({ length: half }, (_, j) => ({ y: 60 + mid / 2 + j * tall, c: room(mid / 2 + (j + 1) * tall) }));
        // El título termina junto al agujero; el artista empieza en él.
        let a = null;
        let skip = half;
        while (skip > 0 && !a) { skip -= 1; const t = wrap(name, (i) => ups[skip + i]?.c || 0); if (t && t.length <= half - skip) a = t; }
        const b = wrap(artist, (i) => downs[i]?.c || 0);
        if (!a || !b || b.length > half) continue;
        let body = '';
        const put = (row, text, color) => {
          const chars = [...text];
          const left = Math.floor((row.c - chars.length) / 2);
          for (let i = 0; i < row.c; i += 1) body += flap(s, 60 - (row.c * w) / 2 + i * w, row.y, w, tall, chars[i - left] || ' ', color);
        };
        ups.forEach((row, j) => put(row, a[j - skip] || '', s.ink));
        downs.forEach((row, j) => put(row, b[j] || '', s.accent));
        // A los lados del agujero, cuántas canciones y cuánto dura.
        const font = [s.titleFont, s.titleWeight];
        const [cw, ch] = [8.6, 14];
        const count = [...pad(tracks.length)];
        const mins = Math.round(tracks.reduce((x, t) => x + (t.seconds || 0), 0) / 60);
        const total = mins ? [...String(mins).padStart(2)] : [' ', ' ']; // sin duraciones, casillas vacías
        count.forEach((c, i) => { body += flap(s, 38 - (count.length - i) * cw, 53, cw, ch, c, s.accent); });
        total.forEach((c, i) => { body += flap(s, 82 + (i * Math.min(cw, 22 / total.length)), 53, Math.min(cw, 22 / total.length), ch, c, s.accent); });
        const unit = tracks.length === 1 ? s.unitOne : s.unitMany;
        return body + block(fill(unit, values), font, s.ink, { x: 14, y: 46.5, w: 24, h: 5, max: 8 * PT, lines: 1, align: 'right', valign: 'bottom' }) + block(fill(s.unitTime, values), font, s.ink, { x: 82, y: 46.5, w: 24, h: 5, max: 8 * PT, lines: 1, valign: 'bottom' });
      }
      return '';
    }));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});
/** Un texto en casillas grandes que llenan w mm; `least`: casillas por línea, como poco. */
function grid(s, value, color, { x, y, w, h: hgt, rows: most, least }) {
  if (!value) return '';
  for (let n = Math.max(least, ...value.split(/\s+/).map((v) => [...v].length)); n < 90; n += 1) {
    const cw = w / n;
    const tall = cw * 1.5;
    const lines = wrap(value, n);
    if (lines.length > most || lines.length * tall > hgt) continue;
    return lines.map((text, j) => [...text].concat(Array(n).fill(' ')).slice(0, n).map((ch, i) => flap(s, x + i * cw, y + j * tall + (hgt - lines.length * tall) / 2, cw, tall, ch, color)).join('')).join('');
  }
  return '';
}

export default [cabecera, brutalista, ficha, editorial, recibo, vinyl, setlist, salidas];
