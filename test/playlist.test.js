import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectService, parsePastedList, parseTidalEmbed, parseSpotifyEmbed, parseDeezer, similarity, matchOrder, sortByPlaylist,
  playlistToCsv, playlistToM3u8, playlistToText, normalize,
} from '../src/shared/playlist.js';

test('reconoce los enlaces de cada servicio', () => {
  assert.deepEqual(detectService('https://open.spotify.com/intl-es/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc'), { service: 'spotify', kind: 'playlist', id: '37i9dQZF1DXcBWIGoYBM5M' });
  assert.deepEqual(detectService('spotify:album:4aawyAB9vmqN3uQ7FjRGTy'), { service: 'spotify', kind: 'album', id: '4aawyAB9vmqN3uQ7FjRGTy' });
  assert.deepEqual(detectService('https://www.deezer.com/es/album/302127'), { service: 'deezer', kind: 'album', id: '302127' });
  assert.deepEqual(detectService('https://tidal.com/browse/playlist/0b5df380-47d3'), { service: 'tidal', kind: 'playlist', id: '0b5df380-47d3' });
  assert.deepEqual(detectService('https://listen.tidal.com/album/12345'), { service: 'tidal', kind: 'album', id: '12345' });
  assert.equal(detectService('https://music.youtube.com/playlist?list=PLabc_1-2').id, 'PLabc_1-2');
  assert.equal(detectService('https://music.apple.com/es/playlist/x').service, 'apple');
  assert.equal(detectService('hola'), null);
});

test('lee una lista pegada en varios formatos', () => {
  const a = parsePastedList('1. Artista de Ejemplo - Canción Uno 3:45\n2) Canción Dos\n- Otro Grupo – Tercera (4:02)');
  assert.deepEqual(a.tracks.map((t) => [t.artist, t.title, t.duration]), [['Artista de Ejemplo', 'Canción Uno', 225], ['', 'Canción Dos', null], ['Otro Grupo', 'Tercera', 242]]);
  const csv = parsePastedList('Track Name,Artist Name(s),Duration (ms)\n"Hola, adiós",Grupo,201000\nOtra,Grupo,180000');
  assert.deepEqual(csv.tracks.map((t) => [t.title, t.artist, t.duration]), [['Hola, adiós', 'Grupo', 201], ['Otra', 'Grupo', 180]]);
  const m3u = parsePastedList('#EXTM3U\n#PLAYLIST:Mi lista\n#EXTINF:200,Grupo - Una\nuna.mp3');
  assert.equal(m3u.name, 'Mi lista');
  assert.deepEqual(m3u.tracks[0], { title: 'Una', artist: 'Grupo', duration: 200, album: '' });
});

test('analiza las páginas de Tidal, Spotify y Deezer', () => {
  const tidal = parseTidalEmbed('<h1><a>Lista</a></h1><span class="media-artist">TIDAL</span><list-item product-type="track"><span slot="title">Uno &amp; Dos</span><span slot="artist"><a>A</a><a>B</a></span><time slot="duration">2:57</time></list-item>');
  assert.deepEqual(tidal, { name: 'Lista', owner: 'TIDAL', tracks: [{ title: 'Uno & Dos', artist: 'A, B', duration: 177, album: '' }] });
  const data = { props: { pageProps: { state: { data: { entity: { name: 'L', subtitle: 'Yo', trackList: [{ title: 'T', subtitle: 'Art', duration: 61500 }] } } } } } };
  const sp = parseSpotifyEmbed(`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`);
  assert.deepEqual(sp.tracks, [{ title: 'T', artist: 'Art', duration: 62, album: '' }]);
  const dz = parseDeezer({ title: 'D', tracks: { data: [{ title: 'X', artist: { name: 'Y' }, duration: 100 }] } }, [{ data: [{ title: 'Z', artist: { name: 'Y' }, duration: 90 }] }]);
  assert.deepEqual(dz.tracks.map((t) => t.title), ['X', 'Z']);
});

test('el parecido ignora tildes, «Remastered» y «feat.»', () => {
  assert.equal(normalize('Canción (Remastered 2015)'), 'cancion');
  assert.ok(similarity('Cancion de verano', 'Canción de Verano - Remastered 2011') > 0.85);
  assert.ok(similarity('Noche feat. Otro', 'Noche') > 0.85);
  assert.ok(similarity('Mar azul', 'Ciudad gris') < 0.3);
});

test('ordena los archivos según la lista', () => {
  const files = [
    { title: '03 - Artista de Ejemplo - Ciudad Gris.mp3', duration: 200 },
    { title: 'artista de ejemplo - mar azul (remaster).flac', duration: 180 },
    { title: 'Pista extra', duration: 100 },
    { title: 'Grandes Exitos', duration: 240 },
  ];
  const pl = [
    { title: 'Mar Azul', artist: 'Artista de Ejemplo', duration: 181 },
    { title: 'Grandes Éxitos', artist: 'Artista de Ejemplo', duration: 240 },
    { title: 'Ciudad gris', artist: 'Artista de Ejemplo', duration: 199 },
    { title: 'No la tengo', artist: 'Nadie', duration: 150 },
  ];
  const { sorted, unmatchedEntries } = sortByPlaylist(files, pl);
  assert.deepEqual(sorted.map((f) => f.title), [files[1].title, files[3].title, files[0].title, 'Pista extra']);
  assert.deepEqual(unmatchedEntries.map((e) => e.title), ['No la tengo']);
  assert.equal(matchOrder([], pl).pairs.length, 0);
});

test('exporta la lista en texto, CSV y M3U8', () => {
  const pl = { name: 'L', tracks: [{ title: 'Uno; "dos"', artist: 'A', album: '', duration: 65 }] };
  assert.equal(playlistToText(pl), '1. A - Uno; "dos" (1:05)');
  assert.ok(playlistToCsv(pl).includes('"Uno; ""dos"""'));
  assert.ok(playlistToM3u8(pl).startsWith('#EXTM3U\r\n#PLAYLIST:L\r\n#EXTINF:65,A - Uno; "dos"'));
});

test('distingue versiones por lo que va entre paréntesis', () => {
  const items = [{ title: 'Luces de Neón (Royal Albert Hall)' }, { title: 'Luces de Neón' }];
  const pl = [{ title: 'Luces de Neón', artist: 'A' }, { title: 'Luces de Neón (Royal Albert Hall)', artist: 'A' }];
  const { sorted } = sortByPlaylist(items, pl);
  assert.deepEqual(sorted.map((i) => i.title), ['Luces de Neón', 'Luces de Neón (Royal Albert Hall)']);
});
