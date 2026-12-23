// «Clásica» — marfil, doble marco dorado, mayúsculas romanas y números
// romanos. Portada con el adorno central.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

export default {
  id: 'clasica',
  category: 'Carátula + lista',
  name: 'Clásica',
  description: 'Marfil, doble marco dorado, mayúsculas romanas y números romanos.',
  defaults: {
    paper: '#F6F0E2', ink: '#2A2118', gold: '#B08D3C',
    titleFont: 'Cinzel', titleWeight: 600, titleSize: 15,
    listFont: 'Cormorant Garamond', listWeight: 600, listSize: 7.6,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoFrame', label: 'Marco dorado' }, { key: 'decoOrnament', label: 'Adorno ✦' }],
  presets: [
    { name: 'Marfil', style: {} },
    { name: 'Burdeos', style: { paper: '#4A0E1C', ink: '#F6E7C8', gold: '#D4AF5A' } },
    { name: 'Azul noche', style: { paper: '#0F1A2E', ink: '#EFE6D2', gold: '#C9A55A' } },
    { name: 'Verde inglés', style: { paper: '#13301F', ink: '#F0E8D2', gold: '#C9A55A' } },
  ],
  controls: standardControls([['paper', 'Papel'], ['ink', 'Texto'], ['gold', 'Dorado']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoFrame', () => h('div', { style: { position: 'absolute', inset: '4mm', border: `0.5mm solid ${s.gold}`, outline: `0.2mm solid ${s.gold}`, outlineOffset: '-1.6mm' } })),
      h('div', { style: { position: 'absolute', inset: '9mm 11mm 8mm', display: 'flex', flexDirection: 'column' } },
        deco(s, 'decoOrnament', () => text('— ✦ —', [s.listFont, 600, 9], { color: s.gold, textAlign: 'center', lineHeight: 1, flex: 'none' })),
        text(fill(s.artistText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, textAlign: 'center', letterSpacing: '0.12em', lineHeight: 1.1, flex: 'none', textWrap: 'balance' }),
        text(fill(s.titleText, values), [s.listFont, 500, s.listSize * 1.3], { color: s.gold, textAlign: 'center', fontStyle: 'italic', margin: '0.6mm 0 3mm', flex: 'none' }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.gold, numberKind: 'roman', align: 'baseline', numberStyle: { minWidth: '2.4em', textAlign: 'right' } }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.9], { color: s.ink, opacity: 0.7, textAlign: 'center', fontStyle: 'italic', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoFrame', () => h('div', { style: { position: 'absolute', inset: '6mm', border: `0.7mm solid ${s.gold}`, outline: `0.25mm solid ${s.gold}`, outlineOffset: '-2.2mm' } })),
      h('div', { style: { position: 'absolute', inset: '16mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
        text(fill(s.artistText, values).toUpperCase(), [s.titleFont, s.titleWeight, 16], { color: s.ink, letterSpacing: '0.18em', textWrap: 'balance' }),
        deco(s, 'decoOrnament', () => text('—  ✦  —', [s.listFont, 600, 18], { color: s.gold, margin: '5mm 0', lineHeight: 1 })),
        text(fill(s.titleText, values), [s.listFont, 500, 20], { color: s.ink, fontStyle: 'italic', lineHeight: 1.1, textWrap: 'balance' })));
  },
};
