// Las canciones, de su archivo al CD: descodificar, medir y masterizar. Es el único
// camino: lo usan la comparación, los WAV, las imágenes de disco y la grabación, así que
// lo que se oye es lo que sale. Los archivos originales no se tocan nunca.
import { decodeAiff } from '../shared/audio-cd.js';
import { RATE } from '../shared/audio/jobs.js';
import { isNeutral, normalizeMaster } from '../shared/audio/process.js';
import { crossfade, exact16, toCdPcm } from '../shared/audio/dsp.js';
import { sectorJoiner } from '../shared/disc-image.js';
import { SECTORS_PER_SEC } from '../shared/disc-burn.js';

// ------------------------------------------------------------- ajustes

const KEY = 'cdb-sound';
let common = normalizeMaster((() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })());
export const commonSound = () => common;
export function setCommonSound(patch) {
  common = normalizeMaster({ ...common, ...patch });
  try { localStorage.setItem(KEY, JSON.stringify(common)); } catch { /* sin almacenamiento */ }
}
/** Ajustes de una canción: los suyos, si los tiene, o los de todas. */
export const soundOf = (song) => song.sound || common;

// ------------------------------------------------- proceso en segundo plano

const aborted = () => Object.assign(new Error('cancelado'), { name: 'AbortError' });
let worker = null;
let last = Promise.resolve();
let seq = 0;

/** Un trabajo cada vez. Cancelar para el proceso de verdad (se arranca otro para el siguiente). */
function run(op, data, transfer, signal) {
  const go = () => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(aborted()); return; }
    worker ||= new Worker(new URL('./audio-worker.js', import.meta.url), { type: 'module' });
    const w = worker;
    const id = (seq += 1);
    const end = (fn, v) => { w.onmessage = null; w.onerror = null; signal?.removeEventListener('abort', stop); fn(v); };
    const kill = () => { w.terminate(); if (worker === w) worker = null; };
    function stop() { kill(); end(reject, aborted()); }
    signal?.addEventListener('abort', stop);
    w.onmessage = (e) => { if (e.data.id === id) { if (e.data.error) end(reject, new Error(e.data.error)); else end(resolve, e.data.out); } };
    w.onerror = (e) => { kill(); end(reject, new Error(e.message || 'No se ha podido procesar el audio')); };
    w.postMessage({ id, op, data }, transfer);
  });
  const p = last.then(go, go);
  last = p.catch(() => {});
  return p;
}

// -------------------------------------------------------- descodificar

/**
 * Canales de la canción, a su frecuencia original si se conoce: así el cambio a 44,1 kHz
 * lo hace nuestro filtro y no el del navegador. { channels: [L, R], rate }.
 */
export async function decodeSong(song) {
  const bytes = await song.file.arrayBuffer();
  let audio;
  const rate = song.info?.rate;
  // Por debajo de 44,1 kHz se deja al navegador: un AAC-HE dice la mitad de la que tiene.
  const native = rate >= RATE && rate <= 192000 ? rate : RATE;
  try {
    let ctx;
    try { ctx = new OfflineAudioContext(2, 1, native); } catch { ctx = new OfflineAudioContext(2, 1, RATE); }
    audio = await ctx.decodeAudioData(bytes.slice(0));
  } catch {
    const aiff = decodeAiff(new Uint8Array(bytes)); // los navegadores no lo abren
    if (!aiff) throw new Error('El formato no es compatible o el archivo está dañado');
    if (aiff.channels.length <= 2) return { channels: [aiff.channels[0], aiff.channels.at(-1)], rate: aiff.rate };
    audio = new AudioBuffer({ numberOfChannels: aiff.channels.length, length: aiff.channels[0].length, sampleRate: aiff.rate });
    aiff.channels.forEach((c, i) => audio.copyToChannel(c, i));
  }
  if (audio.numberOfChannels > 2) { // más de dos canales: mezcla estándar a estéreo
    const off = new OfflineAudioContext(2, audio.length, audio.sampleRate);
    const src = new AudioBufferSourceNode(off, { buffer: audio });
    src.connect(off.destination);
    src.start();
    audio = await off.startRendering();
  }
  const l = audio.getChannelData(0);
  return { channels: exact16([l, audio.numberOfChannels > 1 ? audio.getChannelData(1) : l]), rate: audio.sampleRate };
}
const buffers = ({ channels }) => [...new Set(channels.map((c) => c.buffer))];
async function job(op, song, options, signal) {
  if (signal?.aborted) throw aborted();
  const src = await decodeSong(song);
  return run(op, { ...src, ...options }, buffers(src), signal);
}

// --------------------------------------------------------------- medir

const measured = new WeakMap(); // File → { analysis }
export const analysisOf = (song) => measured.get(song.file)?.analysis || null;
export async function analyzeSong(song, { signal } = {}) {
  if (!analysisOf(song)) measured.set(song.file, { ...measured.get(song.file), ...await job('analyze', song, {}, signal) });
  return analysisOf(song);
}

/** Medidas de todas las del álbum, ya ecualizadas; sólo se repiten si cambia lo que influye. */
async function albumLoudness(songs, settings, { signal, onProgress } = {}) {
  const { trim, trimFloor, eq, comp, threshold, ratio, attack, release, makeup, limiter } = settings;
  const key = JSON.stringify([trim, trim && trimFloor, eq, comp && [threshold, ratio, attack, release, makeup], limiter]);
  const out = [];
  for (const [i, s] of songs.entries()) {
    const m = measured.get(s.file) || {};
    if (m.key !== key) {
      onProgress?.(i, songs.length);
      const { loudness } = await job('loudness', s, { settings }, signal);
      measured.set(s.file, { ...measured.get(s.file), key, loudness });
    }
    out.push(measured.get(s.file).loudness);
  }
  return out;
}

/** Canción con sus ajustes. `album`: todas las de la lista (para el modo álbum). */
export async function renderSong(song, { album = [song], signal, onProgress, pcm = false, report = false } = {}) {
  const settings = soundOf(song);
  const mates = settings.mode === 'album' ? album.filter((s) => soundOf(s) === settings && !s.error) : [];
  const all = mates.length ? await albumLoudness(mates, settings, { signal, onProgress }) : null;
  return job('render', song, { settings, all, pcm, report }, signal);
}

/** Lo que durará en el CD: con el recorte de silencios, si ya se ha medido. */
export function lengthOf(song) {
  const s = soundOf(song);
  const a = analysisOf(song);
  if (!s.trim || !a || a.silence.all || s.trimFloor !== -60) return song.duration || 0;
  return Math.max(1, a.duration - Math.max(0, a.silence.head - 0.05) - Math.max(0, a.silence.tail - 0.25));
}
export const isTouched = (song) => !isNeutral(soundOf(song));

// ------------------------------------------------------------- un disco

/**
 * Pistas de un CD, en orden y de una en una: { index, pcm, gap }. `pcm` va en 16 bits y en
 * sectores enteros, sin cortes entre canciones si no hay pausa; `gap`, los sectores de
 * silencio que van después. Con `gapSec` negativo, el final de cada canción se mezcla con
 * el principio de la siguiente, y la pista nueva empieza con la mezcla. Una canción que no
 * se lee se avisa con `onError` y se salta; sin él, se para todo.
 */
export async function* discTracks(songs, { gapSec = 0, onError = null, onSong, ...options } = {}) {
  const overlap = Math.max(0, -gapSec);
  const joiner = sectorJoiner(gapSec);
  const after = Math.round(Math.max(0, gapSec) * SECTORS_PER_SEC);
  let held = null;
  const out = (last) => {
    const pcm = held.pcm || toCdPcm(held.channels);
    return { index: held.index, pcm: joiner.add(pcm, last), gap: last ? 0 : after };
  };
  for (const [index, song] of songs.entries()) {
    onSong?.(index, song);
    let next;
    try {
      next = { index, ...await renderSong(song, { ...options, pcm: !overlap }) };
    } catch (e) {
      if (e.name === 'AbortError' || !onError) throw Object.assign(e, { song });
      onError(song, e);
      continue;
    }
    if (held) {
      if (overlap) {
        const [a, b] = [held.channels, next.channels];
        const n = Math.floor(Math.min(overlap * RATE, a[0].length / 3, b[0].length / 3));
        const mix = crossfade(a.map((c) => c.subarray(c.length - n)), b.map((c) => c.subarray(0, n)));
        held.channels = a.map((c) => c.subarray(0, c.length - n));
        next.channels = b.map((c, k) => { const x = c.slice(); x.set(mix[k]); return x; });
      }
      yield out(false);
    }
    held = next;
  }
  if (held) yield out(true);
}
