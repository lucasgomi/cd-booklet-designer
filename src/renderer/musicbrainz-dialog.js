// «Buscar en MusicBrainz»: busca un disco por artista y título, enseña las
// ediciones que hay (con su portada de Cover Art Archive si la tiene) y trae
// la lista de canciones con sus duraciones, los datos del disco y la portada.
// Sólo se conecta cuando se pulsa «Buscar».
import { h, button, toggle } from './ui.js';
import { icon } from './icons.js';
import { createMusicBrainz, coverUrl } from '../shared/musicbrainz.js';
import { errorText } from '../shared/error-text.js';

const clock = (s) => (s == null ? '–:––' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

// Un solo cliente para toda la app: así la cola de una petición por segundo
// vale también si se abre el diálogo varias veces seguidas.
let client = null;
function mb() {
  if (!client) {
    client = createMusicBrainz({
      request: (url, as) => window.api.mbFetch(url, as),
      online: () => navigator.onLine !== false,
    });
  }
  return client;
}

/** Miniatura con carga diferida: la del disco, si no la del grupo de ediciones y si no, un disco. */
function thumb(release, observer) {
  const box = h('span', { class: 'mb-thumb' }, icon('disc', { size: 22 }));
  const urls = [coverUrl(release.mbid, 250), coverUrl(release.releaseGroup, 250, 'release-group')].filter(Boolean);
  box._load = () => {
    const url = urls.shift();
    if (!url) return;
    const img = h('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('load', () => { box.replaceChildren(img); box.classList.add('has-img'); });
    img.addEventListener('error', () => box._load());
    img.src = url;
  };
  observer?.observe(box);
  return box;
}

const meta = (r) => [r.year, r.country, r.format, r.trackCount ? `${r.trackCount} pistas` : '', r.label].filter(Boolean).join(' · ');

/**
 * Abre el diálogo. opts:
 *  - artist, title: lo que hay en el disco (rellena la búsqueda)
 *  - hasTracks: si ya hay canciones (para elegir reemplazar o añadir)
 *  - hasCover: si ya hay portada
 *  - onApply({ release, tracks, mode: 'replace' | 'append', useDisc, cover, discNumber }) → aplica
 *    (tracks: [{ title, duration, group? }]; cover: data URL o null)
 */
export function openMusicBrainzDialog(opts = {}) {
  const { hasTracks = false, hasCover = false, onApply } = opts;
  let results = [];
  let release = null;
  let discPick = 0;        // índice del disco, o -1 = todos
  let mode = 'replace';
  let useDisc = true;
  let useCover = !hasCover;
  let withArtist = true;
  let busy = false;
  let seq = 0;             // para descartar respuestas viejas

  const artist = h('input', { type: 'text', class: 'mb-artist', value: opts.artist || '', placeholder: 'Artista', 'aria-label': 'Artista', autocomplete: 'off', spellcheck: false });
  const title = h('input', { type: 'text', class: 'mb-title', value: opts.title || '', placeholder: 'Título del disco', 'aria-label': 'Título del disco', autocomplete: 'off', spellcheck: false });
  const status = h('div', { class: 'pl-status', role: 'status', 'aria-live': 'polite' });
  const view = h('div', { class: 'mb-view' });
  const applyBtn = button('Aplicar', () => apply(), { class: 'primary', disabled: true });
  const backBtn = button('Volver a los resultados', () => showResults(), { class: 'mb-back', hidden: true });

  const setStatus = (kind, text) => {
    status.className = `pl-status ${kind || ''}`;
    status.replaceChildren(...(text ? [icon(kind === 'bad' ? 'alert' : kind === 'ok' ? 'ok' : 'info', { size: 16 }), h('span', { text })] : []));
  };

  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { observer.unobserve(e.target); e.target._load?.(); }
    }, { root: null, rootMargin: '120px' })
    : null;

  async function search() {
    if (busy) return;
    const fields = { artist: artist.value.trim(), title: title.value.trim() };
    if (!fields.artist && !fields.title) { setStatus('bad', 'Escribe el artista, el título o ambos.'); title.focus(); return; }
    const my = ++seq;
    busy = true;
    searchBtn.disabled = true;
    release = null;
    applyBtn.disabled = true;
    backBtn.hidden = true;
    view.replaceChildren();
    dlg.classList.remove('detail');
    setStatus('busy', 'Buscando en MusicBrainz…');
    try {
      const found = await mb().search(fields, { limit: 25 });
      if (my !== seq) return;
      results = found.releases;
      if (!results.length) { setStatus('bad', 'No hay resultados. Prueba con menos palabras o revisa la ortografía.'); return; }
      setStatus('ok', found.count > results.length ? `${found.count} ediciones encontradas. Se muestran las ${results.length} más parecidas.` : `${results.length} ${results.length === 1 ? 'edición' : 'ediciones'}.`);
      showResults();
    } catch (err) {
      if (my === seq) setStatus('bad', errorText(err));
    } finally {
      if (my === seq) { busy = false; searchBtn.disabled = false; }
    }
  }

  function showResults() {
    dlg.classList.remove('detail');
    release = null;
    applyBtn.disabled = true;
    backBtn.hidden = true;
    if (!results.length) { view.replaceChildren(); return; }
    view.replaceChildren(h('ul', { class: 'mb-results', 'aria-label': 'Resultados' }, ...results.map((r) => {
      const b = h('button', { type: 'button', class: 'mb-result' },
        thumb(r, observer),
        h('span', { class: 'mb-r-text' },
          h('b', { 'data-raw': '', text: r.title + (r.disambiguation ? ` (${r.disambiguation})` : '') }),
          h('span', { class: 'mb-r-artist', 'data-raw': '', text: r.artist }),
          h('small', { text: meta(r) || '—' })),
        icon('chevron', { size: 16 }));
      b.addEventListener('click', () => pick(r));
      return h('li', {}, b);
    })));
  }

  async function pick(r) {
    if (busy) return;
    const my = ++seq;
    busy = true;
    setStatus('busy', `Leyendo «${r.title}»…`);
    try {
      const d = await mb().release(r.mbid);
      if (my !== seq) return;
      if (!d.releaseGroup) d.releaseGroup = r.releaseGroup;
      if (!d.discs.length) { setStatus('bad', 'Esta edición no incluye la lista de canciones en MusicBrainz. Prueba con otra.'); return; }
      release = { ...d, search: r };
      discPick = 0;
      useCover = d.hasCover !== false && !hasCover;
      setStatus('', '');
      showDetail();
    } catch (err) {
      if (my === seq) setStatus('bad', errorText(err));
    } finally {
      if (my === seq) busy = false;
    }
  }

  /** Las canciones que se van a aplicar, según el disco elegido. */
  function chosenTracks() {
    const discs = discPick < 0 ? release.discs : [release.discs[discPick]];
    const many = discPick < 0 && release.discs.length > 1;
    return discs.flatMap((d) => d.tracks.map((t) => ({
      title: withArtist && t.artist ? `${t.title} (${t.artist})` : t.title,
      duration: t.duration,
      ...(many ? { group: `Disco ${d.position}` } : {}),
    })));
  }

  function showDetail() {
    dlg.classList.add('detail'); // en el móvil se recoge el buscador
    backBtn.hidden = false;
    const d = release;
    const cover = h('span', { class: 'mb-cover' }, icon('disc', { size: 34 }));
    if (d.hasCover !== false) {
      const urls = [coverUrl(d.mbid, 500), coverUrl(d.releaseGroup, 500, 'release-group')].filter(Boolean);
      const next = () => {
        const url = urls.shift();
        if (!url) { cover.classList.add('none'); return; }
        const img = h('img', { alt: `Portada de ${d.title}`, decoding: 'async', referrerpolicy: 'no-referrer' });
        img.addEventListener('load', () => { cover.replaceChildren(img); cover.classList.add('has-img'); });
        img.addEventListener('error', next);
        img.src = url;
      };
      next();
    }
    const head = h('div', { class: 'mb-head' }, cover,
      h('div', { class: 'mb-head-text' },
        h('b', { text: d.title, 'data-raw': '' }),
        h('span', { text: d.artist, 'data-raw': '' }),
        h('small', { text: [d.date, d.country, d.search?.format, d.label, d.catalog].filter(Boolean).join(' · ') }),
        d.barcode ? h('small', { class: 'muted', text: `Código de barras ${d.barcode}` }) : null));

    const discs = d.discs.length > 1
      ? h('div', { class: 'pl-modes mb-discs', role: 'radiogroup', 'aria-label': 'Disco' },
        ...[...d.discs.map((x, i) => [i, `Disco ${x.position}`, x.title || `${x.tracks.length} pistas`]), [-1, 'Todos', `${d.discs.reduce((n, x) => n + x.tracks.length, 0)} pistas`]]
          .map(([i, label, sub]) => {
            const b = h('button', { type: 'button', class: discPick === i ? 'on' : '', role: 'radio', 'aria-checked': String(discPick === i) }, h('b', { text: label }), h('small', { text: sub }));
            b.addEventListener('click', () => { discPick = i; showDetail(); });
            return b;
          }))
      : null;

    const tracks = chosenTracks();
    const total = tracks.reduce((n, t) => n + (t.duration || 0), 0);
    const list = h('ol', { class: 'pl-list mb-tracks' }, ...tracks.map((t, i) => h('li', { class: 'pl-row' },
      h('span', { class: 'pl-n', text: String(i + 1) }),
      h('span', { class: 'pl-t', 'data-raw': '' }, h('b', { text: t.title }), t.group && (i === 0 || tracks[i - 1].group !== t.group) ? h('small', { text: t.group }) : null),
      h('span', { class: 'pl-d', text: clock(t.duration) }))));
    const someArtist = d.discs.some((x) => x.tracks.some((t) => t.artist));

    const modes = hasTracks
      ? h('div', { class: 'seg pl-modes', role: 'radiogroup', 'aria-label': 'Destino de las canciones' },
        ...[['replace', 'Sustituir las canciones', 'Se eliminan las actuales'], ['append', 'Añadir al final', 'Después de las actuales']].map(([id, label, sub]) => {
          const b = h('button', { type: 'button', class: mode === id ? 'on' : '', role: 'radio', 'aria-checked': String(mode === id) }, h('b', { text: label }), h('small', { text: sub }));
          b.addEventListener('click', () => { mode = id; showDetail(); });
          return b;
        }))
      : null;

    view.replaceChildren(...[
      head,
      discs,
      h('p', { class: 'help mb-sum', text: `${tracks.length} canciones · ${clock(total)}${tracks.some((t) => t.duration == null) ? ' · alguna sin duración' : ''}` }),
      list,
      modes,
      h('div', { class: 'mb-opts' },
        toggle(useDisc, (v) => { useDisc = v; }, 'Aplicar también el artista, el título y la fecha'),
        d.hasCover !== false ? toggle(useCover, (v) => { useCover = v; }, hasCover ? 'Usar la portada de esta edición en lugar de la actual' : 'Usar la portada de esta edición') : h('p', { class: 'muted', text: 'Cover Art Archive no tiene portada para esta edición.' }),
        someArtist ? toggle(withArtist, (v) => { withArtist = v; showDetail(); }, 'Incluir el artista de cada canción cuando no sea el del disco') : null),
    ].filter(Boolean));
    applyBtn.disabled = !tracks.length;
    applyBtn.textContent = mode === 'append' ? `Añadir ${tracks.length} canciones` : `Usar ${tracks.length} canciones`;
  }

  async function apply() {
    if (!release || busy) return;
    const tracks = chosenTracks();
    let cover = null;
    if (useCover && release.hasCover !== false) {
      busy = true;
      applyBtn.disabled = true;
      setStatus('busy', 'Descargando la portada…');
      try {
        cover = await mb().cover(release, 1200);
        if (!cover) setStatus('bad', 'Esta edición no tiene portada. Solo se han aplicado las canciones.');
      } catch (err) {
        setStatus('bad', `${errorText(err)} Solo se han aplicado las canciones.`);
      }
      busy = false;
    }
    // Si el disco tiene varios CD y se elige uno, su número va al «Número de disco».
    const discNumber = release.discs.length > 1 && discPick >= 0 ? String(release.discs[discPick].position) : '';
    onApply?.({ release, tracks, mode: hasTracks ? mode : 'replace', useDisc, cover, discNumber });
    dlg.close();
  }

  const searchBtn = button('Buscar', search, { class: 'primary', icon: 'search' });
  for (const input of [artist, title]) {
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
  }
  const credit = (text, url) => {
    const a = h('a', { href: url, target: '_blank', rel: 'noopener', text });
    a.addEventListener('click', (e) => { e.preventDefault(); window.api.openExternal(url); });
    return a;
  };

  const dlg = h('dialog', { class: 'pl-dialog mb-dialog', 'aria-labelledby': 'mb-title' },
    h('h2', { id: 'mb-title', text: 'Buscar en MusicBrainz' }),
    h('p', { class: 'help', text: 'Busca el disco en MusicBrainz, una base de datos musical libre, e importa sus canciones, sus duraciones y la portada. Solo se conecta al pulsar «Buscar».' }),
    h('div', { class: 'mb-form' }, artist, title, searchBtn),
    status,
    backBtn,
    view,
    h('p', { class: 'mb-credit' }, 'Datos de ', credit('MusicBrainz', 'https://musicbrainz.org/'), ' (CC0) · Portadas de ', credit('Cover Art Archive', 'https://coverartarchive.org/')),
    h('div', { class: 'dialog-actions' }, button('Cancelar', () => dlg.close()), applyBtn));
  dlg.addEventListener('close', () => { seq++; observer?.disconnect(); dlg.remove(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  (artist.value && title.value ? searchBtn : artist.value ? title : artist).focus();
  return dlg;
}
