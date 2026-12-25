// Retoque de fotos sin tocar la original. En `state.images.looks`, por id de asset, van sólo
// los ajustes; la app calcula con ellos la foto que se ve (renderer/photo-looks.js) y todo lo
// demás (pantalla, PDF, PNG, 3D) la usa como si fuera la de siempre.
//   exposure     -2..2 pasos de luz      light, contrast, saturation, warmth   -100..100
//   blur         0..100 (milésimas del lado mayor, entre 4)     opacity 0..100
//   tone         '' | 'gray' | 'sepia' | 'duo' (con `dark` y `pale`)
export const LOOK_NONE = { exposure: 0, light: 0, contrast: 0, saturation: 0, warmth: 0, blur: 0, opacity: 100, tone: '', dark: '#1b1f3a', pale: '#f4e3c8' };
const RANGE = { exposure: [-2, 2], light: [-100, 100], contrast: [-100, 100], saturation: [-100, 100], warmth: [-100, 100], blur: [0, 100], opacity: [0, 100] };
const TONES = ['', 'gray', 'sepia', 'duo'];
const HEX = /^#[0-9a-f]{6}$/i;

/** Filtros de un toque: puntos de partida que luego se retocan. */
export const LOOK_PRESETS = [
  { id: 'none', name: 'Original', look: {} },
  { id: 'vivid', name: 'Viva', look: { contrast: 18, saturation: 28 } },
  { id: 'soft', name: 'Suave', look: { exposure: 0.15, contrast: -22, saturation: -18 } },
  { id: 'warm', name: 'Cálida', look: { warmth: 34, saturation: 6 } },
  { id: 'cold', name: 'Fría', look: { warmth: -34, contrast: 8 } },
  { id: 'old', name: 'Película antigua', look: { warmth: 26, contrast: -20, saturation: -34, light: 10 } },
  { id: 'gray', name: 'Blanco y negro', look: { tone: 'gray' } },
  { id: 'noir', name: 'Contraste duro', look: { tone: 'gray', contrast: 48, exposure: -0.1 } },
  { id: 'sepia', name: 'Sepia', look: { tone: 'sepia' } },
  { id: 'duo', name: 'Dos tintas', look: { tone: 'duo', contrast: 45 } },
  { id: 'back', name: 'Atenuada para fondo', look: { blur: 34, exposure: -0.55, saturation: -10 } },
];

/** Ajustes válidos, o null si dejan la foto como está. */
export function normalizeLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const l = { ...LOOK_NONE };
  for (const [k, [lo, hi]] of Object.entries(RANGE)) if (Number.isFinite(raw[k])) l[k] = Math.min(hi, Math.max(lo, raw[k]));
  if (TONES.includes(raw.tone)) l.tone = raw.tone;
  for (const k of ['dark', 'pale']) if (HEX.test(raw[k] || '')) l[k] = raw[k].toLowerCase();
  return l.tone || Object.keys(RANGE).some((k) => l[k] !== LOOK_NONE[k]) ? l : null;
}
export function normalizeLooks(looks) {
  if (!looks || typeof looks !== 'object' || Array.isArray(looks)) return {};
  return Object.fromEntries(Object.entries(looks).map(([id, l]) => [id, normalizeLook(l)]).filter(([, l]) => l));
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Tabla de 256 valores para un canal: luz, brillo, contraste y temperatura. */
function curve(l, heat) {
  const out = new Float32Array(256);
  const gain = 2 ** l.exposure;
  // El brillo mueve los medios sin quemar los extremos; el contraste, una curva en S.
  const gamma = 2 ** (-l.light / 100);
  const c = l.contrast / 100;
  for (let i = 0; i < 256; i += 1) {
    let v = Math.min(1, ((i / 255) ** 2.2 * gain) ** (1 / 2.2));
    v = v ** gamma;
    if (c > 0) { const s = v * v * (3 - 2 * v); v += (s - v) * c * 1.6; } else if (c < 0) v += (0.5 - v) * -c * 0.7;
    out[i] = Math.min(255, Math.max(0, v * 255 * (1 + heat)));
  }
  return out;
}

/** Media móvil en una dirección, sobre colores multiplicados por su transparencia. */
function boxPass(src, dst, n, lines, step, next, r) {
  const size = 2 * r + 1;
  for (let line = 0; line < lines; line += 1) {
    const base = line * next;
    for (let c = 0; c < 4; c += 1) {
      const at = (i) => src[base + Math.min(n - 1, Math.max(0, i)) * step + c];
      let sum = 0;
      for (let i = -r; i <= r; i += 1) sum += at(i);
      for (let i = 0; i < n; i += 1) {
        dst[base + i * step + c] = sum / size;
        sum += at(i + r + 1) - at(i - r);
      }
    }
  }
}

function blur(px, w, h, radius) {
  const r = Math.round(radius);
  if (r < 1) return;
  let a = new Float32Array(px.length);
  let b = new Float32Array(px.length);
  for (let i = 0; i < px.length; i += 4) { const k = px[i + 3] / 255; a[i] = px[i] * k; a[i + 1] = px[i + 1] * k; a[i + 2] = px[i + 2] * k; a[i + 3] = px[i + 3]; }
  for (let i = 0; i < 3; i += 1) { boxPass(a, b, w, h, 4, w * 4, r); boxPass(b, a, h, w, w * 4, 4, r); }
  for (let i = 0; i < px.length; i += 4) { const k = a[i + 3] ? 255 / a[i + 3] : 0; px[i] = a[i] * k; px[i + 1] = a[i + 1] * k; px[i + 2] = a[i + 2] * k; px[i + 3] = a[i + 3]; }
  a = null; b = null;
}

/** Aplica los ajustes a los píxeles RGBA (los cambia ahí mismo). */
export function applyLook(px, w, h, raw) {
  const l = normalizeLook(raw);
  if (!l) return px;
  if (l.blur) blur(px, w, h, (l.blur / 4000) * Math.max(w, h) / 2);
  const heat = l.warmth / 100 * 0.22;
  const R = curve(l, heat);
  const G = curve(l, 0);
  const B = curve(l, -heat);
  const sat = 1 + l.saturation / 100;
  const [d, p] = [rgb(l.dark), rgb(l.pale)];
  const alpha = l.opacity / 100;
  for (let i = 0; i < px.length; i += 4) {
    let r = R[px[i]];
    let g = G[px[i + 1]];
    let b = B[px[i + 2]];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    if (l.tone === 'gray') { r = y; g = y; b = y; } else if (l.tone === 'sepia') { r = y * 1.07; g = y * 0.93; b = y * 0.72; } else if (l.tone === 'duo') {
      const k = y / 255;
      r = d[0] + (p[0] - d[0]) * k; g = d[1] + (p[1] - d[1]) * k; b = d[2] + (p[2] - d[2]) * k;
    } else if (sat !== 1) { r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat; }
    px[i] = r; px[i + 1] = g; px[i + 2] = b; // Uint8ClampedArray: redondea y recorta
    if (alpha < 1) px[i + 3] *= alpha;
  }
  return px;
}
