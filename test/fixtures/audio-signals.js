// Señales de prueba (se calculan, no se guardan) y lo que mide ffmpeg en cada una:
// [LUFS integrados, LRA, pico real en dBTP].
export const tone = (freq, rate, n, amp = 0.5) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / rate));

export function signals() {
  const make = (rate, sec, fn) => ({ rate, channels: [0, 1].map((c) => { const f = fn(c); return Float32Array.from({ length: rate * sec }, (_, i) => f(i / rate, i)); }) });
  const noise = (seed) => { let s = seed; let y = 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; y = 0.85 * y + 0.15 * (s / 2147483648 - 1); return y; }; };
  return {
    tono: make(48000, 10, () => (t) => 0.1 * Math.sin(2 * Math.PI * 1000 * t)),
    ruido: make(44100, 24, (c) => { const n = noise(7 + c); return (t) => n() * (t < 8 ? 0.15 : t < 16 ? 1.4 : 0.5); }),
    golpes: make(48000, 16, (c) => (t) => (c ? 0.85 : 0.8) * Math.sin(2 * Math.PI * (c ? 82 : 110) * t) * Math.exp(-3 * (t % 0.5)) + 0.12 * Math.sin(2 * Math.PI * 3000 * t) * (t % 6 < 2 ? 1 : 0)),
  };
}
export const REFERENCES = { tono: [-20, 0, -20], ruido: [-11, 19.4, -0.6], golpes: [-8.3, 0.6, -0.3] };
