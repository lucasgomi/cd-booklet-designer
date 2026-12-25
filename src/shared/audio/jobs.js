// Trabajos de audio que se piden al proceso en segundo plano (src/renderer/audio-worker.js).
// Entran y salen canales en Float32Array a cualquier frecuencia; se trabaja a 44,1 kHz.
import { analyze } from './measure.js';
import { resample, toCdPcm } from './dsp.js';
import { loudnessOf, master, normalizeMaster, shape } from './process.js';

export const RATE = 44100;
const JOBS = {
  /** Medidas de la canción tal como es. */
  analyze: (ch) => ({ analysis: analyze(ch, RATE) }),
  /** Lo que hace falta de cada canción para el modo álbum. */
  loudness: (ch, { settings }) => { const s = normalizeMaster(settings); return { loudness: loudnessOf(shape(ch, RATE, s).channels, RATE, s) }; },
  /** Canción masterizada. `pcm`: en 16 bits, lista para el CD; si no, en coma flotante. */
  render: (ch, { settings, all, pcm = false, report = false }) => {
    const { channels, ...info } = master(ch, RATE, settings, { all, report });
    return pcm ? { ...info, pcm: toCdPcm(channels) } : { ...info, channels };
  },
};

export function runJob(op, { channels, rate, ...options }) {
  const out = JOBS[op](rate === RATE ? channels : resample(channels, rate, RATE), options);
  // Lo grande se traspasa sin copiar (los dos canales pueden ser el mismo, si era mono).
  const list = [...(out.channels || []), out.pcm].filter(Boolean).map((x) => x.buffer);
  return { out, transfer: [...new Set(list)] };
}
