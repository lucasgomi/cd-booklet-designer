import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDuration, formatDuration, formatTotal, totalSeconds } from '../src/shared/time.js';
import { parsePastedText, parseCue, cueToTracks } from '../src/shared/tracklist.js';
import { fillTemplate, stripAccents, abbreviationCandidates } from '../src/shared/text.js';
import { isNewer } from '../src/shared/version.js';

test('parseDuration acepta varios formatos', () => {
  assert.equal(parseDuration('3:04'), 184);
  assert.equal(parseDuration('03:04'), 184);
  assert.equal(parseDuration('1:02:03'), 3723);
  assert.equal(parseDuration('76:06'), 4566);
  assert.equal(parseDuration('3’04'), 184);
  assert.equal(parseDuration('3:75'), null);
  assert.equal(parseDuration(''), null);
  assert.equal(parseDuration('abc'), null);
});

test('formatDuration con cifras de ancho fijo', () => {
  assert.equal(formatDuration(184), '03:04');
  assert.equal(formatDuration(184, 'm:ss'), '3:04');
  assert.equal(formatDuration(null), '');
});

test('formatTotal en todos los formatos', () => {
  const s = 4566; // 1:16:06
  assert.equal(formatTotal(s, 'h-min'), '1 H 16 MIN');
  assert.equal(formatTotal(s, 'h-min-compact'), '1H 16MIN');
  assert.equal(formatTotal(s, 'h-min-lower'), '1 h 16 min');
  assert.equal(formatTotal(s, 'min'), '76 MIN');
  assert.equal(formatTotal(s, 'mmss'), '76:06');
  assert.equal(formatTotal(s, 'hmmss'), '1:16:06');
  assert.equal(formatTotal(58 * 60, 'h-min'), '58 MIN');
});

test('parsePastedText entiende separadores y numeración', () => {
  const tracks = parsePastedText([
    'Gimme More – 3:04',
    '2. La Que Puede, Puede - 2:34',
    '03 Baby Gangsta\t2:33',
    'Dumbai (2:28)',
    '#Tetas — 2:29',
    'Sin duración',
    '',
    '10) Ay Ay Ay 3:01',
  ].join('\n'));
  assert.deepEqual(tracks.map((t) => [t.title, t.duration]), [
    ['Gimme More', 184],
    ['La Que Puede, Puede', 154],
    ['Baby Gangsta', 153],
    ['Dumbai', 148],
    ['#Tetas', 149],
    ['Sin duración', null],
    ['Ay Ay Ay', 181],
  ]);
});

test('el total de la muestra es 1 H 16 MIN', () => {
  const durs = '3:04 2:34 2:33 2:28 2:29 3:11 2:16 2:37 3:05 3:01 2:43 2:40 2:35 3:08 2:20 2:33 3:15 3:49 4:20 3:03 2:48 3:09 3:46 3:17 2:50 2:32'
    .split(' ').map((d) => ({ duration: parseDuration(d) }));
  assert.equal(durs.length, 26);
  assert.equal(formatTotal(totalSeconds(durs), 'h-min'), '1 H 16 MIN');
});

test('parseCue + cueToTracks calcula duraciones', () => {
  const cue = parseCue(`REM DATE 2024
PERFORMER "Artista de Ejemplo"
TITLE "Grandes Éxitos"
FILE "disco.flac" WAVE
  TRACK 01 AUDIO
    TITLE "Gimme More"
    INDEX 01 00:00:00
  TRACK 02 AUDIO
    TITLE "La Que Puede, Puede"
    INDEX 00 03:03:50
    INDEX 01 03:04:00
  TRACK 03 AUDIO
    TITLE "Baby Gangsta"
    PERFORMER "Otro"
    INDEX 01 05:38:00
`);
  assert.equal(cue.artist, 'Artista de Ejemplo');
  assert.equal(cue.title, 'Grandes Éxitos');
  assert.equal(cue.date, '2024');
  const { tracks, missing } = cueToTracks(cue, { 'disco.flac': 491 });
  // La pista 1 dura hasta el INDEX 00 (pregap) de la 2.
  assert.deepEqual(tracks.map((t) => [t.title, t.duration]), [
    ['Gimme More', 184],
    ['La Que Puede, Puede', 154],
    ['Baby Gangsta', 153],
  ]);
  assert.equal(tracks[2].group, 'Otro');
  assert.equal(missing, 0);
  assert.equal(cueToTracks(cue).missing, 1);
});

test('fillTemplate oculta tramos con campos vacíos y limpia separadores', () => {
  const v = { titulo: 'Éxitos', disco: '69', fecha: '', pistas: '26', total: '1 H 16 MIN', artista: '' };
  assert.equal(fillTemplate('{titulo}[ · Nº {disco}][ · {fecha}] · {pistas} PISTAS · {total}', v), 'Éxitos · Nº 69 · 26 PISTAS · 1 H 16 MIN');
  assert.equal(fillTemplate('{artista} · {titulo}', v), 'Éxitos');
  assert.equal(fillTemplate('✻ {titulo} ✻[ DISCO Nº {disco} ✻]', { ...v, disco: '' }), '✻ Éxitos ✻');
});

test('stripAccents', () => {
  assert.equal(stripAccents('Canción Única — Él Volverá'), 'Cancion Unica — El Volvera');
  assert.equal(stripAccents('Nº'), 'Nº');
});

test('abreviaturas propuestas', () => {
  const c = abbreviationCandidates("Uno / Dos (Live at the BBC's Maida Vale)");
  assert.equal(c[0], 'Uno / Dos (Maida Vale)');
  assert.ok(c.includes('Uno / Dos'));
  assert.ok(c.every((x) => !/[/]…$/.test(x)));
  assert.equal(abbreviationCandidates('Canción (feat. Alguien)')[0], 'Canción');
  assert.equal(abbreviationCandidates('Song - Remastered 2011')[0], 'Song');
  assert.ok(abbreviationCandidates('Ruido Blanco (Club Remix)').includes('Ruido Blanco (Remix)'));
  assert.ok(!abbreviationCandidates("Volver a Empezar (Live at the BBC's Maida Vale)").includes('Volver a Empezar (Vale)'));
});

test('comparación de versiones para las actualizaciones', () => {
  assert.equal(isNewer('v1.10.0', '1.9.3'), true);
  assert.equal(isNewer('1.1.0', '1.1.0'), false);
  assert.equal(isNewer('v1.0.9', '1.1.0'), false);
  assert.equal(isNewer('2.0', '1.9.9'), true);
  assert.equal(isNewer('v4.2.0', '4.2.0-beta.3'), true);
  assert.equal(isNewer('v4.2.0-beta.1', '4.2.0'), false);
  assert.equal(isNewer('v4.2.0-beta.10', '4.2.0-beta.9'), true);
  assert.equal(isNewer('v4.2.0-beta.1', '4.1.0'), true);
});

test('el ajuste automático escala la letra de la lista y fija columnas', async () => {
  const { scaledState } = await import('../src/shared/render.js');
  const { defaultState, currentStyle } = await import('../src/shared/model.js');
  const { listColumns } = await import('../src/shared/templates/common.js');
  const st = defaultState();
  const base = currentStyle(st);
  const half = currentStyle(scaledState(st, 0.5));
  assert.equal(half.listSize, +(base.listSize * 0.5).toFixed(3));
  assert.equal(half.rowHeight, +(base.rowHeight * 0.5).toFixed(3));
  assert.equal(base.titleSize, half.titleSize); // sólo la lista
  assert.equal(listColumns(currentStyle(scaledState(st, 1, 2))), 2);
  assert.equal(listColumns(base), 1); // 'auto' sin decidir = una
  assert.equal(scaledState(st, 1), st);
});

test('hojas de pegatinas: formatos válidos y ajustes guardados', async () => {
  const { LABEL_SHEETS, defaultSheetConfig, normalizeSheetConfig } = await import('../src/shared/disc-label.js');
  for (const sheet of LABEL_SHEETS) {
    const r = sheet.diameter / 2;
    for (const s of sheet.slots) {
      // Cada pegatina cabe en la hoja…
      assert.ok(s.x - r >= 0 && s.x + r <= sheet.page.w && s.y - r >= 0 && s.y + r <= sheet.page.h, `${sheet.id} se sale de la hoja`);
    }
    // …y no se pisa con las demás.
    sheet.slots.forEach((a, i) => sheet.slots.slice(i + 1).forEach((b) => {
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= sheet.diameter, `${sheet.id}: pegatinas solapadas`);
    }));
  }
  const cfg = defaultSheetConfig('a4-3');
  assert.equal(cfg.slots.length, 3);
  // Selecciones fuera de rango (de un formato anterior) se descartan.
  assert.deepEqual(normalizeSheetConfig({ ...cfg, selected: [0, 2, 5] }).selected, [0, 2]);
  assert.equal(normalizeSheetConfig(null).sheetId, 'a4-3');
});

test('pegatina: los proyectos antiguos se convierten y los estilos rápidos son válidos', async () => {
  const { normalizeLabel, LABEL_PRESETS, applyLabelPreset, defaultLabel } = await import('../src/shared/label-model.js');
  const old = normalizeLabel({ background: 'color', color: '#123456', layout: 'list', topText: '{titulo}', bottomText: '', size: 15, textColor: '#FF0000', listSize: 4 });
  assert.equal(old.v, 2);
  assert.equal(old.background, 'color');
  assert.equal(old.texts.length, 1);
  assert.equal(old.texts[0].path, 'top');
  assert.equal(old.texts[0].size, 15);
  assert.equal(old.list.show, true);
  assert.equal(normalizeLabel({ layout: 'none', topText: 'x' }).texts.length, 0);
  for (const p of LABEL_PRESETS) {
    const l = applyLabelPreset(defaultLabel(), p.id);
    assert.ok(l.texts.every((t) => t.id && t.text !== undefined), p.id);
  }
});

test('catálogo de Google Fonts', async () => {
  const { GOOGLE_FONTS_RAW } = await import('../src/shared/google-fonts.js');
  assert.ok(GOOGLE_FONTS_RAW.length > 1000);
  const marker = GOOGLE_FONTS_RAW.find((f) => f[0] === 'Permanent Marker');
  assert.ok(marker && marker[5].includes('graffiti'));
});

test('títulos a partir de archivos de audio', async () => {
  const { titlesFromFilenames } = await import('../src/shared/tracklist.js');
  const a = titlesFromFilenames(['02 - Luces de Neón.wav', '01 Amanecer.mp3', '10_Fin_de_Fiesta.flac']);
  assert.deepEqual(a.map((x) => x.title), ['Amanecer', 'Luces de Neón', 'Fin de Fiesta']);
  const b = titlesFromFilenames(['Artista X - Uno.wav', 'Artista X - Dos (Remix).wav']);
  assert.deepEqual(b.map((x) => x.title).sort(), ['Dos (Remix)', 'Uno']);
  // Con artistas distintos se respeta el nombre entero.
  const c = titlesFromFilenames(['Uno - Canción.wav', 'Otro - Tema.wav']);
  assert.ok(c.some((x) => x.title === 'Uno - Canción'));
  assert.equal(titlesFromFilenames(['1-03 Disco Dos.m4a'])[0].title, 'Disco Dos');
  assert.equal(titlesFromFilenames(['#Freemolly (Intro).wav'])[0].title, '#Freemolly (Intro)');
});

test('etiquetas de audio: ID3, FLAC y WAV', async () => {
  const { readAudioTags } = await import('../src/shared/audio-tags.js');
  const reader = (buf) => async (o, l) => new Uint8Array(buf.subarray(o, o + l));
  const u32 = (n) => Buffer.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const le = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  // ID3v2.3: título en UTF-16 con BOM, resto en latin1 y una carátula PNG.
  const frame = (id, body) => Buffer.concat([Buffer.from(id), u32(body.length), Buffer.from([0, 0]), body]);
  const utf16 = Buffer.concat([Buffer.from([1, 0xff, 0xfe]), Buffer.from('Canción Ñ', 'utf16le')]);
  const pic = Buffer.concat([Buffer.from([0]), Buffer.from('image/png\0'), Buffer.from([3]), Buffer.from('\0'), Buffer.from([0x89, 0x50, 0x4e, 0x47])]);
  const frames = Buffer.concat([frame('TIT2', utf16), frame('TPE1', Buffer.from('\0Artista X')), frame('TALB', Buffer.from('\0Disco Y')),
    frame('TRCK', Buffer.from('\x003/12')), frame('TYER', Buffer.from('\x002024')), frame('APIC', pic)]);
  const ss = (n) => Buffer.from([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);
  const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.from([3, 0, 0]), ss(frames.length), frames, Buffer.alloc(64)]);
  const a = await readAudioTags(reader(mp3), mp3.length);
  assert.equal(a.title, 'Canción Ñ');
  assert.equal(a.artist, 'Artista X');
  assert.equal(a.album, 'Disco Y');
  assert.equal(a.track, 3);
  assert.equal(a.year, '2024');
  assert.equal(a.picture.mime, 'image/png');
  assert.equal(a.picture.data.length, 4);
  // FLAC con comentarios Vorbis.
  const comments = ['TITLE=Tema', 'ARTIST=Grupo', 'ALBUM=Álbum', 'TRACKNUMBER=7', 'DATE=1999-05-01'].map((c) => { const b = Buffer.from(c); return Buffer.concat([le(b.length), b]); });
  const vc = Buffer.concat([le(3), Buffer.from('lib'), le(comments.length), ...comments]);
  const flac = Buffer.concat([Buffer.from('fLaC'), Buffer.from([0x84, (vc.length >> 16) & 255, (vc.length >> 8) & 255, vc.length & 255]), vc]);
  const f = await readAudioTags(reader(flac), flac.length);
  assert.deepEqual([f.title, f.artist, f.album, f.track, f.year], ['Tema', 'Grupo', 'Álbum', 7, '1999']);
  // WAV con LIST/INFO después de los datos.
  const sub = (id, v) => { const b = Buffer.from(`${v}\0`); const pad = b.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0); return Buffer.concat([Buffer.from(id), le(b.length), b, pad]); };
  const info = Buffer.concat([Buffer.from('INFO'), sub('INAM', 'Pista WAV'), sub('IART', 'Alguien')]);
  const data = Buffer.alloc(10);
  const body = Buffer.concat([Buffer.from('WAVE'), Buffer.from('data'), le(data.length), data, Buffer.from('LIST'), le(info.length), info]);
  const wav = Buffer.concat([Buffer.from('RIFF'), le(body.length), body]);
  const w = await readAudioTags(reader(wav), wav.length);
  assert.equal(w.title, 'Pista WAV');
  assert.equal(w.artist, 'Alguien');
  assert.deepEqual(await readAudioTags(reader(Buffer.from('nada de nada')), 12), {});
});

test('herramientas para los títulos', async () => {
  const { TITLE_TOOLS } = await import('../src/shared/tracklist.js');
  assert.equal(TITLE_TOOLS.title('EL ÚLTIMO TREN DE LA NOCHE'), 'El Último Tren de la Noche');
  assert.equal(TITLE_TOOLS.title('volver a empezar (en directo)'), 'Volver a Empezar (En Directo)');
  assert.equal(TITLE_TOOLS.noFeat('Lambo Amarillo (feat. Alguien)'), 'Lambo Amarillo');
  assert.equal(TITLE_TOOLS.noFeat('Tema ft. Otro'), 'Tema');
  assert.equal(TITLE_TOOLS.noParens('Luces (Remix) [Live]'), 'Luces');
  assert.equal(TITLE_TOOLS.noNumbers('07 - Satélite'), 'Satélite');
  assert.equal(TITLE_TOOLS.noNumbers('1999'), '1999');
});

test('abreviatura sin «the» tras «Live at»', () => {
  assert.equal(abbreviationCandidates('Luces (Live at the Royal Albert Hall)')[0], 'Luces (Royal Albert Hall)');
});

test('duración leyendo sólo las cabeceras (8 formatos)', async () => {
  const fs = await import('node:fs');
  const { audioDuration } = await import('../src/shared/audio-duration.js');
  const dir = new URL('./fixtures/', import.meta.url);
  for (const f of ['tono.wav', 'tono.aiff', 'tono.flac', 'tono-cbr.mp3', 'tono-vbr.mp3', 'tono.m4a', 'tono.ogg', 'tono.opus']) {
    const buf = fs.readFileSync(new URL(f, dir));
    const d = await audioDuration(async (o, l) => new Uint8Array(buf.subarray(o, o + l)), buf.length);
    assert.ok(d != null && Math.abs(d - 1.5) < 0.15, `${f}: ${d}`);
  }
});

test('CD de audio: WAV con etiquetas, nombres y reparto en discos', async () => {
  const { encodeWav, layoutDiscs, wavNames, m3u } = await import('../src/shared/audio-cd.js');
  const { readAudioTags } = await import('../src/shared/audio-tags.js');
  const { audioDuration } = await import('../src/shared/audio-duration.js');
  const ch = [new Float32Array(44100), new Float32Array(44100)];
  const wav = encodeWav(ch, 44100, { title: 'Canción Ñ', artist: 'Artista X', album: 'Disco', year: '2026', track: 3 });
  const read = async (o, l) => wav.subarray(o, o + l);
  const tags = await readAudioTags(read, wav.length);
  assert.equal(tags.title, 'Canción Ñ');
  assert.equal(tags.artist, 'Artista X');
  assert.equal(tags.album, 'Disco');
  assert.equal(tags.track, 3);
  assert.ok(Math.abs((await audioDuration(read, wav.length)) - 1) < 0.01);
  // 3 canciones de 30 min con CDs de 80 min: 2 en el primero, 1 en el segundo.
  const items = [1, 2, 3].map((n) => ({ title: `T${n}`, duration: 1800 }));
  const discs = layoutDiscs(items, { limitSec: 4800, gapSec: 2 });
  assert.deepEqual(discs.map((d) => d.items.length), [2, 1]);
  assert.equal(discs[0].total, 3602);
  const one = layoutDiscs(items, { limitSec: 4800, gapSec: 2, split: false });
  assert.deepEqual(one[0].items.map((i) => i.over), [false, false, true]);
  assert.deepEqual(wavNames([{ title: 'Uno' }, { title: 'uno' }, { title: 'A/B' }]), ['Uno.wav', 'uno (2).wav', 'A B.wav']);
  assert.deepEqual(wavNames([{ title: 'Uno' }], true), ['01 - Uno.wav']);
  assert.ok(m3u([{ title: 'Uno', artist: 'X', duration: 61 }]).includes('#EXTINF:61,X - Uno'));
});

test('herramientas para canciones descargadas', async () => {
  const { SONG_TOOLS } = await import('../src/shared/audio-cd.js');
  assert.equal(SONG_TOOLS.clean({ title: 'Canción Bonita (Official Music Video) [HD]' }).title, 'Canción Bonita');
  const split = (file) => SONG_TOOLS.split({ title: '', artist: '', file });
  assert.deepEqual(split('01 - Amanecer.wav'), { artist: '', title: '' }); // el número no es el artista
  assert.deepEqual(split('01 - Artista X - Amanecer.wav'), { artist: 'Artista X', title: 'Amanecer' });
  assert.deepEqual(split('02 Artista X - Amanecer.wav'), { artist: 'Artista X', title: 'Amanecer' });
  assert.deepEqual(split('50 Artistas - Amanecer.wav'), { artist: '50 Artistas', title: 'Amanecer' });
  assert.equal(SONG_TOOLS.fromFile({ file: '01 - Amanecer.wav' }).title, 'Amanecer');
  assert.equal(SONG_TOOLS.fromFile({ file: '03 Verano Eterno.wav' }).title, 'Verano Eterno');
  assert.equal(SONG_TOOLS.clean({ title: 'Otra (Videoclip Oficial) | Canal Música' }).title, 'Otra');
  assert.equal(SONG_TOOLS.clean({ title: 'Tema (Remix) (Letra)' }).title, 'Tema (Remix)');
  assert.deepEqual(SONG_TOOLS.split({ title: 'Grupo Inventado - Mi Canción (Audio)' }), { artist: 'Grupo Inventado', title: 'Mi Canción' });
  assert.deepEqual(SONG_TOOLS.split({ title: 'Solo', artist: '', file: '03 - Grupo - Tema_Uno.mp3' }), { artist: 'Grupo', title: 'Tema Uno' });
  assert.equal(SONG_TOOLS.cleanArtist({ artist: 'Artista de Ejemplo - Topic' }).artist, 'Artista de Ejemplo');
  assert.equal(SONG_TOOLS.cleanArtist({ artist: 'ArtistaVEVO' }).artist, 'Artista');
});

test('etiquetas de M4A, OGG, Opus y género', async () => {
  const fs = await import('node:fs');
  const { readAudioTags } = await import('../src/shared/audio-tags.js');
  for (const f of ['tono.flac', 'tono-cbr.mp3', 'tono.m4a', 'tono.ogg', 'tono.opus']) {
    const buf = fs.readFileSync(new URL(`./fixtures/${f}`, import.meta.url));
    const t = await readAudioTags(async (o, l) => new Uint8Array(buf.subarray(o, o + l)), buf.length);
    assert.equal(t.title, `Título ${f}`, f);
    assert.equal(t.artist, 'Artista Ñ', f);
    assert.equal(t.albumArtist, 'Varios', f);
    assert.equal(t.genre, 'Rock', f);
    assert.equal(t.track, 4, f);
  }
});

test('nombres de archivo con cualquier carácter', async () => {
  const { wavNames } = await import('../src/shared/audio-cd.js');
  assert.deepEqual(wavNames([{ title: 'Ćaćak: Ñu?' }]), ['Ćaćak Ñu.wav']);
  assert.deepEqual(wavNames([{ title: 'Uno', artist: 'Grupo' }], false, true), ['Grupo - Uno.wav']);
});

test('ZIP sin compresión que se puede abrir', async () => {
  const { zipParts, crc32 } = await import('../src/shared/zip.js');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const data = new Uint8Array([1, 2, 3]);
  const zip = Buffer.concat(zipParts([{ name: 'CD 1/Canción.wav', data }, { name: 'b.m3u8', data: new Uint8Array(0) }]));
  // Fin del ZIP: número de entradas y directorio central.
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  assert.equal(zip.readUInt16LE(end + 10), 2);
  let p = zip.readUInt32LE(end + 16);
  const names = [];
  for (let i = 0; i < 2; i += 1) {
    assert.equal(zip.readUInt32LE(p), 0x02014b50);
    const len = zip.readUInt16LE(p + 28);
    names.push(zip.subarray(p + 46, p + 46 + len).toString('utf8'));
    const local = zip.readUInt32LE(p + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    assert.equal(zip.readUInt32LE(p + 16), zip.readUInt32LE(local + 14)); // mismo CRC
    p += 46 + len;
  }
  assert.deepEqual(names, ['CD 1/Canción.wav', 'b.m3u8']);
  assert.equal(zip.readUInt32LE(14), crc32(data)); // CRC de la primera entrada
});

test('AIFF sin comprimir', async () => {
  const fs = await import('node:fs');
  const { decodeAiff } = await import('../src/shared/audio-cd.js');
  const r = decodeAiff(new Uint8Array(fs.readFileSync(new URL('./fixtures/tono.aiff', import.meta.url))));
  assert.equal(r.rate, 22050);
  assert.equal(r.channels.length, 1);
  assert.equal(r.channels[0].length, 33075);
  assert.ok(Math.max(...r.channels[0].slice(0, 2000)) > 0.05);
});

test('hoja de 3 CD: medidas nuevas y corrección de la guardada', async () => {
  const { defaultSheetConfig, normalizeSheetConfig } = await import('../src/shared/disc-label.js');
  const d = defaultSheetConfig('a4-3');
  assert.deepEqual(d.slots, [{ x: 146, y: 64 }, { x: 64, y: 148.5 }, { x: 146, y: 233 }]);
  assert.equal(d.hole, 15);
  const old = { ...d, slots: [{ x: 60.5, y: 70.5 }, { x: 149.5, y: 148.5 }, { x: 60.5, y: 226.5 }], hole: 41, used: [0], selected: [1], rotated: true };
  const fixed = normalizeSheetConfig(old);
  assert.deepEqual(fixed.slots, d.slots);
  assert.equal(fixed.hole, 15);
  assert.deepEqual(fixed.used, []);
  assert.equal(fixed.rotated, false);
  // Unas medidas cambiadas a mano no se tocan.
  const mine = normalizeSheetConfig({ ...d, slots: [{ x: 60, y: 70 }, { x: 150, y: 150 }, { x: 60, y: 230 }], hole: 20 });
  assert.equal(mine.slots[0].x, 60);
  assert.equal(mine.hole, 20);
});

test('pegatina: marco con valores por defecto y en los estilos', async () => {
  const { normalizeLabel, applyLabelPreset, defaultLabel } = await import('../src/shared/label-model.js');
  const old = normalizeLabel({ v: 2, background: 'color', texts: [] });
  assert.equal(old.frame.show, false);
  assert.equal(old.frame.width, 5);
  const m = applyLabelPreset(defaultLabel(), 'marco-blanco');
  assert.equal(m.frame.show, true);
  assert.equal(m.frame.color, '#FFFFFF');
  assert.ok(m.frame.line > 0 && m.frame.inner > 0);
});
