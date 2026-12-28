// Formas e iconos de la biblioteca (capa `shape`): trazados en una caja de 100 × 100. Las
// formas se estiran con la capa; los iconos guardan su proporción. Todos son propios.
const safe = (c) => (/^(#[0-9a-f]{3,8}|rgba?\([\d., %]+\)|currentColor)$/i.test(c) ? c : '');
const TAU = Math.PI * 2;
const f = (v) => +v.toFixed(2);
const P = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const at = (r, a, cx = 50, cy = 50) => [cx + r * Math.sin(a * TAU), cy - r * Math.cos(a * TAU)];
const star = (n, k, off = 0) => P(Array.from({ length: n * 2 }, (_, i) => at(i % 2 ? 50 * k : 50, i / (n * 2) + off)));
const regular = (n, off = 0) => P(Array.from({ length: n }, (_, i) => at(50, i / n + off)));
const disc = (r, cx = 50, cy = 50) => `M${f(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const round = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
/** Ondulado: un sello o una flor de `n` picos suaves. */
const wavy = (n, deep) => P(Array.from({ length: 180 }, (_, i) => at(50 - deep + deep * Math.cos((i / 180) * TAU * n), i / 180)));
const wave = (n, t) => { const top = Array.from({ length: 61 }, (_, i) => [(i / 60) * 100, 50 - t / 2 + (50 - t / 2) * Math.sin((i / 60) * TAU * n)]); return P([...top, ...[...top].reverse().map(([x, y]) => [x, y + t])]); };
const zig = (n, t) => { const top = Array.from({ length: n + 1 }, (_, i) => [(i / n) * 100, i % 2 ? 0 : 100 - t]); return P([...top, ...[...top].reverse().map(([x, y]) => [x, y + t])]); };

/** [id, nombre, grupo, trazado] */
const LIST = [
  ['triangle', 'Triángulo', 'shape', P([[50, 0], [100, 100], [0, 100]])],
  ['right', 'Triángulo rectángulo', 'shape', P([[0, 0], [100, 100], [0, 100]])],
  ['diamond', 'Rombo', 'shape', regular(4)],
  ['pentagon', 'Pentágono', 'shape', regular(5)],
  ['hexagon', 'Hexágono', 'shape', regular(6)],
  ['octagon', 'Octágono', 'shape', regular(8, 1 / 16)],
  ['parallelogram', 'Paralelogramo', 'shape', P([[25, 0], [100, 0], [75, 100], [0, 100]])],
  ['half', 'Semicírculo', 'shape', 'M0 100A50 100 0 0 1 100 100Z'],
  ['quarter', 'Cuarto de círculo', 'shape', 'M0 0A100 100 0 0 1 100 100H0Z'],
  ['ring', 'Anillo', 'shape', `${disc(50)}M22 50a28 28 0 1 1 56 0a28 28 0 1 1 -56 0Z`],
  ['arch', 'Arco', 'shape', 'M0 100V50A50 50 0 0 1 100 50V100H72V50A22 22 0 0 0 28 50V100Z'],
  ['window', 'Ventana de arco', 'shape', 'M0 100V50A50 50 0 0 1 100 50V100Z'],
  ['drop', 'Gota', 'shape', 'M50 0C58 26 88 44 88 66A38 34 0 0 1 12 66C12 44 42 26 50 0Z'],
  ['heart', 'Corazón', 'shape', 'M50 96C18 70 0 52 0 29C0 11 13 3 26 3C37 3 46 10 50 20C54 10 63 3 74 3C87 3 100 11 100 29C100 52 82 70 50 96Z'],
  ['cross', 'Cruz', 'shape', P([[34, 0], [66, 0], [66, 34], [100, 34], [100, 66], [66, 66], [66, 100], [34, 100], [34, 66], [0, 66], [0, 34], [34, 34]])],
  ['bolt', 'Rayo', 'shape', P([[60, 0], [12, 56], [44, 56], [34, 100], [88, 38], [54, 38]])],
  ['moon', 'Luna', 'shape', 'M66 3A50 50 0 1 0 97 66A42 42 0 0 1 66 3Z'],
  ['star4', 'Estrella de 4 puntas', 'shape', star(4, 0.3)],
  ['star5', 'Estrella de 5 puntas', 'shape', star(5, 0.4)],
  ['star8', 'Estrella de 8 puntas', 'shape', star(8, 0.62)],
  ['burst', 'Estallido', 'shape', star(20, 0.8)],
  ['spark', 'Destello', 'shape', 'M50 0C53 34 66 47 100 50C66 53 53 66 50 100C47 66 34 53 0 50C34 47 47 34 50 0Z'],
  ['seal', 'Sello', 'shape', wavy(16, 3.4)],
  ['flower', 'Flor', 'shape', wavy(8, 8)],
  ['arrow', 'Flecha', 'line', P([[0, 36], [62, 36], [62, 8], [100, 50], [62, 92], [62, 64], [0, 64]])],
  ['arrow2', 'Flecha doble', 'line', P([[0, 50], [26, 16], [26, 38], [74, 38], [74, 16], [100, 50], [74, 84], [74, 62], [26, 62], [26, 84]])],
  ['chevron', 'Galón', 'line', P([[0, 0], [45, 0], [100, 50], [45, 100], [0, 100], [55, 50]])],
  ['wave', 'Onda', 'line', wave(3, 26)],
  ['zigzag', 'Zigzag', 'line', zig(9, 34)],
  ['dashes', 'Línea discontinua', 'line', Array.from({ length: 8 }, (_, i) => box(i * 13.1, 0, 8, 100)).join('')],
  ['dots', 'Línea de puntos', 'line', Array.from({ length: 5 }, (_, i) => disc(7, 10 + i * 20)).join('')],
  ['bracket', 'Corchete', 'line', P([[100, 0], [0, 0], [0, 100], [100, 100], [100, 92], [22, 92], [22, 8], [100, 8]])],
  ['corners', 'Esquinas', 'line', [[0, 0, 1, 1], [100, 0, -1, 1], [100, 100, -1, -1], [0, 100, 1, -1]].map(([x, y, a, b]) => P([[x, y], [x + a * 22, y], [x + a * 22, y + b * 3], [x + a * 3, y + b * 3], [x + a * 3, y + b * 22], [x, y + b * 22]])).join('')],
  ['banner', 'Cinta', 'line', P([[0, 0], [100, 0], [92, 50], [100, 100], [0, 100], [8, 50]])],
  ['ticket', 'Tique', 'line', 'M0 0H100V34A16 16 0 0 0 100 66V100H0V66A16 16 0 0 0 0 34Z'],
  ['bubble', 'Bocadillo', 'line', 'M12 0H88A12 12 0 0 1 100 12V62A12 12 0 0 1 88 74H48L24 100V74H12A12 12 0 0 1 0 62V12A12 12 0 0 1 12 0Z'],
  ['note', 'Corchea', 'icon', `M38 8L84 0V68A17 13 -18 1 1 74 57V24L48 29V82A17 13 -18 1 1 38 71Z`],
  ['note1', 'Nota', 'icon', 'M46 0H56C58 20 82 24 80 50C74 38 64 34 56 34V80A19 15 -18 1 1 46 67Z'],
  ['disc', 'Disco', 'icon', `${disc(50)}M36 50a14 14 0 1 1 28 0a14 14 0 1 1 -28 0ZM45 50a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z`],
  ['vinyl', 'Vinilo', 'icon', `${disc(50)}M8 50a42 42 0 1 1 84 0a42 42 0 1 1 -84 0ZM11 50a39 39 0 1 0 78 0a39 39 0 1 0 -78 0ZM17 50a33 33 0 1 1 66 0a33 33 0 1 1 -66 0ZM20 50a30 30 0 1 0 60 0a30 30 0 1 0 -60 0ZM33 50a17 17 0 1 1 34 0a17 17 0 1 1 -34 0ZM46 50a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z`],
  ['cassette', 'Casete', 'icon', `${round(0, 17, 100, 66, 8)}M22 47a9 9 0 0 0 0 18h56a9 9 0 0 0 0 -18ZM10 27v10h80v-10ZM18 56a5 5 0 1 0 10 0a5 5 0 1 0 -10 0ZM72 56a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z`],
  ['mic', 'Micrófono', 'icon', `${round(34, 0, 32, 60, 16)}M20 40H28A22 22 0 0 0 72 40H80A30 30 0 0 1 54 69.7V90H72V100H28V90H46V69.7A30 30 0 0 1 20 40Z`],
  ['headphones', 'Auriculares', 'icon', 'M0 58A50 50 0 0 1 100 58V84A10 10 0 0 1 90 94H78A6 6 0 0 1 72 88V60A6 6 0 0 1 78 54H90A40 40 0 0 0 10 54H22A6 6 0 0 1 28 60V88A6 6 0 0 1 22 94H10A10 10 0 0 1 0 84Z'],
  ['speaker', 'Altavoz', 'icon', `${round(16, 0, 68, 100, 7)}M27 64a23 23 0 1 1 46 0a23 23 0 1 1 -46 0ZM39 64a11 11 0 1 0 22 0a11 11 0 1 0 -22 0ZM39 22a11 11 0 1 1 22 0a11 11 0 1 1 -22 0Z`],
  ['bars', 'Ecualizador', 'icon', [[0, 40], [22, 82], [44, 100], [66, 62], [88, 30]].map(([x, h]) => box(x, 100 - h, 12, h)).join('')],
  ['play', 'Reproducir', 'icon', P([[14, 0], [96, 50], [14, 100]])],
  ['pause', 'Pausa', 'icon', box(14, 0, 26, 100) + box(60, 0, 26, 100)],
  ['next', 'Siguiente', 'icon', P([[4, 6], [76, 50], [4, 94]]) + box(80, 6, 14, 88)],
  ['guitar', 'Púa', 'icon', 'M50 100C36 88 4 44 4 22C4 6 26 0 50 0C74 0 96 6 96 22C96 44 64 88 50 100Z'],
  ['drum', 'Tambor', 'icon', 'M0 38A50 16 0 0 1 100 38V80A50 18 0 0 1 0 80ZM8 38A42 10 0 0 0 92 38A42 10 0 0 0 8 38ZM14 52L30 88H36L20 55ZM47 58V94H53V58ZM86 52L70 88H64L80 55Z'],
  ['piano', 'Teclado', 'icon', `${box(0, 12, 100, 76)}M4 16V84H24V58H19V16ZM28 58V84H48V58H43V16H33V58ZM52 58V84H72V58H67V16H57V58ZM76 58V84H96V16H81V58Z`],
  ['hand', 'Cuernos', 'icon', 'M14 8A8 8 0 0 1 30 8V42H36V30A7 7 0 0 1 50 28A7 7 0 0 1 64 30V40H70V4A8 8 0 0 1 86 4V68C86 88 70 100 50 100C32 100 24 92 18 80L4 58A8 8 0 0 1 16 48L14 46Z'],
  ['sun', 'Sol', 'icon', disc(24) + Array.from({ length: 12 }, (_, i) => P([at(32, i / 12 - 0.018), at(50, i / 12 - 0.008), at(50, i / 12 + 0.008), at(32, i / 12 + 0.018)])).join('')],
  ['eye', 'Ojo', 'icon', 'M0 50C20 18 80 18 100 50C80 82 20 82 0 50ZM30 50a20 20 0 1 1 40 0a20 20 0 1 1 -40 0ZM41 50a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z'],
];
export const SHAPES = LIST.map(([id, name, group, d]) => ({ id, name, group, d }));
export const SHAPE_GROUPS = [['shape', 'Formas'], ['line', 'Flechas y marcos'], ['icon', 'Iconos de música']];
export const getShape = (id) => SHAPES.find((s) => s.id === id) || null;
/** El dibujo, como SVG: de la biblioteca (`id`) o a medida ({ d }, ya limpio). Los huecos salen con la regla par-impar. */
export function shapeSvg(id, { fill = '#000000', stroke = '', width = 0, w = 100, h = 100 } = {}) {
  const s = typeof id === 'string' ? getShape(id) : id;
  if (!s?.d) return '';
  const [ink, edge, thick] = [safe(fill), safe(stroke), Number(width) || 0]; // vienen del proyecto: nunca tal cual
  // El contorno se dibuja en milímetros: no se deforma aunque la forma se estire.
  const line = edge && thick ? ` stroke="${edge}" stroke-width="${thick}" stroke-linejoin="round" vector-effect="non-scaling-stroke"` : '';
  const k = Math.min(w, h);
  const [a, b] = s.group === 'icon' ? [k, k] : [w, h];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="display:block;width:100%;height:100%;overflow:visible"><g transform="translate(${(w - a) / 2} ${(h - b) / 2}) scale(${a / 100} ${b / 100})"><path d="${s.d}" fill="${ink || 'none'}" fill-rule="evenodd"${line}/></g></svg>`;
}
