// Plantillas con la imagen de fondo como protagonista (pestaña «Imágenes»).
// Sin imagen se ven con un relleno de color, para probarlas antes.
import { template, h, rgba, text, fill, layer, column, list, deco, bgPhoto, photoBox } from './factory.js';
import { coverTitle } from './kit.js';

const C = 'Con foto';

/** Portada: la foto entera con el título encima (la usan varias). */
function photoCover(ctx, { shade = 0.55, align = 'flex-end' } = {}) {
  const { style: s, values } = ctx;
  return layer({ background: s.bg || '#111' },
    photoBox(bgPhoto(ctx), { style: { position: 'absolute', inset: 0 }, filter: s.photoFilter || '' }),
    h('div', { style: { position: 'absolute', inset: 0, background: `linear-gradient(transparent 40%, ${rgba('#000000', shade)})` } }),
    column({ inset: '9mm', justifyContent: align },
      coverTitle(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, 8], { color: '#FFFFFF', letterSpacing: '0.2em', lineHeight: 1.3, opacity: 0.9, marginBottom: '2.4mm', textWrap: 'balance' }, 2, 12),
      coverTitle(fill(s.titleText, values), [s.titleFont, s.titleWeight, Math.max(26, s.titleSize * 1.2)], { color: '#FFFFFF', lineHeight: 0.98, textWrap: 'balance' }, 3, 50)));
}

const PHOTO_FILTER = { key: 'photoFilter', label: 'Filtro de la foto', type: 'select', options: [
  { value: '', label: 'Ninguno' }, { value: 'grayscale(1)', label: 'Blanco y negro' }, { value: 'grayscale(1) contrast(1.35)', label: 'B/N con contraste' },
  { value: 'sepia(.6) saturate(1.2)', label: 'Sepia' }, { value: 'saturate(1.6) contrast(1.1)', label: 'Saturado' }, { value: 'contrast(.9) brightness(1.08) saturate(.75)', label: 'Lavado' }, { value: 'contrast(.55) brightness(1.4)', label: 'Muy clara' },
] };

// ------------------------------------------------------------ Foto a sangre
const sangre = template({
  id: 'f-sangre', category: C, name: 'Foto a sangre',
  description: 'La foto a página completa, con la lista sobre un degradado.',
  colors: [['bg', 'Fondo', '#0D0D0D'], ['ink', 'Texto', '#FFFFFF'], ['accent', 'Números', '#FFD166']],
  fonts: [['Título', 'title', 'Bebas Neue', 400, 34], ['Lista', 'list', 'Inter', 600, 6.4]],
  options: [PHOTO_FILTER, { key: 'shade', label: 'Oscurecer la foto', type: 'opacity' }],
  defaults: { photoFilter: '', shade: 0.75 },
  presets: [{ name: 'Noche', style: {} }, { name: 'Claro', style: { bg: '#FFFFFF', ink: '#111111', accent: '#8E0F1A', shade: 0.85, photoFilter: 'contrast(.55) brightness(1.4)' } }, { name: 'B/N', style: { photoFilter: 'grayscale(1) contrast(1.35)', accent: '#FFFFFF' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg },
      photoBox(bgPhoto(ctx), { style: { position: 'absolute', inset: 0 }, filter: s.photoFilter }),
      h('div', { style: { position: 'absolute', inset: 0, background: `linear-gradient(${rgba(s.bg, s.shade * 0.25)} 0%, ${rgba(s.bg, s.shade * 0.6)} 35%, ${rgba(s.bg, s.shade)} 70%)` } }),
      column({ inset: '8mm 9mm' },
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, 7], { color: s.accent, letterSpacing: '0.3em', flex: 'none' }),
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.92, flex: 'none', marginBottom: '5mm', textWrap: 'balance' }),
        list(s, tracks, { numberKind: 'pad' }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.7, flex: 'none', marginTop: '2mm' })));
  },
  renderCover: (ctx) => photoCover(ctx),
});

// ------------------------------------------------------------ Media foto
const mitad = template({
  id: 'f-mitad', category: C, name: 'Media foto',
  description: 'Foto en un lado y lista en el otro, con posición y ancho ajustables.',
  colors: [['bg', 'Fondo', '#F5F1EA'], ['ink', 'Texto', '#1A1A1A'], ['accent', 'Números', '#C2410C']],
  fonts: [['Título', 'title', 'Young Serif', 400, 18], ['Lista', 'list', 'DM Sans', 500, 6.2]],
  options: [
    { key: 'side', label: 'Foto', type: 'select', options: [{ value: 'left', label: 'A la izquierda' }, { value: 'right', label: 'Hacia la derecha' }, { value: 'top', label: 'Arriba' }] },
    { key: 'photoShare', label: 'Tamaño de la foto', type: 'number', min: 25, max: 65, step: 1, unit: '%' },
    PHOTO_FILTER,
  ],
  defaults: { side: 'left', photoShare: 42, photoFilter: '' },
  presets: [{ name: 'Papel', style: {} }, { name: 'Negro', style: { bg: '#141414', ink: '#F4F1EA', accent: '#F59E0B' } }, { name: 'Arriba', style: { side: 'top', photoShare: 45 } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const vertical = s.side === 'top';
    const photo = photoBox(bgPhoto(ctx), { style: { flex: `0 0 ${s.photoShare}%` }, filter: s.photoFilter });
    const body = h('div', { style: { flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: vertical ? '5mm 8mm 6mm' : '8mm 7mm', display: 'flex', flexDirection: 'column' } },
      text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance' }),
      text(fill(s.artistText, values), [s.listFont, 600, 7], { color: s.accent, flex: 'none', margin: '1.2mm 0 4mm' }),
      list(s, tracks, { numberKind: 'pad' }),
      text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, flex: 'none', marginTop: '2mm' }));
    return layer({ background: s.bg, display: 'flex', flexDirection: vertical ? 'column' : s.side === 'right' ? 'row-reverse' : 'row' }, photo, body);
  },
  renderCover: (ctx) => photoCover(ctx),
});

// ------------------------------------------------------------ Ventana
const ventana = template({
  id: 'f-ventana', category: C, name: 'Ventana',
  description: 'La foto en un hueco redondeado, como una ventana de tren.',
  colors: [['bg', 'Fondo', '#E8E1D3'], ['ink', 'Texto', '#20302A'], ['accent', 'Números', '#B4532A']],
  fonts: [['Título', 'title', 'Fraunces', 600, 20], ['Lista', 'list', 'Inter', 500, 6.2]],
  options: [
    { key: 'shape', label: 'Forma del hueco', type: 'select', options: [{ value: 'arch', label: 'Arco' }, { value: 'round', label: 'Redondeado' }, { value: 'circle', label: 'Óvalo' }, { value: 'pill', label: 'Píldora' }] },
    { key: 'photoH', label: 'Alto de la foto', type: 'number', min: 25, max: 70, step: 1, unit: 'mm' },
    PHOTO_FILTER,
  ],
  defaults: { shape: 'arch', photoH: 40, photoFilter: '' },
  presets: [{ name: 'Arena', style: {} }, { name: 'Bosque', style: { bg: '#1F2E27', ink: '#EAE4D6', accent: '#E3A857' } }, { name: 'Cielo', style: { bg: '#DDE8F0', ink: '#13263A', accent: '#2E6FB0', shape: 'circle' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const radius = { arch: '30mm 30mm 2mm 2mm', round: '6mm', circle: '50%', pill: '30mm' }[s.shape] || '6mm';
    return layer({ background: s.bg },
      column({ inset: '7mm 9mm' },
        photoBox(bgPhoto(ctx), { style: { height: `${s.photoH}mm`, flex: 'none', borderRadius: radius, boxShadow: `inset 0 0 0 0.6mm ${rgba(s.ink, 0.15)}` }, filter: s.photoFilter }),
        h('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '3mm', margin: '4mm 0 3mm', flex: 'none' } },
          text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, textWrap: 'balance' }),
          text(fill(s.artistText, values), [s.listFont, 600, 6.5], { color: s.accent, flex: 'none', textAlign: 'right' })),
        list(s, tracks, { numberKind: 'pad' })));
  },
  renderCover: (ctx) => photoCover(ctx),
});

// ------------------------------------------------------------ Duotono
const duotono = template({
  id: 'f-duotono', category: C, name: 'Duotono',
  description: 'La foto a dos tintas, como un cartel serigrafiado.',
  colors: [['dark', 'Tinta oscura', '#1B1464'], ['light', 'Tinta clara', '#FF5F7E'], ['bg', 'Fondo de la lista', '#FFF4E8'], ['ink', 'Texto', '#1B1464'], ['accent', 'Números', '#FF5F7E']],
  fonts: [['Título', 'title', 'Anton', 400, 30], ['Lista', 'list', 'Space Grotesk', 600, 6.2]],
  options: [{ key: 'photoH', label: 'Alto de la foto', type: 'number', min: 30, max: 80, step: 1, unit: 'mm' }],
  defaults: { photoH: 46 },
  presets: [{ name: 'Rosa y añil', style: {} }, { name: 'Verde y naranja', style: { dark: '#0B3D2E', light: '#FF8A3D', ink: '#0B3D2E', accent: '#E8641B', bg: '#F4F1E6' } }, { name: 'Amarillo', style: { dark: '#111111', light: '#FFE14D', ink: '#111111', accent: '#111111', bg: '#FFE14D' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const url = bgPhoto(ctx);
    // Duotono: foto en gris + capa clara (multiplicar) + capa oscura (aclarar).
    const photo = h('div', { style: { position: 'relative', height: `${s.photoH}mm`, flex: 'none', overflow: 'hidden', background: s.light } },
      url ? h('img', { src: url, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) contrast(1.2)', mixBlendMode: 'multiply' } })
        : h('div', { style: { position: 'absolute', inset: 0, background: `radial-gradient(circle at 30% 40%, ${s.light}, ${s.dark})` } }),
      h('div', { style: { position: 'absolute', inset: 0, background: s.dark, mixBlendMode: 'lighten' } }),
      text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { position: 'absolute', left: '7mm', right: '7mm', bottom: '4mm', color: s.light, lineHeight: 0.9, textWrap: 'balance' }));
    return layer({ background: s.bg, display: 'flex', flexDirection: 'column' }, photo,
      h('div', { style: { flex: '1 1 auto', minHeight: 0, padding: '4mm 7mm 5mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, 6.5], { color: s.ink, letterSpacing: '0.2em', flex: 'none', marginBottom: '2.5mm' }),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Película
const pelicula = template({
  id: 'f-pelicula', category: C, name: 'Película',
  description: 'La foto en fotogramas de carrete, con las perforaciones.',
  colors: [['film', 'Película', '#141210'], ['bg', 'Fondo', '#F2EDE4'], ['ink', 'Texto', '#141210'], ['accent', 'Números', '#E8A33D']],
  fonts: [['Título', 'title', 'Oswald', 600, 22], ['Lista', 'list', 'IBM Plex Mono', 500, 6]],
  options: [{ key: 'frames', label: 'Fotogramas', type: 'number', min: 1, max: 6, step: 1 }, PHOTO_FILTER],
  defaults: { frames: 3, photoFilter: 'sepia(.6) saturate(1.2)' },
  presets: [{ name: 'Kodak', style: {} }, { name: 'B/N', style: { photoFilter: 'grayscale(1) contrast(1.35)', accent: '#FFFFFF', bg: '#1E1E1E', ink: '#F0F0F0' } }, { name: 'Color', style: { photoFilter: '', accent: '#E4572E' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const n = Math.max(1, Math.min(6, Math.round(s.frames)));
    const holes = `repeating-linear-gradient(${s.film} 0 1.6mm, #F2EDE4 1.6mm 3.2mm, ${s.film} 3.2mm 4.6mm)`;
    const url = bgPhoto(ctx);
    const strip = h('div', { style: { width: '34mm', flex: 'none', background: s.film, display: 'flex', padding: '0 1.2mm', gap: '1.2mm' } },
      h('div', { style: { width: '2mm', background: holes, backgroundSize: '100% 4.6mm', opacity: 0.9 } }),
      h('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', gap: '1.6mm', padding: '2mm 0' } },
        ...Array.from({ length: n }, (_, i) => photoBox(url, { style: { flex: '1 1 0', borderRadius: '0.6mm' }, filter: s.photoFilter, seed: i + 3, fallback: ['#5A4632', '#A88B62'] }))),
      h('div', { style: { width: '2mm', background: holes, backgroundSize: '100% 4.6mm', opacity: 0.9 } }));
    return layer({ background: s.bg, display: 'flex' }, strip,
      h('div', { style: { flex: '1 1 auto', minWidth: 0, padding: '8mm 7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 500, 6.5], { color: s.ink, opacity: 0.75, flex: 'none', margin: '1mm 0 4mm' }),
        list(s, tracks, { numberKind: 'pad', cols: 1 }),
        text(fill(s.infoText, values), [s.listFont, 400, 5.2], { color: s.ink, opacity: 0.6, flex: 'none', marginTop: '2mm' })));
  },
});

// ------------------------------------------------------------ Disco de foto
const circulo = template({
  id: 'f-circulo', category: C, name: 'Foto en círculo',
  description: 'La foto recortada en un círculo, como la etiqueta central de un vinilo.',
  colors: [['bg', 'Fondo', '#F0E6D8'], ['ring', 'Aro', '#1A1A1A'], ['ink', 'Texto', '#1A1A1A'], ['accent', 'Números', '#D1495B']],
  fonts: [['Título', 'title', 'Righteous', 400, 20], ['Lista', 'list', 'Poppins', 500, 6.2]],
  options: [{ key: 'diameter', label: 'Diámetro', type: 'number', min: 25, max: 60, step: 1, unit: 'mm' }, PHOTO_FILTER],
  defaults: { diameter: 44, photoFilter: '' },
  decorations: [{ key: 'decoGrooves', label: 'Surcos del disco' }],
  presets: [{ name: 'Crema', style: {} }, { name: 'Noche', style: { bg: '#121212', ring: '#2A2A2A', ink: '#F5F5F5', accent: '#FFB703' } }, { name: 'Pastel', style: { bg: '#DCEFF5', ring: '#22313F', accent: '#E76F51', ink: '#22313F' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const d = s.diameter;
    return layer({ background: s.bg },
      h('div', { style: { position: 'absolute', right: '-8mm', top: '-8mm', width: `${d + 16}mm`, height: `${d + 16}mm`, borderRadius: '50%', background: s.ring, display: 'grid', placeItems: 'center' } },
        deco(s, 'decoGrooves', () => h('div', { style: { position: 'absolute', inset: 0, borderRadius: '50%', background: `repeating-radial-gradient(circle, ${rgba('#FFFFFF', 0.06)} 0 0.25mm, transparent 0.25mm 0.9mm)` } })),
        photoBox(bgPhoto(ctx), { style: { width: `${d}mm`, height: `${d}mm`, borderRadius: '50%' }, filter: s.photoFilter, fallback: [s.accent, s.ink] }),
        h('div', { style: { position: 'absolute', width: '3mm', height: '3mm', borderRadius: '50%', background: s.bg } })),
      column({ left: '8mm', top: '8mm', right: `${d + 12}mm`, height: `${d}mm` },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, 7], { color: s.accent, marginTop: '1.5mm' })),
      column({ left: '8mm', right: '8mm', top: `${d + 14}mm`, bottom: '7mm' },
        list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Galería
const galeria = template({
  id: 'f-galeria', category: C, name: 'Galería',
  description: 'La foto enmarcada con paspartú y la cartela del museo.',
  colors: [['bg', 'Pared', '#E9E6E0'], ['frame', 'Marco', '#2B2522'], ['mat', 'Paspartú', '#FBFAF7'], ['ink', 'Texto', '#2B2522'], ['accent', 'Números', '#8A6E4B']],
  fonts: [['Título', 'title', 'Cormorant Garamond', 600, 15], ['Lista', 'list', 'Inter', 400, 5.6]],
  options: [PHOTO_FILTER],
  defaults: { photoFilter: '' },
  presets: [{ name: 'Museo', style: {} }, { name: 'Oro', style: { frame: '#B08D57', bg: '#3A3431', mat: '#F4EFE6' } }, { name: 'Blanco', style: { frame: '#FFFFFF', bg: '#D9DDE1', mat: '#FFFFFF' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, display: 'flex', flexDirection: 'column', padding: '7mm 9mm', boxSizing: 'border-box', gap: '5mm' },
      h('div', { style: { flex: '0 0 52mm', background: s.frame, padding: '2.2mm', boxShadow: `0 1.2mm 2.5mm ${rgba('#000000', 0.3)}`, display: 'flex' } },
        h('div', { style: { flex: 1, background: s.mat, padding: '5mm', display: 'flex', boxShadow: `inset 0 0.4mm 0.8mm ${rgba('#000000', 0.25)}` } },
          photoBox(bgPhoto(ctx), { style: { flex: 1 }, filter: s.photoFilter }))),
      h('div', { style: { flex: '1 1 auto', minHeight: 0, background: s.mat, padding: '3.5mm 4.5mm', display: 'flex', flexDirection: 'column', boxShadow: `0 0.3mm 0.8mm ${rgba('#000000', 0.18)}` } },
        h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '2mm', flex: 'none' } },
          text(fill(s.artistText, values), [s.listFont, 700, 6.4], { color: s.ink }),
          text(fill('[{fecha}]', values), [s.listFont, 400, 6], { color: s.ink, opacity: 0.6 })),
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, fontStyle: 'italic', lineHeight: 1.05, flex: 'none', marginBottom: '2mm' }),
        list(s, tracks, { numberKind: 'plain' })));
  },
  renderCover: (ctx) => photoCover(ctx),
});

// ------------------------------------------------------------ Desenfoque
const desenfoque = template({
  id: 'f-desenfoque', category: C, name: 'Desenfoque',
  description: 'La foto desenfocada de fondo y una tarjeta nítida con la lista.',
  colors: [['bg', 'Fondo', '#20232A'], ['card', 'Tarjeta', '#FFFFFF'], ['ink', 'Texto', '#16181D'], ['accent', 'Números', '#6C63FF']],
  fonts: [['Título', 'title', 'Poppins', 700, 17], ['Lista', 'list', 'Inter', 500, 6.2]],
  options: [{ key: 'blur', label: 'Desenfoque', type: 'number', min: 0, max: 12, step: 0.5, unit: 'mm' }, { key: 'cardOpacity', label: 'Opacidad de la tarjeta', type: 'opacity' }],
  defaults: { blur: 4, cardOpacity: 0.82 },
  presets: [{ name: 'Claro', style: {} }, { name: 'Oscuro', style: { card: '#111317', ink: '#F2F3F5', accent: '#7EE0C3' } }, { name: 'Cálido', style: { card: '#FFF6EC', ink: '#2A160A', accent: '#E8590C' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const url = bgPhoto(ctx);
    return layer({ background: s.bg, overflow: 'hidden' },
      url ? h('img', { src: url, style: { position: 'absolute', inset: `-${s.blur * 2}mm`, width: `calc(100% + ${s.blur * 4}mm)`, height: `calc(100% + ${s.blur * 4}mm)`, objectFit: 'cover', filter: `blur(${s.blur}mm) saturate(1.2)` } })
        : h('div', { style: { position: 'absolute', inset: 0, background: `radial-gradient(circle at 20% 20%, ${s.accent}, transparent 60%), radial-gradient(circle at 80% 90%, #F7B267, transparent 55%), ${s.bg}` } }),
      column({ inset: '9mm', background: rgba(s.card, s.cardOpacity), borderRadius: '4mm', padding: '6mm 6mm 5mm', boxSizing: 'border-box', boxShadow: `0 1.5mm 5mm ${rgba('#000000', 0.25)}` },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.05, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, 7], { color: s.accent, flex: 'none', margin: '1mm 0 4mm' }),
        list(s, tracks, { numberKind: 'pad' }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.55, flex: 'none', marginTop: '2mm' })));
  },
  renderCover: (ctx) => photoCover(ctx),
});

// ------------------------------------------------------------ Revista
const revista = template({
  id: 'f-revista', category: C, name: 'Revista',
  description: 'Portada de revista: cabecera enorme y las canciones como titulares.',
  colors: [['bg', 'Fondo', '#111111'], ['mast', 'Cabecera', '#E10600'], ['ink', 'Texto', '#FFFFFF'], ['accent', 'Números', '#FFE600']],
  fonts: [['Cabecera', 'title', 'Abril Fatface', 400, 46], ['Lista', 'list', 'Oswald', 500, 7]],
  options: [PHOTO_FILTER],
  defaults: { photoFilter: '' },
  presets: [{ name: 'Rojo', style: {} }, { name: 'Moda', style: { mast: '#FFFFFF', accent: '#FFFFFF', photoFilter: 'grayscale(1) contrast(1.35)' } }, { name: 'Amarillo', style: { mast: '#FFD400', accent: '#FFD400' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const shadow = `0 0.3mm 1.2mm ${rgba('#000000', 0.7)}`;
    const mast = fill(s.titleText, values).toUpperCase();
    return layer({ background: s.bg, overflow: 'hidden' },
      photoBox(bgPhoto(ctx), { style: { position: 'absolute', inset: 0 }, filter: s.photoFilter }),
      h('div', { style: { position: 'absolute', inset: 0, background: `linear-gradient(90deg, ${rgba('#000000', 0.65)}, transparent 70%)` } }),
      column({ inset: '5mm 6mm 6mm' },
        // La cabecera encoge para caber en una línea, como en las revistas.
        text(mast, [s.titleFont, s.titleWeight, Math.min(s.titleSize, 520 / Math.max(4, mast.length))], { color: s.mast, lineHeight: 0.85, letterSpacing: '-0.02em', flex: 'none', textShadow: shadow, whiteSpace: 'nowrap', overflow: 'hidden' }),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', borderTop: `0.3mm solid ${s.ink}`, borderBottom: `0.3mm solid ${s.ink}`, padding: '0.6mm 0', margin: '1.5mm 0 4mm', flex: 'none' } },
          text(fill(s.artistText, values).toUpperCase(), [s.listFont, 600, 5.5], { color: s.ink, letterSpacing: '0.15em' }),
          text(fill('{pistas} TEMAS · {total}', values).toUpperCase(), [s.listFont, 600, 5.5], { color: s.ink, letterSpacing: '0.15em' })),
        h('div', { style: { width: '62%', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', textShadow: shadow } },
          list(s, tracks, { numberKind: 'plain', upper: true, cols: 1 }))));
  },
  renderCover: (ctx) => photoCover(ctx, { shade: 0.7 }),
});

// ------------------------------------------------------------ Trama de puntos
const trama = template({
  id: 'f-trama', category: C, name: 'Trama de puntos',
  description: 'La foto con trama de imprenta y un recuadro de color.',
  colors: [['bg', 'Fondo', '#FFFFFF'], ['dots', 'Trama', '#111111'], ['box', 'Recuadro', '#FFE500'], ['ink', 'Texto', '#111111'], ['accent', 'Números', '#111111']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 22], ['Lista', 'list', 'Space Grotesk', 600, 6.2]],
  options: [{ key: 'dotSize', label: 'Tamaño de la trama', type: 'number', min: 0.5, max: 2.5, step: 0.1, unit: 'mm' }],
  defaults: { dotSize: 1.1 },
  presets: [{ name: 'Amarillo', style: {} }, { name: 'Cian', style: { box: '#00C2E0', dots: '#002B5C' } }, { name: 'Rosa', style: { box: '#FF4FA3', dots: '#2B0018', ink: '#2B0018', accent: '#2B0018' } }],
  render(ctx) {
    const { style: s, tracks, values } = ctx;
    const d = s.dotSize;
    return layer({ background: s.bg, overflow: 'hidden' },
      photoBox(bgPhoto(ctx), { style: { position: 'absolute', inset: 0 }, filter: 'grayscale(1) contrast(1.4) brightness(1.1)' }),
      h('div', { style: { position: 'absolute', inset: 0, background: `radial-gradient(circle, ${rgba(s.dots, 0.85)} ${(d * 0.28).toFixed(2)}mm, transparent ${(d * 0.36).toFixed(2)}mm) 0 0 / ${d}mm ${d}mm`, mixBlendMode: 'multiply' } }),
      column({ left: '7mm', right: '7mm', bottom: '7mm', top: '30mm', background: s.box, padding: '5mm', boxSizing: 'border-box', boxShadow: `1.5mm 1.5mm 0 ${s.ink}` },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 700, 7], { color: s.ink, flex: 'none', margin: '1mm 0 3mm' }),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

export default [sangre, mitad, ventana, duotono, pelicula, circulo, galeria, desenfoque, revista, trama];
