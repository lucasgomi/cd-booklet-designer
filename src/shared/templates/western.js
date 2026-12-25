// «Country» — papel de estraza, cartel del oeste con doble marco, letras
// con remates gruesos y estrellas. Portada tipo cartel.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';

export default {
  id: 'western',
  category: 'Carátula + lista',
  name: 'Country',
  description: 'Papel de estraza, cartel del oeste con doble marco y estrellas.',
  defaults: {
    paper: '#D9B98C', ink: '#3A2414', accent: '#8C2F1C',
    titleFont: 'Alfa Slab One', titleWeight: 400, titleSize: 22,
    listFont: 'Special Elite', listWeight: 400, listSize: 7,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoFrame', label: 'Doble marco' }, { key: 'decoStars', label: 'Estrellas ★' }, { key: 'decoGrain', label: 'Manchas del papel' }],
  presets: [
    { name: 'Estraza', style: {} },
    { name: 'Desierto', style: { paper: '#E8C99A', accent: '#C1502E', ink: '#4A2A12' } },
    { name: 'Noche', style: { paper: '#1E1A16', ink: '#E8D5A8', accent: '#C9A227' } },
    { name: 'Vaquero', style: { paper: '#2F4A6B', ink: '#F2E6CC', accent: '#E0B24A' } },
  ],
  controls: standardControls([['paper', 'Papel'], ['ink', 'Tinta'], ['accent', 'Acento']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain(s.ink, { dots: 160, scratches: 8, opacity: 0.25 })),
      deco(s, 'decoFrame', () => h('div', { style: { position: 'absolute', inset: '3.5mm', border: `0.7mm solid ${s.ink}`, outline: `0.3mm solid ${s.ink}`, outlineOffset: '0.8mm' } })),
      h('div', { style: { position: 'absolute', inset: '7.5mm', display: 'flex', flexDirection: 'column', alignItems: 'stretch' } },
        deco(s, 'decoStars', () => text('★ ★ ★', ['Arimo', 700, 7], { color: s.accent, textAlign: 'center', letterSpacing: '0.4em', flex: 'none' })),
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, textAlign: 'center', lineHeight: 1, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 400, s.listSize * 1.2], { color: s.accent, textAlign: 'center', letterSpacing: '0.2em', margin: '1mm 0 2.5mm', flex: 'none' }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, numberKind: 'dot', align: 'baseline' }),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 400, s.listSize * 0.85], { color: s.ink, textAlign: 'center', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain(s.ink, { dots: 240, scratches: 14, opacity: 0.3, seed: 6 })),
      deco(s, 'decoFrame', () => h('div', { style: { position: 'absolute', inset: '5mm', border: `1mm solid ${s.ink}`, outline: `0.4mm solid ${s.ink}`, outlineOffset: '1.2mm' } })),
      h('div', { style: { position: 'absolute', inset: '12mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
        deco(s, 'decoStars', () => text('★', ['Arimo', 700, 26], { color: s.accent, lineHeight: 1 })),
        text(fill(s.artistText, values).toUpperCase(), [s.listFont, 400, 11], { color: s.ink, letterSpacing: '0.3em', margin: '3mm 0' }),
        coverTitle(title.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(title, 38, 442)], { color: s.ink, lineHeight: 0.95, textWrap: 'balance' }),
        h('div', { style: { width: '40mm', borderTop: `0.5mm solid ${s.accent}`, marginTop: '4mm' } })));
  },
};
