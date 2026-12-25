// Collages: usan las fotos de «Imágenes → Fotos para collages» (o, si no
// hay, la imagen de fondo troceada). Tú eliges cuántas fotos y cómo.
import { template, h, rgba, text, fill, layer, column, list, deco, photoList, photoBox, seeded, panelOf, fontStack } from './factory.js';

const C = 'Collage';

/**
 * Rectángulos (en fracciones de 0 a 1) para n fotos.
 * layout: grid | mosaic | strips | rows
 */
export function collageRects(n, layout = 'grid', seed = 1) {
  n = Math.max(1, Math.min(24, Math.round(n) || 1));
  if (layout === 'strips') return Array.from({ length: n }, (_, i) => ({ x: i / n, y: 0, w: 1 / n, h: 1 }));
  if (layout === 'rows') return Array.from({ length: n }, (_, i) => ({ x: 0, y: i / n, w: 1, h: 1 / n }));
  if (layout === 'mosaic') {
    // Se parte siempre el rectángulo más grande por su lado largo.
    const r = seeded(seed * 131 + n);
    const rects = [{ x: 0, y: 0, w: 1, h: 1 }];
    while (rects.length < n) {
      rects.sort((a, b) => b.w * b.h - a.w * a.h);
      const a = rects.shift();
      const t = 0.38 + r() * 0.24;
      if (a.w >= a.h) rects.push({ ...a, w: a.w * t }, { ...a, x: a.x + a.w * t, w: a.w * (1 - t) });
      else rects.push({ ...a, h: a.h * t }, { ...a, y: a.y + a.h * t, h: a.h * (1 - t) });
    }
    return rects.sort((a, b) => a.y - b.y || a.x - b.x);
  }
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const out = [];
  for (let row = 0; row < rows; row += 1) {
    const inRow = row === rows - 1 ? n - cols * (rows - 1) : cols;
    for (let c = 0; c < inRow; c += 1) out.push({ x: c / inRow, y: row / rows, w: 1 / inRow, h: 1 / rows });
  }
  return out;
}

const FALLBACKS = [['#E76F51', '#F4A261'], ['#2A9D8F', '#8AB17D'], ['#264653', '#2A9D8F'], ['#E9C46A', '#F4A261'], ['#6D597A', '#B56576'], ['#355070', '#6D597A'], ['#EAAC8B', '#E56B6F'], ['#3D5A80', '#98C1D9']];

/**
 * Pinta el collage en una caja absoluta. Con una sola foto disponible,
 * cada hueco enseña un trozo distinto de ella (la foto troceada).
 */
function collage(photos, rects, { gap = 1, radius = 0, filter = '', bg = 'transparent' } = {}) {
  const single = photos.length === 1;
  return h('div', { style: { position: 'absolute', inset: 0, background: bg } },
    ...rects.map((r, i) => {
      const style = {
        position: 'absolute', left: `calc(${r.x * 100}% + ${gap / 2}mm)`, top: `calc(${r.y * 100}% + ${gap / 2}mm)`,
        width: `calc(${r.w * 100}% - ${gap}mm)`, height: `calc(${r.h * 100}% - ${gap}mm)`, borderRadius: `${radius}mm`, overflow: 'hidden',
      };
      if (single) {
        return h('div', { style },
          h('img', { src: photos[0], style: {
            position: 'absolute', width: `${100 / r.w}%`, height: `${100 / r.h}%`, left: `${(-r.x / r.w) * 100}%`, top: `${(-r.y / r.h) * 100}%`, objectFit: 'cover', filter,
          } }));
      }
      return photoBox(photos.length ? photos[i % photos.length] : null, { style, filter, seed: i + 1, fallback: FALLBACKS[i % FALLBACKS.length] });
    }));
}

const FILTER = { key: 'photoFilter', label: 'Filtro', type: 'select', options: [
  { value: '', label: 'Ninguno' }, { value: 'grayscale(1)', label: 'Blanco y negro' }, { value: 'sepia(.55) saturate(1.2)', label: 'Sepia' },
  { value: 'saturate(1.6) contrast(1.1)', label: 'Saturado' }, { value: 'contrast(.9) brightness(1.08) saturate(.75)', label: 'Lavado' },
] };
const COUNT = (max = 16, label = 'Número de fotos') => ({ key: 'photoCount', label, type: 'number', min: 1, max, step: 1, help: 'Si hay menos fotos que huecos, se repiten. Con una sola foto, se divide entre los huecos.' });

// ------------------------------------------------------------ Collage dinámico
const dinamico = template({
  id: 'c-dinamico', category: C, name: 'Collage dinámico',
  description: 'Permite elegir cuántas fotos se muestran, su distribución y la posición de la lista.',
  colors: [['bg', 'Fondo y separación', '#111111'], ['card', 'Fondo de la lista', '#111111'], ['ink', 'Texto', '#FFFFFF'], ['accent', 'Números', '#FF4D6D']],
  fonts: [['Título', 'title', 'Unbounded', 800, 18], ['Lista', 'list', 'Inter', 600, 6.2]],
  options: [
    COUNT(24),
    { key: 'layout', label: 'Distribución', type: 'select', options: [{ value: 'mosaic', label: 'Mosaico' }, { value: 'grid', label: 'Rejilla' }, { value: 'strips', label: 'Tiras verticales' }, { value: 'rows', label: 'Bandas' }] },
    { key: 'seed', label: 'Barajar el mosaico', type: 'number', min: 1, max: 99, step: 1, when: (s) => s.layout === 'mosaic' },
    { key: 'place', label: 'La lista', type: 'select', options: [{ value: 'below', label: 'Debajo del collage' }, { value: 'side', label: 'Al lado' }, { value: 'over', label: 'Encima, en una tarjeta' }] },
    { key: 'share', label: 'Espacio del collage', type: 'number', min: 25, max: 75, step: 1, unit: '%', when: (s) => s.place !== 'over' },
    { key: 'gap', label: 'Separación', type: 'number', min: 0, max: 5, step: 0.2, unit: 'mm' },
    { key: 'radius', label: 'Esquinas', type: 'number', min: 0, max: 8, step: 0.5, unit: 'mm' },
    FILTER,
  ],
  defaults: { photoCount: 6, layout: 'mosaic', seed: 3, place: 'below', share: 50, gap: 1.2, radius: 0, photoFilter: '' },
  presets: [
    { name: 'Noche', style: {} },
    { name: 'Papel', style: { bg: '#F4EFE6', card: '#F4EFE6', ink: '#1E1A16', accent: '#D1495B', radius: 2, gap: 2 } },
    { name: 'Tarjeta', style: { place: 'over', photoCount: 9, layout: 'grid', gap: 0, card: '#FFFFFF', ink: '#111111', accent: '#3A86FF' } },
    { name: 'Tiras', style: { layout: 'strips', photoCount: 5, place: 'side', share: 45, photoFilter: 'grayscale(1)', accent: '#FFD60A' } },
  ],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const rects = collageRects(s.photoCount, s.layout, s.seed);
    const pics = collage(photoList(ctx), rects, { gap: s.gap, radius: s.radius, filter: s.photoFilter });
    const body = (style) => h('div', { style: { display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, ...style } },
      text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance', letterSpacing: '-0.02em' }),
      text(fill(s.artistText, values), [s.listFont, 700, 6.8], { color: s.accent, flex: 'none', margin: '1mm 0 3mm' }),
      list(s, tracks, { numberKind: 'pad' }),
      text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, flex: 'none', marginTop: '2mm' }));
    if (s.place === 'over') {
      return layer({ background: s.bg }, h('div', { style: { position: 'absolute', inset: `${s.gap / 2}mm` } }, pics),
        body({ position: 'absolute', left: '10mm', right: '10mm', top: '14mm', bottom: '14mm', background: rgba(s.card, 0.92), borderRadius: '3mm', padding: '6mm', boxSizing: 'border-box', boxShadow: `0 1.5mm 5mm ${rgba('#000000', 0.35)}` }));
    }
    const side = s.place === 'side';
    const p = s.gap / 2;
    return layer({ background: s.bg, display: 'flex', flexDirection: side ? 'row' : 'column' },
      h('div', { style: { position: 'relative', flex: `0 0 ${s.share}%`, margin: `${p}mm` } }, pics),
      body({ flex: '1 1 auto', background: s.card, padding: side ? '7mm 6mm' : '4mm 8mm 6mm' }));
  },
  renderCover(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.bg },
      h('div', { style: { position: 'absolute', inset: `${s.gap / 2}mm` } }, collage(photoList(ctx), collageRects(Math.max(s.photoCount, 4), s.layout, s.seed + 1), { gap: s.gap, radius: s.radius, filter: s.photoFilter })),
      h('div', { style: { position: 'absolute', left: '8mm', bottom: '8mm', background: s.card, padding: '3mm 4mm', maxWidth: '80%', borderRadius: `${s.radius}mm` } },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize * 1.2], { color: s.ink, lineHeight: 1 }),
        text(fill(s.artistText, values), [s.listFont, 700, 7], { color: s.accent, marginTop: '1mm' })));
  },
});

// ------------------------------------------------------------ Polaroids
const polaroids = template({
  id: 'c-polaroids', category: C, name: 'Polaroids esparcidas',
  description: 'Fotos instantáneas esparcidas sobre una mesa y la lista en una nota.',
  colors: [['bg', 'Mesa', '#C9B79C'], ['card', 'Nota', '#FFF8E1'], ['ink', 'Texto', '#2B2118'], ['accent', 'Números', '#C0392B']],
  fonts: [['Título', 'title', 'Permanent Marker', 400, 15], ['Lista', 'list', 'Caveat', 600, 8.8]],
  options: [COUNT(8), { key: 'seed', label: 'Barajar', type: 'number', min: 1, max: 99, step: 1 }, FILTER],
  defaults: { photoCount: 4, seed: 5, photoFilter: 'contrast(.9) brightness(1.08) saturate(.75)' },
  decorations: [{ key: 'decoTape', label: 'Celo' }, { key: 'decoGrain', label: 'Textura de madera' }],
  presets: [{ name: 'Madera', style: {} }, { name: 'Corcho', style: { bg: '#B08355', card: '#FFFFFF' } }, { name: 'Negro', style: { bg: '#1C1C1C', card: '#F4F4F4', ink: '#1C1C1C', photoFilter: 'grayscale(1)' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const pics = photoList(ctx);
    const r = seeded(s.seed * 7 + 1);
    const n = Math.max(1, Math.min(8, Math.round(s.photoCount)));
    const size = n <= 2 ? 36 : n <= 4 ? 30 : 25;
    const polas = Array.from({ length: n }, (_, i) => {
      const x = 3 + ((i + 0.5) / n) * (panelOf(ctx).w - size - 6) - size / 4 + (r() - 0.5) * 8;
      const y = 3 + r() * 12 + (i % 2) * 5;
      return h('div', { style: { position: 'absolute', left: `${x.toFixed(1)}mm`, top: `${y.toFixed(1)}mm`, width: `${size}mm`, background: '#FDFDF8', padding: '1.6mm 1.6mm 5.5mm', boxSizing: 'border-box', transform: `rotate(${((r() - 0.5) * 18).toFixed(1)}deg)`, boxShadow: `0 0.8mm 1.8mm ${rgba('#000000', 0.35)}` } },
        photoBox(pics.length ? pics[i % pics.length] : null, { style: { width: '100%', aspectRatio: '1', height: `${size - 3.2}mm` }, filter: s.photoFilter, seed: i + 2, fallback: FALLBACKS[i % FALLBACKS.length] }),
        deco(s, 'decoTape', () => h('div', { style: { position: 'absolute', left: '30%', top: '-2mm', width: '40%', height: '4mm', background: rgba('#FFFFFF', 0.55), transform: `rotate(${((r() - 0.5) * 10).toFixed(1)}deg)` } })));
    });
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoGrain', () => h('div', { style: { position: 'absolute', inset: 0, background: `repeating-linear-gradient(92deg, ${rgba('#000000', 0.05)} 0 0.4mm, transparent 0.4mm 2.6mm)` } })),
      ...polas,
      column({ left: '8mm', right: '8mm', top: `${size + 16}mm`, bottom: '6mm', background: s.card, padding: '4mm 5mm', boxSizing: 'border-box', transform: 'rotate(-1.2deg)', boxShadow: `0 0.8mm 2mm ${rgba('#000000', 0.3)}` },
        h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '3mm', flex: 'none' } },
          text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.05 }),
          text(fill(s.artistText, values), [s.listFont, 700, s.listSize], { color: s.accent })),
        list(s, tracks, { numberKind: 'dot' })));
  },
});

// ------------------------------------------------------------ Recortes
const RANSOM = [['Anton', 400, '#111111', '#FFFFFF'], ['Playfair Display', 900, '#FFFFFF', '#111111'], ['Bungee', 400, '#E63946', '#F1FAEE'], ['Courier Prime', 700, '#111111', '#FFE066'], ['Abril Fatface', 400, '#1D3557', '#A8DADC'], ['Archivo Black', 400, '#FFFFFF', '#E63946'], ['Special Elite', 400, '#111111', '#F4F1DE']];
const recortes = template({
  id: 'c-recortes', category: C, name: 'Recortes',
  description: 'Fanzine recortado a mano: fotos rasgadas, celo y título de letras recortadas.',
  colors: [['bg', 'Fondo', '#EDE6D6'], ['ink', 'Texto', '#111111'], ['accent', 'Números', '#E63946']],
  fonts: [['Lista', 'list', 'Special Elite', 400, 6.6]],
  options: [COUNT(6), { key: 'seed', label: 'Barajar', type: 'number', min: 1, max: 99, step: 1 }, FILTER, { key: 'ransom', label: 'Título de letras recortadas', type: 'toggle' }],
  defaults: { photoCount: 3, seed: 2, photoFilter: 'grayscale(1)', ransom: true },
  decorations: [{ key: 'decoTape', label: 'Celo' }],
  presets: [{ name: 'Fotocopia', style: {} }, { name: 'Color', style: { photoFilter: 'saturate(1.6) contrast(1.1)', bg: '#F7D6E0', accent: '#3A0CA3' } }, { name: 'Negro', style: { bg: '#141414', ink: '#F5F5F5', accent: '#FFD60A' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const r = seeded(s.seed * 17 + 3);
    const pics = photoList(ctx);
    const n = Math.max(1, Math.min(6, Math.round(s.photoCount)));
    // Polígono «rasgado»: bordes con mordiscos al azar.
    const torn = () => {
      const pts = [];
      const steps = 9;
      for (let i = 0; i <= steps; i += 1) pts.push(`${(i / steps) * 100}% ${(r() * 4).toFixed(1)}%`);
      for (let i = steps; i >= 0; i -= 1) pts.push(`${(i / steps) * 100}% ${(96 + r() * 4).toFixed(1)}%`);
      return `polygon(${pts.join(', ')})`;
    };
    const W = panelOf(ctx).w;
    const w = W / Math.min(n, 3) + 6;
    const pieces = Array.from({ length: n }, (_, i) => {
      const row = i < 3 ? 0 : 1;
      const col = i % 3;
      const per = Math.min(n - row * 3, 3);
      const x = (col * (W - w)) / Math.max(1, per - 1) + (r() - 0.5) * 4;
      const y = 4 + row * 26 + (r() - 0.5) * 6;
      return h('div', { style: { position: 'absolute', left: `${x.toFixed(1)}mm`, top: `${y.toFixed(1)}mm`, width: `${w.toFixed(1)}mm`, height: n > 3 ? '30mm' : '48mm', transform: `rotate(${((r() - 0.5) * 8).toFixed(1)}deg)` } },
        photoBox(pics.length ? pics[i % pics.length] : null, { style: { position: 'absolute', inset: 0, clipPath: torn() }, filter: s.photoFilter, seed: i + 5, fallback: FALLBACKS[(i + 2) % FALLBACKS.length] }),
        deco(s, 'decoTape', () => h('div', { style: { position: 'absolute', right: '-2mm', top: '-1mm', width: '12mm', height: '4mm', background: rgba('#F5E6A8', 0.75), transform: 'rotate(35deg)' } })));
    });
    const title = fill(s.titleText, values);
    const titleEl = s.ransom
      ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.6mm', flex: 'none', marginBottom: '2mm' } },
        ...[...title].map((ch, i) => {
          if (ch === ' ') return h('span', { style: { width: '2.5mm' } });
          const [font, weight, color, bg] = RANSOM[Math.floor(r() * RANSOM.length)];
          return h('span', { text: ch, style: { fontFamily: fontStack(font), fontWeight: weight, fontSize: `${12 + r() * 6}pt`, color, background: bg, padding: '0.2mm 0.8mm', lineHeight: 1.1, transform: `rotate(${((r() - 0.5) * 12).toFixed(1)}deg)`, display: 'inline-block', boxShadow: `0.3mm 0.3mm 0 ${rgba('#000000', 0.25)}` } });
        }))
      : text(title.toUpperCase(), ['Anton', 400, 22], { color: s.ink, flex: 'none', marginBottom: '2mm' });
    const top = n > 3 ? 62 : 56;
    return layer({ background: s.bg, overflow: 'hidden' }, ...pieces,
      column({ left: '8mm', right: '8mm', top: `${top}mm`, bottom: '6mm' },
        titleEl,
        text(fill(s.artistText, values), [s.listFont, 400, 7], { color: s.accent, flex: 'none', marginBottom: '2mm' }),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Hoja de contactos
const contactos = template({
  id: 'c-contactos', category: C, name: 'Hoja de contactos',
  description: 'Negativos en tiras numeradas, con la foto elegida marcada en rojo.',
  colors: [['bg', 'Papel', '#F3F1EC'], ['film', 'Película', '#1A1714'], ['marker', 'Rotulador', '#E0301E'], ['ink', 'Texto', '#1A1714'], ['accent', 'Números', '#E0301E']],
  fonts: [['Título', 'title', 'Permanent Marker', 400, 15], ['Lista', 'list', 'IBM Plex Mono', 500, 5.8]],
  options: [COUNT(18), { key: 'perRow', label: 'Fotos por tira', type: 'number', min: 2, max: 6, step: 1 }, { key: 'pick', label: 'Foto marcada', type: 'number', min: 0, max: 18, step: 1, help: '0 = ninguna' }, FILTER],
  defaults: { photoCount: 8, perRow: 4, pick: 2, photoFilter: 'grayscale(1)' },
  presets: [{ name: 'B/N', style: {} }, { name: 'Color', style: { photoFilter: '', film: '#3B2A1A' } }, { name: 'Azul', style: { marker: '#1F6FEB', accent: '#1F6FEB' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const pics = photoList(ctx);
    const n = Math.max(1, Math.min(18, Math.round(s.photoCount)));
    const per = Math.max(2, Math.min(6, Math.round(s.perRow)));
    const rowsN = Math.ceil(n / per);
    const stripH = Math.min(22, 54 / rowsN);
    const frameW = (panelOf(ctx).w - 20 - (per - 1)) / per;
    const strips = Array.from({ length: rowsN }, (_, row) => h('div', { style: { position: 'relative', height: `${stripH}mm`, background: s.film, display: 'flex', gap: '1mm', padding: '2.2mm 2mm', boxSizing: 'border-box', flex: 'none' } },
      h('div', { style: { position: 'absolute', left: 0, right: 0, top: '0.6mm', height: '1mm', background: `repeating-linear-gradient(90deg, transparent 0 1.2mm, ${rgba('#FFFFFF', 0.7)} 1.2mm 2.4mm, transparent 2.4mm 3.6mm)` } }),
      h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: '0.6mm', height: '1mm', background: `repeating-linear-gradient(90deg, transparent 0 1.2mm, ${rgba('#FFFFFF', 0.7)} 1.2mm 2.4mm, transparent 2.4mm 3.6mm)` } }),
      ...Array.from({ length: per }, (_, c) => {
        const i = row * per + c;
        if (i >= n) return h('div', { style: { width: `${frameW}mm`, flex: 'none' } });
        return h('div', { style: { position: 'relative', width: `${frameW}mm`, flex: 'none' } },
          photoBox(pics.length ? pics[i % pics.length] : null, { style: { position: 'absolute', inset: 0 }, filter: s.photoFilter, seed: i + 1, fallback: ['#555', '#999'] }),
          text(String(i + 1), ['IBM Plex Mono', 500, 3.6], { position: 'absolute', left: '0.4mm', bottom: '-1.9mm', color: '#F4C430' }),
          i + 1 === Math.round(s.pick) ? h('div', { style: { position: 'absolute', inset: '-1.6mm', border: `0.7mm solid ${s.marker}`, borderRadius: '45% 55% 50% 50% / 55% 45% 55% 45%', transform: 'rotate(-4deg)' } }) : null);
      })));
    return layer({ background: s.bg },
      column({ inset: '6mm 8mm' },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '1.5mm', flex: 'none' } }, ...strips),
        h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '3mm', margin: '3.5mm 0 2mm', flex: 'none' } },
          text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.marker, transform: 'rotate(-2deg)' }),
          text(fill(s.artistText, values), [s.listFont, 600, 6.5], { color: s.ink })),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Bento
const bento = template({
  id: 'c-bento', category: C, name: 'Bento',
  description: 'Recuadros redondeados con fotos, título y lista, como el panel de una aplicación.',
  colors: [['bg', 'Fondo', '#EDEBE6'], ['tile', 'Cajas', '#FFFFFF'], ['hero', 'Caja del título', '#1F1F1F'], ['heroInk', 'Texto del título', '#FFFFFF'], ['ink', 'Texto', '#1F1F1F'], ['accent', 'Números', '#FF6B35']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 20], ['Lista', 'list', 'Inter', 500, 6]],
  options: [{ key: 'radius', label: 'Esquinas', type: 'number', min: 0, max: 8, step: 0.5, unit: 'mm' }, FILTER],
  defaults: { radius: 4, photoFilter: '' },
  presets: [{ name: 'Claro', style: {} }, { name: 'Oscuro', style: { bg: '#0E0E10', tile: '#1C1C20', hero: '#FF6B35', heroInk: '#0E0E10', ink: '#F2F2F2', accent: '#FF6B35' } }, { name: 'Pastel', style: { bg: '#F6EEE3', tile: '#FFFFFF', hero: '#B8E0D2', heroInk: '#1D3B33', accent: '#D6336C' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const pics = photoList(ctx);
    const R = `${s.radius}mm`;
    const pic = (area, i) => photoBox(pics.length ? pics[i % pics.length] : null, { style: { gridArea: area, borderRadius: R }, filter: s.photoFilter, seed: i + 1, fallback: FALLBACKS[i % FALLBACKS.length] });
    return layer({ background: s.bg, padding: '5mm', boxSizing: 'border-box', display: 'grid', gap: '2.2mm', gridTemplateColumns: '1fr 1fr 1fr', gridTemplateRows: '32mm 1fr 1fr',
      gridTemplateAreas: '"hero hero p1" "p2 list list" "p3 list list"' },
    h('div', { style: { gridArea: 'hero', background: s.hero, borderRadius: R, padding: '4mm 5mm', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minWidth: 0, overflow: 'hidden' } },
      text(fill(s.artistText, values), [s.listFont, 600, 6.5], { color: s.heroInk, opacity: 0.75 }),
      text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.heroInk, lineHeight: 0.95, textWrap: 'balance' })),
    pic('p1', 0), pic('p2', 1), pic('p3', 2),
    h('div', { style: { gridArea: 'list', background: s.tile, borderRadius: R, padding: '4mm', display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 } },
      list(s, tracks, { numberKind: 'pad' }),
      text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.55, flex: 'none', marginTop: '1.5mm' })));
  },
});

// ------------------------------------------------------------ Franjas diagonales
const franjas = template({
  id: 'c-franjas', category: C, name: 'Franjas diagonales',
  description: 'Las fotos en franjas inclinadas que cruzan la parte superior.',
  colors: [['bg', 'Fondo', '#0F0F12'], ['line', 'Separación', '#0F0F12'], ['ink', 'Texto', '#F5F5F5'], ['accent', 'Números', '#00E5A0']],
  fonts: [['Título', 'title', 'Big Shoulders Display', 800, 34], ['Lista', 'list', 'Space Grotesk', 500, 6.2]],
  options: [COUNT(8, 'Número de franjas'), { key: 'angle', label: 'Inclinación', type: 'number', min: -30, max: 30, step: 1, unit: '°' }, { key: 'bandH', label: 'Alto de las franjas', type: 'number', min: 30, max: 75, step: 1, unit: 'mm' }, FILTER],
  defaults: { photoCount: 5, angle: -14, bandH: 52, photoFilter: '' },
  presets: [{ name: 'Neón', style: {} }, { name: 'Claro', style: { bg: '#F3F0EA', line: '#F3F0EA', ink: '#111111', accent: '#FF3D00' } }, { name: 'B/N', style: { photoFilter: 'grayscale(1)', accent: '#FFFFFF' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const n = Math.max(1, Math.min(8, Math.round(s.photoCount)));
    const pics = photoList(ctx);
    const skew = Math.tan((s.angle * Math.PI) / 180) * s.bandH;
    const w = (panelOf(ctx).w + Math.abs(skew)) / n;
    const t0 = Math.min(0, skew);
    const g = 0.6; // media separación
    const strips = Array.from({ length: n }, (_, i) => {
      const l = t0 + i * w + (i ? g : 0);
      const r = t0 + (i + 1) * w - (i < n - 1 ? g : 0);
      const pts = `${l.toFixed(2)}mm 0, ${r.toFixed(2)}mm 0, ${(r - skew).toFixed(2)}mm 100%, ${(l - skew).toFixed(2)}mm 100%`;
      return photoBox(pics.length ? pics[i % pics.length] : null, { style: { position: 'absolute', inset: 0, clipPath: `polygon(${pts})` }, filter: s.photoFilter, seed: i + 4, fallback: FALLBACKS[i % FALLBACKS.length] });
    });
    return layer({ background: s.bg, overflow: 'hidden' },
      h('div', { style: { position: 'absolute', left: 0, right: 0, top: 0, height: `${s.bandH}mm`, overflow: 'hidden', background: s.line } }, ...strips),
      column({ left: '8mm', right: '8mm', top: `${s.bandH + 4}mm`, bottom: '6mm' },
        h('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '3mm', flex: 'none' } },
          text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.9, textWrap: 'balance' }),
          text(fill(s.artistText, values), [s.listFont, 600, 6.5], { color: s.accent, textAlign: 'right' })),
        h('div', { style: { height: '3mm', flex: 'none' } }),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

export default [dinamico, polaroids, recortes, contactos, bento, franjas];
