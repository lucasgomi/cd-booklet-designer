// «Flamenco» — lunares, rojo y negro, letra de cartel antiguo y una
// rúbrica caligráfica. Portada con el abanico de lunares.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, standardControls, COMMON_DEFAULTS } from './kit.js';

const dots = (s, size = 7) => layer({ background: `radial-gradient(circle, ${s.dot} 0 ${size * 0.2}mm, transparent ${size * 0.2 + 0.05}mm) 0 0 / ${size}mm ${size}mm, radial-gradient(circle, ${s.dot} 0 ${size * 0.2}mm, transparent ${size * 0.2 + 0.05}mm) ${size / 2}mm ${size / 2}mm / ${size}mm ${size}mm, ${s.bg}` });

export default {
  id: 'flamenco',
  category: 'Carátula + lista',
  name: 'Flamenco',
  description: 'Lunares, rojo y negro, letra de cartel antiguo y rúbrica caligráfica.',
  defaults: {
    bg: '#C8102E', dot: '#FFF4E6', band: '#111111', gold: '#D4A64A', card: '#FFF4E6', ink: '#1A0F0A',
    titleFont: 'Abril Fatface', titleWeight: 400, titleSize: 22,
    scriptFont: 'Great Vibes', scriptWeight: 400, scriptSize: 22,
    listFont: 'Lora', listWeight: 600, listSize: 6.8,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoDots', label: 'Lunares' }, { key: 'decoFlower', label: 'Clavel ✿' }],
  presets: [
    { name: 'Rojo', style: {} },
    { name: 'Negro y oro', style: { bg: '#111111', dot: '#D4A64A', band: '#C8102E' } },
    { name: 'Lunares azules', style: { bg: '#1E4E9E', dot: '#FFFFFF', band: '#111111', gold: '#F2C14E' } },
    { name: 'Verde', style: { bg: '#0F6B4A', dot: '#FFF4E6', band: '#111111' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['dot', 'Lunares'], ['band', 'Franja'], ['gold', 'Dorado'], ['card', 'Tarjeta'], ['ink', 'Texto de la lista']], [['Título', 'title'], ['Rúbrica (artista)', 'script'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoDots', () => dots(s)),
      h('div', { style: { position: 'absolute', left: 0, right: 0, top: '6mm', background: s.band, padding: '2mm 7mm', borderTop: `0.6mm solid ${s.gold}`, borderBottom: `0.6mm solid ${s.gold}`, textAlign: 'center' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.card, lineHeight: 1, letterSpacing: '0.04em' }),
        text(fill(s.artistText, values), [s.scriptFont, s.scriptWeight, s.scriptSize * 0.6], { color: s.gold, lineHeight: 1.1 })),
      h('div', { style: { position: 'absolute', left: '7mm', right: '7mm', top: '33mm', bottom: '6mm', background: s.card, borderRadius: '2mm', boxShadow: `0 1mm 3mm ${rgba('#000000', 0.35)}`, padding: '3mm 3.5mm 2.4mm', display: 'flex', flexDirection: 'column' } },
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.bg === '#111111' ? s.gold : s.bg, numberKind: 'dot', align: 'baseline', leader: '·' }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.85], { color: s.ink, opacity: 0.7, textAlign: 'center', marginTop: '1.6mm', fontStyle: 'italic', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoDots', () => dots(s, 10)),
      h('div', { style: { position: 'absolute', left: '50%', bottom: '-38mm', width: '110mm', height: '110mm', transform: 'translateX(-50%)', borderRadius: '50%', background: `repeating-conic-gradient(from -90deg, ${s.band} 0 9deg, ${s.gold} 9deg 10deg)`, WebkitMask: 'linear-gradient(#000 50%, transparent 50%)', mask: 'linear-gradient(#000 50%, transparent 50%)' } }),
      deco(s, 'decoFlower', () => text('✿', ['Arimo', 400, 34], { position: 'absolute', left: 0, right: 0, top: '95mm', textAlign: 'center', color: s.card, lineHeight: 1, textShadow: `0.6mm 0.6mm 0 ${s.band}` })),
      h('div', { style: { position: 'absolute', left: 0, right: 0, top: '12mm', background: s.band, padding: '4mm 9mm', borderTop: `0.6mm solid ${s.gold}`, borderBottom: `0.6mm solid ${s.gold}`, textAlign: 'center' } },
        coverTitle(title.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(title, 40, 442)], { color: s.card, lineHeight: 0.95, textShadow: `0.8mm 0.8mm 0 ${s.band}`, textWrap: 'balance' }, 2, 28),
        coverTitle(fill(s.artistText, values), [s.scriptFont, s.scriptWeight, s.scriptSize], { color: s.gold, marginTop: '1mm', lineHeight: 1.1 }, 1, 12)));
  },
};
