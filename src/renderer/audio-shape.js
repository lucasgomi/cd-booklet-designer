// La señal de una canción, medida para dibujarla: el volumen a lo largo del tiempo y, por
// bandas, los graves y los agudos. Se descodifica en el equipo y al proyecto sólo van los
// números del dibujo (unos 20 KB), nunca el audio.
import { decodeSong } from './disc-audio.js';

const PEAKS = 1200;
const BANDS = 40;
const FRAMES = 160;
const SIZE = 2048;
const pack = (a) => btoa(Array.from(a, (v) => String.fromCharCode(v)).join(''));

/** Transformada rápida de Fourier, sobre dos listas de SIZE valores. */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len *= 2) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k += 1) {
        const [c, s] = [Math.cos(a * k), Math.sin(a * k)];
        const p = i + k;
        const q = p + len / 2;
        const [x, y] = [re[q] * c - im[q] * s, re[q] * s + im[q] * c];
        re[q] = re[p] - x; im[q] = im[p] - y;
        re[p] += x; im[p] += y;
      }
    }
  }
}

/** { peaks, spectrum } de unos canales (0 a 255). Exportada para poder probarla sin archivos. */
export function measureShape(channels, rate) {
  const n = channels[0].length;
  const at = (i) => channels.reduce((a, c) => a + c[i], 0) / channels.length;
  const peaks = new Uint8Array(Math.min(PEAKS, Math.max(1, n)));
  for (let k = 0; k < peaks.length; k += 1) {
    const [a, b] = [Math.floor((k * n) / peaks.length), Math.floor(((k + 1) * n) / peaks.length)];
    let [sum, m] = [0, 0];
    const hop = Math.max(1, Math.floor((b - a) / 2000));
    for (let i = a; i < b; i += hop) { const v = Math.abs(at(i)); sum += v * v; m += 1; }
    peaks[k] = Math.min(255, Math.round(Math.sqrt(sum / Math.max(1, m)) * 255 * 1.6));
  }
  const spectrum = new Uint8Array(BANDS * FRAMES);
  const win = Float32Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => Math.round(((40 * (Math.min(16000, rate / 2) / 40) ** (i / BANDS)) / rate) * SIZE));
  for (let f = 0; f < FRAMES && n > SIZE; f += 1) {
    const from = Math.floor(((n - SIZE) * f) / (FRAMES - 1));
    const re = Float32Array.from({ length: SIZE }, (_, i) => at(from + i) * win[i]);
    const im = new Float32Array(SIZE);
    fft(re, im);
    for (let b = 0; b < BANDS; b += 1) {
      let top = 0;
      for (let q = edges[b]; q <= Math.max(edges[b], edges[b + 1] - 1); q += 1) top = Math.max(top, Math.hypot(re[q], im[q]));
      const db = 20 * Math.log10(top / (SIZE / 4) + 1e-6); // de -70 dB a 0
      spectrum[f * BANDS + b] = Math.round(Math.min(1, Math.max(0, (db + 70) / 70)) * 255);
    }
  }
  return { peaks, spectrum };
}

/** Lo que guarda la capa de un archivo de audio. */
export async function audioShape(file) {
  const { channels, rate } = await decodeSong({ file });
  const { peaks, spectrum } = measureShape(channels, rate);
  return { name: file.name, seconds: Math.round(channels[0].length / rate), peaks: pack(peaks), bands: BANDS, frames: FRAMES, spectrum: pack(spectrum) };
}
