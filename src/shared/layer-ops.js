// Editor libre: cuentas con varias capas a la vez (cajas, grupos, alinear, repartir,
// imanes, escalar y girar en conjunto). Todo en mm relativos a la página. Puro.
import { newId } from './tracklist.js';

const r2 = (v) => +v.toFixed(2);
const deg = Math.PI / 180;

/** Lo que ocupa de verdad la capa, contando el giro. `h`: alto pintado, si se conoce (los textos crecen). */
export function boundsOf(l, h = l.h) {
  const [c, s] = [Math.abs(Math.cos((l.rot || 0) * deg)), Math.abs(Math.sin((l.rot || 0) * deg))];
  const w = l.w * c + h * s;
  const hh = l.w * s + h * c;
  return { left: l.x - w / 2, right: l.x + w / 2, top: l.y - hh / 2, bottom: l.y + hh / 2 };
}
export const unionOf = (boxes) => ({
  left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)),
  top: Math.min(...boxes.map((b) => b.top)), bottom: Math.max(...boxes.map((b) => b.bottom)),
});

// -------------------------------------------------------------- grupos

/** Amplía una selección a los grupos enteros que toca. */
export function withGroups(layers, ids) {
  const groups = new Set(layers.filter((l) => l.group && ids.includes(l.id)).map((l) => l.group));
  return [...new Set([...ids, ...layers.filter((l) => l.group && groups.has(l.group)).map((l) => l.id)])];
}

/** Un grupo vive en una sola página y tiene al menos dos capas: si no, se deshace. */
export function tidyGroups(layers) {
  const seen = new Map();
  for (const l of layers) if (l.group) seen.set(l.group, [...(seen.get(l.group) || []), l]);
  for (const list of seen.values()) {
    const pages = new Set(list.map((l) => l.panel));
    for (const panel of pages) {
      const here = list.filter((l) => l.panel === panel);
      const group = here.length < 2 ? '' : pages.size > 1 ? newId('gr') : here[0].group;
      for (const l of here) l.group = group;
    }
  }
  return layers;
}

/** Lo elegido, en piezas que se mueven juntas: cada grupo entero es una; las demás capas, una cada una. */
export function unitsOf(layers, ids, heights = {}) {
  const chosen = layers.filter((l) => ids.includes(l.id));
  const whole = (g) => layers.filter((l) => l.group === g).every((l) => ids.includes(l.id));
  const map = new Map();
  for (const l of chosen) {
    const key = l.group && whole(l.group) ? `g:${l.group}` : l.id;
    map.set(key, [...(map.get(key) || []), l]);
  }
  return [...map].map(([key, list]) => ({ key, ids: list.map((l) => l.id), box: unionOf(list.map((l) => boundsOf(l, heights[l.id]))) }));
}

// ----------------------------------------------------- alinear y repartir

const AXIS = { left: ['x', 'left', 'right', 0], center: ['x', 'left', 'right', 0.5], right: ['x', 'left', 'right', 1], top: ['y', 'top', 'bottom', 0], middle: ['y', 'top', 'bottom', 0.5], bottom: ['y', 'top', 'bottom', 1] };

/** Cuánto hay que mover cada pieza para alinearla dentro de `box`: { id: { x, y } }. */
export function alignUnits(units, how, box) {
  const [axis, a, b, k] = AXIS[how];
  const at = (q) => q[a] + (q[b] - q[a]) * k;
  const out = {};
  for (const u of units) for (const id of u.ids) out[id] = { x: 0, y: 0, [axis]: at(box) - at(u.box) };
  return out;
}

/** Deja el mismo hueco entre piezas; la primera y la última no se mueven. */
export function spreadUnits(units, axis) {
  if (units.length < 3) return {};
  const [a, b] = axis === 'x' ? ['left', 'right'] : ['top', 'bottom'];
  const sorted = [...units].sort((p, q) => p.box[a] + p.box[b] - q.box[a] - q.box[b]);
  const from = sorted[0].box[a];
  const span = sorted[sorted.length - 1].box[b] - from;
  const gap = (span - sorted.reduce((n, u) => n + u.box[b] - u.box[a], 0)) / (sorted.length - 1);
  const out = {};
  let pos = from;
  for (const u of sorted) {
    for (const id of u.ids) out[id] = { x: 0, y: 0, [axis]: pos - u.box[a] };
    pos += u.box[b] - u.box[a] + gap;
  }
  return out;
}

export function moveBy(layers, deltas) {
  for (const l of layers) if (deltas[l.id]) { l.x = r2(l.x + deltas[l.id].x); l.y = r2(l.y + deltas[l.id].y); }
}

// -------------------------------------------------------------- orden

/**
 * Cambia el orden de lo elegido, en bloque. Subir o bajar un puesto salta la
 * siguiente capa de la misma página, no las de otras (que no se verían moverse).
 */
export function reorder(layers, ids, dir) {
  const set = new Set(ids);
  const mine = layers.filter((l) => set.has(l.id));
  if (!mine.length) return layers;
  const rest = layers.filter((l) => !set.has(l.id));
  if (dir === 'front') return [...rest, ...mine];
  if (dir === 'back') return [...mine, ...rest];
  const panels = new Set(mine.map((l) => l.panel));
  const up = dir === 'up';
  const edge = layers.indexOf(up ? mine[mine.length - 1] : mine[0]);
  const next = up ? layers.slice(edge + 1).find((l) => panels.has(l.panel)) : layers.slice(0, edge).reverse().find((l) => panels.has(l.panel));
  const at = next ? rest.indexOf(next) + (up ? 1 : 0) : up ? rest.length : 0;
  return [...rest.slice(0, at), ...mine, ...rest.slice(at)];
}

// ------------------------------------------------- escalar y girar juntas

/** Escala (`k`) y gira (`rot`, grados) copias de las capas alrededor de (cx, cy). */
export function transformAll(starts, { k = 1, rot = 0, cx, cy }) {
  const [c, s] = [Math.cos(rot * deg), Math.sin(rot * deg)];
  return starts.map((l) => {
    const [dx, dy] = [(l.x - cx) * k, (l.y - cy) * k];
    const out = { ...l, x: r2(cx + dx * c - dy * s), y: r2(cy + dx * s + dy * c), w: Math.max(0.5, r2(l.w * k)), h: Math.max(0.1, r2(l.h * k)), rot: r2((((l.rot || 0) + rot + 540) % 360) - 180) };
    for (const key of ['size', 'pad', 'radius', 'strokeW', 'outlineW', 'shadowX', 'shadowY', 'shadowBlur']) if (Number.isFinite(l[key])) out[key] = r2(l[key] * k);
    return out;
  });
}

// --------------------------------------------------------------- imanes

const near = (found, d, v) => (!found || d < found.d - 1e-6 ? v : found);

/**
 * Imanes de una caja que se mueve: bordes y centros de la página, margen, guías y
 * las demás cajas; y, si no hay ninguno, el mismo hueco que ya hay entre otras dos.
 * Devuelve cuánto corregir y qué pintar: { dx, dy, guides: [{ axis, at }], gaps: [{ axis, at, from, to }] }.
 */
export function snapBox(box, others, { size = { w: 120, h: 120 }, safeMm = 5, threshold = 1.2, extra = null } = {}) {
  const res = { dx: 0, dy: 0, guides: [], gaps: [] };
  for (const [axis, a, b, ca, cb] of [['x', 'left', 'right', 'top', 'bottom'], ['y', 'top', 'bottom', 'left', 'right']]) {
    const mm = axis === 'x' ? size.w : size.h;
    const targets = [0, safeMm, mm / 2, mm - safeMm, mm, ...others.flatMap((o) => [o[a], (o[a] + o[b]) / 2, o[b]]), ...(extra?.[axis] || [])];
    let found = null;
    for (const t of targets) {
      for (const edge of [box[a], (box[a] + box[b]) / 2, box[b]]) {
        const d = Math.abs(edge - t);
        if (d <= threshold) found = near(found, d, { d, move: t - edge, at: t });
      }
    }
    if (found) {
      res[`d${axis}`] = found.move;
      res.guides.push({ axis, at: found.at });
      continue;
    }
    // Mismo hueco: sólo con las que están en la misma fila (o columna).
    const row = others.filter((o) => o[cb] > box[ca] && o[ca] < box[cb]).sort((p, q) => p[a] - q[a]);
    const len = box[b] - box[a];
    const mid = (box[a] + box[b]) / 2;
    const before = row.filter((o) => (o[a] + o[b]) / 2 < mid);
    const after = row.filter((o) => (o[a] + o[b]) / 2 >= mid);
    const [p, pp] = [before[before.length - 1], before[before.length - 2]];
    const [n, nn] = after;
    const tries = [];
    if (p && n && n[a] - p[b] > len) { const g = (n[a] - p[b] - len) / 2; tries.push([p[b] + g, [[p[b], p[b] + g], [n[a] - g, n[a]]]]); }
    if (p && pp && p[a] > pp[b]) { const g = p[a] - pp[b]; tries.push([p[b] + g, [[pp[b], p[a]], [p[b], p[b] + g]]]); }
    if (n && nn && nn[a] > n[b]) { const g = nn[a] - n[b]; tries.push([n[a] - g - len, [[n[a] - g, n[a]], [n[b], nn[a]]]]); }
    let best = null;
    for (const [start, spans] of tries) {
      const d = Math.abs(start - box[a]);
      if (d <= threshold) best = near(best, d, { d, move: start - box[a], spans });
    }
    if (best) {
      res[`d${axis}`] = best.move;
      const at = box[cb] + 2; // debajo (o a la derecha), para que no lo tape la guía del centro
      for (const [from, to] of best.spans) res.gaps.push({ axis, at, from, to });
    }
  }
  return res;
}
