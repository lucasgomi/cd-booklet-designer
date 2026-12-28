// Color de los generadores que parten de una foto: un color, los de la foto o una paleta.
// Una paleta va de lo más oscuro a lo más claro.
import { clamp, col, mix, rgbOf, hexOf, color, choice, num } from './kit.js';

export const RAMPS = [
  ['fire', 'Fuego', ['#12060A', '#5A0F14', '#C81E1E', '#F2711C', '#FFD166']],
  ['neon', 'Neón', ['#0B0221', '#3A0CA3', '#B5179E', '#F72585', '#4CC9F0']],
  ['screen', 'Pantalla verde', ['#04120A', '#0B3D20', '#17803D', '#3DDC74', '#D2FFE0']],
  ['codex', 'Códice', ['#17121C', '#4B2142', '#8A5A83', '#D9B23C', '#ECE6DA']],
  ['sepia', 'Sepia', ['#1E130B', '#5B3A1E', '#A06B36', '#D8AE74', '#F7E8CC']],
  ['ice', 'Hielo', ['#050B1F', '#12337A', '#2A6FE0', '#7CC4FF', '#EEF8FF']],
  ['acid', 'Ácido', ['#0A0A0A', '#2F4A00', '#7FB800', '#D4FF00', '#FFFFF0']],
  ['primary', 'Primarios', ['#111111', '#1D3FBB', '#D7263D', '#F6C416', '#FFFDF5']],
  ['dusk', 'Atardecer', ['#1A1036', '#5B2A86', '#C8476F', '#F58F5C', '#FFE3A8']],
  ['forest', 'Bosque', ['#0C1710', '#234B33', '#5E8C4A', '#B9C47A', '#F4F0D8']],
  ['grey', 'Grises', ['#0A0A0A', '#4A4A4A', '#8C8C8C', '#C8C8C8', '#FFFFFF']],
];
const OWN = ['#14213D', '#6A2E6F', '#C8553D', '#F2A541', '#F6E7CB'];
const isPalette = (p) => p.paint === 'palette';

/** Controles de color. `one`: nombre y valor del color único; null, sin esa opción. */
export const colours = (paint, one = ['Color', '#111111']) => [
  choice('paint', 'Color', paint, [...(one ? [['one', 'Un color']] : []), ['photo', 'Los de la foto'], ['palette', 'Una paleta']]),
  ...(one ? [color('ink', one[0], one[1], { when: (p) => p.paint === 'one' })] : []),
  num('sat', 'Saturación', 1, 0, 3, 0.05, '×', { when: (p) => p.paint === 'photo' }),
  ...PALETTE,
];
export const PALETTE = [
  choice('pal', 'Paleta', 'fire', [...RAMPS.map(([id, name]) => [id, name]), ['own', 'Colores propios']], { when: isPalette }),
  choice('by', 'Reparto', 'tone', [['tone', 'Según la claridad'], ['near', 'El color más parecido']], { when: isPalette }),
  ...OWN.map((v, i) => color(`k${i + 1}`, `Color ${i + 1}`, v, { when: (p) => isPalette(p) && p.pal === 'own' })),
];

/** Los colores de la paleta elegida, en [r, g, b]. */
export const ramp = (p) => (p.pal === 'own' ? OWN.map((_, i) => p[`k${i + 1}`]) : (RAMPS.find(([id]) => id === p.pal) || RAMPS[0])[2]).map((c) => rgbOf(c));
/** `n` colores repartidos por la paleta. */
export const rampOf = (p, n) => {
  const all = ramp(p);
  return Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? (i / (n - 1)) * (all.length - 1) : 0;
    const k = Math.min(all.length - 2, Math.floor(t));
    return all[k].map((v, q) => Math.round(mix(v, all[k + 1][q], t - k)));
  });
};
export const saturate = (rgb, s) => {
  if (s === 1) return rgb;
  const y = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11;
  return rgb.map((v) => clamp(y + (v - y) * s, 0, 255));
};
/** Posición del color más parecido. El verde pesa más: es el que más ve el ojo. */
export const nearest = (rgb, list) => {
  let [best, at] = [Infinity, 0];
  list.forEach((c, i) => {
    const d = 0.3 * (c[0] - rgb[0]) ** 2 + 0.59 * (c[1] - rgb[1]) ** 2 + 0.11 * (c[2] - rgb[2]) ** 2;
    if (d < best) { best = d; at = i; }
  });
  return at;
};
/** Color de cada celda de la cuadrícula `g`: (i, j) => '#rrggbb'. Pocos tonos, para juntar tramos. */
export function tinter(p, g) {
  if (p.paint === 'photo') return (i, j) => hexOf(saturate(g.rgb(i, j), p.sat ?? 1).map((v) => Math.round(v / 24) * 24));
  if (!isPalette(p)) return () => col(p.ink);
  const list = ramp(p);
  const hex = list.map(hexOf);
  if (p.by === 'near') return (i, j) => hex[nearest(g.rgb(i, j), list)];
  return (i, j) => hex[Math.min(hex.length - 1, Math.floor(g.lum(i, j) * hex.length))];
}
