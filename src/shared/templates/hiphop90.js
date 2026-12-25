// «Hip hop 90» — bloques de color con borde negro grueso, letra gorda con
// sombra dura y una firma a rotulador. Portada con los bloques.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

const block = (bg, ink, style) => h('div', { style: { position: 'absolute', background: bg, border: `0.8mm solid ${ink}`, ...style } });

export default {
  id: 'hiphop90',
  category: 'Carátula + lista',
  name: 'Hip hop 90',
  description: 'Bloques de color con borde grueso, letra ancha y firma a rotulador.',
  defaults: {
    bg: '#FFD23F', c1: '#7B2CBF', c2: '#00A6A6', ink: '#111111', card: '#FFFFFF',
    titleFont: 'Bowlby One', titleWeight: 400, titleSize: 22,
    tagFont: 'Permanent Marker', tagWeight: 400, tagSize: 13,
    listFont: 'Oswald', listWeight: 500, listSize: 7,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoBlocks', label: 'Bloques de color' }],
  presets: [
    { name: 'Clásico', style: {} },
    { name: 'Golden era', style: { bg: '#E8D5A8', c1: '#B22222', c2: '#6FA0C8' } },
    { name: 'Miami', style: { bg: '#FF7AC8', c1: '#2EC5FF', c2: '#FFE45C' } },
    { name: 'Calle', style: { bg: '#B0B0B0', c1: '#FF5A1F', c2: '#F4C430', card: '#F2F2F2' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['c1', 'Bloque 1'], ['c2', 'Bloque 2'], ['ink', 'Tinta'], ['card', 'Tarjeta']], [['Título', 'title'], ['Firma (artista)', 'tag'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBlocks', () => h('div', {}, block(s.c1, s.ink, { left: '-2mm', top: '-2mm', width: '50mm', height: '26mm', transform: 'rotate(-3deg)' }), block(s.c2, s.ink, { right: '-3mm', top: '8mm', width: '30mm', height: '16mm', transform: 'rotate(5deg)' }))),
      h('div', { style: { position: 'absolute', inset: '6mm 7mm 6mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.card, lineHeight: 0.95, textShadow: `1mm 1mm 0 ${s.ink}`, WebkitTextStroke: `0.3mm ${s.ink}`, paintOrder: 'stroke fill', flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.tagFont, s.tagWeight, s.tagSize], { color: s.ink, transform: `rotate(${fill(s.artistText, values).length > 24 ? -1.5 : -4}deg)`, transformOrigin: '0 50%', margin: '1.6mm 0 2mm', flex: 'none' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, background: s.card, border: `0.8mm solid ${s.ink}`, boxShadow: `1.4mm 1.4mm 0 ${s.ink}`, padding: '2.4mm 3mm', display: 'flex' } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.c1, upper: true, numberStyle: { fontWeight: 700 } })),
        text(fill(s.infoText, values).toUpperCase(), [s.listFont, 600, s.listSize * 0.85], { color: s.ink, marginTop: '2.4mm', letterSpacing: '0.1em', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBlocks', () => h('div', {},
        block(s.c1, s.ink, { left: '8mm', top: '10mm', width: '64mm', height: '58mm', transform: 'rotate(-4deg)' }),
        block(s.c2, s.ink, { right: '8mm', bottom: '12mm', width: '58mm', height: '40mm', transform: 'rotate(5deg)' }))),
      h('div', { style: { position: 'absolute', inset: '12mm', display: 'flex', flexDirection: 'column', justifyContent: 'center' } },
        coverTitle(title.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(title, 40, 425)], { color: s.card, lineHeight: 0.9, textShadow: `1.6mm 1.6mm 0 ${s.ink}`, WebkitTextStroke: `0.4mm ${s.ink}`, paintOrder: 'stroke fill', textWrap: 'balance' }),
        coverTitle(fill(s.artistText, values), [s.tagFont, s.tagWeight, s.tagSize * 1.5], { color: s.ink, transform: 'rotate(-5deg)', marginTop: '5mm', alignSelf: 'flex-end' }, 1, 14)));
  },
};
