// Del dibujo a la forma: sigue el borde de una mancha (la silueta de un PNG, varias formas
// unidas…) y lo devuelve como polígonos. Así una forma a medida es un trazado como los de la
// biblioteca: se estira, se colorea, lleva borde y sirve de marco para una foto.

/**
 * Contornos de lo que pasa de `level` en una cuadrícula de w × h valores (0-255), en puntos de
 * esa cuadrícula. Los huecos salen como contornos aparte (regla par-impar).
 */
export function traceContours(values, w, h, level = 128) {
  const W = w + 2; // con un margen vacío: así todos los contornos se cierran
  const v = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : values[j * w + i]);
  const next = new Map(); // cruce de salida → cruce de entrada, siempre con el mismo sentido
  const place = new Map(); // cruce → punto
  const cross = (id, x0, y0, x1, y1, a, b) => {
    if (!place.has(id)) { const t = (level - a) / (b - a); place.set(id, [x0 + (x1 - x0) * t + 0.5, y0 + (y1 - y0) * t + 0.5]); }
    return id;
  };
  for (let j = -1; j < h; j += 1) {
    for (let i = -1; i < w; i += 1) {
      const c = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)];
      const on = c.map((x) => x >= level);
      if (on[0] === on[1] && on[1] === on[2] && on[2] === on[3]) continue;
      const base = ((j + 1) * W + i + 1) * 2;
      const at = [
        () => cross(base, i, j, i + 1, j, c[0], c[1]), () => cross(base + 3, i + 1, j, i + 1, j + 1, c[1], c[2]),
        () => cross(base + W * 2, i, j + 1, i + 1, j + 1, c[3], c[2]), () => cross(base + 1, i, j, i, j + 1, c[0], c[3])];
      // Alrededor de la celda: por cada tramo de dentro, de donde sale a donde entra.
      for (let k = 0; k < 4; k += 1) {
        if (on[k] || !on[(k + 1) % 4]) continue;
        let out = (k + 1) % 4;
        while (on[(out + 1) % 4]) out = (out + 1) % 4;
        next.set(at[out](), at[k]());
      }
    }
  }
  const loops = [];
  while (next.size) {
    const [first] = next.keys();
    const loop = [];
    for (let id = first; next.has(id);) { loop.push(place.get(id)); const to = next.get(id); next.delete(id); id = to; }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

export const areaOf = (pts) => pts.reduce((s, [x, y], i) => { const [u, w] = pts[(i + 1) % pts.length]; return s + x * w - u * y; }, 0) / 2;

/** Quita los puntos que se apartan menos de `tol` de la línea (Douglas-Peucker, cerrado). */
export function simplifyLoop(pts, tol) {
  const n = pts.length;
  if (n < 4) return pts;
  let far = 0;
  let best = -1;
  pts.forEach(([x, y], i) => { const d = (x - pts[0][0]) ** 2 + (y - pts[0][1]) ** 2; if (d > best) { best = d; far = i; } });
  const keep = new Uint8Array(n + 1);
  keep[0] = keep[far] = keep[n] = 1;
  const p = (i) => pts[i % n];
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [[ax, ay], [bx, by]] = [p(a), p(b)];
    const len = Math.hypot(bx - ax, by - ay);
    let worst = tol;
    let at = -1;
    for (let i = a + 1; i < b; i += 1) {
      const [x, y] = p(i);
      const d = len ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / len : Math.hypot(x - ax, y - ay);
      if (d > worst) { worst = d; at = i; }
    }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const MAX_POINTS = 4000;
/**
 * La forma ya lista: { d, box }, con `d` en una caja de 100 × 100 que ocupa `box` ({ x, y, w, h } en
 * puntos de la cuadrícula; si no se da, lo justo para la mancha). null si no hay nada o es demasiado
 * complicada para ser una forma (una foto, ruido).
 */
export function traceShape(values, w, h, { level = 128, box = null, tol = 0.35 } = {}) {
  const speck = Math.max(4, w * h * 0.00002); // motas
  const loops = traceContours(values, w, h, level).filter((l) => Math.abs(areaOf(l)) >= speck);
  if (!loops.length || loops.length > 400) return null;
  let done = null;
  for (let t = tol; t <= 3; t *= 1.6) {
    done = loops.map((l) => simplifyLoop(l, t)).filter((l) => l.length > 2);
    if (done.reduce((n, l) => n + l.length, 0) <= MAX_POINTS) break;
    done = null;
  }
  if (!done?.length) return null;
  let b = box;
  if (!b) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const l of done) for (const [x, y] of l) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  if (!(b.w > 0 && b.h > 0)) return null;
  const f = (n) => +Math.min(100, Math.max(0, n)).toFixed(3);
  const d = done.map((l) => `M${l.map(([x, y]) => `${f(((x - b.x) / b.w) * 100)} ${f(((y - b.y) / b.h) * 100)}`).join('L')}Z`).join('');
  return { d, box: b };
}

/** Un trazado a medida que viene en un proyecto: sólo rectas y números, o nada. */
export const cleanPath = (d) => (typeof d === 'string' && d.length < 120000 && /^(M-?[\d.]+ -?[\d.]+(L-?[\d.]+ -?[\d.]+)+Z)+$/.test(d) ? d : '');

/**
 * El mismo trazado, como recorte de CSS: en porcentajes, así que sigue al tamaño de la caja. Los
 * huecos se unen al resto con un puente de ida y vuelta, que no ocupa nada.
 */
export function clipOf(d) {
  const loops = d.split('Z').filter(Boolean).map((l) => l.slice(1).split('L').map((q) => q.split(' ')));
  const out = [];
  const start = loops[0][0];
  for (const l of loops) { out.push(...l, l[0]); if (l !== loops[0]) out.push(start); }
  return `polygon(evenodd, ${out.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
}
