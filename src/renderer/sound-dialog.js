// «Sonido»: escuchar cada canción como es y como quedará, igualar la sonoridad y, si se
// quiere, ajustar a mano. Todo son ajustes que se guardan aparte: los archivos no cambian.
import { locale } from './i18n.js';
import { h, button, row, select, toggle, numberInput, propSection, toast } from './ui.js';
import { icon } from './icons.js';
import { clock } from '../shared/audio-cd.js';
import { EQ_BANDS, NEUTRAL, isNeutral, normalizeMaster } from '../shared/audio/process.js';
import { analysisOf, analyzeSong, commonSound, decodeSong, renderSong, setCommonSound, soundOf } from './disc-audio.js';
import { pause as stopPlayer } from './player.js';
import { errorText } from '../shared/error-text.js';

const PRESETS = [
  { id: 'off', name: 'Sin procesar', text: 'Solo conversión a CD-Audio', set: {} },
  { id: 'album', name: 'Álbum', text: 'Misma ganancia para todas las canciones: conserva las diferencias entre ellas', set: { mode: 'album', target: -14 } },
  { id: 'mix', name: 'Recopilatorio', text: 'Todas las canciones con la misma sonoridad', set: { mode: 'track', target: -14 } },
  { id: 'car', name: 'Automóvil', text: 'Mayor sonoridad y menor rango dinámico', set: { mode: 'track', target: -11, comp: true, threshold: -22, ratio: 2.2, attack: 15, release: 200 } },
  { id: 'voice', name: 'Voz', text: 'Conferencias y audiolibros: ecualización y nivel uniforme para la voz', set: { mode: 'track', target: -16, comp: true, threshold: -26, ratio: 3, attack: 8, release: 160, eq: [-4, -1, 0, 3, 0] } },
];
const same = (a, b) => JSON.stringify(normalizeMaster(a)) === JSON.stringify(normalizeMaster(b));
const db = (v, unit = 'dB') => (Number.isFinite(v) ? `${v.toFixed(1).replace('.', ',').replace('-', '−')} ${unit}` : 'silencio');
const signed = (v) => `${v > 0 ? '+' : ''}${db(v)}`;

/** songs: las de la lista; song: la que se abre. onChange: algún ajuste ha cambiado; onClose, al cerrar. */
export function openSound({ songs, song, onChange = () => {}, onClose = () => {} }) {
  if (!songs.length) return;
  let cur = song || songs[0];
  let only = !!cur.sound; // se ajusta sólo esta canción
  let after = null; // resultado del último cálculo
  let before = null; // { channels, rate } de la original
  let busy = null; // AbortController del cálculo en marcha
  let measuring = null; // AbortController de «Medir todas»
  let failed = '';
  let timer = 0;
  let side = 'after';
  let matched = true;

  // --------------------------------------------------------- escuchar A/B
  let ctx = null;
  let nodes = null; // lo que suena ahora
  let at = 0; // segundos, en el resultado
  let raf = 0;
  const length = () => (after ? after.channels[0].length / 44100 : cur.duration || 0);
  const now = () => (nodes ? Math.min(length(), nodes.from + ctx.currentTime - nodes.t0) : at);

  function levelsFor() {
    // Con la sonoridad igualada se baja la más alta: así no gana la que suena más fuerte.
    const a = analysisOf(cur);
    const diff = matched && a && after?.after && Number.isFinite(a.loudness) && Number.isFinite(after.after.loudness) ? after.after.loudness - a.loudness : 0;
    return { before: 10 ** (Math.min(0, diff) / 20), after: 10 ** (-Math.max(0, diff) / 20) };
  }
  function applySide() {
    if (nodes) {
      const g = levelsFor();
      for (const k of ['before', 'after']) nodes[k].gain.setTargetAtTime(k === side ? g[k] : 0, ctx.currentTime, 0.008);
    }
    for (const b of abBtns) { const on = b.dataset.side === side; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    drawWave();
  }
  function stop({ keep = true } = {}) {
    if (!nodes) return;
    at = keep ? now() : 0;
    for (const s of nodes.sources) { s.onended = null; s.stop(); }
    nodes.out.disconnect();
    nodes = null;
    cancelAnimationFrame(raf);
    paintPlay();
  }
  function start() {
    if (!after || !before) return;
    stopPlayer();
    ctx ||= new AudioContext();
    ctx.resume();
    if (at >= length() - 0.05) at = 0;
    const out = new GainNode(ctx);
    out.connect(ctx.destination);
    nodes = { sources: [], from: at, t0: ctx.currentTime + 0.03, out, meters: {} };
    const g = levelsFor();
    for (const [k, channels, rate, offset] of [['before', before.channels, before.rate, after.cut.head], ['after', after.channels, 44100, 0]]) {
      const buffer = new AudioBuffer({ numberOfChannels: 2, length: channels[0].length, sampleRate: rate });
      channels.forEach((c, i) => buffer.copyToChannel(c, i));
      const src = new AudioBufferSourceNode(ctx, { buffer });
      const gain = new GainNode(ctx, { gain: k === side ? g[k] : 0 });
      const split = ctx.createChannelSplitter(2);
      src.connect(gain).connect(out);
      src.connect(split); // el medidor mira la señal de verdad, sin igualar
      nodes.meters[k] = [0, 1].map((c) => { const a = new AnalyserNode(ctx, { fftSize: 2048 }); split.connect(a, c); return a; });
      nodes[k] = gain;
      nodes.sources.push(src);
      src.start(nodes.t0, at + offset);
    }
    nodes.sources[1].onended = () => { stop({ keep: false }); drawWave(); };
    paintPlay();
    tick();
  }
  const seek = (t) => { const was = !!nodes; stop(); at = Math.max(0, Math.min(length() - 0.1, t)); if (was) start(); drawWave(); };

  const data = new Float32Array(2048);
  function tick() {
    if (!nodes) return;
    nodes.meters[side].forEach((a, c) => {
      a.getFloatTimeDomainData(data);
      let top = 0;
      for (const v of data) { const x = Math.abs(v); if (x > top) top = x; }
      bars[c].style.transform = `scaleX(${Math.max(0, Math.min(1, 1 + (20 * Math.log10(top || 1e-6)) / 48))})`;
      if (top >= 0.9999) { clipLed.classList.add('on'); clearTimeout(clipLed.t); clipLed.t = setTimeout(() => clipLed.classList.remove('on'), 900); }
    });
    drawWave();
    raf = requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------- cálculo

  async function load() {
    stop({ keep: false });
    at = 0;
    after = null;
    before = null;
    paint();
    recalc(0);
  }
  /** Recalcula con lo último que se ha tocado; lo que estuviera a medias se cancela. */
  function recalc(wait = 350) {
    clearTimeout(timer);
    busy?.abort();
    busy = new AbortController();
    const { signal } = busy;
    failed = '';
    paintState(true);
    timer = setTimeout(async () => {
      const song = cur;
      try {
        await analyzeSong(song, { signal });
        if (signal.aborted) return;
        paintNumbers();
        if (!before) before = await decodeSong(song);
        const r = await renderSong(song, { album: songs, signal, report: true, onProgress: (i, n) => paintState(true, `Midiendo el álbum: ${i + 1} de ${n}…`) });
        if (signal.aborted || cur !== song) return;
        const was = !!nodes;
        stop();
        after = r;
        if (was) start();
      } catch (e) {
        if (e.name === 'AbortError') return;
        failed = `No se ha podido leer «${song.tags.title || song.name}». ${errorText(e)}`;
      }
      if (signal.aborted) return;
      paintState(false);
      paintNumbers();
      applySide();
      paintTable();
    }, wait);
  }

  const settings = () => (only ? cur.sound : commonSound());
  function change(patch, { redraw = false } = {}) {
    if (only) cur.sound = normalizeMaster({ ...cur.sound, ...patch }); else setCommonSound(patch);
    onChange();
    paintPresets();
    if (redraw) paintManual();
    recalc();
  }

  // --------------------------------------------------------------- partes

  const songSel = h('select', { 'aria-label': 'Canción' }, ...songs.map((s, i) => h('option', { value: s.id, text: `${i + 1}. ${s.tags.title || s.name}` })));
  songSel.addEventListener('change', () => { cur = songs.find((s) => s.id === songSel.value); only = !!cur.sound; load(); });
  const move = (d) => { const next = songs[songs.indexOf(cur) + d]; if (next) { cur = next; only = !!cur.sound; load(); } };

  const canvas = h('canvas', { class: 'snd-wave', role: 'img', 'aria-label': 'Forma de onda de la canción: la original detrás y el resultado delante' });
  const pos = h('input', { type: 'range', class: 'snd-seek', min: 0, max: 1000, value: 0, 'aria-label': 'Posición' });
  pos.addEventListener('input', () => seek((pos.value / 1000) * length()));
  const playBtn = h('button', { type: 'button', class: 'icon primary snd-play' });
  playBtn.addEventListener('click', () => (nodes ? stop() : start()));
  const abBtns = [['before', 'Original'], ['after', 'Resultado']].map(([k, text]) => {
    const b = h('button', { type: 'button', 'data-side': k, text });
    b.addEventListener('click', () => { side = k; applySide(); });
    return b;
  });
  const bars = [0, 1].map(() => h('i'));
  const clipLed = h('span', { class: 'snd-clip', text: 'Clipping', title: 'Se enciende cuando la señal alcanza el máximo digital (0 dBFS)' });
  const time = h('span', { class: 'muted snd-time' });
  const state = h('p', { class: 'snd-state', role: 'status', 'aria-live': 'polite' });
  const numbers = h('div', { class: 'snd-numbers' });
  const presets = h('div', { class: 'snd-presets', role: 'group', 'aria-label': 'Tipo de procesamiento' });
  const scope = h('div', { class: 'field wide' });
  const manual = h('div', { class: 'snd-manual' });
  const table = h('div', { class: 'snd-table' });

  function paintPlay() {
    playBtn.replaceChildren(icon(nodes ? 'pause' : 'play', { size: 20 }));
    playBtn.setAttribute('aria-label', nodes ? 'Pausar' : 'Reproducir');
    playBtn.disabled = !after;
    if (!nodes) for (const b of bars) b.style.transform = 'scaleX(0)';
  }
  function paintState(working, text = 'Calculando…') {
    state.className = `snd-state${failed ? ' bad' : ''}`;
    state.replaceChildren(...(failed ? [document.createTextNode(failed)] : working ? [h('span', { class: 'spinner' }), document.createTextNode(text)] : [document.createTextNode(summary())]));
    paintPlay();
  }
  function summary() {
    if (!after) return '';
    if (isNeutral(soundOf(cur))) return 'Sin procesar: solo se convertirá al formato CD-Audio.';
    const parts = [Math.abs(after.gain) >= 0.05 ? `Ganancia: ${signed(after.gain)}` : 'Sin cambio de ganancia'];
    if (after.reduced > 0.5) parts.push(`compresor hasta ${db(after.reduced)}`);
    if (after.limited > 0.3) parts.push(`limitador hasta ${db(after.limited)}`);
    if (after.cut.head + after.cut.tail > 0.05) parts.push(`${(after.cut.head + after.cut.tail).toFixed(1).replace('.', ',')} s de silencio eliminados`);
    return parts.join(' · ');
  }

  function paintNumbers() {
    const a = analysisOf(cur);
    const b = after?.after;
    const line = (name, help, get) => h('tr', {}, h('th', { scope: 'row', title: help, text: name }), h('td', { text: a ? get(a) : '…' }), h('td', { text: b ? get(b) : '…' }));
    const i = cur.info || {};
    const format = [i.codec || cur.ext, i.rate && `${(i.rate / 1000).toLocaleString(locale())} kHz`, i.bits && `${i.bits} bits`, i.kbps && `${i.kbps} kbps`, i.channels && (i.channels === 1 ? 'mono' : i.channels === 2 ? 'estéreo' : `${i.channels} canales`), clock(cur.duration)].filter(Boolean).join(' · ');
    const notes = [];
    if (a?.clipping.count) notes.push(['warn', `El archivo original tiene saturación (clipping) en ${a.clipping.count} punto${a.clipping.count === 1 ? '' : 's'} (el primero, en ${clock(a.clipping.first)}). Estos ajustes no pueden corregirla.`]);
    if (a && !a.silence.all && (a.silence.head > 1.5 || a.silence.tail > 4) && !soundOf(cur).trim) notes.push(['info', `La canción tiene ${a.silence.head.toFixed(1).replace('.', ',')} s de silencio al principio y ${a.silence.tail.toFixed(1).replace('.', ',')} s al final. Se pueden eliminar en «Ajustes manuales».`]);
    if (after?.limited > 6) notes.push(['warn', 'El limitador aplica una reducción elevada y puede alterar el sonido. Prueba con una sonoridad objetivo más baja.']);
    if (after && soundOf(cur).comp && after.reduced > 12) notes.push(['warn', 'El compresor aplica una reducción elevada: sube el umbral o reduce la proporción.']);
    if (b && b.loudness > -9 && after.gain > 0) notes.push(['warn', 'La sonoridad resultante es muy alta y puede reducir el rango dinámico.']);
    if (after && soundOf(cur).mode === 'track' && !soundOf(cur).limiter && b && b.loudness < soundOf(cur).target - 0.5) notes.push(['info', 'Con el limitador desactivado, la ganancia se detiene en el techo para no saturar: no se alcanza la sonoridad objetivo.']);
    numbers.replaceChildren(h('table', {},
      h('thead', {}, h('tr', {}, h('td'), h('th', { scope: 'col', text: 'Original' }), h('th', { scope: 'col', text: 'Resultado' }))),
      h('tbody', {}, line('Sonoridad', 'Sonoridad integrada de toda la canción, en LUFS', (x) => db(x.loudness, 'LUFS')), line('Pico real', 'Nivel máximo de la señal, incluidos los picos entre muestras (True Peak), en dBTP', (x) => db(x.truePeak, 'dBTP')),
        line('Rango de sonoridad', 'Rango de sonoridad (LRA): diferencia entre los pasajes de menor y mayor sonoridad, en LU', (x) => db(x.range, 'LU')), line('Clipping', 'Puntos en los que la onda está recortada (clipping)', (x) => (x.clipping.count ? String(x.clipping.count) : '0')))),
    h('p', { class: 'muted snd-format', text: format }),
    ...notes.map(([lv, text]) => h('p', { class: `snd-note ${lv}` }, icon(lv === 'warn' ? 'alert' : 'info', { size: 16 }), h('span', { text }))));
  }

  function paintPresets() {
    const s = settings();
    presets.replaceChildren(...PRESETS.map((p) => {
      const on = same(s, p.set);
      const b = h('button', { type: 'button', class: `snd-preset${on ? ' on' : ''}`, 'aria-pressed': String(on), 'data-preset': p.id }, h('b', { text: p.name }), h('small', { text: p.text }));
      b.addEventListener('click', () => change({ ...NEUTRAL, ...p.set }, { redraw: true }));
      return b;
    }));
    scope.replaceChildren(toggle(only, (v) => {
      only = v;
      cur.sound = v ? { ...commonSound() } : null;
      onChange();
      paintPresets();
      paintManual();
      recalc();
    }, 'Usar ajustes propios en esta canción'));
  }

  function paintManual() {
    const s = settings();
    const num = (label, key, range, help) => row(label, numberInput(s[key], range, (v) => change({ [key]: v })), { wide: true, help });
    const flag = (key, label) => h('div', { class: 'field wide' }, toggle(s[key], (v) => change({ [key]: v }, { redraw: true }), label));
    manual.replaceChildren(
      propSection('Sonoridad', [
        row('Normalización', select(s.mode, [{ value: 'off', label: 'No' }, { value: 'track', label: 'Por sonoridad, canción a canción' }, { value: 'album', label: 'Por sonoridad, álbum completo' }, { value: 'peak', label: 'Por pico real, canción a canción' }], (v) => change({ mode: v }, { redraw: true })), { wide: true }),
        ['track', 'album'].includes(s.mode) ? num('Sonoridad objetivo', 'target', { min: -30, max: -6, step: 0.5, unit: 'LUFS' }, 'Referencia: −14 LUFS es un valor habitual en las plataformas de streaming. Los valores más altos suelen reducir el rango dinámico.') : null,
        s.mode === 'peak' ? num('Pico real objetivo', 'peakTarget', { min: -12, max: 0, step: 0.1, unit: 'dBTP' }) : null,
        num('Ganancia adicional', 'gain', { min: -24, max: 24, step: 0.5, unit: 'dB' }),
        flag('limiter', 'Limitador de pico real'),
        s.limiter || s.mode === 'track' || s.mode === 'album' ? num('Techo', 'ceiling', { min: -6, max: -0.1, step: 0.1, unit: 'dBTP' }) : null], { icon: 'sliders', id: 'snd-volume' }),
      propSection('Ecualizador', [
        ...EQ_BANDS.map((b, i) => row(`${b.name} (${b.freq >= 1000 ? `${b.freq / 1000} kHz`.replace('.', ',') : `${b.freq} Hz`})`, numberInput(s.eq[i], { min: -12, max: 12, step: 0.5, unit: 'dB' }, (v) => change({ eq: settings().eq.map((x, k) => (k === i ? v : x)) })), { wide: true })),
        s.eq.some(Boolean) ? button('Restablecer el ecualizador', () => change({ eq: [...NEUTRAL.eq] }, { redraw: true }), { class: 'ghost small' }) : null], { icon: 'sliders', id: 'snd-eq' }),
      propSection('Compresor', [
        flag('comp', 'Reducir el rango dinámico'),
        ...(s.comp ? [num('Umbral', 'threshold', { min: -50, max: 0, step: 1, unit: 'dB' }, 'Solo se comprime la señal que supera este nivel.'), num('Proporción', 'ratio', { min: 1, max: 10, step: 0.1, unit: ': 1' }), num('Ataque', 'attack', { min: 0.5, max: 100, step: 0.5, unit: 'ms' }),
          num('Relajación', 'release', { min: 20, max: 1000, step: 10, unit: 'ms' }), num('Ganancia de compensación', 'makeup', { min: 0, max: 18, step: 0.5, unit: 'dB' })] : [])], { icon: 'sliders', id: 'snd-comp' }),
      propSection('Principio y final', [
        flag('trim', 'Eliminar el silencio inicial y final'),
        num('Fundido de entrada', 'fadeIn', { min: 0, max: 20, step: 0.5, unit: 's' }), num('Fundido de salida', 'fadeOut', { min: 0, max: 20, step: 0.5, unit: 's' })], { icon: 'fit', id: 'snd-ends' }));
  }

  function paintTable() {
    const known = songs.filter((s) => analysisOf(s) && Number.isFinite(analysisOf(s).loudness));
    const vals = known.map((s) => analysisOf(s).loudness);
    const spread = vals.length > 1 ? Math.max(...vals) - Math.min(...vals) : 0;
    const max = Math.max(...vals);
    const all = known.length >= songs.filter((s) => !s.error).length;
    table.replaceChildren(...[
      h('h3', { text: 'Sonoridad de las canciones' }),
      measuring ? h('div', { class: 'btn-row' }, h('span', { class: 'spinner' }), h('span', { class: 'muted', text: `Midiendo: ${known.length} de ${songs.length}` }), button('Detener', () => measuring.abort(), { class: 'small' }))
        : all ? null : h('div', { class: 'btn-row' }, button('Medir todas las canciones', measureAll, { icon: 'sliders' })),
      vals.length > 1 ? h('p', { class: spread > 4 ? 'snd-note warn' : 'muted' }, spread > 4 ? icon('alert', { size: 16 }) : null, h('span', { text: spread > 4 ? `Hay ${db(spread)} de diferencia entre la canción de menor y la de mayor sonoridad. El ajuste «Recopilatorio» las iguala.` : `Sonoridad uniforme: ${db(spread)} de diferencia entre la canción de menor y la de mayor sonoridad.` })) : null,
      known.length ? h('ul', {}, ...known.map((s) => {
        const v = analysisOf(s).loudness;
        const b = h('button', { type: 'button', class: `ghost${s === cur ? ' on' : ''}` }, h('span', { class: 'nm', 'data-raw': '', text: s.tags.title || s.name }), h('span', { class: 'lv' }, h('i', { style: { width: `${Math.max(4, 100 + (v - max) * 5)}%` } })), h('span', { class: 'num', text: db(v, 'LUFS') }));
        b.addEventListener('click', () => { cur = s; only = !!s.sound; load(); });
        return h('li', {}, b);
      })) : null].filter(Boolean));
  }
  async function measureAll() {
    measuring = new AbortController();
    const mine = measuring;
    paintTable();
    for (const s of songs) {
      if (mine.signal.aborted) break;
      try { await analyzeSong(s, { signal: mine.signal }); } catch (e) { if (e.name === 'AbortError') break; toast(`No se ha podido leer «${s.tags.title || s.name}».`, 'warn'); }
      if (dlg.open) paintTable();
    }
    measuring = null;
    if (dlg.open) paintTable();
  }

  function drawWave() {
    const w = canvas.clientWidth;
    const hh = canvas.clientHeight;
    if (!w) return;
    const k = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(hh * k); }
    const g = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, hh);
    const a = analysisOf(cur);
    const b = after?.after;
    const total = length() || 1;
    const draw = (env, from, dur, color) => {
      g.fillStyle = color;
      for (let x = 0; x < w; x += 3) {
        const p = ((x / w) * total + from) / dur;
        const v = p >= 0 && p < 1 ? env[Math.floor(p * env.length)] : 0;
        const y = Math.max(1, Math.min(1, v) * (hh - 6));
        g.fillRect(x, (hh - y) / 2, 2, y);
      }
    };
    const [front, back] = [css.getPropertyValue('--ink'), css.getPropertyValue('--line-2')];
    // Se dibuja encima la más baja, para que se vean las dos.
    const items = [a && [a.envelope, after?.cut.head || 0, a.duration, side === 'before' ? front : back, a.loudness], b && [b.envelope, 0, b.duration, side === 'after' ? front : back, b.loudness]].filter(Boolean);
    items.sort((p, q) => q[4] - p[4]).forEach((it) => draw(...it));
    const t = now();
    g.fillStyle = css.getPropertyValue('--text');
    g.fillRect((t / total) * w, 0, 1.5, hh);
    if (document.activeElement !== pos || nodes) pos.value = Math.round((t / total) * 1000);
    time.textContent = `${clock(t)} / ${clock(total)}`;
  }

  function paint() {
    songSel.value = cur.id;
    paintPresets();
    paintManual();
    paintNumbers();
    paintTable();
    paintPlay();
    requestAnimationFrame(applySide);
  }

  const dlg = h('dialog', { class: 'sound-dlg', 'aria-labelledby': 'snd-title' },
    h('header', {}, h('h2', { id: 'snd-title', text: 'Sonido' }), button('✕', () => dlg.close(), { class: 'icon ghost', title: 'Cerrar' })),
    h('div', { class: 'snd-body', tabindex: -1 },
      h('section', { class: 'snd-listen' },
        h('div', { class: 'snd-song' }, button('Canción anterior', () => move(-1), { class: 'icon ghost icon-only', icon: 'chevron-left', title: 'Canción anterior' }), songSel, button('Canción siguiente', () => move(1), { class: 'icon ghost icon-only', icon: 'chevron-right', title: 'Canción siguiente' })),
        canvas, pos,
        h('div', { class: 'snd-transport' }, playBtn, h('div', { class: 'btn-seg snd-ab', role: 'group', 'aria-label': 'Señal en reproducción' }, ...abBtns), time),
        h('div', { class: 'snd-meters', 'aria-hidden': 'true' }, h('div', {}, ...bars.map((b) => h('span', {}, b))), clipLed),
        toggle(matched, (v) => { matched = v; applySide(); }, 'Comparar con la misma sonoridad'),
        state, numbers),
      h('section', { class: 'snd-setup' }, h('h3', { text: 'Tipo de procesamiento' }), presets, scope,
        propSection('Ajustes manuales', [manual], { icon: 'sliders', id: 'snd-hand' }), table)),
    h('footer', { class: 'dialog-actions' }, h('span', { class: 'spacer muted', text: 'Los ajustes son opcionales y no destructivos: se aplican al guardar y al grabar, y los archivos originales no se modifican.' }), button('Listo', () => dlg.close(), { class: 'primary' })));
  const resize = new ResizeObserver(() => drawWave());
  resize.observe(canvas);
  dlg.addEventListener('close', () => {
    clearTimeout(timer);
    busy?.abort();
    measuring?.abort();
    stop();
    ctx?.close();
    resize.disconnect();
    dlg.remove();
    onClose();
  });
  document.body.appendChild(dlg);
  dlg.showModal();
  load();
}
