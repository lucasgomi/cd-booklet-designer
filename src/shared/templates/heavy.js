// «Heavy metal» — logo cromado con fuego, rayos y fondo rojo infierno.
// Portada con el logo enorme y llamas abajo.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';

const chrome = (s) => ({
  backgroundImage: `linear-gradient(180deg, ${s.chrome1} 0%, ${s.chrome2} 46%, ${s.bg} 50%, ${s.chrome1} 56%, ${s.chrome2} 100%)`,
  WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextStroke: `0.15mm ${rgba(s.chrome1, 0.6)}`,
  filter: `drop-shadow(0 0 1.6mm ${rgba(s.fire, 0.8)})`,
});
const flames = (s, height) => h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, height,
  background: `radial-gradient(ellipse 12% 60% at 10% 100%, ${s.fire}, transparent), radial-gradient(ellipse 14% 80% at 30% 100%, ${s.fire2}, transparent), radial-gradient(ellipse 12% 70% at 52% 100%, ${s.fire}, transparent), radial-gradient(ellipse 15% 85% at 74% 100%, ${s.fire2}, transparent), radial-gradient(ellipse 12% 60% at 94% 100%, ${s.fire}, transparent)` } });

export default {
  id: 'heavy',
  category: 'Carátula + lista',
  name: 'Heavy metal',
  description: 'Logo cromado con resplandor de fuego, rayos y llamas.',
  defaults: {
    bg: '#070505', bg2: '#3A0806', chrome1: '#FFFFFF', chrome2: '#8E96A3', fire: '#FF5A1F', fire2: '#FFC02E', ink: '#EDE6E0',
    titleFont: 'Metal Mania', titleWeight: 400, titleSize: 30,
    listFont: 'Oswald', listWeight: 500, listSize: 7,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoFlames', label: 'Llamas' }, { key: 'decoBolts', label: 'Rayos ⚡' }],
  presets: [
    { name: 'Fuego', style: {} },
    { name: 'Hielo', style: { bg2: '#06213A', fire: '#3DB7FF', fire2: '#B8ECFF', chrome2: '#7FA7C9' } },
    { name: 'Veneno', style: { bg2: '#0E2A06', fire: '#5DFF3A', fire2: '#E6FF5A', chrome2: '#7E9A6A' } },
    { name: 'Oro', style: { chrome1: '#FFF4C2', chrome2: '#C9A227', bg2: '#2B1A05', fire: '#FFB02E', fire2: '#FFE58A' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['bg2', 'Resplandor del fondo'], ['chrome1', 'Cromado: brillo'], ['chrome2', 'Cromado: sombra'], ['fire', 'Fuego 1'], ['fire2', 'Fuego 2'], ['ink', 'Texto']], [['Logo', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: `radial-gradient(ellipse at 50% 0%, ${s.bg2}, ${s.bg} 70%)`, overflow: 'hidden' },
      deco(s, 'decoFlames', () => flames(s, '14mm')),
      deco(s, 'decoBolts', () => h('div', {},
        text('⚡', ['Arimo', 700, 16], { position: 'absolute', left: '2.5mm', top: '6mm', color: s.fire2, textShadow: `0 0 2mm ${s.fire}` }),
        text('⚡', ['Arimo', 700, 16], { position: 'absolute', right: '2.5mm', top: '6mm', color: s.fire2, textShadow: `0 0 2mm ${s.fire}`, transform: 'scaleX(-1)' }))),
      h('div', { style: { position: 'absolute', inset: '6mm 8mm 9mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.artistText, values), [s.titleFont, s.titleWeight, s.titleSize * 0.8], { ...chrome(s), textAlign: 'center', lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(fill(s.titleText, values).toUpperCase(), [s.listFont, 700, s.listSize * 1.2], { color: s.fire2, textAlign: 'center', letterSpacing: '0.3em', margin: '1.5mm 0 3mm', flex: 'none' }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.fire, upper: true }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.6, textAlign: 'center', letterSpacing: '0.2em', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const logo = fill(s.artistText, values) || fill(s.titleText, values);
    return layer({ background: `radial-gradient(ellipse at 50% 45%, ${s.bg2}, ${s.bg} 75%)`, overflow: 'hidden' },
      deco(s, 'decoFlames', () => flames(s, '42mm')),
      grain('#FFFFFF', { dots: 60, opacity: 0.25, seed: 9 }),
      h('div', { style: { position: 'absolute', inset: '10mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
        coverTitle(logo, [s.titleFont, s.titleWeight, coverSize(logo, 52, 544)], { ...chrome(s), lineHeight: 1, textWrap: 'balance' }),
        text(fill(s.titleText, values).toUpperCase(), [s.listFont, 700, 12], { color: s.fire2, marginTop: '5mm', letterSpacing: '0.35em', textShadow: `0 0 2mm ${s.fire}` })));
  },
};
