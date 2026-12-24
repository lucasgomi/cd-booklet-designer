// Diálogo «Grabar CD» (sólo en la app de Windows): elige la grabadora, mira
// si hay un CD vacío, prepara las pistas (PCM de CD en archivos temporales) y
// las graba con IMAPI2 en modo Track-At-Once, con progreso y cancelar.
import { h, button, toggle, select, toast } from './ui.js';
import { icon } from './icons.js';
import { clock } from '../shared/audio-cd.js';
import {
  cdTrackPcm, MEDIA_TEXT, PHASE_TEXT, MAX_TRACKS, burnErrorText, driveLabel,
} from '../shared/disc-burn.js';

const KEY = 'cdb-burn-native';
const saved = { drive: '', speed: 0, eject: true };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* sin preferencias */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sin almacenamiento */ } };

/** ¿Se puede grabar aquí? { available, reason: 'web' | 'platform' }. */
export function burnSupport() {
  return window.api.canBurnDisc ? window.api.canBurnDisc() : { available: false, reason: 'web' };
}

/**
 * Abre el diálogo para un CD. opts:
 *  - title: «CD 1»
 *  - songs: [{ title, artist, duration, file }] en orden
 *  - log(nivel, texto): apunta en el registro
 *  - decode(song): Promise<[Float32Array, Float32Array]> a 44,1 kHz
 */
export function openBurnDialog({ title, songs, decode, log = () => {} }) {
  let drives = [];
  let state = 'loading'; // loading | ready | decoding | burning | done
  let jobId = null;
  let stopAsked = false;

  // Track-At-Once pone siempre 2 s entre pistas.
  const needed = songs.reduce((t, s) => t + (s.duration || 0), 0) + 2 * Math.max(0, songs.length - 1);

  const driveSel = h('select', { 'aria-label': 'Grabadora' });
  const recheck = button('Volver a mirar', () => loadDrives(), { title: 'Vuelve a mirar las grabadoras y el disco metido' });
  const media = h('div', { class: 'burn-media', role: 'status', 'aria-live': 'polite' });
  const speedSel = h('select', { 'aria-label': 'Velocidad' });
  const eject = toggle(saved.eject, (v) => { saved.eject = v; save(); }, 'Expulsar al terminar');
  const bar = h('progress', { max: 100, value: 0 });
  const phase = h('div', { class: 'burn-phase' });
  const trackLine = h('div', { class: 'muted burn-phase-track' });
  const progress = h('div', { class: 'burn-native-progress', hidden: true }, phase, bar, trackLine);
  const result = h('div', { class: 'burn-result', hidden: true, role: 'status', 'aria-live': 'polite' });
  const burnBtn = button('Grabar', () => start(), { class: 'primary', icon: 'burn', disabled: true });
  const closeBtn = button('Cerrar', () => onClose());

  const dlg = h('dialog', { class: 'burn-dlg', 'aria-labelledby': 'burn-dlg-title' },
    h('h2', { id: 'burn-dlg-title', text: `Grabar el ${title}` }),
    h('p', { class: 'muted', text: `${songs.length} canci${songs.length === 1 ? 'ón' : 'ones'} · ${clock(needed)} con las pausas` }),
    h('div', { class: 'burn-dlg-grid' },
      h('label', { class: 'field wide' }, h('span', { class: 'field-label', text: 'Grabadora' }), h('div', { class: 'burn-dlg-drive' }, driveSel, recheck)),
      media,
      h('label', { class: 'field half' }, h('span', { class: 'field-label', text: 'Velocidad' }), speedSel),
      h('div', { class: 'field half burn-dlg-eject' }, eject)),
    h('p', { class: 'help burn-dlg-note' }, icon('info', { size: 15 }), h('span', {
      text: 'Se graba canción a canción (Track-At-Once): entre una y otra quedan siempre 2 segundos de silencio y el CD no lleva CD-Text (los títulos no salen en la pantalla del equipo de música). Mientras graba, no uses la grabadora ni apagues el equipo.',
    })),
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
    for (const el of [driveSel, recheck, speedSel, eject.querySelector('input')]) el.disabled = b || state === 'loading';
    closeBtn.textContent = b ? 'Cancelar' : 'Cerrar';
    const d = current();
    const fits = d?.media?.freeSeconds == null || needed <= d.media.freeSeconds;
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
      status('bad', 'Hay unidades de disco, pero ninguna graba CDs.');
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
    speedSel.replaceChildren(h('option', { value: 0, text: 'La más rápida' }), ...speeds.map((x) => h('option', { value: x, text: `${x}x` })));
    speedSel.value = speeds.includes(saved.speed) ? String(saved.speed) : '0';
    if (!d) status('bad', 'Elige una grabadora.');
    else if (d.error) status('bad', `No se puede leer la grabadora: ${d.error}`);
    else if (m?.audio === false) status('bad', burnErrorText({ code: 'noaudio' }));
    else if (m?.state === 'blank') {
      const room = m.freeSeconds;
      if (room != null && needed > room) status('bad', `CD vacío, pero no cabe: caben ${clock(room)} y este CD ocupa ${clock(needed)}.`);
      else status('ok', `${MEDIA_TEXT.blank}${room != null ? ` (caben ${clock(room)}; este CD ocupa ${clock(needed)})` : ''}.`);
    } else status(m?.state === 'none' || m?.state === 'busy' ? 'warn' : 'bad', `${MEDIA_TEXT[m?.state] || MEDIA_TEXT.unknown}.`);
    if (songs.length > MAX_TRACKS) status('bad', `Un CD de audio admite como mucho ${MAX_TRACKS} canciones.`);
    setControls();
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
    if (state === 'decoding') { stopAsked = true; return; }
    if (!confirm('¿Parar la grabación?\n\nSi para entre dos canciones, el CD se cierra con las que ya estén. Si para a mitad de una, un CD-R se queda inservible.')) return;
    stopAsked = true;
    setPhase('Parando…', null);
    await window.api.burnCancel(jobId);
  }

  async function start() {
    log('info', `${title}: empieza la grabación de ${songs.length} canciones.`);
    const d = current();
    if (!d || busy()) return;
    result.hidden = true;
    stopAsked = false;
    state = 'decoding';
    setControls();
    const prep = await window.api.burnPrepare();
    if (!prep.ok) { state = 'ready'; setControls(); showResult('bad', burnErrorText(prep.error)); return; }
    jobId = prep.id;
    try {
      for (let k = 0; k < songs.length; k += 1) {
        if (stopAsked) throw Object.assign(new Error('cancelado'), { code: 'cancelled' });
        const s = songs[k];
        setPhase(`${PHASE_TEXT.decoding}: ${k + 1} de ${songs.length}`, (k / songs.length) * 100, s.title);
        let pcm;
        try {
          pcm = cdTrackPcm(await decode(s));
        } catch (e) {
          throw new Error(`No se puede leer «${s.title}»: ${e.message || 'formato desconocido'}`);
        }
        const w = await window.api.burnWriteTrack(jobId, k, pcm);
        if (!w.ok) throw new Error(burnErrorText(w.error));
      }
    } catch (e) {
      await window.api.burnDiscard(jobId);
      jobId = null;
      state = 'ready';
      setControls();
      progress.hidden = true;
      showResult(e.code === 'cancelled' ? 'warn' : 'bad', e.code === 'cancelled' ? 'Cancelado antes de empezar a grabar: el CD no se ha tocado.' : e.message);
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
      else setPhase(text, m.phase === 'closing' || m.phase === 'ejecting' ? null : m.total);
    });
    const opts = { drive: d.id, speed: Number(speedSel.value) || 0, eject: saved.eject };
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
      showResult('ok', `CD grabado: ${r.tracks} canci${r.tracks === 1 ? 'ón' : 'ones'}.${r.ejected ? ' Ya puedes sacarlo.' : ''}`);
      toast(`${title} grabado.`, 'ok', 6000);
    } else if (r.error?.code === 'cancelled') {
      const n = r.error.written || 0;
      showResult('warn', r.error.midTrack
        ? `Parado a mitad de una canción: el CD ha quedado a medias${n ? ` (con ${n} completas)` : ''}.`
        : `Parado: el CD se ha cerrado con ${n} canci${n === 1 ? 'ón' : 'ones'}.`);
    } else {
      const n = r.error?.written;
      showResult('bad', `${burnErrorText(r.error)}${n ? ` Se llegaron a grabar ${n} canciones.` : ''}`);
    }
    // El disco ya no está vacío: se vuelve a mirar para no ofrecer grabarlo otra vez.
    loadDrives();
  }
}
