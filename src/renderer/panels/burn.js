// Pestaña «Grabar»: reúne las canciones descargadas (aunque estén repartidas
// en subcarpetas), deja corregir sus datos de una en una o varias a la vez,
// las reparte en CDs y las guarda en WAV de CD (44,1 kHz, 16 bits, estéreo)
// con una lista .m3u8 en orden para el programa de grabación. En la app de
// Windows también graba cada CD directamente (burn-dialog.js, con IMAPI2).
// La vista previa grande muestra la lista y, al lado, los datos de lo elegido
// (en el móvil los datos van debajo, con las opciones).
import { narrow as mobile } from '../narrow.js';
import { locale } from '../i18n.js';
import { store, commit } from '../store.js';
import { h, section, row, button, toggle, select, toast } from '../ui.js';
import { readAudioTags } from '../../shared/audio-tags.js';
import { audioInfo } from '../../shared/audio-duration.js';
import { layoutDiscs, wavFromPcm, wavNames, m3u, clock, SONG_TOOLS, CD_RATE } from '../../shared/audio-cd.js';
import { SECTOR } from '../../shared/disc-burn.js';
import { balancedBreaks, capacitySec, cueSheet, packOrder, trackSec } from '../../shared/disc-image.js';
import { analysisOf, decodeSong, discTracks, isTouched, lengthOf } from '../disc-audio.js';
import { openSound } from '../sound-dialog.js';
import { TITLE_TOOLS, makeTrack, newId } from '../../shared/tracklist.js';
import { openPlaylistDialog } from '../playlist-dialog.js';
import { openBurnDialog, burnSupport } from '../burn-dialog.js';
import { icon } from '../icons.js';
import { artSlot } from '../art.js';
import { initPlayer, transport, play, toggle as playPause, playing, currentSong, onPlayer, forgetMissing } from '../player.js';
import { errorText } from '../../shared/error-text.js';

const AUDIO_RE = /\.(wav|mp3|flac|m4a|aac|ogg|oga|opus|aiff?|webm|weba|mp4)$/i;
const FIELDS = [['title', 'Título'], ['artist', 'Artista'], ['album', 'Álbum'], ['albumArtist', 'Artista del álbum'], ['year', 'Año'], ['genre', 'Género']];
const PREFS_KEY = 'cdb-burn';
const prefs = { limit: 80, gap: 2, auto: true, even: false, numbered: false, withArtist: false, output: 'wav' };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch { /* sin preferencias */ }
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ } };

// Las canciones viven sólo en memoria: son archivos del equipo, no del proyecto.
const S = { songs: [], breaks: new Set(), sel: new Set(), anchor: null, busy: false, abort: null };
let root = null;
let stage = null;
let listEl = null;
let toolsEl = null;
let detailEl = null;
let progressEl = null;
let opts = {};
let playerEl = null;
let logEl = null;
let sideTab = 'data'; // derecha: 'data' (datos de lo elegido) o 'log' (registro)

const byId = () => new Map(S.songs.map((s) => [s.id, s]));
const selected = () => S.songs.filter((s) => S.sel.has(s.id));
const common = (songs, k) => { const v = songs.map((s) => s.tags[k]).filter(Boolean); return v.length === songs.length && v.every((x) => x === v[0]) ? v[0] : ''; };

// ------------------------------------------------------------- registro

const LOG = [];
/** Apunta lo que se ha hecho de verdad (leer, convertir, grabar), con la hora. */
function log(level, text) {
  LOG.push({ time: new Date(), level, text });
  if (LOG.length > 300) LOG.shift();
  renderLog();
}
function renderLog() {
  if (!logEl) return;
  logEl.replaceChildren(LOG.length
    ? h('ol', { class: 'burn-log' }, ...LOG.map((x) => h('li', { class: x.level }, h('time', { text: x.time.toLocaleTimeString(locale()) }), h('span', { text: x.text }))))
    : h('p', { class: 'muted', text: 'Registro de lectura, conversión y grabación, con la hora de cada operación y los errores.' }));
  logEl.scrollTop = logEl.scrollHeight;
}

// ------------------------------------------------------------ leer audios

const fileReader = (file) => async (offset, length) => new Uint8Array(await file.slice(offset, offset + length).arrayBuffer());

/** Duración con el reproductor del navegador (para lo que no se entiende por cabeceras). */
function mediaDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    let finished = false;
    const done = (v) => { if (finished) return; finished = true; URL.revokeObjectURL(url); resolve(v); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? a.duration : null);
    a.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
    a.src = url;
  });
}

async function readSong(s) {
  const read = fileReader(s.file);
  const tags = await readAudioTags(read, s.size);
  s.info = await audioInfo(read, s.size).catch(() => null);
  let d = s.info?.duration;
  if (!(d > 0) || !Number.isFinite(d)) d = await mediaDuration(s.file);
  s.duration = d > 0 ? d : null;
  s.loading = false;
  const t = { title: tags.title || '', artist: tags.artist || '', album: tags.album || '', albumArtist: tags.albumArtist || '', year: tags.year || '', genre: tags.genre || '' };
  // Sin etiquetas: del nombre del archivo («Artista - Título (Official Video).mp3»).
  if (!t.title) {
    const sp = SONG_TOOLS.split({ title: '', artist: t.artist, file: s.name });
    if (sp.title) { t.title = sp.title; if (!t.artist) t.artist = sp.artist; } else t.title = SONG_TOOLS.clean(SONG_TOOLS.fromFile({ file: s.name })).title;
  }
  s.tags = t;
  s.orig = { ...t };
  if (tags.picture) s.picture = new Blob([tags.picture.data], { type: tags.picture.mime });
}

/** Añade archivos ({ file, rel }) a la lista. Devuelve cuántos se añadieron. */
export async function addBurnFiles(list) {
  const known = new Set(S.songs.map((s) => `${s.rel}|${s.size}`));
  const audios = list.filter(({ file }) => AUDIO_RE.test(file.name) || file.type.startsWith('audio/'));
  const fresh = audios.filter(({ file, rel }) => !known.has(`${rel}|${file.size}`));
  if (!fresh.length) {
    toast(audios.length ? 'Esas canciones ya están en la lista.' : 'No se han encontrado archivos de audio (MP3, M4A, FLAC, OGG, Opus, WAV…).', 'warn', 5000);
    return 0;
  }
  // Orden inicial: por carpeta y nombre, con los números en orden natural.
  fresh.sort((a, b) => a.rel.localeCompare(b.rel, 'es', { numeric: true }));
  const songs = fresh.map(({ file, rel }) => ({
    id: newId('song'), file, name: file.name, rel, size: file.size, ext: (file.name.split('.').pop() || '').toUpperCase(),
    duration: null, loading: true, tags: { title: file.name }, orig: {}, picture: null,
  }));
  S.songs.push(...songs);
  refresh();
  toast(`Leyendo ${songs.length} canci${songs.length === 1 ? 'ón' : 'ones'}…`, 'info', 60000);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < songs.length) {
      const s = songs[next++];
      try { await readSong(s); } catch { s.loading = false; s.error = true; }
      scheduleList();
    }
  }));
  refresh();
  const missing = songs.filter((s) => s.duration == null).length;
  log('ok', `${songs.length} canci${songs.length === 1 ? 'ón leída' : 'ones leídas'}.`);
  for (const s of songs.filter((x) => x.error || x.duration == null)) log('warn', `${s.name}: no se puede leer su duración.`);
  const other = list.length - audios.length;
  if (mobile.matches) document.getElementById('ws-burn').scrollTo({ top: 0, behavior: 'smooth' }); // en el móvil, la lista está arriba
  toast([
    `${songs.length} canci${songs.length === 1 ? 'ón añadida' : 'ones añadidas'}.`,
    audios.length - fresh.length ? `${audios.length - fresh.length} ya estaban.` : '',
    other ? `${other} archivo${other === 1 ? '' : 's'} que no son audio, ignorado${other === 1 ? '' : 's'}.` : '',
    missing ? `${missing} sin duración: es posible que no se puedan convertir.` : '',
  ].filter(Boolean).join(' '), missing ? 'warn' : 'ok', 7000);
  return songs.length;
}

/** Recorre una carpeta soltada (con sus subcarpetas). */
async function walk(entry, prefix, out) {
  if (entry.isFile) {
    const f = await new Promise((res, rej) => entry.file(res, rej));
    out.push({ file: f, rel: prefix + f.name });
  } else if (entry.isDirectory) {
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) break;
      for (const e of batch) await walk(e, `${prefix}${entry.name}/`, out);
    }
  }
}

/** Archivos o carpetas soltados en la ventana con la pestaña «Grabar» abierta. */
export function addBurnDrop(dt) {
  // Hay que leerlo todo antes del primer «await»: luego el navegador lo vacía.
  const entries = [...(dt.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  const files = [...dt.files];
  (async () => {
    if (!entries.length) return addBurnFiles(files.map((f) => ({ file: f, rel: f.name })));
    const out = [];
    for (const e of entries) await walk(e, '', out).catch(() => {});
    return addBurnFiles(out);
  })();
}

function pickInput(folder) {
  const input = h('input', { type: 'file', multiple: true, accept: folder ? null : 'audio/*,.mp3,.m4a,.flac,.ogg,.opus,.wav,.aiff,.webm' });
  if (folder) input.webkitdirectory = true;
  input.addEventListener('change', () => {
    addBurnFiles([...input.files].map((f) => ({ file: f, rel: f.webkitRelativePath || f.name })));
    input.value = '';
  });
  return input;
}
const pickFolder = () => root.querySelector('#burn-folder-input').click();
const pickFiles = () => root.querySelector('#burn-files-input').click();

// ---------------------------------------------------------- CDs y lista

/** Reparte las canciones en CDs (automático o donde diga el usuario). */
const limitSec = () => capacitySec(prefs.limit);
function computeDiscs() {
  const room = { limitSec: limitSec(), gapSec: prefs.gap };
  const items = S.songs.map((s) => ({ id: s.id, duration: trackSec(lengthOf(s)) }));
  if (prefs.auto && !prefs.even) {
    const discs = layoutDiscs(items, { ...room, split: true });
    S.breaks = new Set(discs.slice(1).map((d) => d.items[0].id));
    return discs;
  }
  if (prefs.auto) S.breaks = new Set(balancedBreaks(items.map((x) => x.duration), room).map((i) => items[i].id));
  const groups = [];
  let cur = null;
  for (const it of items) {
    if (!cur || S.breaks.has(it.id)) { cur = []; groups.push(cur); }
    cur.push(it);
  }
  return groups.map((g) => layoutDiscs(g, { ...room, split: false })[0]);
}

function markDuplicates() {
  const seen = new Set();
  for (const s of S.songs) {
    const key = `${s.tags.title}|${s.tags.artist}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, '');
    s.dup = seen.has(key);
    seen.add(key);
  }
}

function rowEl(s, num, over, end = 0) {
  const sel = S.sel.has(s.id);
  const sub = [s.tags.artist, s.tags.album].filter(Boolean).join(' · ');
  return h('div', { class: `burn-row${sel ? ' sel' : ''}${over ? ' over' : ''}${currentSong() === s ? ` now${playing() ? ' playing' : ''}` : ''}`, 'data-id': s.id },
    h('span', { class: 'drag', text: '⋮⋮', title: 'Arrastra para cambiar el orden' }),
    h('input', { type: 'checkbox', checked: sel, 'aria-label': `Seleccionar «${s.tags.title}»` }),
    playBtn(s, num),
    h('span', { class: 't' }, h('b', { text: s.tags.title || '(sin título)', 'data-raw': s.tags.title ? '' : null }), h('small', { text: sub || s.rel, 'data-raw': '' })),
    over ? h('em', { class: 'tag bad', text: 'no cabe' }) : null,
    s.dup ? h('em', { class: 'tag warn', text: 'repetida', title: 'Otra canción tiene el mismo título y artista' }) : null,
    s.error ? h('em', { class: 'tag bad', text: 'ilegible' }) : null,
    s.sound ? h('em', { class: 'tag', text: 'sonido propio', title: 'Tiene ajustes de sonido propios' }) : null,
    h('span', { class: 'd', text: s.duration == null ? (s.loading ? '…' : '?') : clock(s.duration) }),
    h('span', { class: 'acc', text: s.duration == null ? '' : clock(end), title: 'Tiempo acumulado del CD al terminar esta canción' }));
}

/** Número de pista: al pasar por encima o al sonar, es el botón de reproducir. */
function playBtn(s, num) {
  const on = currentSong() === s && playing();
  const b = h('button', { type: 'button', class: 'n', 'aria-label': `${on ? 'Pausar' : 'Reproducir'} «${s.tags.title || s.name}»` }, h('span', { text: String(num) }), icon(on ? 'pause' : 'play', { size: 15 }));
  b.addEventListener('click', (e) => { e.stopPropagation(); if (currentSong() === s) playPause(); else play(s); });
  return b;
}

function renderList() {
  if (!listEl) return;
  markDuplicates();
  const discs = computeDiscs();
  const map = byId();
  const top = listEl.scrollTop;
  listEl.replaceChildren();
  if (!S.songs.length) {
    listEl.append(h('div', { class: 'burn-empty' },
      artSlot('empty.burn', { fallback: icon('tracks', { size: 44 }), cls: 'burn-empty-art' }),
      h('b', { text: 'Añade canciones' }),
      h('p', { text: 'Arrastra aquí carpetas o archivos, o selecciónalos. También se incluyen las subcarpetas.' }),
      h('div', { class: 'btn-row' }, button('Seleccionar carpeta…', pickFolder, { class: 'primary', icon: 'folder' }), button('Seleccionar archivos…', pickFiles, { icon: 'plus' }))));
    renderTools(discs);
    return;
  }
  const limit = limitSec();
  discs.forEach((d, di) => {
    const left = limit - d.total;
    const movable = di > 0 && !prefs.auto;
    const songs = d.items.map((it) => map.get(it.id));
    listEl.append(h('div', { class: `burn-disc-head${movable ? ' movable' : ''}${left < 0 ? ' over' : ''}`, 'data-break': di ? d.items[0].id : '' },
      movable ? h('span', { class: 'drag', text: '⋮⋮', title: 'Arrastra para cambiar el inicio de este CD' }) : null,
      button(`CD ${di + 1}`, () => { S.sel = new Set(songs.map((s) => s.id)); refresh(); }, { class: 'disc-name', title: 'Seleccionar todas las canciones de este CD' }),
      h('span', { class: 'muted', text: `${songs.length} canci${songs.length === 1 ? 'ón' : 'ones'} · ${clock(d.total)} de ${prefs.limit} min` }),
      h('span', { class: left < 0 ? 'bad' : 'ok', text: left < 0 ? `excede ${clock(-left)}` : `quedan ${clock(left)}` }),
      movable ? button('✕', () => { S.breaks.delete(d.items[0].id); refresh(); }, { class: 'icon', title: 'Unir al CD anterior' }) : null,
      h('div', { class: 'burn-bar' }, h('i', { style: { width: `${Math.min(100, (d.total / limit) * 100)}%` } }))));
    d.items.forEach((it, k) => listEl.append(rowEl(map.get(it.id), k + 1, it.over, it.end)));
  });
  listEl.scrollTop = top;
  renderTools(discs);
}

/** Marca la que suena sin rehacer la lista. */
function markPlaying() {
  const map = byId();
  listEl?.querySelectorAll('.burn-row').forEach((r) => {
    const s = map.get(r.dataset.id);
    const now = currentSong() === s;
    r.classList.toggle('now', now);
    r.classList.toggle('playing', now && playing());
    r.querySelector('button.n .ico')?.replaceWith(icon(now && playing() ? 'pause' : 'play', { size: 15 }));
  });
}

let listTimer = 0;
function scheduleList() {
  clearTimeout(listTimer);
  listTimer = setTimeout(() => { renderList(); renderSummary(); }, 120);
}

function renderTools(discs = computeDiscs()) {
  if (!toolsEl) return;
  const n = S.sel.size;
  const all = h('input', { type: 'checkbox', checked: n > 0 && n === S.songs.length, 'aria-label': 'Seleccionar todas' });
  all.indeterminate = n > 0 && n < S.songs.length;
  all.addEventListener('change', () => { S.sel = all.checked ? new Set(S.songs.map((s) => s.id)) : new Set(); refresh(); });
  const total = S.songs.reduce((t, s) => t + (s.duration || 0), 0);
  const sort = select('', [
    { value: '', label: 'Ordenar…' }, { value: 'path', label: 'Por carpeta y archivo' }, { value: 'artist', label: 'Por artista' },
    { value: 'title', label: 'Por título' }, { value: 'album', label: 'Por álbum' }, { value: 'long', label: 'De mayor a menor duración' },
    { value: 'reverse', label: 'Invertir el orden' }, { value: 'pack', label: 'Para usar menos CD' }, { value: 'playlist', label: 'Según una lista de Spotify, Tidal…' },
  ], (v) => (v === 'playlist' ? sortByPlaylistDialog() : sortSongs(v)));
  toolsEl.hidden = !S.songs.length;
  toolsEl.replaceChildren(
    h('label', { class: 'check' }, all, h('span', { text: n ? `${n} seleccionada${n === 1 ? '' : 's'}` : 'Todas' })),
    h('span', { class: 'muted', text: S.songs.length ? `${S.songs.length} canciones · ${clock(total)} · ${discs.length} CD` : '' }),
    h('span', { class: 'spacer' }),
    ...(S.songs.length ? [sort] : []));
}

/** Ordena los archivos como una lista pública (o pegada), por parecido del nombre. */
export function sortByPlaylistDialog() {
  if (!S.songs.length) {
    toast('Añade primero tus archivos de audio. La lista solo aporta el orden y los nombres, no el sonido.', 'warn', 6000);
    return;
  }
  const items = S.songs.map((s) => ({ title: s.tags.title || s.name, artist: s.tags.artist || '', duration: s.duration, file: s.rel, song: s }));
  openPlaylistDialog({
    items, itemLabel: 'archivos', canReplace: false, fillTags: true,
    onApply: ({ result, fillTags }) => {
      // Sólo donde el parecido es claro: un título equivocado sería peor que el del archivo.
      const sure = fillTags ? result.pairs.filter((p) => p.score > 0.6) : [];
      for (const { item, entry } of sure) Object.assign(item.song.tags, { title: entry.title || item.song.tags.title, artist: entry.artist || item.song.tags.artist });
      S.songs = [...result.pairs.map((p) => p.item.song), ...result.unmatchedItems.map((i) => i.song)];
      refresh();
      const miss = result.unmatchedEntries.length;
      toast(`${result.pairs.length} canciones ordenadas según la lista${sure.length ? `, ${sure.length} con sus títulos y artistas` : ''}.${miss ? ` Canciones de la lista que faltan: ${miss}.` : ''}`, 'ok', 6000);
    },
  });
}

function sortSongs(kind) {
  const cmp = (k) => (a, b) => (a.tags[k] || '').localeCompare(b.tags[k] || '', 'es', { numeric: true, sensitivity: 'base' });
  if (kind === 'path') S.songs.sort((a, b) => a.rel.localeCompare(b.rel, 'es', { numeric: true }));
  else if (kind === 'artist') S.songs.sort((a, b) => cmp('artist')(a, b) || cmp('album')(a, b) || cmp('title')(a, b));
  else if (kind === 'title') S.songs.sort(cmp('title'));
  else if (kind === 'album') S.songs.sort((a, b) => cmp('album')(a, b) || a.rel.localeCompare(b.rel, 'es', { numeric: true }));
  else if (kind === 'long') S.songs.sort((a, b) => (b.duration || 0) - (a.duration || 0));
  else if (kind === 'reverse') S.songs.reverse();
  else if (kind === 'pack') {
    const was = computeDiscs().length;
    const order = packOrder(S.songs.map((s) => trackSec(lengthOf(s))), { limitSec: limitSec(), gapSec: prefs.gap });
    const old = S.songs;
    S.songs = order.map((i) => old[i]);
    const now = computeDiscs().length;
    if (now >= was) { S.songs = old; toast('Ningún otro orden reduce el número de CD.', 'info'); } else toast(`Las canciones caben ahora en ${now} CD en lugar de ${was}.`, 'ok');
  }
  else return;
  refresh();
}

// ------------------------------------------------------------- selección

function onListClick(e) {
  const rowNode = e.target.closest('.burn-row');
  if (!rowNode || e.target.closest('.drag, button')) return;
  const id = rowNode.dataset.id;
  const ids = S.songs.map((s) => s.id);
  if (e.target.matches('input[type=checkbox]')) {
    if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id);
    S.anchor = id;
  } else if (e.shiftKey && S.anchor && ids.includes(S.anchor)) {
    const [a, b] = [ids.indexOf(S.anchor), ids.indexOf(id)].sort((x, y) => x - y);
    if (!(e.ctrlKey || e.metaKey)) S.sel.clear();
    for (const x of ids.slice(a, b + 1)) S.sel.add(x);
  } else if (e.ctrlKey || e.metaKey) {
    if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id);
    S.anchor = id;
  } else {
    S.sel = new Set([id]);
    S.anchor = id;
  }
  refresh();
}

function onListKey(e) {
  if (e.target.closest('input, select, textarea') && !e.target.matches('input[type=checkbox]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    S.sel = new Set(S.songs.map((s) => s.id));
    refresh();
  } else if (e.key === ' ' && !e.target.matches('input, button')) {
    e.preventDefault();
    const s = byId().get(S.anchor);
    if (s && s !== currentSong()) play(s); else playPause();
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel.size) {
    e.preventDefault();
    removeSelected();
  } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && S.sel.size) {
    e.preventDefault();
    move(e.key === 'ArrowUp' ? 'up' : 'down');
  } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && S.songs.length) {
    e.preventDefault();
    const ids = S.songs.map((s) => s.id);
    const i = Math.max(0, Math.min(ids.length - 1, ids.indexOf(S.anchor) + (e.key === 'ArrowUp' ? -1 : 1)));
    if (e.shiftKey) S.sel.add(ids[i]); else S.sel = new Set([ids[i]]);
    S.anchor = ids[i];
    refresh();
    listEl.querySelector(`[data-id="${ids[i]}"]`)?.scrollIntoView({ block: 'nearest' });
  }
}

/** Mueve lo elegido: arriba, abajo, al principio o al final. */
function move(where) {
  const sel = selected();
  if (!sel.length) return;
  const rest = S.songs.filter((s) => !S.sel.has(s.id));
  let at;
  if (where === 'top') at = 0;
  else if (where === 'bottom') at = rest.length;
  else {
    const first = S.songs.indexOf(sel[0]);
    const before = S.songs.slice(0, first).filter((s) => !S.sel.has(s.id)).length;
    at = where === 'up' ? Math.max(0, before - 1) : Math.min(rest.length, before + 1);
  }
  rest.splice(at, 0, ...sel);
  S.songs = rest;
  refresh();
  listEl.querySelector(`[data-id="${sel[0].id}"]`)?.scrollIntoView({ block: 'nearest' });
}

function removeSelected() {
  const n = S.sel.size;
  if (n > 1 && !confirm(`¿Quieres quitar ${n} canciones de la lista? Los archivos originales no se borran.`)) return;
  S.songs = S.songs.filter((s) => !S.sel.has(s.id));
  for (const id of S.sel) S.breaks.delete(id);
  S.sel.clear();
  refresh();
}

/** Arrastrar: si la canción arrastrada está elegida, se mueven todas las elegidas. */
function onSortEnd(e) {
  const order = [];
  const breaks = new Set();
  let pendingBreak = false;
  for (const node of listEl.children) {
    if (node.classList.contains('burn-disc-head')) { if (node.dataset.break) pendingBreak = true; continue; }
    if (!node.dataset.id) continue;
    order.push(node.dataset.id);
    if (pendingBreak) { breaks.add(node.dataset.id); pendingBreak = false; }
  }
  const dragged = e.item?.dataset.id;
  let ids = order;
  if (dragged && S.sel.has(dragged) && S.sel.size > 1) {
    const group = S.songs.map((s) => s.id).filter((id) => S.sel.has(id));
    ids = order.flatMap((id) => (id === dragged ? group : S.sel.has(id) ? [] : [id]));
    // Un salto de CD que caía en una canción del grupo pasa a la siguiente.
    for (const id of group) if (breaks.has(id) && id !== group[0]) breaks.delete(id);
  }
  const map = byId();
  S.songs = ids.map((id) => map.get(id));
  // Si se arrastra el encabezado de un CD, el reparto pasa a ser a mano.
  if (e.item?.classList.contains('burn-disc-head')) prefs.auto = false;
  if (!prefs.auto) S.breaks = breaks;
  refresh();
}

// --------------------------------------------------------- datos (detalle)

/** Lo que hay en cada CD: pistas, duración, lo que queda y lo que ocupa. */
function discInfo() {
  const limit = limitSec();
  return computeDiscs().flatMap((d, i) => {
    const left = limit - d.total;
    const info = h('dl', { class: 'burn-info' });
    const add = (k, v, cls) => info.append(h('dt', { text: k }), h('dd', { text: v, class: cls || null }));
    add('Pistas', String(d.items.length));
    add('Duración', prefs.gap > 0 ? `${clock(d.total)} con las pausas` : clock(d.total));
    add(left < 0 ? 'Exceso' : 'Libre', clock(Math.abs(left)), left < 0 ? 'bad' : 'ok');
    add('Tamaño en WAV', `${Math.round(d.items.reduce((t, it) => t + it.duration, 0) * CD_RATE * 4 / 1048576)} MB`);
    return [h('h3', { text: `CD ${i + 1}` }), info];
  });
}

function renderDetail() {
  if (!detailEl) return;
  const sel = selected();
  detailEl.replaceChildren();
  if (!sel.length) {
    if (S.songs.length) detailEl.append(...discInfo());
    detailEl.append(h('h3', { text: 'Datos de la canción' }), h('p', { class: 'muted', text: S.songs.length
      ? `Selecciona una canción para ver y modificar sus datos. Para seleccionar varias, ${matchMedia('(pointer: coarse)').matches ? 'marca sus casillas' : 'usa Ctrl + clic (una a una), Mayús + clic (un intervalo) o sus casillas'}. Los cambios se aplican a toda la selección.`
      : 'Aquí se muestran los datos de la canción seleccionada (título, artista, álbum…). También se pueden modificar los de varias a la vez.' }));
    return;
  }
  const many = sel.length > 1;
  detailEl.append(h('h3', { text: many ? `${sel.length} canciones seleccionadas` : 'Datos de la canción' }));
  if (many) detailEl.append(h('p', { class: 'help', text: `Los cambios se aplican a las ${sel.length}. Los campos con «varios valores» se conservan si no los modificas.` }));

  const grid = h('div', { class: 'burn-fields' });
  for (const [k, label] of FIELDS) {
    const vals = [...new Set(sel.map((s) => s.tags[k] || ''))];
    const same = vals.length === 1;
    const dl = `burn-dl-${k}`;
    const input = h('input', { type: 'text', value: same ? vals[0] : '', placeholder: same ? '' : 'varios valores', list: k === 'title' ? null : dl, 'data-field': k });
    input.addEventListener('input', () => { for (const s of sel) s.tags[k] = input.value; scheduleList(); });
    const options = [...new Set(S.songs.map((s) => s.tags[k]).filter(Boolean))].slice(0, 200);
    grid.append(h('label', { class: `field${k === 'year' || k === 'genre' ? ' half' : ''}` }, h('span', { class: 'field-label', text: label }), input,
      k === 'title' ? null : h('datalist', { id: dl }, ...options.map((v) => h('option', { value: v })))));
  }
  detailEl.append(grid);

  const tool = (label, fn, title) => button(label, () => {
    for (const s of sel) Object.assign(s.tags, fn === 'reset' ? s.orig : fn({ title: s.tags.title, artist: s.tags.artist, file: s.name }));
    refresh();
  }, { title });
  detailEl.append(h('h4', { text: many ? 'Corregir la selección' : 'Corregir' }), h('div', { class: 'btn-row wrap' },
    tool('Separar «Artista - Título»', SONG_TOOLS.split, 'Separa el título o el nombre del archivo cuando tiene el formato «Artista - Canción»'),
    tool('Limpiar títulos', SONG_TOOLS.clean, 'Quita «(Official Video)», «[HD]», «(Letra)», « | Canal»…'),
    tool('Limpiar artista', SONG_TOOLS.cleanArtist, 'Quita « - Topic» y «VEVO» de los canales de YouTube'),
    tool('Usar el nombre del archivo como título', SONG_TOOLS.fromFile),
    tool('Mayúsculas Iniciales', (x) => ({ title: TITLE_TOOLS.title(x.title || '') }), 'Pone en mayúscula la primera letra de cada palabra'),
    tool('Quitar «feat.»', (x) => ({ title: TITLE_TOOLS.noFeat(x.title || '') })),
    tool('Intercambiar título y artista', SONG_TOOLS.swap),
    tool('Restaurar los datos del archivo', 'reset', 'Descarta los cambios hechos en los datos')));

  detailEl.append(h('h4', { text: 'Orden' }), h('div', { class: 'btn-row wrap' },
    button('Mover al principio', () => move('top'), { icon: 'al-top' }), button('Subir', () => move('up'), { icon: 'up', title: 'Alt + ↑' }),
    button('Bajar', () => move('down'), { icon: 'down', title: 'Alt + ↓' }), button('Mover al final', () => move('bottom'), { icon: 'al-bottom' }),
    button('Empezar un CD aquí', () => {
      computeDiscs();
      prefs.auto = false;
      savePrefs();
      S.breaks.add(sel[0].id);
      refresh();
      renderOptions();
    }, { title: 'La primera canción seleccionada inicia un CD nuevo y el reparto pasa a ser manual' }),
    button('Quitar de la lista', removeSelected, { class: 'danger', title: 'Supr. Los archivos originales no se borran' })));

  const info = h('dl', { class: 'burn-info' });
  const add = (k, v) => info.append(h('dt', { text: k }), h('dd', { text: v }));
  if (many) {
    add('Duración', clock(sel.reduce((t, s) => t + (s.duration || 0), 0)));
    add('Tamaño en WAV', `${Math.round(sel.reduce((t, s) => t + (s.duration || 0), 0) * CD_RATE * 4 / 1048576)} MB`);
  } else {
    const s = sel[0];
    add('Archivo', s.name);
    if (s.rel.includes('/')) add('Carpeta', s.rel.slice(0, s.rel.lastIndexOf('/')));
    const i = s.info || {};
    add('Formato', [i.codec || s.ext, i.rate && `${(i.rate / 1000).toLocaleString(locale())} kHz`, i.bits && `${i.bits} bits`, i.kbps && `${i.kbps} kbps`].filter(Boolean).join(' · '));
    const a = analysisOf(s);
    if (a && Number.isFinite(a.loudness)) add('Sonoridad', `${a.loudness.toFixed(1).replace('.', ',').replace('-', '−')} LUFS`);
    add('Duración', s.duration == null ? 'desconocida' : clock(s.duration));
    add('Tamaño', `${(s.size / 1048576).toFixed(1)} MB → ${Math.round((s.duration || 0) * CD_RATE * 4 / 1048576)} MB en WAV`);
  }
  detailEl.append(h('h4', { text: 'Archivo' }), info);
  if (!many) {
    const s = sel[0];
    detailEl.append(h('div', { class: 'btn-row' }, button('Reproducir la canción', () => play(s), { icon: 'play' }), s.error ? null : button('Sonido…', () => sound(s), { icon: 'sliders' })));
    if (s.picture) {
      const url = URL.createObjectURL(s.picture);
      const img = h('img', { class: 'burn-cover', src: url, alt: 'Carátula incluida en el archivo' });
      img.onload = () => URL.revokeObjectURL(url);
      detailEl.append(img);
    }
  }
}

// ------------------------------------------------------------- opciones

let summaryEl = null;
function renderSummary() {
  if (!summaryEl) return;
  const discs = computeDiscs();
  const over = discs.filter((d) => d.total > limitSec()).length;
  summaryEl.textContent = S.songs.length
    ? `${S.songs.length} canciones en ${discs.length} CD${over ? ` · ${over} excede${over === 1 ? '' : 'n'} la duración máxima` : ''}.`
    : 'No hay canciones.';
  summaryEl.className = `help${over ? ' bad' : ''}`;
}

function renderOptions() {
  if (!root) return;
  const discs = computeDiscs();
  summaryEl = h('p', { class: 'help' });
  progressEl = h('div', { class: 'burn-progress', hidden: !S.busy }, h('progress', { max: 1, value: 0 }), h('span', { class: 'muted' }),
    button('Cancelar', () => S.abort?.abort()));
  const setPref = (k, v) => { prefs[k] = v; savePrefs(); refresh(); renderOptions(); };
  const top = root.querySelector('.burn-side-body')?.scrollTop || 0;
  const bodyEl = h('div', { class: 'burn-side-body' }, ...[
    h('div', { hidden: true }, Object.assign(pickInput(true), { id: 'burn-folder-input' }), Object.assign(pickInput(false), { id: 'burn-files-input' })),
    section('Añadir canciones',
      h('div', { class: 'burn-add' }, button('Carpeta…', pickFolder, { icon: 'folder', title: 'Añade los audios de una carpeta y sus subcarpetas' }), button('Archivos…', pickFiles, { icon: 'plus' })),
      h('p', { class: 'help', text: 'MP3, M4A, FLAC, OGG, Opus, AIFF o WAV. También puedes arrastrarlos a la lista.' }),
      button('Orden y títulos de una lista…', sortByPlaylistDialog, { icon: 'link', class: 'wide-btn', title: 'Pega el enlace de una lista de Tidal, Spotify, Deezer o YouTube para ordenar tus archivos igual y copiar sus títulos y artistas' }),
      summaryEl,
      S.songs.length ? button('Vaciar la lista', () => {
        if (!confirm('¿Quieres quitar todas las canciones de la lista? Los archivos originales no se borran.')) return;
        S.songs = []; S.sel.clear(); S.breaks.clear(); refresh(); renderOptions();
      }, { class: 'danger ghost wide-btn' }) : null),
    section('Discos',
      row('Capacidad del CD', select(prefs.limit, [{ value: 80, label: '80 min (700 MB), estándar' }, { value: 74, label: '74 min (650 MB)' }], (v) => setPref('limit', Number(v)))),
      row('Pausa entre canciones', select(prefs.gap, GAPS, (v) => setPref('gap', Number(v))),
        { help: prefs.gap < 0 ? 'El final de cada canción se funde con el principio de la siguiente (fundido cruzado). El CD se graba sin pausas.' : prefs.gap ? 'Si grabas con otro programa, configura en él la misma pausa.' : 'Para grabaciones en directo y discos continuos. Si grabas con otro programa, configura también en él la grabación sin pausas.' }),
      row('Reparto en varios CD', select(prefs.auto ? (prefs.even ? 'even' : 'auto') : 'manual', [
        { value: 'auto', label: 'Automático: completa un CD y continúa en el siguiente' }, { value: 'even', label: 'Equilibrado: varios CD de duración similar' }, { value: 'manual', label: 'Manual: tú decides dónde empieza cada CD' },
      ], (v) => { prefs.even = v === 'even'; setPref('auto', v !== 'manual'); }), { help: prefs.auto ? '' : 'Arrastra el encabezado «CD 2», «CD 3»… o usa «Empezar un CD aquí». Las canciones que no caben se marcan en rojo como «no cabe».' })),
    section('Sonido',
      h('p', { class: 'help', text: S.songs.some(isTouched) ? 'Hay ajustes activos: se aplican al guardar y al grabar.' : 'Opcional: normaliza la sonoridad, ecualiza y compara el resultado con el original. Sin ajustes, las canciones solo se convierten al formato CD-Audio.' }),
      button('Escuchar y ajustar…', () => sound(selected()[0] || currentSong()), { icon: 'sliders', class: 'wide-btn', disabled: !S.songs.some((s) => !s.error && !s.loading) })),
    section('Guardar',
      row('Formato de salida', select(prefs.output, [{ value: 'wav', label: 'Un WAV por canción y su lista' }, { value: 'bin', label: 'Imagen de disco (BIN + CUE)' }], (v) => setPref('output', v)),
        { help: prefs.output === 'bin' ? 'El disco completo en un archivo; el .cue contiene las pausas y los títulos (CD-Text). Se graba con programas como ImgBurn o CDBurnerXP. Un CD lleno ocupa unos 800 MB.' : '' }),
      ...(prefs.output === 'bin' ? [] : [
      row('Nombre de los archivos', select(prefs.withArtist ? 'artist' : 'title', [{ value: 'title', label: 'Título.wav' }, { value: 'artist', label: 'Artista - Título.wav' }], (v) => setPref('withArtist', v === 'artist'))),
      toggle(prefs.numbered, (v) => setPref('numbered', v), 'Número al principio (01 - …)'),
      h('p', { class: 'help', text: `WAV de 44,1 kHz, 16 bits y estéreo, con título, artista, álbum y número de pista.${discs.length > 1 ? ' Una carpeta por CD.' : ''} En CDBurnerXP elige «Disco de audio» y arrastra «Lista en orden.m3u8» a las pistas. En ImgBurn abre el .cue, que incluye las pausas y los títulos.` })])),
    nativeSection(discs),
    section('Libreto',
      h('p', { class: 'help', text: 'Copia los títulos y las duraciones a «Canciones» para usarlos en el libreto.' }),
      h('div', { class: 'btn-row wrap' }, ...(S.songs.length ? discs.map((_, i) => button(discs.length > 1 ? `Copiar el CD ${i + 1}` : 'Copiar a «Canciones»', () => toBooklet(i))) : [h('span', { class: 'muted', text: 'Añade primero canciones.' })])))].filter(Boolean));
  root.replaceChildren(
    h('div', { class: 'tool-head' }, h('h2', { text: 'Grabar' }), button('Ayuda', () => opts.help?.(), { class: 'icon ghost icon-only', icon: 'help', title: 'Ayuda' })),
    bodyEl,
    h('footer', { class: 'print-foot' }, progressEl, button('Convertir y guardar…', convert, { class: 'primary wide-btn', icon: 'save', title: 'Genera los WAV y las listas para un programa de grabación', disabled: !S.songs.length || S.busy })));
  bodyEl.scrollTop = top;
  renderSummary();
  placeDetail();
}

/**
 * «Grabar en la grabadora»: sólo en el escritorio (en la web no aparece). Fuera
 * de Windows los botones salen desactivados con el aviso.
 */
function nativeSection(discs) {
  const support = burnSupport();
  if (support.reason === 'web') return null;
  const off = !support.available;
  const many = discs.length > 1;
  return section('Grabar el disco',
    h('p', { class: 'help', text: off
      ? 'Disponible solo en Windows. Aquí puedes guardar los WAV y grabarlos con otro programa.'
      : 'Graba el CD directamente con la grabadora del equipo. Inserta un CD-R vacío.' }),
    h('div', { class: 'burn-native-btns' }, ...(S.songs.length
      ? discs.map((_, i) => button(many ? `Grabar CD ${i + 1}…` : 'Grabar CD…', () => burnDisc(i), {
        icon: 'burn', class: i === 0 ? 'primary' : '', disabled: off || S.busy, title: off ? 'Solo en Windows' : `Grabar el CD ${i + 1} con la grabadora`,
      }))
      : [button('Grabar CD…', () => {}, { icon: 'burn', disabled: true, title: off ? 'Solo en Windows' : 'Añade primero las canciones' })])));
}

/** Pausas entre canciones; las negativas son mezclas. */
const GAPS = [{ value: 2, label: '2 segundos (estándar)' }, { value: 0, label: 'Sin pausa' }, { value: 1, label: '1 segundo' }, { value: 3, label: '3 segundos' }, { value: 5, label: '5 segundos' },
  { value: -2, label: 'Fundido cruzado de 2 segundos' }, { value: -4, label: 'Fundido cruzado de 4 segundos' }, { value: -8, label: 'Fundido cruzado de 8 segundos' }];

/** Abre «Sonido» en esta canción (o en la primera). */
function sound(song) {
  const songs = S.songs.filter((s) => !s.error && !s.loading);
  openSound({ songs, song: songs.includes(song) ? song : null, onChange: () => { renderList(); renderSummary(); }, onClose: refresh });
}

/** Abre el diálogo de grabar para el CD `di` del reparto. */
function burnDisc(di) {
  if (S.songs.some((s) => s.loading)) { toast('Espera a que termine la lectura de las canciones.', 'warn'); return; }
  const d = computeDiscs()[di];
  if (!d) return;
  const map = byId();
  const songs = d.items.map((it) => map.get(it.id));
  const bad = songs.filter((s) => s.error || s.duration == null);
  if (bad.length) { toast(`Hay ${bad.length} canci${bad.length === 1 ? 'ón que no se lee' : 'ones que no se leen'} en este CD: quítalas antes de grabar.`, 'warn', 7000); return; }
  if (d.total > limitSec() && !confirm('Este CD excede la duración máxima. ¿Quieres continuar? Antes de grabar se comprobará la capacidad del disco insertado.')) return;
  openBurnDialog({
    title: `CD ${di + 1}`,
    songs: songs.map((s) => ({ title: s.tags.title || s.name, duration: trackSec(lengthOf(s)) })),
    gapSec: prefs.gap,
    tracks: (o) => discTracks(songs, { ...o, gapSec: prefs.gap, album: S.songs }),
    log,
  });
}

/** En el ordenador los datos van al lado de la lista; en el móvil, con las opciones. */
function placeDetail() {
  if (!detailEl) return;
  const side = stage?.querySelector('.burn-info-body');
  if (mobile.matches) { const b = root?.querySelector('.burn-side-body'); if (b) b.prepend(detailEl); } else if (side && detailEl.parentNode !== side) side.append(detailEl);
}

function refresh() {
  forgetMissing();
  playerEl?.refresh();
  renderList();
  renderDetail();
  renderOptions();
}

// ------------------------------------------------------- convertir a WAV

function setProgress(done, total, text) {
  if (!progressEl) return;
  progressEl.hidden = false;
  progressEl.querySelector('progress').value = total ? done / total : 0;
  progressEl.querySelector('span').textContent = text;
}

/** Datos del disco (título, artista, año y género) sacados de sus canciones. */
const discMeta = (songs) => ({ title: common(songs, 'album'), artist: common(songs, 'albumArtist') || common(songs, 'artist') || (songs.length ? 'Varios artistas' : ''), year: common(songs, 'year'), genre: common(songs, 'genre') });

async function convert() {
  if (S.busy || !S.songs.length) return;
  const discs = computeDiscs();
  const map = byId();
  if (S.songs.some((s) => s.loading)) return toast('Espera a que termine la lectura de las canciones.', 'warn');
  if (discs.some((d) => d.total > limitSec()) && !confirm('Algún CD excede la duración máxima (las canciones marcadas como «no cabe»). ¿Quieres guardarlo de todos modos?')) return;
  const out = await window.api.pickOutputFolder();
  if (!out) return;
  S.busy = true;
  S.abort = new AbortController();
  const { signal } = S.abort;
  const image = prefs.output === 'bin';
  log('info', `${image ? 'Preparando la imagen de' : 'Convirtiendo'} ${S.songs.length} canciones en «${out.name}»…`);
  renderOptions();
  const total = S.songs.length;
  const multi = discs.length > 1;
  const errors = [];
  const text = (t) => new TextEncoder().encode(t);
  let done = 0;
  let written = 0;
  let open = ''; // archivo a medio escribir
  try {
    for (let di = 0; di < discs.length; di += 1) {
      const songs = discs[di].items.map((it) => map.get(it.id));
      const names = wavNames(songs.map((s) => s.tags), prefs.numbered, prefs.withArtist);
      const dir = multi ? `CD ${di + 1}/` : '';
      const base = multi ? `CD ${di + 1}` : 'CD';
      const tracks = [];
      let gap = 0;
      const before = done;
      const steps = {
        gapSec: prefs.gap, album: S.songs, signal,
        onSong: (k, s) => { done = before + k; setProgress(done, total, `${done + 1} de ${total}: ${s.tags.title}`); },
        onProgress: (i, n) => setProgress(done, total, `Midiendo la sonoridad: ${i + 1} de ${n}`),
        onError: (s, e) => { errors.push(`«${s.name}»: ${errorText(e)}`); log('bad', errors.at(-1)); },
      };
      for await (const t of discTracks(songs, steps)) {
        const s = songs[t.index];
        const sectors = t.pcm.length / SECTOR;
        if (image) {
          open = `${dir}${base}.bin`;
          await window.api.writeOutput(open, t.pcm, { append: tracks.length > 0 });
          if (t.gap) await window.api.writeOutput(open, new Uint8Array(t.gap * SECTOR), { append: true });
        } else await window.api.writeOutput(dir + names[t.index], wavFromPcm(t.pcm, CD_RATE, { ...s.tags, track: t.index + 1 }));
        tracks.push({ ...s.tags, file: names[t.index], sectors, gap, duration: sectors / 75 });
        gap = t.gap;
        written += 1;
      }
      open = '';
      done = before + songs.length;
      if (!tracks.length) continue;
      await window.api.writeOutput(`${dir}${base}.cue`, text(cueSheet({ ...discMeta(songs), file: image ? `${base}.bin` : '', tracks })));
      if (!image) await window.api.writeOutput(`${dir}${multi ? `Lista en orden - CD ${di + 1}` : 'Lista en orden'}.m3u8`, text(m3u(tracks, tracks.map((t) => t.file))));
    }
    setProgress(total, total, 'Finalizando…');
    const all = S.songs;
    await window.api.finishOutput(common(all, 'album') || common(all, 'artist') || 'CD-Audio');
    const what = image ? `${discs.length === 1 ? 'Imagen de disco guardada' : `${discs.length} imágenes de disco guardadas`}` : `${written} WAV guardados`;
    log('ok', `${what} en «${out.name}».`);
    toast(`${what} en ${out.name}${multi ? `, en ${discs.length} carpetas (una por CD)` : ''}.${errors.length ? ` ${errors.length} no se pudieron convertir: ${errors.slice(0, 3).join(' ')}` : ''}`,
      errors.length ? 'warn' : 'ok', 12000);
  } catch (e) {
    if (open) await window.api.dropOutput(open).catch(() => {}); // una imagen a medias no vale
    const msg = e.name === 'AbortError' ? `Cancelado: ${image ? 'la imagen incompleta se ha borrado' : `se guardaron ${written}`}.` : `No se ha podido guardar. ${errorText(e)}`;
    log('bad', msg);
    toast(msg, 'warn', 8000);
  } finally {
    S.busy = false;
    renderOptions();
  }
}

// ----------------------------------------------------------- al librito

function toBooklet(di) {
  const d = computeDiscs()[di];
  if (!d) return;
  const map = byId();
  const songs = d.items.map((it) => map.get(it.id));
  const n = store.state.tracks.length;
  if (n && !confirm(`¿Quieres sustituir las ${n} canciones de «Canciones» por las ${songs.length} ${di || computeDiscs().length > 1 ? `del CD ${di + 1}` : 'de esta lista'}?`)) return;
  const artist = common(songs, 'albumArtist') || common(songs, 'artist');
  const mixed = !common(songs, 'artist');
  const album = common(songs, 'album');
  const year = common(songs, 'year');
  commit((s) => {
    s.tracks = songs.map((x) => makeTrack(mixed && x.tags.artist ? `${x.tags.artist} - ${x.tags.title}` : x.tags.title, x.duration != null ? Math.round(x.duration) : null));
    if (artist && !s.disc.artist) s.disc.artist = artist;
    if (album && !s.disc.title) s.disc.title = album;
    if (year && !s.disc.date) s.disc.date = year;
  }, { rebuild: true });
  toast(`${songs.length} canciones copiadas a «Canciones»${mixed ? ' (con el artista delante, porque son de varios)' : ''}.`, 'ok', 6000);
  opts.showTab?.('tracks');
}

// ---------------------------------------------------------------- panel

export function renderBurnPanel(rootEl, stageEl, options = {}) {
  root = rootEl;
  opts = options;
  if (stage !== stageEl) {
    stage = stageEl;
    toolsEl = h('div', { class: 'burn-tools' });
    listEl = h('div', { class: 'burn-list', tabindex: 0, 'aria-label': 'Canciones' });
    detailEl = h('div', { class: 'burn-detail' });
    logEl = h('div', { class: 'burn-log-body', role: 'log', 'aria-label': 'Registro' });
    initPlayer({ list: () => S.songs.filter((s) => !s.error), decode: decodeSong });
    playerEl = transport();
    const body = h('div', { class: 'burn-info-body' }, detailEl, logEl);
    const tabs = h('div', { class: 'insp-tabs', role: 'tablist' });
    const showSide = (id) => {
      sideTab = id;
      detailEl.hidden = id !== 'data' && !mobile.matches;
      logEl.hidden = id !== 'log';
      tabs.replaceChildren(...[['data', 'Datos'], ['log', 'Registro']].map(([k, label]) => {
        const b = h('button', { type: 'button', role: 'tab', class: `insp-tab${k === id ? ' on' : ''}`, 'aria-selected': String(k === id), text: label });
        b.addEventListener('click', () => showSide(k));
        return b;
      }));
    };
    showSide(sideTab);
    renderLog();
    onPlayer((w) => { if (w === 'song' || w === 'state') markPlaying(); if (w === 'error') toast('No se ha podido reproducir la canción.', 'warn'); });
    stage.replaceChildren(h('div', { class: 'burn-main' }, playerEl, toolsEl, listEl), h('aside', { class: 'burn-info-side' }, tabs, body));
    listEl.addEventListener('dblclick', (e) => { const r = e.target.closest('.burn-row'); if (r && !e.target.closest('input, button')) play(byId().get(r.dataset.id)); });
    listEl.addEventListener('click', onListClick);
    listEl.addEventListener('keydown', onListKey);
    window.Sortable?.create(listEl, {
      handle: '.drag', draggable: '.burn-row, .burn-disc-head.movable', animation: 140, onEnd: onSortEnd,
      // Para que el dedo pueda desplazar la lista sin arrastrar nada sin querer.
      delayOnTouchOnly: true, delay: 120,
    });
    mobile.addEventListener('change', () => { showSide(sideTab); placeDetail(); });
  }
  renderOptions();
  refresh();
}

/** Para la prueba automática. */
export const burnDebug = { state: S, prefs, computeDiscs, refresh, renderOptions, burnDisc };
