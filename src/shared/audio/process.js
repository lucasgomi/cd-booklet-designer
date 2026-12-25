// La cadena de masterización, la misma para escuchar, guardar y grabar:
//   recorte → ecualizador → compresor → volumen → fundidos → limitador.
// Sin ajustes no toca nada: las muestras salen tal como entraron. Puro.
import { analyze, integrated, kEnergy, silenceEdges, toDb, truePeak } from './measure.js';
import { band, compress, fade, filter, gain, limit } from './dsp.js';

export const EQ_BANDS = [
  { type: 'low', freq: 90, name: 'Graves' }, { type: 'peak', freq: 300, name: 'Medios bajos' }, { type: 'peak', freq: 1200, name: 'Medios' },
  { type: 'peak', freq: 4000, name: 'Presencia' }, { type: 'high', freq: 10000, name: 'Agudos' },
];

/** Sin ajustes. `mode`: off | track (cada canción) | album (todas lo mismo) | peak (por pico). */
export const NEUTRAL = Object.freeze({
  mode: 'off', target: -14, peakTarget: -1, gain: 0,
  eq: Object.freeze([0, 0, 0, 0, 0]),
  comp: false, threshold: -20, ratio: 2, attack: 15, release: 180, makeup: 0,
  limiter: true, ceiling: -1,
  trim: false, trimFloor: -60, fadeIn: 0, fadeOut: 0,
});
const RANGE = {
  target: [-30, -6], peakTarget: [-12, 0], gain: [-24, 24], threshold: [-50, 0], ratio: [1, 10], attack: [0.5, 100], release: [20, 1000], makeup: [0, 18],
  ceiling: [-6, -0.1], trimFloor: [-80, -36], fadeIn: [0, 20], fadeOut: [0, 20],
};
const num = (v, [a, b], d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(b, Math.max(a, Number(v))) : d);

/** Completa y limpia unos ajustes guardados. */
export function normalizeMaster(m = {}) {
  const s = m && typeof m === 'object' ? m : {};
  const out = { ...NEUTRAL, mode: ['off', 'track', 'album', 'peak'].includes(s.mode) ? s.mode : 'off' };
  for (const [k, r] of Object.entries(RANGE)) out[k] = num(s[k], r, NEUTRAL[k]);
  for (const k of ['comp', 'limiter', 'trim']) out[k] = typeof s[k] === 'boolean' ? s[k] : NEUTRAL[k];
  out.eq = NEUTRAL.eq.map((d, i) => num(s.eq?.[i], [-12, 12], d));
  return out;
}

const shapes = (s) => s.eq.some(Boolean) || s.comp;
/** ¿No cambia nada? Entonces la canción va al CD tal como está. */
export const isNeutral = (s) => s.mode === 'off' && !s.gain && !shapes(s) && !s.trim && !s.fadeIn && !s.fadeOut;

/** Primera mitad: recorte, ecualizador y compresor. Devuelve copias. */
export function shape(channels, rate, s) {
  let [from, to] = [0, channels[0].length];
  if (s.trim) {
    const e = silenceEdges(channels, rate, s.trimFloor);
    // Se deja un pelo: 50 ms delante y 250 detrás, para no comerse el ataque ni la cola.
    if (!e.all) { from = Math.max(0, Math.floor((e.head - 0.05) * rate)); to = Math.min(to, Math.ceil(to - (e.tail - 0.25) * rate)); }
  }
  const out = channels.map((c) => c.slice(from, to));
  EQ_BANDS.forEach((b, i) => { if (s.eq[i]) for (const c of out) filter(c, band({ ...b, gain: s.eq[i] }, rate)); });
  const reduced = s.comp ? compress(out, rate, { ...s, attack: s.attack / 1000, release: s.release / 1000 }) : 0;
  return { channels: out, reduced, cut: { head: from / rate, tail: (channels[0].length - to) / rate } };
}

/** Lo que hay que saber de una canción ya ecualizada para calcular el volumen (el pico, sólo si hace falta). */
export const loudnessOf = (channels, rate, s) => ({ blocks: kEnergy(channels, rate), truePeak: s.mode === 'peak' || !s.limiter ? toDb(truePeak(channels)) : -Infinity });

/**
 * dB que hay que subir o bajar. `one`: { blocks, truePeak } de la canción; `all`, los de
 * todo el álbum. Sin limitador no se pasa nunca del techo: antes se queda corto.
 */
export function gainFor(s, one, all = [one]) {
  if (s.mode === 'off') return s.gain;
  let g = 0;
  const album = s.mode === 'album';
  const peak = album ? Math.max(...all.map((x) => x.truePeak)) : one.truePeak;
  if (s.mode === 'peak') g = Number.isFinite(peak) ? s.peakTarget - peak : 0;
  else {
    const now = integrated(...(album ? all : [one]).map((x) => x.blocks));
    g = Number.isFinite(now) ? s.target - now : 0;
    if (!s.limiter && Number.isFinite(peak)) g = Math.min(g, s.ceiling - peak);
  }
  return g + s.gain;
}

/** Segunda mitad, sobre lo que devolvió `shape`: volumen, fundidos y limitador. */
export function finish(channels, rate, s, db) {
  gain(channels, db);
  fade(channels, rate, s.fadeIn, s.fadeOut);
  // Si sólo se ha bajado, el techo es el de no saturar: lo que ya venía alto se respeta.
  return s.limiter ? limit(channels, rate, db > 0 || shapes(s) ? s.ceiling : Math.max(s.ceiling, -0.1)) : { reduced: 0, truePeak: null };
}

/** La cadena entera. `all`: medidas de las demás canciones, para el modo álbum. */
export function master(channels, rate, settings, { all = null, report = true } = {}) {
  const s = normalizeMaster(settings);
  if (isNeutral(s)) return { channels, gain: 0, limited: 0, reduced: 0, cut: { head: 0, tail: 0 }, after: report ? analyze(channels, rate) : null };
  const a = shape(channels, rate, s);
  const db = gainFor(s, s.mode === 'off' ? null : loudnessOf(a.channels, rate, s), all || undefined);
  const lim = finish(a.channels, rate, s, db);
  return { ...a, gain: db, limited: lim.reduced, after: report ? analyze(a.channels, rate, lim.truePeak) : null };
}
