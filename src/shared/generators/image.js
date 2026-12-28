// Generadores a partir de una foto. `px(cols, rows)` da la foto reducida a esa cuadrícula:
// { cols, rows, lum(i, j) de 0 (negro) a 1, rgb(i, j) }.
import { f, clamp, mix, col, esc, rgbOf, hexOf, mixColor, poly, dot, rect, fillPath, strokePath, spin, seeded, num, color, choice, flag, BACK, SEED } from './kit.js';
import { colours, PALETTE, tinter } from './colours.js';
import { fontStack } from '../dom.js';
import photo from './photo.js';

/** Encuadre y tono: valen para todos los de este grupo. */
export const TONE = [
  num('zoom', 'Zoom de la foto', 1, 1, 6, 0.05, '×', { tone: true }),
  num('cx', 'Encuadre horizontal', 50, 0, 100, 1, '%', { tone: true }),
  num('cy', 'Encuadre vertical', 50, 0, 100, 1, '%', { tone: true }),
  num('contrast', 'Contraste', 1.1, 0.2, 3, 0.05, '', { tone: true }),
  num('bright', 'Brillo', 0, -0.5, 0.5, 0.02, '', { tone: true }),
  flag('invert', 'Invertir', false, { tone: true }),
];
const MAX_CELLS = 24000;
/** Paso de la trama, sin pasar de las celdas que un PDF lleva con soltura. */
const pitch = (p, w, h) => Math.max(p.size, Math.sqrt((w * h) / MAX_CELLS));

/** Recorre una cuadrícula girada que cubre la pieza. */
function screen(w, h, step, deg, each) {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const n = Math.ceil(Math.hypot(w, h) / 2 / step) + 1;
  for (let j = -n; j <= n; j += 1) {
    for (let i = -n; i <= n; i += 1) {
      const x = w / 2 + (i * c - j * s) * step;
      const y = h / 2 + (i * s + j * c) * step;
      if (x > -step && y > -step && x < w + step && y < h + step) each(x, y);
    }
  }
}
/** Tono en un punto de la pieza (mm), leyendo de una cuadrícula fina. */
function toneAt(px, w, h, step) {
  const g = px(clamp(Math.round((w / step) * 1.5), 8, 320), clamp(Math.round((h / step) * 1.5), 8, 320));
  return (x, y) => g.lum(clamp(Math.floor((x / w) * g.cols), 0, g.cols - 1), clamp(Math.floor((y / h) * g.rows), 0, g.rows - 1));
}
/** Marca de la trama: `ink` de 0 a 1 es la parte de la celda que se cubre. */
function mark(shape, x, y, step, ink, deg) {
  if (shape === 'dot') return dot(x, y, Math.sqrt(ink / Math.PI) * step * 1.06);
  const a = (deg * Math.PI) / 180;
  const turn = (pts) => poly(pts.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]));
  if (shape === 'line') { const t = (ink * step) / 2; return turn([[-step * 0.52, -t], [step * 0.52, -t], [step * 0.52, t], [-step * 0.52, t]]); }
  const r = (Math.sqrt(ink) * step) / 2;
  if (shape === 'diamond') return turn([[0, -r * 1.41], [r * 1.41, 0], [0, r * 1.41], [-r * 1.41, 0]]);
  return turn([[-r, -r], [r, -r], [r, r], [-r, r]]);
}
const SHAPES = [['dot', 'Punto'], ['square', 'Cuadrado'], ['diamond', 'Rombo'], ['line', 'Línea']];
const LEAST = 0.012; // parte de la celda por debajo de la cual el punto no se imprimiría

const trama = {
  id: 'trama', name: 'Trama de puntos', description: 'La foto, hecha con puntos de distinto tamaño.',
  params: [num('size', 'Separación', 1.8, 0.6, 8, 0.1, 'mm'), num('angle', 'Ángulo', 45, 0, 90, 1, '°'), choice('shape', 'Forma', 'dot', SHAPES),
    num('gain', 'Tamaño del punto', 1, 0.4, 1.6, 0.05, '×'), choice('melt', 'Fundido', 'none', [['none', 'Sin fundido'], ['down', 'Hacia abajo'], ['up', 'Hacia arriba'], ['left', 'Hacia la izquierda'], ['right', 'Hacia la derecha']], { help: 'Los puntos crecen hasta juntarse o menguan hasta desaparecer.' }),
    choice('meltTo', 'Termina en', 'ink', [['ink', 'Color liso'], ['paper', 'Fondo limpio']], { when: (p) => p.melt !== 'none' }), num('reach', 'Largo del fundido', 50, 5, 100, 1, '%', { when: (p) => p.melt !== 'none' }), color('ink', 'Color', '#111111'), BACK],
  draw(p, { w, h, px }) {
    const step = pitch(p, w, h);
    const tone = toneAt(px, w, h, step);
    // Fundido: 0 donde empieza, 1 en el borde. En el último tercio el color ya es liso (o no queda nada).
    const side = { down: (x, y) => y / h, up: (x, y) => 1 - y / h, left: (x) => 1 - x / w, right: (x) => x / w }[p.melt];
    const end = p.meltTo === 'ink' ? 2.1 : 0;
    const melt = (x, y, ink) => { const t = clamp((side(x, y) - 1 + p.reach / 100) / (p.reach / 100) / 0.66, 0, 1); return mix(ink, end, t * t * (3 - 2 * t)); };
    let d = '';
    let solid = '';
    if (side && end) { const k = (p.reach / 100) * 0.34; solid = { down: () => rect(0, h * (1 - k), w, h * k), up: () => rect(0, 0, w, h * k), left: () => rect(0, 0, w * k, h), right: () => rect(w * (1 - k), 0, w * k, h) }[p.melt](); }
    screen(w, h, step, p.angle, (x, y) => {
      let ink = clamp((1 - tone(x, y)) * p.gain, 0, 1.15);
      if (side) ink = melt(x, y, ink);
      if (ink > LEAST) d += mark(p.shape, x, y, step, ink, p.angle);
    });
    return fillPath(solid, p.ink) + fillPath(d, p.ink);
  },
};

const semitonos = {
  id: 'semitonos', name: 'Semitonos', description: 'Tintas superpuestas, cada una con su ángulo, como en una imprenta.',
  params: [choice('inks', 'Tintas', 2, [[1, 'Una'], [2, 'Dos'], [3, 'Tres']]), num('size', 'Separación', 1.5, 0.6, 6, 0.1, 'mm'), num('angle', 'Ángulo', 15, 0, 90, 1, '°'),
    choice('shape', 'Forma', 'dot', SHAPES), num('off', 'Desajuste entre tintas', 0.3, 0, 3, 0.1, 'mm', { help: 'Reproduce el pequeño error de registro de las imprentas antiguas.' }),
    color('c1', 'Tinta de las sombras', '#1B1B3A'), color('c2', 'Tinta de los medios tonos', '#E4572E', { when: (p) => p.inks > 1 }), color('c3', 'Tinta de las luces', '#F3C64B', { when: (p) => p.inks > 2 }), { ...BACK, value: '#FBF6E9' }],
  draw(p, { w, h, px }) {
    const step = pitch({ size: p.size * Math.sqrt(p.inks) }, w, h) / Math.sqrt(p.inks);
    const tone = toneAt(px, w, h, step);
    // Cada tinta cubre su parte de la escala; de la más clara a la más oscura, que tapa.
    const range = { 1: [[0, 1]], 2: [[0, 0.62], [0.25, 1]], 3: [[0, 0.45], [0.2, 0.78], [0.5, 1]] }[p.inks];
    let out = '';
    for (let k = p.inks - 1; k >= 0; k -= 1) {
      const [lo, hi] = range[k];
      const deg = p.angle + k * 30;
      const [ox, oy] = [Math.cos(k * 2.4) * p.off * (k ? 1 : 0), Math.sin(k * 2.4) * p.off * (k ? 1 : 0)];
      let d = '';
      screen(w, h, step, deg, (x, y) => {
        const ink = clamp((hi - tone(x, y)) / (hi - lo), 0, 1);
        if (ink > LEAST) d += mark(p.shape, x + ox, y + oy, step, ink, deg);
      });
      out += fillPath(d, [p.c1, p.c2, p.c3][k]);
    }
    return out;
  },
};

/** Juegos de caracteres, de más tinta a menos. */
const SETS = [
  ['classic', 'Clásico', '@%#*+=-:. '],
  ['fine', 'Muchos tonos', '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/|()1{}[]?-_+~<>i!lI;:,^`. '],
  ['letters', 'Letras', 'MWNQBHKRAEDXSFCLTJI '],
  ['numbers', 'Números', '8069542371 '],
  ['binary', 'Ceros y unos', '01 '],
  ['signs', 'Signos', '#&$%?!*+=;:,. '],
  ['code', 'Código', '@{}[]()<>/*=;:. '],
  ['strokes', 'Trazos', '#X+/|-. '],
];

const ascii = {
  id: 'ascii', name: 'Arte ASCII', description: 'La foto, escrita con letras y signos.',
  params: [choice('set', 'Juego de caracteres', 'own', [...SETS.map(([id, name]) => [id, name]), ['own', 'Caracteres propios']]),
    { key: 'chars', label: 'Caracteres', type: 'text', value: '@%#*+=-:. ', max: 80, help: 'De más oscuro a más claro.', when: (p) => p.set === 'own' },
    flag('flip', 'Letras en las luces', false, { help: 'Para fondos oscuros.' }),
    num('size', 'Tamaño de letra', 2.2, 1.2, 8, 0.1, 'mm'), num('tight', 'Densidad', 1, 0.7, 1.6, 0.05, '×'), { key: 'font', label: 'Tipografía', type: 'font', value: 'JetBrains Mono' },
    choice('weight', 'Grosor', 700, [[400, '400'], [500, '500'], [600, '600'], [700, '700'], [800, '800']]),
    ...colours('one', ['Color de la letra', '#111111']), num('glow', 'Resplandor', 0, 0, 1, 0.05, '×'), BACK],
  draw(p, { w, h, px }) {
    const chars = [...((p.set === 'own' ? p.chars : SETS.find(([id]) => id === p.set)?.[2]) || ' ')];
    if (p.flip) chars.reverse();
    const cw = Math.max((p.size * 0.6) / p.tight, w / 200);
    const ch = Math.max(p.size / p.tight, h / 130);
    const g = px(Math.max(2, Math.floor(w / cw)), Math.max(2, Math.floor(h / ch)));
    const [sx, sy] = [w / g.cols, h / g.rows];
    const colour = tinter(p, g);
    const pick = (i, j) => chars[Math.min(chars.length - 1, Math.floor(g.lum(i, j) * chars.length))];
    let out = '';
    for (let j = 0; j < g.rows; j += 1) {
      const y = f((j + 0.78) * sy);
      let i = 0;
      while (i < g.cols) {
        // Tramos seguidos del mismo color, con el sitio de cada letra fijado: así cuadra con cualquier tipografía.
        const tint = (k) => (p.paint === 'one' ? '' : colour(k, j));
        const c = tint(i);
        let text = '';
        const xs = [];
        const from = i;
        while (i < g.cols && (i === from || tint(i) === c)) { const t = pick(i, j); if (t.trim()) { text += t; xs.push(f((i + 0.5) * sx)); } i += 1; }
        if (text) out += `<text x="${xs.join(' ')}" y="${y}"${c ? ` fill="${c}"${p.glow ? ` stroke="${c}"` : ''}` : ''}>${esc(text)}</text>`;
      }
    }
    const open = `<g font-family="${esc(fontStack(p.font))}" font-weight="${p.weight}" font-size="${f(p.size)}" text-anchor="middle" fill="${col(p.ink)}"`;
    // El resplandor son las mismas letras debajo, con el borde ancho y casi transparente: así
    // sigue siendo un dibujo de trazos y sale igual en el papel.
    const halo = p.glow ? [[0.9, 0.1], [0.45, 0.16]].map(([wide, a]) => `${open} stroke="${col(p.ink)}" stroke-width="${f(p.size * wide)}" stroke-linejoin="round" opacity="${f(a + p.glow * 0.22)}">${out}</g>`).join('') : '';
    return `${halo}${open}>${out.replace(/ stroke="#[0-9a-f]{6}"/g, '')}</g>`;
  },
};

const duotono = {
  id: 'duotono', name: 'Duotono', description: 'La foto en dos colores.', raster: true,
  params: [color('dark', 'Sombras', '#1B1B3A'), color('light', 'Luces', '#F3D9B1')],
  paint(p, { g, image, w, h }) {
    const [a, b] = [rgbOf(p.dark), rgbOf(p.light)];
    const k = clamp(image.naturalWidth ? (image.naturalWidth / w) * p.zoom : 4, 4, 12); // 300 ppp si la foto los da
    const size = [Math.round(w * k), Math.round(h * k)];
    const s = g(...size);
    const data = new Uint8ClampedArray(size[0] * size[1] * 4);
    for (let j = 0, o = 0; j < size[1]; j += 1) {
      for (let i = 0; i < size[0]; i += 1, o += 4) {
        const t = s.lum(i, j);
        for (let q = 0; q < 3; q += 1) data[o + q] = mix(a[q], b[q], t);
        data[o + 3] = 255;
      }
    }
    return { data, w: size[0], h: size[1] };
  },
};

const lineas = {
  id: 'lineas', name: 'Líneas', description: 'Líneas paralelas que engordan en las sombras.',
  params: [num('size', 'Separación', 1.6, 0.6, 8, 0.1, 'mm'), num('angle', 'Ángulo', 0, -90, 90, 1, '°'), num('thin', 'Grosor mínimo', 0.12, 0, 1, 0.02, 'mm'), num('thick', 'Grosor máximo', 0.95, 0.2, 1, 0.05, '×', { help: 'Parte de la separación que llena una sombra negra.' }),
    num('wave', 'Ondulación', 0, 0, 6, 0.1, 'mm'), num('len', 'Longitud de la onda', 30, 5, 120, 1, 'mm', { when: (p) => p.wave > 0 }), color('ink', 'Color', '#111111'), BACK],
  draw(p, { w, h, px }) {
    const step = Math.max(p.size, 0.6);
    const tone = toneAt(px, w, h, step * 0.7);
    const a = (p.angle * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const R = Math.hypot(w, h) / 2 + step + p.wave;
    const along = Math.max(0.6, step * 0.5);
    let d = '';
    for (let v = -R; v <= R; v += step) {
      let up = [];
      let down = [];
      const close = () => { if (up.length > 1) d += poly([...up, ...down.reverse()]); up = []; down = []; };
      for (let u = -R; u <= R; u += along) {
        const off = v + p.wave * Math.sin((u / p.len) * Math.PI * 2);
        const [x, y] = [w / 2 + u * c - off * s, h / 2 + u * s + off * c];
        if (x < -step * 2 || y < -step * 2 || x > w + step * 2 || y > h + step * 2) { close(); continue; }
        const t = Math.max(p.thin, (1 - tone(x, y)) * step * p.thick) / 2;
        if (t < 0.03) { close(); continue; }
        up.push([x + s * t, y - c * t]);
        down.push([x - s * t, y + c * t]);
      }
      close();
    }
    return fillPath(d, p.ink);
  },
};

/** Color de una celda: el suyo, o el que le toca en una escala de tres. */
const tint = (p, g, i, j) => {
  if (p.paint === 'palette') return tinter(p, g)(i, j);
  if (p.paint === 'photo') return hexOf(g.rgb(i, j));
  const t = g.lum(i, j);
  const n = 8; // pocos tonos: parecen piezas de verdad y el archivo pesa menos
  const q = Math.round(t * n) / n;
  return q < 0.5 ? mixColor(p.c1, p.c2, q * 2) : mixColor(p.c2, p.c3, q * 2 - 1);
};
const PAINT = [choice('paint', 'Color', 'photo', [['photo', 'Los de la foto'], ['palette', 'Una paleta'], ['scale', 'Escala propia']]), ...PALETTE,
  color('c1', 'Sombras', '#14213D', { when: (p) => p.paint === 'scale' }), color('c2', 'Medios tonos', '#C8553D', { when: (p) => p.paint === 'scale' }), color('c3', 'Luces', '#F6E7CB', { when: (p) => p.paint === 'scale' })];

const mosaico = {
  id: 'mosaico', name: 'Mosaico', description: 'La foto, reconstruida con pequeñas piezas.',
  params: [num('size', 'Tamaño de la pieza', 4, 1.2, 20, 0.2, 'mm'), num('gap', 'Junta', 0.3, 0, 2, 0.05, 'mm'), choice('shape', 'Pieza', 'square', [['square', 'Cuadrada'], ['brick', 'Ladrillo'], ['hex', 'Hexágono'], ['tri', 'Triángulo'], ['round', 'Redonda']]),
    num('rough', 'Irregularidad', 0, 0, 1, 0.05), ...PAINT, { ...BACK, value: '#FFFFFF', label: 'Color de la junta' }, { ...SEED, when: (p) => p.rough > 0 }],
  draw(p, { w, h, px }) {
    const s = Math.max(p.size, Math.sqrt((w * h) / 9000));
    const r = seeded(p.seed * 131 + 7);
    const stepX = p.shape === 'brick' ? s * 1.8 : p.shape === 'tri' ? s / 2 : s;
    const stepY = p.shape === 'hex' ? s * 0.866 : p.shape === 'tri' ? s * 0.866 : s;
    const cols = Math.ceil(w / stepX) + 2;
    const rows = Math.ceil(h / stepY) + 2;
    const g = px(cols, rows);
    let out = '';
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const x = (i - (j % 2 && p.shape !== 'square' && p.shape !== 'tri' && p.shape !== 'round' ? 0 : 0.5)) * stepX;
        const y = (j - 0.5) * stepY;
        const c = [x + stepX / 2, y + stepY / 2];
        const k = 1 - p.gap / s;
        const wob = () => (r() - 0.5) * p.rough * s * 0.35;
        let pts;
        if (p.shape === 'hex') pts = Array.from({ length: 6 }, (_, q) => [c[0] + Math.sin((q * Math.PI) / 3) * s * 0.577 * k, c[1] - Math.cos((q * Math.PI) / 3) * s * 0.577 * k]);
        else if (p.shape === 'tri') { const up = (i + j) % 2 ? 1 : -1; const t = stepY / 2; pts = [[c[0], c[1] - up * t * k], [c[0] + (s / 2) * k, c[1] + up * t * k], [c[0] - (s / 2) * k, c[1] + up * t * k]]; } else pts = [[x + p.gap / 2, y + p.gap / 2], [x + stepX - p.gap / 2, y + p.gap / 2], [x + stepX - p.gap / 2, y + stepY - p.gap / 2], [x + p.gap / 2, y + stepY - p.gap / 2]];
        const at = [clamp(Math.floor((c[0] / w) * cols), 0, cols - 1), clamp(Math.floor((c[1] / h) * rows), 0, rows - 1)];
        const d = p.shape === 'round' ? dot(c[0] + wob(), c[1] + wob(), (s / 2) * k) : poly(p.rough ? pts.map(([a, b]) => [a + wob(), b + wob()]) : pts);
        out += `<path d="${d}" fill="${tint(p, g, ...at)}"/>`;
      }
    }
    return out;
  },
};

const formas = {
  id: 'formas', name: 'Formas geométricas', description: 'Pocas formas grandes donde la foto es lisa y muchas pequeñas donde hay detalle.',
  params: [choice('shape', 'Forma', 'circle', [['circle', 'Círculo'], ['rect', 'Rectángulo'], ['tri', 'Triángulo'], ['quarter', 'Cuarto de círculo'], ['mixed', 'Mezcladas']]),
    num('size', 'Forma más pequeña', 2.5, 1, 12, 0.5, 'mm'), num('big', 'Forma más grande', 20, 5, 60, 1, 'mm'), num('detail', 'Detalle', 0.5, 0, 1, 0.05), ...PAINT, { ...BACK, value: '#111111' }, { ...SEED, when: (p) => !/^(circle|rect)$/.test(p.shape) }],
  draw(p, { w, h, px }) {
    const r = seeded(p.seed * 71 + 3);
    const n = 128;
    const g = px(n, n);
    const least = Math.max(p.size, Math.sqrt((w * h) / 7000));
    const limit = mix(0.03, 0.0006, p.detail);
    let out = '';
    const stat = (x, y, s) => {
      const [i0, j0, i1, j1] = [(x / w) * n, (y / h) * n, ((x + s) / w) * n, ((y + s) / h) * n].map((v) => clamp(Math.floor(v), 0, n - 1));
      let [a, b, k] = [0, 0, 0];
      for (let j = j0; j <= j1; j += Math.max(1, (j1 - j0) >> 3)) for (let i = i0; i <= i1; i += Math.max(1, (i1 - i0) >> 3)) { const v = g.lum(i, j); a += v; b += v * v; k += 1; }
      return b / k - (a / k) ** 2;
    };
    const put = (x, y, s) => {
      if (x >= w || y >= h) return;
      if (s / 2 >= least && stat(x, y, s) > limit) { const q = s / 2; put(x, y, q); put(x + q, y, q); put(x, y + q, q); put(x + q, y + q, q); return; }
      const c = tint(p, g, clamp(Math.floor(((x + s / 2) / w) * n), 0, n - 1), clamp(Math.floor(((y + s / 2) / h) * n), 0, n - 1));
      const kind = p.shape === 'mixed' ? ['circle', 'rect', 'tri', 'quarter'][Math.floor(r() * 4)] : p.shape;
      const turn = Math.floor(r() * 4);
      const m = s * 0.02;
      const box = [[x + m, y + m], [x + s - m, y + m], [x + s - m, y + s - m], [x + m, y + s - m]];
      let d;
      if (kind === 'circle') d = dot(x + s / 2, y + s / 2, s * 0.48);
      else if (kind === 'rect') d = poly(box);
      else if (kind === 'tri') d = poly([0, 1, 2].map((k) => box[(k + turn) % 4]));
      else { const [o, a, b] = [box[turn], box[(turn + 1) % 4], box[(turn + 3) % 4]]; const q = f(s - 2 * m); d = `M${o.map(f).join(' ')}L${a.map(f).join(' ')}A${q} ${q} 0 0 1 ${b.map(f).join(' ')}Z`; }
      out += `<path d="${d}" fill="${c}"/>`;
    };
    const s0 = Math.max(w, h) / Math.max(1, Math.round(Math.max(w, h) / p.big));
    for (let y = 0; y < h; y += s0) for (let x = 0; x < w; x += s0) put(x, y, s0);
    return out;
  },
};

const alturas = {
  id: 'alturas', name: 'Mapa de alturas', description: 'Las luces de la foto se levantan como un relieve.',
  params: [choice('kind', 'Relieve', 'lines', [['lines', 'Perfiles'], ['columns', 'Columnas']]), num('size', 'Separación', 2.4, 1, 10, 0.1, 'mm'), num('height', 'Altura', 12, 1, 50, 0.5, 'mm'),
    num('stroke', 'Grosor', 0.3, 0.15, 2, 0.05, 'mm', { when: (p) => p.kind === 'lines' }), num('smooth', 'Suavizado', 0.4, 0, 1, 0.05, '', { when: (p) => p.kind === 'lines' }),
    color('ink', 'Línea', '#F2F2F2', { when: (p) => p.kind === 'lines' }), color('c1', 'Cara superior', '#F6C65B', { when: (p) => p.kind === 'columns' }), color('c2', 'Cara izquierda', '#D1495B', { when: (p) => p.kind === 'columns' }), color('c3', 'Cara derecha', '#30343F', { when: (p) => p.kind === 'columns' }), { ...BACK, value: '#101014' }],
  draw(p, { w, h, px }) {
    if (p.kind === 'columns') {
      const s = Math.max(p.size, Math.sqrt((w * h) / 2600)); // media diagonal de la planta
      const n = Math.ceil((w / s + (h * 2) / s) / 2) + 2;
      const g = px(Math.min(90, Math.ceil(w / s) + 1), Math.min(90, Math.ceil((h * 2) / s) + 1));
      const d = ['', '', ''];
      let out = '';
      for (let k = 0; k <= Math.ceil((h * 2) / s) + Math.ceil(p.height / s) * 2; k += 1) {
        for (let i = -1; i <= n; i += 1) {
          const x = (i * 2 + (k % 2)) * s;
          const y0 = k * (s / 2);
          if (x > w + s) break;
          const z = g.lum(clamp(Math.floor((x / w) * g.cols), 0, g.cols - 1), clamp(Math.floor((y0 / (h + p.height * 0.6)) * g.rows), 0, g.rows - 1)) * p.height;
          const y = y0 - z;
          const e = s / 2;
          d[1] = poly([[x - s, y], [x, y + e], [x, y + e + z], [x - s, y + z]]);
          d[2] = poly([[x + s, y], [x, y + e], [x, y + e + z], [x + s, y + z]]);
          d[0] = poly([[x, y - e], [x + s, y], [x, y + e], [x - s, y]]);
          out += fillPath(d[1], p.c2) + fillPath(d[2], p.c3) + fillPath(d[0], p.c1);
        }
      }
      return out;
    }
    const step = Math.max(p.size, h / 160);
    const cols = clamp(Math.round(w / 0.8), 20, 180);
    const rows = Math.ceil((h + p.height) / step);
    const g = px(cols, clamp(rows, 4, 200));
    const back = p.bg || '#FFFFFF';
    const reach = Math.round(p.smooth * 5);
    let out = '';
    for (let j = 0; j < rows; j += 1) {
      const base = (j + 1) * step;
      const row = clamp(Math.floor((base / (h + p.height * 0.5)) * g.rows), 0, g.rows - 1);
      const pts = Array.from({ length: cols }, (_, i) => {
        let [a, k] = [0, 0];
        for (let q = -reach; q <= reach; q += 1) { a += g.lum(clamp(i + q, 0, cols - 1), row); k += 1; }
        return [(i / (cols - 1)) * w, base - (a / k) * p.height];
      });
      // El relleno tapa los perfiles de detrás.
      out += `<path d="${poly([...pts, [w, base + p.height], [0, base + p.height]])}" fill="${col(back)}"/>${strokePath(`M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, p.ink, p.stroke, ' stroke-linejoin="round"')}`;
    }
    return out;
  },
};

export default [trama, semitonos, ascii, duotono, lineas, mosaico, formas, alturas, ...photo].map((g) => ({ ...g, group: 'image', needs: 'image', params: [...g.params, ...TONE] }));
