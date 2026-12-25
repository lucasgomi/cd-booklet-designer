// «Importar lista»: lee una lista pública (Spotify, Deezer, Tidal, YouTube)
// o pegada, enseña cómo encaja con tus canciones y la aplica: ordena las
// canciones (o los archivos de «Grabar»), rellena títulos y duraciones y
// guarda la lista en M3U8, CSV o texto.
import { h, button, toggle, toast } from './ui.js';
import { icon } from './icons.js';
import {
  detectService, parsePastedList, matchOrder, SERVICE_NAMES, playlistToCsv, playlistToM3u8, playlistToText,
} from '../shared/playlist.js';
import { errorText } from '../shared/error-text.js';

const SERVICES = [
  ['spotify', 'Spotify', '#1ED760'],
  ['deezer', 'Deezer', '#A238FF'],
  ['tidal', 'Tidal', '#E8E8E8'],
  ['youtube', 'YouTube', '#FF3D3D'],
];
const clock = (s) => (s == null ? '–:––' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

/** Guarda la lista en un archivo (M3U8, CSV o texto). */
export async function savePlaylistFile(pl, kind) {
  const map = {
    m3u8: [playlistToM3u8, 'audio/x-mpegurl', 'Lista M3U8'],
    csv: [playlistToCsv, 'text/csv', 'Hoja de cálculo CSV'],
    txt: [playlistToText, 'text/plain', 'Texto'],
  };
  const [fn, mime, filterName] = map[kind];
  const file = await window.api.saveTextFile({ data: fn(pl), suggestedName: pl.name || 'lista', extension: kind, mime, filterName });
  if (file) toast(`Lista guardada${typeof file === 'string' && file.includes('/') ? '' : ` (${file})`}.`, 'ok');
}

/**
 * Abre el diálogo. opts:
 *  - items: [{ title, artist?, duration? }] lo que ya hay (canciones o archivos)
 *  - itemLabel: 'canciones' | 'archivos'
 *  - canReplace: se puede sustituir la lista entera por la importada
 *  - fillTags: ofrece copiar también el título y el artista a lo que encaje
 *  - onApply({ playlist, result, mode: 'sort' | 'replace', setDisc, fillTags }) → aplica
 */
export function openPlaylistDialog(opts) {
  const { items = [], itemLabel = 'canciones', canReplace = true, onApply } = opts;
  let fillTags = !!opts.fillTags;
  let playlist = null;
  let mode = items.length ? 'sort' : 'replace';
  let setDisc = true;
  let busy = false;

  const url = h('input', { type: 'url', class: 'pl-url', placeholder: 'Pega el enlace de una lista pública…', spellcheck: false, autocomplete: 'off', 'aria-label': 'Enlace de la lista' });
  const chips = h('div', { class: 'pl-services' });
  const status = h('div', { class: 'pl-status', role: 'status', 'aria-live': 'polite' });
  const paste = h('textarea', { class: 'pl-paste', rows: 6, placeholder: 'Una canción por línea:\n1. Artista - Canción 3:45\nCanción — Artista\n(También sirve un CSV exportado o un .m3u8)', spellcheck: false });
  const pasteBox = h('details', { class: 'pl-paste-box' }, h('summary', { text: 'O pega la lista como texto' }), paste,
    h('div', { class: 'toolbar' }, button('Leer el texto', () => usePasted(), {})));
  const result = h('div', { class: 'pl-result' });
  const applyBtn = button('Aplicar', () => apply(), { class: 'primary', disabled: true });

  const updateChips = () => {
    const info = detectService(url.value);
    chips.replaceChildren(...SERVICES.map(([id, name, color]) => {
      const web = window.api.canFetchPlaylist ? window.api.canFetchPlaylist(id) : true;
      return h('span', {
        class: `pl-chip${info?.service === id ? ' on' : ''}${web ? '' : ' off'}`,
        title: web ? `${name}: pega el enlace de una lista o un álbum público` : `${name}: solo disponible en la aplicación de escritorio (también puedes pegar la lista como texto)`,
      }, h('i', { class: 'pl-dot', style: { background: color } }), name, web ? null : h('small', { text: 'escritorio' }));
    }));
  };

  const setStatus = (kind, text) => {
    status.className = `pl-status ${kind || ''}`;
    status.replaceChildren(...(text ? [icon(kind === 'bad' ? 'alert' : kind === 'ok' ? 'ok' : 'info', { size: 16 }), h('span', { text })] : []));
  };

  async function read() {
    const value = url.value.trim();
    if (!value || busy) return;
    const info = detectService(value);
    if (!info) { setStatus('bad', 'Enlace no reconocido. Se admiten enlaces de Spotify, Deezer, Tidal y YouTube.'); return; }
    busy = true;
    readBtn.disabled = true;
    setStatus('busy', `Leyendo la lista de ${SERVICE_NAMES[info.service]}…`);
    const res = await window.api.fetchPlaylist(value).catch((err) => ({ ok: false, error: errorText(err) }));
    busy = false;
    readBtn.disabled = false;
    if (!res.ok) {
      setStatus('bad', res.error);
      if (res.needsDesktop) pasteBox.open = true;
      return;
    }
    show(res.playlist);
  }

  function usePasted() {
    const pl = parsePastedList(paste.value);
    if (!pl.tracks.length) { setStatus('bad', 'No se han encontrado canciones en el texto.'); return; }
    show({ service: 'texto', ...pl });
  }

  function show(pl) {
    playlist = pl;
    if (!pl.tracks.length) { setStatus('bad', 'La lista está vacía.'); return; }
    setStatus('ok', `${pl.name ? `«${pl.name}»` : 'Lista'}: ${pl.tracks.length} canciones.${pl.service === 'youtube' && pl.tracks.length >= 95 ? ' (YouTube solo proporciona las 100 primeras.)' : ''}`);
    renderResult();
  }

  function renderResult() {
    if (!playlist) { result.replaceChildren(); applyBtn.disabled = true; return; }
    const m = items.length ? matchOrder(items, playlist.tracks) : { pairs: [], unmatchedItems: [], unmatchedEntries: playlist.tracks };
    const byEntry = new Map(m.pairs.map((p) => [p.entry, p]));
    const modes = h('div', { class: 'seg pl-modes', role: 'radiogroup' },
      ...[
        items.length ? ['sort', `Ordenar mis ${itemLabel}`, `${m.pairs.length} de ${items.length} coinciden`] : null,
        canReplace ? ['replace', 'Usar esta lista', 'Títulos y duraciones de la lista'] : null,
      ].filter(Boolean).map(([id, label, sub]) => {
        const b = h('button', { type: 'button', class: mode === id ? 'on' : '', role: 'radio', 'aria-checked': String(mode === id) }, h('b', { text: label }), h('small', { text: sub }));
        b.addEventListener('click', () => { mode = id; renderResult(); });
        return b;
      }));
    const rows = playlist.tracks.map((t, i) => {
      const p = byEntry.get(t);
      const conf = p ? (p.score > 0.8 ? 'hi' : p.score > 0.6 ? 'mid' : 'lo') : 'none';
      return h('li', { class: `pl-row ${mode === 'sort' ? conf : ''}` },
        h('span', { class: 'pl-n', text: String(i + 1) }),
        h('span', { class: 'pl-t', 'data-raw': '' }, h('b', { text: t.title }), t.artist ? h('small', { text: t.artist }) : null),
        mode === 'sort'
          ? h('span', { class: 'pl-m', title: p ? `Coincidencia: ${Math.round(p.score * 100)} %` : `No coincide con ninguna de tus ${itemLabel}`, text: p ? (p.item.title || p.item.file || '') : '—' })
          : null,
        h('span', { class: 'pl-d', text: clock(t.duration) }));
    });
    const extra = mode === 'sort' && m.unmatchedItems.length
      ? h('p', { class: 'help', text: `${m.unmatchedItems.length} de tus ${itemLabel} no están en la lista. Se colocarán al final, en su orden actual.` }) : null;
    result.replaceChildren(...[
      modes,
      h('ol', { class: `pl-list${mode === 'sort' ? ' with-match' : ''}` }, ...rows),
      extra,
      opts.fillTags && m.pairs.length ? toggle(fillTags, (v) => { fillTags = v; }, 'Copiar también los títulos y artistas de la lista') : null,
      canReplace && playlist.name ? toggle(setDisc, (v) => { setDisc = v; }, `Usar «${playlist.name}» como título del disco`) : null,
      h('div', { class: 'pl-files' }, h('span', { class: 'muted', text: 'Guardar la lista:' }),
        button('.m3u8', () => savePlaylistFile(playlist, 'm3u8'), { class: 'small', title: 'Lista de reproducción (VLC, Winamp, CDBurnerXP…)' }),
        button('.csv', () => savePlaylistFile(playlist, 'csv'), { class: 'small', title: 'Hoja de cálculo (Excel, LibreOffice)' }),
        button('.txt', () => savePlaylistFile(playlist, 'txt'), { class: 'small', title: 'Texto, una canción por línea' }))].filter(Boolean));
    applyBtn.disabled = mode === 'sort' && !m.pairs.length;
    applyBtn.textContent = mode === 'sort' ? `Ordenar ${m.pairs.length ? `(${m.pairs.length})` : ''}` : `Usar ${playlist.tracks.length} canciones`;
    result._match = m;
  }

  function apply() {
    if (!playlist) return;
    onApply({ playlist, result: result._match, mode, setDisc, fillTags });
    dlg.close();
  }

  const readBtn = button('Leer', read, { class: 'primary' });
  url.addEventListener('input', updateChips);
  url.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); read(); } });
  url.addEventListener('paste', () => setTimeout(() => { updateChips(); if (detectService(url.value)) read(); }, 0));

  const dlg = h('dialog', { class: 'pl-dialog', 'aria-labelledby': 'pl-title' },
    h('h2', { id: 'pl-title', text: 'Importar una lista' }),
    h('p', { class: 'help', text: `Pega el enlace de una lista o un álbum público: ${items.length ? `tus ${itemLabel} se ordenarán como en la lista, según la coincidencia de sus nombres.` : 'las canciones se importarán con sus títulos y duraciones.'}` }),
    h('div', { class: 'pl-input' }, url, readBtn),
    chips,
    status,
    pasteBox,
    result,
    h('div', { class: 'dialog-actions' }, button('Cancelar', () => dlg.close()), applyBtn));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  updateChips();
  dlg.showModal();
  url.focus();
  return dlg;
}
