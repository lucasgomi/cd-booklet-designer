// Pestaña «Canciones»: lista editable, pegar texto, importar .cue, grupos.
import { icon } from '../icons.js';
import { store, commit, addAsset } from '../store.js';
import { h, section, button, toggle, colorInput, toast } from '../ui.js';
import { parseDuration, formatDuration, totalSeconds, formatTotal, CD_LIMIT_SECONDS } from '../../shared/time.js';
import { parsePastedText, parseCue, cueToTracks, makeTrack, titlesFromFilenames, newId, TITLE_TOOLS, tracksToText } from '../../shared/tracklist.js';
import { syncGroups } from '../../shared/model.js';
import { readAudioTags } from '../../shared/audio-tags.js';
import { openPlaylistDialog, savePlaylistFile } from '../playlist-dialog.js';
import { playlistToText } from '../../shared/playlist.js';
import { openMusicBrainzDialog } from '../musicbrainz-dialog.js';


let summaryEl = null;
let sortable = null;

function summaryContent() {
  const { tracks, disc } = store.state;
  const total = totalSeconds(tracks);
  const missing = tracks.filter((t) => t.duration == null).length;
  const over = total > CD_LIMIT_SECONDS;
  return [
    h('span', { text: `${tracks.length} pistas` }),
    h('span', { class: over ? 'bad' : '', text: `Total ${formatTotal(total, 'mmss')} (${formatTotal(total, disc.totalFormat)})` }),
    over ? h('span', { class: 'bad', text: 'Supera los 80 min de un CD' }) : null,
    missing ? h('span', { class: 'warn', text: `${missing} sin duración` }) : null,
  ];
}

export function updateTracksSummary() {
  summaryEl?.replaceChildren(...summaryContent().filter(Boolean));
}

function trackRow(t, i) {
  const dur = h('input', { type: 'text', class: 'dur', value: formatDuration(t.duration, 'm:ss'), placeholder: 'm:ss', spellcheck: false, 'aria-label': `Duración de la canción ${i + 1}` });
  dur.addEventListener('input', () => {
    const v = dur.value.trim();
    const sec = parseDuration(v);
    dur.classList.toggle('invalid', !!v && sec == null);
    if (!v || sec != null) commit((s) => { s.tracks[i].duration = v ? sec : null; }, { key: `dur.${t.id}` });
  });
  dur.addEventListener('blur', () => { if (!dur.classList.contains('invalid')) dur.value = formatDuration(store.state.tracks[i]?.duration, 'm:ss'); });

  const title = h('input', { type: 'text', class: 'title', value: t.title, placeholder: 'Título', 'aria-label': `Título de la canción ${i + 1}` });
  title.addEventListener('input', () => commit((s) => { s.tracks[i].title = title.value; }, { key: `title.${t.id}` }));
  const short = h('input', { type: 'text', class: 'short', value: t.shortTitle, placeholder: 'Versión abreviada (opcional)', 'aria-label': `Versión abreviada de la canción ${i + 1}` });
  short.addEventListener('input', () => commit((s) => { s.tracks[i].shortTitle = short.value; }, { key: `short.${t.id}` }));
  const group = h('input', { type: 'text', class: 'group', value: t.group, placeholder: 'Grupo', list: 'group-list', 'aria-label': `Grupo de la canción ${i + 1}` });
  group.addEventListener('input', () => commit((s) => { s.tracks[i].group = group.value; }, { key: `group.${t.id}` }));
  group.addEventListener('change', () => commit((s) => { syncGroups(s); }, { rebuild: 'groups' }));

  const swatch = t.group && store.state.groups[t.group.trim()]
    ? h('span', { class: 'swatch', style: { background: store.state.groups[t.group.trim()] } }) : null;

  // La segunda línea (versión abreviada y grupo) sólo sale si tiene algo o al escribir en la canción.
  const row = h('div', { class: `track-row${t.shortTitle || t.group ? ' has-more' : ''}`, 'data-id': t.id },
    h('span', { class: 'drag', title: 'Arrastra para reordenar', text: '⋮⋮' }),
    h('span', { class: 'num', text: String(i + 1) }),
    h('div', { class: 'titles' }, title, short),
    dur,
    h('div', { class: 'group-cell' }, swatch, group),
    button('✕', () => commit((s) => { s.tracks.splice(i, 1); }, { rebuild: 'tracks' }), { class: 'icon danger', title: 'Borrar canción' }));
  row.addEventListener('focusin', (e) => {
    if (!e.target.matches('input') || row.classList.contains('open')) return;
    for (const o of row.parentElement.querySelectorAll('.track-row.open')) o.classList.remove('open');
    row.classList.add('open');
  });
  return row;
}

function groupsSection() {
  const { state } = store;
  const used = [...new Set(state.tracks.map((t) => t.group.trim()).filter(Boolean))];
  return section('Grupos (colores de los números)',
    toggle(state.colorByGroup, (v) => commit((s) => { s.colorByGroup = v; syncGroups(s); }, { rebuild: 'groups' }), 'Colorear los números según el grupo'),
    h('p', { class: 'help', text: 'Escribe un grupo en cada canción (por ejemplo, el álbum de origen) y asigna un color a cada uno.' }),
    used.length
      ? h('div', { class: 'group-list' }, ...used.map((g) => h('div', { class: 'group-item' },
        h('span', { text: g }),
        colorInput(state.groups[g] || '#888888', (v) => commit((s) => { s.groups[g] = v; }, { key: `gcolor.${g}` })))))
      : h('p', { class: 'muted', text: 'No hay grupos.' }));
}

let importOpen = false;
export function renderTracksPanel(root, { openPaste }) {
  const { state } = store;
  sortable?.destroy();
  root.replaceChildren();

  summaryEl = h('div', { class: 'summary' }, ...summaryContent());
  const list = h('div', { class: 'track-list' }, ...state.tracks.map(trackRow));
  const datalist = h('datalist', { id: 'group-list' },
    ...Object.keys(state.groups).map((g) => h('option', { value: g })));

  root.appendChild(section('',
    h('div', { class: 'track-actions wrap' },
      button('Añadir canción', () => {
        commit((s) => { s.tracks.push(makeTrack()); }, { rebuild: 'tracks' });
        const inputs = root.querySelectorAll('.track-row .title');
        inputs[inputs.length - 1]?.focus();
      }, { icon: 'plus', class: 'primary' }),
      button('Pegar lista…', openPaste, { icon: 'copy' })),
    h('details', { class: 'import-box', open: !state.tracks.length || importOpen },
      h('summary', {}, icon('download', { size: 18 }), h('span', { text: 'Importar canciones de…' }), icon('chevron', { size: 16, cls: 'insp-chev' })),
      h('div', { class: 'import-list', onclick: (e) => { if (e.target.closest('button')) e.currentTarget.parentElement.open = false; } },
        button('Spotify, Tidal, Deezer o YouTube', importPlaylist, { icon: 'link', class: 'ghost', title: 'Importa una lista pública u ordena tus canciones según ella' }),
        button('MusicBrainz', searchMusicBrainz, { icon: 'search', class: 'ghost', title: 'Busca el disco e importa sus canciones, sus duraciones y la portada' }),
        button('Archivos de audio', pickAudioFiles, { icon: 'tracks', class: 'ghost', title: 'WAV, MP3, FLAC, M4A, OGG…: crea la lista con las duraciones' }),
        button('Una hoja .cue', importCue, { icon: 'open', class: 'ghost' }))),
    state.tracks.length ? h('div', { class: 'track-actions' }, toolsMenu(),
      button('Vaciar', () => {
        if (state.tracks.length && confirm('¿Quieres borrar todas las canciones de la lista?')) commit((s) => { s.tracks = []; }, { rebuild: 'tracks' });
      }, { class: 'danger' })) : null,
    summaryEl,
    state.tracks.length
      ? h('div', { class: 'track-head' }, h('span'), h('span', { text: 'Nº' }), h('span', { text: 'Título' }), h('span', { text: 'Duración' }), h('span', { text: 'Grupo' }), h('span'))
      : h('p', { class: 'empty', text: 'No hay canciones. Añádelas, pega una lista o importa una hoja .cue.' }),
    list, datalist,
    state.tracks.length ? exportRow() : null));
  root.querySelector('.import-box')?.addEventListener('toggle', (e) => { importOpen = e.target.open; });
  root.appendChild(groupsSection());

  sortable = window.Sortable.create(list, {
    handle: '.drag',
    animation: 140,
    onEnd: (e) => {
      if (e.oldIndex === e.newIndex) return;
      commit((s) => {
        const [moved] = s.tracks.splice(e.oldIndex, 1);
        s.tracks.splice(e.newIndex, 0, moved);
      }, { rebuild: 'tracks' });
    },
  });
}

/** Desplegable con herramientas para toda la lista. */
function toolsMenu() {
  const actions = [
    { value: 'title', label: 'Títulos Con Mayúsculas Iniciales' },
    { value: 'upper', label: 'TÍTULOS EN MAYÚSCULAS' },
    { value: 'lower', label: 'títulos en minúsculas' },
    { value: 'noFeat', label: 'Quitar «feat.» y colaboraciones' },
    { value: 'noParens', label: 'Quitar el texto entre paréntesis' },
    { value: 'noNumbers', label: 'Quitar los números iniciales' },
    { value: 'sort', label: 'Ordenar de la A a la Z' },
    { value: 'reverse', label: 'Invertir el orden' },
    { value: 'shuffle', label: 'Orden aleatorio' },
    { value: 'dedupe', label: 'Quitar canciones repetidas' },
    { value: 'copy', label: 'Copiar la lista como texto' },
  ];
  const sel = h('select', { class: 'tools-menu', title: 'Herramientas de la lista' },
    h('option', { value: '', text: 'Herramientas…' }), ...actions.map((a) => h('option', { value: a.value, text: a.label })));
  sel.addEventListener('change', async () => {
    const k = sel.value;
    sel.value = '';
    if (!k || !store.state.tracks.length) return;
    if (k === 'copy') {
      const text = tracksToText(store.state.tracks, (d) => formatDuration(d, 'm:ss'));
      try { await navigator.clipboard.writeText(text); toast('Lista copiada al portapapeles.', 'ok'); } catch { toast('No se ha podido copiar al portapapeles.', 'bad'); }
      return;
    }
    commit((s) => {
      if (TITLE_TOOLS[k]) {
        // También la versión abreviada, si la hay.
        for (const t of s.tracks) { t.title = TITLE_TOOLS[k](t.title); if (t.shortTitle) t.shortTitle = TITLE_TOOLS[k](t.shortTitle); }
      } else if (k === 'sort') s.tracks.sort((a, b) => a.title.localeCompare(b.title, 'es', { numeric: true }));
      else if (k === 'reverse') s.tracks.reverse();
      else if (k === 'shuffle') {
        for (let i = s.tracks.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [s.tracks[i], s.tracks[j]] = [s.tracks[j], s.tracks[i]]; }
      } else if (k === 'dedupe') {
        const seen = new Set();
        s.tracks = s.tracks.filter((t) => { const key = t.title.trim().toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; });
      }
    }, { rebuild: 'tracks' });
    toast(`${actions.find((a) => a.value === k).label}: cambio aplicado (Ctrl+Z para deshacer).`, 'ok');
  });
  return sel;
}

function pickAudioFiles() {
  const input = h('input', { type: 'file', accept: 'audio/*,.wav,.mp3,.flac,.m4a,.aac,.ogg,.opus,.aiff,.aif', multiple: true });
  input.addEventListener('change', () => importAudioFiles([...input.files]));
  input.click();
}

/** Duración de un archivo de audio (en segundos) leyendo sus metadatos. */
function audioDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? Math.round(audio.duration) : null);
    audio.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
    audio.src = url;
  });
}

/** Lee una parte de un archivo (para las etiquetas, sin cargarlo entero). */
const fileReader = (file) => async (offset, length) => new Uint8Array(await file.slice(offset, offset + length).arrayBuffer());

const toDataUrl = (blob) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });

/**
 * Crea canciones a partir de archivos de audio. Usa sus etiquetas (título,
 * artista, álbum, año, número de pista y carátula) y, si no tienen, el nombre
 * del archivo. La duración se lee del propio audio.
 */
export async function importAudioFiles(files) {
  const audios = files.filter((f) => f.type.startsWith('audio/') || /\.(wav|mp3|flac|m4a|aac|ogg|opus|aiff?)$/i.test(f.name));
  if (!audios.length) return;
  toast(`Leyendo ${audios.length} archivo${audios.length === 1 ? '' : 's'} de audio…`, 'info', 20000);
  const byName = new Map(audios.map((f) => [f.name, f]));
  const fromNames = new Map(titlesFromFilenames(audios.map((f) => f.name)).map((i, k) => [i.name, { ...i, order: k }]));
  const items = await Promise.all(audios.map(async (f) => ({
    file: f, guess: fromNames.get(f.name), tags: await readAudioTags(fileReader(f), f.size), duration: await audioDuration(f),
  })));
  // Orden: número de pista de las etiquetas (si lo tienen todas) o el de los nombres.
  const tagged = items.every((i) => i.tags.track);
  items.sort((a, b) => (tagged ? a.tags.track - b.tags.track : a.guess.order - b.guess.order));
  const tracks = items.map((i) => makeTrack(i.tags.title || i.guess.title, i.duration));
  const missing = items.filter((i) => i.duration == null).length;

  // Datos del disco: los que comparten todas las canciones, si el disco está vacío.
  const common = (pick) => { const v = items.map(pick).filter(Boolean); return v.length === items.length && v.every((x) => x === v[0]) ? v[0] : ''; };
  const artist = common((i) => i.tags.albumArtist) || common((i) => i.tags.artist);
  const album = common((i) => i.tags.album);
  const year = common((i) => i.tags.year);
  const picture = items.find((i) => i.tags.picture)?.tags.picture;
  let coverId = null;
  if (picture && !store.state.images.cover) {
    coverId = newId('img');
    addAsset(coverId, await toDataUrl(new Blob([picture.data], { type: picture.mime })));
  }

  const replace = !store.state.tracks.length || confirm(`${tracks.length} canciones leídas. ¿Quieres sustituir la lista actual? (Cancelar las añade al final)`);
  const filled = [];
  commit((s) => {
    s.tracks = replace ? tracks : [...s.tracks, ...tracks];
    if (artist && (!s.disc.artist || replace)) { s.disc.artist = artist; filled.push('artista'); }
    if (album && (!s.disc.title || replace)) { s.disc.title = album; filled.push('título del disco'); }
    if (year && !s.disc.date) { s.disc.date = year; filled.push('fecha'); }
    if (coverId) { s.images.cover = coverId; filled.push('portada (carátula del archivo)'); }
  }, { rebuild: true });
  const fromTags = items.filter((i) => i.tags.title).length;
  toast([
    `${tracks.length} canciones añadidas con su duración.`,
    fromTags ? `${fromTags} con el título de sus metadatos.` : 'Los títulos proceden del nombre de los archivos: revísalos.',
    filled.length ? `También se han importado: ${filled.join(', ')}.` : '',
    missing ? `${missing} sin duración (este navegador no puede leer el formato): añádela manualmente.` : '',
  ].filter(Boolean).join(' '), missing ? 'warn' : 'ok', 9000);
}

async function importCue() {
  const res = await window.api.openCue();
  if (res) importCueResult(res);
}

/** Importa un .cue ya leído (desde el diálogo o soltado en la ventana). */
export function importCueResult(res) {
  const cue = parseCue(res.text);
  const { disc, tracks, missing } = cueToTracks(cue, res.durations);
  if (!tracks.length) { toast('La hoja .cue no contiene pistas.', 'bad'); return; }
  const replace = !store.state.tracks.length || confirm(`${tracks.length} pistas encontradas. ¿Quieres sustituir la lista actual? (Cancelar las añade al final)`);
  commit((s) => {
    s.tracks = replace ? tracks : [...s.tracks, ...tracks];
    if (disc.artist && !s.disc.artist) s.disc.artist = disc.artist;
    if (disc.title && !s.disc.title) s.disc.title = disc.title;
    if (disc.date && !s.disc.date) s.disc.date = disc.date;
    syncGroups(s);
  }, { rebuild: true });
  toast(missing
    ? `${tracks.length} pistas importadas. ${missing} sin duración, porque no se ha encontrado el audio: añádela manualmente.`
    : `${tracks.length} pistas importadas de la hoja .cue.`, missing ? 'warn' : 'ok', 6000);
}

/** Diálogo de pegar texto. */
export function setupPasteDialog() {
  const dlg = document.getElementById('dlg-paste');
  const text = document.getElementById('paste-text');
  const preview = document.getElementById('paste-preview');
  const update = () => {
    const tracks = parsePastedText(text.value);
    const total = totalSeconds(tracks);
    const missing = tracks.filter((t) => t.duration == null).length;
    preview.textContent = tracks.length
      ? `${tracks.length} canciones · ${formatTotal(total, 'mmss')}${missing ? ` · ${missing} sin duración` : ''}`
      : '';
  };
  text.addEventListener('input', update);
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'ok') return;
    const tracks = parsePastedText(text.value);
    if (!tracks.length) return;
    const replace = document.getElementById('paste-replace').checked;
    commit((s) => { s.tracks = replace ? tracks : [...s.tracks, ...tracks]; }, { rebuild: true });
    toast(`${tracks.length} canciones añadidas.`, 'ok');
  });
  return () => {
    text.value = '';
    preview.textContent = '';
    dlg.returnValue = '';
    dlg.showModal();
    text.focus();
  };
}

/** Importa una lista pública: ordena las canciones como ella o las sustituye. */
export function importPlaylist() {
  const items = store.state.tracks.map((t) => ({ title: t.title, duration: t.duration, id: t.id }));
  openPlaylistDialog({
    items, itemLabel: 'canciones', canReplace: true,
    onApply: ({ playlist, result, mode, setDisc }) => {
      const artists = [...new Set(playlist.tracks.map((t) => t.artist).filter(Boolean))];
      commit((s) => {
        if (mode === 'sort') {
          const byId = new Map(s.tracks.map((t) => [t.id, t]));
          const durOf = new Map(result.pairs.map((p) => [p.item.id, p.entry.duration]));
          s.tracks = [...result.pairs.map((p) => p.item.id), ...result.unmatchedItems.map((i) => i.id)].map((id) => {
            const t = byId.get(id);
            // Las que no tenían duración la toman de la lista.
            return t.duration == null && durOf.get(id) ? { ...t, duration: durOf.get(id) } : t;
          });
        } else {
          s.tracks = playlist.tracks.map((t) => makeTrack(t.title, t.duration ?? null));
        }
        if (setDisc && playlist.name && mode === 'replace') {
          s.disc.title = playlist.name;
          if (artists.length === 1) s.disc.artist = artists[0];
        }
      }, { rebuild: true });
      toast(mode === 'sort'
        ? `${result.pairs.length} canciones ordenadas según «${playlist.name || 'la lista'}».`
        : `${playlist.tracks.length} canciones importadas${playlist.name ? ` de «${playlist.name}»` : ''}.`, 'ok', 5000);
    },
  });
}

/** Busca el disco en MusicBrainz y trae canciones, datos y portada (un solo paso de deshacer). */
export function searchMusicBrainz() {
  const { disc, tracks, images } = store.state;
  openMusicBrainzDialog({
    artist: disc.artist, title: disc.title, hasTracks: tracks.length > 0, hasCover: !!images.cover,
    onApply: ({ release, tracks: found, mode, useDisc, cover, discNumber }) => {
      let coverId = null;
      if (cover) { coverId = newId('img'); addAsset(coverId, cover); }
      const fresh = found.map((t) => makeTrack(t.title, t.duration ?? null, t.group ? { group: t.group } : {}));
      commit((s) => {
        s.tracks = mode === 'append' ? [...s.tracks, ...fresh] : fresh;
        if (fresh.some((t) => t.group)) syncGroups(s);
        if (useDisc) {
          if (release.artist) s.disc.artist = release.artist;
          if (release.title) s.disc.title = release.title;
          if (release.year) s.disc.date = release.year;
          if (discNumber) s.disc.discNumber = discNumber;
        }
        if (coverId) s.images.cover = coverId;
      }, { rebuild: true });
      toast([
        `${fresh.length} canciones ${mode === 'append' ? 'añadidas' : 'importadas'} de «${release.title}».`,
        coverId ? 'También se ha importado la portada.' : '',
        'Ctrl+Z para deshacer.',
      ].filter(Boolean).join(' '), 'ok', 5000);
    },
  });
}

/** La lista del proyecto como «playlist» para exportarla. */
function projectPlaylist() {
  const { disc, tracks } = store.state;
  return {
    name: [disc.artist, disc.title].filter(Boolean).join(' - ') || 'Lista',
    tracks: tracks.map((t) => ({ title: t.title, artist: disc.artist || '', album: disc.title || '', duration: t.duration })),
  };
}

function exportRow() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(playlistToText(projectPlaylist()));
      toast('Lista copiada al portapapeles.', 'ok');
    } catch { toast('No se ha podido copiar.', 'bad'); }
  };
  return h('div', { class: 'pl-files track-export' }, h('span', { class: 'muted', text: 'Guardar la lista:' }),
    button('Copiar', copy, { class: 'small', title: 'Copia la lista como texto (1. Título (3:45))' }),
    button('.m3u8', () => savePlaylistFile(projectPlaylist(), 'm3u8'), { class: 'small', title: 'Lista de reproducción' }),
    button('.csv', () => savePlaylistFile(projectPlaylist(), 'csv'), { class: 'small', title: 'Hoja de cálculo (Excel, LibreOffice)' }),
    button('.txt', () => savePlaylistFile(projectPlaylist(), 'txt'), { class: 'small', title: 'Texto' }));
}

/** Empieza a traer canciones desde el asistente de proyecto nuevo. */
export function startImport(source) {
  return { link: importPlaylist, mb: searchMusicBrainz, audio: pickAudioFiles }[source]?.();
}
