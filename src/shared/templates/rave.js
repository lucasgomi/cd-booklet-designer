// «Rave» — electrónica: rejilla en perspectiva, verde ácido, letra
// futurista y el título repetido en contorno. Portada tipo flyer.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

const grid = (s, top) => h('div', { style: { position: 'absolute', left: 0, right: 0, top, bottom: 0, overflow: 'hidden', perspective: '30mm', perspectiveOrigin: '50% 0' } },
  h('div', { style: { position: 'absolute', left: '-60mm', right: '-60mm', top: 0, height: '150mm', transformOrigin: '50% 0', transform: 'rotateX(65deg)', backgroundImage: `linear-gradient(${s.acid} 0.3mm, transparent 0.3mm), linear-gradient(90deg, ${s.acid} 0.3mm, transparent 0.3mm)`, backgroundSize: '9mm 9mm', opacity: 0.55 } }));

export default {
  id: 'rave',
  category: 'Carátula + lista',
  name: 'Rave',
  description: 'Electrónica: rejilla en perspectiva, verde ácido y letra futurista.',
  defaults: {
    bg: '#050505', acid: '#C6FF00', ink: '#F2F2F2', accent: '#FF2E88',
    titleFont: 'Orbitron', titleWeight: 900, titleSize: 22,
    listFont: 'Space Mono', listWeight: 400, listSize: 6.2,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoGrid', label: 'Rejilla' }, { key: 'decoEcho', label: 'Título repetido en contorno' }],
  presets: [
    { name: 'Ácido', style: {} },
    { name: 'Rosa', style: { acid: '#FF2E88', accent: '#3DF2FF' } },
    { name: 'Azul', style: { acid: '#2EC5FF', accent: '#FFE45C' } },
    { name: 'Blanco', style: { bg: '#F2F2F2', acid: '#111111', ink: '#111111', accent: '#FF3B00' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['acid', 'Color ácido'], ['ink', 'Texto'], ['accent', 'Acento']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoGrid', () => grid(s, '84mm')),
      h('div', { style: { position: 'absolute', inset: '6mm 7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.acid, lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(`// ${fill(s.artistText, values)}`, [s.listFont, 700, s.listSize * 1.2], { color: s.accent, marginTop: '1mm', flex: 'none' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, marginTop: '3mm', border: `0.3mm solid ${s.acid}`, padding: '2.2mm 2.6mm', display: 'flex', background: rgba(s.bg, 0.85) } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.acid, upper: true })),
        text(`[ ${fill(s.infoText, values)} ]`.toUpperCase(), [s.listFont, 400, s.listSize * 0.85], { color: s.acid, marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values).toUpperCase();
    const size = coverSize(title, 40, 408, 2);
    const echo = (i) => coverTitle(title, [s.titleFont, s.titleWeight, size], { color: 'transparent', WebkitTextStroke: `0.25mm ${s.acid}`, lineHeight: 1, opacity: 1 - i * 0.22, textAlign: 'center', textWrap: 'balance' }, 2, 19);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoGrid', () => grid(s, '70mm')),
      h('div', { style: { position: 'absolute', inset: '10mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '1mm' } },
        deco(s, 'decoEcho', () => h('div', { style: { display: 'contents' } }, echo(3), echo(2), echo(1))),
        coverTitle(title, [s.titleFont, s.titleWeight, size], { color: s.acid, lineHeight: 1, textAlign: 'center', textWrap: 'balance' }, 2, 19),
        coverTitle(`// ${fill(s.artistText, values)}`, [s.listFont, 700, 11], { color: s.accent, marginTop: '4mm' }, 1, 7)));
  },
};
