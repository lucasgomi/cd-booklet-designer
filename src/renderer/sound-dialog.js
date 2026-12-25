// «Sonido»: escuchar cada canción como es y como quedará, igualar el volumen y, si se
// quiere, ajustar a mano. Todo son ajustes que se guardan aparte: los archivos no cambian.
import { locale } from './i18n.js';
import { h, button, row, select, toggle, numberInput, propSection, toast } from './ui.js';
import { icon } from './icons.js';
import { clock } from '../shared/audio-cd.js';
import { EQ_BANDS, NEUTRAL, isNeutral, normalizeMaster } from '../shared/audio/process.js';
import { analysisOf, analyzeSong, commonSound, decodeSong, renderSong, setCommonSound, soundOf } from './disc-audio.js';
import { pause as stopPlayer } from './player.js';

const PRESETS = [
  { id: 'off', name: 'Como está', text: 'No se toca nada', set: {} },
  { id: 'album', name: 'Un álbum', text: 'Sube o baja todas lo mismo: se respetan las diferencias', set: { mode: 'album', target: -14 } },
  { id: 'mix', name: 'Recopilatorio', text: 'Todas igual de altas, para no andar con el volumen', set: { mode: 'track', target: -14 } },
  { id: 'car', name: 'Para el coche', text: 'Más alto y con menos contraste entre flojo y fuerte', set: { mode: 'track', target: -11, comp: true, threshold: -22, ratio: 2.2, attack: 15, release: 200 } },
  { id: 'voice', name: 'Voz', text: 'Charlas y audiolibros: más claros y parejos', set: { mode: 'track', target: -16, comp: true, threshold: -26, ratio: 3, attack: 8, release: 160, eq: [-4, -1, 0, 3, 0] } },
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
    // Con el volumen igualado se baja la más alta: así no gana la que suena más fuerte.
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
        failed = `No se puede leer «${song.tags.title || song.name}»: ${e.message}`;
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

  const canvas = h('canvas', { class: 'snd-wave', role: 'img', 'aria-label': 'Onda de la canción: detrás la original y delante el resultado' });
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
  const clipLed = h('span', { class: 'snd-clip', text: 'Satura', title: 'Se enciende si la señal toca el máximo' });
  const time = h('span', { class: 'muted snd-time' });
  const state = h('p', { class: 'snd-state', role: 'status', 'aria-live': 'polite' });
  const numbers = h('div', { class: 'snd-numbers' });
  const presets = h('div', { class: 'snd-presets', role: 'group', 'aria-label': 'Tipo de disco' });
  const scope = h('div', { class: 'field wide' });
  const manual = h('div', { class: 'snd-manual' });
  const table = h('div', { class: 'snd-table' });

  function paintPlay() {
    playBtn.replaceChildren(icon(nodes ? 'pause' : 'play', { size: 20 }));
    playBtn.setAttribute('aria-label', nodes ? 'Pausar' : 'Oír');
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
    if (isNeutral(soundOf(cur))) return 'Sin cambios: irá al CD tal como está.';
    const parts = [Math.abs(after.gain) >= 0.05 ? `volumen ${signed(after.gain)}` : 'mismo volumen'];
    if (after.reduced > 0.5) parts.push(`compresor hasta ${db(after.reduced)}`);
    if (after.limited > 0.3) parts.push(`limitador hasta ${db(after.limited)}`);
    if (after.cut.head + after.cut.tail > 0.05) parts.push(`${(after.cut.head + after.cut.tail).toFixed(1).replace('.', ',')} s de silencio fuera`);
    return `${parts.join(' · ').replace(/^./, (c) => c.toUpperCase())}.`;
  }

  function paintNumbers() {
    const a = analysisOf(cur);
    const b = after?.after;
    const line = (name, help, get) => h('tr', {}, h('th', { scope: 'row', title: help, text: name }), h('td', { text: a ? get(a) : '…' }), h('td', { text: b ? get(b) : '…' }));
    const i = cur.info || {};
    const format = [i.codec || cur.ext, i.rate && `${(i.rate / 1000).toLocaleString(locale())} kHz`, i.bits && `${i.bits} bits`, i.kbps && `${i.kbps} kbps`, i.channels && (i.channels === 1 ? 'mono' : i.channels === 2 ? 'estéreo' : `${i.channels} canales`), clock(cur.duration)].filter(Boolean).join(' · ');
    const notes = [];
    if (a?.clipping.count) notes.push(['warn', `La original ya viene saturada en ${a.clipping.count} punto${a.clipping.count === 1 ? '' : 's'} (el primero, en ${clock(a.clipping.first)}): eso no se puede arreglar aquí.`]);
    if (a && !a.silence.all && (a.silence.head > 1.5 || a.silence.tail > 4) && !soundOf(cur).trim) notes.push(['info', `Tiene ${a.silence.head.toFixed(1).replace('.', ',')} s de silencio al principio y ${a.silence.tail.toFixed(1).replace('.', ',')} al final. Se pueden quitar en «A mano».`]);
    if (after?.limited > 6) notes.push(['warn', 'El limitador está trabajando mucho: puede sonar aplastada. Prueba con un volumen más bajo.']);
    if (after && soundOf(cur).comp && after.reduced > 12) notes.push(['warn', 'El compresor aprieta mucho: sube el umbral o baja la proporción.']);
    if (b && b.loudness > -9 && after.gain > 0) notes.push(['warn', 'Queda muy alta: a ese volumen se pierde viveza.']);
    if (after && soundOf(cur).mode === 'track' && !soundOf(cur).limiter && b && b.loudness < soundOf(cur).target - 0.5) notes.push(['info', 'Sin limitador no se puede subir más sin saturar: se queda corta a propósito.']);
    numbers.replaceChildren(h('table', {},
      h('thead', {}, h('tr', {}, h('td'), h('th', { scope: 'col', text: 'Original' }), h('th', { scope: 'col', text: 'Resultado' }))),
      h('tbody', {}, line('Volumen', 'Sonoridad media de toda la canción (LUFS)', (x) => db(x.loudness, 'LUFS')), line('Pico real', 'Lo más alto que llega la onda, también entre muestras', (x) => db(x.truePeak, 'dBTP')),
        line('Contraste', 'Diferencia entre las partes flojas y las fuertes (LRA)', (x) => db(x.range, 'LU')), line('Saturación', 'Tramos en los que la onda está cortada', (x) => (x.clipping.count ? String(x.clipping.count) : 'no')))),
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
    }, 'Ajustes propios para esta canción'));
  }

  function paintManual() {
    const s = settings();
    const num = (label, key, range, help) => row(label, numberInput(s[key], range, (v) => change({ [key]: v })), { wide: true, help });
    const flag = (key, label) => h('div', { class: 'field wide' }, toggle(s[key], (v) => change({ [key]: v }, { redraw: true }), label));
    manual.replaceChildren(
      propSection('Volumen', [
        row('Igualar', select(s.mode, [{ value: 'off', label: 'No' }, { value: 'track', label: 'Cada canción al mismo volumen' }, { value: 'album', label: 'El álbum entero, con sus diferencias' }, { value: 'peak', label: 'Por el pico (método antiguo)' }], (v) => change({ mode: v }, { redraw: true })), { wide: true }),
        ['track', 'album'].includes(s.mode) ? num('Volumen al que llegar', 'target', { min: -30, max: -6, step: 0.5, unit: 'LUFS' }, '−14 es lo que usan las plataformas; los CD comerciales suelen ir de −8 a −12.') : null,
        s.mode === 'peak' ? num('Pico al que llegar', 'peakTarget', { min: -12, max: 0, step: 0.1, unit: 'dBTP' }) : null,
        num('Subir o bajar además', 'gain', { min: -24, max: 24, step: 0.5, unit: 'dB' }),
        flag('limiter', 'Limitador: que nunca sature'),
        s.limiter || s.mode === 'track' || s.mode === 'album' ? num('Techo', 'ceiling', { min: -6, max: -0.1, step: 0.1, unit: 'dBTP' }) : null], { icon: 'sliders', id: 'snd-volume' }),
      propSection('Ecualizador', [
        ...EQ_BANDS.map((b, i) => row(`${b.name} (${b.freq >= 1000 ? `${b.freq / 1000} kHz`.replace('.', ',') : `${b.freq} Hz`})`, numberInput(s.eq[i], { min: -12, max: 12, step: 0.5, unit: 'dB' }, (v) => change({ eq: settings().eq.map((x, k) => (k === i ? v : x)) })), { wide: true })),
        s.eq.some(Boolean) ? button('Dejarlo plano', () => change({ eq: [...NEUTRAL.eq] }, { redraw: true }), { class: 'ghost small' }) : null], { icon: 'sliders', id: 'snd-eq' }),
      propSection('Compresor', [
        flag('comp', 'Acercar lo flojo y lo fuerte'),
        ...(s.comp ? [num('Umbral', 'threshold', { min: -50, max: 0, step: 1, unit: 'dB' }, 'Sólo se toca lo que pasa de aquí.'), num('Proporción', 'ratio', { min: 1, max: 10, step: 0.1, unit: ': 1' }), num('Ataque', 'attack', { min: 0.5, max: 100, step: 0.5, unit: 'ms' }),
          num('Relajación', 'release', { min: 20, max: 1000, step: 10, unit: 'ms' }), num('Compensar', 'makeup', { min: 0, max: 18, step: 0.5, unit: 'dB' })] : [])], { icon: 'sliders', id: 'snd-comp' }),
      propSection('Principio y final', [
        flag('trim', 'Quitar el silencio de los extremos'),
        num('Fundido de entrada', 'fadeIn', { min: 0, max: 20, step: 0.5, unit: 's' }), num('Fundido de salida', 'fadeOut', { min: 0, max: 20, step: 0.5, unit: 's' })], { icon: 'fit', id: 'snd-ends' }));
  }

  function paintTable() {
    const known = songs.filter((s) => analysisOf(s) && Number.isFinite(analysisOf(s).loudness));
    const vals = known.map((s) => analysisOf(s).loudness);
    const spread = vals.length > 1 ? Math.max(...vals) - Math.min(...vals) : 0;
    const max = Math.max(...vals);
    const all = known.length >= songs.filter((s) => !s.error).length;
    table.replaceChildren(...[
      h('h3', { text: 'Todas las canciones' }),
      measuring ? h('div', { class: 'btn-row' }, h('span', { class: 'spinner' }), h('span', { class: 'muted', text: `Midiendo: ${known.length} de ${songs.length}` }), button('Parar', () => measuring.abort(), { class: 'small' }))
        : all ? null : h('div', { class: 'btn-row' }, button('Medir todas', measureAll, { icon: 'sliders' })),
      vals.length > 1 ? h('p', { class: spread > 4 ? 'snd-note warn' : 'muted' }, spread > 4 ? icon('alert', { size: 16 }) : null, h('span', { text: spread > 4 ? `De la más floja a la más alta hay ${db(spread)}: habría que tocar el volumen entre canciones. «Recopilatorio» lo iguala.` : `Suenan parecido: hay ${db(spread)} entre la más floja y la más alta.` })) : null,
      known.length ? h('ul', {}, ...known.map((s) => {
        const v = analysisOf(s).loudness;
        const b = h('button', { type: 'button', class: `ghost${s === cur ? ' on' : ''}` }, h('span', { class: 'nm', text: s.tags.title || s.name }), h('span', { class: 'lv' }, h('i', { style: { width: `${Math.max(4, 100 + (v - max) * 5)}%` } })), h('span', { class: 'num', text: db(v, 'LUFS') }));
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
      try { await analyzeSong(s, { signal: mine.signal }); } catch (e) { if (e.name === 'AbortError') break; toast(`No se puede leer «${s.tags.title || s.name}».`, 'warn'); }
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
        h('div', { class: 'snd-transport' }, playBtn, h('div', { class: 'btn-seg snd-ab', role: 'group', 'aria-label': 'Qué se oye' }, ...abBtns), time),
        h('div', { class: 'snd-meters', 'aria-hidden': 'true' }, h('div', {}, ...bars.map((b) => h('span', {}, b))), clipLed),
        toggle(matched, (v) => { matched = v; applySide(); }, 'Comparar al mismo volumen'),
        state, numbers),
      h('section', { class: 'snd-setup' }, h('h3', { text: '¿Qué disco es?' }), presets, scope,
        propSection('A mano', [manual], { icon: 'sliders', id: 'snd-hand' }), table)),
    h('footer', { class: 'dialog-actions' }, h('span', { class: 'spacer muted', text: 'Se aplica al guardar y al grabar. Tus archivos no cambian.' }), button('Listo', () => dlg.close(), { class: 'primary' })));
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
