// «Pop» — pop actual: manchas de color difuminadas, título enorme en
// minúsculas y la lista en un panel de cristal.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';

const blobs = (s) => layer({ background: `radial-gradient(circle at 18% 22%, ${s.c1} 0, transparent 42%), radial-gradient(circle at 85% 30%, ${s.c2} 0, transparent 45%), radial-gradient(circle at 60% 90%, ${s.c3} 0, transparent 50%), ${s.bg}` });

export default {
  id: 'pop-moderno',
  category: 'Carátula + lista',
  name: 'Pop',
  description: 'Manchas de color difuminadas, título enorme y panel de cristal.',
  defaults: {
    bg: '#FFE9DD', c1: '#FF8FB1', c2: '#FFC46B', c3: '#B69CFF', ink: '#2A1B3D', glass: '#FFFFFF',
    titleFont: 'Syne', titleWeight: 700, titleSize: 30,
    listFont: 'DM Sans', listWeight: 500, listSize: 6.8,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoBlobs', label: 'Manchas de color' }, { key: 'decoGrain', label: 'Grano' }],
  presets: [
    { name: 'Melocotón', style: {} },
    { name: 'Lavanda', style: { bg: '#ECE6FF', c1: '#9C8CFF', c2: '#7FD3FF', c3: '#FF9EDB' } },
    { name: 'Lima', style: { bg: '#F2FFD9', c1: '#B6F23D', c2: '#3DD6A8', c3: '#FFE45C', ink: '#1C2A12' } },
    { name: 'Noche', style: { bg: '#130F22', c1: '#6A3DFF', c2: '#FF3E8E', c3: '#1EA7FF', ink: '#FFFFFF', glass: '#1E1838' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['c1', 'Mancha 1'], ['c2', 'Mancha 2'], ['c3', 'Mancha 3'], ['ink', 'Texto'], ['glass', 'Panel']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBlobs', () => blobs(s)),
      deco(s, 'decoGrain', () => grain(s.ink, { dots: 120, opacity: 0.18 })),
      h('div', { style: { position: 'absolute', inset: '7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toLowerCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 0.9, letterSpacing: '-0.03em', flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values).toLowerCase(), [s.listFont, 600, s.listSize * 1.4], { color: s.ink, opacity: 0.75, marginTop: '1mm', flex: 'none' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, marginTop: '4mm', background: rgba(s.glass, 0.55), border: `0.3mm solid ${rgba('#FFFFFF', 0.7)}`, borderRadius: '4mm', padding: '2.6mm 3.2mm', display: 'flex', boxShadow: `0 1mm 4mm ${rgba(s.ink, 0.12)}` } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.ink, numberStyle: { opacity: 0.5 } })),
        text(fill(s.infoText, values).toLowerCase(), [s.listFont, 500, s.listSize * 0.9], { color: s.ink, opacity: 0.7, marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values).toLowerCase();
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBlobs', () => blobs(s)),
      deco(s, 'decoGrain', () => grain(s.ink, { dots: 160, opacity: 0.2, seed: 5 })),
      h('div', { style: { position: 'absolute', inset: '9mm', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } },
        text(fill(s.artistText, values).toLowerCase(), [s.listFont, 600, 11], { color: s.ink, opacity: 0.8 }),
        coverTitle(title, [s.titleFont, s.titleWeight, coverSize(title, 56, 646)], { color: s.ink, lineHeight: 0.85, letterSpacing: '-0.04em', textWrap: 'balance' })));
  },
};
