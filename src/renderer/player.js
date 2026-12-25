// Reproductor de la lista de «Grabar»: suena un archivo del equipo, enseña su
// forma de onda real (sacada del audio) y mide el nivel de cada canal
// mientras suena. Nada se simula: sin audio, los medidores están a cero.
import { h } from '../shared/dom.js';
import { icon } from './icons.js';
import { onThemeChange } from './theme.js';
import { clock, encodeWav, CD_RATE } from '../shared/audio-cd.js';
import { getPref } from './prefs.js';

const PEAKS = 480;
const MAX_WAVE = 160 * 1048576; // más grande que esto no se decodifica sólo para dibujar

let ctx = null;
let audio = null;
let analysers = [];
let song = null;       // la que está puesta
let url = null;
let hooks = { list: () => [], decode: null };
const listeners = new Set();
const peaks = new WeakMap(); // File → Float32Array | 'loading' | 'none'

const emit = (what) => { for (const fn of listeners) fn(what); };
export function onPlayer(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** list(): canciones en orden; decode(file): [izquierda, derecha] a 44,1 kHz. */
export function initPlayer(o) { hooks = { ...hooks, ...o }; }

export const playing = () => !!audio && !audio.paused && !audio.ended;
export const currentSong = () => song;
export const position = () => ({ t: audio?.currentTime || 0, d: Number.isFinite(audio?.duration) ? audio.duration : song?.duration || 0 });
export const peaksOf = (s) => { const p = s && peaks.get(s.file); return p instanceof Float32Array ? p : null; };

function setup() {
  if (audio) return;
  audio = new Audio();
  ctx = new AudioContext();
  const src = ctx.createMediaElementSource(audio);
  const split = ctx.createChannelSplitter(2);
  // Una canción mono llega por un solo canal: se sube a estéreo antes de medir.
  const up = new GainNode(ctx, { channelCount: 2, channelCountMode: 'explicit' });
  src.connect(up);
  up.connect(split);
  up.connect(ctx.destination);
  analysers = [0, 1].map((c) => { const a = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0 }); split.connect(a, c); return a; });
  for (const e of ['play', 'pause', 'loadedmetadata']) audio.addEventListener(e, () => emit('state'));
  audio.addEventListener('timeupdate', () => emit('time'));
  audio.addEventListener('ended', () => { if (!step(1)) emit('state'); });
}

/** Forma de onda: el pico de cada tramo. Se calcula una vez por archivo. */
async function computePeaks(s) {
  if (peaks.has(s.file) || !hooks.decode || s.file.size > MAX_WAVE) return;
  peaks.set(s.file, 'loading');
  try {
    const { channels: [l, r] } = await hooks.decode(s);
    const out = new Float32Array(PEAKS);
    const n = l.length / PEAKS;
    for (let i = 0; i < PEAKS; i += 1) {
      let m = 0;
      const end = Math.min(l.length, Math.floor((i + 1) * n));
      for (let j = Math.floor(i * n); j < end; j += 4) { const v = Math.max(Math.abs(l[j]), Math.abs(r[j])); if (v > m) m = v; }
      out[i] = m;
    }
    peaks.set(s.file, out);
  } catch {
    peaks.set(s.file, 'none');
  }
  emit('wave');
}

function load(s, src) {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(src || s.file);
  audio.src = url;
}

/** Pone y hace sonar una canción de la lista. */
export async function play(s) {
  setup();
  ctx.resume();
  if (song !== s) { song = s; load(s); emit('song'); }
  try {
    await audio.play();
  } catch (e) {
    // Lo que el reproductor no abre (AIFF) se decodifica y suena como WAV.
    if (song === s && e.name === 'NotSupportedError' && hooks.decode) {
      try { load(s, new Blob([encodeWav((await hooks.decode(s)).channels, CD_RATE)], { type: 'audio/wav' })); await audio.play(); } catch { emit('error'); }
    } else if (e.name !== 'AbortError') emit('error');
  }
  computePeaks(s);
}
export function toggle() {
  if (playing()) { audio.pause(); return; }
  const s = song || hooks.list()[0];
  if (s) play(s);
}
export function pause() { audio?.pause(); }
export function seek(t) { if (audio && song) { audio.currentTime = Math.max(0, Math.min(position().d, t)); emit('time'); } }
/** Anterior (-1) o siguiente (1). Devuelve si había. */
export function step(d) {
  const all = hooks.list();
  const next = all[all.indexOf(song) + d];
  if (d < 0 && audio?.currentTime > 3) { seek(0); return true; }
  if (!next) return false;
  play(next);
  return true;
}
/** La canción puesta ya no está en la lista. */
export function forgetMissing() {
  if (!song || hooks.list().includes(song)) return;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  song = null;
  emit('song');
}

const buf = new Float32Array(2048);
/** Nivel de cada canal ahora mismo: { rms, peak } en dBFS (−60 = silencio). */
export function levels() {
  if (!playing()) return [{ rms: -60, peak: -60 }, { rms: -60, peak: -60 }];
  return analysers.map((a) => {
    a.getFloatTimeDomainData(buf);
    let sum = 0;
    let top = 0;
    for (const v of buf) { sum += v * v; if (Math.abs(v) > top) top = Math.abs(v); }
    const db = (x) => Math.max(-60, 20 * Math.log10(x || 1e-6));
    return { rms: db(Math.sqrt(sum / buf.length)), peak: db(top) };
  });
}

// ------------------------------------------------------------- medidores

const calm = () => getPref('reduceMotion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Prepara el lienzo a la resolución de la pantalla y devuelve su contexto. */
function fit(canvas) {
  const k = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const hh = canvas.clientHeight;
  if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(hh * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(hh * k); }
  const g = canvas.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, w, hh);
  return { g, w, hh };
}

/** Barras de pico y nivel medio, con escala en dB. */
function drawBars(canvas, state, colors) {
  const { g, w, hh } = fit(canvas);
  const x = (db) => ((db + 60) / 60) * w;
  const bar = Math.max(4, (hh - 5) / 2);
  state.forEach((c, i) => {
    const y = i * (bar + 5);
    g.fillStyle = colors.off;
    g.fillRect(0, y, w, bar);
    for (const [from, to, color] of [[-60, -12, colors.ok], [-12, -3, colors.warn], [-3, 0, colors.bad]]) {
      if (c.rms <= from) break;
      g.fillStyle = color;
      g.fillRect(x(from), y, x(Math.min(to, c.rms)) - x(from), bar);
    }
    if (c.hold > -59) { g.fillStyle = c.hold > -1 ? colors.bad : colors.text; g.fillRect(Math.min(w - 2, x(c.hold)), y, 2, bar); }
  });
}

/** Aguja de vúmetro: 0 VU = −18 dBFS de nivel medio, escala de −20 a +3. */
function drawNeedles(canvas, state, colors) {
  const { g, w, hh } = fit(canvas);
  const two = w > 150;
  const each = two ? (w - 8) / 2 : w;
  (two ? state : [{ rms: Math.max(state[0].rms, state[1].rms) }]).forEach((c, i) => {
    const x0 = i * (each + 8);
    const cx = x0 + each / 2;
    // Arco ancho y poco hondo, como en un vúmetro de verdad.
    const R = each * 0.66;
    const cy = hh * 0.34 + R;
    g.fillStyle = '#efe2c4';
    g.beginPath();
    g.roundRect(x0, 0, each, hh, 4);
    g.fill();
    g.save();
    g.clip();
    const ang = (vu) => -Math.PI / 2 + ((10 ** (vu / 20) - 0.72) / 0.72) * 0.62;
    const at = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    g.lineWidth = 1.6;
    for (const [a, b, col] of [[-20, 0, '#3a3226'], [0, 3, '#b3261e']]) { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, R, ang(a), ang(b)); g.stroke(); }
    for (const v of [-20, -10, -7, -5, -3, 0, 3]) {
      g.strokeStyle = v >= 0 ? '#b3261e' : '#3a3226';
      g.beginPath(); g.moveTo(...at(ang(v), R)); g.lineTo(...at(ang(v), R + 5)); g.stroke();
    }
    const vu = Math.max(-26, Math.min(4, c.rms + 18));
    g.strokeStyle = '#1b1712';
    g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(...at(ang(vu), R + 3)); g.stroke();
    g.fillStyle = '#3a3226';
    g.font = `600 ${Math.max(8, hh * 0.17)}px ${colors.font}`;
    g.textAlign = 'left';
    g.fillText(two ? `VU ${i ? 'D' : 'I'}` : 'VU', x0 + 5, hh - 5);
    g.restore();
  });
}

/** Medidor estéreo. En el tema Analog, de aguja; en los demás, de barras. */
export function meter(cls = '') {
  const canvas = h('canvas', { class: `meter ${cls}`, role: 'img', 'aria-label': 'Nivel de audio de ambos canales' });
  let state = [0, 1].map(() => ({ rms: -60, hold: -60, at: 0 }));
  let raf = 0;
  let last = 0;
  let colors = null;
  const draw = () => (document.documentElement.dataset.theme === 'analog' ? drawNeedles : drawBars)(canvas, state, colors);
  const tick = (now) => {
    raf = 0;
    if (!canvas.isConnected) return;
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    const lv = levels();
    let moving = playing();
    state = state.map((s, i) => {
      // Sube deprisa y baja despacio, como un medidor de verdad (unos 300 ms).
      const k = 1 - Math.exp(-dt / (lv[i].rms > s.rms ? 0.06 : 0.22));
      const rms = s.rms + (lv[i].rms - s.rms) * k;
      let { hold, at } = s;
      if (lv[i].peak >= hold) { hold = lv[i].peak; at = now; } else if (now - at > 900) hold = Math.max(-60, hold - 30 * dt);
      if (rms > -59.5 || hold > -59) moving = true;
      return { rms, hold, at };
    });
    if (canvas.clientWidth && (!calm() || now - (tick.shown || 0) > 500)) { tick.shown = now; draw(); }
    if (moving) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    colors ||= { ok: css('--ok'), warn: css('--warn'), bad: css('--bad'), text: css('--text'), off: css('--sunken'), font: css('--font-ui') };
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };
  onPlayer((w) => { if (w === 'state') wake(); });
  onThemeChange(() => { colors = null; setTimeout(wake, 60); });
  new ResizeObserver(wake).observe(canvas);
  return canvas;
}

// ------------------------------------------------------ barra de transporte

const btn = (ic, label, fn, cls = '') => {
  const b = h('button', { type: 'button', class: `icon ${cls}`, title: label, 'aria-label': label }, icon(ic, { size: 20 }));
  b.addEventListener('click', fn);
  return b;
};

/** Onda + transporte + tiempos + medidor. */
export function transport() {
  const wave = h('canvas', { class: 'tr-wave' });
  const pos = h('input', { type: 'range', class: 'tr-seek', min: 0, max: 1000, value: 0, 'aria-label': 'Posición en la canción' });
  const now = h('span', { class: 'tr-time' });
  const total = h('span', { class: 'tr-time' });
  const name = h('b', {});
  const sub = h('small', {});
  const cover = h('div', { class: 'tr-cover' });
  const main = btn('play', 'Reproducir', toggle, 'tr-play');
  const prev = btn('prev', 'Anterior', () => step(-1), 'ghost');
  const next = btn('next', 'Siguiente', () => step(1), 'ghost');
  let art = null;

  const drawWave = () => {
    if (!wave.clientWidth) return;
    const { g, w, hh } = fit(wave);
    const p = peaksOf(song);
    const { t, d } = position();
    const done = d ? (t / d) * w : 0;
    const mid = hh / 2;
    const on = css('--ink');
    const off = css('--line-2');
    if (!p) { g.fillStyle = off; g.fillRect(0, mid - 1, w, 2); g.fillStyle = on; g.fillRect(0, mid - 1, done, 2); return; }
    const bars = Math.floor(w / 3);
    for (let i = 0; i < bars; i += 1) {
      const a = Math.floor((i / bars) * p.length);
      const b = Math.max(a + 1, Math.floor(((i + 1) / bars) * p.length));
      let m = 0;
      for (let j = a; j < b; j += 1) m = Math.max(m, p[j]);
      const y = Math.max(1, m * (mid - 2));
      g.fillStyle = i * 3 < done ? on : off;
      g.fillRect(i * 3, mid - y, 2, y * 2);
    }
  };
  const paintTime = () => {
    const { t, d } = position();
    now.textContent = clock(t);
    total.textContent = song ? clock(d) : '';
    pos.value = d ? (t / d) * 1000 : 0;
    pos.setAttribute('aria-valuetext', `${clock(t)} de ${clock(d)}`);
    drawWave();
  };
  const paint = () => {
    const on = playing();
    main.replaceChildren(icon(on ? 'pause' : 'play', { size: 22 }));
    main.title = on ? 'Pausa' : 'Reproducir';
    main.setAttribute('aria-label', main.title);
    const any = hooks.list().length > 0;
    for (const b of [main, prev, next, pos]) b.disabled = !any;
    for (const el of [name, sub]) el.toggleAttribute('data-raw', !!song);
    name.textContent = song ? song.tags.title || song.name : any ? 'Ninguna canción en reproducción' : 'Sin canciones';
    sub.textContent = song ? song.tags.artist || song.name : any ? 'Pulsa el número de una canción para reproducirla' : 'No hay canciones cargadas';
    paintTime();
  };
  const paintCover = () => {
    if (art) { URL.revokeObjectURL(art); art = null; }
    if (song?.picture) art = URL.createObjectURL(song.picture);
    cover.replaceChildren(art ? h('img', { src: art, alt: '' }) : icon('disc', { size: 26 }));
  };
  pos.addEventListener('input', () => seek((pos.value / 1000) * position().d));
  onPlayer((w) => { if (w === 'time') paintTime(); else if (w === 'wave') drawWave(); else { if (w === 'song') paintCover(); paint(); } });
  onThemeChange(() => setTimeout(drawWave, 60));
  new ResizeObserver(drawWave).observe(wave);
  paintCover();
  paint();
  const el = h('div', { class: 'transport' }, cover,
    h('div', { class: 'tr-ctl' }, prev, main, next),
    h('div', { class: 'tr-name' }, name, sub),
    h('div', { class: 'tr-pos' }, now, h('div', { class: 'tr-track' }, wave, pos), total),
    meter('tr-meter'));
  el.refresh = paint;
  return el;
}

/** Mini reproductor del raíl: sale mientras suena algo y estás en otro espacio. */
export function railPlayer(host) {
  const paint = () => {
    if (!song) { host.replaceChildren(); return; }
    if (!host.firstChild) host.append(meter('rail-meter'), btn('pause', 'Pausa', toggle, 'ghost'));
    const b = host.lastChild;
    const on = playing();
    b.replaceChildren(icon(on ? 'pause' : 'play', { size: 18 }));
    b.title = `${on ? 'Pausa' : 'Continuar'}: ${song.tags.title || song.name}`;
    b.setAttribute('aria-label', b.title);
  };
  onPlayer((w) => { if (w === 'song' || w === 'state') paint(); });
}
