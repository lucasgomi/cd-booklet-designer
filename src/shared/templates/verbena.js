// «Verbena» — fiesta de pueblo: guirnaldas de banderines, colores de feria
// y letra de cartel de fiestas. Portada con las guirnaldas cruzadas.
import { h, fontStack, rgba } from '../dom.js';
import { deco, panelOf } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, svgUrl, standardControls, COMMON_DEFAULTS } from './kit.js';

/** Guirnalda de banderines: una curva con triángulos de colores. */
function bunting(s, y, sag, flip = false, W = 120) {
  const colors = [s.f1, s.f2, s.f3, s.f4];
  let body = `<path d="M0 ${y} Q${W / 2} ${y + sag} ${W} ${y}" stroke="${s.ink}" stroke-width="0.4" fill="none"/>`;
  for (let i = 0; i < 12; i += 1) {
    const t = (i + 0.5) / 12;
    const x = t * W;
    const yy = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + sag) + t * t * y;
    body += `<polygon points="${x - 3.6},${yy} ${x + 3.6},${yy} ${x},${yy + (flip ? -8 : 8)}" fill="${colors[i % 4]}"/>`;
  }
  return layer({ background: `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 120" width="${W}" height="120">${body}</svg>`)} 0 0 / 100% 100%`, pointerEvents: 'none' });
}

export default {
  id: 'verbena',
  category: 'Carátula + lista',
  name: 'Verbena',
  description: 'Fiesta de pueblo: guirnaldas de banderines y cartel de fiestas.',
  defaults: {
    bg: '#FFF3D6', f1: '#E63946', f2: '#2A9D8F', f3: '#F4A261', f4: '#457B9D', ink: '#2B1D14', card: '#FFFFFF',
    titleFont: 'Lilita One', titleWeight: 400, titleSize: 24,
    listFont: 'Fredoka', listWeight: 500, listSize: 7,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoBunting', label: 'Banderines' }],
  presets: [
    { name: 'Fiestas', style: {} },
    { name: 'Noche de San Juan', style: { bg: '#1B1F3A', ink: '#FFF3D6', card: '#2A2F55', f1: '#FFB703', f2: '#FB8500', f3: '#E63946', f4: '#8ECAE6' } },
    { name: 'Feria', style: { bg: '#FDE2E4', f1: '#D62246', f2: '#FFC300', f3: '#3A86FF', f4: '#2DC653' } },
    { name: 'Pastel', style: { bg: '#F1FAEE', f1: '#FFADAD', f2: '#A0C4FF', f3: '#CAFFBF', f4: '#FDFFB6' } },
  ],
  controls: standardControls([['bg', 'Fondo'], ['f1', 'Banderín 1'], ['f2', 'Banderín 2'], ['f3', 'Banderín 3'], ['f4', 'Banderín 4'], ['ink', 'Tinta'], ['card', 'Tarjeta']], [['Título', 'title'], ['Lista', 'list']]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBunting', () => bunting(s, 1, 6, false, panelOf(ctx).w)),
      h('div', { style: { position: 'absolute', inset: '13mm 7mm 6mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.f1, textAlign: 'center', lineHeight: 1, flex: 'none', textShadow: `0.6mm 0.6mm 0 ${s.ink}`, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, s.listSize * 1.3], { color: s.ink, textAlign: 'center', margin: '0.6mm 0 2.6mm', flex: 'none' }),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, background: s.card, borderRadius: '3mm', border: `0.5mm dashed ${s.f2}`, padding: '2.4mm 3mm', display: 'flex' } },
          trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.f1, numberStyle: { fontWeight: 700 } })),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.9], { color: s.ink, textAlign: 'center', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const title = fill(s.titleText, values);
    return layer({ background: s.bg, overflow: 'hidden' },
      deco(s, 'decoBunting', () => h('div', {}, bunting(s, 4, 14), bunting(s, 108, -14, true), bunting(s, 18, 10))),
      h('div', { style: { position: 'absolute', inset: '30mm 10mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
        coverTitle(title.toUpperCase(), [s.titleFont, s.titleWeight, coverSize(title, 44, 476)], { color: s.f1, lineHeight: 0.95, textShadow: `1mm 1mm 0 ${s.ink}`, textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 600, 13], { color: s.ink, marginTop: '3mm' })));
  },
};
