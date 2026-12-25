// Piezas del procesado: ecualizador, compresor, limitador de pico real, fundidos,
// recorte, cambio de frecuencia y paso a 16 bits. Todas trabajan sobre los canales que
// reciben (process.js les pasa siempre copias). Puro.
import { eachTruePeak, fromDb, toDb, truePeak } from './measure.js';

// -------------------------------------------------------- ecualizador

/** Coeficientes (Audio EQ Cookbook, R. Bristow-Johnson) de una banda. */
export function band({ type, freq, gain, q = 0.9 }, rate) {
  const A = 10 ** (gain / 40);
  const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
  const [cos, sin] = [Math.cos(w), Math.sin(w)];
  if (type === 'peak') {
    const al = sin / (2 * q);
    const a0 = 1 + al / A;
    return [(1 + al * A) / a0, (-2 * cos) / a0, (1 - al * A) / a0, (-2 * cos) / a0, (1 - al / A) / a0];
  }
  const s = type === 'low' ? 1 : -1;
  const be = 2 * Math.sqrt(A) * (sin / Math.SQRT2);
  const a0 = A + 1 + s * (A - 1) * cos + be;
  return [
    (A * (A + 1 - s * (A - 1) * cos + be)) / a0, (s * 2 * A * (A - 1 - s * (A + 1) * cos)) / a0, (A * (A + 1 - s * (A - 1) * cos - be)) / a0,
    (-s * 2 * (A - 1 + s * (A + 1) * cos)) / a0, (A + 1 + s * (A - 1) * cos - be) / a0,
  ];
}

export function filter(x, [b0, b1, b2, a1, a2]) {
  let [z1, z2] = [0, 0];
  for (let i = 0; i < x.length; i += 1) {
    const v = x[i];
    const y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
}

// ---------------------------------------------------------- compresor

/** Compresor con los canales enlazados (la imagen estéreo no se mueve). Devuelve lo máximo que ha bajado, en dB. */
export function compress(channels, rate, { threshold, ratio, attack, release, knee = 6, makeup = 0 }) {
  const slope = 1 - 1 / ratio;
  const up = Math.exp(-1 / (rate * attack));
  const down = Math.exp(-1 / (rate * release));
  const make = fromDb(makeup);
  const n = channels[0].length;
  const low = fromDb(threshold - knee / 2);
  let env = 0; // dB de reducción
  let most = 0;
  for (let i = 0; i < n; i += 1) {
    let top = 0;
    for (const c of channels) { const v = Math.abs(c[i]); if (v > top) top = v; }
    let want = 0;
    if (top > low) {
      const over = 20 * Math.log10(top) - threshold;
      want = over >= knee / 2 ? slope * over : (slope * (over + knee / 2) ** 2) / (2 * knee);
    }
    const k = want > env ? up : down;
    env = k * env + (1 - k) * want;
    if (env > most) most = env;
    const g = env > 1e-4 ? Math.exp(-env * 0.11512925464970229) * make : make;
    if (g !== 1) for (const c of channels) c[i] *= g;
  }
  return most;
}

// ---------------------------------------------------------- limitador

/**
 * Limitador de pico real: mira 2 ms por delante, así no recorta la onda. Devuelve
 * { reduced: lo máximo que ha bajado en dB, truePeak: cómo queda, o null si no hacía falta }. */
export function limit(channels, rate, ceilingDb, releaseSec = 0.12) {
  const ceiling = fromDb(ceilingDb);
  const n = channels[0].length;
  const look = Math.max(8, Math.round(rate * 0.002));
  // Ganancia que pide cada muestra. El pico entre dos muestras cuenta para las dos.
  const want = new Float32Array(n).fill(1);
  let any = false;
  for (const c of channels) {
    eachTruePeak(c, () => ceiling, (i, v) => {
      any = true;
      const g = ceiling / v;
      if (g < want[i]) want[i] = g;
      if (i + 1 < n && g < want[i + 1]) want[i + 1] = g;
    });
  }
  if (!any) return { reduced: 0, truePeak: null };
  // Mínimo de los próximos `look`, soltado despacio y promediado en los mismos `look`:
  // la bajada termina justo en el pico y nunca queda por encima de lo pedido.
  const back = Math.exp(-1 / (rate * releaseSec));
  const queue = new Int32Array(n); // mínimo móvil con cola monótona
  let [qa, qb] = [0, 0];
  const ring = new Float64Array(look).fill(1);
  let sum = look;
  let g = 1;
  let least = 1;
  const at = (i) => (i < n ? want[i] : 1);
  const push = (i) => { while (qb > qa && at(queue[qb - 1]) >= at(i)) qb -= 1; queue[qb] = i; qb += 1; };
  // Arranque: lo que ya pide el principio se aplica desde la primera muestra.
  for (let i = 0; i < look && i < n; i += 1) push(i);
  if (qb > qa) { g = Math.min(1, at(queue[qa])); ring.fill(g); sum = g * look; }
  for (let i = 0; i < n; i += 1) {
    if (i + look < n) push(i + look);
    while (queue[qa] < i) qa += 1;
    const min = at(queue[qa]);
    g = Math.min(min, 1 - (1 - g) * back);
    const slot = i % look;
    sum += g - ring[slot];
    ring[slot] = g;
    const apply = Math.min(sum / look, 1);
    if (apply < least) least = apply;
    if (apply < 1) for (const c of channels) c[i] *= apply;
  }
  // La ganancia, al moverse, puede dejar algún pico unas centésimas por encima.
  const now = truePeak(channels);
  const over = now / ceiling;
  if (over > 1) for (const c of channels) for (let i = 0; i < n; i += 1) c[i] /= over;
  return { reduced: -toDb(least / Math.max(1, over)), truePeak: toDb(Math.min(now, ceiling)) };
}

// ------------------------------------------------- recorte y fundidos

export function gain(channels, db) {
  if (!db) return;
  const g = fromDb(db);
  for (const c of channels) for (let i = 0; i < c.length; i += 1) c[i] *= g;
}

/** Fundidos de entrada y salida (curva de coseno), en segundos. */
export function fade(channels, rate, inSec = 0, outSec = 0) {
  const n = channels[0].length;
  const a = Math.min(n, Math.round(inSec * rate));
  const b = Math.min(n, Math.round(outSec * rate));
  for (const c of channels) {
    for (let i = 0; i < a; i += 1) c[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
    for (let i = 0; i < b; i += 1) c[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  }
}

/** Mezcla el final de una canción con el principio de la siguiente, a potencia constante. */
export function crossfade(tail, head) {
  const n = Math.min(tail[0].length, head[0].length);
  return tail.map((t, c) => Float32Array.from({ length: n }, (_, i) => {
    const p = ((i + 0.5) / n) * (Math.PI / 2);
    return t[i] * Math.cos(p) + head[c][i] * Math.sin(p);
  }));
}

// ----------------------------------------------------------- frecuencia

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const bessel0 = (x) => { let [s, t] = [1, 1]; for (let k = 1; k < 60; k += 1) { t *= (x / (2 * k)) ** 2; s += t; if (t < s * 1e-12) break; } return s; };

/** Cambia la frecuencia de muestreo con un filtro largo (seno cardinal, Kaiser: rechazo de unos 100 dB). */
export function resample(channels, from, to) {
  if (from === to) return channels;
  const d = gcd(from, to);
  const [up, down] = [to / d, from / d];
  // Corta un poco por debajo de la mitad de la frecuencia menor.
  const cut = Math.min(1, to / from) * 0.955;
  const half = Math.ceil(48 / cut);
  const beta = 10;
  const i0 = bessel0(beta);
  const phases = Math.min(up, 1024);
  const taps = 2 * half;
  const table = new Float64Array((phases + 1) * taps);
  for (let p = 0; p <= phases; p += 1) {
    let sum = 0;
    for (let k = 0; k < taps; k += 1) {
      const t = k - half + 1 - p / phases;
      const w = Math.abs(t) >= half ? 0 : bessel0(beta * Math.sqrt(1 - (t / half) ** 2)) / i0;
      const s = t === 0 ? cut : Math.sin(Math.PI * cut * t) / (Math.PI * t);
      table[p * taps + k] = s * w;
      sum += s * w;
    }
    for (let k = 0; k < taps; k += 1) table[p * taps + k] /= sum;
  }
  const n = Math.round((channels[0].length * to) / from);
  return channels.map((x) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const pos = i * down; // en pasos de 1/up
      const base = Math.floor(pos / up);
      const row = Math.round(((pos % up) * phases) / up) * taps;
      const start = base - half + 1;
      let s = 0;
      if (start >= 0 && start + taps <= x.length) for (let k = 0; k < taps; k += 1) s += table[row + k] * x[start + k];
      else for (let k = 0; k < taps; k += 1) { const j = start + k; if (j >= 0 && j < x.length) s += table[row + k] * x[j]; }
      out[i] = s;
    }
    return out;
  });
}

// -------------------------------------------------------------- 16 bits

/** ¿Son ya valores exactos de 16 bits? Entonces no hay nada que redondear (lo que se pase de ±1 se recorta). */
export function is16bit(channels) {
  for (const c of channels) for (let i = 0; i < c.length; i += 1) { const v = c[i] * 32768; if (v !== Math.round(v)) return false; }
  return true;
}

/**
 * Chrome pasa los 16 bits a decimales dividiendo lo positivo entre 32767 y lo negativo
 * entre 32768. Si la canción viene así, se deshace (en el sitio): un archivo que ya es de
 * CD vuelve a ser exactamente el que era, y no hay que redondearlo otra vez.
 */
export function exact16(channels) {
  const list = [...new Set(channels)];
  for (const c of list) {
    for (let i = 0; i < c.length; i += 1) {
      const v = c[i] * (c[i] > 0 ? 32767 : 32768);
      if (Math.abs(v - Math.round(v)) > 0.004) return channels;
    }
  }
  for (const c of list) for (let i = 0; i < c.length; i += 1) if (c[i] > 0) c[i] = Math.round(c[i] * 32767) / 32768;
  return channels;
}

/**
 * PCM de CD (16 bits, intercalado, little-endian). Si hay que redondear añade ruido
 * triangular de ±1 LSB, para que el redondeo no suene a distorsión en lo muy flojo; lo
 * que ya es de 16 bits pasa tal cual y el silencio se queda en silencio.
 */
export function toCdPcm(channels, { dither = true } = {}) {
  const [l, r = l] = channels;
  const noise = dither && !is16bit(r === l ? [l] : [l, r]);
  const out = new Int16Array(l.length * 2);
  // Ruido repetible: la misma canción da siempre el mismo archivo.
  let seed = 0x9e3779b9;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  for (let i = 0; i < l.length; i += 1) {
    const [a, b] = [l[i], r[i]];
    if (noise && (a !== 0 || b !== 0)) {
      out[2 * i] = clamp16(a * 32768 + rnd() - rnd());
      out[2 * i + 1] = clamp16(b * 32768 + rnd() - rnd());
    } else {
      out[2 * i] = clamp16(a * 32768);
      out[2 * i + 1] = clamp16(b * 32768);
    }
  }
  return new Uint8Array(out.buffer);
}
const clamp16 = (v) => Math.max(-32768, Math.min(32767, Math.round(v)));
