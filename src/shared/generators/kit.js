// Piezas comunes de los generadores: números, colores, ruido, trazados y las opciones que se
// repiten. Un generador devuelve SVG escrito a mano, en milímetros: aquí no entra nunca un
// texto del usuario sin pasar por `esc`, ni un color sin pasar por `col`.
import { seeded, hashSeed } from '../templates/common.js';

export { seeded, hashSeed };
export const TAU = Math.PI * 2;
export const f = (v) => +v.toFixed(2);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const mix = (a, b, t) => a + (b - a) * t;
const COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const isColor = (c) => COLOR.test(c);
export const col = (c, or = '#000000') => (COLOR.test(c) ? c : or);
export const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const rgbOf = (hex) => {
  let v = col(hex).slice(1);
  if (v.length === 3) v = [...v].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
};
export const hexOf = (rgb) => `#${rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
export const mixColor = (a, b, t) => { const [x, y] = [rgbOf(a), rgbOf(b)]; return hexOf(x.map((v, i) => mix(v, y[i], t))); };

// ---- trazados
export const poly = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
export const line = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
export const dot = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
export const rect = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
export const fillPath = (d, color, more = '') => (d ? `<path d="${d}" fill="${col(color)}"${more}/>` : '');
export const strokePath = (d, color, width, more = '') => (d ? `<path d="${d}" fill="none" stroke="${col(color)}" stroke-width="${f(width)}"${more}/>` : '');
/** Punto a `a` vueltas (0 arriba, en el sentido del reloj) y radio r. */
export const polar = (cx, cy, r, a) => [cx + r * Math.sin(a * TAU), cy - r * Math.cos(a * TAU)];
/** Arco de grosor `t` (relleno), de a0 a a1 en vueltas. */
export function band(cx, cy, r0, r1, a0, a1) {
  if (a1 - a0 >= 0.9999) {
    return `${dot(cx, cy, r1)}${r0 > 0 ? `M${f(cx - r0)} ${f(cy)}a${f(r0)} ${f(r0)} 0 1 1 ${f(2 * r0)} 0a${f(r0)} ${f(r0)} 0 1 1 ${f(-2 * r0)} 0` : ''}`;
  }
  const p = (r, a) => polar(cx, cy, r, a).map(f).join(' ');
  const big = a1 - a0 > 0.5 ? 1 : 0;
  return r0 > 0.01
    ? `M${p(r1, a0)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${f(r0)} ${f(r0)} 0 ${big} 0 ${p(r0, a0)}Z`
    : `M${f(cx)} ${f(cy)}L${p(r1, a0)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${p(r1, a1)}Z`;
}
export const spin = (deg, w, h, body) => (deg ? `<g transform="rotate(${f(deg)} ${f(w / 2)} ${f(h / 2)})">${body}</g>` : body);

/** Ruido suave en dos dimensiones, entre 0 y 1. */
export function noise(seed) {
  const r = seeded(seed);
  const n = 64;
  const g = Float32Array.from({ length: n * n }, r);
  const at = (x, y) => g[(((y % n) + n) % n) * n + (((x % n) + n) % n)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [s(x - x0), s(y - y0)];
    return mix(mix(at(x0, y0), at(x0 + 1, y0), u), mix(at(x0, y0 + 1), at(x0 + 1, y0 + 1), u), v);
  };
}

/** Recorta un polígono con el lado de la recta que pasa por (mx, my) y mira a (nx, ny). */
export function cut(pts, mx, my, nx, ny) {
  const side = ([x, y]) => (x - mx) * nx + (y - my) * ny;
  const out = [];
  pts.forEach((a, k) => {
    const b = pts[(k + 1) % pts.length];
    const [sa, sb] = [side(a), side(b)];
    if (sa <= 0) out.push(a);
    if ((sa <= 0) !== (sb <= 0)) { const t = sa / (sa - sb); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
  });
  return out;
}

/** Celdas de Voronói de unos puntos. `relax`: cuántas veces se igualan. */
export function cells(pts, w, h, relax = 0) {
  const frame = [[-1, -1], [w + 1, -1], [w + 1, h + 1], [-1, h + 1]];
  for (let round = 0; ; round += 1) {
    const out = pts.map((p, i) => pts.reduce((c, q, j) => (j === i || !c.length ? c : cut(c, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0] - p[0], q[1] - p[1])), frame));
    if (round >= relax) return out;
    pts = out.map((c, i) => (c.length ? [0, 1].map((k) => c.reduce((a, p) => a + p[k], 0) / c.length) : pts[i]));
  }
}

// ---- opciones que se repiten
export const num = (key, label, value, min, max, step = 1, unit = '', more = {}) => ({ key, label, type: 'number', value, min, max, step, ...(unit ? { unit } : {}), ...more });
export const color = (key, label, value, more = {}) => ({ key, label, type: 'color', value, ...more });
export const choice = (key, label, value, options, more = {}) => ({ key, label, type: 'select', value, options: options.map(([v, l]) => ({ value: v, label: l })), ...more });
export const flag = (key, label, value, more = {}) => ({ key, label, type: 'toggle', value, ...more });
/** Fondo del dibujo: vacío, transparente. */
export const BACK = { key: 'bg', label: 'Fondo', type: 'color', value: '', none: true };
export const SEED = num('seed', 'Dibujo', 1, 1, 999, 1, '', { help: 'Cada número genera un dibujo distinto. El mismo número da siempre el mismo dibujo.' });
