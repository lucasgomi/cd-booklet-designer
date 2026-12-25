// «Indie» — foto con borde blanco y grano de carrete, título a mano y
// datos a máquina de escribir. La foto es la imagen de fondo del proyecto.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';

const photo = (ctx, style) => {
  const { style: s, state, asset } = ctx;
  const url = asset(state.images.background);
  return h('div', { style: { position: 'absolute', overflow: 'hidden', background: `linear-gradient(160deg, ${s.photo1}, ${s.photo2})`, ...style } },
    url ? h('img', { src: url, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: s.mono ? 'grayscale(1) contrast(1.1)' : 'saturate(0.85) sepia(0.15)' } }) : null,
    grain('#FFFFFF', { dots: 160, opacity: 0.25, seed: 13 }));
};

export default {
  id: 'indie',
  category: 'Carátula + lista',
  name: 'Indie',
  description: 'Foto con borde blanco y grano, título a mano y datos a máquina.',
  defaults: {
    paper: '#F3F0EA', ink: '#222222', accent: '#C0392B', photo1: '#7FA6B8', photo2: '#E7B07D', mono: false,
    titleFont: 'Caveat', titleWeight: 700, titleSize: 22,
    listFont: 'Courier Prime', listWeight: 400, listSize: 7,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoPhoto', label: 'Foto (la imagen de fondo de «Imágenes»)' }],
  presets: [
    { name: 'Carrete', style: {} },
    { name: 'Blanco y negro', style: { mono: true, photo1: '#555555', photo2: '#BBBBBB', accent: '#111111' } },
    { name: 'Sepia', style: { paper: '#EFE4D0', photo1: '#8C6A4A', photo2: '#E8C99A', accent: '#7A3E1D' } },
    { name: 'Noche', style: { paper: '#1C1C1E', ink: '#EDEDED', photo1: '#1F2A44', photo2: '#6A4C93', accent: '#FFB4A2' } },
  ],
  controls: standardControls([['paper', 'Papel'], ['ink', 'Texto'], ['accent', 'Acento'], ['photo1', 'Foto (sin imagen) 1'], ['photo2', 'Foto (sin imagen) 2']], [['Título', 'title'], ['Lista', 'list']], undefined, [{ key: 'mono', label: 'Foto en blanco y negro', type: 'toggle' }]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoPhoto', () => photo(ctx, { left: '7mm', top: '7mm', width: '28mm', height: '28mm' })),
      h('div', { style: { position: 'absolute', left: s.decoPhoto === false ? '7mm' : '39mm', right: '7mm', top: '7mm', height: '28mm', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.95, textWrap: 'balance' }),
        text(fill(s.artistText, values).toLowerCase(), [s.listFont, 400, s.listSize * 1.1], { color: s.accent, marginTop: '1mm' })),
      h('div', { style: { position: 'absolute', left: '7mm', right: '7mm', top: '40mm', bottom: '7mm', display: 'flex', flexDirection: 'column' } },
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, numberKind: 'dot', align: 'baseline' }),
        text(fill(s.infoText, values).toLowerCase(), [s.listFont, 400, s.listSize * 0.85], { color: s.ink, opacity: 0.6, marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoPhoto', () => photo(ctx, { left: '8mm', top: '8mm', right: '8mm', bottom: '26mm' })),
      h('div', { style: { position: 'absolute', left: '9mm', right: '9mm', bottom: '7mm', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '3mm' } },
        coverTitle(fill(s.titleText, values), [s.titleFont, s.titleWeight, 22], { color: s.ink, lineHeight: 1, flex: '1 1 0' }, 2, 15),
        coverTitle(fill(s.artistText, values).toLowerCase(), [s.listFont, 400, 8], { color: s.accent, flex: '0 1 auto', maxWidth: '45%', textAlign: 'right' }, 2, 8)));
  },
};
