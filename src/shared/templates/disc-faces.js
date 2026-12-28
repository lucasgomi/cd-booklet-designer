// Fondos redondos para la pegatina, a juego con la plantilla: sus colores, sus fotos y
// la misma idea que su portada (BY_TEMPLATE), pero pensados para un disco. Los usa la
// pegatina cuando no hay foto de portada. Sin textos: esos los pone la pegatina.
// Se dibujan en 120 × 120 mm; el disco es un círculo de 58,5 mm de radio y los textos en
// curva van entre el filo y los 50 mm.
import { rgba } from '../dom.js';
import { contrastRatio } from '../palette.js';
import { seeded } from './common.js';
import { grain } from './kit.js';
import { BY_TEMPLATE, coverData, picture, page, abs, svg, mix, over } from './covers.js';

const n = (v) => Number(v.toFixed(2));
const ring = (r, width, color) => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
/** Un tono que se distinga del fondo: el acento o, si es casi igual, uno hacia la tinta. */
const block = (d) => (contrastRatio(d.accent, d.bg) >= 1.6 ? d.accent : mix(d.bg, d.ink, 0.85));

/** La foto en todo el disco, algo más oscura en el filo, donde van los textos. */
const foto = (d) => page('#111111', picture(d, { inset: 0 }),
  abs({ inset: 0, background: `radial-gradient(circle closest-side, transparent 60%, ${rgba('#000000', 0.36)})` }));

/** Foto redonda dentro de un aro del color de la plantilla. */
const redonda = (d) => page(d.bg, picture(d, { inset: '12mm', borderRadius: '50%' }), svg(ring(48.4, 0.9, d.accent) + ring(50, 0.25, d.ink)));

/** Filetes junto a los textos y alrededor del agujero. */
const aros = (d) => page(d.bg, svg([[57.3, 0.3], [49.6, 0.3], [23.6, 0.3]].map(([r, w]) => ring(r, w, rgba(d.ink, 0.55))).join('') + ring(48.2, 0.9, d.accent) + ring(22.2, 0.9, d.accent)));

/** Dos colores, como la galleta de un vinilo. */
const sello = (d) => page(d.bg, svg(`<circle cx="60" cy="60" r="48.5" fill="${block(d)}"/>${ring(46.6, 0.35, d.bg)}${ring(24, 0.35, d.bg)}`));

/** Media foto y medio color. */
const mitad = (d) => page(block(d), picture(d, { left: 0, right: 0, top: 0, height: '60mm' }), abs({ left: 0, right: 0, top: '59.4mm', height: '1.2mm', background: d.bg }));

/** Una banda ancha que cruza el disco. */
const banda = (d) => page(d.bg, abs({ left: 0, right: 0, top: '38mm', height: '44mm', background: d.ink }), abs({ left: 0, right: 0, top: '82mm', height: '4mm', background: d.accent }));

/** Arcos que salen de abajo. */
const arcos = (d) => page(d.bg, svg(Array.from({ length: 9 }, (_, i) => `<circle cx="60" cy="126" r="${84 - i * 8.5}" fill="${i % 2 ? d.bg : mix(d.accent, d.ink, i * 0.05)}"/>`).join('')));

/** Una barra por canción alrededor del agujero: el largo es lo que dura. */
const pistas = (d) => {
  const list = d.tracks.length ? d.tracks : Array.from({ length: 12 }, (_, i) => ({ seconds: 120 + ((i * 53) % 150) }));
  const max = Math.max(1, ...list.map((t) => t.seconds || 0));
  const w = Math.min(4.6, ((2 * Math.PI * 25) / list.length) * 0.62);
  return page(d.bg, svg(list.map((t, i) => {
    const long = 5 + ((t.seconds || max * 0.5) / max) * 18;
    return `<rect x="${n(60 - w / 2)}" y="${n(35 - long)}" width="${n(w)}" height="${n(long)}" rx="${n(Math.min(1.2, w / 3))}" transform="rotate(${n((i * 360) / list.length)} 60 60)" fill="${mix(d.accent, d.ink, i % 3 === 1 ? 0.4 : 0)}"/>`;
  }).join('')));
};

/** Azulejos de cuartos de círculo, con alguna foto si las hay. */
const mosaico = (d) => {
  const r = seeded(d.seed);
  const tones = [d.accent, mix(d.accent, d.bg, 0.45), mix(d.bg, d.ink, 0.12), d.ink, mix(d.accent, d.ink, 0.35)];
  const corner = ['100% 0 0 0', '0 100% 0 0', '0 0 100% 0', '0 0 0 100%'];
  return page(d.bg, ...Array.from({ length: 16 }, (_, i) => {
    const box = { left: `${(i % 4) * 30}mm`, top: `${Math.floor(i / 4) * 30}mm`, width: '30.1mm', height: '30.1mm' };
    if (r() < 0.3 && d.photo) return picture(d, box, 1 + i);
    return abs({ ...box, background: tones[Math.floor(r() * tones.length)], borderRadius: r() < 0.6 ? corner[Math.floor(r() * 4)] : 0 });
  }));
};

/** Manchas de color y grano. */
const papel = (d) => page(d.bg,
  abs({ inset: 0, background: `radial-gradient(circle at 80% 15%, ${mix(d.accent, d.bg, 0.55)}, transparent 55%), radial-gradient(circle at 10% 90%, ${mix(d.accent, d.bg, 0.7)}, transparent 50%)` }),
  grain(d.ink, { dots: 200, scratches: 12, opacity: 0.28, seed: 5 }));

/** Por diseño de portada (COVER_DESIGNS). */
export const DISC_FACES = {
  sangre: foto, marco: redonda, mitad, disco: redonda, etiqueta: redonda, mosaico, tipo: sello, eco: sello, editorial: aros,
  ficha: sello, paleta: banda, sol: arcos, formas: mosaico, barras: pistas, papel,
};
/** Las que dibujan su propia portada valen tal cual, menos éstas: llevan un marco cuadrado o texto fijo. */
const OWN = { western: aros, clasica: aros, indie: redonda, 'ley-latina': papel, 'ley-latina-2': papel };
const NO_TEXT = { artistText: '', titleText: '', infoText: '', footerText: '' };

// Fondos con el filo liso: el texto en curva va directamente encima.
const CLEAN = new Set([redonda, aros, sello, banda, pistas, papel]);
/** El diseño redondo que toca, o null si la plantilla pinta el suyo. */
function faceOf(tpl, state) {
  const chosen = state.booklet.enabled && DISC_FACES[state.booklet.coverDesign];
  if (chosen) return chosen;
  if (tpl.renderDisc || (tpl.renderCover && !OWN[tpl.id])) return null;
  return OWN[tpl.id] || DISC_FACES[BY_TEMPLATE[tpl.id]] || sello;
}

/** Color de los textos en curva para que vayan con el disco y, si el dibujo llega al filo, el aro que llevan debajo. */
export function discText(tpl, ctx) {
  const face = faceOf(tpl, ctx.state);
  if (!face && tpl.discOwn) return { own: true, ...(tpl.discText?.(ctx.style) || { color: ctx.style.ink || '#111111' }) };
  if (!face && tpl.discText) return tpl.discText(ctx.style);
  const { bg, ink } = coverData(ctx);
  return { color: over(bg, ink), band: face && CLEAN.has(face) ? null : bg };
}

export function drawDiscFace(tpl, ctx) {
  const face = faceOf(tpl, ctx.state);
  if (face) return face(coverData(ctx));
  if (tpl.renderDisc) return tpl.renderDisc(ctx);
  const values = Object.fromEntries(Object.keys(ctx.values).map((k) => [k, '']));
  return tpl.renderCover({ ...ctx, style: { ...ctx.style, ...NO_TEXT }, values });
}
