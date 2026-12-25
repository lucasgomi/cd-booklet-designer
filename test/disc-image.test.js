import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balancedBreaks, capacitySec, cueSheet, msf, packOrder, sectorJoiner, trackSec } from '../src/shared/disc-image.js';
import { layoutDiscs } from '../src/shared/audio-cd.js';
import { parseCue } from '../src/shared/tracklist.js';
import { SECTOR } from '../src/shared/disc-burn.js';
import { crc32, zipParts } from '../src/shared/zip.js';

const ramp = (n, from = 0) => Uint8Array.from({ length: n }, (_, i) => (from + i) % 251);

test('sin pausa, las pistas se unen sin perder ni añadir una muestra', () => {
  const lens = [SECTOR * 400 + 1000, SECTOR * 350 + 2000, SECTOR * 310 + 8];
  const whole = ramp(lens.reduce((a, b) => a + b));
  const j = sectorJoiner(0);
  let at = 0;
  const parts = lens.map((n, i) => { const p = j.add(whole.subarray(at, at + n), i === 2); at += n; return p; });
  assert.ok(parts.every((p) => p.length % SECTOR === 0));
  const joined = Buffer.concat(parts);
  assert.deepEqual(joined.subarray(0, whole.length), Buffer.from(whole));
  assert.ok(joined.subarray(whole.length).every((x) => x === 0), 'lo que sobra al final es silencio');
  assert.ok(joined.length - whole.length < SECTOR);
});

test('con pausa cada pista empieza donde le toca, y las cortas llegan a 4 segundos', () => {
  const j = sectorJoiner(2);
  const a = j.add(ramp(SECTOR * 400 + 4));
  const b = j.add(ramp(100, 9), true);
  assert.equal(a.length, SECTOR * 401);
  assert.equal(b[0], 9);
  assert.equal(b.length, SECTOR * 300);
});

test('capacidad y duración en sectores enteros', () => {
  assert.equal(msf(359847), '79:57:72');
  assert.ok(capacitySec(80) < 4800);
  assert.equal(trackSec(1), 4);
  assert.equal(trackSec(10), 10);
  assert.equal(trackSec(10.001), 10 + 1 / 75);
});

test('.cue de un .bin: índices con la pausa dentro, y se vuelve a leer igual', () => {
  const text = cueSheet({ title: 'Álbum "de" ejemplo', artist: 'Artista', year: '2024', file: 'CD.bin', tracks: [{ title: 'Uno', artist: 'A', sectors: 750, gap: 0 }, { title: 'Dos', artist: 'B', sectors: 900, gap: 150 }] });
  assert.match(text, /^\ufeff/);
  assert.match(text, /TRACK 02 AUDIO\r\n    TITLE "Dos"\r\n    PERFORMER "B"\r\n    INDEX 00 00:10:00\r\n    INDEX 01 00:12:00/);
  const cue = parseCue(text);
  assert.equal(cue.title, "Álbum 'de' ejemplo");
  assert.deepEqual(cue.files[0].tracks.map((t) => [t.title, t.start]), [['Uno', 0], ['Dos', 12]]);
});

test('.cue de varios .wav: la pausa va aparte', () => {
  const text = cueSheet({ tracks: [{ title: 'Uno', file: 'Uno.wav', sectors: 750, gap: 0 }, { title: 'Dos', file: 'Dos.wav', sectors: 900, gap: 75 }] });
  assert.match(text, /FILE "Dos.wav" WAVE\r\n  TRACK 02 AUDIO\r\n    TITLE "Dos"\r\n    PREGAP 00:01:00\r\n    INDEX 01 00:00:00/);
  assert.equal(parseCue(text).files.length, 2);
});

test('reparto equilibrado: los mismos discos, más parecidos', () => {
  const lens = [30, 30, 30, 5, 5];
  const o = { limitSec: 91, gapSec: 0 };
  assert.deepEqual(balancedBreaks(lens, o), [2]);
  assert.deepEqual(balancedBreaks([10, 10], o), []);
});

test('ordenar para llenar menos CDs', () => {
  const lens = [50, 60, 50, 40];
  const o = { limitSec: 100, gapSec: 0 };
  const discs = (l) => layoutDiscs(l.map((duration) => ({ duration })), o).length;
  assert.equal(discs(lens), 3);
  const order = packOrder(lens, o);
  assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
  assert.equal(discs(order.map((i) => lens[i])), 2);
});

test('ZIP por trozos: el mismo archivo que de una vez', () => {
  const data = ramp(1000);
  const date = new Date(2024, 0, 1);
  const parts = [data.subarray(0, 300), data.subarray(300)];
  const crc = parts.reduce((c, p) => crc32(p, c), 0);
  assert.equal(crc, crc32(data));
  assert.deepEqual(Buffer.concat(zipParts([{ name: 'a.bin', parts, crc, size: 1000 }], date)), Buffer.concat(zipParts([{ name: 'a.bin', data }], date)));
});
