// Plantillas rehechas (foto y collage): sustituyen a la del mismo id sin «-2», que queda retirada.
// Cada una trae las cuatro piezas (lista, portada y disco; el lomo sale de sus colores).
import { template, h, text, fill, layer, column, list, deco, photoBox, panelOf, trackColumns, rgba, seeded } from './factory.js';
import { coverTitle, svgUrl } from './kit.js';
import { fitTitle, fitList, rowSizing, splitColumns, listColumns } from './common.js';
import { abs, svg, page, mix } from './covers.js';
import { fontStack } from '../dom.js';
import { contrastRatio, ensureContrast, luminance } from '../palette.js';
import { normalizeView, placePhoto } from '../photo-view.js';

const n = (v) => Number(v.toFixed(2));
const PT = 0.3528; // mm
const LISTA_LARGA = 18; // a partir de aquí el dibujo cede sitio a la lista
/** Con pocas canciones, el dibujo o el título ocupan el hueco: de 0 (nueve o más) a 1 (una). */
const aire = (tracks) => Math.max(0, Math.min(1, (9 - tracks.length) / 8));

/** El primer color que se lee sobre `on`; si no hay ninguno, el primero corregido. */
const lee = (on, ...colors) => colors.find((c) => contrastRatio(c, on) >= 4.5) || ensureContrast(colors[0], on, 4.5);
/** Lo mismo para letra grande, que se lee con menos contraste. */
const leeGrande = (on, ...colors) => colors.find((c) => contrastRatio(c, on) >= 3) || ensureContrast(colors[0], on, 3);
/** [oscuro, claro]: en una foto a dos tintas la oscura siempre hace las sombras. */
const orden = (a, b) => (luminance(a) <= luminance(b) ? [a, b] : [b, a]);

// ------------------------------------------------------------------ títulos

/** Título lo más grande posible en un hueco de w × h mm. `em`: ancho medio de una letra. */
function titular(value, [family, weight], { w, h: alto, lines = 3, em = 0.5, lh = 1, max = 200 }, style = {}) {
  if (!value) return null;
  const longest = Math.max(...value.split(/\s+/).map((x) => x.length));
  let best = 0;
  for (let i = 1; i <= lines; i += 1) best = Math.max(best, Math.min(w / (Math.max(longest, value.length / i) * em), alto / (i * lh)));
  return coverTitle(value, [family, weight, n(Math.min(max, (best / PT) * 1.15))], { lineHeight: lh, textWrap: 'balance', flex: 'none', ...style }, lines, alto + 0.4);
}

/** Línea pequeña (artista, datos). Vacía, no ocupa. */
const linea = (value, font, style = {}, lines = 2) => (value ? coverTitle(value, font, { lineHeight: 1.25, textWrap: 'balance', flex: 'none', ...style }, lines, 14) : null);
const hueco = (mm) => h('div', { style: { height: `${mm}mm`, flex: 'none' } });

// ------------------------------------------------------------------ fotos

/** Fotos del proyecto con su id (el encuadre va por id): las del collage o la de fondo. */
function fotos(ctx, collage = false) {
  const { background, photos = [] } = ctx.state.images;
  const ids = collage && photos.length ? photos : [background || photos[0]];
  return ids.map((id) => ({ id, url: ctx.asset(id) })).filter((f) => f.url);
}

let serie = 0;
const NS = 'http://www.w3.org/2000/svg';
function nodo(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
const lienzo = (w, alto, ...kids) => {
  const el = nodo('svg', { viewBox: `0 0 ${n(w)} ${n(alto)}`, preserveAspectRatio: 'none' }, ...kids);
  Object.assign(el.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' });
  return el;
};

/** Dónde cae la foto en el hueco, con el encuadre del usuario. `r`: su proporción, si ya se sabe. */
function sitio(ctx, foto, w, alto, r) {
  const v = normalizeView(ctx.state.images.views?.[foto.id]);
  return v || r ? placePhoto({ x: 50, y: 50, z: 1, ...v, r: r || v.r }, w, alto) : null;
}

/** Dónde se pinta la foto; `corte` = { x, y, z } saca un detalle. */
function encaje(ctx, foto, w, alto, corte, r) {
  const z = corte?.z || 1;
  const p = sitio(ctx, foto, w * z, alto * z, r) || { w: w * z, h: alto * z, left: 0, top: 0 };
  return { ...p, left: p.left - (z - 1) * w * (corte?.x ?? 0.5), top: p.top - (z - 1) * alto * (corte?.y ?? 0.5) };
}

const lona = (a, b) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(a)), height: Math.max(1, Math.ceil(b)) });
/** Los grises de una foto ya cargada, a k puntos por mm, estirados de 0 a 1 para que no salga plana. */
function medir(img, p, w, alto, k) {
  // Se reduce por mitades: de golpe, el navegador se salta píxeles.
  let src = img;
  let [sw, sh] = [img.naturalWidth, img.naturalHeight];
  while (sw > p.w * k * 2 && sh > 8) {
    const half = lona(sw / 2, sh / 2);
    half.getContext('2d').drawImage(src, 0, 0, half.width, half.height);
    src = half;
    [sw, sh] = [half.width, half.height];
  }
  const c = lona(w * k, alto * k);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, p.left * k, p.top * k, p.w * k, p.h * k);
  const data = g.getImageData(0, 0, c.width, c.height);
  const lum = new Float32Array(data.data.length / 4);
  const cuenta = new Uint32Array(256);
  for (let i = 0; i < lum.length; i += 1) {
    lum[i] = (data.data[i * 4] * 0.3 + data.data[i * 4 + 1] * 0.59 + data.data[i * 4 + 2] * 0.11) / 255;
    cuenta[Math.min(255, Math.floor(lum[i] * 256))] += 1;
  }
  const corte = (parte) => { let sum = 0; for (let i = 0; i < 256; i += 1) { sum += cuenta[i]; if (sum >= lum.length * parte) return i / 255; } return 1; };
  const lo = corte(0.04);
  const hi = Math.max(lo + 0.15, corte(0.96));
  for (let i = 0; i < lum.length; i += 1) lum[i] = Math.min(1, Math.max(0, (lum[i] - lo) / (hi - lo)));
  return { c, g, data, lum };
}

const HECHAS = new Map();
/** Guarda lo calculado: el ajuste de la lista pinta la misma hoja muchas veces. */
function recordar(partes, make) {
  const key = partes.join('|');
  if (!HECHAS.has(key)) {
    if (HECHAS.size > 40) HECHAS.delete(HECHAS.keys().next().value);
    HECHAS.set(key, make());
  }
  return HECHAS.get(key);
}
const huella = (foto) => `${foto.id}·${foto.url.length}·${foto.url.slice(-40)}`;

/**
 * Hueco de foto que se calcula al cargarla, sin filtros ni mezclas de CSS (así sale igual en el
 * PDF, en el PNG y en Safari). Mientras carga se ve a dos tintas, con la foto de máscara. La
 * <img> de debajo no se ve: es la que encuentran el encuadre y el aviso de resolución.
 */
function revelar(ctx, foto, { w, h: alto, dark, light, corte = null }, style, make) {
  const id = `tinta${serie += 1}`;
  const p = encaje(ctx, foto, w, alto, corte);
  const all = { x: 0, y: 0, width: n(w), height: n(alto) };
  const espera = lienzo(w, alto,
    nodo('defs', {}, nodo('mask', { id, maskUnits: 'userSpaceOnUse', ...all }, nodo('image', { href: foto.url, x: n(p.left), y: n(p.top), width: n(p.w), height: n(p.h), preserveAspectRatio: 'xMidYMid slice' }))),
    nodo('rect', { ...all, fill: dark }), nodo('rect', { ...all, fill: light, mask: `url(#${id})` }));
  const img = h('img', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' } });
  const box = abs({ width: `${n(w)}mm`, height: `${n(alto)}mm`, overflow: 'hidden', background: dark, ...style }, img, espera);
  const lista = () => {
    if (!img.naturalWidth || !espera.parentNode) return;
    try { espera.replaceWith(...make(img, encaje(ctx, foto, w, alto, corte, img.naturalWidth / img.naturalHeight))); } catch { /* se queda la de espera */ }
  };
  img.addEventListener('load', lista);
  img.src = foto.url;
  if (img.complete) lista();
  return box;
}

/** Foto a dos tintas: sombras en la oscura y luces en la clara. `fuerte`: más contraste. */
function duotono(ctx, foto, caja, style = {}) {
  const { w, h: alto, dark, light, fuerte = false } = caja;
  return revelar(ctx, foto, caja, style, (img, p) => {
    const k = Math.min(12, Math.max(4, img.naturalWidth / p.w)); // 300 ppp, si la foto los da
    const hecha = recordar([huella(foto), w, alto, dark, light, fuerte, n(p.w), n(p.left), n(p.top)], () => {
      const { c, g, data, lum } = medir(img, p, w, alto, k);
      const [a, b] = [dark, light].map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)));
      for (let i = 0; i < lum.length; i += 1) {
        const v = fuerte ? lum[i] * lum[i] * (3 - 2 * lum[i]) : lum[i];
        for (let j = 0; j < 3; j += 1) data.data[i * 4 + j] = a[j] + (b[j] - a[j]) * v;
        data.data[i * 4 + 3] = 255;
      }
      g.putImageData(data, 0, 0);
      return c;
    });
    const c = lona(hecha.width, hecha.height);
    c.getContext('2d').drawImage(hecha, 0, 0);
    Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' });
    return [c];
  });
}

/** Puntos de imprenta a 45°: cada uno crece con lo oscuro que es su sitio (`tono`, de 0 a 1). */
function puntos(w, alto, d, tono) {
  const step = d * Math.SQRT1_2;
  let path = '';
  for (let j = 0; j * step <= alto + d; j += 1) {
    for (let i = j % 2; i * step <= w + d; i += 2) {
      const x = i * step;
      const y = j * step;
      const r = d * 0.74 * Math.sqrt(Math.max(0, tono(Math.min(x, w - 0.01), Math.min(y, alto - 0.01))));
      if (r > d * 0.09) path += `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`;
    }
  }
  return path;
}

/**
 * Foto tramada: puntos de verdad (un trazado), así que imprime nítida. `debajo`: planchas de
 * color entre el papel y los puntos. Sin foto, `tono(x, y)` dibuja la trama.
 */
function tramada(ctx, foto, caja, style = {}) {
  const { w, h: alto, d, dark, light, debajo = [], tono } = caja;
  const pinta = (path) => lienzo(w, alto, nodo('path', { d: path, fill: dark }));
  if (!foto) return abs({ width: `${n(w)}mm`, height: `${n(alto)}mm`, overflow: 'hidden', background: light, ...style }, ...debajo, pinta(puntos(w, alto, d, tono)));
  return revelar(ctx, foto, caja, style, (img, p) => [abs({ inset: 0, background: light }), ...debajo, pinta(recordar(['trama', huella(foto), w, alto, d, n(p.w), n(p.left), n(p.top)], () => {
    const k = 2 / d; // dos medidas por punto
    const { c, lum } = medir(img, p, w, alto, k);
    return puntos(w, alto, d, (x, y) => 1 - lum[Math.floor(y * k) * c.width + Math.floor(x * k)]);
  }))]);
}

// ------------------------------------------------------------------ dibujo

const circulo = (r, attrs) => `<circle cx="60" cy="60" r="${n(r)}" ${attrs}/>`;
const aro = (r, width, color) => circulo(r, `fill="none" stroke="${color}" stroke-width="${width}"`);
const polar = (r, deg, cx = 60, cy = 60) => [n(cx + r * Math.sin((deg * Math.PI) / 180)), n(cy - r * Math.cos((deg * Math.PI) / 180))];
/** Dibujo de w × h mm. */
const lamina = (w, alto, body, style = {}) => abs({
  left: 0, top: 0, width: `${n(w)}mm`, height: `${n(alto)}mm`,
  background: `${svgUrl(`<svg xmlns="${NS}" viewBox="0 0 ${n(w)} ${n(alto)}">${body}</svg>`)} 0 0 / 100% 100%`, ...style,
});

// ------------------------------------------------------------ Foto a sangre
const sangre = template({
  id: 'f-sangre-2', category: 'Con foto', name: 'Foto a sangre',
  description: 'La foto llena la portada y el disco; en la lista, foto y canciones van cada una en su sitio.',
  colors: [['bg', 'Fondo', '#15120F'], ['ink', 'Texto', '#F7F2E8'], ['accent', 'Color', '#F2B632']],
  fonts: [['Título', 'title', 'League Gothic', 400, 40], ['Lista', 'list', 'DM Sans', 700, 8]],
  options: [{ key: 'photoW', label: 'Ancho de la foto en la lista', type: 'number', min: 20, max: 60, step: 1, unit: 'mm' }, { key: 'shade', label: 'Oscurecer bajo el título', type: 'opacity' }],
  defaults: { photoW: 40, shade: 0.75 },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Hueso y rojo', style: { bg: '#F4EFE6', ink: '#1A1613', accent: '#D8412B' } },
    { name: 'Pino', style: { bg: '#12302B', ink: '#F3EBD9', accent: '#EE8A5B' } },
    { name: 'Tinta y cielo', style: { bg: '#10203A', ink: '#F5F3EC', accent: '#8EC6E6' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: alto } = panelOf(ctx);
    const [foto] = fotos(ctx);
    const largo = tracks.length > LISTA_LARGA;
    const ancho = Math.min(largo ? 22 : s.photoW, w - 70) + (w > 130 && !largo ? 8 : 0);
    const w0 = w - ancho - 15;
    const num = lee(s.bg, s.accent, s.ink);
    return layer({ background: s.bg, overflow: 'hidden' },
      foto ? photoBox(foto.url, { style: { position: 'absolute', right: 0, top: 0, bottom: 0, width: `${ancho}mm` } })
        : lamina(ancho, alto, `<rect width="${ancho}" height="${alto}" fill="${s.accent}"/>${largo ? '' : `<circle cx="${ancho}" cy="${alto / 2}" r="${ancho * 0.8}" fill="${s.bg}"/><circle cx="${ancho}" cy="${alto / 2}" r="${ancho * 0.5}" fill="${s.accent}"/>`}`, { left: 'auto', right: 0 }),
      column({ left: '8mm', top: '7.5mm', bottom: '7mm', width: `${w0}mm` },
        titular(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight], { w: w0, h: largo ? 11 : 22 + 34 * aire(tracks), lines: largo ? 2 : 3, em: 0.37, lh: 0.92, max: s.titleSize * (1 + 3 * aire(tracks)) }, { color: s.ink }),
        linea(fill(s.artistText, values), [s.listFont, 700, 8], { color: num, marginTop: '1.4mm' }),
        hueco(largo ? 2.5 : 4),
        list(s, tracks, { numberColor: num, gap: '3mm' }),
        linea(fill(s.infoText, values), [s.listFont, 400, 6], { color: s.ink, marginTop: '2mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const [foto] = fotos(ctx);
    const title = fill(s.titleText, values).toUpperCase();
    const artist = fill(s.artistText, values);
    if (!foto) {
      const on = lee(s.accent, s.bg, s.ink);
      return page(s.accent, column({ inset: '7mm 7mm 6mm', justifyContent: 'space-between' },
        linea(artist, [s.listFont, 700, 11], { color: on }) || h('div'),
        titular(title, [s.titleFont, s.titleWeight], { w: 106, h: 94, lines: 4, em: 0.37, lh: 0.86, max: 260 }, { color: on })));
    }
    return page('#111111',
      photoBox(foto.url, { style: { position: 'absolute', inset: 0 } }),
      abs({ inset: 0, background: `linear-gradient(transparent 38%, ${rgba('#000000', s.shade)} 82%)` }),
      column({ inset: '7mm 7mm 6mm', justifyContent: 'flex-end' },
        titular(title, [s.titleFont, s.titleWeight], { w: 106, h: 48, lines: 3, em: 0.37, lh: 0.86, max: 190 }, { color: '#FFFFFF' }),
        linea(artist, [s.listFont, 700, 11], { color: '#FFFFFF', marginTop: '1.5mm' })));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const [foto] = fotos(ctx);
    if (!foto) return page(s.accent, svg(circulo(47, `fill="${s.bg}"`) + circulo(31, `fill="${s.accent}"`)));
    return page('#111111', photoBox(foto.url, { style: { position: 'absolute', inset: 0 } }));
  },
  discText: (s) => ({ color: lee(s.bg, s.ink), band: s.bg }),
});

// ------------------------------------------------------------ Trama de puntos
/** Sin foto, la trama dibuja una esfera. */
const esfera = (cx, cy, r) => (x, y) => {
  const [dx, dy] = [(x - cx) / r, (y - cy) / r];
  return Math.hypot(dx, dy) < 1 ? Math.min(1, 0.03 + Math.hypot(dx + 0.38, dy + 0.42) ** 2 * 0.42) : 0;
};
const trama = template({
  id: 'f-trama-2', category: 'Con foto', name: 'Foto en trama',
  description: 'La foto en puntos de imprenta, con un bloque de color impreso debajo.',
  colors: [['bg', 'Papel', '#FFFFFF'], ['ink', 'Trama y texto', '#111111'], ['accent', 'Bloque', '#FFE100']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 24], ['Lista', 'list', 'Space Grotesk', 700, 8]],
  options: [{ key: 'dotSize', label: 'Tamaño de la trama', type: 'number', min: 1, max: 4, step: 0.1, unit: 'mm' }],
  defaults: { dotSize: 1.5 },
  textOn: [['ink', ['accent', 'bg'], 4.5]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Rojo', style: { bg: '#F5F0E6', ink: '#17120F', accent: '#F0533A' } },
    { name: 'Cian', style: { bg: '#FFFFFF', ink: '#0B2545', accent: '#35C3DC' } },
    { name: 'Rosa', style: { bg: '#FFF6EE', ink: '#3A0B3F', accent: '#FF8FB8' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const [foto] = fotos(ctx);
    const [dark, light] = orden(s.ink, s.bg);
    const on = lee(s.accent, s.ink, s.bg);
    const largo = tracks.length > LISTA_LARGA;
    const banda = largo ? 14 : Math.round(34 + 20 * aire(tracks));
    const bloque = abs({ left: `${n(w * 0.58)}mm`, right: 0, top: 0, bottom: 0, background: s.accent });
    return layer({ background: s.accent, overflow: 'hidden' },
      tramada(ctx, foto, { w, h: banda, d: s.dotSize * 1.25, dark, light, tono: esfera(w * 0.3, banda * 0.9, 30), debajo: [bloque] }, { left: 0, top: 0 }),
      column({ left: '7mm', right: '7mm', top: `${banda + 4}mm`, bottom: '6mm' },
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w - 14, h: largo ? 9 : 12 + 16 * aire(tracks), lines: 2, em: 0.62, lh: 1, max: s.titleSize * (1 + 2 * aire(tracks)) }, { color: on }),
        linea(fill(s.artistText, values), [s.listFont, 700, 8], { color: on, marginTop: '0.8mm' }),
        hueco(2.5),
        list({ ...s, ink: on, accent: on }, tracks),
        linea(fill(s.infoText, values), [s.listFont, 700, 6], { color: on, marginTop: '1.5mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const [foto] = fotos(ctx);
    const [dark, light] = orden(s.ink, s.bg);
    const on = lee(s.accent, s.ink, s.bg);
    return page(s.accent,
      tramada(ctx, foto, { w: 120, h: 86, d: s.dotSize * (foto ? 1 : 1.9), dark, light, tono: esfera(60, 46, 37), debajo: [abs({ left: '66mm', right: 0, top: 0, bottom: 0, background: s.accent })] }, { left: 0, top: 0 }),
      column({ left: '7mm', right: '7mm', top: '89mm', bottom: '6mm', justifyContent: 'space-between' },
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: 106, h: 20, lines: 3, em: 0.62, lh: 0.95, max: 60 }, { color: on }) || h('div'),
        linea(fill(s.artistText, values), [s.listFont, 700, 9], { color: on }, 1)));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const [foto] = fotos(ctx);
    const [dark, light] = orden(s.ink, s.bg);
    return page(s.accent, tramada(ctx, foto, { w: 120, h: 120, d: s.dotSize * (foto ? 1 : 1.9), dark, light, tono: esfera(60, 60, 46), debajo: [abs({ left: '60mm', right: 0, top: 0, bottom: 0, background: s.accent })] }, { left: 0, top: 0 }));
  },
  discText: (s) => ({ color: lee(s.accent, s.ink, s.bg), band: s.accent }),
  spine: (s) => ({ bg: s.accent, ink: lee(s.accent, s.ink, s.bg) }),
});

// ------------------------------------------------------------ Duotono
/** Las dos tintas: con fondo oscuro, el propio fondo hace de tinta oscura. */
const dosTintas = (s) => orden(luminance(s.bg) < luminance(s.ink) ? s.bg : s.ink, s.accent);
/** Sin foto: dos planchas redondas que se pisan. */
const planchas = (s, [ax, ay, ar], [bx, by, br]) => `<defs><clipPath id="p"><circle cx="${ax}" cy="${ay}" r="${ar}"/></clipPath></defs>
  <circle cx="${ax}" cy="${ay}" r="${ar}" fill="${s.accent}"/><circle cx="${bx}" cy="${by}" r="${br}" fill="${s.ink}"/>
  <circle cx="${bx}" cy="${by}" r="${br}" fill="${mix(s.ink, s.accent, 0.32)}" clip-path="url(#p)"/>`;
const duo = template({
  id: 'f-duotono-2', category: 'Con foto', name: 'Duotono',
  description: 'La foto impresa a dos tintas, como un cartel de serigrafía.',
  colors: [['bg', 'Papel', '#FBF1E3'], ['ink', 'Tinta oscura', '#1F1A5E'], ['accent', 'Tinta clara', '#FF6B7D']],
  fonts: [['Título', 'title', 'Anton', 400, 30], ['Lista', 'list', 'Space Grotesk', 700, 8]],
  options: [{ key: 'photoH', label: 'Alto de la foto en la lista', type: 'number', min: 14, max: 50, step: 1, unit: 'mm' }],
  defaults: { photoH: 28 },
  decorations: [{ key: 'decoInks', label: 'Muestras de tinta' }],
  textOn: [['ink', ['bg'], 4.5]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Bosque y naranja', style: { bg: '#F6F0E0', ink: '#103F36', accent: '#FF9A4A' } },
    { name: 'Vino y menta', style: { bg: '#F3F6EC', ink: '#5A1033', accent: '#7FD6B4' } },
    { name: 'Negro y amarillo', style: { bg: '#FFFDF3', ink: '#191919', accent: '#FFD92E' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: alto } = panelOf(ctx);
    const [foto] = fotos(ctx);
    const [dark, light] = dosTintas(s);
    const largo = tracks.length > LISTA_LARGA;
    const banda = largo ? 14 : Math.round(s.photoH + 34 * aire(tracks));
    return layer({ background: s.bg, overflow: 'hidden' },
      foto ? duotono(ctx, foto, { w, h: banda, dark, light, fuerte: true }, { left: 0, bottom: 0 })
        : lamina(w, banda, `<rect width="${w}" height="${banda}" fill="${s.accent}"/><circle cx="${n(w * 0.62)}" cy="${banda + 14}" r="${banda + 4}" fill="${s.ink}"/>`, { top: 'auto', bottom: 0 }),
      column({ left: '8mm', right: '8mm', top: '6.5mm', height: `${n(alto - banda - 10.5)}mm` },
        h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '4mm', flex: 'none' } },
          h('div', { style: { flex: '1 1 0', minWidth: 0 } }, titular(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight], { w: w - 52, h: largo ? 9 : 13, lines: 2, em: 0.46, lh: 1.08, max: s.titleSize }, { color: s.ink })),
          h('div', { style: { flex: 'none', maxWidth: '32mm', textAlign: 'right', paddingBottom: '0.8mm' } },
            linea(fill(s.artistText, values), [s.listFont, 700, 8], { color: s.ink }),
            linea(fill(s.infoText, values), [s.listFont, 400, 6], { color: s.ink }))),
        h('div', { style: { height: '0.9mm', background: s.accent, flex: 'none', margin: '2.2mm 0 2mm' } }),
        list(s, tracks, { numberColor: s.ink })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const [foto] = fotos(ctx);
    const [dark, light] = dosTintas(s);
    return page(s.bg,
      foto ? duotono(ctx, foto, { w: 106, h: 90, dark, light, fuerte: true }, { right: 0, top: 0 }) : lamina(120, 92, planchas(s, [49, 40, 34], [81, 53, 34])),
      deco(s, 'decoInks', () => lamina(14, 22, `<circle cx="7" cy="9" r="2.6" fill="${s.accent}"/><circle cx="7" cy="15.2" r="2.6" fill="${s.ink}"/>`)),
      column({ left: '7mm', right: '7mm', top: '93mm', bottom: '6mm', justifyContent: 'space-between' },
        titular(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight], { w: 106, h: 15, lines: 2, em: 0.46, lh: 1.04, max: 72 }, { color: s.ink }) || h('div'),
        linea(fill(s.artistText, values), [s.listFont, 700, 9], { color: s.ink }, 1)));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const [foto] = fotos(ctx);
    const [dark, light] = dosTintas(s);
    return page(s.bg, foto ? duotono(ctx, foto, { w: 98, h: 98, dark, light, fuerte: true }, { left: '11mm', top: '11mm', borderRadius: '50%' }) : svg(planchas(s, [47, 52, 28], [72, 67, 28])));
  },
  discText: (s) => ({ color: s.ink }),
});

// ------------------------------------------------------------ Hoja de contactos
/** Vuelta de lápiz graso alrededor de una caja de w × h: no se cierra y se pasa un poco. */
function lapiz(w, alto, grueso, color, seed = 3) {
  const r = seeded(seed * 71);
  // Entre elipse y rectángulo, para rodear el fotograma sin taparlo.
  const f = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
  const pts = Array.from({ length: 27 }, (_, i) => {
    const a = -2 + (i / 26) * Math.PI * 2 * 1.13;
    const k = 1 + (r() - 0.5) * 0.035 + (i / 26) * 0.05;
    return [w / 2 + f(Math.cos(a)) * (w / 2) * k, alto / 2 + f(Math.sin(a)) * (alto / 2) * k];
  });
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i += 1) d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n((pts[i][0] + pts[i + 1][0]) / 2)} ${n((pts[i][1] + pts[i + 1][1]) / 2)}`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${grueso}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const CORTES = [null, { x: 0.3, y: 0.35, z: 1.9 }, { x: 0.7, y: 0.6, z: 1.6 }, { x: 0.5, y: 0.45, z: 2.6 }, { x: 0.2, y: 0.8, z: 2.1 }, { x: 0.85, y: 0.2, z: 2.2 }];
const pelicula = (s) => orden(s.bg, s.ink);
/** El fotograma i: una foto, un detalle si no hay más o, sin fotos, una prueba de exposición. */
function fotograma(ctx, pics, i, w, alto, style) {
  const { style: s } = ctx;
  const [film, papel] = pelicula(s);
  if (!pics.length) return abs({ width: `${n(w)}mm`, height: `${n(alto)}mm`, background: mix(film, papel, [0.92, 0.72, 0.54, 0.38, 0.24, 0.14][i % 6]), ...style });
  const foto = pics[i % pics.length];
  const corte = CORTES[(pics.length === 1 ? i : Math.floor(i / pics.length)) % CORTES.length];
  if (!s.color) return duotono(ctx, foto, { w, h: alto, dark: film, light: papel, corte }, style);
  const z = corte?.z || 1;
  return abs({ width: `${n(w)}mm`, height: `${n(alto)}mm`, overflow: 'hidden', ...style },
    photoBox(foto.url, { style: { position: 'absolute', width: `${z * 100}%`, height: `${z * 100}%`, left: `${-(z - 1) * (corte?.x ?? 0) * 100}%`, top: `${-(z - 1) * (corte?.y ?? 0) * 100}%` } }));
}
/** Una tira de película de w × h; `from`: dónde empieza el primer fotograma. `marca`: el elegido. */
function tira(ctx, pics, { w, h: alto, from = 0, first = 0, marca = -1, style = {} }) {
  const { style: s } = ctx;
  const [film, papel] = pelicula(s);
  const f = alto * 0.68;
  const fw = f * 1.5;
  const paso = fw + alto * 0.045;
  const borde = (alto - f) / 2;
  const cada = paso / 8;
  let holes = '';
  for (let x = (from % cada) - cada; x < w; x += cada) for (const y of [borde * 0.32, alto - borde * 0.86]) holes += `<rect x="${n(x + cada * 0.24)}" y="${n(y)}" width="${n(cada * 0.52)}" height="${n(borde * 0.54)}" rx="${n(borde * 0.13)}" fill="${papel}"/>`;
  return abs({ left: 0, width: `${w}mm`, height: `${n(alto)}mm`, background: film, ...style },
    lamina(w, alto, holes),
    abs({ inset: 0, overflow: 'hidden' }, ...Array.from({ length: Math.ceil((w - from) / paso) }, (_, i) => fotograma(ctx, pics, first + i, fw, f, { left: `${n(from + i * paso)}mm`, top: `${n(borde)}mm` }))),
    marca >= 0 ? deco(s, 'decoMark', () => lamina(fw + 9, alto + 1, `<g transform="translate(3.5 1.5)">${lapiz(fw + 2, alto - 2, n(alto * 0.032), s.accent)}</g>`, { left: `${n(from + marca * paso - 4.5)}mm`, top: '-0.5mm' })) : null);
}
const contactos = template({
  id: 'c-contactos-2', category: 'Collage', name: 'Hoja de contactos',
  description: 'Tiras de negativos con el fotograma elegido marcado a lápiz graso.',
  colors: [['bg', 'Papel', '#F1EEE6'], ['ink', 'Película y texto', '#191715'], ['accent', 'Lápiz graso', '#E2371F']],
  fonts: [['Título', 'title', 'Permanent Marker', 400, 22], ['Lista', 'list', 'IBM Plex Mono', 500, 7.6]],
  options: [{ key: 'color', label: 'Fotos en color', type: 'toggle' }],
  defaults: { color: false },
  decorations: [{ key: 'decoMark', label: 'Marca de lápiz' }],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Color', style: { color: true, bg: '#F6F1E4', ink: '#2A1B12', accent: '#D9480F' } },
    { name: 'Lápiz azul', style: { bg: '#ECEFF1', ink: '#14181D', accent: '#1F5FD6' } },
    { name: 'Virado', style: { bg: '#F0E4CF', ink: '#3A2418', accent: '#A8321A' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: alto } = panelOf(ctx);
    const pics = fotos(ctx, true);
    const largo = tracks.length > LISTA_LARGA;
    const th = largo ? 17 : Math.round(32 + 24 * aire(tracks));
    const top = alto - th + (largo ? 0 : 4);
    const lapicero = lee(s.bg, s.accent, s.ink);
    return layer({ background: s.bg, overflow: 'hidden' },
      tira(ctx, pics, { w, h: th, from: -th * 0.45, marca: 1, style: { top: `${top}mm` } }),
      column({ left: '8mm', right: '8mm', top: '6mm', height: `${top - 9}mm` },
        h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '4mm', flex: 'none', marginBottom: '2.5mm' } },
          h('div', { style: { flex: '1 1 0', minWidth: 0 } }, titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w - 54, h: largo ? 9 : 13, lines: 2, em: 0.62, lh: 1.1, max: s.titleSize }, { color: leeGrande(s.bg, s.accent, s.ink) })),
          h('div', { style: { flex: 'none', maxWidth: '34mm', textAlign: 'right' } },
            linea(fill(s.artistText, values), [s.listFont, 700, 7.5], { color: s.ink }),
            linea(fill(s.infoText, values), [s.listFont, 500, 5.8], { color: s.ink }))),
        list(s, tracks, { numberColor: lapicero })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const pics = fotos(ctx, true);
    return page(s.bg,
      tira(ctx, pics, { w: 120, h: 47, from: -34, first: 2, style: { top: '-19mm' } }),
      tira(ctx, pics, { w: 120, h: 47, from: -13.5, marca: 1, style: { top: '32mm' } }),
      column({ left: '8mm', right: '8mm', top: '84mm', bottom: '6mm', justifyContent: 'space-between' },
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: 104, h: 23, lines: 3, em: 0.6, lh: 1.02, max: 60 }, { color: leeGrande(s.bg, s.accent, s.ink) }) || h('div'),
        linea(fill(s.artistText, values), [s.listFont, 700, 9], { color: s.ink }, 1)));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const pics = fotos(ctx, true);
    const [film, papel] = pelicula(s);
    const N = 6;
    const [r0, r1] = [27.5, 42.5];
    const half = 180 / N - 1.3;
    let holes = '';
    for (const [r, k] of [[45.4, 48], [24.7, 26]]) for (let i = 0; i < k; i += 1) holes += `<rect x="58.7" y="${n(58.8 - r)}" width="2.6" height="2.4" rx="0.5" fill="${papel}" transform="rotate(${n((i * 360) / k)} 60 60)"/>`;
    // Un sector del aro, arriba; los demás son el mismo girado.
    const w = 2 * r1 * Math.sin((half * Math.PI) / 180);
    const top = 60 - r1;
    const alto = r1 - r0 * Math.cos((half * Math.PI) / 180);
    const arco = (r, from, to) => Array.from({ length: 13 }, (_, i) => polar(r, from + ((to - from) * i) / 12));
    const clip = `polygon(${[...arco(r1, -half, half), ...arco(r0, half, -half)].map(([x, y]) => `${n(x - (60 - w / 2))}mm ${n(y - top)}mm`).join(',')})`;
    const marca = [...arco(r1 + 1.4, -half - 2, half + 3), ...arco(r0 - 1.6, half + 2, -half - 3), ...arco(r1 + 0.6, -half - 1, -half + 14)];
    return page(s.bg, svg(circulo(48.2, `fill="${film}"`) + circulo(22, `fill="${s.bg}"`) + holes),
      ...Array.from({ length: N }, (_, i) => abs({ inset: 0, transform: `rotate(${(i * 360) / N}deg)` },
        fotograma(ctx, pics, i, w, alto, { left: `${n(60 - w / 2)}mm`, top: `${n(top)}mm`, clipPath: clip }))),
      deco(s, 'decoMark', () => svg(`<polyline points="${marca.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${s.accent}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" transform="rotate(60 60 60)"/>`)));
  },
  discText: (s) => ({ color: s.ink }),
});

// ------------------------------------------------------------ Archivo
const ficha = (s) => (contrastRatio(s.card, s.bg) >= 1.12 ? s.card : mix(s.bg, luminance(s.bg) > 0.2 ? '#FFFFFF' : s.ink, luminance(s.bg) > 0.2 ? 0.6 : 0.12));
const sello = (s, values, size, style = {}) => {
  const value = fill(s.stampText, values).toUpperCase();
  return value ? deco(s, 'decoStamp', () => h('div', { style: { border: `0.7mm solid ${s.accent}`, padding: '0.8mm', transform: 'rotate(-9deg)', flex: 'none', ...style } },
    text(value, [s.titleFont, s.titleWeight, size], { color: s.accent, border: `0.3mm solid ${s.accent}`, padding: '0.9mm 2.4mm 0.3mm', letterSpacing: '0.08em', lineHeight: 1.1, whiteSpace: 'nowrap' }))) : null;
};
const pestana = (s, values, size, color) => { const value = fill(s.tabText, values); return value ? coverTitle(value, [s.listFont, 700, size], { color, textAlign: 'center', textWrap: 'balance', lineHeight: 1.1 }, 2, 6.8) : null; };
/** Los dos botones del cierre y el hilo que los une. */
const cierre = (s, x, y, d) => {
  const boton = (cy) => `<circle cx="${x}" cy="${cy}" r="4.2" fill="${ficha(s)}" stroke="${mix(s.bg, s.ink, 0.55)}" stroke-width="0.35"/><circle cx="${x}" cy="${cy}" r="1" fill="${s.ink}"/>`;
  const hilo = `<g fill="none" stroke="${s.accent}" stroke-width="0.7" stroke-linecap="round"><path d="M${x - 3} ${y} C${x - 3} ${y - 4.2} ${x + 3} ${y - 4.2} ${x + 3} ${y} L${x - 3} ${y + d} C${x - 3} ${y + d + 4.2} ${x + 3} ${y + d + 4.2} ${x + 3} ${y + d} Z"/><path d="M${x + 3} ${y + d}q3 3 0.5 7q-1.5 2.5 1 4.5"/></g>`;
  return boton(y) + boton(y + d) + hilo;
};
const archivo = template({
  id: 'b-archivo-2', category: 'Básicas', name: 'Archivo',
  description: 'Un expediente de cartón con su pestaña, la ficha a máquina y el sello.',
  colors: [['bg', 'Cartón', '#D6B98A'], ['card', 'Ficha', '#F8F3E6'], ['ink', 'Tinta', '#2A2119'], ['accent', 'Sello e hilo', '#B3261E']],
  fonts: [['Título', 'title', 'Special Elite', 400, 20], ['Lista', 'list', 'Courier Prime', 700, 8.4]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['tabText', 'Pestaña'], ['stampText', 'Sello'], ['infoText', 'Datos (pie)']],
  defaults: { stampText: '{fecha}', tabText: '{artista}' },
  textOn: [['ink', ['card', 'bg'], 4.5], ['accent', ['card', 'bg'], 3]],
  decorations: [{ key: 'decoStamp', label: 'Sello' }, { key: 'decoString', label: 'Botones e hilo' }],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Gris oficina', style: { bg: '#AEB7B8', card: '#F6F6F1', ink: '#1D252B', accent: '#1B4A8F' } },
    { name: 'Verde', style: { bg: '#93A987', card: '#F5F1E2', ink: '#1F2A1E', accent: '#8A1F1B' } },
    { name: 'Rosa sepia', style: { bg: '#DDA595', card: '#FBF1E8', ink: '#3A1D1A', accent: '#A01F2E' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: alto } = panelOf(ctx);
    const papel = ficha(s);
    const largo = tracks.length > LISTA_LARGA;
    return layer({ background: s.bg, overflow: 'hidden' },
      lamina(w, alto, `<path d="M5 ${alto}V13q0 -2 2 -2H${w - 62}l3 -5q1 -1.5 3 -1.5H${w - 14}q2 0 3 1.5l3 5q3 0 3 2V${alto}Z" fill="${papel}" stroke="${mix(s.bg, s.ink, 0.45)}" stroke-width="0.3"/>`),
      abs({ right: '14mm', top: '4.8mm', width: '44mm', height: '7mm', display: 'flex', alignItems: 'center', justifyContent: 'center' },
        pestana(s, values, 7.5, s.ink)),
      column({ left: '11mm', right: '11mm', top: '15mm', bottom: '6mm' },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '5mm', flex: 'none', minHeight: '13mm', paddingRight: '2mm' } },
          h('div', { style: { flex: '1 1 0', minWidth: 0 } }, titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w - 58, h: 13 + 32 * aire(tracks), lines: largo ? 2 : 3, em: 0.52, lh: 1.05, max: s.titleSize * (1 + 2.4 * aire(tracks)) }, { color: s.ink })),
          sello(s, values, 15)),
        h('div', { style: { height: '0.5mm', background: s.ink, margin: '1.6mm 0 0.6mm', flex: 'none' } }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, cols: listColumns(s), rowStyle: { borderBottom: largo ? 'none' : `0.25mm solid ${mix(papel, s.ink, 0.28)}` }, maxFactor: 2.6 }),
        linea(fill(s.infoText, values), [s.listFont, 700, 6.5], { color: s.ink, marginTop: '1.8mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const [foto] = fotos(ctx);
    const papel = ficha(s);
    const borde = mix(s.bg, s.ink, 0.5);
    const raya = mix(papel, s.ink, 0.28);
    const detras = mix(s.bg, s.ink, 0.14);
    const carpeta = `<rect width="120" height="120" fill="${mix(s.bg, s.ink, 0.72)}"/>
      <path d="M0 13H6l2.5 -6q0.8 -2 3 -2H52q2.2 0 3 2L57.5 13H120V120H0Z" fill="${detras}" stroke="${borde}" stroke-width="0.3"/>
      <rect x="3.5" y="16.5" width="114" height="12" fill="${papel}" stroke="${raya}" stroke-width="0.3"/><rect x="2" y="18.5" width="113" height="12" fill="${papel}" stroke="${raya}" stroke-width="0.3"/>
      <path d="M0 23Q0 21.5 2 21.5H118Q120 21.5 120 23V120H0Z" fill="${s.bg}" stroke="${borde}" stroke-width="0.35"/>`;
    // Un clip de alambre: tres curvas.
    const clip = `<path d="M3 13V5.2a2.7 2.7 0 0 1 5.4 0V16a1.8 1.8 0 0 1 -3.6 0V6.8" fill="none" stroke="${s.ink}" stroke-width="0.7" stroke-linecap="round"/>`;
    const card = (top, alto, big) => column({ left: '9mm', width: big ? '82mm' : '102mm', top: `${top}mm`, height: `${alto}mm`, background: papel, border: `0.3mm solid ${borde}`, boxSizing: 'border-box', padding: '3.5mm 5mm 3mm', justifyContent: 'space-between' },
      titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: big ? 71 : 91, h: alto - 17, lines: big ? 4 : 3, em: 0.52, lh: 1.05, max: 46 }, { color: s.ink }) || h('div'),
      h('div', { style: { borderTop: `0.4mm solid ${s.accent}`, paddingTop: '1.8mm', flex: 'none' } }, linea(fill(s.artistText, values), [s.listFont, 700, 10.5], { color: s.ink }, 1)));
    return page(s.bg, svg(carpeta),
      abs({ left: '10mm', top: '6mm', width: '43mm', height: '9mm', display: 'flex', alignItems: 'center', justifyContent: 'center' },
        pestana(s, values, 8.5, lee(detras, s.ink))),
      deco(s, 'decoString', () => svg(cierre(s, foto ? 98 : 105, foto ? 34 : 44, 16))),
      foto ? card(83, 30, false) : card(32, 58, true),
      foto ? abs({ left: '12mm', top: '28mm', width: '64mm', height: '49mm', background: papel, border: `0.3mm solid ${borde}`, boxSizing: 'border-box', transform: 'rotate(-2.5deg)' },
        photoBox(foto.url, { style: { position: 'absolute', inset: '2.2mm' } }), lamina(11, 20, clip, { left: '8mm', top: '-5mm' })) : null,
      abs(foto ? { left: '79mm', right: '4mm', top: '65mm', display: 'flex', justifyContent: 'center' } : { left: '9mm', top: '97mm', display: 'flex' },
        sello(s, values, foto ? 17 : 22, foto ? {} : { transform: 'rotate(-4deg)', marginLeft: '2mm' })));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const borde = mix(s.bg, s.ink, 0.5);
    // El disco es el botón del cierre: la arandela de cartón y el hilo enrollado.
    const [x, y] = polar(35, 118);
    return page(s.bg, svg(aro(49, 0.35, borde) + circulo(30.4, `fill="${ficha(s)}" stroke="${borde}" stroke-width="0.4"`) + aro(25.4, 0.35, borde)),
      deco(s, 'decoString', () => svg(`${[31.4, 32.6, 33.8, 35].map((r) => aro(r, 0.75, s.accent)).join('')}<path d="M${x} ${y}q-6 9 -15 7.5q-8 -1 -9 -4" fill="none" stroke="${s.accent}" stroke-width="0.75" stroke-linecap="round"/>`)));
  },
  discText: (s) => ({ color: lee(s.bg, s.ink) }),
});

// ------------------------------------------------------------ Collage dinámico
const papeles = (s) => [s.accent, s.cut, s.ink, mix(s.accent, s.ink, 0.45)];
/** Un trozo de papel cortado con tijera recta: foto o color plano. `pts`, en mm. */
function trozo(ctx, pics, k, pts, color, area) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x, y, X, Y] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const clip = `polygon(${pts.map(([a, b]) => `${n(a - x)}mm ${n(b - y)}mm`).join(',')})`;
  // Con una sola foto, los trozos son de la misma, movidos: se nota el corte y no se repite.
  const una = pics.length === 1;
  const foto = una ? pics[0] : pics[k];
  const [mx, my] = [[0, 0], [5, -6], [-6, 4], [7, 5]][k % 4];
  const donde = una ? { left: `${n(mx - x - 8)}mm`, top: `${n(my - y - 8)}mm`, width: `${n(area[0] + 16)}mm`, height: `${n(area[1] + 16)}mm` } : { inset: 0 };
  return abs({ left: `${n(x)}mm`, top: `${n(y)}mm`, width: `${n(X - x)}mm`, height: `${n(Y - y)}mm`, overflow: 'hidden', clipPath: clip, background: color },
    foto ? photoBox(foto.url, { style: { position: 'absolute', ...donde } }) : null);
}
const cortes = (w, alto, lines, color, g) => lamina(w, alto, lines.map(([a, b, c, d]) => `<path d="M${a} ${b}L${c} ${d}" stroke="${color}" stroke-width="${g}"/>`).join(''));
const dinamico = template({
  id: 'c-dinamico-2', category: 'Collage', name: 'Collage dinámico',
  description: 'Fotos y papeles de color cortados en diagonal, con la lista en limpio.',
  colors: [['bg', 'Papel', '#F5F0E6'], ['ink', 'Texto', '#161412'], ['accent', 'Papel 1', '#E8452C'], ['cut', 'Papel 2', '#F4B92F']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 26], ['Lista', 'list', 'DM Sans', 700, 8]],
  options: [{ key: 'gap', label: 'Separación', type: 'number', min: 0, max: 4, step: 0.2, unit: 'mm' }, { key: 'share', label: 'Alto del collage en la lista', type: 'number', min: 18, max: 55, step: 1, unit: 'mm' }],
  defaults: { gap: 1.6, share: 38 },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Noche', style: { bg: '#151515', ink: '#F6F2E9', accent: '#FF5A4F', cut: '#5BC0BE' } },
    { name: 'Mar', style: { bg: '#F1F4F3', ink: '#0F2438', accent: '#1E6FB8', cut: '#F2894B' } },
    { name: 'Huerta', style: { bg: '#FBF5E4', ink: '#20301F', accent: '#2F7D4F', cut: '#EFA9B4' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const pics = fotos(ctx, true);
    const c = papeles(s);
    const largo = tracks.length > LISTA_LARGA;
    const a = largo ? 17 : s.share + 20 * aire(tracks); // alto del collage a la izquierda
    const b = a - (largo ? 6 : 13); // y a la derecha
    const y = (x) => n(a + ((b - a) * x) / w);
    const [x1, x2, x3] = [w * 0.36, w * 0.66, w * 0.86].map(n);
    const t = 6; // inclinación de los cortes
    const num = lee(s.bg, s.accent, s.ink);
    return layer({ background: s.bg, overflow: 'hidden' },
      trozo(ctx, pics, 0, [[0, 0], [x1 + t, 0], [x1, y(x1)], [0, a]], c[1], [w, a]),
      trozo(ctx, pics, 1, [[x1 + t, 0], [x2 - t, 0], [x2, y(x2)], [x1, y(x1)]], c[2], [w, a]),
      trozo(ctx, [], 0, [[x2 - t, 0], [x3 + t, 0], [x3, y(x3)], [x2, y(x2)]], c[0], [w, a]),
      trozo(ctx, pics, 2, [[x3 + t, 0], [w, 0], [w, b], [x3, y(x3)]], c[1], [w, a]),
      cortes(w, a + 3, [[x1 + t, 0, x1, y(x1)], [x2 - t, 0, x2, y(x2)], [x3 + t, 0, x3, y(x3)]], s.bg, s.gap),
      column({ left: '8mm', right: '8mm', top: `${n(y(w * 0.1) + (largo ? 2 : 3))}mm`, bottom: '6mm' },
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w - 16, h: largo ? 9 : 14 + 14 * aire(tracks), lines: 2, em: 0.53, lh: 0.98, max: s.titleSize * (1 + 2 * aire(tracks)) }, { color: s.ink }),
        linea(fill(s.artistText, values), [s.listFont, 700, 8], { color: num, marginTop: '0.8mm' }),
        hueco(2.5),
        list(s, tracks, { numberColor: num }),
        linea(fill(s.infoText, values), [s.listFont, 700, 6], { color: s.ink, marginTop: '1.5mm' })));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    const pics = fotos(ctx, true);
    const c = papeles(s);
    const y = (x) => n(82 - (x * 22) / 120);
    const area = [120, 120];
    const on = lee(s.accent, s.ink, s.bg, '#FFFFFF');
    return page(s.bg,
      trozo(ctx, pics, 1, [[0, 0], [50, 0], [38, y(38)], [0, 82]], c[1], area),
      trozo(ctx, pics, 0, [[50, 0], [96, 0], [120, 34], [120, 60], [38, y(38)]], c[2], area),
      trozo(ctx, [], 0, [[96, 0], [120, 0], [120, 34]], pics.length ? c[1] : c[0], area),
      trozo(ctx, pics, 2, [[90, y(90)], [120, 60], [120, 120], [102, 120]], c[3], area),
      trozo(ctx, [], 0, [[0, 82], [90, y(90)], [102, 120], [0, 120]], s.accent, area),
      cortes(120, 120, [[50, 0, 38, y(38)], [96, 0, 120, 34], [0, 82, 120, 60], [90, y(90), 102, 120]], s.bg, s.gap),
      column({ left: '7mm', width: '84mm', top: '82mm', bottom: '6mm', justifyContent: 'flex-end', gap: '2mm' },
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: 84, h: 25, lines: 3, em: 0.53, lh: 0.94, max: 64 }, { color: on }),
        linea(fill(s.artistText, values), [s.listFont, 700, 9], { color: on }, 1)));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const pics = fotos(ctx, true);
    const c = papeles(s);
    const ang = [-24, 62, 104, 190, 262, 336];
    const color = [c[2], c[1], c[0], c[1], c[0]];
    const cual = [0, -1, 1, 2, -1];
    return page(s.bg, ...cual.map((k, i) => {
      const steps = Math.ceil((ang[i + 1] - ang[i]) / 15);
      const pts = [[60, 60], ...Array.from({ length: steps + 1 }, (_, j) => polar(64, ang[i] + ((ang[i + 1] - ang[i]) * j) / steps))];
      return trozo(ctx, k < 0 ? [] : pics, Math.max(0, k), pts, color[i], [120, 120]);
    }), cortes(120, 120, ang.slice(0, 5).map((a) => [60, 60, ...polar(66, a)]), s.bg, s.gap));
  },
  discText: (s) => ({ color: s.ink, band: s.bg }),
});

// ------------------------------------------------------------ Vinilo
/** El color del vinilo; si es el de la funda no se vería, así que va casi negro. */
const plastico = (s) => (contrastRatio(s.vinyl, s.accent) < 1.25 ? mix(s.vinyl, '#000000', 0.88) : s.vinyl);
/** Un vinilo visto de frente: surcos finos, una separación por canción y la galleta. `R`: radio de los surcos. */
function vinilo(s, tracks, { cx = 60, cy = 60, R = 57, filo = R, galleta }) {
  const pasta = plastico(s);
  const hacia = luminance(pasta) > 0.35 ? '#000000' : '#FFFFFF';
  const [fuera, dentro] = [R * 0.835, galleta + 3];
  // Las canciones de una cara, siete como mucho: con más no quedarían surcos.
  const secs = (tracks.length ? tracks : Array.from({ length: 10 }, () => ({}))).slice(0, Math.min(7, Math.ceil(tracks.length / 2) || 5)).map((t) => Math.max(60, t.seconds || 180));
  const total = secs.reduce((a, b) => a + b, 0);
  let at = 0;
  const pausas = secs.slice(0, -1).map((x) => { at += x; return fuera - ((fuera - dentro) * at) / total; });
  const paso = R * 0.0125;
  const c = (r, color, w) => `<circle cx="${cx}" cy="${cy}" r="${n(r)}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
  const surcos = (color, w) => {
    let out = '';
    for (let r = fuera; r > dentro; r -= paso) if (!pausas.some((q) => Math.abs(q - r) < paso * 0.75)) out += c(r, color, w);
    return out;
  };
  // El brillo: los mismos surcos, más claros, en dos cuñas enfrentadas.
  const cuna = (a, b) => `M${cx} ${cy}L${polar(R * 1.2, a, cx, cy).join(' ')}L${polar(R * 1.2, b, cx, cy).join(' ')}Z`;
  return `<defs><clipPath id="brillo"><path d="${cuna(28, 58)}${cuna(208, 238)}"/></clipPath></defs>
    <circle cx="${cx}" cy="${cy}" r="${filo}" fill="${pasta}"/>${surcos(mix(pasta, hacia, 0.2), 0.28)}<g clip-path="url(#brillo)">${surcos(mix(pasta, hacia, 0.42), 0.38)}</g>
    <circle cx="${cx}" cy="${cy}" r="${galleta}" fill="${s.second}"/>${c(galleta * 0.9, s.accent, n(galleta * 0.055))}${c(galleta * 0.79, s.accent, n(galleta * 0.055))}`;
}
const vinyl = template({
  id: 'vinyl-2', category: 'Objetos', name: 'Vinilo',
  description: 'La funda con el vinilo asomando; el disco es el propio vinilo, con sus surcos y su galleta.',
  colors: [['bg', 'Fondo de la lista', '#F1E7D6'], ['ink', 'Texto', '#2A1F18'], ['accent', 'Funda', '#C5401F'], ['second', 'Galleta', '#F0A83C'], ['vinyl', 'Vinilo', '#171514']],
  fonts: [['Título', 'title', 'Fraunces', 900, 24], ['Lista', 'list', 'DM Sans', 700, 8]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['sideA', 'Primera cara'], ['sideB', 'Segunda cara']],
  defaults: { sideA: 'Cara A', sideB: 'Cara B' },
  decorations: [{ key: 'decoDisc', label: 'Vinilo asomando' }],
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Azul noche', style: { bg: '#E8ECEC', ink: '#14233A', accent: '#1D4E89', second: '#E9C46A', vinyl: '#121416' } },
    { name: 'Vinilo rosa', style: { bg: '#FFF3EE', ink: '#4A1B2C', accent: '#F4B8B4', second: '#FFF3EE', vinyl: '#E2557F' } },
    { name: 'Botella', style: { bg: '#EFEBDC', ink: '#1C2B22', accent: '#1F4D3A', second: '#E6DDBF', vinyl: '#14100E' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w, h: alto } = panelOf(ctx);
    const largo = tracks.length > LISTA_LARGA;
    const asoma = s.decoDisc === false ? 0 : largo ? 9 : w > 130 ? 24 : 17;
    const cols = listColumns(s);
    const num = lee(s.bg, s.accent, s.ink);
    const w0 = w - asoma - 14;
    const caras = tracks.length >= 6 && (s.sideA || s.sideB);
    const row = { fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${s.listSize}pt`, color: s.ink, fontVariantNumeric: 'tabular-nums' };
    const fila = (t) => h('div', { style: { ...row, ...rowSizing(s, { minFactor: 1.1, maxFactor: 2.5 }), display: 'flex', alignItems: 'center', gap: '1.4mm' } },
      h('span', { text: String(t.number).padStart(2, '0'), style: { flex: 'none', color: t.numberColor || num } }), fitTitle(t), h('span', { text: t.duration, style: { flex: 'none' } }));
    const cara = (value, first) => (value ? h('div', { text: fill(value, values), style: {
      flex: 'none', fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: `${n(Math.min(10.5, s.listSize * 1.2))}pt`, lineHeight: 1.25, color: num,
      borderBottom: `0.4mm solid ${s.ink}`, marginTop: first ? 0 : '1.8mm', marginBottom: '0.5mm', paddingBottom: '0.4mm',
    } }) : null);
    const half = Math.ceil(tracks.length / 2);
    const [A, B] = [[cara(s.sideA, true), ...tracks.slice(0, half).map(fila)], [cara(s.sideB, cols === 2), ...tracks.slice(half).map(fila)]].map((x) => x.filter(Boolean));
    const listas = !caras ? splitColumns(tracks, cols).map((p) => fitList(p.map(fila))) : cols === 2 ? [fitList(A), fitList(B)] : [fitList([...A, ...B])];
    return layer({ background: s.bg, overflow: 'hidden' },
      asoma ? deco(s, 'decoDisc', () => abs({ right: 0, top: 0, bottom: 0, width: `${asoma}mm`, background: s.accent, overflow: 'hidden' },
        lamina(120, alto, vinilo(s, tracks, { cy: alto / 2, galleta: 20 }), { left: `${n(asoma - 119)}mm` }))) : null,
      column({ left: '8mm', width: `${w0}mm`, top: '7mm', bottom: '6mm' },
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w0, h: largo ? 9 : 15 + 36 * aire(tracks), lines: largo ? 2 : 3, em: 0.52, lh: 1, max: s.titleSize * (1 + 3 * aire(tracks)) }, { color: s.ink, letterSpacing: '-0.01em' }),
        linea(fill(s.artistText, values), [s.listFont, 700, 8.5], { color: s.ink, marginTop: '1mm' }),
        hueco(2.5),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, display: 'flex', gap: '4mm' } }, ...listas),
        linea(fill(s.infoText, values), [s.listFont, 700, 6], { color: s.ink, marginTop: '1.5mm' })));
  },
  renderCover(ctx) {
    const { style: s, values, tracks = [] } = ctx;
    const [foto] = fotos(ctx);
    const ancho = s.decoDisc === false ? 120 : 101;
    const on = lee(s.accent, s.bg, s.ink);
    // Sin foto, la funda lleva los surcos en franjas anchas.
    const franjas = [[76, s.second], [61, s.accent], [46, s.bg], [31, s.accent], [16, s.second]].map(([r, c]) => `<circle cx="${ancho}" cy="82" r="${r}" fill="${c}"/>`).join('');
    return page(s.bg,
      deco(s, 'decoDisc', () => svg(vinilo(s, tracks, { galleta: 20 }))),
      abs({ left: 0, top: 0, bottom: 0, width: `${ancho}mm`, background: s.accent },
        foto ? photoBox(foto.url, { style: { position: 'absolute', left: 0, right: 0, top: 0, height: '82mm' } }) : lamina(ancho, 82, franjas),
        column({ left: '7mm', right: '5mm', top: '85mm', bottom: '6mm', justifyContent: 'space-between' },
          titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: ancho - 12, h: 21, lines: 3, em: 0.52, lh: 0.98, max: 56 }, { color: on, letterSpacing: '-0.01em' }) || h('div'),
          linea(fill(s.artistText, values), [s.listFont, 700, 9], { color: on }, 1))));
  },
  renderDisc: ({ style: s, tracks = [] }) => page(plastico(s), svg(vinilo(s, tracks, { R: 59, filo: 86, galleta: 27 }))),
  discText: (s) => ({ color: lee(plastico(s), s.second, s.bg, '#FFFFFF') }),
  spine: (s) => ({ bg: s.accent, ink: lee(s.accent, s.bg, s.ink) }),
});

// ------------------------------------------------------------ Periódico
const filete = (s, w, style = {}) => h('div', { style: { height: `${w}mm`, background: s.ink, flex: 'none', ...style } });
/** Cabecera, filetes y línea de datos. */
function cabecera(s, values, w, alto) {
  const name = fill(s.mastheadText, values);
  const info = fill(s.infoText, values);
  return [
    titular(name, [s.titleFont, s.titleWeight], { w, h: alto, lines: 1, em: 0.52, lh: 1.08, max: alto / PT }, { color: lee(s.bg, s.accent, s.ink), textAlign: 'center' }),
    filete(s, 0.8, { marginTop: name ? '1mm' : 0 }), filete(s, 0.25, { marginTop: '0.5mm' }),
    info ? linea(info, [s.listFont, 700, 6.5], { color: s.ink, textAlign: 'center', padding: '0.7mm 0 0.5mm' }, 1) : null,
    info ? filete(s, 0.25) : null,
  ];
}
const newspaper = template({
  id: 'newspaper-2', category: 'Estéticas', name: 'Periódico',
  description: 'La primera plana de un diario: el título es el titular y las canciones, las columnas.',
  colors: [['bg', 'Papel', '#F1EDE3'], ['ink', 'Tinta', '#161514'], ['accent', 'Cabecera y números', '#161514']],
  fonts: [['Titular', 'title', 'Playfair Display', 900, 30], ['Columnas', 'list', 'Lora', 600, 8.4]],
  texts: [['mastheadText', 'Nombre del periódico'], ['titleText', 'Titular'], ['infoText', 'Línea de datos'], ['indexText', 'Rótulo de las canciones (portada)']],
  options: [{ key: 'dotSize', label: 'Tamaño de la trama', type: 'number', min: 0.7, max: 2.5, step: 0.1, unit: 'mm' }],
  defaults: { mastheadText: '{artista}', infoText: '[{fecha} · ]{pistas} canciones · {total}', indexText: 'Canciones', dotSize: 0.9 },
  textOn: [['ink', ['bg'], 4.5], ['accent', ['bg'], 4.5]],
  presets: [
    { name: 'Original', style: {} },
    { name: 'Salmón', style: { bg: '#F6D9C4', ink: '#1D1916', accent: '#8E2418' } },
    { name: 'Azul de prensa', style: { bg: '#F4F3EE', ink: '#15233B', accent: '#1B4C8C' } },
    { name: 'Tabloide', style: { bg: '#FFFFFF', ink: '#121212', accent: '#CC1414' } },
  ],
  columns: false,
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const { w } = panelOf(ctx);
    const [foto] = fotos(ctx);
    const [dark, light] = orden(s.ink, s.bg);
    const w0 = w - 14;
    const largo = tracks.length > LISTA_LARGA;
    const cols = s._cols || (tracks.length > 5 ? 2 : 1);
    const num = lee(s.bg, s.accent, s.ink);
    const altoFoto = Math.round(24 + 20 * aire(tracks));
    const row = { fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${s.listSize}pt`, color: s.ink };
    const cifras = { flex: 'none', fontVariantNumeric: 'lining-nums tabular-nums' };
    const fino = mix(s.bg, s.ink, 0.45);
    const listas = splitColumns(tracks, cols).map((part, i) => fitList(part.map((t, k) => h('div', {
      style: { ...row, ...rowSizing(s, { minFactor: 1.15, maxFactor: tracks.length > 5 ? 3.4 : 2.2 }), display: 'flex', alignItems: 'center', gap: '1.4mm', borderTop: k && !largo ? `0.25mm solid ${fino}` : 'none' },
    },
    h('span', { text: String(t.number), style: { ...cifras, minWidth: '1.35em', fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontSize: '1.2em', lineHeight: 1, color: t.numberColor || num } }),
    fitTitle(t, { lineHeight: 1.2 }), h('span', { text: t.duration, style: cifras }))),
    i ? { borderLeft: `0.25mm solid ${s.ink}`, paddingLeft: '2.5mm', marginLeft: '2.5mm' } : {}));
    return layer({ background: s.bg },
      column({ left: '7mm', right: '7mm', top: '5mm', bottom: '6mm' },
        ...cabecera(s, values, w0, largo ? 7 : 10),
        titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: w0, h: largo ? 9 : 14, lines: 2, em: 0.5, lh: 1.02, max: s.titleSize }, { color: s.ink, textAlign: 'center', margin: '1.6mm 0' }),
        foto && !largo ? h('div', { style: { position: 'relative', height: `${altoFoto}mm`, flex: 'none', marginBottom: '1.6mm' } }, tramada(ctx, foto, { w: w0, h: altoFoto, d: s.dotSize, dark, light })) : null,
        filete(s, 0.4, { marginBottom: '1.4mm' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, display: 'flex' } }, ...listas)));
  },
  renderCover(ctx) {
    const { style: s, values, tracks = [] } = ctx;
    const [foto] = fotos(ctx);
    const [dark, light] = orden(s.ink, s.bg);
    const num = lee(s.bg, s.accent, s.ink);
    // Tantas canciones como quepan en la columna, contando las de dos líneas.
    const caben = (alto, chars) => { let left = alto; return tracks.filter((t) => { left -= Math.ceil((t.title.length + 3) / chars) * 3.1 + 1.7; return left >= 0; }); };
    const entrada = (t) => h('div', { style: { flex: 'none', borderTop: `0.25mm solid ${mix(s.bg, s.ink, 0.5)}`, padding: '0.7mm 0', fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: '7.2pt', lineHeight: 1.2, color: s.ink } },
      h('span', { text: `${t.number}  `, style: { color: num, fontFamily: fontStack(s.titleFont), fontWeight: s.titleWeight, fontVariantNumeric: 'lining-nums' } }), h('span', { text: t.title }));
    const rotulo = linea(fill(s.indexText, values), [s.titleFont, s.titleWeight, 9.5], { color: num, marginBottom: '0.8mm' }, 1);
    const altoFoto = 50;
    const [enColumna, abajo] = [caben(44, 23), caben(66, 24)];
    return page(s.bg, column({ left: '7mm', right: '7mm', top: '5mm', height: '109mm' },
      ...cabecera(s, values, 106, 14),
      titular(fill(s.titleText, values), [s.titleFont, s.titleWeight], { w: 106, h: foto ? 33 : 54, lines: foto ? 3 : 4, em: 0.5, lh: 0.98, max: 110 }, { color: s.ink, margin: '2mm 0', letterSpacing: '-0.01em' }),
      foto ? h('div', { style: { flex: '1 1 auto', minHeight: 0, display: 'flex', gap: '3mm', alignItems: 'flex-end' } },
        h('div', { style: { position: 'relative', width: '70mm', height: `${altoFoto}mm`, flex: 'none' } }, tramada(ctx, foto, { w: 70, h: altoFoto, d: s.dotSize, dark, light })),
        h('div', { style: { flex: '1 1 0', minWidth: 0, height: `${altoFoto}mm`, overflow: 'hidden' } }, rotulo, ...enColumna.map(entrada)))
        : h('div', { style: { flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } }, filete(s, 0.8, { marginBottom: '1.4mm' }), rotulo,
          h('div', { style: { height: '24mm', display: 'flex', gap: '3mm', overflow: 'hidden', flex: 'none' } },
            ...splitColumns(abajo, Math.min(3, Math.max(1, abajo.length))).map((p) => h('div', { style: { flex: '1 1 0', minWidth: 0 } }, ...p.map(entrada)))))));
  },
  renderDisc(ctx) {
    const { style: s } = ctx;
    const [foto] = fotos(ctx);
    const [dark, light] = orden(s.ink, s.bg);
    // Columnas de líneas en redondo, con finales de párrafo; la foto ocupa una mitad.
    const lineas = (from, to) => Array.from({ length: 12 }, (_, i) => {
      const r = 25 + i * 1.8;
      const b = i % 5 === 3 ? from + (to - from) * 0.6 : to;
      return `<path d="M${polar(r, from).join(' ')}A${n(r)} ${n(r)} 0 0 1 ${polar(r, b).join(' ')}" fill="none" stroke="${s.ink}" stroke-width="0.55"/>`;
    }).join('');
    const ejes = foto ? [90, 150, 210] : [0, 60, 120, 180, 240, 300];
    const rayas = (foto ? ejes.slice(1) : ejes).map((a) => `<path d="M${polar(23.5, a).join(' ')}L${polar(47, a).join(' ')}" stroke="${s.ink}" stroke-width="0.3"/>`).join('');
    return page(s.bg,
      foto ? abs({ left: '13mm', top: '13mm', width: '94mm', height: '47mm', overflow: 'hidden', borderRadius: '47mm 47mm 0 0' }, tramada(ctx, foto, { w: 94, h: 47, d: s.dotSize * 1.2, dark, light }, { left: 0, top: 0 })) : null,
      svg(circulo(22.8, `fill="${s.bg}"`) + aro(48.8, 0.9, s.ink) + aro(47.4, 0.3, s.ink) + aro(22, 0.7, s.ink) + aro(23, 0.25, s.ink) + rayas + ejes.map((a) => lineas(a + 3.5, a + 56.5)).join('')));
  },
  discText: (s) => ({ color: s.ink }),
});

export default [sangre, trama, duo, contactos, archivo, dinamico, vinyl, newspaper];
