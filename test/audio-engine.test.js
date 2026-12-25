// Motor de audio. Las referencias de sonoridad y pico salen de ffmpeg 6 (`ebur128=peak=true`)
// con estas mismas señales: scripts/check-audio.mjs las vuelve a comparar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, integrated, kEnergy, silenceEdges, clipping, toDb, truePeak } from '../src/shared/audio/measure.js';
import { exact16, crossfade, is16bit, limit, resample, toCdPcm } from '../src/shared/audio/dsp.js';
import { gainFor, isNeutral, loudnessOf, master, normalizeMaster, shape } from '../src/shared/audio/process.js';
import { REFERENCES, signals, tone } from './fixtures/audio-signals.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} ≠ ${b} (±${tol})`);
const S = signals();

test('sonoridad, margen y pico real como ffmpeg', () => {
  for (const [name, [i, lra, tp]] of Object.entries(REFERENCES)) {
    const { channels, rate } = S[name];
    const a = analyze(channels, rate);
    near(a.loudness, i, 0.1, `${name}: LUFS`);
    near(a.range, lra, 0.3, `${name}: LRA`);
    near(a.truePeak, tp, 0.15, `${name}: dBTP`);
  }
});

test('pico real entre muestras: 3 dB por encima de lo que dicen las muestras', () => {
  const x = Float32Array.from({ length: 44100 }, (_, i) => 0.5 * Math.sin((Math.PI / 2) * i + Math.PI / 4));
  near(toDb(Math.max(...x)), -9.03, 0.01);
  near(toDb(truePeak([x.map((v, i) => v * Math.min(1, i / 4000, (44099 - i) / 4000))])), -6.02, 0.1);
});

test('silencio: sin sonoridad, sin errores', () => {
  const quiet = [new Float32Array(44100), new Float32Array(44100)];
  assert.equal(analyze(quiet, 44100).loudness, -Infinity);
  const r = master(quiet, 44100, { mode: 'track' });
  assert.equal(r.gain, 0);
  assert.ok(r.channels[0].every((v) => v === 0));
  assert.ok(toCdPcm(quiet).every((v) => v === 0)); // ni ruido de redondeo
});

test('silencios de los bordes y tramos saturados', () => {
  const x = new Float32Array(44100 * 3);
  x.set(tone(440, 44100, 44100), 44100);
  const e = silenceEdges([x], 44100);
  near(e.head, 1, 0.001); near(e.tail, 1, 0.001);
  const cut = tone(100, 44100, 44100, 2).map((v) => Math.max(-1, Math.min(1, v)));
  assert.equal(clipping([cut], 44100).count, 200); // dos por ciclo
  assert.equal(clipping([tone(100, 44100, 44100, 0.99)], 44100).count, 0);
});

test('sin ajustes no se toca ni una muestra, y de 16 bits a 16 bits es exacto', () => {
  const ints = Int16Array.from({ length: 65536 }, (_, i) => i - 32768);
  const x = Float32Array.from(ints, (v) => v / 32768);
  const r = master([x, x], 44100, {}, { report: false });
  assert.equal(r.channels[0], x);
  const pcm = new Int16Array(toCdPcm(r.channels).buffer);
  assert.ok(ints.every((v, i) => pcm[2 * i] === v && pcm[2 * i + 1] === v));
});

test('al redondear: el error no pasa de 1,5 pasos y no depende de la señal', () => {
  const x = tone(441, 44100, 44100, 0.4 / 32768); // más floja que un paso: sin ruido se perdería entera
  assert.equal(is16bit([x]), false);
  const out = new Int16Array(toCdPcm([x]).buffer);
  let corr = 0;
  let worst = 0;
  for (let i = 0; i < x.length; i += 1) { corr += out[2 * i] * x[i] * 32768; worst = Math.max(worst, Math.abs(out[2 * i] - x[i] * 32768)); }
  near(corr / x.length / 0.08, 1, 0.1, 'la señal sigue ahí:');
  assert.ok(worst <= 1.5);
  assert.deepEqual(toCdPcm([x]), toCdPcm([x])); // repetible
});

test('normalizar: llega al objetivo sin pasar del techo', () => {
  const { channels, rate } = S.golpes;
  const copy = channels.map((c) => c.slice());
  const quiet = channels.map((c) => c.map((v) => v * 0.1));
  const r = master(quiet, rate, { mode: 'track', target: -16 });
  near(r.after.loudness, -16, 0.6);
  assert.ok(r.after.truePeak <= -0.99, String(r.after.truePeak));
  const safe = master(quiet, rate, { mode: 'track', target: -6, limiter: false });
  near(safe.after.truePeak, -1, 0.02); // sin limitador se queda corto antes que saturar
  assert.equal(safe.limited, 0);
  near(master(quiet, rate, { mode: 'peak', peakTarget: -3 }).after.truePeak, -3, 0.02);
  assert.deepEqual(channels, copy); // los originales no se tocan
});

test('álbum: todas suben lo mismo y se conservan las diferencias', () => {
  const s = normalizeMaster({ mode: 'album', target: -20 });
  const songs = [0.05, 0.2].map((k) => S.ruido.channels.map((c) => c.map((v) => v * k)));
  const all = songs.map((c) => loudnessOf(shape(c, 44100, s).channels, 44100, s));
  const [a, b] = all.map((x) => gainFor(s, x, all));
  assert.equal(a, b);
  const after = songs.map((c) => kEnergy(master(c, 44100, s, { all, report: false }).channels, 44100));
  near(integrated(...after), -20, 0.1);
  near(integrated(after[1]) - integrated(after[0]), 12.04, 0.1);
});

test('limitador: ningún pico por encima, y si no hace falta no toca nada', () => {
  const { channels, rate } = S.golpes;
  const hot = channels.map((c) => c.map((v) => v * 4));
  const r = limit(hot, rate, -1);
  assert.ok(toDb(truePeak(hot)) <= -0.99);
  assert.ok(r.reduced > 6);
  const calm = [tone(300, 44100, 44100, 0.3)];
  const before = calm[0].slice();
  assert.equal(limit(calm, 44100, -1).reduced, 0);
  assert.deepEqual(calm[0], before);
});

test('ecualizador y compresor hacen lo que dicen', () => {
  const level = (f, eq) => { const [y] = master([tone(f, 44100, 44100, 0.1)], 44100, { eq, limiter: false }, { report: false }).channels; return toDb(Math.max(...y.slice(20000))) + 20; };
  near(level(40, [6, 0, 0, 0, 0]), 6, 0.5);
  near(level(1200, [0, 0, -6, 0, 0]), -6, 0.1);
  near(level(16000, [0, 0, 0, 0, 6]), 6, 0.6);
  near(level(1200, [6, 0, 0, 0, 0]), 0, 0.1);
  const c = master([tone(1000, 44100, 88200, 1)], 44100, { comp: true, threshold: -20, ratio: 4, release: 1000, limiter: false }, { report: false });
  near(c.reduced, 15, 0.5); // 20 dB por encima, a 4:1
});

test('cambio de frecuencia: nivel, limpieza y sin plegado', () => {
  for (const [from, f] of [[48000, 1000], [48000, 19000], [96000, 1000], [22050, 5000]]) {
    const [y] = resample([tone(f, from, from * 2)], from, 44100);
    assert.equal(y.length, 88200);
    let [s, c, e] = [0, 0, 0];
    const wave = (i) => (2 * Math.PI * f * i) / 44100;
    for (let i = 8000; i < 52100; i += 1) { s += y[i] * Math.sin(wave(i)); c += y[i] * Math.cos(wave(i)); }
    s /= 22050; c /= 22050;
    for (let i = 8000; i < 52100; i += 1) e += (y[i] - s * Math.sin(wave(i)) - c * Math.cos(wave(i))) ** 2;
    near(toDb(Math.hypot(s, c) / 0.5), 0, 0.01, `${from}/${f}`);
    assert.ok(10 * Math.log10(e / 44100 / 0.125) < -95, `${from}/${f}: ${10 * Math.log10(e / 44100 / 0.125)}`);
  }
  const [alias] = resample([tone(23500, 48000, 48000)], 48000, 44100);
  assert.ok(toDb(Math.max(...alias.slice(4000, 40000))) < -90);
});

test('recorte de silencios, fundidos y mezcla entre canciones', () => {
  const x = new Float32Array(44100 * 4);
  x.set(tone(440, 44100, 88200), 44100);
  const r = master([x, x], 44100, { trim: true }, { report: false });
  near(r.channels[0].length / 44100, 2.3, 0.01);
  near(r.cut.head, 0.95, 0.01);
  const f = master([tone(440, 44100, 88200)], 44100, { fadeIn: 0.5, fadeOut: 1 }, { report: false }).channels[0];
  assert.equal(f[0], 0);
  assert.ok(Math.max(...f.slice(-200).map(Math.abs)) < 0.001);
  near(Math.max(...f.slice(25000, 40000)), 0.5, 0.001);
  const m = crossfade([new Float32Array(100).fill(1)], [new Float32Array(100)])[0];
  assert.ok(m[0] > 0.99 && m[99] < 0.02 && Math.abs(m[50] - Math.SQRT1_2) < 0.02);
});

test('ajustes guardados raros: se limpian', () => {
  assert.ok(isNeutral(normalizeMaster(null)));
  const s = normalizeMaster({ mode: 'x', target: 'nada', gain: 99, eq: [1, 'a', 50], comp: 'sí', ratio: null });
  assert.deepEqual([s.mode, s.target, s.gain, s.eq, s.comp, s.ratio], ['off', -14, 24, [1, 0, 12, 0, 0], false, 2]);
});

test('16 bits leídos por Chrome: se recuperan las muestras exactas, y lo demás no se toca', () => {
  const ints = Int16Array.from({ length: 65536 }, (_, i) => i - 32768);
  const chrome = Float32Array.from(ints, (v) => (v > 0 ? v / 32767 : v / 32768));
  const pcm = new Int16Array(toCdPcm(exact16([chrome, chrome])).buffer);
  assert.ok(ints.every((v, i) => pcm[2 * i] === v && pcm[2 * i + 1] === v));
  const plain = Float32Array.from(ints, (v) => v / 32768);
  assert.deepEqual(exact16([plain.slice()])[0], plain, 'si ya eran exactas se quedan igual');
  const fine = Float32Array.from({ length: 5000 }, (_, i) => Math.sin(i / 9) * 0.7);
  assert.deepEqual(exact16([fine.slice()])[0], fine);
});
