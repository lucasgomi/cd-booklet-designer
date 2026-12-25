// Medidas de audio: sonoridad (ITU-R BS.1770-4 / EBU R128), pico real, saturación,
// silencios y margen dinámico. Puro: canales en Float32Array de -1 a 1.

export const SILENCE = -70; // LUFS: por debajo no cuenta (puerta absoluta)
export const toDb = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
export const fromDb = (db) => 10 ** (db / 20);
const lufs = (e) => (e > 0 ? -0.691 + 10 * Math.log10(e) : -Infinity);
const energy = (l) => 10 ** ((l + 0.691) / 10);

/** Los dos filtros de la curva K para cualquier frecuencia de muestreo. */
export function kFilters(rate) {
  let k = Math.tan((Math.PI * 1681.974450955533) / rate);
  let q = 0.7071752369554196;
  const vh = 10 ** (3.999843853973347 / 20);
  const vb = vh ** 0.4996667741545416;
  let a0 = 1 + k / q + k * k;
  const shelf = [(vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  k = Math.tan((Math.PI * 38.13547087602444) / rate);
  q = 0.5003270373238773;
  a0 = 1 + k / q + k * k;
  return [shelf, [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0]];
}

/** Energía media (ya con la curva K) de cada bloque de 100 ms, sumando canales. */
export function kEnergy(channels, rate) {
  const step = Math.round(rate / 10);
  const n = Math.floor(channels[0].length / step);
  const out = new Float64Array(n);
  const [[b0, b1, b2, a1, a2], [, , , c1, c2]] = kFilters(rate);
  for (const x of channels) {
    let [x1, x2, y1, y2, z1, z2] = [0, 0, 0, 0, 0, 0];
    for (let b = 0, i = 0; b < n; b += 1) {
      let sum = 0;
      for (const end = i + step; i < end; i += 1) {
        const v = x[i];
        const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        const z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2;
        x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z;
        sum += z * z;
      }
      out[b] += sum / step;
    }
  }
  return out;
}

/** Media móvil de `size` bloques de 100 ms. */
function windows(blocks, size) {
  if (blocks.length < size) return [];
  const out = new Float64Array(blocks.length - size + 1);
  let sum = 0;
  for (let i = 0; i < blocks.length; i += 1) {
    sum += blocks[i];
    if (i >= size) sum -= blocks[i - size];
    if (i >= size - 1) out[i - size + 1] = Math.max(0, sum / size);
  }
  return out;
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Sonoridad integrada (LUFS) de uno o varios audios seguidos: el álbum se mide como un todo. */
export function integrated(...blockLists) {
  const all = blockLists.flatMap((b) => [...windows(b, 4)]);
  const loud = all.filter((e) => lufs(e) > SILENCE);
  if (!loud.length) return -Infinity;
  const gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((e) => lufs(e) > gate)));
}

/** Margen de sonoridad (LRA, EBU Tech 3342), en LU. */
export function loudnessRange(blocks) {
  const loud = [...windows(blocks, 30)].filter((e) => lufs(e) > SILENCE);
  if (loud.length < 2) return 0;
  const gate = energy(lufs(mean(loud)) - 20);
  const s = loud.filter((e) => e > gate).sort((a, b) => a - b);
  const at = (p) => lufs(s[Math.round((s.length - 1) * p)]);
  return at(0.95) - at(0.1);
}

// ------------------------------------------------------------ pico real

const PHASES = 4;
const TAPS = 24;
/** Interpolador ×4 (seno cardinal con ventana de Kaiser): una fila por fase intermedia. */
export const OVERSAMPLE = (() => {
  const bessel = (x) => { let [s, t] = [1, 1]; for (let k = 1; k < 30; k += 1) { t *= (x / (2 * k)) ** 2; s += t; } return s; };
  const beta = 7;
  return Array.from({ length: PHASES - 1 }, (_, p) => {
    const h = Float64Array.from({ length: TAPS }, (__, i) => {
      const t = i - TAPS / 2 + 1 - (p + 1) / PHASES;
      return (Math.sin(Math.PI * t) / (Math.PI * t)) * (bessel(beta * Math.sqrt(1 - (t / (TAPS / 2)) ** 2)) / bessel(beta));
    });
    const sum = h.reduce((a, b) => a + b, 0);
    return h.map((v) => v / sum);
  });
})();
/** Lo máximo que puede crecer un pico al interpolar: sirve para no mirar donde no hace falta. */
const GROWTH = Math.max(...OVERSAMPLE.map((h) => h.reduce((a, b) => a + Math.abs(b), 0)));

/**
 * Pico real de cada muestra y de los tres puntos hasta la siguiente. Llama a
 * `hit(i, valor)` sólo donde puede pasar de `floor()`.
 */
export function eachTruePeak(x, floor, hit, block = 64) {
  const n = x.length;
  for (let from = 0; from < n; from += block) {
    const to = Math.min(n, from + block);
    let top = 0;
    for (let i = Math.max(0, from - TAPS); i < Math.min(n, to + TAPS); i += 1) { const v = Math.abs(x[i]); if (v > top) top = v; }
    if (top * GROWTH <= floor()) continue;
    for (let i = from; i < to; i += 1) {
      let peak = Math.abs(x[i]);
      const base = i - TAPS / 2 + 1;
      for (const h of OVERSAMPLE) {
        let s = 0;
        for (let k = 0; k < TAPS; k += 1) { const j = base + k; if (j >= 0 && j < n) s += h[k] * x[j]; }
        s = Math.abs(s);
        if (s > peak) peak = s;
      }
      if (peak > floor()) hit(i, peak);
    }
  }
}

export function truePeak(channels) {
  let top = 0;
  for (const x of channels) eachTruePeak(x, () => top, (_, v) => { top = v; });
  return top;
}

// --------------------------------------------------- saturación y silencio

/** Tramos cortados: tres muestras seguidas o más clavadas arriba. { count, first (segundos) } */
export function clipping(channels, rate) {
  let count = 0;
  let first = null;
  for (const x of channels) {
    let run = 0;
    for (let i = 1; i <= x.length; i += 1) {
      const v = x[i];
      if (i < x.length && Math.abs(v) >= 0.985 && Math.abs(v - x[i - 1]) < 1e-4) { run += 1; continue; }
      if (run >= 2) { count += 1; const t = (i - run) / rate; if (first === null || t < first) first = t; }
      run = 0;
    }
  }
  return { count, first };
}

/** Segundos de silencio al principio y al final (por debajo de `floorDb`). */
export function silenceEdges(channels, rate, floorDb = -60) {
  const lim = fromDb(floorDb);
  const n = channels[0].length;
  const loud = (i) => channels.some((c) => Math.abs(c[i]) > lim);
  let a = 0;
  while (a < n && !loud(a)) a += 1;
  if (a === n) return { head: n / rate, tail: n / rate, all: true };
  let b = n - 1;
  while (!loud(b)) b -= 1;
  return { head: a / rate, tail: (n - 1 - b) / rate, all: false };
}

/** Dibujo de la onda: el máximo de cada uno de los `bins` tramos. */
export function envelope(channels, bins = 1200) {
  const n = channels[0].length;
  const out = new Float32Array(bins);
  for (const c of channels) {
    for (let b = 0; b < bins; b += 1) {
      for (let i = Math.floor((b * n) / bins), e = Math.floor(((b + 1) * n) / bins); i < e; i += 1) { const v = Math.abs(c[i]); if (v > out[b]) out[b] = v; }
    }
  }
  return out;
}

/** Todo lo que se enseña de una canción. `known`: el pico real, si ya se ha medido. */
export function analyze(channels, rate, known = null) {
  const blocks = kEnergy(channels, rate);
  let peak = 0;
  for (const c of channels) for (let i = 0; i < c.length; i += 1) { const v = Math.abs(c[i]); if (v > peak) peak = v; }
  const loudness = integrated(blocks);
  const tp = known ?? toDb(truePeak(channels));
  return {
    duration: channels[0].length / rate, blocks, loudness, range: loudnessRange(blocks), peak: toDb(peak), truePeak: tp,
    crest: Number.isFinite(loudness) ? tp - loudness : 0, clipping: clipping(channels, rate), silence: silenceEdges(channels, rate), envelope: envelope(channels),
  };
}
