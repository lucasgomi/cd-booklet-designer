// «Rock duro» — negro sucio, letras de plantilla (estarcido), cinta roja y
// rayones. Portada con el nombre enorme torcido y una «X» de cinta.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';

const tape = (s, style) => h('div', { style: { position: 'absolute', background: s.accent, boxShadow: `0 0.4mm 0.8mm ${rgba('#000000', 0.4)}`, ...style } });

export default {
  id: 'rock-duro',
  category: 'Carátula + lista',
  name: 'Rock duro',
  description: 'Negro sucio, letras de estarcido, cinta roja y rayones.',
  defaults: {
    bg: '#0E0D0C', ink: '#E8E2D0', accent: '#C1121F', dirt: '#E8E2D0',
    titleFont: 'Black Ops One', titleWeight: 400, titleSize: 26,
    listFont: 'Oswald', listWeight: 500, listSize: 7,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoTape', label: 'Cinta' }, { key: 'decoGrain', label: 'Suciedad y rayones' }],
  presets: [
    { name: 'Negro y rojo', style: {} },
    { name: 'Óxido', style: { bg: '#24160F', accent: '#D9822B', ink: '#F0E2C8', dirt: '#D9822B' } },
    { name: 'Hueso', style: { bg: '#E8E2D0', ink: '#141414', accent: '#141414', dirt: '#141414' } },
    { name: 'Gasolina', style: { bg: '#0B1A14', accent: '#F2C230', ink: '#E6F2DA', dirt: '#F2C230' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['ink', 'Texto'], ['accent', 'Cinta y números'], ['dirt', 'Suciedad']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain(s.dirt, { dots: 140, scratches: 26, opacity: 0.35 })),
      deco(s, 'decoTape', () => tape(s, { left: '-4mm', top: '9mm', width: '60mm', height: '6mm', transform: 'rotate(-4deg)' })),
      h('div', { style: { position: 'absolute', inset: '7mm 7mm 6mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, flex: 'none', textWrap: 'balance', transform: 'rotate(-1.5deg)', marginBottom: '1mm' }),
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 700, s.listSize * 1.3], { color: s.accent, letterSpacing: '0.2em', flex: 'none', marginBottom: '3mm' }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, upper: true, numberStyle: { fontWeight: 700 } }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, letterSpacing: '0.2em', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const name = fill(s.artistText, values) || fill(s.titleText, values);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain(s.dirt, { dots: 220, scratches: 45, opacity: 0.4, seed: 3 })),
      deco(s, 'decoTape', () => h('div', {},
        tape(s, { left: '-10mm', top: '50mm', width: '150mm', height: '9mm', transform: 'rotate(-35deg)' }),
        tape(s, { left: '-10mm', top: '50mm', width: '150mm', height: '9mm', transform: 'rotate(35deg)' }))),
      h('div', { style: { position: 'absolute', inset: '10mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
        coverTitle(name.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(name, 44, 510)], { color: s.ink, lineHeight: 0.9, textWrap: 'balance', transform: 'rotate(-6deg)', textShadow: `1.2mm 1.2mm 0 ${s.bg}` }),
        text(fill(s.titleText, values).toUpperCase(), [s.listFont, 700, 12], { color: s.bg, background: s.ink, padding: '0.6mm 3mm', marginTop: '6mm', letterSpacing: '0.25em', transform: 'rotate(-6deg)' })));
  },
};
