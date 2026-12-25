// MusicBrainz y Cover Art Archive: buscar un disco y traer su lista de
// canciones y su portada. Este módulo es puro: construye las direcciones,
// convierte las respuestas JSON y reparte las peticiones (como mucho una por
// segundo, como piden las normas de MusicBrainz). Quien lo usa le pasa la
// función que hace la petición de verdad (fetch en la web, el proceso
// principal en el escritorio, para poder mandar un User-Agent propio).

export const MB_ROOT = 'https://musicbrainz.org/ws/2';
export const CAA_ROOT = 'https://coverartarchive.org';
export const PROJECT_URL = 'https://github.com/lucasgomi/cd-booklet-designer';

/** User-Agent que piden las normas de MusicBrainz (sin datos personales). */
export const userAgent = (version = '0') => `DiscStudio/${version} ( ${PROJECT_URL} )`;

/** Sólo se piden direcciones de MusicBrainz, Cover Art Archive y archive.org (donde están las imágenes). */
const ALLOWED = /^https:\/\/(musicbrainz\.org|coverartarchive\.org|archive\.org|[a-z0-9-]+(\.[a-z0-9-]+)*\.archive\.org)(\/|$)/i;
export const isAllowedMbUrl = (url) => typeof url === 'string' && ALLOWED.test(url);

const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isMbid = (s) => MBID.test(String(s || ''));

// Caracteres especiales de la sintaxis de Lucene (la que usa la búsqueda).
const LUCENE_SPECIAL = /([+\-!(){}[\]^"~*?:\\/]|&&|\|\|)/g;
export const escapeLucene = (s) => String(s ?? '').replace(LUCENE_SPECIAL, '\\$1');

/**
 * Consulta de búsqueda. Normal: frases exactas (`artist:"…" AND release:"…"`).
 * `loose`: palabra a palabra, para cuando la frase exacta no da nada.
 */
export function buildSearchQuery({ artist = '', title = '' } = {}, { loose = false } = {}) {
  const field = (name, value) => {
    const v = String(value || '').trim().replace(/\s+/g, ' ');
    if (!v) return null;
    if (!loose) return `${name}:"${escapeLucene(v)}"`;
    const words = v.split(' ').map(escapeLucene).filter(Boolean);
    return words.length === 1 ? `${name}:${words[0]}` : `${name}:(${words.join(' ')})`;
  };
  return [field('artist', artist), field('release', title)].filter(Boolean).join(' AND ');
}

export function searchUrl(query, { limit = 25, offset = 0 } = {}) {
  const q = typeof query === 'string' ? query : buildSearchQuery(query);
  return `${MB_ROOT}/release/?query=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}&fmt=json`;
}

export function releaseUrl(mbid) {
  if (!isMbid(mbid)) throw new Error('Identificador de MusicBrainz no válido.');
  return `${MB_ROOT}/release/${mbid}?inc=recordings+artist-credits+labels+release-groups&fmt=json`;
}

/** Portada en Cover Art Archive. size: 250, 500 o 1200. kind: 'release' o 'release-group'. */
export function coverUrl(mbid, size = 500, kind = 'release') {
  if (!isMbid(mbid)) return null;
  return `${CAA_ROOT}/${kind}/${mbid}/front${size ? `-${size}` : ''}`;
}

/** Direcciones a probar para la portada: la del disco y, si no hay, la del grupo de ediciones. */
export function coverCandidates({ mbid, releaseGroup } = {}, size = 1200) {
  return [coverUrl(mbid, size), coverUrl(releaseGroup, size, 'release-group')].filter(Boolean);
}

/** «Artista A & Artista B» a partir de artist-credit. */
export function creditName(credit) {
  if (!Array.isArray(credit)) return '';
  return credit.map((c) => `${c.name ?? c.artist?.name ?? ''}${c.joinphrase ?? ''}`).join('').trim();
}

/** «2×CD», «CD + DVD», «Vinilo»… a partir de los medios. */
export function formatMedia(media) {
  const names = (media || []).map((m) => FORMAT_NAMES[m.format] || m.format || '').filter(Boolean);
  if (!names.length) return '';
  const counts = [];
  for (const n of names) {
    const last = counts.find((c) => c.name === n);
    if (last) last.n++; else counts.push({ name: n, n: 1 });
  }
  return counts.map((c) => (c.n > 1 ? `${c.n}×${c.name}` : c.name)).join(' + ');
}
const FORMAT_NAMES = {
  'Digital Media': 'Digital',
  '12" Vinyl': 'Vinilo 12"',
  '7" Vinyl': 'Vinilo 7"',
  '10" Vinyl': 'Vinilo 10"',
  Vinyl: 'Vinilo',
  Cassette: 'Casete',
};

const firstLabel = (info) => {
  const li = (info || []).find((l) => l.label?.name) || (info || [])[0];
  return { label: li?.label?.name || '', catalog: li?.['catalog-number'] || '' };
};

/** Resultados de la búsqueda → lista compacta. */
export function parseSearch(json) {
  const releases = Array.isArray(json?.releases) ? json.releases : [];
  return {
    count: json?.count ?? releases.length,
    releases: releases.map((r) => {
      const media = r.media || [];
      const tracks = r['track-count'] ?? media.reduce((n, m) => n + (m['track-count'] || 0), 0);
      return {
        mbid: r.id,
        title: r.title || '',
        artist: creditName(r['artist-credit']),
        date: r.date || '',
        year: (r.date || '').slice(0, 4),
        country: r.country || '',
        ...firstLabel(r['label-info']),
        trackCount: tracks || 0,
        discCount: media.length || 0,
        format: formatMedia(media),
        type: r['release-group']?.['primary-type'] || '',
        releaseGroup: r['release-group']?.id || '',
        status: r.status || '',
        disambiguation: r.disambiguation || '',
        score: r.score ?? null,
      };
    }),
  };
}

const seconds = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.round(ms / 1000) : null);

/** Detalle de un disco → { artist, title, date, discs: [{ position, tracks }], label, catalog, barcode… }. */
export function parseRelease(json) {
  const artist = creditName(json?.['artist-credit']);
  const media = Array.isArray(json?.media) ? json.media : [];
  const discs = media.map((m, i) => ({
    position: m.position ?? i + 1,
    format: FORMAT_NAMES[m.format] || m.format || '',
    title: m.title || '',
    tracks: (m.tracks || []).map((t) => {
      const ta = creditName(t['artist-credit'] || t.recording?.['artist-credit']);
      const track = {
        title: t.title || t.recording?.title || '',
        duration: seconds(t.length ?? t.recording?.length),
      };
      if (ta && ta !== artist) track.artist = ta;
      return track;
    }),
  })).filter((d) => d.tracks.length);
  const caa = json?.['cover-art-archive'];
  return {
    mbid: json?.id || '',
    artist,
    title: json?.title || '',
    date: json?.date || '',
    year: (json?.date || '').slice(0, 4),
    country: json?.country || '',
    ...firstLabel(json?.['label-info']),
    barcode: json?.barcode || '',
    releaseGroup: json?.['release-group']?.id || '',
    type: json?.['release-group']?.['primary-type'] || '',
    hasCover: caa ? !!caa.front : null, // null: no se sabe
    discs,
  };
}

/**
 * Cola que separa el comienzo de cada tarea al menos `interval` ms.
 * `now` y `sleep` se pueden cambiar en los tests.
 */
export function createRateLimiter(interval = 1000, {
  now = () => Date.now(),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  let chain = Promise.resolve();
  let last = -Infinity;
  return function schedule(task) {
    const run = chain.then(async () => {
      const wait = last + interval - now();
      if (wait > 0) await sleep(wait);
      last = now();
      return task();
    });
    chain = run.catch(() => {});
    return run;
  };
}

/** Error con un mensaje para la persona y un tipo: 'offline', 'network', 'busy', 'notfound', 'http'. */
export class MbError extends Error {
  constructor(kind, message, status) { super(message); this.kind = kind; this.status = status; }
}

const MESSAGES = {
  offline: 'No hay conexión a Internet.',
  network: 'No se ha podido conectar con MusicBrainz. Comprueba la conexión y vuelve a intentarlo.',
  busy: 'MusicBrainz no admite más peticiones en este momento. Vuelve a intentarlo en unos segundos.',
  notfound: 'MusicBrainz no contiene ese disco.',
};

/**
 * Cliente. `request(url, as)` devuelve `{ ok, status, data }` (data: el JSON
 * si as = 'json', una data URL si as = 'dataUrl') o lanza si no hay red.
 */
export function createMusicBrainz({ request, interval = 1000, limiter, online = () => true, retryDelay = 1500, sleep } = {}) {
  const schedule = limiter || createRateLimiter(interval, sleep ? { sleep } : {});
  const pause = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));

  async function call(url, as, { queued = true, retries = 2, attempt = 0 } = {}) {
    if (!online()) throw new MbError('offline', MESSAGES.offline);
    let res;
    try {
      res = await (queued ? schedule(() => request(url, as)) : request(url, as));
    } catch {
      throw new MbError(online() ? 'network' : 'offline', online() ? MESSAGES.network : MESSAGES.offline);
    }
    if (res?.ok) return res.data;
    // 503: el servidor limita peticiones; se espera (cada vez más) y se repite.
    if ((res?.status === 503 || res?.status === 429) && attempt < retries) {
      await pause(retryDelay * 2 ** attempt);
      return call(url, as, { queued, retries, attempt: attempt + 1 });
    }
    if (res?.status === 503 || res?.status === 429) throw new MbError('busy', MESSAGES.busy, res.status);
    if (res?.status === 404) throw new MbError('notfound', MESSAGES.notfound, 404);
    throw new MbError('http', `MusicBrainz ha devuelto un error (${res?.status ?? 'con un error'}). Vuelve a intentarlo más tarde.`, res?.status);
  }

  return {
    /** Busca ediciones. Si la frase exacta no da nada, prueba palabra a palabra. */
    async search(fields, opts = {}) {
      const query = buildSearchQuery(fields);
      if (!query) return { count: 0, releases: [] };
      let found = parseSearch(await call(searchUrl(query, opts), 'json'));
      if (!found.releases.length) {
        const loose = buildSearchQuery(fields, { loose: true });
        if (loose !== query) found = parseSearch(await call(searchUrl(loose, opts), 'json'));
      }
      return found;
    },
    async release(mbid) {
      return parseRelease(await call(releaseUrl(mbid), 'json'));
    },
    /** Portada como data URL (o null si no hay). Cover Art Archive no va en la cola de MusicBrainz. */
    async cover(release, size = 1200) {
      for (const url of coverCandidates(release, size)) {
        try {
          return await call(url, 'dataUrl', { queued: false, retries: 0 });
        } catch (err) {
          if (err.kind !== 'notfound') throw err;
        }
      }
      return null;
    },
  };
}
