// Listas de reproducción: leer una lista pública (Spotify, Deezer, Tidal,
// YouTube) o pegada como texto, emparejar sus canciones con las del
// proyecto por parecido y exportarla (M3U8, CSV, texto).
//
// Las páginas de los servicios no se pueden pedir desde la web (no envían
// cabeceras CORS): en el escritorio las pide el proceso principal; en la
// web sólo Deezer (JSONP) o pegar la lista.

// ------------------------------------------------------------- enlaces

/** Qué servicio y qué lista es un enlace: { service, kind, id } o null. */
export function detectService(input) {
  const url = String(input || '').trim();
  let m;
  if ((m = /spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(playlist|album|track)\/([A-Za-z0-9]+)/i.exec(url)) || (m = /^spotify:(playlist|album|track):([A-Za-z0-9]+)$/i.exec(url))) {
    return { service: 'spotify', kind: m[1].toLowerCase(), id: m[2] };
  }
  if ((m = /deezer\.com\/(?:[a-z]{2}\/)?(playlist|album)\/(\d+)/i.exec(url))) return { service: 'deezer', kind: m[1].toLowerCase(), id: m[2] };
  if (/deezer\.page\.link|link\.deezer\.com/i.test(url)) return { service: 'deezer', kind: 'short', id: url };
  if ((m = /tidal\.com\/(?:browse\/)?(playlists?|albums?)\/([A-Za-z0-9-]+)/i.exec(url))) {
    return { service: 'tidal', kind: m[1].toLowerCase().startsWith('album') ? 'album' : 'playlist', id: m[2] };
  }
  if ((m = /(?:youtube\.com|youtu\.be)\/.*[?&]list=([A-Za-z0-9_-]+)/i.exec(url))) return { service: 'youtube', kind: 'playlist', id: m[1] };
  if (/music\.apple\.com/i.test(url)) return { service: 'apple', kind: 'playlist', id: url };
  if (/soundcloud\.com/i.test(url)) return { service: 'soundcloud', kind: 'playlist', id: url };
  return null;
}

export const SERVICE_NAMES = { spotify: 'Spotify', deezer: 'Deezer', tidal: 'Tidal', youtube: 'YouTube', apple: 'Apple Music', soundcloud: 'SoundCloud' };

/** Servicios que se pueden leer (en el escritorio). */
export const SUPPORTED = ['spotify', 'deezer', 'tidal', 'youtube'];

// ---------------------------------------------------------- analizadores

const decodeEntities = (s) => String(s)
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');

/** "3:04" / "1:02:03" → segundos (o null). */
export function clockToSeconds(text) {
  const m = /^\s*(?:(\d+):)?(\d{1,2}):(\d{2})\s*$/.exec(String(text || ''));
  if (!m) return null;
  return (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]);
}

const track = (title, artist = '', duration = null, album = '') => ({ title: String(title || '').trim(), artist: String(artist || '').trim(), duration: duration == null ? null : Math.round(duration), album: String(album || '').trim() });

/** Spotify: la página «embed» trae un JSON con la lista. */
export function parseSpotifyEmbed(html) {
  const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('Spotify no ha devuelto la lista. Comprueba que es pública.');
  const data = JSON.parse(m[1]);
  const entity = data?.props?.pageProps?.state?.data?.entity;
  if (!entity) throw new Error('Spotify no ha devuelto la lista. Comprueba que es pública.');
  const list = entity.trackList || (entity.title ? [entity] : []);
  return {
    name: entity.name || entity.title || '',
    owner: entity.subtitle || entity.authors?.map((a) => a.name).join(', ') || '',
    tracks: list.map((t) => track(t.title || t.name, t.subtitle || t.artists?.map((a) => a.name).join(', '), t.duration != null ? t.duration / 1000 : null)),
  };
}

/** Deezer: JSON de su API (la lista y, si hay más páginas, las siguientes). */
export function parseDeezer(json, extraPages = []) {
  if (json?.error) throw new Error(json.error.message || 'Deezer no ha encontrado la lista. Comprueba el enlace.');
  const items = [...(json.tracks?.data || []), ...extraPages.flatMap((p) => p.data || [])];
  return {
    name: json.title || '',
    owner: json.creator?.name || json.artist?.name || '',
    tracks: items.map((t) => track(t.title, t.artist?.name, t.duration, t.album?.title || json.title)),
  };
}

/** Tidal: la página «embed» trae la lista en HTML. */
export function parseTidalEmbed(html) {
  const items = [...html.matchAll(/<list-item[^>]*product-type="track"[^>]*>([\s\S]*?)<\/list-item>/g)];
  if (!items.length) throw new Error('Tidal no ha devuelto la lista. Comprueba que es pública.');
  const slot = (body, name) => {
    const r = new RegExp(`slot="${name}"[^>]*>([\\s\\S]*?)</(?:span|time)>`).exec(body);
    if (!r) return '';
    // Varios artistas vienen como varios enlaces seguidos.
    const links = [...r[1].matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)].map((a) => decodeEntities(a[1].replace(/<[^>]+>/g, '')).trim());
    return links.length > 1 ? links.join(', ') : decodeEntities(r[1].replace(/<[^>]+>/g, '')).trim();
  };
  const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  const owner = /class="media-artist"[^>]*>([\s\S]*?)<\/span>/.exec(html);
  return {
    name: h1 ? decodeEntities(h1[1].replace(/<[^>]+>/g, '')).trim() : '',
    owner: owner ? decodeEntities(owner[1].replace(/<[^>]+>/g, '')).trim() : '',
    tracks: items.map(([, body]) => track(slot(body, 'title'), slot(body, 'artist'), clockToSeconds(slot(body, 'duration')))),
  };
}

function findAll(obj, key, out = []) {
  if (Array.isArray(obj)) obj.forEach((v) => findAll(v, key, out));
  else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (k === key) out.push(v);
      findAll(v, key, out);
    }
  }
  return out;
}

/** YouTube: la página de la lista trae ytInitialData (las 100 primeras). */
export function parseYouTube(html) {
  let raw = /id="yt-initial-data"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!raw) {
    const m = /ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/.exec(html);
    raw = m?.[1];
  }
  if (!raw) throw new Error('YouTube no ha devuelto la lista. Comprueba que es pública.');
  const data = JSON.parse(raw);
  const text = (t) => t?.simpleText || t?.runs?.map((r) => r.text).join('') || t?.content || '';
  const tracks = [];
  for (const v of findAll(data, 'playlistVideoRenderer')) {
    tracks.push(track(text(v.title), text(v.shortBylineText), Number(v.lengthSeconds) || clockToSeconds(text(v.lengthText))));
  }
  if (!tracks.length) {
    for (const v of findAll(data, 'lockupViewModel')) {
      const md = v.metadata?.lockupMetadataViewModel;
      if (!md) continue;
      const parts = findAll(md.metadata, 'metadataParts')[0] || [];
      const badge = findAll(v.contentImage, 'thumbnailBadgeViewModel')[0];
      tracks.push(track(text(md.title), text(parts[0]?.text), clockToSeconds(badge?.text)));
    }
  }
  if (!tracks.length) throw new Error('YouTube no ha devuelto ninguna canción. Copia la lista como texto y pégala.');
  const header = findAll(data, 'pageHeaderViewModel')[0];
  const meta = data?.metadata?.playlistMetadataRenderer;
  return { name: meta?.title || text(header?.title?.dynamicTextViewModel?.text) || '', owner: '', tracks: tracks.map(cleanYouTube) };
}

/** En YouTube el título suele ser «Artista - Canción (Video Oficial)». */
function cleanYouTube(t) {
  let title = t.title.replace(/\s*[([]\s*(?:official|oficial|video|vídeo|audio|lyric|lyrics|letra|visualizer|hd|4k|mv)[^)\]]*[)\]]/gi, '').trim();
  let artist = t.artist.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  const dash = /^(.+?)\s+[-–—]\s+(.+)$/.exec(title);
  if (dash) {
    // «Canción - Artista» o «Artista - Canción»: el que se parezca al canal es el artista.
    if (similarity(dash[2], artist) > similarity(dash[1], artist)) { title = dash[1]; artist = dash[2]; } else { artist = dash[1]; title = dash[2]; }
  }
  return { ...t, title, artist };
}

/**
 * Lista pegada como texto, una canción por línea. Entiende
 * «1. Artista - Canción 3:45», «Canción — Artista», CSV con cabecera
 * (title/titulo, artist/artista, duration/duracion) y M3U(8).
 */
export function parsePastedList(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { name: '', owner: '', tracks: [] };
  // M3U8: las líneas #EXTINF traen «duración,Artista - Título».
  if (/^#EXTM3U/i.test(lines[0]) || lines.some((l) => /^#EXTINF/i.test(l))) {
    const tracks = [];
    for (const l of lines) {
      const m = /^#EXTINF:(-?\d+)[^,]*,(.*)$/i.exec(l);
      if (!m) continue;
      const parts = splitArtist(m[2]);
      tracks.push(track(parts.title, parts.artist, Number(m[1]) > 0 ? Number(m[1]) : null));
    }
    const name = lines.find((l) => /^#PLAYLIST:/i.test(l));
    return { name: name ? name.slice(10).trim() : '', owner: '', tracks };
  }
  // CSV / TSV con cabecera.
  const sep = lines[0].includes('\t') ? '\t' : (lines[0].match(/[;,]/) || [])[0];
  if (sep) {
    const head = splitCsv(lines[0], sep).map((x) => normalize(x));
    const col = (names) => head.findIndex((x) => names.some((n) => x === n || x.startsWith(`${n} `)));
    const ti = col(['title', 'titulo', 'track name', 'cancion', 'track', 'nombre', 'name']);
    if (ti >= 0) {
      const ai = col(['artist', 'artista', 'artist name s', 'artist name', 'artists', 'interprete']);
      const di = col(['duration', 'duracion', 'duration ms', 'time', 'tiempo', 'length']);
      const al = col(['album', 'album name']);
      return {
        name: '', owner: '',
        tracks: lines.slice(1).map((l) => splitCsv(l, sep)).filter((c) => c[ti]).map((c) => {
          let d = di >= 0 ? c[di] : null;
          if (d != null) d = clockToSeconds(d) ?? (Number(d) > 10000 ? Number(d) / 1000 : Number(d) || null);
          return track(c[ti], ai >= 0 ? c[ai] : '', d, al >= 0 ? c[al] : '');
        }),
      };
    }
  }
  return {
    name: '', owner: '',
    tracks: lines.map((l) => {
      let line = l.replace(/^\s*(?:\d{1,3}\s*[.)\-:]|\d{1,3}\s+|[-*•·]\s*)\s*/, '');
      let duration = null;
      const d = /[\s([]+((?:\d+:)?\d{1,2}:\d{2})[)\]]?\s*$/.exec(line);
      if (d) { duration = clockToSeconds(d[1]); line = line.slice(0, d.index).trim(); }
      const parts = splitArtist(line);
      return track(parts.title, parts.artist, duration);
    }).filter((t) => t.title),
  };
}

function splitArtist(text) {
  const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(String(text).trim());
  return m ? { artist: m[1].trim(), title: m[2].trim() } : { artist: '', title: String(text).trim() };
}

function splitCsv(line, sep) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

// ------------------------------------------------------------- lectura

/** Direcciones que hay que pedir para un enlace. */
export function sourceUrl(info) {
  if (info.service === 'spotify') return `https://open.spotify.com/embed/${info.kind}/${info.id}`;
  if (info.service === 'deezer') return info.kind === 'short' ? info.id : `https://api.deezer.com/${info.kind}/${info.id}`;
  if (info.service === 'tidal') return `https://embed.tidal.com/${info.kind}s/${info.id}`;
  if (info.service === 'youtube') return `https://www.youtube.com/playlist?list=${info.id}&hl=es`;
  return null;
}

/**
 * Lee una lista pública. get(url) → Promise<string> (el texto de la
 * respuesta; lo da quien llama: Node en el escritorio, JSONP en la web).
 * Devuelve { service, name, owner, tracks: [{ title, artist, duration, album }] }.
 */
export async function fetchPlaylist(url, get) {
  let info = detectService(url);
  if (!info) throw new Error('Enlace no reconocido. Se admiten enlaces de Spotify, Deezer, Tidal y YouTube.');
  if (!SUPPORTED.includes(info.service)) throw new Error(`${SERVICE_NAMES[info.service]} no permite leer sus listas desde otras aplicaciones. Copia la lista como texto y pégala.`);
  if (info.service === 'deezer' && info.kind === 'short') {
    const page = await get(info.id);
    const real = /deezer\.com\/(?:[a-z]{2}\/)?(playlist|album)\/(\d+)/i.exec(page);
    if (!real) throw new Error('No se ha podido abrir el enlace corto de Deezer. Usa el enlace completo de la lista.');
    info = { service: 'deezer', kind: real[1].toLowerCase(), id: real[2] };
  }
  const body = await get(sourceUrl(info));
  let result;
  if (info.service === 'spotify') result = parseSpotifyEmbed(body);
  else if (info.service === 'tidal') result = parseTidalEmbed(body);
  else if (info.service === 'youtube') result = parseYouTube(body);
  else {
    const json = JSON.parse(body);
    const pages = [];
    // La API da 400 canciones de una vez; si hay más, las pide por páginas.
    let next = json.tracks?.next || (json.nb_tracks > (json.tracks?.data?.length || 0) ? `https://api.deezer.com/${info.kind}/${info.id}/tracks?index=${json.tracks.data.length}&limit=100` : null);
    for (let i = 0; next && i < 40; i += 1) {
      const page = JSON.parse(await get(next));
      pages.push(page);
      next = page.next;
    }
    result = parseDeezer(json, pages);
  }
  return { service: info.service, ...result, tracks: result.tracks.filter((t) => t.title) };
}

// ---------------------------------------------------------- parecido

const NOISE = /\b(?:remaster(?:ed|izado)?(?: \d{4})?|\d{4} remaster(?:ed)?|remix(?:ed)?|radio edit|single version|album version|version|versi[oó]n|live|en directo|en vivo|edit|mono|stereo|explicit|clean|bonus track|official|oficial|video|audio|lyrics?|letra|hd|feat|ft|featuring|con|with)\b/g;

/** Texto comparable: minúsculas, sin tildes, sin «(Remastered)» ni «feat.». */
export function normalize(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.(mp3|wav|flac|m4a|aac|ogg|opus|aiff?|wma)$/, '')
    .replace(/[([].*?[)\]]/g, ' ')
    .replace(/&/g, ' y ')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const tokens = (s) => normalize(s).replace(NOISE, ' ').split(' ').filter((w) => w.length > 1 || /\d/.test(w));

function bigrams(s) {
  const t = ` ${s} `;
  const out = new Map();
  for (let i = 0; i < t.length - 1; i += 1) { const g = t.slice(i, i + 2); out.set(g, (out.get(g) || 0) + 1); }
  return out;
}

/** Parecido entre dos textos, de 0 a 1 (palabras en común y letras parecidas). */
export function similarity(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return 0;
  const A = ta.join(' ');
  const B = tb.join(' ');
  if (A === B) return 1;
  const sa = new Set(ta);
  const sb = new Set(tb);
  const common = [...sa].filter((w) => sb.has(w)).length;
  const jac = common / Math.min(sa.size, sb.size);
  const ga = bigrams(A);
  const gb = bigrams(B);
  let inter = 0;
  for (const [g, n] of ga) inter += Math.min(n, gb.get(g) || 0);
  const dice = (2 * inter) / (A.length + B.length + 2);
  const contains = A.includes(B) || B.includes(A) ? 0.9 : 0;
  return Math.max(contains, 0.55 * jac + 0.45 * dice);
}

/**
 * Parecido entre una canción del proyecto (o un archivo) y una de la
 * lista. item: { title, artist?, file?, duration? }.
 */
export function matchScore(item, entry) {
  const name = item.title || item.file || '';
  let score = similarity(name, entry.title);
  // El nombre del archivo suele llevar «Artista - Título».
  if (entry.artist) {
    const both = similarity(name, `${entry.artist} ${entry.title}`);
    score = Math.max(score, both * 0.97);
    if (item.artist) score = score * 0.85 + similarity(item.artist, entry.artist) * 0.15;
  }
  // Desempate: lo que va entre paréntesis («(Directo)», «(Remix)») también cuenta un poco.
  const loose = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\.(mp3|wav|flac|m4a|aac|ogg|opus|aiff?|wma)$/, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
  const ln = loose(name);
  const le = loose(entry.title);
  if (ln === le || ln.endsWith(` ${le}`)) score += 0.04;
  else {
    const ga = bigrams(ln);
    const gb = bigrams(le);
    let inter = 0;
    for (const [g, n] of ga) inter += Math.min(n, gb.get(g) || 0);
    score += 0.03 * ((2 * inter) / (ln.length + le.length + 2));
  }
  if (item.duration && entry.duration) {
    const diff = Math.abs(item.duration - entry.duration);
    if (diff <= 2) score += 0.08; else if (diff > 25) score -= 0.08;
  }
  return Math.max(0, Math.min(1.1, score));
}

/** Por debajo de esto no se considera la misma canción. */
export const MATCH_MIN = 0.42;

/**
 * Empareja las canciones del proyecto con las de la lista (cada una con
 * una como mucho, empezando por las parejas más claras).
 * Devuelve { pairs: [{ item, entry, score }] en el orden de la lista,
 * unmatchedItems, unmatchedEntries }.
 */
export function matchOrder(items, entries, min = MATCH_MIN) {
  const cand = [];
  items.forEach((item, i) => entries.forEach((entry, j) => {
    const score = matchScore(item, entry);
    if (score >= min) cand.push({ i, j, score });
  }));
  cand.sort((a, b) => b.score - a.score || a.j - b.j);
  const usedI = new Set();
  const usedJ = new Set();
  const pairs = [];
  for (const c of cand) {
    if (usedI.has(c.i) || usedJ.has(c.j)) continue;
    usedI.add(c.i); usedJ.add(c.j);
    pairs.push({ item: items[c.i], entry: entries[c.j], index: c.j, score: c.score });
  }
  pairs.sort((a, b) => a.index - b.index);
  return {
    pairs,
    unmatchedItems: items.filter((_, i) => !usedI.has(i)),
    unmatchedEntries: entries.filter((_, j) => !usedJ.has(j)),
  };
}

/**
 * Ordena una lista según la de la playlist: primero las emparejadas en su
 * orden; las que no aparecen se quedan al final en el orden que tenían.
 */
export function sortByPlaylist(items, entries, min = MATCH_MIN) {
  const r = matchOrder(items, entries, min);
  return { sorted: [...r.pairs.map((p) => p.item), ...r.unmatchedItems], ...r };
}

// ------------------------------------------------------------ exportar

const clock = (s) => (s == null ? '' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

/** Texto «1. Artista - Canción (3:45)», una por línea. */
export function playlistToText(pl) {
  return pl.tracks.map((t, i) => `${i + 1}. ${t.artist ? `${t.artist} - ` : ''}${t.title}${t.duration ? ` (${clock(t.duration)})` : ''}`).join('\n');
}

/** CSV con cabecera (se abre bien en Excel: separador «;» y BOM). */
export function playlistToCsv(pl) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Nº', 'Título', 'Artista', 'Álbum', 'Duración'], ...pl.tracks.map((t, i) => [i + 1, t.title, t.artist, t.album, clock(t.duration)])];
  return `\uFEFF${rows.map((r) => r.map(q).join(';')).join('\r\n')}\r\n`;
}

/** M3U8 sin rutas (sólo para guardar el orden y los nombres). */
export function playlistToM3u8(pl) {
  const lines = ['#EXTM3U', ...(pl.name ? [`#PLAYLIST:${pl.name}`] : [])];
  for (const t of pl.tracks) {
    lines.push(`#EXTINF:${t.duration ? Math.round(t.duration) : -1},${t.artist ? `${t.artist} - ` : ''}${t.title}`);
    lines.push(`${(t.artist ? `${t.artist} - ` : '') + t.title}`.replace(/[\\/:*?"<>|]+/g, ' ').trim());
  }
  return `${lines.join('\r\n')}\r\n`;
}
