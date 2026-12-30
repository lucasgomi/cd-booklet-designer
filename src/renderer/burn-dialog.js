// Diálogo «Grabar CD» (sólo en la app de Windows): elige la grabadora, mira
// si hay un CD vacío, prepara las pistas (PCM de CD en archivos temporales) y
// las graba con IMAPI2, del tirón (sin pausas) o canción a canción, con progreso y cancelar.
import { h, button, toggle, select, toast } from './ui.js';
import { icon } from './icons.js';
import { clock } from '../shared/audio-cd.js';
import { MEDIA_TEXT, PHASE_TEXT, MAX_TRACKS, SECTOR, burnErrorText, driveLabel } from '../shared/disc-burn.js';
import { errorText } from '../shared/error-text.js';

const KEY = 'cdb-burn-native';
const saved = { drive: '', speed: 0, eject: true, verify: true, mode: 'auto' };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* sin preferencias */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sin almacenamiento */ } };

/** ¿Se puede grabar aquí? { available, reason: 'web' | 'platform' }. */
export function burnSupport() {
  return window.api.canBurnDisc ? window.api.canBurnDisc() : { available: false, reason: 'web' };
}

/**
 * Abre el diálogo para un CD. opts:
 *  - title: «CD 1»
 *  - songs: [{ title, duration }] en orden, con lo que ocupan en el CD
 *  - gapSec: pausa entre canciones (negativa: van mezcladas)
 *  - log(nivel, texto): apunta en el registro
 *  - tracks({ signal, onSong, onProgress }): pistas ya masterizadas ({ index, pcm, gap })
 */
export function openBurnDialog({ title, songs, gapSec = 2, tracks, log = () => {} }) {
  let drives = [];
  let state = 'loading'; // loading | ready | decoding | burning | done
  let jobId = null;
  let stopAsked = false;
  let abort = null;

  const music = songs.reduce((t, s) => t + (s.duration || 0), 0);
  // Canción a canción, Windows pone siempre 2 segundos entre pistas.
  const pause = () => (mode() === 'dao' ? gapSec : Math.max(2, gapSec));
  const need = () => music + pause() * Math.max(0, songs.length - 1);
  /** Del tirón si se puede y hace falta (pausas de menos de 2 s), o si se elige. */
  function mode() {
    const can = !!current()?.media?.dao;
    if (!can) return 'tao';
    return saved.mode === 'auto' ? (gapSec < 2 ? 'dao' : 'tao') : saved.mode;
  }

  const driveSel = h('select', { 'aria-label': 'Grabadora' });
  const recheck = button('Actualizar', () => loadDrives(), { title: 'Vuelve a detectar las grabadoras y el disco insertado' });
  const media = h('div', { class: 'burn-media', role: 'status', 'aria-live': 'polite' });
  const speedSel = h('select', { 'aria-label': 'Velocidad' });
  const eject = toggle(saved.eject, (v) => { saved.eject = v; save(); }, 'Expulsar el disco al terminar');
  const verify = toggle(saved.verify, (v) => { saved.verify = v; save(); }, 'Verificar las pistas al terminar');
  const modeSel = select(saved.mode, [{ value: 'auto', label: 'Automático' }, { value: 'dao', label: 'Sin interrupciones (Disc-At-Once)' }, { value: 'tao', label: 'Pista a pista (Track-At-Once)' }], (v) => { saved.mode = v; save(); renderDrive(); });
  modeSel.setAttribute('aria-label', 'Modo de grabación');
  const info = h('p', { class: 'muted' });
  const note = h('span', {});
  const bar = h('progress', { max: 100, value: 0 });
  const phase = h('div', { class: 'burn-phase' });
  const trackLine = h('div', { class: 'muted burn-phase-track' });
  const progress = h('div', { class: 'burn-native-progress', hidden: true }, phase, bar, trackLine);
  const result = h('div', { class: 'burn-result', hidden: true, role: 'status', 'aria-live': 'polite' });
  const burnBtn = button('Grabar', () => start(), { class: 'primary', icon: 'burn', disabled: true });
  const closeBtn = button('Cerrar', () => onClose());

  const dlg = h('dialog', { class: 'burn-dlg', 'aria-labelledby': 'burn-dlg-title' },
    h('h2', { id: 'burn-dlg-title', text: `Grabar el ${title}` }),
    info,
    h('div', { class: 'burn-dlg-grid' },
      h('label', { class: 'field wide' }, h('span', { class: 'field-label', text: 'Grabadora' }), h('div', { class: 'burn-dlg-drive' }, driveSel, recheck)),
      media,
      h('label', { class: 'field half' }, h('span', { class: 'field-label', text: 'Velocidad' }), speedSel),
      h('label', { class: 'field half' }, h('span', { class: 'field-label', text: 'Modo de grabación' }), modeSel),
      h('div', { class: 'field half burn-dlg-eject' }, eject), h('div', { class: 'field half burn-dlg-eject' }, verify)),
    h('p', { class: 'help burn-dlg-note' }, icon('info', { size: 15 }), note),
    progress, result,
    h('div', { class: 'dialog-actions' }, closeBtn, burnBtn));

  dlg.addEventListener('cancel', (e) => { if (busy()) e.preventDefault(); });
  dlg.addEventListener('close', () => {
    if (jobId) window.api.burnDiscard(jobId);
    dlg.remove();
  });
  driveSel.addEventListener('change', () => { saved.drive = driveSel.value; save(); renderDrive(); });
  speedSel.addEventListener('change', () => { saved.speed = Number(speedSel.value) || 0; save(); });
  document.body.append(dlg);
  dlg.showModal();
  loadDrives();

  function busy() { return state === 'decoding' || state === 'burning'; }
  function current() { return drives.find((d) => d.id === driveSel.value) || null; }

  function setControls() {
    const b = busy();
    for (const el of [driveSel, recheck, speedSel, modeSel, eject.querySelector('input'), verify.querySelector('input')]) el.disabled = b || state === 'loading';
    closeBtn.textContent = b ? 'Cancelar' : 'Cerrar';
    const d = current();
    const fits = d?.media?.freeSeconds == null || need() <= d.media.freeSeconds;
    burnBtn.disabled = b || state === 'loading' || !d || d.media?.state !== 'blank' || !fits || songs.length > MAX_TRACKS || !songs.length;
  }

  function status(kind, text) {
    media.className = `burn-media ${kind}`;
    media.replaceChildren(icon(kind === 'ok' ? 'ok' : kind === 'bad' ? 'bad' : kind === 'warn' ? 'alert' : 'disc', { size: 18 }), h('span', { text }));
  }

  async function loadDrives() {
    state = 'loading';
    setControls();
    status('info', 'Buscando grabadoras…');
    const r = await window.api.burnDrives();
    state = 'ready';
    if (!r.ok) {
      drives = [];
      driveSel.replaceChildren(h('option', { value: '', text: '—' }));
      status('bad', burnErrorText(r.error));
      setControls();
      return;
    }
    // Las que no graban CD (sólo leen, o sólo DVD) no se ofrecen.
    drives = r.drives.filter((d) => d.cdr || d.cdrw || d.media?.audio);
    if (!drives.length) {
      driveSel.replaceChildren(h('option', { value: '', text: '—' }));
      status('bad', 'Hay unidades de disco, pero ninguna puede grabar CD.');
      setControls();
      return;
    }
    driveSel.replaceChildren(...drives.map((d) => h('option', { value: d.id, text: driveLabel(d) })));
    driveSel.value = drives.some((d) => d.id === saved.drive) ? saved.drive : (drives.find((d) => d.media?.state === 'blank') || drives[0]).id;
    renderDrive();
  }

  function renderDrive() {
    const d = current();
    const m = d?.media;
    const speeds = m?.speeds || [];
    speedSel.replaceChildren(h('option', { value: 0, text: 'Máxima' }), ...speeds.map((x) => h('option', { value: x, text: `${x}x` })));
    paintMode(m);
    const needed = need();
    speedSel.value = speeds.includes(saved.speed) ? String(saved.speed) : '0';
    if (!d) status('bad', 'Selecciona una grabadora.');
    else if (d.error) status('bad', `No se ha podido acceder a la grabadora: ${d.error}`);
    else if (m?.audio === false) status('bad', burnErrorText({ code: 'noaudio' }));
    else if (m?.state === 'blank') {
      const room = m.freeSeconds;
      if (room != null && needed > room) status('bad', `El CD está vacío, pero su capacidad (${clock(room)}) es inferior a la duración de este disco (${clock(needed)}).`);
      else status('ok', room != null ? `CD vacío, listo para grabar (capacidad: ${clock(room)}; duración: ${clock(needed)}).` : `${MEDIA_TEXT.blank}.`);
    } else status(m?.state === 'none' || m?.state === 'busy' ? 'warn' : 'bad', `${MEDIA_TEXT[m?.state] || MEDIA_TEXT.unknown}.`);
    if (songs.length > MAX_TRACKS) status('bad', `Un CD-Audio admite un máximo de ${MAX_TRACKS} pistas.`);
    setControls();
  }

  function paintMode(m) {
    const dao = mode() === 'dao';
    modeSel.querySelector('[value=dao]').disabled = m?.state === 'blank' && !m.dao;
    info.textContent = `${songs.length} canci${songs.length === 1 ? 'ón' : 'ones'} · ${pause() > 0 ? `${clock(need())} con las pausas` : clock(need())}`;
    note.textContent = [
      dao ? `Grabación sin interrupciones${gapSec > 0 ? `, con ${gapSec} s entre canciones` : ', sin pausas entre canciones'}.`
        : `Grabación pista a pista, con ${pause()} segundos de pausa entre canciones.`,
      !dao && gapSec < 2 ? (m?.state === 'blank' && !m.dao ? 'La grabadora no admite la grabación sin pausas con este disco. Como alternativa, guarda la imagen BIN + CUE y utiliza otro programa.' : 'La pausa elegida solo es posible con la grabación sin interrupciones.') : '',
      'Esta grabación no incluye CD-Text (los títulos que muestran algunos reproductores). Para incluirlo, guarda la imagen BIN + CUE. No utilices la grabadora ni apagues el equipo durante la grabación.',
    ].filter(Boolean).join(' ');
  }

  function setPhase(text, pct, track = '') {
    progress.hidden = false;
    phase.textContent = text;
    if (pct == null) bar.removeAttribute('value'); else bar.value = Math.max(0, Math.min(100, pct));
    trackLine.textContent = track;
  }

  function showResult(kind, text) {
    log(kind, `${title}: ${text}`);
    result.hidden = false;
    result.className = `burn-result ${kind}`;
    result.replaceChildren(icon(kind === 'ok' ? 'ok' : kind === 'bad' ? 'bad' : 'alert', { size: 18 }), h('span', { text }));
  }

  async function onClose() {
    if (!busy()) { dlg.close(); return; }
    if (state === 'decoding') { abort?.abort(); return; }
    if (!confirm(mode() === 'dao' ? '¿Quieres detener la grabación? Al ser una grabación sin interrupciones, un CD-R quedará inutilizable.' : '¿Quieres detener la grabación? Si se detiene entre dos pistas, el CD se finalizará con las que ya estén grabadas. Si se detiene durante una pista, un CD-R quedará inutilizable.')) return;
    stopAsked = true;
    setPhase('Deteniendo la grabación…', null);
    await window.api.burnCancel(jobId);
  }

  async function start() {
    log('info', `${title}: empieza la grabación de ${songs.length} canciones.`);
    const d = current();
    if (!d || busy()) return;
    result.hidden = true;
    stopAsked = false;
    abort = new AbortController();
    const how = mode();
    state = 'decoding';
    setControls();
    const prep = await window.api.burnPrepare();
    if (!prep.ok) { state = 'ready'; setControls(); showResult('bad', burnErrorText(prep.error)); return; }
    jobId = prep.id;
    try {
      const steps = {
        signal: abort.signal,
        onSong: (k) => setPhase(`${PHASE_TEXT.decoding}: ${k + 1} de ${songs.length}`, (k / songs.length) * 100, songs[k].title),
        onProgress: (i, n) => setPhase(`Midiendo la sonoridad: ${i + 1} de ${n}`, null),
      };
      for await (const t of tracks(steps)) {
        const send = async (bytes, append) => { const w = await window.api.burnWriteTrack(jobId, t.index, bytes, { append }); if (!w.ok) throw new Error(burnErrorText(w.error)); };
        await send(t.pcm, false);
        // La pausa va al final de la pista; canción a canción, 2 segundos los pone Windows.
        const silence = Math.max(0, t.gap - (how === 'tao' ? 150 : 0));
        if (silence) await send(new Uint8Array(silence * SECTOR), true);
      }
    } catch (e) {
      await window.api.burnDiscard(jobId);
      jobId = null;
      state = 'ready';
      setControls();
      progress.hidden = true;
      if (e.name === 'AbortError') showResult('warn', 'Grabación cancelada antes de empezar. El CD no se ha modificado.');
      else showResult('bad', e.song ? `No se ha podido leer «${e.song.tags.title || e.song.name}». ${errorText(e)}` : errorText(e));
      return;
    }

    state = 'burning';
    setControls();
    setPhase(PHASE_TEXT.preparing, null);
    const off = window.api.onBurnProgress((m) => {
      if (m.type !== 'progress') return;
      if (stopAsked && m.phase === 'writing') return;
      const text = PHASE_TEXT[m.phase] || m.phase;
      if (m.phase === 'writing' && m.track) setPhase(`${text}: canción ${m.track} de ${m.tracks}`, m.total, `${songs[m.track - 1]?.title || ''} · ${Math.round(m.percent || 0)} %`);
      else setPhase(text, ['closing', 'verifying', 'ejecting'].includes(m.phase) ? null : m.total);
    });
    const opts = { drive: d.id, mode: how, verify: saved.verify, speed: Number(speedSel.value) || 0, eject: saved.eject };
    let r;
    try {
      r = await window.api.burnDisc(jobId, opts);
    } catch (e) {
      r = { ok: false, error: { code: 'write', message: e.message } };
    } finally {
      off?.();
    }
    jobId = null; // el proceso principal ya ha borrado las pistas temporales
    state = 'done';
    progress.hidden = true;
    setControls();
    if (r.ok) {
      const slow = r.speedIgnored ? ' La grabadora no admite la velocidad elegida y ha usado la suya.' : '';
      const check = { ok: ' Verificación correcta: el índice del CD contiene todas las pistas con su duración.', bad: ' El índice del CD no coincide con las pistas enviadas. Reproduce el disco antes de darlo por válido.', unknown: ' No se ha podido verificar el CD. Expúlsalo, vuelve a insertarlo y reprodúcelo para comprobarlo.' }[r.verified] || '';
      showResult(r.verified === 'bad' ? 'warn' : 'ok', `CD grabado: ${r.tracks} canci${r.tracks === 1 ? 'ón' : 'ones'}.${check}${slow}${r.ejected ? ' Ya puedes retirarlo.' : ''}`);
      toast(`${title} grabado.`, 'ok', 6000);
    } else if (r.error?.code === 'cancelled') {
      const n = r.error.written || 0;
      showResult('warn', r.error.midTrack
        ? how === 'dao' ? 'Grabación detenida: el CD ha quedado inutilizable.' : `Grabación detenida durante una pista: el CD ha quedado incompleto${n ? ` (con ${n} completas)` : ''}.`
        : `Grabación detenida: el CD se ha finalizado con ${n} canci${n === 1 ? 'ón' : 'ones'}.`);
    } else {
      const n = r.error?.written;
      if (r.error?.message) log('bad', `Detalle técnico: «${r.error.message}»`);
      showResult('bad', `${burnErrorText(r.error)}${n ? ` Canciones grabadas: ${n}.` : ''}`);
    }
    // El disco ya no está vacío: se vuelve a mirar para no ofrecer grabarlo otra vez.
    loadDrives();
  }
}
