// «Urbano» — reguetón / trap latino: título cromado Y2K, neón, destellos y
// fondo oscuro con grano. Portada con el título enorme metalizado.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';

const metal = (s) => ({
  backgroundImage: `linear-gradient(175deg, ${s.chrome1} 0%, ${s.chrome2} 45%, ${s.chrome1} 52%, ${s.chrome2} 100%)`,
  WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: `drop-shadow(0 0 1.4mm ${rgba(s.neon, 0.7)})`,
});
const sparkles = (s, list) => h('div', {}, ...list.map(([x, y, z]) => text('✦', ['Arimo', 400, z], { position: 'absolute', left: `${x}mm`, top: `${y}mm`, color: s.chrome1, textShadow: `0 0 1.6mm ${s.neon}`, lineHeight: 1 })));

export default {
  id: 'urbano',
  category: 'Carátula + lista',
  name: 'Urbano',
  description: 'Reguetón y trap latino: cromado Y2K, neón y destellos.',
  defaults: {
    bg: '#0A0A12', bg2: '#2A0E3A', chrome1: '#FFFFFF', chrome2: '#9AA3B5', neon: '#FF2EA6', ink: '#F2F2F7',
    titleFont: 'Rubik Mono One', titleWeight: 400, titleSize: 20,
    listFont: 'Space Grotesk', listWeight: 600, listSize: 6.8,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoSparkles', label: 'Destellos ✦' }, { key: 'decoGrain', label: 'Grano' }],
  presets: [
    { name: 'Neón rosa', style: {} },
    { name: 'Verde ácido', style: { bg2: '#0E2A12', neon: '#5DFF3A' } },
    { name: 'Oro', style: { chrome1: '#FFF4C2', chrome2: '#C9A227', neon: '#FFB02E', bg2: '#2B1A05' } },
    { name: 'Azul eléctrico', style: { bg2: '#06213A', neon: '#2EC5FF' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['bg2', 'Resplandor'], ['chrome1', 'Cromado: brillo'], ['chrome2', 'Cromado: sombra'], ['neon', 'Neón'], ['ink', 'Texto']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: `radial-gradient(ellipse at 80% 0%, ${s.bg2}, ${s.bg} 65%)`, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain('#FFFFFF', { dots: 120, opacity: 0.2 })),
      deco(s, 'decoSparkles', () => sparkles(s, [[104, 8, 12], [6, 30, 7]])),
      h('div', { style: { position: 'absolute', inset: '7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { ...metal(s), lineHeight: 1, flex: 'none', textWrap: 'balance', paddingRight: '12mm' }),
        text(fill(s.artistText, values), [s.listFont, 700, s.listSize * 1.3], { color: s.neon, marginTop: '1.5mm', flex: 'none', textShadow: `0 0 1.2mm ${rgba(s.neon, 0.8)}` }),
        h('div', { style: { height: '0.3mm', background: `linear-gradient(90deg, ${s.neon}, transparent)`, margin: '3mm 0 2.5mm', flex: 'none' } }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.neon }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.55, letterSpacing: '0.15em', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: `radial-gradient(ellipse at 50% 60%, ${s.bg2}, ${s.bg} 70%)`, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain('#FFFFFF', { dots: 200, opacity: 0.25, seed: 4 })),
      deco(s, 'decoSparkles', () => sparkles(s, [[14, 14, 16], [96, 20, 10], [100, 92, 18], [18, 96, 8]])),
      h('div', { style: { position: 'absolute', inset: '10mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
        coverTitle(title.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(title, 38, 425)], { ...metal(s), lineHeight: 1, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 700, 13], { color: s.neon, marginTop: '5mm', textShadow: `0 0 1.6mm ${s.neon}` })));
  },
};
