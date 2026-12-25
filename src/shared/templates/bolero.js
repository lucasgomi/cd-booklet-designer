// «Bolero» — cartel latino antiguo: rayos de sol desvaídos, trama de
// imprenta, letra con remates y una rúbrica. Portada tipo cartel de cine.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

const sunburst = (s) => layer({ background: `repeating-conic-gradient(from 0deg at 50% 110%, ${s.ray1} 0 6deg, ${s.ray2} 6deg 12deg)` });
const halftone = (s) => layer({ background: `radial-gradient(circle, ${rgba(s.ink, 0.25)} 0.25mm, transparent 0.32mm) 0 0 / 1.3mm 1.3mm` });

export default {
  id: 'bolero',
  category: 'Carátula + lista',
  name: 'Bolero',
  description: 'Cartel latino antiguo: rayos desvaídos, trama de imprenta y rúbrica.',
  defaults: {
    ray1: '#F2C9A0', ray2: '#E8B488', ink: '#3A1E14', accent: '#B23A48', card: '#FFF6E8',
    titleFont: 'Yeseva One', titleWeight: 400, titleSize: 20,
    scriptFont: 'Pacifico', scriptWeight: 400, scriptSize: 14,
    listFont: 'Lora', listWeight: 600, listSize: 6.8,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoRays', label: 'Rayos de sol' }, { key: 'decoHalftone', label: 'Trama de imprenta' }],
  presets: [
    { name: 'Atardecer', style: {} },
    { name: 'Tropical', style: { ray1: '#9ED9C4', ray2: '#7CCBB0', accent: '#E8551E', ink: '#13312A' } },
    { name: 'Rosa', style: { ray1: '#F7C6D9', ray2: '#F0AECB', accent: '#7A1F4B' } },
    { name: 'Noche cubana', style: { ray1: '#2B2148', ray2: '#231B3D', ink: '#F6E7C8', accent: '#F2B84B', card: '#1A1430' } },
  ],
  controls: standardControls([['ray1', 'Rayos 1'], ['ray2', 'Rayos 2'], ['ink', 'Tinta'], ['accent', 'Acento'], ['card', 'Tarjeta']], [['Título', 'title'], ['Rúbrica (artista)', 'script'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.ray1, overflow: 'hidden' },
      deco(s, 'decoRays', () => sunburst(s)),
      deco(s, 'decoHalftone', () => halftone(s)),
      h('div', { style: { position: 'absolute', inset: '7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, textAlign: 'center', lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.scriptFont, s.scriptWeight, s.scriptSize * 0.8], { color: s.accent, textAlign: 'center', margin: '0.5mm 0 2.5mm', flex: 'none' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, background: s.card, borderRadius: '1mm', border: `0.4mm solid ${s.ink}`, outline: `0.25mm solid ${s.ink}`, outlineOffset: '0.8mm', padding: '2.6mm 3mm', display: 'flex' } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, numberKind: 'dot', align: 'baseline' })),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, textAlign: 'center', fontStyle: 'italic', marginTop: '2.4mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: s.ray1, overflow: 'hidden' },
      deco(s, 'decoRays', () => sunburst(s)),
      deco(s, 'decoHalftone', () => halftone(s)),
      h('div', { style: { position: 'absolute', left: '50%', bottom: '-30mm', width: '80mm', height: '80mm', transform: 'translateX(-50%)', borderRadius: '50%', background: s.accent, opacity: 0.9 } }),
      h('div', { style: { position: 'absolute', inset: '12mm', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' } },
        text(fill(s.artistText, values), [s.scriptFont, s.scriptWeight, s.scriptSize * 1.4], { color: s.accent, lineHeight: 1.2, textShadow: `0.5mm 0.5mm 0 ${s.card}` }),
        coverTitle(title, [s.titleFont, s.titleWeight, coverSize(title, 38, 425)], { color: s.ink, lineHeight: 0.95, marginTop: '3mm', textWrap: 'balance', textShadow: `0.6mm 0.6mm 0 ${s.card}` })));
  },
};
