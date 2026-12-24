import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  escapeLucene, buildSearchQuery, searchUrl, releaseUrl, coverUrl, coverCandidates, parseSearch, parseRelease,
  formatMedia, creditName, createRateLimiter, createMusicBrainz, isAllowedMbUrl, userAgent, MbError,
} from '../src/shared/musicbrainz.js';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const MBID = '11111111-2222-3333-4444-555555555555';
const RG = '99999999-8888-7777-6666-555555555555';

test('escapa la sintaxis de Lucene', () => {
  assert.equal(escapeLucene('AC/DC'), 'AC\\/DC');
  assert.equal(escapeLucene('¿Qué? (en vivo) "x"'), '¿Qué\\? \\(en vivo\\) \\"x\\"');
  assert.equal(escapeLucene('a && b || !c'), 'a \\&& b \\|| \\!c');
  assert.equal(escapeLucene('uno:dos+tres-cuatro'), 'uno\\:dos\\+tres\\-cuatro');
});

test('construye la consulta de búsqueda', () => {
  assert.equal(buildSearchQuery({ artist: ' Artista  de Ejemplo ', title: 'Grandes Éxitos' }), 'artist:"Artista de Ejemplo" AND release:"Grandes Éxitos"');
  assert.equal(buildSearchQuery({ title: 'Sólo título' }), 'release:"Sólo título"');
  assert.equal(buildSearchQuery({}), '');
  assert.equal(buildSearchQuery({ artist: 'AC/DC', title: 'Uno' }, { loose: true }), 'artist:AC\\/DC AND release:Uno');
  assert.equal(buildSearchQuery({ title: 'dos palabras' }, { loose: true }), 'release:(dos palabras)');
});

test('direcciones de la API y de Cover Art Archive', () => {
  const u = new URL(searchUrl({ artist: 'Artista', title: 'Disco' }, { limit: 10 }));
  assert.equal(u.origin + u.pathname, 'https://musicbrainz.org/ws/2/release/');
  assert.equal(u.searchParams.get('query'), 'artist:"Artista" AND release:"Disco"');
  assert.equal(u.searchParams.get('fmt'), 'json');
  assert.equal(u.searchParams.get('limit'), '10');
  assert.equal(releaseUrl(MBID), `https://musicbrainz.org/ws/2/release/${MBID}?inc=recordings+artist-credits+labels+release-groups&fmt=json`);
  assert.throws(() => releaseUrl('../otra-cosa'));
  assert.equal(coverUrl(MBID), `https://coverartarchive.org/release/${MBID}/front-500`);
  assert.equal(coverUrl(MBID, 1200), `https://coverartarchive.org/release/${MBID}/front-1200`);
  assert.equal(coverUrl('no'), null);
  assert.deepEqual(coverCandidates({ mbid: MBID, releaseGroup: RG }, 500), [
    `https://coverartarchive.org/release/${MBID}/front-500`,
    `https://coverartarchive.org/release-group/${RG}/front-500`,
  ]);
});

test('sólo deja pedir a MusicBrainz, Cover Art Archive y archive.org', () => {
  assert.ok(isAllowedMbUrl('https://musicbrainz.org/ws/2/release/?query=x'));
  assert.ok(isAllowedMbUrl('https://coverartarchive.org/release/x/front-500'));
  assert.ok(isAllowedMbUrl('https://archive.org/download/mbid-x/x.jpg'));
  assert.ok(isAllowedMbUrl('https://ia800505.us.archive.org/x.jpg'));
  assert.ok(!isAllowedMbUrl('http://musicbrainz.org/ws/2/'));
  assert.ok(!isAllowedMbUrl('https://musicbrainz.org.ejemplo.com/'));
  assert.ok(!isAllowedMbUrl('https://notarchive.org/x'));
  assert.ok(!isAllowedMbUrl('https://ejemplo.com/?u=https://musicbrainz.org/'));
});

test('User-Agent identificable y sin datos personales', () => {
  assert.equal(userAgent('1.2.3'), 'DiscStudio/1.2.3 ( https://github.com/lucasgomi/cd-booklet-designer )');
  assert.ok(!userAgent('1').includes('@'));
});

test('nombres de artista y formatos', () => {
  assert.equal(creditName([{ name: 'A', joinphrase: ' & ' }, { name: 'B' }]), 'A & B');
  assert.equal(creditName(null), '');
  assert.equal(formatMedia([{ format: 'CD' }, { format: 'CD' }]), '2×CD');
  assert.equal(formatMedia([{ format: 'CD' }, { format: 'DVD' }]), 'CD + DVD');
  assert.equal(formatMedia([{ format: '12" Vinyl' }]), 'Vinilo 12"');
  assert.equal(formatMedia([]), '');
});

test('convierte los resultados de búsqueda', () => {
  const r = parseSearch(fixture('mb-search.json'));
  assert.equal(r.count, 2);
  assert.deepEqual(r.releases[0], {
    mbid: MBID, title: 'Grandes Éxitos', artist: 'Artista de Ejemplo', date: '2004-03-15', year: '2004', country: 'ES',
    label: 'Sello Inventado', catalog: 'EJ-001', trackCount: 5, discCount: 2, format: '2×CD', type: 'Album',
    releaseGroup: RG, status: 'Official', disambiguation: '', score: 100,
  });
  assert.equal(r.releases[1].artist, 'Artista de Ejemplo & Banda Imaginaria');
  assert.equal(r.releases[1].trackCount, 4); // sin track-count: se suma la de los medios
  assert.equal(r.releases[1].label, '');
  assert.deepEqual(parseSearch({}), { count: 0, releases: [] });
});

test('convierte el detalle de un disco', () => {
  const d = parseRelease(fixture('mb-release.json'));
  assert.equal(d.artist, 'Artista de Ejemplo');
  assert.equal(d.title, 'Grandes Éxitos');
  assert.equal(d.date, '2004-03-15');
  assert.equal(d.year, '2004');
  assert.equal(d.label, 'Sello Inventado');
  assert.equal(d.catalog, 'EJ-001');
  assert.equal(d.barcode, '0000000000017');
  assert.equal(d.releaseGroup, RG);
  assert.equal(d.hasCover, true);
  assert.equal(d.discs.length, 2);
  assert.deepEqual(d.discs[0].tracks, [
    { title: 'Canción de Prueba', duration: 215 },
    { title: 'Otra Canción', duration: 188 }, // sin length en la pista: la de la grabación
    { title: 'Dúo Inventado', duration: 240, artist: 'Artista de Ejemplo feat. Voz Invitada' },
  ]);
  assert.equal(d.discs[1].position, 2);
  assert.equal(d.discs[1].title, 'Rarezas');
  assert.deepEqual(d.discs[1].tracks.map((t) => t.duration), [160, 302]);
  assert.equal(parseRelease({}).discs.length, 0);
  assert.equal(parseRelease({}).hasCover, null);
});

test('la cola separa las peticiones al menos un segundo', async () => {
  let clock = 0;
  const starts = [];
  const schedule = createRateLimiter(1000, { now: () => clock, sleep: async (ms) => { clock += ms; } });
  await Promise.all([1, 2, 3].map((n) => schedule(async () => { starts.push(clock); return n; })));
  assert.deepEqual(starts, [0, 1000, 2000]);
  // Un fallo no atasca la cola.
  await assert.rejects(schedule(async () => { throw new Error('x'); }));
  assert.equal(await schedule(async () => 'sigue'), 'sigue');
  clock += 5000;
  const before = clock;
  await schedule(async () => starts.push(clock));
  assert.equal(starts.at(-1), before); // si ya pasó el segundo, no espera
});

test('cliente: busca, reintenta si está ocupado y prueba la portada del grupo', async () => {
  const calls = [];
  let busyOnce = true;
  const request = async (url, as) => {
    calls.push([url, as]);
    if (url.includes('/ws/2/release/?')) {
      if (busyOnce) { busyOnce = false; return { ok: false, status: 503 }; }
      return url.includes('%22') ? { ok: true, status: 200, data: { releases: [] } } : { ok: true, status: 200, data: fixture('mb-search.json') };
    }
    if (url.includes('/ws/2/release/')) return { ok: true, status: 200, data: fixture('mb-release.json') };
    if (url.includes('/release-group/')) return { ok: true, status: 200, data: 'data:image/jpeg;base64,AAAA' };
    return { ok: false, status: 404 };
  };
  const mb = createMusicBrainz({ request, limiter: (fn) => fn(), sleep: async () => {} });
  const found = await mb.search({ artist: 'Artista de Ejemplo', title: 'Grandes Éxitos' });
  assert.equal(found.releases.length, 2);
  assert.equal(calls.length, 3); // 503 → reintento (frase vacía) → palabra a palabra
  const d = await mb.release(MBID);
  assert.equal(d.discs.length, 2);
  assert.equal(await mb.cover({ mbid: MBID, releaseGroup: RG }), 'data:image/jpeg;base64,AAAA');
  assert.deepEqual(await mb.cover({ mbid: MBID }), null);
  assert.deepEqual(await mb.search({}), { count: 0, releases: [] });
});

test('cliente: errores de red, sin conexión y ocupado', async () => {
  const net = createMusicBrainz({ request: async () => { throw new TypeError('Failed to fetch'); }, limiter: (fn) => fn() });
  await assert.rejects(net.release(MBID), (e) => e instanceof MbError && e.kind === 'network');
  const off = createMusicBrainz({ request: async () => ({ ok: true }), online: () => false, limiter: (fn) => fn() });
  await assert.rejects(off.search({ title: 'x' }), (e) => e.kind === 'offline');
  const busy = createMusicBrainz({ request: async () => ({ ok: false, status: 503 }), limiter: (fn) => fn(), sleep: async () => {} });
  await assert.rejects(busy.search({ title: 'x' }), (e) => e.kind === 'busy');
  const missing = createMusicBrainz({ request: async () => ({ ok: false, status: 404 }), limiter: (fn) => fn() });
  await assert.rejects(missing.release(MBID), (e) => e.kind === 'notfound');
});
