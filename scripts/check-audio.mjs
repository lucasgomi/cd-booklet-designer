// Compara nuestras medidas con las de ffmpeg (hay que tenerlo instalado): node scripts/check-audio.mjs
import { spawnSync } from 'node:child_process';
import { signals } from '../test/fixtures/audio-signals.js';
import { analyze } from '../src/shared/audio/measure.js';
import { master } from '../src/shared/audio/process.js';

function ffmpeg(channels, rate) {
  const n = channels[0].length;
  const raw = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) { raw[2 * i] = channels[0][i]; raw[2 * i + 1] = channels[1][i]; }
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { input: Buffer.from(raw.buffer), maxBuffer: 1 << 28 });
  if (r.error) throw r.error;
  const s = r.stderr.toString();
  return [/I:\s+(\S+)/, /LRA:\s+(\S+)/, /Peak:\s+(\S+)/].map((re) => Number(re.exec(s.slice(s.lastIndexOf('Summary')))[1]));
}
const row = (name, channels, rate) => { const a = analyze(channels, rate); console.log(name.padEnd(22), 'aquí', [a.loudness, a.range, a.truePeak].map((v) => v.toFixed(2)).join(' / '), ' ffmpeg', ffmpeg(channels, rate).join(' / ')); };
for (const [name, { channels, rate }] of Object.entries(signals())) {
  row(name, channels, rate);
  if (name === 'golpes') row(`${name}, masterizada`, master(channels, rate, { mode: 'track', target: -11, comp: true, ratio: 3, eq: [3, 0, -2, 0, 3] }, { report: false }).channels, rate);
}
