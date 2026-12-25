// «Movida 80» — pop español de los 80: formas geométricas tipo Memphis
// (triángulos, zigzags, puntos), colores pastel y rotulación gruesa.
import { h, fontStack, rgba } from '../dom.js';
import { deco, seeded } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, svgUrl, standardControls, COMMON_DEFAULTS } from './kit.js';

function memphis(s, seed, count) {
  const r = seeded(seed);
  const colors = [s.c1, s.c2, s.c3, s.ink];
  let body = '';
  for (let i = 0; i < count; i += 1) {
    const x = r() * 120;
    const y = r() * 120;
    const c = colors[Math.floor(r() * colors.length)];
    const k = Math.floor(r() * 4);
    const rot = Math.floor(r() * 360);
    if (k === 0) body += `<polygon points="0,-5 5,4 -5,4" fill="${c}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    else if (k === 1) body += `<path d="M-7 0 l2.5 -3 l2.5 3 l2.5 -3 l2.5 3 l2.5 -3" stroke="${c}" stroke-width="1.2" fill="none" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    else if (k === 2) body += `<circle cx="${x}" cy="${y}" r="${1 + r() * 2}" fill="${c}"/>`;
    else body += `<rect x="-4" y="-1" width="8" height="2" fill="${c}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
  }
  return layer({ background: `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">${body}</svg>`)} 0 0 / 100% 100%` });
}

export default {
  id: 'movida',
  category: 'Carátula + lista',
  name: 'Movida 80',
  description: 'Pop español de los 80: formas tipo Memphis y colores pastel.',
  defaults: {
    bg: '#FFE8D6', c1: '#FF5DA2', c2: '#22C3B6', c3: '#FFC93C', ink: '#1E1E2E', card: '#FFFFFF',
    titleFont: 'Bungee', titleWeight: 400, titleSize: 22,
    listFont: 'Poppins', listWeight: 600, listSize: 6.8,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoShapes', label: 'Formas geométricas' }],
  presets: [
    { name: 'Pastel', style: {} },
    { name: 'Neón 80', style: { bg: '#1E1E2E', c1: '#FF3EA5', c2: '#3DF2FF', c3: '#FFE45C', ink: '#FFFFFF', card: '#2C2C44' } },
    { name: 'Chicle', style: { bg: '#FFD1E8', c1: '#7B5CFF', c2: '#FF7A45', c3: '#3DD68C' } },
    { name: 'Primarios', style: { bg: '#F7F3E8', c1: '#E63946', c2: '#1D4ED8', c3: '#FFC300' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['c1', 'Color 1'], ['c2', 'Color 2'], ['c3', 'Color 3'], ['ink', 'Tinta'], ['card', 'Tarjeta de la lista']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoShapes', () => memphis(s, 4, 26)),
      h('div', { style: { position: 'absolute', inset: '6mm 7mm 6mm', display: 'flex', flexDirection: 'column' } },
        h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '2mm', flex: 'none', flexWrap: 'wrap' } },
          text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.c1, lineHeight: 0.95, textShadow: `0.8mm 0.8mm 0 ${s.ink}` }),
          text(fill(s.artistText, values), [s.listFont, 800, s.listSize * 1.4], { color: s.card, background: s.c2, padding: '0.4mm 2mm', transform: 'rotate(-3deg)', marginBottom: '1mm' })),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, marginTop: '3mm', background: s.card, border: `0.6mm solid ${s.ink}`, borderRadius: '2mm', boxShadow: `1.4mm 1.4mm 0 ${s.c3}`, padding: '2.4mm 3mm', display: 'flex' } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.c1, numberStyle: { fontWeight: 800 } })),
        text(fill(s.infoText, values), [s.listFont, 700, s.listSize * 0.85], { color: s.ink, background: s.bg, alignSelf: 'flex-start', padding: '0.3mm 1.4mm', margin: '1.7mm 0 0 -1.4mm', borderRadius: '1mm', flex: 'none' }))); // con fondo: las formas no tapan el texto
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoShapes', () => memphis(s, 11, 40)),
      h('div', { style: { position: 'absolute', left: '14mm', top: '18mm', width: '62mm', height: '62mm', borderRadius: '50%', background: s.c3 } }),
      h('div', { style: { position: 'absolute', right: '12mm', bottom: '16mm', width: '0', height: '0', borderLeft: '28mm solid transparent', borderRight: '28mm solid transparent', borderBottom: `48mm solid ${s.c2}` } }),
      h('div', { style: { position: 'absolute', inset: '12mm', display: 'flex', flexDirection: 'column', justifyContent: 'center' } },
        coverTitle(title.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(title, 40, 442)], { color: s.c1, lineHeight: 0.92, textShadow: `1.2mm 1.2mm 0 ${s.ink}`, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 800, 13], { color: s.card, background: s.ink, alignSelf: 'flex-start', padding: '0.8mm 3mm', marginTop: '4mm', transform: 'rotate(-3deg)' })));
  },
};
