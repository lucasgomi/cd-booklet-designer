// Diseños básicos: limpios, sin imagen, que funcionan con cualquier disco.
import { template, h, fontStack, rgba, text, fill, layer, column, list, deco, totalSeconds } from './factory.js';

const C = 'Básicas';

// ------------------------------------------------------------ Blanco
const blanco = template({
  id: 'b-blanco', category: C, name: 'Blanco',
  description: 'Amplios espacios en blanco, título pequeño y lista con puntos guía.',
  colors: [['bg', 'Fondo', '#FAFAF7'], ['ink', 'Texto', '#161616'], ['accent', 'Números', '#9A9A94']],
  fonts: [['Título', 'title', 'Inter', 600, 11], ['Lista', 'list', 'Inter', 400, 6.6]],
  decorations: [{ key: 'decoRule', label: 'Línea bajo el título' }],
  presets: [{ name: 'Blanco', style: {} }, { name: 'Negro', style: { bg: '#111111', ink: '#F2F2EE', accent: '#6E6E6A' } }, { name: 'Crudo', style: { bg: '#EFE9DD', ink: '#2B2620', accent: '#A39886' } }],
  render({ style: s, tracks, values }) {
    return layer({ background: s.bg },
      column({ inset: '12mm 12mm 10mm' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, flex: 'none' }),
        text(fill(s.artistText, values), [s.titleFont, 400, s.titleSize * 0.85], { color: s.accent, flex: 'none', marginTop: '0.6mm' }),
        deco(s, 'decoRule', () => h('div', { style: { height: '0.2mm', background: s.ink, opacity: 0.25, margin: '6mm 0 5mm', flex: 'none' } })) || h('div', { style: { height: '8mm', flex: 'none' } }),
        list(s, tracks, { numberKind: 'plain', leader: '.', numberStyle: { width: '5mm' } }),
        text(fill(s.infoText, values), [s.listFont, 400, s.listSize * 0.85], { color: s.accent, marginTop: '4mm', flex: 'none' })));
  },
});

// ------------------------------------------------------------ Suiza
const suiza = template({
  id: 'b-suiza', category: C, name: 'Suiza',
  description: 'Rejilla estricta, cifra enorme con las pistas y filete rojo.',
  colors: [['bg', 'Fondo', '#F4F3EF'], ['ink', 'Texto', '#111111'], ['accent', 'Rojo', '#E2231A']],
  fonts: [['Título', 'title', 'Inter', 800, 22], ['Lista', 'list', 'Inter', 500, 6.2]],
  decorations: [{ key: 'decoBig', label: 'Número gigante' }, { key: 'decoBar', label: 'Filete de color' }],
  presets: [{ name: 'Rojo', style: {} }, { name: 'Azul', style: { accent: '#0047BB' } }, { name: 'Noche', style: { bg: '#121212', ink: '#F4F3EF', accent: '#FF4B2B' } }],
  render({ style: s, tracks, values }) {
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBig', () => text(String(tracks.length || 0), ['Inter', 900, 150], { position: 'absolute', right: '-4mm', bottom: '-14mm', color: s.accent, lineHeight: 0.8, letterSpacing: '-0.06em', opacity: tracks.length > 12 ? 0.16 : 0.95 })),
      deco(s, 'decoBar', () => h('div', { style: { position: 'absolute', left: '8mm', top: '8mm', width: '24mm', height: '2.2mm', background: s.accent } })),
      column({ left: '8mm', top: '14mm', right: '8mm', bottom: '8mm' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, letterSpacing: '-0.03em', flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.titleFont, 500, s.titleSize * 0.4], { color: s.ink, flex: 'none', marginTop: '1.5mm' }),
        h('div', { style: { display: 'flex', gap: '4mm', flex: '1 1 auto', minHeight: 0, marginTop: '6mm' } },
          h('div', { style: { width: '22mm', flex: 'none' } }, text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, lineHeight: 1.3 })),
          h('div', { style: { flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' } },
            list(s, tracks, { numberKind: 'pad', numberStyle: { fontWeight: 800 } })))));
  },
});

// ------------------------------------------------------------ Editorial
const editorial = template({
  id: 'b-editorial', category: C, name: 'Editorial',
  description: 'Estilo de revista: serif enorme en cursiva y números romanos.',
  colors: [['bg', 'Papel', '#F3EEE6'], ['ink', 'Texto', '#1B1A17'], ['accent', 'Números', '#8C2F1B']],
  fonts: [['Título', 'title', 'Instrument Serif', 400, 40], ['Lista', 'list', 'Instrument Serif', 400, 8.6]],
  decorations: [{ key: 'decoRules', label: 'Filetes dobles' }],
  presets: [{ name: 'Papel', style: {} }, { name: 'Tinta', style: { bg: '#15171C', ink: '#EDE6DA', accent: '#D9A55B' } }, { name: 'Rosa', style: { bg: '#F6E3E1', ink: '#2A1517', accent: '#B83A4B' } }],
  render({ style: s, tracks, values }) {
    const rule = () => deco(s, 'decoRules', () => h('div', { style: { borderTop: `0.3mm solid ${s.ink}`, borderBottom: `0.12mm solid ${s.ink}`, height: '0.7mm', flex: 'none' } }));
    return layer({ background: s.bg },
      column({ inset: '8mm 9mm' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', flex: 'none', marginBottom: '2mm' } },
          text(fill(s.artistText, values).toUpperCase(), ['Inter', 600, 5.5], { color: s.ink, letterSpacing: '0.3em' }),
          text(fill('{fecha}', values), ['Inter', 600, 5.5], { color: s.ink, letterSpacing: '0.3em' })),
        rule(),
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, fontStyle: 'italic', lineHeight: 0.9, margin: '3mm 0', flex: 'none', textWrap: 'balance' }),
        rule(),
        h('div', { style: { height: '4mm', flex: 'none' } }),
        list(s, tracks, { numberKind: 'roman', gap: '6mm', numberStyle: { width: '8mm', fontStyle: 'italic' } }),
        text(fill(s.infoText, values), [s.listFont, 400, s.listSize * 0.9], { color: s.ink, fontStyle: 'italic', opacity: 0.7, marginTop: '3mm', flex: 'none', textAlign: 'center' })));
  },
});

// ------------------------------------------------------------ Ficha técnica
const ficha = template({
  id: 'b-ficha', category: C, name: 'Ficha técnica',
  description: 'Tabla de datos con bordes finos y letra monoespaciada.',
  colors: [['bg', 'Fondo', '#ECEDE8'], ['ink', 'Texto', '#1C1F1E'], ['accent', 'Resaltado', '#FF5B14']],
  fonts: [['Título', 'title', 'Space Grotesk', 700, 18], ['Lista', 'list', 'IBM Plex Mono', 400, 6]],
  presets: [{ name: 'Gris', style: {} }, { name: 'Plano azul', style: { bg: '#123A73', ink: '#E8F0FF', accent: '#FFD23F' } }, { name: 'Verde', style: { bg: '#0F1F17', ink: '#B8F5C9', accent: '#F5F5F5' } }],
  render({ style: s, tracks, values }) {
    const line = `0.2mm solid ${rgba(s.ink, 0.55)}`;
    const cell = (label, value) => h('div', { style: { borderRight: line, padding: '1.2mm 2mm', minWidth: 0 } },
      text(label, [s.listFont, 400, 4.6], { color: s.ink, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.12em' }),
      text(value || '—', [s.listFont, 600, 6], { color: s.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }));
    return layer({ background: s.bg },
      column({ inset: '6mm', border: line },
        h('div', { style: { display: 'flex', alignItems: 'stretch', borderBottom: line, flex: 'none' } },
          h('div', { style: { background: s.accent, width: '6mm', flex: 'none' } }),
          h('div', { style: { padding: '2mm 3mm', minWidth: 0 } },
            text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, textWrap: 'balance' }),
            text(fill(s.artistText, values), [s.listFont, 500, 7], { color: s.ink, marginTop: '1mm' }))),
        h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', borderBottom: line, flex: 'none' } },
          cell('Pistas', String(tracks.length)), cell('Duración', fill('{total}', values)), cell('Año', fill('{fecha}', values))),
        h('div', { style: { padding: '2.5mm 3mm', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' } },
          list(s, tracks, { numberKind: 'pad', numberColor: s.accent, rowStyle: { borderBottom: `0.1mm dashed ${rgba(s.ink, 0.25)}` } })),
        h('div', { style: { borderTop: line, padding: '1.2mm 3mm', flex: 'none' } }, text(fill(s.infoText, values), [s.listFont, 400, 5], { color: s.ink, opacity: 0.7 }))));
  },
});

// ------------------------------------------------------------ Centrada
const centrada = template({
  id: 'b-centrada', category: C, name: 'Centrada',
  description: 'Composición centrada y simétrica, con un pequeño adorno sobre el título.',
  colors: [['bg', 'Fondo', '#1E2A38'], ['ink', 'Texto', '#F1E9DA'], ['accent', 'Adorno', '#D8B26E']],
  fonts: [['Título', 'title', 'Cormorant Garamond', 600, 24], ['Lista', 'list', 'Cormorant Garamond', 500, 8.4]],
  decorations: [{ key: 'decoStar', label: 'Adorno' }],
  presets: [{ name: 'Azul noche', style: {} }, { name: 'Marfil', style: { bg: '#F5EFE3', ink: '#2C2418', accent: '#A77B3B' } }, { name: 'Burdeos', style: { bg: '#4A1622', ink: '#F7E7D3', accent: '#E9B872' } }],
  render({ style: s, tracks, values }) {
    return layer({ background: s.bg },
      column({ inset: '9mm 10mm', alignItems: 'stretch', textAlign: 'center' },
        deco(s, 'decoStar', () => text('✦', ['Inter', 400, 10], { color: s.accent, flex: 'none' })),
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, margin: '1.5mm 0', flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 600, s.listSize * 0.8], { color: s.accent, letterSpacing: '0.35em', flex: 'none', marginBottom: '5mm' }),
        list(s, tracks, { durations: false, numberKind: 'plain', rowStyle: { justifyContent: 'center' }, numberStyle: { opacity: 0.6, fontSize: '0.8em' } }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.65, marginTop: '3mm', flex: 'none' })));
  },
});

// ------------------------------------------------------------ Bloque de color
const bloque = template({
  id: 'b-bloque', category: C, name: 'Bloque de color',
  description: 'Medio panel de color con el título y la lista debajo.',
  colors: [['block', 'Bloque', '#FF6B4A'], ['bg', 'Fondo', '#FFF8F0'], ['ink', 'Texto', '#22140F'], ['blockInk', 'Texto del bloque', '#FFF8F0'], ['accent', 'Números', '#FF6B4A']],
  fonts: [['Título', 'title', 'Syne', 800, 30], ['Lista', 'list', 'DM Sans', 500, 6.8]],
  options: [{ key: 'blockSize', label: 'Alto del bloque', type: 'number', min: 20, max: 70, step: 1, unit: 'mm' }],
  defaults: { blockSize: 42 },
  presets: [{ name: 'Coral', style: {} }, { name: 'Lima', style: { block: '#C6F432', blockInk: '#14210A', accent: '#4E7A00', bg: '#F7FAEF', ink: '#14210A' } }, { name: 'Cobalto', style: { block: '#2442D8', blockInk: '#FFFFFF', accent: '#2442D8', bg: '#F1F3FF', ink: '#0B1033' } }],
  render({ style: s, tracks, values }) {
    return layer({ background: s.bg, display: 'flex', flexDirection: 'column' },
      h('div', { style: { height: `${s.blockSize}mm`, flex: 'none', background: s.block, padding: '7mm 8mm 5mm', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden' } },
        text(fill(s.artistText, values), [s.listFont, 700, 7], { color: s.blockInk, opacity: 0.85 }),
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.blockInk, lineHeight: 0.95, letterSpacing: '-0.02em', textWrap: 'balance' })),
      h('div', { style: { flex: '1 1 auto', minHeight: 0, padding: '5mm 8mm 6mm', display: 'flex', flexDirection: 'column' } },
        list(s, tracks, { numberKind: 'pad', numberStyle: { fontWeight: 800 } }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, marginTop: '2.5mm', flex: 'none' })));
  },
});

// ------------------------------------------------------------ Cuaderno
const cuaderno = template({
  id: 'b-cuaderno', category: C, name: 'Cuaderno',
  description: 'Hoja rayada con margen rojo y escritura a bolígrafo.',
  colors: [['bg', 'Papel', '#FBFAF4'], ['lines', 'Rayas', '#9CC3E6'], ['margin', 'Margen', '#E5625E'], ['ink', 'Boli', '#1D3D8F'], ['accent', 'Números', '#1D3D8F']],
  fonts: [['Título', 'title', 'Permanent Marker', 400, 20], ['Lista', 'list', 'Caveat', 600, 9.5]],
  decorations: [{ key: 'decoHoles', label: 'Agujeros de anillas' }, { key: 'decoDoodle', label: 'Garabato' }],
  presets: [{ name: 'Boli azul', style: {} }, { name: 'Lápiz', style: { ink: '#3A3A3A', accent: '#3A3A3A', lines: '#C9C9C9', margin: '#C9C9C9' } }, { name: 'Pizarra', style: { bg: '#24352C', lines: '#3E5548', margin: '#7A5E4A', ink: '#F0F0E8', accent: '#F6D365' } }],
  render({ style: s, tracks, values }) {
    const paper = `linear-gradient(90deg, transparent 13.6mm, ${s.margin} 13.6mm, ${s.margin} 13.9mm, transparent 13.9mm), repeating-linear-gradient(transparent 0 5.8mm, ${s.lines} 5.8mm 6mm)`;
    return layer({ background: `${paper}, ${s.bg}`, backgroundPosition: '0 2mm' },
      deco(s, 'decoHoles', () => h('div', { style: { position: 'absolute', left: '3.5mm', top: 0, bottom: 0, width: '5mm', background: `radial-gradient(circle, ${rgba('#000000', 0.18)} 1.6mm, transparent 1.7mm) 0 4mm / 5mm 12mm repeat-y` } })),
      deco(s, 'decoDoodle', () => text('★ ♪', ['Caveat', 700, 18], { position: 'absolute', right: '7mm', top: '5mm', color: s.margin, transform: 'rotate(8deg)' })),
      column({ left: '17mm', top: '6mm', right: '7mm', bottom: '6mm' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.1, flex: 'none', transform: 'rotate(-1.5deg)', transformOrigin: '0 50%' }),
        text(fill(s.artistText, values), [s.listFont, 700, s.listSize * 1.1], { color: s.ink, flex: 'none', marginBottom: '2mm' }),
        list(s, tracks, { numberKind: 'dot' }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.9], { color: s.ink, opacity: 0.75, flex: 'none', marginTop: '1mm' })));
  },
});

// ------------------------------------------------------------ Archivo
const archivo = template({
  id: 'b-archivo', category: C, name: 'Archivo',
  description: 'Carpeta de cartón con etiqueta, sello y casillas.',
  colors: [['bg', 'Cartón', '#D9BF94'], ['card', 'Etiqueta', '#F7F1E3'], ['ink', 'Tinta', '#2A2219'], ['accent', 'Sello', '#B3261E']],
  fonts: [['Título', 'title', 'Special Elite', 400, 15], ['Lista', 'list', 'Courier Prime', 400, 6.6]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['stampText', 'Sello']],
  defaults: { stampText: 'Archivado' },
  decorations: [{ key: 'decoStamp', label: 'Sello' }, { key: 'decoTab', label: 'Pestaña de la carpeta' }],
  presets: [{ name: 'Cartón', style: {} }, { name: 'Gris oficina', style: { bg: '#A7B0B4', card: '#F4F5F2', accent: '#1F4E9C' } }, { name: 'Verde', style: { bg: '#8FA37E', card: '#F3F0E2', accent: '#7A1F1F' } }],
  render({ style: s, tracks, values }) {
    return layer({ background: s.bg },
      deco(s, 'decoTab', () => h('div', { style: { position: 'absolute', left: '8mm', top: '3mm', width: '38mm', height: '8mm', background: s.card, borderRadius: '2mm 2mm 0 0', opacity: 0.9 } })),
      column({ left: '6mm', right: '6mm', top: '9mm', bottom: '6mm', background: s.card, padding: '5mm 6mm', boxSizing: 'border-box', boxShadow: `0 0.4mm 0 ${rgba('#000000', 0.15)}` },
        h('div', { style: { display: 'flex', gap: '2mm', alignItems: 'baseline', borderBottom: `0.3mm solid ${s.ink}`, paddingBottom: '1.5mm', flex: 'none' } },
          text('Nº', [s.listFont, 700, 6], { color: s.ink }), text(fill('{disco}', values) || '001', [s.listFont, 400, 6], { color: s.ink }),
          h('span', { style: { flex: 1 } }), text(fill('{fecha}', values), [s.listFont, 400, 6], { color: s.ink })),
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, margin: '2.5mm 0 0.5mm', flex: 'none', lineHeight: 1.05 }),
        text(fill(s.artistText, values), [s.listFont, 700, 7], { color: s.ink, flex: 'none', marginBottom: '3mm' }),
        list(s, tracks, { numberKind: 'pad', numberColor: s.ink, rowStyle: { borderBottom: `0.1mm solid ${rgba(s.ink, 0.25)}` } }),
        text(fill(s.infoText, values), [s.listFont, 400, 5.6], { color: s.ink, marginTop: '2mm', flex: 'none' })),
      deco(s, 'decoStamp', () => text(fill(s.stampText, values).toUpperCase(), ['Special Elite', 400, 13], {
        position: 'absolute', right: '10mm', top: '14mm', color: s.accent, border: `0.6mm solid ${s.accent}`, padding: '0.5mm 2.5mm', transform: 'rotate(-12deg)', opacity: 0.8, letterSpacing: '0.1em',
      })));
  },
});

// ------------------------------------------------------------ Degradado suave
const degradado = template({
  id: 'b-degradado', category: C, name: 'Degradado suave',
  description: 'Manchas de color difuminadas y la lista en una tarjeta translúcida.',
  colors: [['bg', 'Fondo', '#F2E9FF'], ['c1', 'Mancha 1', '#FF9A8B'], ['c2', 'Mancha 2', '#8EC5FC'], ['c3', 'Mancha 3', '#E0C3FC'], ['ink', 'Texto', '#1E1B2E'], ['accent', 'Números', '#6B4FD8']],
  fonts: [['Título', 'title', 'Unbounded', 700, 18], ['Lista', 'list', 'DM Sans', 500, 6.6]],
  decorations: [{ key: 'decoCard', label: 'Tarjeta de cristal' }],
  presets: [{ name: 'Algodón', style: {} }, { name: 'Atardecer', style: { bg: '#2B1240', c1: '#B8401C', c2: '#9A5A0C', c3: '#A3124B', ink: '#FFF4EA', accent: '#FFD27A' } }, { name: 'Menta', style: { bg: '#E9FFF7', c1: '#7CF2C4', c2: '#7CC8F2', c3: '#F2EB7C', ink: '#0D2A24', accent: '#0E8F6E' } }],
  render({ style: s, tracks, values }) {
    const blob = (c, x, y, r) => `radial-gradient(circle at ${x}% ${y}%, ${c} 0, ${rgba(c, 0)} ${r}%)`;
    const card = s.decoCard !== false;
    return layer({ background: `${blob(s.c1, 12, 18, 55)}, ${blob(s.c2, 88, 30, 55)}, ${blob(s.c3, 50, 95, 60)}, ${s.bg}` },
      column({ inset: '8mm' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance', letterSpacing: '-0.02em' }),
        text(fill(s.artistText, values), [s.listFont, 600, 7.5], { color: s.ink, opacity: 0.75, flex: 'none', margin: '1.5mm 0 5mm' }),
        h('div', {
          class: card ? 'cdb-deco' : '', 'data-deco': card ? 'decoCard' : undefined,
          style: { flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', padding: card ? '4mm 5mm' : 0, borderRadius: '4mm', background: card ? rgba('#FFFFFF', 0.38) : 'transparent', border: card ? `0.25mm solid ${rgba('#FFFFFF', 0.6)}` : 0 },
        }, list(s, tracks, { numberKind: 'pad', numberStyle: { fontWeight: 700 } })),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.65, flex: 'none', marginTop: '2.5mm' })));
  },
});

// ------------------------------------------------------------ Números grandes
const numeros = template({
  id: 'b-numeros', category: C, name: 'Números grandes',
  description: 'Cada canción con su número en gran tamaño, solo con el contorno.',
  colors: [['bg', 'Fondo', '#101010'], ['ink', 'Texto', '#F5F5F0'], ['accent', 'Números', '#F5D90A']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 20], ['Lista', 'list', 'Space Grotesk', 600, 7]],
  presets: [{ name: 'Amarillo', style: {} }, { name: 'Papel', style: { bg: '#F2EFE8', ink: '#121212', accent: '#FF3B1F' } }, { name: 'Violeta', style: { bg: '#1A0F2E', ink: '#F2ECFF', accent: '#B78CFF' } }],
  render({ style: s, tracks, values }) {
    return layer({ background: s.bg },
      column({ inset: '7mm 8mm' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '4mm', flex: 'none', marginBottom: '4mm' } },
          text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, textWrap: 'balance' }),
          text(fill(s.artistText, values), [s.listFont, 500, 6.5], { color: s.accent, textAlign: 'right', flex: 'none', maxWidth: '40%' })),
        list(s, tracks, {
          numberKind: 'pad', maxFactor: 3, gap: '5mm',
          numberStyle: { fontFamily: fontStack('Archivo Black'), fontSize: tracks.length > 16 ? '1.25em' : '1.9em', lineHeight: 0.9, color: 'transparent', WebkitTextStroke: `${tracks.length > 16 ? 0.14 : 0.18}mm ${s.accent}`, width: '1.6em' },
        }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.8], { color: s.ink, opacity: 0.55, flex: 'none', marginTop: '2mm' })));
  },
});

// ------------------------------------------------------------ Duraciones
const duraciones = template({
  id: 'b-duraciones', category: C, name: 'Duraciones',
  description: 'Una barra representa el disco completo: cada tramo equivale a la duración de una canción.',
  colors: [['bg', 'Fondo', '#F7F5EF'], ['ink', 'Texto', '#1C1C1C'], ['accent', 'Barras', '#3A7D5C']],
  fonts: [['Título', 'title', 'Fraunces', 700, 22], ['Lista', 'list', 'Inter', 500, 6.2]],
  decorations: [{ key: 'decoBars', label: 'Barras de duración' }],
  presets: [{ name: 'Verde', style: {} }, { name: 'Noche', style: { bg: '#14161A', ink: '#ECEFF4', accent: '#88C0D0' } }, { name: 'Mostaza', style: { bg: '#FFF7E3', ink: '#2A2112', accent: '#D99A00' } }],
  render({ style: s, tracks, values }) {
    const total = totalSeconds(tracks);
    const bars = s.decoBars !== false;
    return layer({ background: s.bg },
      column({ inset: '8mm 9mm' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 500, 7], { color: s.ink, opacity: 0.7, flex: 'none', margin: '1mm 0 3mm' }),
        // Barra del disco entero: cada canción es un tramo.
        bars && total ? deco(s, 'decoBars', () => h('div', { style: { display: 'flex', height: '2.4mm', gap: '0.35mm', flex: 'none', marginBottom: '4mm' } },
          ...tracks.map((t, i) => h('div', { style: { flex: `${t.seconds || 0} 0 0`, background: s.accent, opacity: 0.45 + 0.55 * ((i % 3) / 2) } })))) : null,
        list(s, tracks, {
          numberKind: 'pad',
          durationStyle: { minWidth: '8mm', textAlign: 'right' },
        }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, flex: 'none', marginTop: '2mm' })));
  },
});

export default [blanco, suiza, editorial, ficha, centrada, bloque, cuaderno, archivo, degradado, numeros, duraciones];
