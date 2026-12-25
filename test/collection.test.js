import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCollection, nextDisc, discOrder, newDisc, shareDesign } from '../src/shared/collection.js';
import { defaultState, normalizeState, placeholderValues } from '../src/shared/model.js';
import { readProjectFile } from '../src/shared/project-file.js';
import { readOthers } from '../src/print/others.js';

const disc = (n) => {
  const s = defaultState();
  Object.assign(s.disc, { artist: 'Artista de Ejemplo', title: 'Grandes Éxitos', discNumber: String(n) });
  s.collection = { id: 'c_1', name: 'La caja', discs: 3 };
  s.tracks = [{ id: `t${n}`, title: `Canción ${n}`, shortTitle: '', duration: 60, group: '' }];
  return s;
};

test('colección: lo que venga mal no pasa', () => {
  assert.equal(normalizeCollection(null), null);
  assert.equal(normalizeCollection({ id: '../x' }), null);
  assert.deepEqual(normalizeCollection({ id: 'c_1', discs: 'x' }), { id: 'c_1', name: '', discs: 1 });
  assert.equal(normalizeState({}).collection, null, 'proyectos de antes');
  const file = readProjectFile(JSON.stringify({ format: 'cdbook', version: 1, state: { collection: [1] } }));
  if (file.ok) assert.equal(file.state.collection, null);
});

test('numeración y orden', () => {
  assert.equal(nextDisc(['1', '2']), 3);
  assert.equal(nextDisc(['', 'CD 4']), 5);
  assert.equal(nextDisc([]), 1);
  assert.ok(discOrder('10') > discOrder('02'));
  assert.equal(discOrder(''), Infinity);
});

test('campos {coleccion}, {disco} y {discos}', () => {
  const v = placeholderValues(disc(2));
  assert.deepEqual([v.coleccion, v.disco, v.discos], ['La caja', '2', '3']);
  assert.equal(placeholderValues(defaultState()).discos, '');
});

test('disco nuevo: mismo diseño, sin canciones y sin tocar el original', () => {
  const a = disc(1);
  const b = newDisc(a, 2, 4);
  assert.deepEqual([b.tracks.length, b.disc.discNumber, b.collection.discs, b.disc.title], [0, '2', 4, 'Grandes Éxitos']);
  assert.deepEqual([a.tracks.length, a.collection.discs], [1, 3]);
});

test('llevar el diseño a otro: ni canciones, ni datos, ni lomo escrito', () => {
  const a = disc(1);
  const b = disc(2);
  a.templateId = 'jazz'; a.styles.jazz = { x: 1 }; a.images.cover = 'fotoA'; a.label.image = 'fotoA'; a.tray.spineBg = '#112233';
  a.layers = [{ id: 'l1', type: 'text' }];
  b.images.cover = 'fotoB'; b.label.image = 'fotoB'; b.tray.spineText = 'Mi lomo';
  const all = shareDesign(a, b);
  assert.deepEqual([all.templateId, all.images.cover, all.layers.length, all.disc.discNumber, all.tracks[0].title, all.tray.spineText, all.tray.spineBg],
    ['jazz', 'fotoA', 1, '2', 'Canción 2', 'Mi lomo', '#112233']);
  const some = shareDesign(a, b, { photos: false, layers: false });
  assert.deepEqual([some.images.cover, some.label.image, some.layers.length], ['fotoB', 'fotoB', 0]);
  all.styles.jazz.x = 2;
  assert.equal(a.styles.jazz.x, 1, 'son copias');
});

test('pegatinas de varios discos: sólo entran trabajos válidos', () => {
  const got = readOthers({ others: [{ slot: 1, state: disc(2) }, { slot: 'x', state: {} }, null, { slot: 2 }] });
  assert.equal(got.length, 1);
  assert.equal(got[0].state.disc.discNumber, '2');
  assert.deepEqual(readOthers({}), []);
});
