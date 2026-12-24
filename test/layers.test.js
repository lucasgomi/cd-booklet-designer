import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLayer, normalizeLayers, snapMove, distributeLayers, alignLayer, fillPlaceholders } from '../src/shared/layers.js';
import { normalizeState } from '../src/shared/model.js';

test('las capas nuevas y las guardadas se completan', () => {
  const t = makeLayer('text', { text: 'Hola' });
  assert.equal(t.type, 'text');
  assert.ok(t.id && t.w > 0 && t.size > 0);
  const [n] = normalizeLayers([{ type: 'rect', x: '10', w: -3 }, { type: 'nada' }, null]);
  assert.equal(n.x, 10);
  assert.ok(n.w >= 0.5);
  assert.equal(normalizeLayers([{ type: 'nada' }]).length, 0);
});

test('los proyectos antiguos se abren sin capas', () => {
  const s = normalizeState({ tracks: [] });
  assert.deepEqual(s.layers, []);
});

test('los imanes llevan al centro y a los bordes de otras capas', () => {
  const a = makeLayer('rect', { w: 20, h: 10 });
  const r = snapMove(a, 59.4, 30, []);
  assert.equal(r.x, 60);
  assert.deepEqual(r.guides.map((g) => g.axis), ['x']);
  const b = makeLayer('rect', { x: 20, y: 80, w: 10, h: 10 });
  const r2 = snapMove(a, 36, 85.4, [b]);
  assert.equal(r2.x, 35); // borde izquierdo de a (26) con el derecho de b (25)
  assert.equal(r2.y, 85); // centro de a con el borde de abajo de b
  assert.ok(r2.guides.length >= 1);
  const free = snapMove(a, 33, 33, []);
  assert.deepEqual([free.x, free.y], [33, 33]);
});

test('alinear y repartir', () => {
  const l = makeLayer('rect', { w: 20, h: 10 });
  assert.deepEqual(alignLayer(l, 'left'), { x: 10 });
  assert.deepEqual(alignLayer(l, 'bottom'), { y: 115 });
  const ls = [makeLayer('rect', { id: 'a', x: 10 }), makeLayer('rect', { id: 'b', x: 80 }), makeLayer('rect', { id: 'c', x: 30 })];
  const d = distributeLayers(ls, 'x');
  assert.deepEqual([d.a, d.c, d.b], [10, 45, 80]);
});

test('los textos usan los datos del disco', () => {
  assert.equal(fillPlaceholders('{artista} — {titulo} {raro}', { artista: 'A', titulo: 'B' }), 'A — B {raro}');
});
