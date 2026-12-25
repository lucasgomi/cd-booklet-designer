// «Lo-fi» — chill: degradado de atardecer, una ventana con la luna y
// estrellas, letra redondeada. Portada con la ventana grande.
import { h, fontStack, rgba } from '../dom.js';
import { deco, seeded } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

const stars = (s, seed, n) => { const r = seeded(seed); return h('div', {}, ...Array.from({ length: n }, () => h('div', { style: { position: 'absolute', left: `${(r() * 100).toFixed(1)}%`, top: `${(r() * 100).toFixed(1)}%`, width: '0.6mm', height: '0.6mm', borderRadius: '50%', background: s.star, boxShadow: `0 0 0.8mm ${s.star}` } }))); };
const sky = (s) => `linear-gradient(${s.sky1}, ${s.sky2} 60%, ${s.sky3})`;

export default {
  id: 'lofi',
  category: 'Carátula + lista',
  name: 'Lo-fi',
  description: 'Estética lo-fi: atardecer, ventana con luna y estrellas, letra redondeada.',
  defaults: {
    sky1: '#2B2357', sky2: '#C86B98', sky3: '#FFB48A', moon: '#FFF1C9', star: '#FFFFFF', frame: '#3B2A3F', card: '#2B2357', ink: '#FFF4EA',
    titleFont: 'Comfortaa', titleWeight: 700, titleSize: 20,
    listFont: 'Quicksand', listWeight: 600, listSize: 6.8,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoStars', label: 'Estrellas' }, { key: 'decoMoon', label: 'Luna' }],
  presets: [
    { name: 'Atardecer', style: {} },
    { name: 'Noche', style: { sky1: '#070B1F', sky2: '#1B2A57', sky3: '#3E4C8A', frame: '#151A33', card: '#0D1430' } },
    { name: 'Matcha', style: { sky1: '#3E5A45', sky2: '#9DBF8F', sky3: '#E8F0C8', moon: '#FFFDF0', frame: '#2C3A2F', card: '#2C3A2F' } },
    { name: 'Cereza', style: { sky1: '#5A2448', sky2: '#F29BB8', sky3: '#FFE0E6', frame: '#3A1A30', card: '#5A2448' } },
  ],
  controls: standardControls([['sky1', 'Cielo arriba'], ['sky2', 'Cielo medio'], ['sky3', 'Cielo abajo'], ['moon', 'Luna'], ['star', 'Estrellas'], ['frame', 'Marco de la ventana'], ['card', 'Panel'], ['ink', 'Texto']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: sky(s), overflow: 'hidden' },
      deco(s, 'decoStars', () => h('div', { style: { position: 'absolute', inset: '0 0 60% 0' } }, stars(s, 3, 22))),
      deco(s, 'decoMoon', () => h('div', { style: { position: 'absolute', right: '10mm', top: '7mm', width: '13mm', height: '13mm', borderRadius: '50%', background: s.moon, boxShadow: `0 0 4mm ${rgba(s.moon, 0.7)}` } })),
      h('div', { style: { position: 'absolute', inset: '7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toLowerCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1, flex: 'none', paddingRight: '18mm' }),
        text(fill(s.artistText, values).toLowerCase(), [s.listFont, 600, s.listSize * 1.2], { color: s.ink, opacity: 0.8, marginTop: '1mm', flex: 'none' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, marginTop: '5mm', background: rgba(s.card, 0.65), borderRadius: '4mm', padding: '3mm', display: 'flex' } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.moon })),
        text(`♪ ${fill(s.infoText, values).toLowerCase()}`, [s.listFont, 500, s.listSize * 0.9], { color: s.ink, opacity: 0.95, textShadow: '0 0 0.8mm rgba(0,0,0,.55), 0 0 0.3mm rgba(0,0,0,.4)', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.frame, overflow: 'hidden' },
      h('div', { style: { position: 'absolute', left: '14mm', right: '14mm', top: '10mm', height: '72mm', borderRadius: '30mm 30mm 2mm 2mm', background: sky(s), overflow: 'hidden', border: `1.6mm solid ${rgba('#000000', 0.25)}` } },
        deco(s, 'decoStars', () => stars(s, 8, 30)),
        deco(s, 'decoMoon', () => h('div', { style: { position: 'absolute', left: '50%', top: '16mm', width: '22mm', height: '22mm', transform: 'translateX(-50%)', borderRadius: '50%', background: s.moon, boxShadow: `0 0 8mm ${rgba(s.moon, 0.8)}` } })),
        h('div', { style: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: '1.2mm', background: rgba('#000000', 0.25) } })),
      h('div', { style: { position: 'absolute', left: '10mm', right: '10mm', bottom: '9mm', textAlign: 'center' } },
        coverTitle(fill(s.titleText, values).toLowerCase(), [s.titleFont, s.titleWeight, 20], { color: s.ink, lineHeight: 1.05, textWrap: 'balance' }, 2, 17),
        coverTitle(fill(s.artistText, values).toLowerCase(), [s.listFont, 600, 10], { color: s.ink, opacity: 0.75, marginTop: '1.5mm' }, 1, 7)));
  },
};
