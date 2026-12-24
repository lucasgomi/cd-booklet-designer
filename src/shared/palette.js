// Identidad visual automática: colores dominantes de una imagen, armonías
// (complementaria, análoga, monocroma, tríada), contraste WCAG y reparto de
// una paleta entre los colores de una plantilla. Todo local, sin servicios
// externos: sólo aritmética sobre los píxeles.

// ------------------------------------------------------------ conversiones

export function hexToRgb(hex) {
  let s = String(hex || '').trim().replace(/^#/, '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s.slice(0, 6), 16);
  if (!/^[0-9a-f]{6}/i.test(s) || Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function hslToRgb({ h, s, l }) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: f(h + 1 / 3) * 255, g: f(h) * 255, b: f(h - 1 / 3) * 255 };
}

const hsl = (hex) => rgbToHsl(hexToRgb(hex));
const fromHsl = (h, s, l) => rgbToHex(hslToRgb({ h, s: Math.max(0, Math.min(1, s)), l: Math.max(0, Math.min(1, l)) }));

// --------------------------------------------------------------- contraste

/** Luminancia relativa (WCAG 2.1). */
export function luminance(hex) {
  const c = hexToRgb(hex);
  if (!c) return 0;
  const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

/** Relación de contraste entre dos colores (1 a 21). */
export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Nivel WCAG para texto: 'AAA' (≥ 7), 'AA' (≥ 4,5), 'AA grande' (≥ 3, sólo
 * títulos grandes) o 'insuficiente'.
 */
export function contrastLevel(ratio) {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA grande';
  return 'insuficiente';
}

/**
 * Aclara u oscurece `fg` lo justo para llegar al contraste `min` sobre `bg`.
 * Prueba primero hacia el lado que suele funcionar (oscurecer sobre fondos
 * claros) y, si no llega, hacia el otro; si nada llega, negro o blanco.
 */
export function ensureContrast(fg, bg, min = 4.5) {
  if (contrastRatio(fg, bg) >= min) return fg.toUpperCase();
  const { h, s, l } = hsl(fg);
  const toward = (dark) => {
    for (let i = 1; i <= 20; i += 1) {
      const c = fromHsl(h, s, dark ? l * (1 - i / 20) : l + (1 - l) * (i / 20));
      if (contrastRatio(c, bg) >= min) return c;
    }
    return null;
  };
  const preferDark = luminance(bg) > 0.18;
  return toward(preferDark) || toward(!preferDark)
    || (contrastRatio('#000000', bg) >= contrastRatio('#FFFFFF', bg) ? '#000000' : '#FFFFFF');
}

// -------------------------------------------------- colores de una imagen

/**
 * Colores dominantes de los píxeles RGBA (k-medias con arranque fijo, así
 * el resultado no cambia de una vez a otra). Devuelve `[{ hex, weight }]`
 * de más a menos presente; `weight` es la fracción de la imagen.
 */
export function extractPalette(data, { k = 6, maxSamples = 6000, iterations = 12 } = {}) {
  const px = [];
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / maxSamples));
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 128) continue;
    px.push([data[o], data[o + 1], data[o + 2]]);
  }
  if (!px.length) return [];
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // Arranque «k-means++» determinista: el primero es el píxel medio y cada
  // siguiente, el más alejado de los ya elegidos.
  const mean = px.reduce((m, p) => [m[0] + p[0], m[1] + p[1], m[2] + p[2]], [0, 0, 0]).map((v) => v / px.length);
  const centers = [mean];
  while (centers.length < Math.min(k, px.length)) {
    let best = null;
    let bestD = -1;
    for (const p of px) {
      const d = Math.min(...centers.map((c) => dist(p, c)));
      if (d > bestD) { bestD = d; best = p; }
    }
    if (bestD <= 0) break;
    centers.push([...best]);
  }
  const assign = new Array(px.length).fill(0);
  for (let it = 0; it < iterations; it += 1) {
    for (let i = 0; i < px.length; i += 1) {
      let bi = 0;
      let bd = Infinity;
      for (let c = 0; c < centers.length; c += 1) {
        const d = dist(px[i], centers[c]);
        if (d < bd) { bd = d; bi = c; }
      }
      assign[i] = bi;
    }
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < px.length; i += 1) {
      const s = sums[assign[i]];
      s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3] += 1;
    }
    sums.forEach((s, c) => { if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const counts = centers.map(() => 0);
  for (const a of assign) counts[a] += 1;
  const out = centers.map((c, i) => ({ hex: rgbToHex({ r: c[0], g: c[1], b: c[2] }), weight: counts[i] / px.length }))
    .filter((c) => c.weight > 0.005)
    .sort((a, b) => b.weight - a.weight);
  // Junta los que han salido casi iguales.
  const merged = [];
  for (const c of out) {
    const twin = merged.find((m) => dist(Object.values(hexToRgb(m.hex)), Object.values(hexToRgb(c.hex))) < 18 ** 2);
    if (twin) twin.weight += c.weight; else merged.push({ ...c });
  }
  return merged;
}

// ---------------------------------------------------------------- armonías

/** Paletas derivadas de un color base. */
export function harmonies(base) {
  const { h, s, l } = hsl(base);
  const sat = Math.max(s, 0.35);
  return {
    complementaria: [base, fromHsl(h + 180, sat, l), fromHsl(h, s, Math.min(0.92, l + 0.35)), fromHsl(h + 180, sat, Math.max(0.12, l - 0.3))],
    analoga: [fromHsl(h - 30, sat, l), base, fromHsl(h + 30, sat, l), fromHsl(h, s * 0.6, Math.min(0.94, l + 0.4))],
    monocroma: [fromHsl(h, s, 0.12), fromHsl(h, s, 0.32), base, fromHsl(h, s * 0.8, 0.72), fromHsl(h, s * 0.5, 0.93)],
    triada: [base, fromHsl(h + 120, sat, l), fromHsl(h + 240, sat, l), fromHsl(h, s * 0.4, 0.94)],
  };
}

// ---------------------------------------------------- reparto por papeles

const saturation = (hex) => hsl(hex).s;

/**
 * Papeles a partir de una lista de colores: fondo (el más presente), texto
 * (el que más contrasta, corregido a 4,5:1 como mínimo), dos acentos (los
 * más vivos y distintos del fondo) y un tono apagado.
 */
export function paletteRoles(colors) {
  const list = colors.map((c) => (typeof c === 'string' ? c : c.hex)).filter(Boolean);
  if (!list.length) return null;
  const bg = list[0].toUpperCase();
  const others = list.slice(1);
  const pickText = [...others, '#111111', '#F5F2EA'].sort((a, b) => contrastRatio(b, bg) - contrastRatio(a, bg))[0];
  const text = ensureContrast(pickText, bg, 4.5);
  const vivid = others.filter((c) => c.toUpperCase() !== text && contrastRatio(c, bg) >= 1.6)
    .sort((a, b) => saturation(b) - saturation(a));
  const { h } = hsl(bg);
  const accent = ensureContrast(vivid[0] || harmonies(bg).complementaria[1], bg, 3);
  const accent2 = vivid[1] ? ensureContrast(vivid[1], bg, 2) : fromHsl(hsl(accent).h + 40, hsl(accent).s, hsl(accent).l);
  const muted = ensureContrast(fromHsl(h, Math.min(0.25, hsl(text).s), (luminance(bg) > 0.4 ? 0.42 : 0.68)), bg, 3);
  const bg2 = fromHsl(h, hsl(bg).s, luminance(bg) > 0.4 ? Math.max(0, hsl(bg).l - 0.07) : Math.min(1, hsl(bg).l + 0.07));
  return { bg, bg2, text, accent, accent2, muted };
}

// Qué papel le toca a cada control de color, por su nombre.
const ROLE_RULES = [
  [/^(bg|bgcolor|background|paper|papercolor|panel|panelcolor|listbg|card|cardcolor|plate|platecolor|base|light|mat|box|cell)$/i, 'bg'],
  [/^(bg2|bgcolor2|bgcolor1|bandcolor|bowshade|shade|stripecolor2|sleevecolor2|covercolor2)$/i, 'bg2'],
  [/(ink|text|title|fg|label|letter|engrave|tracktitle)/i, 'text'],
  [/(dim|muted|info|duration|leader|line|rule|separator|gutter|grid)/i, 'muted'],
  [/(accent|number|highlight|stamp|badge|neon|tag|marker|dot)/i, 'accent'],
];

export function roleForKey(key, index = 0) {
  for (const [re, role] of ROLE_RULES) if (re.test(key)) return role;
  return index % 2 ? 'accent2' : 'accent';
}

/**
 * Fondo sobre el que va un color de texto: el control que empieza igual
 * («headerTitleColor» → «headerColor», «badgeText» → «badge»); si no hay,
 * el fondo principal. Devuelve la clave o null.
 */
export function backgroundFor(key, keys) {
  const prefix = (key.match(/^[a-z]+/) || [''])[0];
  if (prefix && prefix !== key) {
    const partner = keys.find((k) => k !== key && (k === prefix || k === `${prefix}Color` || k === `${prefix}Bg`));
    if (partner) return partner;
  }
  return keys.find((k) => roleForKey(k) === 'bg' && k !== key) || null;
}

/**
 * Valores nuevos para los controles de color de una plantilla. `controls`
 * es su lista de secciones; `locked` las claves que no hay que tocar. Cada
 * texto se ajusta para que contraste (4,5:1) con el fondo sobre el que va.
 */
export function styleFromRoles(controls, roles, locked = []) {
  const out = {};
  const keys = [];
  let n = 0;
  for (const sec of controls || []) {
    for (const c of sec.items || []) {
      if (c.type !== 'color') continue;
      keys.push(c.key);
      if (locked.includes(c.key)) continue;
      out[c.key] = roles[roleForKey(c.key, n)] || roles.accent;
      n += 1;
    }
  }
  for (const k of Object.keys(out)) {
    if (roleForKey(k) !== 'text') continue;
    const bgKey = backgroundFor(k, keys);
    if (bgKey && out[bgKey]) out[k] = ensureContrast(out[k], out[bgKey], 4.5);
  }
  return out;
}
