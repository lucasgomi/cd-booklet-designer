// Más generadores a partir de una foto: tramados de píxel, líneas que se deforman, puntos,
// letras y señal de vídeo. Los que trabajan píxel a píxel son `raster` (devuelven la imagen).
import { f, TAU, clamp, mix, esc, rgbOf, noise, line, poly, dot, rect, fillPath, strokePath, seeded, num, color, choice, flag, BACK, SEED } from './kit.js';
import { colours, ramp, rampOf, saturate, nearest, tinter } from './colours.js';
import { fontStack } from '../dom.js';

const ROUND = ' stroke-linecap="round" stroke-linejoin="round"';
const at = (g, w, h, x, y) => [clamp(Math.floor((x / w) * g.cols), 0, g.cols - 1), clamp(Math.floor((y / h) * g.rows), 0, g.rows - 1)];
/** Lee entre celdas, para que las líneas no salgan a escalones. */
const smooth = (g, w, h) => (x, y) => {
  const [u, v] = [clamp((x / w) * g.cols - 0.5, 0, g.cols - 1), clamp((y / h) * g.rows - 0.5, 0, g.rows - 1)];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [i1, j1] = [Math.min(g.cols - 1, i + 1), Math.min(g.rows - 1, j + 1)];
  return mix(mix(g.lum(i, j), g.lum(i1, j), u - i), mix(g.lum(i, j1), g.lum(i1, j1), u - i), v - j);
};
/** Junta trazados por color. */
const bag = () => { const m = new Map(); return { add: (c, d) => m.set(c, (m.get(c) || '') + d), each: (fn) => [...m].map(([c, d]) => fn(d, c)).join('') }; };

/** Matriz de Bayer de lado n (potencia de 2), de 0 a 1. */
function bayer(n) {
  let m = [[0]];
  while (m.length < n) {
    const k = m.length;
    m = Array.from({ length: k * 2 }, (_, y) => Array.from({ length: k * 2 }, (_, x) => m[y % k][x % k] * 4 + [[0, 2], [3, 1]][y < k ? 0 : 1][x < k ? 0 : 1]));
  }
  return m.map((row) => row.map((v) => (v + 0.5) / (n * n)));
}

// ---------------------------------------------------------------- píxel a píxel

/** Cuadrícula de píxeles de `size` mm y los puntos de imagen que ocupa cada uno. */
const lattice = (size, w, h) => { const [cols, rows] = [Math.max(2, Math.round(w / size)), Math.max(2, Math.round(h / size))]; return { cols, rows, k: Math.max(1, Math.round((12 * w) / cols)) }; };
/** Amplía la cuadrícula a bloques limpios. rgbAt(i, j) → [r, g, b] o null (transparente). */
function blocks({ cols, rows, k }, rgbAt) {
  const [W, H] = [cols * k, rows * k];
  const data = new Uint8ClampedArray(W * H * 4);
  const all = new Uint32Array(data.buffer);
  for (let j = 0; j < rows; j += 1) {
    const top = j * k * W;
    for (let i = 0; i < cols; i += 1) {
      const c = rgbAt(i, j);
      if (!c) continue;
      const o = (top + i * k) * 4;
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
      all.fill(all[top + i * k], top + i * k, top + i * k + k);
    }
    for (let q = 1; q < k; q += 1) all.copyWithin(top + q * W, top, top + W);
  }
  return { data, w: W, h: H };
}

const SPREAD = { // hacia dónde se reparte el error: [dx, dy, parte]
  floyd: [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]],
  atkinson: [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]].map(([x, y]) => [x, y, 1 / 8]),
  jarvis: [[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]].map(([x, y, v]) => [x, y, v / 48]),
};
const tramado = {
  id: 'tramado', name: 'Tramado de píxeles', description: 'La foto, con muy pocos colores mezclados píxel a píxel.', raster: true,
  params: [choice('method', 'Método', 'atkinson', [['floyd', 'Floyd-Steinberg'], ['atkinson', 'Atkinson'], ['jarvis', 'Jarvis'], ['bayer4', 'Rejilla de 4 × 4'], ['bayer8', 'Rejilla de 8 × 8'], ['lines', 'Líneas'], ['noise', 'Azar']]),
    num('size', 'Tamaño del píxel', 0.6, 0.25, 4, 0.05, 'mm'), num('force', 'Intensidad del tramado', 1, 0, 1, 0.05, '×'), num('levels', 'Tonos por color', 2, 2, 6, 1, '', { when: (p) => p.paint === 'photo' }),
    ...colours('one'), BACK, { ...SEED, when: (p) => p.method === 'noise' }],
  paint(p, { g, w, h }) {
    const box = lattice(p.size, w, h);
    const { cols, rows } = box;
    const s = g(cols, rows);
    const toned = p.paint === 'one' || (p.paint === 'palette' && p.by !== 'near');
    const n = toned ? 1 : 3;
    const list = p.paint === 'one' ? [rgbOf(p.ink), null] : p.paint === 'palette' ? ramp(p) : null;
    const steps = (toned ? list.length : p.levels) - 1;
    const v = new Float32Array(cols * rows * n);
    for (let j = 0, o = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1, o += n) { if (toned) v[o] = s.lum(i, j); else saturate(s.rgb(i, j), p.paint === 'photo' ? p.sat : 1).forEach((c, q) => { v[o + q] = c / 255; }); }
    const kernel = SPREAD[p.method];
    const m = p.method === 'bayer8' ? bayer(8) : bayer(4);
    const r = seeded(p.seed * 97 + 5);
    const shift = { lines: (i, j) => (j % 4 + 0.5) / 4, noise: () => r() }[p.method] || ((i, j) => m[j % m.length][i % m.length]);
    const width = p.paint === 'palette' && !toned ? 0.4 : 1 / steps;
    const out = new Array(cols * rows);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const o = j * cols + i;
        const add = kernel ? 0 : (0.5 - shift(i, j)) * width * p.force;
        const want = Array.from({ length: n }, (_, q) => v[o * n + q] + add);
        let got;
        if (toned) { const k = Math.round(clamp(want[0], 0, 1) * steps); got = [k / steps]; out[o] = list[k]; } else if (list) { const c = list[nearest(want.map((x) => x * 255), list)]; got = c.map((x) => x / 255); out[o] = c; } else { got = want.map((x) => Math.round(clamp(x, 0, 1) * steps) / steps); out[o] = got.map((x) => x * 255); }
        if (kernel) {
          for (const [dx, dy, part] of kernel) {
            const [x, y] = [i + dx, j + dy];
            if (x >= 0 && x < cols && y < rows) for (let q = 0; q < n; q += 1) v[(y * cols + x) * n + q] += clamp(want[q] - got[q], -1, 1) * part * p.force;
          }
        }
      }
    }
    return blocks(box, (i, j) => out[j * cols + i]);
  },
};

/** Tamaño en puntos de una imagen continua: hasta 300 ppp, si la foto los da. */
const dots = (image, w, h, zoom) => { const k = clamp(image.naturalWidth ? (image.naturalWidth / w) * zoom : 5, 5, 12); return [Math.round(w * k), Math.round(h * k), k]; };

const posterizado = {
  id: 'posterizado', name: 'Posterizado', description: 'Manchas de color liso, como en una serigrafía.', raster: true,
  params: [num('levels', 'Número de colores', 5, 2, 8, 1), num('soft', 'Suavizado', 1.2, 0, 6, 0.1, 'mm'), flag('edge', 'Línea entre colores', false), color('line', 'Color de la línea', '#111111', { when: (p) => p.edge }),
    ...colours('palette', null).filter((d) => d.key !== 'by')],
  paint(p, { g, image, w, h }) {
    const [W, H] = dots(image, w, h, p.zoom);
    // El suavizado sale de leer la foto en pequeño e interpolar.
    const s = p.soft > 0 ? g(clamp(Math.round((w / p.soft) * 1.4), 6, W), clamp(Math.round((h / p.soft) * 1.4), 6, H)) : g(W, H);
    const list = p.paint === 'palette' ? rampOf(p, p.levels) : null;
    const read = (ch) => {
      const cell = new Float32Array(s.cols * s.rows);
      for (let j = 0; j < s.rows; j += 1) for (let i = 0; i < s.cols; i += 1) cell[j * s.cols + i] = ch < 0 ? s.lum(i, j) : saturate(s.rgb(i, j), p.sat)[ch] / 255;
      const soft = smooth({ cols: s.cols, rows: s.rows, lum: (i, j) => cell[j * s.cols + i] }, W, H);
      return (i, j) => Math.min(p.levels - 1, Math.floor(clamp(soft(i + 0.5, j + 0.5), 0, 1) * p.levels));
    };
    const chans = list ? [read(-1)] : [read(0), read(1), read(2)];
    const step = new Uint16Array(W * H);
    for (let j = 0, o = 0; j < H; j += 1) for (let i = 0; i < W; i += 1, o += 1) step[o] = chans.reduce((a, c) => a * 8 + c(i, j), 0);
    const data = new Uint8ClampedArray(W * H * 4);
    const edge = rgbOf(p.line);
    const reach = Math.max(1, Math.round((W / w) * 0.15));
    for (let j = 0, o = 0; j < H; j += 1) {
      for (let i = 0; i < W; i += 1, o += 1) {
        const v = step[o];
        let c = list ? list[v] : [v >> 6, (v >> 3) & 7, v & 7].map((x) => (x / (p.levels - 1)) * 255);
        if (p.edge && ((i + reach < W && step[o + reach] !== v) || (j + reach < H && step[o + reach * W] !== v))) c = edge;
        data.set(c, o * 4);
        data[o * 4 + 3] = 255;
      }
    }
    return { data, w: W, h: H };
  },
};

const fallo = {
  id: 'fallo', name: 'Fallo digital', description: 'Franjas desplazadas y colores separados, como en un vídeo dañado.', raster: true,
  params: [num('shift', 'Desplazamiento', 9, 0, 40, 0.5, 'mm'), num('band', 'Alto de las franjas', 6, 0.5, 30, 0.5, 'mm'), num('much', 'Franjas dañadas', 45, 0, 100, 5, '%'), num('split', 'Separación de colores', 1.2, 0, 8, 0.1, 'mm'),
    num('scan', 'Líneas de vídeo', 0.25, 0, 1, 0.05, '×'), num('sat', 'Saturación', 1.2, 0, 3, 0.05, '×'), SEED],
  paint(p, { g, image, w, h }) {
    const [W, H, k] = dots(image, w, h, p.zoom);
    const s = g(W, H);
    const r = seeded(p.seed * 53 + 11);
    const data = new Uint8ClampedArray(W * H * 4);
    let left = 0;
    let [move, apart] = [0, 0];
    const pick = (i, j) => saturate(s.rgb(((i % W) + W) % W, j), p.sat);
    for (let j = 0, o = 0; j < H; j += 1) {
      if (left <= 0) {
        left = Math.max(1, Math.round(p.band * k * (0.15 + r() * r() * 1.7)));
        const [bad, a, b] = [r() * 100 < p.much, r(), r()];
        move = bad ? Math.round((a * 2 - 1) * p.shift * k) : 0;
        apart = Math.round(p.split * k * (bad ? 0.5 + b * 1.5 : 0.5));
      }
      left -= 1;
      const dim = 1 - p.scan * (Math.floor(j / (k * 0.35)) % 2);
      for (let i = 0; i < W; i += 1, o += 4) {
        data[o] = pick(i + move - apart, j)[0] * dim;
        data[o + 1] = pick(i + move, j)[1] * dim;
        data[o + 2] = pick(i + move + apart, j)[2] * dim;
        data[o + 3] = 255;
      }
    }
    return { data, w: W, h: H };
  },
};

const barrido = {
  id: 'barrido', name: 'Píxeles ordenados', description: 'Los píxeles se ordenan por claridad y dejan estelas.', raster: true,
  params: [choice('dir', 'Dirección', 'down', [['down', 'Vertical'], ['right', 'Horizontal']]), num('size', 'Tamaño del píxel', 0.4, 0.25, 3, 0.05, 'mm'), num('low', 'Desde la claridad', 25, 0, 100, 1, '%'), num('high', 'Hasta la claridad', 85, 0, 100, 1, '%'),
    num('long', 'Largo de la estela', 60, 2, 150, 1, 'mm'), flag('back', 'Orden inverso', false), num('sat', 'Saturación', 1.2, 0, 3, 0.05, '×'), SEED],
  paint(p, { g, w, h }) {
    const box = lattice(p.size, w, h);
    const { cols, rows } = box;
    const s = g(cols, rows);
    const down = p.dir === 'down';
    const [lines, len] = down ? [cols, rows] : [rows, cols];
    const [lo, hi] = [Math.min(p.low, p.high) / 100, Math.max(p.low, p.high) / 100];
    const r = seeded(p.seed * 29 + 3);
    const out = new Array(cols * rows);
    for (let a = 0; a < lines; a += 1) {
      const cell = Array.from({ length: len }, (_, b) => { const q = down ? [a, b] : [b, a]; return { t: s.lum(...q), c: saturate(s.rgb(...q), p.sat) }; });
      const most = Math.max(2, Math.round((p.long / p.size) * (0.4 + r() * 0.6)));
      let from = 0;
      for (let b = 0; b <= len; b += 1) {
        const inside = b < len && cell[b].t >= lo && cell[b].t <= hi;
        if (inside && b - from < most) continue;
        cell.slice(from, b).sort((x, y) => (p.back ? x.t - y.t : y.t - x.t)).forEach((v, q) => { cell[from + q] = v; });
        from = inside ? b : b + 1;
      }
      cell.forEach((v, b) => { out[down ? b * cols + a : a * cols + b] = v.c; });
    }
    return blocks(box, (i, j) => out[j * cols + i]);
  },
};

const television = {
  id: 'television', name: 'Televisor', description: 'La foto en una pantalla de tubo, con sus tres colores de fósforo.', raster: true,
  params: [num('size', 'Tamaño del punto', 1.2, 0.5, 5, 0.1, 'mm'), choice('kind', 'Pantalla', 'stripe', [['stripe', 'Franjas'], ['slot', 'Celdas alternas'], ['mono', 'Un solo color']]), color('ink', 'Color de la pantalla', '#4DFF88', { when: (p) => p.kind === 'mono' }),
    num('scan', 'Líneas de vídeo', 0.7, 0, 1, 0.05, '×'), num('gain', 'Luz', 2.6, 0.5, 5, 0.1, '×'), num('sat', 'Saturación', 1.3, 0, 3, 0.05, '×', { when: (p) => p.kind !== 'mono' })],
  paint(p, { g, w, h }) {
    const [cols, rows] = [Math.max(2, Math.round(w / p.size)), Math.max(2, Math.round(h / p.size))];
    const s = g(cols, rows);
    const k = Math.max(6, Math.round((12 * w) / cols));
    const [W, H] = [cols * k, rows * k];
    const data = new Uint8ClampedArray(W * H * 4);
    const ink = rgbOf(p.ink);
    const curve = (t) => Math.sin(clamp(t, 0, 1) * Math.PI); // brillo dentro de cada punto
    const stripe = Array.from({ length: k }, (_, x) => [0, 1, 2].map((q) => 0.12 + 0.88 * curve(((x + 0.5) / k) * 3 - q) * (Math.floor(((x + 0.5) / k) * 3) === q)));
    for (let j = 0; j < H; j += 1) {
      for (let i = 0, o = j * W * 4; i < W; i += 1, o += 4) {
        const cx = Math.floor(i / k);
        const y = p.kind === 'slot' && cx % 2 ? j + k / 2 : j;
        const cy = Math.min(rows - 1, Math.floor(y / k));
        const row = mix(1, curve(((y % k) + 0.5) / k), p.scan) * p.gain;
        if (p.kind === 'mono') { const t = s.lum(cx, cy) * row; for (let q = 0; q < 3; q += 1) data[o + q] = ink[q] * t; } else { const c = saturate(s.rgb(cx, cy), p.sat); for (let q = 0; q < 3; q += 1) data[o + q] = c[q] * stripe[i % k][q] * row * 1.3; }
        data[o + 3] = 255;
      }
    }
    return { data, w: W, h: H };
  },
};

// ---------------------------------------------------------------- líneas

const modulacion = {
  id: 'modulacion', name: 'Líneas moduladas', description: 'Líneas que se levantan con la luz de la foto y se cortan en la sombra.',
  params: [num('size', 'Separación', 1, 0.5, 6, 0.1, 'mm'), num('lift', 'Desplazamiento', 5, -20, 20, 0.5, 'mm'), num('stroke', 'Grosor', 0.4, 0.15, 2, 0.05, 'mm'), num('cut', 'Corte en las sombras', 35, 0, 95, 1, '%'),
    num('loose', 'Línea partida', 0.5, 0, 1, 0.05, '×', { help: 'Deja puntos sueltos donde la línea se corta.' }), num('wave', 'Ondulación', 0.4, 0, 4, 0.1, 'mm'), num('len', 'Longitud de la onda', 6, 2, 60, 1, 'mm', { when: (p) => p.wave > 0 }),
    ...colours('one', ['Color', '#1F5BFF']), { ...BACK, value: '#0B0F1E' }, { ...SEED, when: (p) => p.loose > 0 }],
  draw(p, { w, h, px }) {
    const along = 0.7;
    const step = Math.max(p.size, (w * h) / along / 42000);
    const g = px(clamp(Math.round(w / 0.8), 8, 260), clamp(Math.round(h / 0.8), 8, 260));
    const tone = smooth(g, w, h);
    const colour = tinter(p, g);
    const r = seeded(p.seed * 41 + 9);
    const out = bag();
    for (let y = step / 2 - Math.abs(p.lift); y < h + Math.abs(p.lift); y += step) {
      let run = [];
      let c = '';
      const close = () => { if (run.length === 1) run.push([run[0][0] + 0.05, run[0][1]]); if (run.length) out.add(c, line(run)); run = []; };
      for (let x = 0; x <= w + along; x += along) {
        const t = tone(x, y);
        const at2 = [x, y - t * p.lift + p.wave * Math.sin((x / p.len) * TAU + y)];
        const luck = r();
        if (t < p.cut / 100 + (luck - 0.5) * p.loose * 0.5 || at2[1] < -1 || at2[1] > h + 1) { close(); continue; }
        const now = colour(...at(g, w, h, x, y));
        if (now !== c) { const last = run.at(-1); close(); c = now; if (last) run.push(last); }
        run.push(at2);
      }
      close();
    }
    return out.each((d, c) => strokePath(d, c, p.stroke, ROUND));
  },
};

const grabado = {
  id: 'grabado', name: 'Grabado', description: 'Rayado cruzado: más capas de líneas cuanto más oscura es la zona.',
  params: [num('size', 'Separación', 1.1, 0.5, 5, 0.1, 'mm'), num('layers', 'Capas de rayado', 4, 1, 6, 1), num('angle', 'Ángulo', 35, -90, 90, 1, '°'), num('stroke', 'Grosor', 0.3, 0.1, 1.2, 0.02, 'mm'), num('wob', 'Pulso', 0.25, 0, 2, 0.05, 'mm', { help: 'Cuánto tiembla la línea.' }),
    color('ink', 'Color', '#1A1A1A'), { ...BACK, value: '#F6F1E4' }, { ...SEED, when: (p) => p.wob > 0 }],
  draw(p, { w, h, px }) {
    const step = Math.max(p.size, Math.sqrt((w * h * p.layers) / 60000));
    const tone = smooth(px(clamp(Math.round(w / 0.7), 8, 260), clamp(Math.round(h / 0.7), 8, 260)), w, h);
    const shake = noise(p.seed * 17 + 2);
    const R = Math.hypot(w, h) / 2;
    const along = Math.max(0.8, step * 0.6);
    let d = '';
    for (let k = 0; k < p.layers; k += 1) {
      const a = ((p.angle + [0, 90, 45, 135, 22, 112][k]) * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const need = (k + 0.4) / (p.layers + 0.3);
      for (let v = -R; v <= R; v += step) {
        let run = [];
        const close = () => { if (run.length > 1) d += line(run); run = []; };
        for (let u = -R; u <= R; u += along) {
          const off = v + (shake(u / 9 + k * 13, v / 3) - 0.5) * p.wob * 2;
          const [x, y] = [w / 2 + u * c - off * s, h / 2 + u * s + off * c];
          if (x < -1 || y < -1 || x > w + 1 || y > h + 1 || 1 - tone(x, y) < need) close(); else run.push([x, y]);
        }
        close();
      }
    }
    return strokePath(d, p.ink, p.stroke, ROUND);
  },
};

const malla = {
  id: 'malla', name: 'Malla deformada', description: 'Una red que se abre en las luces y se cierra en las sombras.',
  params: [choice('kind', 'Red', 'grid', [['grid', 'Cuadrícula'], ['rows', 'Horizontal'], ['cols', 'Vertical']]), num('size', 'Separación', 2.4, 0.8, 10, 0.1, 'mm'), num('pull', 'Deformación', 4, -20, 20, 0.5, 'mm'), num('soft', 'Suavizado', 7, 1, 20, 0.5, 'mm'), num('stroke', 'Grosor', 0.28, 0.1, 2, 0.02, 'mm'),
    color('ink', 'Color', '#F2F2F2'), { ...BACK, value: '#101014' }],
  draw(p, { w, h, px }) {
    const tone = smooth(px(clamp(Math.round((w / p.soft) * 1.5), 4, 200), clamp(Math.round((h / p.soft) * 1.5), 4, 200)), w, h);
    const e = p.soft / 2;
    // Cada punto se aparta de lo claro: la pendiente de la luz dice hacia dónde.
    const move = (x, y) => [x - (tone(x + e, y) - tone(x - e, y)) * p.pull * 2, y - (tone(x, y + e) - tone(x, y - e)) * p.pull * 2];
    const along = Math.max(0.8, p.size / 3);
    const m = Math.abs(p.pull) + p.size;
    let d = '';
    const trace = (count, make) => { const pts = []; for (let u = -m; u <= count + m; u += along) pts.push(move(...make(u))); d += line(pts); };
    if (p.kind !== 'cols') for (let y = -m; y <= h + m; y += p.size) trace(w, (u) => [u, y]);
    if (p.kind !== 'rows') for (let x = -m; x <= w + m; x += p.size) trace(h, (u) => [x, u]);
    return strokePath(d, p.ink, p.stroke, ' stroke-linejoin="round"');
  },
};

const contornos = {
  id: 'contornos', name: 'Contornos', description: 'Las líneas que separan unas luces de otras, como en un mapa.',
  params: [num('levels', 'Número de líneas', 9, 1, 24, 1), num('soft', 'Suavizado', 3, 0.8, 12, 0.1, 'mm'), num('stroke', 'Grosor', 0.3, 0.1, 2, 0.02, 'mm'),
    ...colours('one').filter((d) => d.key !== 'by' && d.key !== 'sat').map((d) => (d.key === 'paint' ? { ...d, options: d.options.filter((o) => o.value !== 'photo') } : d)), BACK],
  draw(p, { w, h, px }) {
    const small = px(clamp(Math.round((w / p.soft) * 1.5), 6, 200), clamp(Math.round((h / p.soft) * 1.5), 6, 200));
    const tone = smooth(small, w, h);
    const [cols, rows] = [clamp(Math.round(w / 0.9), 12, 180), clamp(Math.round(h / 0.9), 12, 180)];
    const [sx, sy] = [w / cols, h / rows];
    const v = Array.from({ length: rows + 1 }, (_, j) => Float32Array.from({ length: cols + 1 }, (__, i) => tone(i * sx, j * sy)));
    const paints = p.paint === 'palette' ? rampOf(p, p.levels).map((c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`) : [];
    let out = '';
    for (let k = 0; k < p.levels; k += 1) {
      const t = (k + 0.5) / p.levels;
      let d = '';
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          const q = [v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]];
          const pts = [];
          for (let s = 0; s < 4; s += 1) {
            const [a, b] = [q[s], q[(s + 1) % 4]];
            if ((a < t) === (b < t)) continue;
            const u = (t - a) / (b - a);
            const [x0, y0] = [[0, 0], [1, 0], [1, 1], [0, 1]][s];
            const [x1, y1] = [[1, 0], [1, 1], [0, 1], [0, 0]][s];
            pts.push([(i + mix(x0, x1, u)) * sx, (j + mix(y0, y1, u)) * sy]);
          }
          for (let s = 0; s + 1 < pts.length; s += 2) d += line([pts[s], pts[s + 1]]);
        }
      }
      out += strokePath(d, paints[k] || p.ink, p.stroke, ROUND);
    }
    return out;
  },
};

const espiral = {
  id: 'espiral', name: 'Espiral', description: 'Una sola línea que gira desde el centro y engorda en las sombras.',
  params: [num('size', 'Separación', 2, 0.8, 8, 0.1, 'mm'), num('x', 'Centro horizontal', 50, 0, 100, 1, '%'), num('y', 'Centro vertical', 50, 0, 100, 1, '%'), num('thin', 'Grosor mínimo', 0.12, 0, 1, 0.02, 'mm'), num('thick', 'Grosor máximo', 0.95, 0.2, 1, 0.05, '×', { help: 'Parte de la separación que llega a cubrir.' }),
    color('ink', 'Color', '#111111'), BACK],
  draw(p, { w, h, px }) {
    const tone = smooth(px(clamp(Math.round(w / 0.8), 8, 260), clamp(Math.round(h / 0.8), 8, 260)), w, h);
    const [cx, cy] = [(p.x / 100) * w, (p.y / 100) * h];
    const R = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + p.size;
    let [up, down, d] = [[], [], ''];
    const close = () => { if (up.length > 1) d += poly([...up, ...down.reverse()]); [up, down] = [[], []]; };
    for (let a = 0, r = 0; r < R; a += Math.min(0.35, 0.9 / Math.max(r, 0.5))) {
      r = (a / TAU) * p.size;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [x, y] = [cx + c * r, cy + s * r];
      const t = Math.max(p.thin, (1 - tone(clamp(x, 0, w), clamp(y, 0, h))) * p.size * p.thick) / 2;
      if (t < 0.03 || x < -p.size || y < -p.size || x > w + p.size || y > h + p.size) { close(); continue; }
      up.push([x + c * t, y + s * t]);
      down.push([x - c * t, y - s * t]);
      if (up.length > 60) { const [u, v] = [up.at(-1), down.at(-1)]; close(); up.push(u); down.push(v); }
    }
    close();
    return fillPath(d, p.ink);
  },
};

// ---------------------------------------------------------------- puntos y piezas

const puntillismo = {
  id: 'puntillismo', name: 'Puntillismo', description: 'Miles de puntos sueltos, más juntos donde hace falta.',
  params: [num('size', 'Tamaño del punto', 0.8, 0.2, 4, 0.05, 'mm'), num('gap', 'Distancia mínima', 0.8, 0.6, 3, 0.05, '×'), num('sparse', 'Distancia máxima', 6, 2, 14, 0.5, '×'), num('vary', 'Variación de tamaño', 0.3, 0, 1, 0.05, '×'), flag('flip', 'Puntos en las luces', false, { help: 'Para fondos oscuros.' }),
    ...colours('one'), BACK, SEED],
  draw(p, { w, h, px }) {
    const near = Math.max(p.size * p.gap, Math.sqrt((w * h) / 22000));
    const size = near / p.gap; // si no caben tantos puntos, son más grandes
    const far = near * p.sparse;
    const g = px(clamp(Math.round(w / 0.8), 8, 260), clamp(Math.round(h / 0.8), 8, 260));
    const colour = tinter(p, g);
    const r = seeded(p.seed * 61 + 13);
    const [cols, rows] = [Math.ceil(w / near), Math.ceil(h / near)];
    const grid = Array.from({ length: cols * rows }, () => []);
    const out = bag();
    // Se prueban sitios al azar y se queda el que guarda la distancia que pide su tono.
    for (let n = cols * rows * 12; n > 0; n -= 1) {
      const [x, y, luck] = [r() * w, r() * h, r()];
      const cell = at(g, w, h, x, y);
      const t = g.lum(...cell);
      const ink = p.flip ? t : 1 - t;
      if (ink < 0.04) continue;
      const need = mix(far, near, Math.min(1, ink * 1.1) ** 0.4);
      const [ci, cj, reach] = [Math.floor(x / near), Math.floor(y / near), Math.ceil(need / near)];
      let free = true;
      for (let j = Math.max(0, cj - reach); free && j <= Math.min(rows - 1, cj + reach); j += 1) {
        for (let i = Math.max(0, ci - reach); free && i <= Math.min(cols - 1, ci + reach); i += 1) if (grid[j * cols + i].some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < need * need)) free = false;
      }
      if (!free) continue;
      grid[cj * cols + ci].push([x, y]);
      out.add(colour(...cell), dot(x, y, (size / 2) * (1 + (luck - 0.5) * 1.4 * p.vary)));
    }
    return out.each((d, c) => fillPath(d, c));
  },
};

const braille = {
  id: 'braille', name: 'Braille', description: 'La foto, en celdas de ocho puntos.',
  params: [num('size', 'Ancho de la celda', 1.6, 1, 8, 0.1, 'mm'), num('fill', 'Tamaño del punto', 0.9, 0.3, 1, 0.05, '×'), num('split', 'Espacio entre celdas', 0.25, 0, 1, 0.05, '×'), flag('ghost', 'Mostrar los puntos vacíos', false), flag('flip', 'Puntos en las luces', false, { help: 'Para fondos oscuros.' }),
    ...colours('one'), BACK],
  draw(p, { w, h, px }) {
    const cw = Math.max(p.size, Math.sqrt((w * h * 4) / 26000));
    const [cols, rows] = [Math.max(1, Math.round(w / cw)), Math.max(1, Math.round(h / (cw * 2)))];
    const [sx, sy] = [w / cols, h / rows];
    const g = px(cols * 2, rows * 4);
    const cells = px(cols, rows);
    const colour = tinter(p, cells);
    const m = bayer(4);
    const [dx, dy] = [sx / (2 + p.split), sy / (4 + p.split * 2)];
    const r = (Math.min(dx, dy) / 2) * p.fill;
    const out = bag();
    let ghost = '';
    for (let j = 0; j < rows * 4; j += 1) {
      for (let i = 0; i < cols * 2; i += 1) {
        const t = g.lum(i, j);
        const [ci, cj] = [i >> 1, j >> 2];
        const [x, y] = [(ci + 0.5) * sx + ((i % 2) - 0.5) * dx, (cj + 0.5) * sy + ((j % 4) - 1.5) * dy];
        if ((p.flip ? t : 1 - t) > m[j % 4][i % 4]) out.add(colour(ci, cj), `M${f(x)} ${f(y)}h.01`); else if (p.ghost) ghost += `M${f(x)} ${f(y)}h.01`;
      }
    }
    // Un trazo sin largo y de punta redonda es un punto, y ocupa la cuarta parte que un círculo.
    return strokePath(ghost, p.paint === 'one' ? p.ink : '#808080', r * 0.9, `${ROUND} stroke-opacity="0.45"`) + out.each((d, c) => strokePath(d, c, r * 2, ROUND));
  },
};

const puntada = {
  id: 'puntada', name: 'Punto de cruz', description: 'La foto, bordada con cruces de hilo.',
  params: [num('size', 'Tamaño de la puntada', 1.8, 1, 8, 0.1, 'mm'), num('thick', 'Grosor del hilo', 0.3, 0.1, 0.6, 0.02, '×'), num('skip', 'Tela a la vista en las luces', 0, 0, 100, 1, '%'), flag('cloth', 'Agujeros de la tela', true),
    ...colours('palette', ['Color del hilo', '#A61E2B']), { ...BACK, value: '#F3ECDD', label: 'Tela' }],
  draw(p, { w, h, px }) {
    const step = Math.max(p.size, Math.sqrt((w * h) / 11000));
    const [cols, rows] = [Math.max(1, Math.round(w / step)), Math.max(1, Math.round(h / step))];
    const [sx, sy] = [w / cols, h / rows];
    const g = px(cols, rows);
    const colour = tinter(p, g);
    const m = bayer(4);
    const one = p.paint === 'one';
    const [under, over] = [bag(), bag()];
    let holes = '';
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        if (p.cloth) holes += rect(i * sx - step * 0.06, j * sy - step * 0.06, step * 0.12, step * 0.12);
        const t = g.lum(i, j);
        if (one ? 1 - t < m[j % 4][i % 4] : t > 1 - p.skip / 100) continue;
        const [x, y, q] = [i * sx, j * sy, 0.16];
        const c = colour(i, j);
        under.add(c, line([[x + sx * q, y + sy * q], [x + sx * (1 - q), y + sy * (1 - q)]]));
        over.add(c, line([[x + sx * (1 - q), y + sy * q], [x + sx * q, y + sy * (1 - q)]]));
      }
    }
    const thread = (d, c) => strokePath(d, c, p.thick * step, ' stroke-linecap="round"');
    // El hilo de debajo, un poco más oscuro: se ve cuál cruza por encima.
    return fillPath(holes, '#000000', ' fill-opacity="0.14"') + under.each(thread) + under.each((d) => strokePath(d, '#000000', p.thick * step, ' stroke-linecap="round" stroke-opacity="0.1"')) + over.each(thread);
  },
};

const letras = {
  id: 'letras', name: 'Retrato con texto', description: 'Una frase que se repite y dibuja la foto con el tamaño de sus letras.',
  params: [{ key: 'text', label: 'Texto', type: 'text', value: 'Escribe aquí tu frase · ', max: 400 }, num('size', 'Tamaño de letra', 2.6, 1.4, 10, 0.1, 'mm'), num('tight', 'Densidad', 1.25, 0.7, 1.6, 0.05, '×'), num('least', 'Letra más pequeña', 15, 0, 100, 5, '%', { help: 'Con 0 %, las zonas vacías quedan sin letras.' }),
    { key: 'font', label: 'Tipografía', type: 'font', value: 'JetBrains Mono' }, flag('flip', 'Letras en las luces', false, { help: 'Para fondos oscuros.' }), ...colours('one'), BACK],
  draw(p, { w, h, px }) {
    const text = [...(p.text.trim() ? p.text : 'A')];
    const [cw, ch] = [Math.max((p.size * 0.62) / p.tight, w / 200), Math.max((p.size * 0.95) / p.tight, h / 130)];
    const g = px(Math.max(2, Math.floor(w / cw)), Math.max(2, Math.floor(h / ch)));
    const colour = tinter(p, g);
    const [sx, sy] = [w / g.cols, h / g.rows];
    const steps = 7;
    let out = '';
    for (let j = 0, n = 0; j < g.rows; j += 1) {
      const runs = new Map();
      for (let i = 0; i < g.cols; i += 1, n += 1) {
        const c = text[n % text.length];
        const t = g.lum(i, j);
        const q = Math.round((p.flip ? t : 1 - t) * steps) / steps;
        const s = mix(p.least / 100, 1.4, q);
        if (!c.trim() || s < 0.08) continue;
        const key = `${f(s * p.size)}|${colour(i, j)}`;
        if (!runs.has(key)) runs.set(key, { xs: [], t: '' });
        const r = runs.get(key);
        r.xs.push(f((i + 0.5) * sx));
        r.t += c;
      }
      for (const [key, r] of runs) { const [s, c] = key.split('|'); out += `<text x="${r.xs.join(' ')}" y="${f((j + 0.5) * sy + s * 0.35)}" font-size="${s}" fill="${c}">${esc(r.t)}</text>`; }
    }
    return `<g font-family="${esc(fontStack(p.font))}" font-weight="700" text-anchor="middle">${out}</g>`;
  },
};

export default [tramado, modulacion, puntillismo, letras, braille, grabado, contornos, espiral, malla, puntada, posterizado, barrido, fallo, television];
