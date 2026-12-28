// Generadores matemáticos y geométricos: el dibujo sale sólo de sus números.
import { TAU, f, clamp, mix, col, esc, mixColor, poly, line, dot, rect, band, polar, fillPath, strokePath, spin, noise, cells, seeded, num, color, choice, flag, BACK, SEED } from './kit.js';
import { fontStack } from '../dom.js';

const CAP = ' stroke-linecap="round" stroke-linejoin="round"';
const COLORS = (...v) => v.map((c, i) => color(`c${i + 1}`, `Color ${i + 1}`, c));
const list = (p, n) => Array.from({ length: n }, (_, i) => p[`c${i + 1}`]);

/** Los tramos de una línea que caen dentro de un círculo de radio R centrado en el origen. */
function within(pts, R) {
  let d = '';
  let pen = false;
  for (let i = 1; i < pts.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [pts[i - 1], pts[i]];
    const [ux, uy] = [x1 - x0, y1 - y0];
    const [a, b, c] = [ux * ux + uy * uy, x0 * ux + y0 * uy, x0 * x0 + y0 * y0 - R * R];
    const q = b * b - a * c;
    if (a < 1e-9 || q <= 0) { pen = false; continue; }
    const [t0, t1] = [Math.max(0, (-b - Math.sqrt(q)) / a), Math.min(1, (-b + Math.sqrt(q)) / a)];
    if (t0 >= t1) { pen = false; continue; }
    d += `${pen && t0 === 0 ? '' : `M${f(x0 + ux * t0)} ${f(y0 + uy * t0)}`}L${f(x0 + ux * t1)} ${f(y0 + uy * t1)}`;
    pen = t1 === 1;
  }
  return d;
}

const moare = {
  id: 'moare', name: 'Moaré', description: 'Dos tramas casi iguales que al cruzarse dibujan una tercera.',
  params: [choice('kind', 'Patrón', 'circles', [['circles', 'Círculos'], ['lines', 'Líneas'], ['rays', 'Rayos'], ['waves', 'Ondas'], ['squares', 'Cuadrados']]),
    num('size', 'Separación', 2.2, 1.2, 8, 0.05, 'mm', { help: 'Con menos separación, el patrón es más denso.' }), num('stroke', 'Grosor de línea', 1.1, 0.35, 5, 0.05, 'mm'),
    num('freq', 'Diferencia de frecuencia', 0, -30, 30, 0.5, '%', { help: 'Cuánto más abierta o cerrada es la segunda trama.' }), num('angle', 'Ángulo entre tramas', 0, -45, 45, 0.5, '°'), num('turn', 'Giro del conjunto', 0, 0, 360, 1, '°'),
    num('dx', 'Desplazamiento horizontal', 14, -120, 120, 0.5, 'mm'), num('dy', 'Desplazamiento vertical', 6, -120, 120, 0.5, 'mm'), num('cx', 'Centro horizontal', 50, -20, 120, 1, '%'), num('cy', 'Centro vertical', 50, -20, 120, 1, '%'), num('radius', 'Radio de cada trama', 0, 0, 120, 1, 'mm', { help: 'Con 0, las dos llenan toda la pieza.' }),
    num('bend', 'Deformación', 0, 0, 12, 0.1, 'mm'), num('bends', 'Ondas de la deformación', 3, 1, 12, 1, '', { when: (p) => p.bend > 0 }),
    color('c1', 'Trama 1', '#111111'), color('c2', 'Trama 2', '#111111'), BACK],
  draw(p, { w, h }) {
    const mid = [(p.cx * w) / 100, (p.cy * h) / 100];
    // Entre línea y línea queda siempre hueco para que la impresora no lo cierre.
    const stroke = Math.min(p.stroke, p.size * 0.66);
    const set = (k, c) => {
      const [x, y] = [mid[0] + (k ? 0.5 : -0.5) * p.dx, mid[1] + (k ? 0.5 : -0.5) * p.dy];
      const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + p.bend + 2;
      const R = p.radius || far;
      const s = p.size * (1 + (k ? p.freq / 100 : 0));
      const n = Math.ceil(R / s);
      const warp = (r, a) => r + p.bend * Math.sin(a * TAU * p.bends + r * 0.06);
      const side = (v, u) => v + p.bend * Math.sin((u / R) * Math.PI * p.bends);
      /** Trazo abierto, recortado al círculo si la trama tiene radio. */
      const trace = (pts) => (p.radius ? within(pts, R) : line(pts));
      const ring = (pts) => (p.radius ? within([...pts, pts[0]], R) : poly(pts));
      let d = '';
      if (p.kind === 'circles') {
        for (let i = 1; i <= n; i += 1) { if (p.bend) d += ring(Array.from({ length: 120 }, (_, q) => polar(0, 0, warp(i * s, q / 120), q / 120))); else if (!p.radius || i * s <= R) d += dot(0, 0, i * s); }
      } else if (p.kind === 'squares') {
        const m = p.radius && !p.bend ? 2 : 24;
        for (let i = 1; i <= n; i += 1) { const r = i * s; d += p.bend || p.radius ? ring([[-1, -1, 1, 0], [1, -1, 0, 1], [1, 1, -1, 0], [-1, 1, 0, -1]].flatMap(([e, g, ux, uy]) => Array.from({ length: m }, (_, q) => { const t = (q / m) * 2 * r; const o = p.bend * Math.sin((q / m) * TAU * p.bends); return [e * r + ux * t + uy * o, g * r + uy * t - ux * o]; }))) : rect(-r, -r, 2 * r, 2 * r); }
      } else if (p.kind === 'rays') {
        const m = clamp(Math.round((TAU * R * 0.35) / s), 12, 360);
        for (let i = 0; i < m; i += 1) d += line(Array.from({ length: p.bend ? 40 : 2 }, (_, q) => { const t = p.bend ? q / 39 : q; return polar(0, 0, mix((m * s) / TAU / 1.6, R, t), i / m + (p.bend / R) * Math.sin(t * Math.PI * p.bends) * 0.3); }));
      } else {
        const wave = p.kind === 'waves';
        const steps = p.bend || wave ? 64 : 1;
        for (let i = -n; i <= n; i += 1) d += trace(Array.from({ length: steps + 1 }, (_, q) => { const u = mix(-R, R, q / steps); return [u, side(i * s, u) + (wave ? s * 1.6 * Math.sin((u / R) * 14) : 0)]; }));
      }
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(p.turn + (k ? p.angle / 2 : -p.angle / 2))})">${strokePath(d, c, stroke)}</g>`;
    };
    return set(0, p.c1) + set(1, p.c2);
  },
};

const ondas = {
  id: 'ondas', name: 'Ondas', description: 'Líneas onduladas que se acercan y se separan.',
  params: [num('count', 'Líneas', 26, 2, 120, 1), num('amp', 'Altura', 12, 0, 60, 0.5, 'mm'), num('len', 'Longitud', 70, 10, 200, 1, 'mm'), num('shift', 'Desfase entre líneas', 0.05, -0.5, 0.5, 0.01), num('chaos', 'Irregularidad', 0.35, 0, 1, 0.05),
    num('stroke', 'Grosor', 0.5, 0.15, 6, 0.05, 'mm'), num('grow', 'Aumento del grosor', 0, 0, 6, 0.1, 'mm', { help: 'Cuánto más gruesa es la última línea que la primera.' }), num('angle', 'Ángulo', 0, -90, 90, 1, '°'),
    ...COLORS('#1F4E9C', '#E4572E'), BACK, SEED],
  draw(p, { w, h }) {
    const at = noise(p.seed * 97 + 5);
    const R = Math.hypot(w, h) / 2 + 4;
    const span = p.angle % 90 ? R : (Math.abs(p.angle) === 90 ? w : h) / 2 + p.amp;
    let out = '';
    for (let i = 0; i < p.count; i += 1) {
      const t = p.count > 1 ? i / (p.count - 1) : 0.5;
      const v = mix(-span, span, t);
      const pts = Array.from({ length: 101 }, (_, q) => {
        const u = mix(-R, R, q / 100);
        const free = (at(u / 26 + 20, v / 30 + 9) - 0.5) * 2 * p.chaos;
        return [w / 2 + u, h / 2 + v + p.amp * ((1 - p.chaos * 0.5) * Math.sin((u / p.len) * TAU + i * p.shift * TAU) + free)];
      });
      out += strokePath(line(pts), mixColor(p.c1, p.c2, t), p.stroke + p.grow * t, CAP);
    }
    return spin(p.angle, w, h, out);
  },
};

const rayas = {
  id: 'rayas', name: 'Patrón de líneas', description: 'Rayas, cuadros, espigas y otras tramas que se repiten.',
  params: [choice('kind', 'Patrón', 'zigzag', [['stripes', 'Rayas'], ['grid', 'Cuadrícula'], ['cross', 'Cruzadas'], ['zigzag', 'Zigzag'], ['herring', 'Espiga'], ['squares', 'Cuadrados concéntricos'], ['weave', 'Cestería']]),
    num('size', 'Separación', 6, 1, 40, 0.5, 'mm'), num('stroke', 'Grosor', 1, 0.15, 20, 0.05, 'mm'), num('angle', 'Ángulo', 0, -90, 90, 1, '°'), choice('cap', 'Extremos', 'butt', [['butt', 'Rectos'], ['round', 'Redondos']]), color('c1', 'Líneas', '#111111'), { ...BACK, value: '#F4EFE4' }],
  draw(p, { w, h }) {
    const s = Math.max(p.size, 1);
    const R = Math.hypot(w, h) / 2 + s * 2;
    const n = Math.ceil(R / s);
    const [cx, cy] = [w / 2, h / 2];
    let d = '';
    const rows = (deg) => { const [c, q] = [Math.cos(deg), Math.sin(deg)]; for (let i = -n; i <= n; i += 1) d += line([[cx - R * c - i * s * q, cy - R * q + i * s * c], [cx + R * c - i * s * q, cy + R * q + i * s * c]]); };
    if (p.kind === 'stripes') rows(0);
    else if (p.kind === 'grid') { rows(0); rows(TAU / 4); } else if (p.kind === 'cross') { rows(TAU / 8); rows(-TAU / 8); } else if (p.kind === 'zigzag') {
      for (let i = -n - 1; i <= n + 1; i += 1) d += line(Array.from({ length: 2 * n + 3 }, (_, q) => [cx + (q - n - 1) * s, cy + i * s + (q % 2 ? s / 2 : -s / 2)]));
    } else if (p.kind === 'squares') { for (let i = 1; i <= n; i += 1) d += rect(cx - i * s, cy - i * s, 2 * i * s, 2 * i * s); } else {
      const unit = s * (p.kind === 'weave' ? 3 : 2);
      const m = Math.ceil(R / unit) + 1;
      for (let j = -m; j <= m; j += 1) {
        for (let i = -m; i <= m; i += 1) {
          const [x, y] = [cx + i * unit, cy + j * unit];
          if (p.kind === 'weave') { for (const o of [0.5, 1.5, 2.5]) d += (i + j) % 2 ? line([[x + o * s, y], [x + o * s, y + unit]]) : line([[x, y + o * s], [x + unit, y + o * s]]); } else {
            for (let q = 0; q < 2; q += 1) d += (((i % 2) + 2) % 2) ? line([[x, y + q * s + s], [x + unit, y + q * s - s]]) : line([[x, y + q * s - s], [x + unit, y + q * s + s]]);
          }
        }
      }
    }
    return spin(p.angle, w, h, strokePath(d, p.c1, Math.min(p.stroke, s * 0.92), p.cap === 'round' ? CAP : ' stroke-linejoin="miter"'));
  },
};

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const espiro = {
  id: 'espiro', name: 'Espirógrafo', description: 'Curvas dibujadas como con ruedas dentadas.',
  params: [num('ring', 'Dientes de la corona', 96, 24, 150, 1), num('wheel', 'Dientes de la rueda', 52, 8, 140, 1), num('pen', 'Agujero del bolígrafo', 0.75, 0.05, 1, 0.01), num('copies', 'Curvas', 4, 1, 14, 1), num('step', 'Diferencia entre curvas', 0.08, 0.01, 0.3, 0.01, '', { when: (p) => p.copies > 1 }),
    num('scale', 'Tamaño', 0.96, 0.2, 2, 0.02, '×'), num('turn', 'Giro', 0, 0, 360, 1, '°'), num('stroke', 'Grosor', 0.3, 0.15, 2, 0.05, 'mm'), ...COLORS('#1F4E9C', '#D0342C', '#2E8B57'), BACK],
  draw(p, { w, h }) {
    const R = (Math.min(w, h) / 2) * p.scale;
    const wheel = Math.min(p.wheel, p.ring - 2);
    const laps = wheel / gcd(p.ring, wheel);
    const k = wheel / p.ring;
    const steps = Math.min(6000 / p.copies, laps * 90);
    let out = '';
    for (let c = 0; c < p.copies; c += 1) {
      const pen = Math.max(0.02, p.pen - c * p.step);
      const pts = Array.from({ length: Math.round(steps) }, (_, i) => {
        const t = (i / Math.round(steps)) * laps * TAU + (p.turn * TAU) / 360;
        const b = ((1 - k) / k) * t;
        return [w / 2 + R * ((1 - k) * Math.cos(t) + k * pen * Math.cos(b)), h / 2 + R * ((1 - k) * Math.sin(t) - k * pen * Math.sin(b))];
      });
      out += strokePath(poly(pts), [p.c1, p.c2, p.c3][c % 3], p.stroke, ' stroke-linejoin="round"');
    }
    return out;
  },
};

const relieve = {
  id: 'relieve', name: 'Curvas de nivel', description: 'El mapa de un relieve imaginario.',
  params: [num('levels', 'Curvas', 13, 3, 40, 1), num('zoom', 'Tamaño del relieve', 34, 8, 120, 1, 'mm'), num('rough', 'Detalle', 0.28, 0, 0.6, 0.02), num('stroke', 'Grosor', 0.22, 0.15, 2, 0.02, 'mm'), num('every', 'Curva maestra cada', 4, 0, 10, 1, '', { help: 'Con 0, todas son iguales.' }), num('bold', 'Grosor de la maestra', 0.5, 0.15, 3, 0.05, 'mm', { when: (p) => p.every > 0 }),
    color('c1', 'Curvas', '#B7A67F'), color('c2', 'Curvas maestras', '#7A5C2E', { when: (p) => p.every > 0 }), BACK, SEED],
  draw(p, { w, h }) {
    const at = noise(p.seed * 53 + 11);
    const z = (x, y) => at(x / p.zoom, y / p.zoom) * (1 - p.rough) + at((x / p.zoom) * 2.6 + 20, (y / p.zoom) * 2.6) * p.rough;
    const step = Math.max(1.5, Math.sqrt((w * h) / 9000));
    const [cols, rows] = [Math.ceil(w / step), Math.ceil(h / step)];
    const g = new Float32Array((cols + 1) * (rows + 1));
    for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) g[j * (cols + 1) + i] = z(i * step, j * step);
    let out = '';
    for (let l = 0; l < p.levels; l += 1) {
      const k = 0.16 + (0.68 * (l + 0.5)) / p.levels;
      let d = '';
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          const [x, y, o] = [i * step, j * step, j * (cols + 1) + i];
          const [a, b, c, e] = [g[o] - k, g[o + 1] - k, g[o + cols + 2] - k, g[o + cols + 1] - k];
          const q = [];
          if ((a > 0) !== (b > 0)) q.push([x + (step * a) / (a - b), y]);
          if ((b > 0) !== (c > 0)) q.push([x + step, y + (step * b) / (b - c)]);
          if ((c > 0) !== (e > 0)) q.push([x + step - (step * c) / (c - e), y + step]);
          if ((e > 0) !== (a > 0)) q.push([x, y + step - (step * e) / (e - a)]);
          for (let n = 0; n + 1 < q.length; n += 2) d += line([q[n], q[n + 1]]);
        }
      }
      const main = p.every > 0 && l % p.every === 0;
      out += strokePath(d, main ? p.c2 : p.c1, main ? p.bold : p.stroke, ' stroke-linecap="round"');
    }
    return out;
  },
};

const vidriera = {
  id: 'vidriera', name: 'Vidriera', description: 'Cristales de colores unidos con plomo.',
  params: [choice('kind', 'Trazado', 'rose', [['rose', 'Rosetón'], ['window', 'Ventanal'], ['free', 'Cristales libres'], ['diamonds', 'Rombos'], ['fans', 'Abanicos']]), num('size', 'Tamaño de los cristales', 14, 5, 50, 0.5, 'mm'), num('petals', 'Pétalos', 12, 5, 24, 1, '', { when: (p) => p.kind === 'rose' }), num('arches', 'Arcos', 3, 1, 9, 1, '', { when: (p) => p.kind === 'window' }),
    num('eye', 'Ojo central', 0, 0, 60, 0.5, 'mm', { when: (p) => p.kind === 'rose', help: 'Radio del círculo del centro. Con 0 va con el tamaño de los cristales.' }), num('cx', 'Centro horizontal', 50, -20, 120, 1, '%', { when: (p) => p.kind === 'rose' || p.kind === 'free' }), num('cy', 'Centro vertical', 50, -20, 120, 1, '%', { when: (p) => p.kind === 'rose' || p.kind === 'free' }), num('lead', 'Grosor del plomo', 0.9, 0.2, 4, 0.05, 'mm'), num('vary', 'Variación del tono', 0.25, 0, 0.6, 0.05), choice('spread', 'Reparto del color', 'order', [['order', 'Ordenado'], ['random', 'Al azar'], ['fade', 'De un color a otro']]),
    color('leadInk', 'Plomo', '#1E1B18'), ...COLORS('#1B4B8F', '#B3202C', '#E2A72E', '#2C7A5B', '#F1E3C4'), SEED],
  draw(p, { w, h }) {
    const r = seeded(p.seed * 37 + 1);
    const pal = list(p, 5);
    const out = [];
    const [cx, cy] = [(p.cx * w) / 100, (p.cy * h) / 100];
    const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
    // `t`: sitio del cristal de 0 a 1, para el reparto de un color a otro.
    const put = (d, k, t) => {
      const e = clamp(t, 0, 0.999) * 4;
      const c = p.spread === 'random' ? pal[Math.floor(r() * 5)] : p.spread === 'fade' ? mixColor(pal[Math.floor(e)], pal[Math.floor(e) + 1], e % 1) : pal[((k % 5) + 5) % 5];
      const v = (r() - 0.5) * 2 * p.vary;
      out.push(`<path d="${d}" fill="${v > 0 ? mixColor(c, '#FFFFFF', v * 0.7) : mixColor(c, '#000000', -v)}"/>`);
    };
    ({ rose, window: ventanal, free, diamonds, fans })[p.kind](p, { w, h, cx, cy, reach, r, put });
    return `<g stroke="${col(p.leadInk)}" stroke-width="${f(p.lead)}" stroke-linejoin="round">${out.join('')}</g>`;
  },
};
// Colores por su papel: azul, rojo, amarillo, verde y claro.
const [BLUE, RED, GOLD, GREEN, PALE] = [0, 1, 2, 3, 4];

/** Pocos cristales grandes lejos del centro y muchos pequeños cerca, con manchas de color. */
function free(p, { w, h, cx, cy, reach, r, put }) {
  const n = clamp(Math.round((w * h) / (p.size * p.size)), 6, 200);
  const at = noise(p.seed * 13 + 7);
  const pts = Array.from({ length: n * 3 }, () => { const [a, q] = [r(), r() ** 0.85 * reach * 1.05]; return polar(cx, cy, q, a); }).filter(([x, y]) => x > -4 && y > -4 && x < w + 4 && y < h + 4).slice(0, n);
  cells(pts, w, h, 1).forEach((c, i) => { if (c.length) { const [x, y] = pts[i]; put(poly(c), Math.floor(at(x / 34 + 5, y / 34) * 9.99), Math.hypot(x - cx, y - cy) / reach); } });
}
function diamonds(p, { w, h, put }) {
  const [a, b] = [p.size * 0.5, p.size * 0.8];
  for (let j = -1; j * b < h + b; j += 1) for (let i = -1; i * a * 2 < w + a * 2; i += 1) { const x = i * a * 2 + (j % 2 ? a : 0); const y = j * b; put(poly([[x, y - b], [x + a, y], [x, y + b], [x - a, y]]), i + Math.floor(j / 2) + (j % 2 ? 2 : 0), y / h); }
}
function fans(p, { w, h, put }) {
  const s = p.size;
  for (let j = 0; (j - 2) * s * 0.5 < h; j += 1) {
    for (let i = -1; i * s < w + s; i += 1) {
      const [x, y] = [i * s + (j % 2 ? s / 2 : 0), j * s * 0.5];
      for (let q = 3; q > 0; q -= 1) put(dot(x, y, (s * 0.5 * q) / 3), j + q, y / h);
    }
  }
}

/** Rosetón: coronas de proporciones muy distintas alrededor de un ojo; cada una es de una clase. */
function rose(p, { w, h, cx, cy, reach, put }) {
  const S = p.size;
  const eye = p.eye || S * 0.62;
  const CORONAS = [['petals', 1.75], ['beads', 0.34], ['rounds', 1], ['beads', 0.26], ['lancets', 2.1], ['beads', 0.4], ['petals', 1.5], ['rounds', 1.2]];
  const P = (q, a) => polar(cx, cy, q, a).map(f).join(' ');
  put(rect(-1, -1, w + 2, h + 2), BLUE, 1);
  const rings = [];
  for (let q = eye, k = 0; q < reach && k < 24; k += 1) { const [kind, deep] = CORONAS[k % 8]; rings.push([kind, q, q + deep * S * (1 + Math.floor(k / 8) * 0.3), k]); q = rings[k][2]; }
  for (const [kind, r0, r1, k] of rings.reverse()) {
    const [deep, t] = [r1 - r0, r0 / reach];
    // Las piezas se doblan cuando la corona crece, para que ninguna quede desmesurada.
    let n = p.petals;
    while ((TAU * (r0 + r1)) / 2 / n > S * 1.7 && n < 200) n *= 2;
    const wide = 1 / n;
    if (kind === 'beads') {
      const m = n * Math.max(1, Math.round((TAU * r0) / n / (deep * 1.6)));
      for (let i = 0; i < m; i += 1) put(band(cx, cy, r0, r1, i / m, (i + 1) / m), i % 2 ? GOLD : k % 4 === 1 ? RED : PALE, t);
      continue;
    }
    for (let i = 0; i < n; i += 1) {
      const a = (i + (kind === 'rounds' ? 0.5 : 0)) * wide;
      const [lo, hi] = [a - wide / 2, a + wide / 2];
      if (kind === 'petals') {
        // Entre pétalo y pétalo, un fondo partido en dos; dentro, otro pétalo menor y una gota.
        put(band(cx, cy, r0, r1, a, a + wide), k > 5 ? GREEN : BLUE, t);
        put(band(cx, cy, mix(r0, r1, 0.72), r1, a + wide * 0.18, a + wide * 0.82), GREEN, t);
      } else if (kind === 'rounds') {
        put(band(cx, cy, r0, r1, lo, hi), i % 2 ? RED : BLUE, t);
        const c = polar(cx, cy, (r0 + r1) / 2, a);
        const q = Math.min(deep * 0.43, (TAU * (r0 + r1) * wide) / 4 * 0.86);
        put(dot(...c, q), i % 2 ? PALE : GOLD, t);
        for (let e = 0; e < 4; e += 1) put(band(...c, 0, q * 0.62, a + e / 4 + 0.125, a + (e + 1) / 4 + 0.125), e % 2 ? RED : BLUE, t);
        put(dot(...c, q * 0.24), PALE, t);
      } else {
        // Ventanitas de medio punto que salen hacia fuera.
        put(band(cx, cy, r0, r1, lo, hi), i % 2 ? BLUE : GREEN, t);
        const half = wide * 0.38;
        const cap = Math.min(deep * 0.4, TAU * r1 * half);
        const arch = (g, from) => { const [x, y, o] = [half * g, r1 - cap - deep * 0.05, cap * g]; return `M${P(from, a - x)}L${P(y, a - x)}Q${P(y + o * 0.8, a - x)} ${P(y + o, a)}Q${P(y + o * 0.8, a + x)} ${P(y, a + x)}L${P(from, a + x)}Z`; };
        put(arch(1, r0), i % 2 ? GOLD : PALE, t);
        put(arch(0.56, r0 + deep * 0.12), i % 2 ? RED : BLUE, t);
        put(dot(...polar(cx, cy, r0 + deep * 0.42, a), Math.min(TAU * r0 * half * 0.42, deep * 0.14)), GOLD, t);
      }
    }
    if (kind === 'petals') {
      for (let i = 0; i < n; i += 1) {
        const a = i * wide;
        const petal = (g, from, to) => { const x = wide * 0.5 * g; return `M${P(from, a)}C${P(mix(from, to, 0.35), a - x * 1.25)} ${P(mix(from, to, 0.8), a - x * 1.1)} ${P(to, a)}C${P(mix(from, to, 0.8), a + x * 1.1)} ${P(mix(from, to, 0.35), a + x * 1.25)} ${P(from, a)}Z`; };
        put(petal(1.12, r0, r1 - deep * 0.02), i % 2 ? RED : GOLD, t);
        put(petal(0.62, mix(r0, r1, 0.16), mix(r0, r1, 0.86)), i % 2 ? GOLD : PALE, t);
        put(dot(...polar(cx, cy, mix(r0, r1, 0.52), a), Math.min(deep * 0.11, TAU * r0 * wide * 0.13)), i % 2 ? BLUE : RED, t);
      }
    }
  }
  const m = Math.max(5, Math.round(p.petals / 2));
  put(dot(cx, cy, eye), GOLD, 0);
  for (let i = 0; i < m; i += 1) put(dot(...polar(cx, cy, eye * 0.6, i / m), Math.min(eye * 0.34, (TAU * eye * 0.6) / m / 2.1)), i % 2 && m % 2 === 0 ? PALE : RED, 0);
  put(dot(cx, cy, eye * 0.34), PALE, 0);
}

/** Ventanal: arcos apuntados, el del centro más alto, sobre un cielo de rayos. */
function ventanal(p, { w, h, r, put }) {
  const N = p.arches;
  const mid = (N - 1) / 2;
  const far = (i) => (mid ? Math.abs(i - mid) / mid : 0); // 0 en el centro y 1 en los lados
  // Cielo: rayos que salen de detrás del arco central, partidos por coronas cada vez más anchas.
  const from = [w / 2, h * 0.5];
  const rays = 24;
  const edge = Math.hypot(w / 2, h * 0.55) * 1.05;
  const cuts = [0];
  for (let q = p.size * 2; q < edge; q *= 1.45) cuts.push(q);
  cuts.push(edge);
  for (let k = cuts.length - 2; k >= 0; k -= 1) for (let i = 0; i < rays; i += 1) put(band(...from, cuts[k], cuts[k + 1], i / rays, (i + 1) / rays), (i + k) % 6 === 0 ? PALE : (i + k) % 2 ? BLUE : GREEN, cuts[k] / edge);
  const weights = Array.from({ length: N }, (_, i) => 1.35 - 0.35 * far(i));
  const unit = w / weights.reduce((a, b) => a + b, 0);
  let x0 = 0;
  const arches = weights.map((k, i) => { const wide = k * unit; x0 += wide; return { i, cx: x0 - wide / 2, H: (wide / 2) * (N > 1 ? 0.97 : 0.94), top: h * (0.045 + 0.17 * far(i)) }; });
  for (const { i, cx, H, top } of arches.sort((a, b) => a.H - b.H)) {
    const rise = Math.min(H * 1.732, (h - top) * 0.6);
    const spring = top + rise;
    const half = (y) => (y >= spring ? H : Math.max(0, Math.sqrt(Math.max(0, 4 * H * H - (((spring - y) / rise) * H * 1.732) ** 2)) - H));
    const rim = clamp(p.size * 0.2, 1.2, H * 0.3);
    const inner = (y) => Math.max(0, half(y) - rim);
    const cols = Math.max(1, Math.round((2 * (H - rim)) / (p.size * 1.7)));
    const q = (2 * (H - rim)) / cols;
    // Un trozo de rejilla: u de -1 a 1 sigue la curva del arco, así que todo encaja dentro.
    const at = (u, y) => [cx + u * inner(y), y];
    const pane = (u0, u1, y0, y1) => { const m = 8; return poly([...Array.from({ length: m + 1 }, (_, e) => at(u0, mix(y0, y1, e / m))), ...Array.from({ length: m + 1 }, (_, e) => at(u1, mix(y1, y0, e / m)))]); };
    const t = (y) => clamp(y / h, 0, 1);
    // Filas de abajo arriba: medallones altos y, entre ellos, una cenefa estrecha.
    const rows = [];
    for (let y = h, k = 0; y > top + rim; k += 1) { const tall = k % 2 ? q * 0.92 : q * 0.24; const y0 = Math.max(top + rim * 0.6, y - tall); if (k % 2 && y0 - top < q * 0.55) { rows.push([top + rim * 0.6, y, k]); break; } rows.push([y0, y, k]); y = y0; }
    const shift = Math.floor(r() * 3) + i;
    for (const [y0, y1, k] of rows) {
      if (k % 2 === 0) { const m = cols * 4; for (let e = 0; e < m; e += 1) put(pane(-1 + (2 * e) / m, -1 + (2 * (e + 1)) / m, y0, y1), e % 2 ? GOLD : PALE, t(y0)); continue; }
      const across = inner((y0 + y1) / 2) * 2 < q * 1.3 ? 1 : cols; // en la punta, una sola pieza
      for (let c = 0; c < across; c += 1) {
        const [u0, u1] = [-1 + (2 * c) / across, -1 + (2 * (c + 1)) / across];
        const kind = (((k - 1) / 2 + c + shift) % 3 + 3) % 3;
        const E = (a, b) => at(mix(u0, u1, (a + 1) / 2), mix(y0, y1, (b + 1) / 2)); // de -1 a 1 dentro de la casilla
        const oval = (x, y, s) => poly(Array.from({ length: 40 }, (_, e) => E(x + s * Math.cos((e / 40) * TAU), y + s * Math.sin((e / 40) * TAU))));
        const back = (k + c) % 4 < 2 ? BLUE : RED;
        for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) put(pane(mix(u0, u1, (a + 1) / 2), mix(u0, u1, (a + 2) / 2), mix(y0, y1, (b + 1) / 2), mix(y0, y1, (b + 2) / 2)), a === b ? back : GREEN, t(y0));
        if (kind === 0) {
          put(oval(0, 0, 0.94), GOLD, t(y0));
          for (let e = 0; e < 4; e += 1) put(poly([E(0, 0), ...Array.from({ length: 8 }, (_, g) => { const z = ((e + g / 7) / 4 + 0.125) * TAU; return E(0.7 * Math.cos(z), 0.7 * Math.sin(z)); })]), e % 2 ? RED : BLUE, t(y0));
          put(oval(0, 0, 0.26), PALE, t(y0));
        } else if (kind === 1) {
          put(poly([E(0, -1), E(1, 0), E(0, 1), E(-1, 0)]), PALE, t(y0));
          put(poly([E(0, -0.62), E(0.62, 0), E(0, 0.62)]), RED, t(y0));
          put(poly([E(0, -0.62), E(-0.62, 0), E(0, 0.62)]), GOLD, t(y0));
        } else {
          for (const [x, y] of [[0, -0.48], [0.48, 0], [0, 0.48], [-0.48, 0]]) put(oval(x, y, 0.44), x ? GOLD : RED, t(y0));
          put(oval(0, 0, 0.3), PALE, t(y0));
        }
      }
    }
    // Cenefa del borde, a trozos cortos.
    const m = Math.max(6, Math.round((h - top) / (rim * 2.6)));
    for (const s of [-1, 1]) for (let e = 0; e < m; e += 1) {
      const [y0, y1] = [mix(top, h + 1, e / m), mix(top, h + 1, (e + 1) / m)];
      const side = (fn) => Array.from({ length: 7 }, (_, g) => { const y = mix(y0, y1, g / 6); return [cx + s * fn(y), y]; });
      put(poly([...side(half), ...side(inner).reverse()]), e % 2 ? RED : GOLD, t(y0));
    }
  }
}

const baldosas = {
  id: 'baldosas', name: 'Mosaico geométrico', description: 'Una baldosa que se repite y se encadena con la siguiente.',
  params: [choice('kind', 'Baldosa', 'arcs', [['arcs', 'Arcos encadenados'], ['quarters', 'Cuartos de círculo'], ['triangles', 'Triángulos'], ['scales', 'Escamas'], ['checks', 'Ajedrez'], ['stars', 'Estrellas de ocho puntas'], ['blocks', 'Cubos']]),
    num('size', 'Tamaño', 12, 3, 60, 0.5, 'mm'), num('line', 'Grosor del dibujo', 0.34, 0.05, 0.9, 0.01, '×', { when: (p) => p.kind === 'arcs' }), num('mess', 'Azar', 1, 0, 1, 0.05, '', { when: (p) => ['arcs', 'quarters', 'triangles'].includes(p.kind) }), ...COLORS('#F2E8D5', '#1F5AA6', '#E0A030'), SEED],
  draw(p, { w, h }) {
    const r = seeded(p.seed * 41 + 9);
    const s = Math.max(p.size, Math.sqrt((w * h) / 5000));
    const [cols, rows] = [Math.max(1, Math.round(w / s)), Math.max(1, Math.round(h / s))];
    const [a, b] = [w / cols, h / rows];
    const q = Math.min(a, b);
    let one = '';
    let two = '';
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const [x, y] = [i * a, j * b];
        const turn = r() < p.mess ? Math.floor(r() * 4) : (i + j) % 4;
        const at = [[x, y], [x + a, y], [x + a, y + b], [x, y + b]];
        const quarter = (k, r0, r1) => band(...at[k], r0, r1, [0.25, 0.5, 0.75, 0][k], [0.5, 0.75, 1, 0.25][k]);
        if (p.kind === 'arcs') { const t = (q * p.line) / 2; for (const k of [turn % 2, (turn % 2) + 2]) one += quarter(k, q / 2 - t, q / 2 + t); }
        else if (p.kind === 'quarters') { one += quarter(turn, 0, q); if ((i + j * 3) % 5 === 0) two += quarter((turn + 2) % 4, 0, q * 0.45); }
        else if (p.kind === 'triangles') { const d = poly([0, 1, 2].map((k) => at[(k + turn) % 4])); if ((i * 7 + j * 3 + turn) % 6 === 0) two += d; else one += d; }
        else if (p.kind === 'checks') { if ((i + j) % 2) one += rect(x, y, a, b); }
        else if (p.kind === 'stars') {
          const [cx, cy] = [x + a / 2, y + b / 2];
          one += poly(Array.from({ length: 16 }, (_, k) => polar(cx, cy, k % 2 ? q * 0.38 : q * 0.5, k / 16)));
          two += poly(Array.from({ length: 8 }, (_, k) => polar(cx, cy, k % 2 ? q * 0.12 : q * 0.24, k / 8)));
        }
      }
    }
    if (p.kind === 'scales') {
      const [m, n] = [Math.round(w / s), Math.ceil(h / (s / 2)) + 1];
      const e = w / m;
      let out = '';
      for (let j = -1; j < n; j += 1) for (let i = -1; i <= m; i += 1) { const [cx, cy] = [(i + (j % 2 ? 1 : 0.5)) * e, j * e * 0.5]; out = [[0.5, p.c2], [0.36, p.c1], [0.2, p.c3]].map(([k, c]) => fillPath(dot(cx, cy, e * k), c)).join('') + out; }
      return fillPath(rect(0, 0, w, h), p.c1) + out;
    }
    if (p.kind === 'blocks') {
      const e = s / 2;
      const v = e * 0.577;
      const d = ['', '', ''];
      for (let j = -1; j * v * 3 < h + s; j += 1) for (let i = -1; i * s < w + s; i += 1) {
        const [x, y] = [i * s + (((j % 2) + 2) % 2 ? e : 0), j * v * 3];
        d[0] += poly([[x, y - v * 2], [x + e, y - v], [x, y], [x - e, y - v]]);
        d[1] += poly([[x - e, y - v], [x, y], [x, y + v * 2], [x - e, y + v]]);
        d[2] += poly([[x + e, y - v], [x, y], [x, y + v * 2], [x + e, y + v]]);
      }
      return fillPath(d[0], p.c1) + fillPath(d[1], p.c2) + fillPath(d[2], p.c3);
    }
    return fillPath(rect(0, 0, w, h), p.c1) + fillPath(one, p.c2) + fillPath(two, p.c3);
  },
};

const ciudad = {
  id: 'ciudad', name: 'Ciudad isométrica', description: 'Bloques en perspectiva. Las alturas pueden ser las duraciones de las canciones.', needs: 'maybe-tracks',
  params: [num('cols', 'Calles a lo ancho', 6, 1, 20, 1), num('rows', 'Calles al fondo', 6, 1, 20, 1), choice('from', 'Altura de los edificios', 'random', [['random', 'Al azar'], ['tracks', 'Duración de las canciones'], ['hand', 'Uno a uno']]),
    { key: 'heights', label: 'Edificios', type: 'cells', value: [], when: (p) => p.from === 'hand' }, num('fill', 'Solares ocupados', 1, 0.1, 1, 0.05, '', { when: (p) => p.from !== 'tracks' }), choice('plan', 'Distribución', 'even', [['even', 'Uniforme'], ['center', 'Más altos en el centro'], ['skyline', 'Más altos al fondo'], ['plaza', 'Alrededor de una plaza']], { when: (p) => p.from === 'random' }),
    num('high', 'Altura máxima', 34, 2, 120, 1, 'mm'), num('low', 'Altura mínima', 4, 0, 60, 0.5, 'mm'), num('gap', 'Ancho de las calles', 0.14, 0, 0.7, 0.02, '×'), num('tilt', 'Inclinación de la vista', 0.5, 0.25, 0.8, 0.01, '', { help: 'Con valores bajos se ve más de frente; con altos, más desde arriba.' }), choice('view', 'Orientación', 0, [[0, 'Norte'], [1, 'Este'], [2, 'Sur'], [3, 'Oeste']]),
    num('scale', 'Tamaño', 1, 0.3, 3, 0.05, '×'), num('dx', 'Posición horizontal', 0, -80, 80, 1, 'mm'), num('dy', 'Posición vertical', 0, -80, 80, 1, 'mm'), choice('tops', 'Edificios', 'flat', [['flat', 'Lisos'], ['steps', 'Escalonados'], ['mixed', 'Variados']]),
    choice('detail', 'Fachadas', 'plain', [['plain', 'Lisas'], ['windows', 'Con ventanas'], ['floors', 'Con plantas']]), color('c1', 'Tejados', '#FFB38A'), color('c2', 'Fachada con sol', '#E8615A'), color('c3', 'Fachada en sombra', '#6D3B6B'), color('c4', 'Ventanas', '#FCE9D8', { when: (p) => p.detail !== 'plain' }), BACK, SEED],
  /** Alturas (mm) de cada solar, por filas; 0: solar vacío. */
  plan(p, tracks) {
    const r = seeded(p.seed * 29 + 3);
    const n = p.cols * p.rows;
    if (p.from === 'tracks') {
      // Sin duración, el edificio mínimo; si no la tiene ninguna, todos iguales.
      const known = tracks.some((t) => t.seconds);
      const secs = tracks.map((t) => (known ? t.seconds : 60));
      const top = Math.max(...secs, 1);
      const least = Math.min(...secs.filter(Boolean), top);
      return Array.from({ length: n }, (_, i) => (secs[i] ? mix(p.low, p.high, top > least ? 0.12 + 0.88 * ((secs[i] - least) / (top - least)) : 0.6) : i < secs.length ? Math.max(1, p.low) : 0));
    }
    return Array.from({ length: n }, (_, i) => {
      const [a, b] = [r(), r()];
      if (p.from === 'hand' && Number.isFinite(p.heights[i])) return p.heights[i];
      if (b > p.fill) return 0;
      const [x, y] = [(i % p.cols) / Math.max(1, p.cols - 1) - 0.5, Math.floor(i / p.cols) / Math.max(1, p.rows - 1)];
      if (p.plan === 'plaza' && Math.hypot(x, y - 0.5) < 0.2) return 0;
      const k = p.plan === 'plaza' ? a * 0.6 + 0.4 * Math.hypot(x, y - 0.5) * 1.4 : p.plan === 'center' ? a * 0.35 + 0.65 * Math.max(0, 1 - Math.hypot(x, y - 0.5) * 1.7) : p.plan === 'skyline' ? a * 0.4 + 0.6 * (1 - y) : a;
      return mix(p.low, p.high, k);
    });
  },
  draw(p, { w, h, tracks }) {
    // Con canciones, la cuadrícula crece hasta que haya un solar para cada una y no le sobran calles.
    if (p.from === 'tracks') { while (p.cols * p.rows < tracks.length) { if (p.cols <= p.rows) p.cols += 1; else p.rows += 1; } p.rows = Math.max(1, Math.ceil(tracks.length / p.cols)); }
    const plan = ciudad.plan(p, tracks);
    const turned = p.view % 2;
    const [N, M] = turned ? [p.rows, p.cols] : [p.cols, p.rows];
    const cell = (i, j) => { let [x, y] = [i, j]; if (p.view === 1) [x, y] = [j, p.rows - 1 - i]; if (p.view === 2) [x, y] = [p.cols - 1 - i, p.rows - 1 - j]; if (p.view === 3) [x, y] = [p.cols - 1 - j, i]; return plan[y * p.cols + x] || 0; };
    const u = (Math.min(w / (N + M), (h * 0.62) / ((N + M) * p.tilt)) * p.scale) || 1;
    const v = u * p.tilt;
    const g = 1 - p.gap;
    const ox = w / 2 + p.dx + ((M - N) * u) / 2;
    const oy = h / 2 + p.dy - ((N + M) * v) / 2 + p.high * 0.35;
    const seam = ' stroke-linejoin="round"';
    const face = (pts, c) => `<path d="${poly(pts)}" fill="${col(c)}" stroke="${col(c)}" stroke-width="0.08"${seam}/>`;
    const q = seeded(p.seed * 17 + 5);
    let out = '';
    for (let s = 0; s <= N + M - 2; s += 1) {
      for (let i = Math.max(0, s - M + 1); i <= Math.min(N - 1, s); i += 1) {
        const z = cell(i, s - i);
        if (z <= 0.01) continue;
        const cx = ox + (i - (s - i)) * u;
        const cy = oy + (s + 1) * v; // centro de la planta
        // Cuerpos del edificio: [de qué altura a qué altura, parte del solar que ocupa].
        const kind = p.tops === 'flat' || z < 9 ? 0 : p.tops === 'steps' ? 1 + Math.floor(q() * 2) : Math.floor(q() * 4);
        const tiers = [[[0, z, 1]], [[0, z * 0.72, 1], [z * 0.72, z, 0.62]], [[0, z * 0.5, 1], [z * 0.5, z * 0.82, 0.72], [z * 0.82, z, 0.42]], [[0, z * 0.86, 1], [z * 0.86, z, 0.8]]][kind];
        for (const [z0, z1, part] of tiers) {
          const [a, b] = [u * g * part, v * g * part];
          const [y, foot] = [cy - z1, cy - z0];
          out += face([[cx - a, y], [cx, y + b], [cx, foot + b], [cx - a, foot]], p.c2) + face([[cx + a, y], [cx, y + b], [cx, foot + b], [cx + a, foot]], p.c3) + face([[cx, y - b], [cx + a, y], [cx, y + b], [cx - a, y]], p.c1);
          const tall = z1 - z0;
          if (p.detail === 'plain' || a <= 1.6 || tall < 3) continue;
          const floors = Math.max(1, Math.floor(tall / 2.6));
          let d = '';
          for (let k = 0; k < floors; k += 1) {
            const t = ((k + 0.5) / floors) * tall;
            const half = (tall / floors) * (p.detail === 'floors' ? 0.09 : 0.26);
            for (const side of [-1, 1]) {
              for (const [q0, q1] of p.detail === 'floors' ? [[0.04, 0.96]] : [[0.14, 0.42], [0.58, 0.86]]) {
                const pt = (e, dy) => [cx + side * a * (1 - e), y + b * e + t + dy];
                d += poly([pt(q0, -half), pt(q1, -half), pt(q1, half), pt(q0, half)]);
              }
            }
          }
          out += fillPath(d, p.c4);
        }
      }
    }
    return out;
  },
};

const radial = {
  id: 'radial', name: 'Patrón radial', description: 'Una figura que se repite alrededor de un centro.',
  params: [choice('kind', 'Figura', 'petals', [['petals', 'Pétalos'], ['rays', 'Rayos'], ['dots', 'Puntos'], ['blades', 'Aspas'], ['rings', 'Coronas partidas'], ['spiral', 'Espiral de puntos']]), num('count', 'Repeticiones', 16, 3, 120, 1), num('rings', 'Coronas', 4, 1, 14, 1),
    num('inner', 'Hueco central', 0.18, 0, 0.9, 0.01, '×'), num('outer', 'Radio', 1, 0.2, 2, 0.02, '×'), num('thick', 'Relleno', 0.6, 0.05, 1, 0.01, '×'), num('turn', 'Giro', 0, 0, 360, 1, '°'), num('twist', 'Giro entre coronas', 0.5, 0, 1, 0.05), num('cx', 'Centro horizontal', 50, -20, 120, 1, '%'), num('cy', 'Centro vertical', 50, -20, 120, 1, '%'),
    ...COLORS('#E4572E', '#1F4E9C', '#F3C64B'), BACK],
  draw(p, { w, h }) {
    const [cx, cy] = [(p.cx * w) / 100, (p.cy * h) / 100];
    const R = (Math.min(w, h) / 2) * p.outer;
    const r0 = R * p.inner;
    const pal = list(p, 3);
    const d = ['', '', ''];
    if (p.kind === 'spiral') {
      const n = p.count * p.rings * 4;
      for (let i = 0; i < n; i += 1) { const t = Math.sqrt((i + 0.5) / n); if (t >= p.inner) d[i % 3] += dot(...polar(cx, cy, R * t, i * 0.381966 + p.turn / 360), (R / Math.sqrt(n)) * 0.86 * p.thick * mix(0.55, 1, t)); }
      return d.map((x, i) => fillPath(x, pal[i])).join('');
    }
    const deep = (R - r0) / p.rings;
    let out = '';
    for (let k = p.rings - 1; k >= 0; k -= 1) {
      const [a, b] = [r0 + k * deep, r0 + (k + 1) * deep];
      let q = '';
      for (let i = 0; i < p.count; i += 1) {
        const t = (i + k * p.twist) / p.count + p.turn / 360;
        const half = (0.5 / p.count) * p.thick;
        if (p.kind === 'rays') q += poly([polar(cx, cy, a, t - half * 0.5), polar(cx, cy, b, t - half), polar(cx, cy, b, t + half), polar(cx, cy, a, t + half * 0.5)]);
        else if (p.kind === 'dots') q += dot(...polar(cx, cy, (a + b) / 2, t), Math.min(deep / 2, (TAU * (a + b) * 0.25) / p.count) * p.thick);
        else if (p.kind === 'rings') q += band(cx, cy, a + (deep * (1 - p.thick)) / 2, b - (deep * (1 - p.thick)) / 2, t, t + 0.72 / p.count);
        else if (p.kind === 'blades') { const [m, n, o] = [polar(cx, cy, a, t), polar(cx, cy, b, t + half * 2), polar(cx, cy, b, t)]; q += `M${m.map(f).join(' ')}Q${polar(cx, cy, mix(a, b, 0.6), t - half).map(f).join(' ')} ${o.map(f).join(' ')}A${f(b)} ${f(b)} 0 0 1 ${n.map(f).join(' ')}Q${polar(cx, cy, mix(a, b, 0.5), t + half * 0.6).map(f).join(' ')} ${m.map(f).join(' ')}Z`; }
        else { const [m, n] = [polar(cx, cy, a, t), polar(cx, cy, b, t)]; const c = (s) => polar(cx, cy, mix(a, b, 0.55), t + s * half * 2).map(f).join(' '); q += `M${m.map(f).join(' ')}Q${c(-1)} ${n.map(f).join(' ')}Q${c(1)} ${m.map(f).join(' ')}Z`; }
      }
      out += fillPath(q, pal[k % 3]);
    }
    return out;
  },
};

const corrientes = {
  id: 'corrientes', name: 'Corrientes', description: 'Cientos de trazos que siguen la misma corriente.',
  params: [num('dense', 'Densidad', 1, 0.2, 3, 0.1, '×'), num('len', 'Largo del trazo', 24, 4, 100, 1, 'mm'), num('swirl', 'Remolinos', 1.4, 0.1, 4, 0.1), num('zoom', 'Tamaño de la corriente', 46, 10, 150, 1, 'mm'), num('stroke', 'Grosor', 0.7, 0.15, 5, 0.05, 'mm'), ...COLORS('#F2AA4C', '#E85D75', '#4FB3BF'), BACK, SEED],
  draw(p, { w, h }) {
    const at = noise(p.seed * 19 + 2);
    const r = seeded(p.seed * 19 + 5);
    const d = ['', '', ''];
    const n = clamp(Math.round(((w * h) / 15) * p.dense), 10, 3000);
    for (let i = 0; i < n; i += 1) {
      let [x, y] = [r() * (w + 20) - 10, r() * (h + 20) - 10];
      const tone = clamp(Math.floor(at(x / 50 + 9, y / 50) * 3.6 - 0.1), 0, 2);
      const pts = [[x, y]];
      for (let k = 0; k < p.len / 2; k += 1) { const a = at(x / p.zoom, y / p.zoom) * TAU * p.swirl; x += Math.cos(a) * 2; y += Math.sin(a) * 2; pts.push([x, y]); }
      d[tone] += line(pts);
    }
    return d.map((x, i) => strokePath(x, [p.c1, p.c2, p.c3][i], p.stroke, CAP)).join('');
  },
};

const grano = {
  id: 'grano', name: 'Grano', description: 'Motas de tinta sueltas, como en una fotocopia.', group: 'texture',
  params: [num('dense', 'Cantidad', 0.5, 0.02, 1, 0.02), num('size', 'Tamaño de la mota', 0.28, 0.1, 2, 0.02, 'mm'), num('spread', 'Diferencia de tamaños', 0.6, 0, 1, 0.05), flag('patchy', 'A rodales', true), color('c1', 'Color', '#1A1A1A'), BACK, SEED],
  draw(p, { w, h }) {
    const r = seeded(p.seed * 61 + 1);
    const at = noise(p.seed + 77);
    const n = Math.min(12000, Math.round((w * h * p.dense * 0.5) / Math.max(0.3, p.size)));
    let d = '';
    for (let i = 0; i < n; i += 1) { const [x, y, s] = [r() * w, r() * h, p.size * (1 - p.spread * r())]; if (p.patchy && at(x / 22, y / 22) < r() * 0.9) continue; d += rect(x, y, s, s * (0.6 + r() * 0.8)); }
    return fillPath(d, p.c1);
  },
};
const desgaste = {
  id: 'desgaste', name: 'Desgaste', description: 'Rozaduras y arañazos de un papel muy usado.', group: 'texture', thumbBack: '#3A3A3A',
  params: [num('scratches', 'Arañazos', 40, 0, 300, 5), num('blots', 'Calvas', 60, 0, 400, 5), num('edges', 'Bordes gastados', 0.5, 0, 1, 0.05), num('stroke', 'Grosor', 0.2, 0.12, 1, 0.02, 'mm'), color('c1', 'Color', '#FFFFFF'), SEED],
  draw(p, { w, h }) {
    const r = seeded(p.seed * 83 + 4);
    let s = '';
    let b = '';
    for (let i = 0; i < p.scratches; i += 1) { const [x, y, a, l] = [r() * w, r() * h, r() * 0.9 - 0.2 + (r() < 0.3 ? 1.4 : 0), 3 + r() * r() * 40]; s += line([[x, y], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + r() - 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); }
    const blot = (x, y, q) => poly(Array.from({ length: 7 }, (_, k) => polar(x, y, q * (0.45 + r() * 0.75), k / 7)));
    for (let i = 0; i < p.blots; i += 1) b += blot(r() * w, r() * h, 0.15 + r() ** 4 * 2.2);
    const n = Math.round(p.edges * (w + h) * 1.4);
    for (let i = 0; i < n; i += 1) { const t = r(); const o = r() * r() * 2; const q = 0.2 + r() * r() * 1.6; b += r() < w / (w + h) ? blot(t * w, r() < 0.5 ? o : h - o, q) : blot(r() < 0.5 ? o : w - o, t * h, q); }
    return fillPath(b, p.c1) + strokePath(s, p.c1, p.stroke, ' stroke-linecap="round"');
  },
};
const papel = {
  id: 'papel', name: 'Papel', description: 'Fibras y pliegues de un papel sin tratar.', group: 'texture',
  params: [num('fibers', 'Fibras', 260, 0, 1500, 10), num('len', 'Largo de la fibra', 3, 0.5, 14, 0.5, 'mm'), num('folds', 'Pliegues', 0, 0, 6, 1), num('stroke', 'Grosor', 0.16, 0.12, 0.8, 0.02, 'mm'), color('c1', 'Fibra oscura', '#B9A98A'), color('c2', 'Fibra clara', '#FFFDF6'), { ...BACK, value: '#EFE6D2' }, SEED],
  draw(p, { w, h }) {
    const r = seeded(p.seed * 47 + 8);
    const d = ['', ''];
    for (let i = 0; i < p.fibers; i += 1) { const [x, y, a, l] = [r() * w, r() * h, r() * TAU, p.len * (0.4 + r() * 0.8)]; const b = a + (r() - 0.5) * 2; d[i % 2] += `M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.5)} ${f(Math.sin(a) * l * 0.5)} ${f(Math.cos(a) * l * 0.5 + Math.cos(b) * l * 0.5)} ${f(Math.sin(a) * l * 0.5 + Math.sin(b) * l * 0.5)}`; }
    let folds = '';
    for (let i = 1; i <= p.folds; i += 1) { const x = (w * i) / (p.folds + 1); folds += strokePath(line([[x, 0], [x + 0.2, h]]), p.c1, 0.25) + strokePath(line([[x + 0.3, 0], [x + 0.5, h]]), p.c2, 0.3); }
    return strokePath(d[0], p.c1, p.stroke) + strokePath(d[1], p.c2, p.stroke) + folds;
  },
};

const SEA = [['classic', 'Clásico', ' .:-+*xo%08@'], ['strokes', 'Trazos', ' .-~/|+X#'], ['binary', 'Ceros y unos', ' 01'], ['letters', 'Letras', ' ilcoaeOQM']];
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const marea = {
  id: 'marea', name: 'Olas de letras', description: 'Una costa vista desde el aire, escrita con letras.',
  params: [choice('set', 'Juego de caracteres', 'classic', SEA.map(([id, name]) => [id, name])), num('size', 'Tamaño de letra', 1.6, 1.2, 8, 0.1, 'mm'), num('shore', 'Orilla', 50, 0, 100, 1, '%'), num('moment', 'Momento de la ola', 0.55, 0.2, 1.15, 0.01, '', { help: 'Al principio la ola llega; en medio, rompe; al final, la espuma se deshace.' }),
    num('foam', 'Cantidad de espuma', 1, 0, 2, 0.05, '×'), num('bend', 'Curvatura', 1, 0, 2.5, 0.05, '×'), num('angle', 'Ángulo', 50, 0, 355, 5, '°'), { key: 'font', label: 'Tipografía', type: 'font', value: 'JetBrains Mono' },
    color('deep', 'Agua', '#23607F'), color('mid', 'Olas', '#3CC2A8'), color('white', 'Espuma', '#EAF4F1'), color('sand', 'Arena', '#8A5226'), color('gold', 'Brillos de la arena', '#F2C45C'), { ...BACK, value: '#04090D' }, SEED],
  draw(p, { w, h }) {
    // La misma cuenta que el tema Tide (waves.js), parada en un momento.
    const chars = [...SEA.find(([id]) => id === p.set)[2]];
    const [cols, rows] = [clamp(Math.floor(w / (p.size * 0.6)), 2, 200), clamp(Math.floor(h / p.size), 2, 130)];
    const [sx, sy] = [w / cols, h / rows];
    const r = seeded(p.seed * 83 + 19);
    const at = noise(p.seed * 7 + 5);
    const cloud = (x, y) => at(x, y) * 0.55 + at(x * 2.1 + 7.3, y * 2.1 + 7.3) * 0.3 + at(x * 4.3 + 1.7, y * 4.3 + 1.7) * 0.15;
    const a = (p.angle * Math.PI) / 180;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const reach = (Math.abs(ca) * w + Math.abs(sa) * h) / 2;
    const U = 45; // milímetros por unidad del dibujo
    const off0 = r() * 40;
    let out = '';
    for (let j = 0; j < rows; j += 1) {
      const runs = new Map();
      for (let i = 0; i < cols; i += 1) {
        const [x, y] = [(i + 0.5) * sx - w / 2, (j + 0.5) * sy - h / 2];
        const n = r();
        const l = (y * ca - x * sa) / U + off0;
        const s = (x * ca + y * sa + (1 - p.shore / 50) * reach) / U + p.bend * (0.26 * Math.sin(l * 1.2) + 0.62 * (at(l * 1.5, 3) - 0.5) + 0.24 * (at(l * 4.2, 9) - 0.5));
        let foam = 0;
        const now = clamp(p.moment + 0.1 * Math.sin(l * 0.9), 0, 1.25);
        const shore = 0.36 * (now < 0.5 ? step(0.2, 0.5, now) : 1 - step(0.5, 1.25, now)) - 0.16;
        for (const age of [now, now + 1]) {
          const front = mix(-1.25, shore, step(0, 0.45, age));
          const back = front - s;
          const full = (1 - back / (0.16 + 0.95 * step(0.2, 1.1, age))) * step(0.04, 0.3, age) * step(0, 0.75, 1.55 - age) * p.foam;
          if (back < 0 || full < 0.02) continue;
          const [gx, gy] = [l * 3.1 + age * 2, (s - front * 0.75) * 3.1 + (age === now ? 0 : 5.7)];
          const lace = 1 - Math.abs(2 * cloud(gx + 0.9 * at(gx * 0.8, gy * 0.8), gy + 0.9 * at(gx * 0.8 + 11, gy * 0.8 + 11)) - 1) * 2.6;
          foam = Math.max(foam, step(0.12, 0.62, full + (lace - 0.55) * mix(0.35, 1.5, step(0.25, 1, age))));
        }
        const d = s - shore;
        let [t, tint] = [0, p.sand];
        if (d < 0) {
          if (p.foam) foam = Math.max(foam, Math.exp(d * 16) * (0.5 + 0.4 * n));
          const swell = at(l * 1.3 + 4 + 0.5 * at(x / 9, y / 9), s * 5.5) ** 2.5 * 1.5;
          const near = Math.exp(d * 1.3);
          t = Math.max(foam * (0.72 + 0.3 * n), 0.1 + 0.5 * swell * mix(0.45, 1.15, near));
          const sea = mixColor(p.bg || p.deep, near * 1.2 + swell * 0.3 > 0.8 ? p.mid : p.deep, clamp(Math.round((0.3 + swell * 1.2 + near * 0.35) * 5) / 5, 0.2, 1));
          tint = foam > 0.52 ? p.white : foam > 0.2 ? p.mid : sea;
        } else if (n > 0.965) [t, tint] = [0.5, p.gold];
        else if (r() < 0.42 * p.foam * Math.exp(-d * 6)) [t, tint] = [0.3 + 0.25 * n, p.white];
        else t = n < 0.5 * step(0, 2.6, d) ? 0 : 0.1 + 0.12 * n;
        const c = chars[clamp(Math.floor(t * chars.length), 0, chars.length - 1)];
        if (c === ' ') continue;
        if (!runs.has(tint)) runs.set(tint, { xs: [], t: '' });
        const q = runs.get(tint);
        q.xs.push(f((i + 0.5) * sx));
        q.t += c;
      }
      for (const [c, q] of runs) out += `<text x="${q.xs.join(' ')}" y="${f((j + 0.78) * sy)}" fill="${col(c)}">${esc(q.t)}</text>`;
    }
    return `<g font-family="${esc(fontStack(p.font))}" font-weight="500" font-size="${f(p.size)}" text-anchor="middle">${out}</g>`;
  },
};

export default [marea, moare, ondas, rayas, espiro, relieve, vidriera, baldosas, ciudad, radial, corrientes, grano, desgaste, papel].map((g) => ({ group: 'math', ...g }));
