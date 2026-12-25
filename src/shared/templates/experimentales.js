// Experimentales: la lista convertida en otra cosa (un panel de
// aeropuerto, un prospecto, un gráfico…). Los dibujos salen de los datos
// del disco: duraciones, número de canciones y títulos.
import { template, h, fontStack, rgba, text, fill, layer, column, list, deco, seeded, hashSeed, totalSeconds } from './factory.js';
import { fitTitle, fitList, rowSizing, splitColumns, listColumns } from './common.js';

const C = 'Experimentales';
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
/** SVG en línea (se exporta bien en PDF y PNG, y puede usar las fuentes). */
const svg = (markup, style = {}, viewBox = '0 0 100 100', ratio = 'none') => {
  const el = h('div', { style: { position: 'relative', ...style } });
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="${ratio}" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">${markup}</svg>`;
  return el;
};
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Duraciones de ejemplo cuando faltan (para que los dibujos no salgan vacíos). */
const secs = (tracks) => (tracks.length ? tracks : Array.from({ length: 8 }, () => ({}))).map((t, i) => t.seconds || 150 + ((i * 47) % 120));

/** Filas propias medibles (avisos de «no cabe») en una o dos columnas. */
function rows(s, tracks, make, { gap = '4mm', minFactor = 1.1, maxFactor = 2.4 } = {}) {
  const cols = listColumns(s);
  return h('div', { style: { flex: '1 1 auto', minHeight: 0, display: 'flex', gap } },
    ...splitColumns(tracks, cols).map((part) => fitList(part.map((t) => h('div', {
      style: { ...rowSizing(s, { minFactor, maxFactor }), display: 'flex', alignItems: 'center', gap: '1.4mm', fontFamily: fontStack(s.listFont), fontWeight: s.listWeight, fontSize: `${s.listSize}pt`, color: s.ink, fontVariantNumeric: 'tabular-nums' },
    }, ...make(t))))));
}

// ------------------------------------------------------------ Forma de onda
const onda = template({
  id: 'x-onda', category: C, name: 'Forma de onda',
  description: 'Una onda de audio generada con el disco: cada tramo es una canción.',
  colors: [['bg', 'Fondo', '#0B0C10'], ['wave1', 'Onda', '#66FCF1'], ['wave2', 'Onda (alterna)', '#C3073F'], ['ink', 'Texto', '#EDEDED'], ['accent', 'Números', '#66FCF1']],
  fonts: [['Título', 'title', 'Syne', 800, 22], ['Lista', 'list', 'Space Grotesk', 500, 6.2]],
  options: [{ key: 'waveH', label: 'Alto de la onda', type: 'number', min: 15, max: 50, step: 1, unit: 'mm' }, { key: 'mirror', label: 'Onda simétrica', type: 'toggle' }],
  defaults: { waveH: 30, mirror: true },
  presets: [{ name: 'Cian', style: {} }, { name: 'Papel', style: { bg: '#F4F1EA', wave1: '#111111', wave2: '#E4572E', ink: '#111111', accent: '#E4572E' } }, { name: 'Ácido', style: { bg: '#111111', wave1: '#D4FF00', wave2: '#FF00A8', accent: '#D4FF00' } }],
  render({ style: s, tracks, values }) {
    const d = secs(tracks);
    const total = d.reduce((a, b) => a + b, 0) || 1;
    const N = 180;
    const r = seeded(hashSeed(values.titulo || 'onda'));
    let x = 0;
    let bars = '';
    d.forEach((len, ti) => {
      const n = Math.max(2, Math.round((len / total) * N));
      const color = ti % 2 ? s.wave2 : s.wave1;
      for (let i = 0; i < n; i += 1) {
        const env = Math.sin((Math.PI * (i + 0.5)) / n) ** 0.6;
        const hgt = Math.max(2, (0.25 + r() * 0.75) * env * 48);
        const y = s.mirror ? 50 - hgt : 100 - hgt * 2;
        bars += `<rect x="${(x / N) * 100 + 0.12}" y="${y.toFixed(1)}" width="${(100 / N) * 0.62}" height="${(s.mirror ? hgt * 2 : hgt * 2).toFixed(1)}" rx="0.25" fill="${color}"/>`;
        x += 1;
      }
    });
    return layer({ background: s.bg },
      column({ inset: '8mm' },
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, 6.5], { color: s.accent, letterSpacing: '0.25em', flex: 'none' }),
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance', margin: '1mm 0 4mm' }),
        svg(bars, { height: `${s.waveH}mm`, flex: 'none', marginBottom: '4mm' }, `0 0 ${100 * (x / N) || 100} 100`),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Reloj
const reloj = template({
  id: 'x-reloj', category: C, name: 'Reloj',
  description: 'El disco como la esfera de un reloj: cada canción ocupa un sector según su duración.',
  colors: [['bg', 'Fondo', '#F2EEE3'], ['c1', 'Color 1', '#264653'], ['c2', 'Color 2', '#E76F51'], ['ink', 'Texto', '#1B1B1B'], ['accent', 'Números', '#E76F51']],
  fonts: [['Título', 'title', 'DM Serif Display', 400, 18], ['Lista', 'list', 'DM Sans', 500, 6]],
  options: [{ key: 'dial', label: 'Tamaño de la esfera', type: 'number', min: 30, max: 60, step: 1, unit: 'mm' }],
  defaults: { dial: 46 },
  presets: [{ name: 'Crema', style: {} }, { name: 'Noche', style: { bg: '#121417', c1: '#3A86FF', c2: '#FFBE0B', ink: '#F1F1F1', accent: '#FFBE0B' } }, { name: 'Rosa', style: { bg: '#FBE7EC', c1: '#7B2D52', c2: '#F28AB2', ink: '#3A1026', accent: '#C2185B' } }],
  render({ style: s, tracks, values }) {
    const d = secs(tracks);
    const total = d.reduce((a, b) => a + b, 0) || 1;
    let a0 = -Math.PI / 2;
    let paths = '';
    d.forEach((len, i) => {
      const a1 = a0 + (len / total) * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a, r) => `${(50 + Math.cos(a) * r).toFixed(2)} ${(50 + Math.sin(a) * r).toFixed(2)}`;
      paths += `<path d="M${p(a0, 48)} A48 48 0 ${large} 1 ${p(a1, 48)} L${p(a1, 30)} A30 30 0 ${large} 0 ${p(a0, 30)} Z" fill="${i % 2 ? s.c2 : s.c1}" opacity="${0.55 + 0.45 * ((i % 3) / 2)}" stroke="${s.bg}" stroke-width="0.8"/>`;
      if (tracks.length <= 24) { const m = (a0 + a1) / 2; paths += `<text x="${(50 + Math.cos(m) * 39).toFixed(1)}" y="${(50 + Math.sin(m) * 39 + 1.8).toFixed(1)}" font-size="5" text-anchor="middle" fill="${s.bg}" font-family="${esc(s.listFont)}" font-weight="700">${i + 1}</text>`; }
      a0 = a1;
    });
    for (let i = 0; i < 60; i += 1) {
      const a = (i / 60) * Math.PI * 2;
      const r1 = i % 5 ? 26.5 : 24.5;
      paths += `<line x1="${50 + Math.cos(a) * 28}" y1="${50 + Math.sin(a) * 28}" x2="${50 + Math.cos(a) * r1}" y2="${50 + Math.sin(a) * r1}" stroke="${s.ink}" stroke-width="${i % 5 ? 0.3 : 0.7}"/>`;
    }
    paths += `<text x="50" y="49" font-size="7" text-anchor="middle" fill="${s.ink}" font-family="${esc(s.titleFont)}">${esc(clock(totalSeconds(tracks) || total).replace(/^(\d+):/, (m, mm) => `${mm}′`))}</text><text x="50" y="56" font-size="3.4" text-anchor="middle" fill="${s.ink}" opacity=".6" font-family="${esc(s.listFont)}" letter-spacing=".4">${tracks.length} PISTAS</text>`;
    return layer({ background: s.bg },
      svg(paths, { position: 'absolute', left: '8mm', top: '8mm', width: `${s.dial}mm`, height: `${s.dial}mm` }),
      column({ left: `${s.dial + 14}mm`, top: '9mm', right: '8mm', height: `${s.dial - 2}mm`, justifyContent: 'center' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, 7], { color: s.accent, marginTop: '1.5mm' }),
        text(fill(s.infoText, values), [s.listFont, 500, 5.6], { color: s.ink, opacity: 0.6, marginTop: '1.5mm' })),
      column({ left: '8mm', right: '8mm', top: `${s.dial + 14}mm`, bottom: '7mm' }, list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Código de barras
const barras = template({
  id: 'x-barras', category: C, name: 'Código de barras',
  description: 'Etiqueta de producto con un código de barras generado a partir del título.',
  colors: [['bg', 'Fondo', '#FFFFFF'], ['ink', 'Texto', '#000000'], ['accent', 'Franja', '#FF3B30']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 22], ['Lista', 'list', 'Space Mono', 400, 5.8]],
  decorations: [{ key: 'decoStripe', label: 'Franja de color' }],
  presets: [{ name: 'Blanco', style: {} }, { name: 'Kraft', style: { bg: '#CDAA7D', ink: '#1E140A', accent: '#1E140A' } }, { name: 'Negro', style: { bg: '#0E0E0E', ink: '#FFFFFF', accent: '#00D26A' } }],
  render({ style: s, tracks, values }) {
    const seed = hashSeed(`${values.titulo}|${values.artista}`);
    const r = seeded(seed);
    let x = 0;
    let bars = '';
    const guard = () => { bars += `<rect x="${x}" y="0" width="1" height="100"/>`; x += 2; bars += `<rect x="${x}" y="0" width="1" height="100"/>`; x += 2; };
    guard();
    for (let i = 0; i < 42; i += 1) {
      const w = 1 + Math.floor(r() * 3);
      if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="88"/>`;
      x += w;
      if (i === 21) guard();
    }
    guard();
    const digits = String(seed).padStart(12, '7').slice(0, 12).replace(/(\d)(\d{6})(\d{5})/, '$1 $2 $3');
    return layer({ background: s.bg },
      deco(s, 'decoStripe', () => h('div', { style: { position: 'absolute', left: 0, right: 0, top: 0, height: '5mm', background: s.accent } })),
      column({ inset: '10mm 8mm 7mm' },
        h('div', { style: { display: 'flex', gap: '5mm', alignItems: 'flex-end', flex: 'none' } },
          h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
            text(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, 6.5], { color: s.ink, letterSpacing: '0.12em' }),
            text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, textWrap: 'balance' })),
          h('div', { style: { flex: 'none', width: '32mm' } },
            svg(`<g fill="${s.ink}">${bars}</g>`, { height: '14mm' }, `0 0 ${x} 100`),
            text(digits, [s.listFont, 400, 5.5], { color: s.ink, textAlign: 'center', letterSpacing: '0.15em' }))),
        h('div', { style: { borderTop: `0.5mm solid ${s.ink}`, margin: '3mm 0 2mm', flex: 'none' } }),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', flex: 'none', marginBottom: '2mm' } },
          text('CONTENIDO', [s.listFont, 700, 5.5], { color: s.ink }), text(fill('{pistas} UDS. · {total}', values).toUpperCase(), [s.listFont, 700, 5.5], { color: s.ink })),
        list(s, tracks, { numberKind: 'pad', numberColor: s.ink, leader: '.' }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 400, 5], { color: s.ink, marginTop: '2mm', flex: 'none', borderTop: `0.2mm solid ${s.ink}`, paddingTop: '1mm' })));
  },
});

// ------------------------------------------------------------ Línea de metro
const metro = template({
  id: 'x-metro', category: C, name: 'Línea de metro',
  description: 'Las canciones como estaciones de una línea de metro.',
  colors: [['bg', 'Fondo', '#FFFFFF'], ['line', 'Línea', '#E4002B'], ['ink', 'Texto', '#1A1A1A'], ['accent', 'Cabecera', '#1A1A1A']],
  fonts: [['Título', 'title', 'Inter', 800, 16], ['Lista', 'list', 'Inter', 500, 6.4]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['lineText', 'Número de línea']],
  defaults: { lineText: '{pistas}' },
  presets: [{ name: 'Roja', style: {} }, { name: 'Azul', style: { line: '#0072CE' } }, { name: 'Noche', style: { bg: '#121212', ink: '#F2F2F2', accent: '#F2F2F2', line: '#FFC20E' } }],
  render({ style: s, tracks, values }) {
    const dot = `radial-gradient(circle, ${s.bg} 0 0.62mm, ${s.line} 0.65mm 1.25mm, transparent 1.3mm) center / 2.6mm 2.6mm no-repeat`;
    const track = (first, last) => `linear-gradient(${s.line}, ${s.line}) center ${first ? 'bottom' : last ? 'top' : 'center'} / 1.1mm ${first || last ? '50%' : '100%'} no-repeat`;
    return layer({ background: s.bg },
      column({ inset: '7mm 8mm' },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '3mm', flex: 'none', marginBottom: '4mm' } },
          h('div', { style: { width: '10mm', height: '10mm', borderRadius: '50%', background: s.line, display: 'grid', placeItems: 'center', flex: 'none' } },
            text(fill(s.lineText, values), ['Inter', 900, 12], { color: '#FFFFFF' })),
          h('div', { style: { minWidth: 0 } },
            text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.accent, lineHeight: 1.05, textWrap: 'balance' }),
            text(fill(s.artistText, values), [s.listFont, 500, 6.5], { color: s.ink, opacity: 0.7 }))),
        rows(s, tracks, (t) => {
          const all = tracks.length;
          const cols = listColumns(s);
          const per = Math.ceil(all / cols);
          const pos = t.index % per;
          const last = pos === per - 1 || t.index === all - 1;
          return [
            h('span', { style: { flex: 'none', width: '4mm', alignSelf: 'stretch', background: `${dot}, ${track(pos === 0, last)}` } }),
            fitTitle(t, { fontWeight: pos === 0 || last ? 800 : s.listWeight }),
            h('span', { text: t.duration, style: { flex: 'none', opacity: 0.55, fontSize: '0.9em' } }),
          ];
        }, { minFactor: 1.6 }),
        text(fill(s.infoText, values), [s.listFont, 500, 5.5], { color: s.ink, opacity: 0.6, marginTop: '2mm', flex: 'none' })));
  },
});

// ------------------------------------------------------------ Tipo gigante
const gigante = template({
  id: 'x-gigante', category: C, name: 'Tipo gigante',
  description: 'Un título de gran tamaño que rebasa el panel, con la lista superpuesta.',
  colors: [['bg', 'Fondo', '#FF4F00'], ['big', 'Letras gigantes', '#FFB18A'], ['ink', 'Texto', '#120A05'], ['accent', 'Números', '#FFFFFF']],
  fonts: [['Letras gigantes', 'title', 'Anton', 400, 150], ['Lista', 'list', 'Inter', 700, 6.4]],
  options: [{ key: 'rotate', label: 'Giro de las letras', type: 'number', min: -90, max: 90, step: 1, unit: '°' }],
  defaults: { rotate: -90 },
  presets: [{ name: 'Naranja', style: {} }, { name: 'Negro', style: { bg: '#0D0D0D', big: '#262626', ink: '#F5F5F5', accent: '#FF2E63' } }, { name: 'Azul', style: { bg: '#1D4ED8', big: '#3B6CF0', ink: '#FFFFFF', accent: '#FDE047', rotate: 0 } }],
  render({ style: s, tracks, values }) {
    const word = fill(s.titleText, values).toUpperCase() || 'DISCO';
    return layer({ background: s.bg, overflow: 'hidden' },
      h('div', { 'data-bleed': '', style: { position: 'absolute', left: '50%', top: '50%', transform: `translate(-50%, -50%) rotate(${s.rotate}deg)`, whiteSpace: 'nowrap' } },
        text(word, [s.titleFont, s.titleWeight, s.titleSize], { color: s.big, lineHeight: 0.8, letterSpacing: '-0.02em' })),
      column({ inset: '8mm 9mm' },
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 900, 9], { color: s.ink, flex: 'none' }),
        text(word, [s.listFont, 900, 9], { color: s.accent, flex: 'none', marginBottom: '6mm' }),
        list(s, tracks, { numberKind: 'pad', upper: true }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 700, 5.5], { color: s.ink, flex: 'none', marginTop: '2mm' })));
  },
});

// ------------------------------------------------------------ Panel LED
const led = template({
  id: 'x-led', category: C, name: 'Panel LED',
  description: 'Letrero de puntos luminosos, como el de un autobús.',
  colors: [['bg', 'Fondo', '#0A0A0A'], ['ink', 'Luz', '#FFB000'], ['accent', 'Números', '#FF5A1F']],
  fonts: [['Título', 'title', 'VT323', 400, 22], ['Lista', 'list', 'VT323', 400, 9.5]],
  decorations: [{ key: 'decoDots', label: 'Rejilla de puntos' }, { key: 'decoGlow', label: 'Brillo' }],
  presets: [{ name: 'Ámbar', style: {} }, { name: 'Verde', style: { ink: '#39FF14', accent: '#B6FF00' } }, { name: 'Rojo', style: { ink: '#FF2A2A', accent: '#FF9A3C' } }],
  render({ style: s, tracks, values }) {
    const glow = s.decoGlow !== false ? `0 0 0.8mm ${rgba(s.ink, 0.9)}, 0 0 2.4mm ${rgba(s.ink, 0.45)}` : 'none';
    return layer({ background: s.bg },
      column({ inset: '6mm', border: `0.8mm solid ${rgba(s.ink, 0.18)}`, borderRadius: '2mm', padding: '5mm', boxSizing: 'border-box', textShadow: glow },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(`> ${fill(s.artistText, values).toUpperCase()}`, [s.listFont, 400, s.listSize * 1.1], { color: s.accent, flex: 'none', margin: '1.5mm 0 3mm' }),
        list(s, tracks, { numberKind: 'pad', upper: true }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 400, s.listSize * 0.9], { color: s.ink, flex: 'none', marginTop: '1.5mm', opacity: 0.8 })),
      deco(s, 'decoDots', () => h('div', { style: { position: 'absolute', inset: 0, background: `radial-gradient(circle, transparent 0.22mm, ${rgba(s.bg, 0.55)} 0.3mm) 0 0 / 0.7mm 0.7mm`, pointerEvents: 'none' } })));
  },
});

// ------------------------------------------------------------ Panel de salidas
const salidas = template({
  id: 'x-salidas', category: C, name: 'Panel de salidas',
  description: 'Panel de aeropuerto: hora de salida de cada canción, puerta y estado.',
  colors: [['bg', 'Fondo', '#111316'], ['cell', 'Casillas', '#1D2026'], ['ink', 'Texto', '#F5D547'], ['accent', 'Cabecera', '#FFFFFF']],
  fonts: [['Título', 'title', 'Oswald', 600, 14], ['Lista', 'list', 'JetBrains Mono', 600, 6]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['startText', 'Hora de salida (hh:mm)']],
  defaults: { startText: '21:00' },
  presets: [{ name: 'Amarillo', style: {} }, { name: 'Blanco', style: { ink: '#FFFFFF', accent: '#F5D547' } }, { name: 'Azul', style: { bg: '#0B1E3F', cell: '#14305E', ink: '#FFFFFF', accent: '#7FD1FF' } }],
  render({ style: s, tracks, values }) {
    const [hh, mm] = (fill(s.startText, values).match(/(\d{1,2}):(\d{2})/) || [0, 21, 0]).slice(1).map(Number);
    let t0 = (hh * 60 + mm) * 60;
    const starts = tracks.map((t) => { const at = t0; t0 += t.seconds || 0; return at; });
    const hm = (sec) => `${String(Math.floor(sec / 3600) % 24).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;
    const em = s.listSize * 0.3528; // las casillas crecen con la letra
    const [timeW, gateW] = [`${(em * 3.8).toFixed(2)}mm`, `${Math.max(em * 1.9, 4).toFixed(2)}mm`];
    const cellStyle = { background: s.cell, padding: '0 0.8mm', borderRadius: '0.4mm' };
    const head = (label, style = {}) => text(label, [s.listFont, 700, 4.6], { color: s.accent, opacity: 0.8, letterSpacing: '0.1em', ...style });
    return layer({ background: s.bg },
      column({ inset: '6mm 6mm' },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '3mm', flex: 'none', marginBottom: '3mm' } },
          h('div', { style: { minWidth: 0 } },
            text(`✈ ${fill(s.titleText, values).toUpperCase()}`, [s.titleFont, s.titleWeight, s.titleSize], { color: s.accent, lineHeight: 1.05 }),
            text(fill(s.artistText, values).toUpperCase(), [s.listFont, 500, 5.5], { color: s.accent, opacity: 0.7 })),
          text('SALIDAS\nDEPARTURES', [s.titleFont, 600, 7], { color: s.ink, whiteSpace: 'pre', textAlign: 'right', lineHeight: 1.1 })),
        h('div', { style: { display: 'flex', gap: '1.4mm', flex: 'none', marginBottom: '1mm' } },
          head('HORA', { width: timeW, flex: 'none' }), head('DESTINO', { flex: 1 }), head('PTA', { width: gateW, flex: 'none' })),
        rows(s, tracks, (t) => [
          h('span', { text: hm(starts[t.index]), style: { ...cellStyle, flex: 'none', width: timeW, textAlign: 'center' } }),
          fitTitle(t, { ...cellStyle }, (x) => x.toUpperCase()),
          h('span', { text: String(t.number), style: { ...cellStyle, flex: 'none', width: gateW, textAlign: 'center' } }),
        ], { gap: '3mm', minFactor: 1.4 }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 500, 5], { color: s.accent, opacity: 0.6, flex: 'none', marginTop: '2mm' })));
  },
});

// ------------------------------------------------------------ Prospecto
const prospecto = template({
  id: 'x-prospecto', category: C, name: 'Prospecto',
  description: 'El folleto de un medicamento: composición, posología y advertencias.',
  colors: [['bg', 'Papel', '#FFFFFF'], ['ink', 'Texto', '#111111'], ['accent', 'Color de la marca', '#00843D']],
  fonts: [['Título', 'title', 'Arimo', 700, 13], ['Lista', 'list', 'Arimo', 400, 5.8]],
  texts: [['titleText', 'Título'], ['artistText', 'Laboratorio'], ['infoText', 'Datos (pie)'], ['doseText', 'Posología'], ['warnText', 'Advertencias']],
  defaults: {
    doseText: 'Una escucha completa al día, preferiblemente con auriculares. No exceder el volumen recomendado por los vecinos.',
    warnText: 'Puede producir ganas de bailar y tararear en público. No conducir con las ventanillas cerradas.',
  },
  presets: [{ name: 'Verde', style: {} }, { name: 'Azul', style: { accent: '#0057B8' } }, { name: 'Rojo', style: { accent: '#C8102E' } }],
  render({ style: s, tracks, values }) {
    const sec = (n, title) => text(`${n}. ${title}`, [s.titleFont, 700, 6.4], { color: s.accent, flex: 'none', margin: '2mm 0 0.8mm' });
    const para = (t) => text(t, [s.listFont, 400, s.listSize], { color: s.ink, flex: 'none', lineHeight: 1.3 });
    return layer({ background: s.bg },
      column({ inset: '6mm 7mm' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: `0.5mm solid ${s.accent}`, paddingBottom: '2mm', flex: 'none' } },
          h('div', {}, text('Prospecto: información para el oyente', [s.listFont, 700, 5.6], { color: s.ink }),
            text(`${fill(s.titleText, values)} ${tracks.length} pistas`, [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.1 }),
            text(`${fill('{total}', values)} de música · Uso auditivo`, [s.listFont, 400, 5.4], { color: s.ink })),
          h('div', { style: { width: '9mm', height: '9mm', background: s.accent, color: '#FFFFFF', display: 'grid', placeItems: 'center', fontFamily: fontStack('Arimo'), fontWeight: 700, fontSize: '14pt', flex: 'none' } }, '+')),
        sec(1, 'Composición'),
        list(s, tracks, { numberKind: 'plain', numberColor: s.accent, minFactor: 1.05, maxFactor: 1.9 }),
        sec(2, 'Posología'), para(fill(s.doseText, values)),
        sec(3, 'Advertencias'), para(fill(s.warnText, values)),
        text(`Titular: ${fill(s.artistText, values)} · ${fill(s.infoText, values)}`, [s.listFont, 400, 4.8], { color: s.ink, opacity: 0.7, flex: 'none', marginTop: '2mm' })));
  },
});

// ------------------------------------------------------------ Información nutricional
const nutricion = template({
  id: 'x-nutricion', category: C, name: 'Información nutricional',
  description: 'Tabla nutricional: cada canción con su % del disco.',
  colors: [['bg', 'Fondo', '#F7F4EC'], ['ink', 'Texto', '#000000'], ['accent', 'Resaltado', '#000000']],
  fonts: [['Título', 'title', 'Archivo Black', 400, 18], ['Lista', 'list', 'Arimo', 400, 6]],
  presets: [{ name: 'Clásica', style: {} }, { name: 'Negra', style: { bg: '#111111', ink: '#FFFFFF', accent: '#FFFFFF' } }, { name: 'Verde', style: { bg: '#E8F3E8', ink: '#123D1E', accent: '#123D1E' } }],
  render({ style: s, tracks, values }) {
    const total = totalSeconds(tracks) || 1;
    const thick = (w) => h('div', { style: { borderTop: `${w}mm solid ${s.ink}`, flex: 'none' } });
    return layer({ background: s.bg },
      column({ inset: '6mm 10mm', border: `0.5mm solid ${s.ink}`, padding: '3mm 4mm', boxSizing: 'border-box' },
        text('Información nutricional', [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none' }),
        text(`${fill(s.titleText, values)} · ${fill(s.artistText, values)}`, [s.listFont, 400, 6], { color: s.ink, flex: 'none', margin: '0.8mm 0 1mm' }),
        thick(0.3),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', flex: 'none', padding: '0.6mm 0' } }, text('Raciones por disco', [s.listFont, 700, 6], { color: s.ink }), text(String(tracks.length), [s.listFont, 700, 6], { color: s.ink })),
        thick(2),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flex: 'none' } }, text('Duración', [s.titleFont, 400, 11], { color: s.ink }), text(fill('{total}', values), [s.titleFont, 400, 11], { color: s.ink })),
        thick(1),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', flex: 'none', padding: '0.4mm 0' } }, text('% del disco*', [s.listFont, 700, 5], { color: s.ink })),
        thick(0.2),
        rows(s, tracks, (t) => [
          fitTitle(t, { fontWeight: t.index % 3 === 0 ? 700 : 400 }),
          h('span', { text: t.duration, style: { flex: 'none', opacity: 0.7 } }),
          h('span', { text: `${Math.round(((t.seconds || 0) / total) * 100)} %`, style: { flex: 'none', width: '3.3em', whiteSpace: 'nowrap', textAlign: 'right', fontWeight: 700, color: s.accent } }),
        ], { minFactor: 1.15, gap: '5mm' }),
        thick(1),
        text('* Porcentaje de la duración total. Contiene: ritmo. Puede contener trazas de estribillo.', [s.listFont, 400, 4.8], { color: s.ink, flex: 'none', marginTop: '1mm', lineHeight: 1.25 })));
  },
});

// ------------------------------------------------------------ Constelación
const constelacion = template({
  id: 'x-constelacion', category: C, name: 'Constelación',
  description: 'Cada canción es una estrella; unidas, forman la constelación del disco.',
  colors: [['bg', 'Cielo', '#0A1030'], ['bg2', 'Cielo (abajo)', '#1E1250'], ['star', 'Estrellas', '#FFF3C4'], ['ink', 'Texto', '#E9E6FF'], ['accent', 'Números', '#FFD86B']],
  fonts: [['Título', 'title', 'Cinzel', 600, 16], ['Lista', 'list', 'Cormorant Garamond', 600, 7.6]],
  options: [{ key: 'skyH', label: 'Alto del cielo', type: 'number', min: 30, max: 70, step: 1, unit: 'mm' }],
  defaults: { skyH: 50 },
  presets: [{ name: 'Noche', style: {} }, { name: 'Papel', style: { bg: '#F4EEDF', bg2: '#E8DFC8', star: '#1F2A44', ink: '#1F2A44', accent: '#9C6B1E' } }, { name: 'Aurora', style: { bg: '#03141A', bg2: '#0D3B3A', star: '#C9FFE5', accent: '#7DF9C8' } }],
  render({ style: s, tracks, values }) {
    const r = seeded(hashSeed(values.titulo || 'cielo') + tracks.length);
    const n = Math.min(tracks.length, 30) || 7;
    const pts = [];
    for (let i = 0; i < n; i += 1) pts.push([8 + (i / Math.max(1, n - 1)) * 184 + (r() - 0.5) * 10, 15 + r() * 70]);
    let m = '';
    for (let i = 0; i < 140; i += 1) m += `<circle cx="${(r() * 200).toFixed(1)}" cy="${(r() * 100).toFixed(1)}" r="${(0.15 + r() * 0.35).toFixed(2)}" fill="${s.star}" opacity="${(0.3 + r() * 0.5).toFixed(2)}"/>`;
    m += `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${s.star}" stroke-width="0.35" opacity=".55"/>`;
    pts.forEach(([x, y], i) => {
      const big = 1 + ((tracks[i]?.seconds || 180) / 300);
      m += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(big * 1.2).toFixed(2)}" fill="${s.star}" opacity=".18"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(big * 0.6).toFixed(2)}" fill="${s.star}"/>`;
      if (n <= 20) m += `<text x="${x.toFixed(1)}" y="${(y - big * 1.6).toFixed(1)}" font-size="3.6" text-anchor="middle" fill="${s.accent}" font-family="${esc(s.listFont)}" font-weight="700">${i + 1}</text>`;
    });
    return layer({ background: `linear-gradient(${s.bg}, ${s.bg2})` },
      svg(m, { position: 'absolute', left: 0, right: 0, top: '4mm', height: `${s.skyH}mm` }, '0 0 200 100'),
      column({ left: '7mm', right: '7mm', top: `${s.skyH + 4}mm`, bottom: '6mm' },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, letterSpacing: '0.15em', flex: 'none', textAlign: 'center' }),
        text(fill(s.artistText, values), [s.listFont, 600, 8], { color: s.accent, fontStyle: 'italic', flex: 'none', textAlign: 'center', marginBottom: '3mm' }),
        list(s, tracks, { numberKind: 'roman', gap: '3mm', numberStyle: { width: '6mm', fontSize: '0.85em' } })));
  },
});

// ------------------------------------------------------------ Ecualizador
const ecualizador = template({
  id: 'x-ecualizador', category: C, name: 'Ecualizador',
  description: 'Una barra por canción, de altura proporcional a su duración, con picos.',
  colors: [['bg', 'Fondo', '#0E0E14'], ['low', 'Barras (abajo)', '#00E676'], ['high', 'Barras (arriba)', '#FF1744'], ['ink', 'Texto', '#F1F1F1'], ['accent', 'Números', '#00E676']],
  fonts: [['Título', 'title', 'Audiowide', 400, 16], ['Lista', 'list', 'Rubik', 500, 6.2]],
  options: [{ key: 'eqH', label: 'Alto del ecualizador', type: 'number', min: 20, max: 60, step: 1, unit: 'mm' }, { key: 'segments', label: 'Segmentos por barra', type: 'number', min: 4, max: 20, step: 1 }],
  defaults: { eqH: 36, segments: 12 },
  presets: [{ name: 'Clásico', style: {} }, { name: 'Azul', style: { low: '#00B0FF', high: '#E040FB', accent: '#00B0FF' } }, { name: 'Claro', style: { bg: '#F2F2F2', ink: '#111111', low: '#111111', high: '#FF3D00', accent: '#FF3D00' } }],
  render({ style: s, tracks, values }) {
    const d = secs(tracks);
    const max = Math.max(...d, 1);
    const n = d.length || 1;
    const seg = Math.round(s.segments);
    let m = '';
    const bw = 100 / n;
    d.forEach((len, i) => {
      const lit = Math.max(1, Math.round((len / max) * seg));
      for (let k = 0; k < seg; k += 1) {
        const on = k < lit;
        const t = k / (seg - 1);
        const color = t > 0.75 ? s.high : t > 0.5 ? `color-mix(in srgb, ${s.low}, ${s.high})` : s.low;
        m += `<rect x="${(i * bw + bw * 0.12).toFixed(2)}" y="${(100 - (k + 1) * (100 / seg) + 0.8).toFixed(2)}" width="${(bw * 0.76).toFixed(2)}" height="${(100 / seg - 1.6).toFixed(2)}" style="fill:${color}" opacity="${on ? 1 : 0.12}"/>`;
      }
    });
    return layer({ background: s.bg },
      column({ inset: '7mm 8mm' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '3mm', flex: 'none' } },
          text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.05, textWrap: 'balance' }),
          text(fill(s.artistText, values), [s.listFont, 600, 6.5], { color: s.accent, textAlign: 'right' })),
        svg(m, { height: `${s.eqH}mm`, flex: 'none', margin: '3mm 0 4mm' }),
        list(s, tracks, { numberKind: 'pad' })));
  },
});

// ------------------------------------------------------------ Pixel
const pixel = template({
  id: 'x-pixel', category: C, name: 'Pixel',
  description: 'Un personaje de píxeles único, generado a partir del título del disco.',
  colors: [['bg', 'Fondo', '#1B1B3A'], ['sprite', 'Bicho', '#7CFF6B'], ['ink', 'Texto', '#F4F4F4'], ['accent', 'Números', '#FF6BD6']],
  fonts: [['Título', 'title', 'Pixelify Sans', 700, 18], ['Lista', 'list', 'Pixelify Sans', 500, 7]],
  options: [{ key: 'seed', label: 'Cambiar el personaje', type: 'number', min: 0, max: 99, step: 1 }],
  defaults: { seed: 0 },
  presets: [{ name: 'Noche', style: {} }, { name: 'Consola', style: { bg: '#9BBC0F', sprite: '#0F380F', ink: '#0F380F', accent: '#306230' } }, { name: 'Rosa', style: { bg: '#FFE3F1', sprite: '#D6006E', ink: '#3A0020', accent: '#D6006E' } }],
  render({ style: s, tracks, values }) {
    const r = seeded(hashSeed(`${values.titulo}${s.seed}`));
    let cells = '';
    for (let y = 0; y < 10; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const p = 0.45 + (y > 1 && y < 8 ? 0.15 : 0) - (x === 0 ? 0.15 : 0);
        if (r() < p) cells += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/><rect x="${9 - x}" y="${y}" width="1.02" height="1.02"/>`;
      }
    }
    // Ojos.
    cells += `<rect x="3" y="3" width="1" height="1" style="fill:${s.bg}"/><rect x="6" y="3" width="1" height="1" style="fill:${s.bg}"/>`;
    return layer({ background: s.bg },
      svg(`<g style="fill:${s.sprite}">${cells}</g>`, { position: 'absolute', right: '9mm', top: '8mm', width: '30mm', height: '30mm', imageRendering: 'pixelated' }, '0 0 10 10'),
      column({ left: '9mm', top: '9mm', right: '44mm', height: '30mm', justifyContent: 'center' },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.05, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, 8], { color: s.accent, marginTop: '2mm' })),
      column({ left: '9mm', right: '9mm', top: '46mm', bottom: '7mm' },
        list(s, tracks, { numberKind: 'pad' }),
        text(`SCORE ${fill('{total}', values)}`, [s.titleFont, 500, 6.5], { color: s.ink, opacity: 0.7, flex: 'none', marginTop: '2mm' })));
  },
});

// ------------------------------------------------------------ Carta
const carta = template({
  id: 'x-carta', category: C, name: 'Carta mística',
  description: 'Una carta de adivinación con marco ornamental, sol y luna.',
  colors: [['bg', 'Fondo', '#1B1430'], ['card', 'Naipe', '#F2E6C9'], ['ink', 'Tinta', '#2A1E3F'], ['accent', 'Dorado', '#B8862B']],
  fonts: [['Título', 'title', 'Cinzel', 700, 12], ['Lista', 'list', 'Cormorant Garamond', 600, 7.6]],
  texts: [['titleText', 'Título'], ['artistText', 'Artista'], ['infoText', 'Datos (pie)'], ['arcanaText', 'Número de arcano']],
  defaults: { arcanaText: '{pistas}' },
  presets: [{ name: 'Noche', style: {} }, { name: 'Rojo', style: { bg: '#3B0A0A', card: '#F5E9D3', ink: '#3B0A0A', accent: '#C2410C' } }, { name: 'Verde', style: { bg: '#0E2A22', card: '#EFE8D3', ink: '#0E2A22', accent: '#8A6D1D' } }],
  render({ style: s, tracks, values }) {
    const arcana = (() => { const n = Number(fill(s.arcanaText, values)); return Number.isFinite(n) && n > 0 ? n.toString() : fill(s.arcanaText, values); })();
    const roman = /^\d+$/.test(arcana) && Number(arcana) < 40 ? ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI', 'XXXII', 'XXXIII', 'XXXIV', 'XXXV', 'XXXVI', 'XXXVII', 'XXXVIII', 'XXXIX'][Number(arcana)] : arcana;
    let rays = '';
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r2 = i % 2 ? 15 : 19;
      rays += `<line x1="${30 + Math.cos(a) * 9}" y1="${20 + Math.sin(a) * 9}" x2="${30 + Math.cos(a) * r2}" y2="${20 + Math.sin(a) * r2}"/>`;
    }
    const emblem = `<g stroke="${s.accent}" stroke-width="0.8" fill="none">${rays}<circle cx="30" cy="20" r="7.5"/><path d="M27 17.5a3.6 3.6 0 1 0 5.5 4.6 4.4 4.4 0 1 1-5.5-4.6z" fill="${s.accent}"/></g>`;
    return layer({ background: s.bg },
      column({ inset: '5mm 14mm', background: s.card, borderRadius: '3mm', padding: '3mm', boxSizing: 'border-box' },
        column({ inset: '2mm', border: `0.4mm solid ${s.accent}`, outline: `0.2mm solid ${s.accent}`, outlineOffset: '-1.2mm', borderRadius: '2mm', padding: '3mm 5mm', boxSizing: 'border-box', alignItems: 'stretch' },
          text(roman, [s.titleFont, 700, 9], { color: s.ink, textAlign: 'center', flex: 'none' }),
          svg(emblem, { height: '20mm', flex: 'none', margin: '1mm 0' }, '0 0 60 40', 'xMidYMid meet'),
          list(s, tracks, { numberKind: 'roman', numberColor: s.accent, durations: false, cols: 1, rowStyle: { justifyContent: 'center' }, numberStyle: { fontSize: '0.75em' } }),
          h('div', { style: { borderTop: `0.3mm solid ${s.accent}`, margin: '2mm 0 1.5mm', flex: 'none' } }),
          text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, textAlign: 'center', letterSpacing: '0.12em', flex: 'none', lineHeight: 1.1 }),
          text(fill(s.artistText, values), [s.listFont, 600, 7.5], { color: s.accent, textAlign: 'center', fontStyle: 'italic', flex: 'none' }))));
  },
});

// ------------------------------------------------------------ Anillos
const anillos = template({
  id: 'x-anillos', category: C, name: 'Anillos',
  description: 'Un anillo concéntrico por canción, de longitud proporcional a su duración.',
  colors: [['bg', 'Fondo', '#FBF7F0'], ['c1', 'Color 1', '#0B6E4F'], ['c2', 'Color 2', '#F2A541'], ['ink', 'Texto', '#1C1C1C'], ['accent', 'Números', '#0B6E4F']],
  fonts: [['Título', 'title', 'Bricolage Grotesque', 800, 18], ['Lista', 'list', 'Inter', 500, 6]],
  presets: [{ name: 'Bosque', style: {} }, { name: 'Noche', style: { bg: '#101218', c1: '#8BE9FD', c2: '#FF79C6', ink: '#F8F8F2', accent: '#8BE9FD' } }, { name: 'Tierra', style: { bg: '#F3E9DC', c1: '#9C4221', c2: '#C08552', ink: '#3E2723', accent: '#9C4221' } }],
  render({ style: s, tracks, values }) {
    const d = secs(tracks);
    const max = Math.max(...d, 1);
    const n = Math.min(d.length, 24) || 1;
    const step = 46 / (n + 2);
    let m = '';
    for (let i = 0; i < n; i += 1) {
      const r = 48 - i * step;
      const frac = Math.min(0.999, d[i] / max) * 0.92;
      const a = -Math.PI / 2 + frac * Math.PI * 2;
      const x = 50 + Math.cos(a) * r;
      const y = 50 + Math.sin(a) * r;
      m += `<circle cx="50" cy="50" r="${r.toFixed(2)}" fill="none" stroke="${s.ink}" stroke-width="${(step * 0.62).toFixed(2)}" opacity=".07"/>`;
      m += `<path d="M50 ${(50 - r).toFixed(2)} A${r.toFixed(2)} ${r.toFixed(2)} 0 ${frac > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}" fill="none" stroke="${i % 2 ? s.c2 : s.c1}" stroke-width="${(step * 0.62).toFixed(2)}" stroke-linecap="round"/>`;
    }
    return layer({ background: s.bg },
      svg(m, { position: 'absolute', left: '7mm', top: '7mm', width: '50mm', height: '50mm' }),
      column({ left: '62mm', top: '8mm', right: '8mm', height: '48mm', justifyContent: 'flex-end' },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, 7], { color: s.accent, marginTop: '1.5mm' }),
        text(fill(s.infoText, values), [s.listFont, 500, 5.5], { color: s.ink, opacity: 0.6, marginTop: '1mm' })),
      column({ left: '8mm', right: '8mm', top: '62mm', bottom: '6mm' }, list(s, tracks, { numberKind: 'pad' })));
  },
});

export default [onda, reloj, barras, metro, gigante, led, salidas, prospecto, nutricion, constelacion, ecualizador, pixel, carta, anillos];
