// Generadores matemáticos y geométricos: el dibujo sale sólo de sus números.
import { TAU, f, clamp, mix, col, mixColor, poly, line, dot, rect, band, polar, fillPath, strokePath, spin, noise, cells, seeded, num, color, choice, flag, BACK, SEED } from './kit.js';

const CAP = ' stroke-linecap="round" stroke-linejoin="round"';
const COLORS = (...v) => v.map((c, i) => color(`c${i + 1}`, `Color ${i + 1}`, c));
const list = (p, n) => Array.from({ length: n }, (_, i) => p[`c${i + 1}`]);

const moare = {
  id: 'moare', name: 'Moaré', description: 'Dos tramas casi iguales que al cruzarse dibujan una tercera.',
  params: [choice('kind', 'Patrón', 'circles', [['circles', 'Círculos'], ['lines', 'Líneas'], ['rays', 'Rayos'], ['waves', 'Ondas'], ['squares', 'Cuadrados']]),
    num('size', 'Separación', 1.7, 0.7, 6, 0.05, 'mm', { help: 'Con menos separación, el patrón es más denso.' }), num('stroke', 'Grosor de línea', 0.75, 0.2, 3, 0.05, 'mm'),
    num('freq', 'Diferencia de frecuencia', 0, -30, 30, 0.5, '%', { help: 'Cuánto más abierta o cerrada es la segunda trama.' }), num('angle', 'Ángulo entre tramas', 0, -45, 45, 0.5, '°'), num('turn', 'Giro del conjunto', 0, 0, 360, 1, '°'),
    num('dx', 'Desplazamiento horizontal', 14, -80, 80, 0.5, 'mm'), num('dy', 'Desplazamiento vertical', 6, -80, 80, 0.5, 'mm'),
    num('bend', 'Deformación', 0, 0, 12, 0.1, 'mm'), num('bends', 'Ondas de la deformación', 3, 1, 12, 1, '', { when: (p) => p.bend > 0 }),
    color('c1', 'Trama 1', '#111111'), color('c2', 'Trama 2', '#111111'), BACK],
  draw(p, { w, h }) {
    const R = Math.hypot(w, h) * 0.5 + Math.hypot(p.dx, p.dy) / 2 + p.bend + 2;
    // Entre línea y línea queda siempre hueco para que la impresora no lo cierre.
    const stroke = Math.min(p.stroke, p.size * 0.72);
    const set = (k, c) => {
      const s = p.size * (1 + (k ? p.freq / 100 : 0));
      const n = Math.ceil(R / s);
      const warp = (r, a) => r + p.bend * Math.sin(a * TAU * p.bends + r * 0.06);
      const side = (v, u) => v + p.bend * Math.sin((u / R) * Math.PI * p.bends);
      let d = '';
      if (p.kind === 'circles') {
        for (let i = 1; i <= n; i += 1) d += p.bend ? poly(Array.from({ length: 120 }, (_, q) => polar(0, 0, warp(i * s, q / 120), q / 120))) : dot(0, 0, i * s);
      } else if (p.kind === 'squares') {
        for (let i = 1; i <= n; i += 1) { const r = i * s; d += p.bend ? poly([[-1, -1, 1, 0], [1, -1, 0, 1], [1, 1, -1, 0], [-1, 1, 0, -1]].flatMap(([x, y, ux, uy]) => Array.from({ length: 24 }, (_, q) => { const t = (q / 24) * 2 * r; const o = p.bend * Math.sin((q / 24) * TAU * p.bends); return [x * r + ux * t + uy * o, y * r + uy * t - ux * o]; }))) : rect(-r, -r, 2 * r, 2 * r); }
      } else if (p.kind === 'rays') {
        const m = clamp(Math.round((TAU * R * 0.35) / s), 12, 360);
        for (let i = 0; i < m; i += 1) d += line(Array.from({ length: p.bend ? 40 : 2 }, (_, q) => { const t = p.bend ? q / 39 : q; return polar(0, 0, mix((m * s) / TAU / 2.5, R, t), i / m + (p.bend / R) * Math.sin(t * Math.PI * p.bends) * 0.3); }));
      } else {
        const wave = p.kind === 'waves';
        const steps = p.bend || wave ? 90 : 1;
        for (let i = -n; i <= n; i += 1) d += line(Array.from({ length: steps + 1 }, (_, q) => { const u = mix(-R, R, q / steps); return [u, side(i * s, u) + (wave ? s * 1.6 * Math.sin((u / R) * 14) : 0)]; }));
      }
      const [x, y] = [w / 2 + (k ? 0.5 : -0.5) * p.dx, h / 2 + (k ? 0.5 : -0.5) * p.dy];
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
  params: [choice('kind', 'Trazado', 'rose', [['rose', 'Rosetón'], ['diamonds', 'Rombos'], ['fans', 'Abanicos'], ['free', 'Cristales libres']]), num('size', 'Tamaño de los cristales', 14, 5, 50, 0.5, 'mm'), num('petals', 'Pétalos', 12, 5, 24, 1, '', { when: (p) => p.kind === 'rose' }),
    num('cx', 'Centro horizontal', 50, -20, 120, 1, '%', { when: (p) => p.kind === 'rose' }), num('cy', 'Centro vertical', 50, -20, 120, 1, '%', { when: (p) => p.kind === 'rose' }), num('lead', 'Grosor del plomo', 0.9, 0.2, 4, 0.05, 'mm'), num('vary', 'Variación del tono', 0.25, 0, 0.6, 0.05), choice('spread', 'Reparto del color', 'order', [['order', 'Ordenado'], ['random', 'Al azar'], ['fade', 'De un color a otro']]),
    color('leadInk', 'Plomo', '#1E1B18'), ...COLORS('#1B4B8F', '#B3202C', '#E2A72E', '#2C7A5B', '#F1E3C4'), SEED],
  draw(p, { w, h }) {
    const r = seeded(p.seed * 37 + 1);
    const pal = list(p, 5);
    const out = [];
    const reach = Math.hypot(Math.max(p.cx, 100 - p.cx) * w, Math.max(p.cy, 100 - p.cy) * h) / 100;
    // `t`: sitio del cristal de 0 a 1, para el reparto de un color a otro.
    const put = (d, k, t) => {
      const c = p.spread === 'random' ? pal[Math.floor(r() * 5)] : p.spread === 'fade' ? mixColor(pal[Math.min(3, Math.floor(clamp(t, 0, 0.999) * 4))], pal[Math.min(4, Math.floor(clamp(t, 0, 0.999) * 4) + 1)], (clamp(t, 0, 0.999) * 4) % 1) : pal[((k % 5) + 5) % 5];
      const v = (r() - 0.5) * 2 * p.vary;
      out.push(`<path d="${d}" fill="${v > 0 ? mixColor(c, '#FFFFFF', v * 0.7) : mixColor(c, '#000000', -v)}"/>`);
    };
    if (p.kind === 'free') {
      const n = clamp(Math.round((w * h) / (p.size * p.size)), 4, 260);
      cells(Array.from({ length: n }, () => [r() * w, r() * h]), w, h, 2).forEach((c, i) => { if (c.length) put(poly(c), i, c[0][1] / h); });
    } else if (p.kind === 'diamonds') {
      const [a, b] = [p.size * 0.5, p.size * 0.8];
      for (let j = -1; j * b < h + b; j += 1) for (let i = -1; i * a * 2 < w + a * 2; i += 1) { const x = i * a * 2 + (j % 2 ? a : 0); const y = j * b; put(poly([[x, y - b], [x + a, y], [x, y + b], [x - a, y]]), Math.floor((i + Math.floor(j / 2)) / 1) + (j % 2 ? 2 : 0), y / h); }
    } else if (p.kind === 'fans') {
      const s = p.size;
      for (let j = 0; (j - 2) * s * 0.5 < h; j += 1) {
        for (let i = -1; i * s < w + s; i += 1) {
          const [x, y] = [i * s + (j % 2 ? s / 2 : 0), j * s * 0.5];
          for (let q = 3; q > 0; q -= 1) put(dot(x, y, (s * 0.5 * q) / 3), j + q, y / h);
        }
      }
    } else {
      // Rosetón: coronas de pétalos, cada una con sus arcos apoyados en la anterior.
      const [cx, cy] = [(p.cx * w) / 100, (p.cy * h) / 100];
      put(rect(-1, -1, w + 2, h + 2), 0, 1);
      const rings = [];
      for (let q = p.size * 0.7, k = 0; q < reach * 1.05 && k < 14; k += 1) { rings.push(q); q += p.size * (1 + k * 0.12); }
      for (let k = rings.length - 1; k >= 0; k -= 1) {
        const [r0, r1] = [rings[k], rings[k + 1] || rings[k] + p.size * 1.6];
        const n = p.petals * (k > 4 ? 2 : 1);
        const off = k % 2 ? 0.5 / n : 0;
        for (let i = 0; i < n; i += 1) {
          const [a0, a1] = [i / n + off, (i + 1) / n + off];
          put(band(cx, cy, r0, r1, a0, a1), k + (i % 2) * 2, r1 / reach);
          // Pétalo: dos arcos que salen de la corona y se cierran en punta.
          const m = (a0 + a1) / 2;
          const [b0, b1, tip] = [polar(cx, cy, r0, a0), polar(cx, cy, r0, a1), polar(cx, cy, mix(r0, r1, 0.94), m)];
          const lean = (r1 - r0) * 1.02;
          if (k % 3 !== 2) put(`M${b0.map(f).join(' ')}A${f(lean)} ${f(lean)} 0 0 1 ${tip.map(f).join(' ')}A${f(lean)} ${f(lean)} 0 0 1 ${b1.map(f).join(' ')}Z`, k + 3 + (i % 2), (r0 / reach) * 0.9);
          else { const c = polar(cx, cy, (r0 + r1) / 2, m); put(dot(...c, Math.min((r1 - r0) * 0.36, (TAU * r0 * (a1 - a0)) * 0.36)), k + 1 + i, r0 / reach); }
        }
      }
      for (let i = 0; i < p.petals; i += 1) put(band(cx, cy, rings[0] * 0.42, rings[0], i / p.petals, (i + 1) / p.petals), i % 2 ? 2 : 1, 0.1);
      put(dot(cx, cy, rings[0] * 0.42), 2, 0);
    }
    return `<g stroke="${col(p.leadInk)}" stroke-width="${f(p.lead)}" stroke-linejoin="round">${out.join('')}</g>`;
  },
};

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
    { key: 'heights', label: 'Edificios', type: 'cells', value: [], when: (p) => p.from === 'hand' }, num('fill', 'Solares ocupados', 1, 0.1, 1, 0.05, '', { when: (p) => p.from !== 'tracks' }), choice('plan', 'Distribución', 'even', [['even', 'Uniforme'], ['center', 'Más altos en el centro'], ['skyline', 'Más altos al fondo']], { when: (p) => p.from === 'random' }),
    num('high', 'Altura máxima', 34, 2, 120, 1, 'mm'), num('low', 'Altura mínima', 4, 0, 60, 0.5, 'mm'), num('gap', 'Ancho de las calles', 0.14, 0, 0.7, 0.02, '×'), num('tilt', 'Inclinación de la vista', 0.5, 0.25, 0.8, 0.01, '', { help: 'Con valores bajos se ve más de frente; con altos, más desde arriba.' }), choice('view', 'Orientación', 0, [[0, 'Norte'], [1, 'Este'], [2, 'Sur'], [3, 'Oeste']]),
    num('scale', 'Tamaño', 1, 0.3, 3, 0.05, '×'), num('dx', 'Posición horizontal', 0, -80, 80, 1, 'mm'), num('dy', 'Posición vertical', 0, -80, 80, 1, 'mm'),
    choice('detail', 'Fachadas', 'plain', [['plain', 'Lisas'], ['windows', 'Con ventanas'], ['floors', 'Con plantas']]), color('c1', 'Tejados', '#FFB38A'), color('c2', 'Fachada con sol', '#E8615A'), color('c3', 'Fachada en sombra', '#6D3B6B'), color('c4', 'Ventanas', '#FCE9D8', { when: (p) => p.detail !== 'plain' }), BACK, SEED],
  /** Alturas (mm) de cada solar, por filas; 0: solar vacío. */
  plan(p, tracks) {
    const r = seeded(p.seed * 29 + 3);
    const n = p.cols * p.rows;
    if (p.from === 'tracks') {
      const secs = tracks.map((t) => t.seconds);
      const top = Math.max(...secs, 1);
      const least = Math.min(...secs.filter(Boolean), top);
      return Array.from({ length: n }, (_, i) => (secs[i] ? mix(p.low, p.high, top > least ? 0.12 + 0.88 * ((secs[i] - least) / (top - least)) : 1) : 0));
    }
    return Array.from({ length: n }, (_, i) => {
      const [a, b] = [r(), r()];
      if (p.from === 'hand' && Number.isFinite(p.heights[i])) return p.heights[i];
      if (b > p.fill) return 0;
      const [x, y] = [(i % p.cols) / Math.max(1, p.cols - 1) - 0.5, Math.floor(i / p.cols) / Math.max(1, p.rows - 1)];
      const k = p.plan === 'center' ? a * 0.35 + 0.65 * Math.max(0, 1 - Math.hypot(x, y - 0.5) * 1.7) : p.plan === 'skyline' ? a * 0.4 + 0.6 * (1 - y) : a;
      return mix(p.low, p.high, k);
    });
  },
  draw(p, { w, h, tracks }) {
    // Con canciones, la cuadrícula crece hasta que haya un solar para cada una.
    if (p.from === 'tracks') { while (p.cols * p.rows < tracks.length) { if (p.cols <= p.rows) p.cols += 1; else p.rows += 1; } }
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
    let out = '';
    for (let s = 0; s <= N + M - 2; s += 1) {
      for (let i = Math.max(0, s - M + 1); i <= Math.min(N - 1, s); i += 1) {
        const z = cell(i, s - i);
        if (z <= 0.01) continue;
        const cx = ox + (i - (s - i)) * u;
        const cy = oy + (s + 1) * v; // centro de la planta
        const [a, b] = [u * g, v * g];
        const y = cy - z;
        out += face([[cx - a, y], [cx, y + b], [cx, cy + b], [cx - a, cy]], p.c2) + face([[cx + a, y], [cx, y + b], [cx, cy + b], [cx + a, cy]], p.c3) + face([[cx, y - b], [cx + a, y], [cx, y + b], [cx - a, y]], p.c1);
        if (p.detail !== 'plain' && a > 1.6 && z > 3) {
          const floors = Math.max(1, Math.floor(z / 2.6));
          let d = '';
          for (let k = 0; k < floors; k += 1) {
            const t = ((k + 0.5) / floors) * z;
            const tall = (z / floors) * (p.detail === 'floors' ? 0.09 : 0.26);
            for (const side of [-1, 1]) {
              for (const [q0, q1] of p.detail === 'floors' ? [[0.04, 0.96]] : [[0.14, 0.42], [0.58, 0.86]]) {
                const pt = (q, dy) => [cx + side * a * (1 - q), y + b * q + t + dy];
                d += poly([pt(q0, -tall), pt(q1, -tall), pt(q1, tall), pt(q0, tall)]);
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

export default [moare, ondas, rayas, espiro, relieve, vidriera, baldosas, ciudad, radial, corrientes, grano, desgaste, papel].map((g) => ({ group: 'math', ...g }));
