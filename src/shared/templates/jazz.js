// «Jazz» — portadas de los discos de jazz de los 50/60: bloques de color
// plano, letra condensada enorme y filetes finos.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

export default {
  id: 'jazz',
  category: 'Carátula + lista',
  name: 'Jazz',
  description: 'Bloques de color plano, letra condensada enorme y filetes finos.',
  defaults: {
    bg: '#0E2A47', block: '#2E7BC4', accent: '#F2A900', ink: '#FFFFFF', paper: '#F4F0E6',
    titleFont: 'League Gothic', titleWeight: 400, titleSize: 40,
    listFont: 'Montserrat', listWeight: 600, listSize: 6.4,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoBlocks', label: 'Bloques de color' }, { key: 'decoRules', label: 'Filetes' }],
  presets: [
    { name: 'Azul', style: {} },
    { name: 'Naranja', style: { bg: '#1A1A1A', block: '#E8551E', accent: '#F4F0E6' } },
    { name: 'Verde', style: { bg: '#0F3B2E', block: '#3E9E6E', accent: '#F2D94E' } },
    { name: 'Papel', style: { bg: '#F4F0E6', block: '#111111', accent: '#C8102E', ink: '#111111', paper: '#111111' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['block', 'Bloque'], ['accent', 'Acento'], ['ink', 'Texto'], ['paper', 'Filetes']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBlocks', () => h('div', { style: { position: 'absolute', left: 0, top: 0, width: '9mm', height: '100%', background: s.block } })),
      h('div', { style: { position: 'absolute', inset: '6mm 7mm 6mm 14mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, s.listSize * 1.2], { color: s.accent, letterSpacing: '0.25em', flex: 'none' }),
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize * 0.75], { color: s.ink, lineHeight: 0.9, flex: 'none', textWrap: 'balance' }),
        deco(s, 'decoRules', () => h('div', { style: { borderTop: `0.25mm solid ${s.paper}`, borderBottom: `0.25mm solid ${s.paper}`, height: '0.8mm', margin: '2.5mm 0', flex: 'none', opacity: 0.7 } })) || h('div', { style: { height: '3mm', flex: 'none' } }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, upper: true }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, letterSpacing: '0.2em', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const words = fill(s.titleText, values).toUpperCase().split(/\s+/).filter(Boolean);
    const longest = Math.max(3, ...words.map((w) => w.length));
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBlocks', () => h('div', {},
        h('div', { style: { position: 'absolute', right: 0, top: 0, width: '46mm', height: '72mm', background: s.block } }),
        h('div', { style: { position: 'absolute', right: '46mm', top: '72mm', width: '18mm', height: '18mm', background: s.accent } }))),
      h('div', { style: { position: 'absolute', left: '8mm', top: '8mm', right: '8mm', display: 'flex', flexDirection: 'column' } },
        // Hasta cuatro palabras, una por línea; más, un bloque que cabe entero.
        ...(words.length <= 4
          ? words.map((w) => coverTitle(w, [s.titleFont, s.titleWeight, Math.min(78, 520 / longest, 290 / words.length)], { color: s.ink, lineHeight: 0.85 }, 1, 40))
          : [coverTitle(words.join(' '), [s.titleFont, s.titleWeight, 60], { color: s.ink, lineHeight: 0.9 }, 5, 84)])),
      deco(s, 'decoRules', () => h('div', { style: { position: 'absolute', left: '8mm', right: '8mm', bottom: '17mm', borderTop: `0.3mm solid ${s.paper}` } })),
      coverTitle(fill(s.artistText, values).toUpperCase(), [s.listFont, 800, 10], { position: 'absolute', left: '8mm', right: '8mm', bottom: '9mm', color: s.accent, letterSpacing: '0.3em' }, 1, 6));
  },
};
