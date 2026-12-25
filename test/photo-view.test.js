import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeViews, placePhoto, viewAt, zoomAt } from '../src/shared/photo-view.js';
import { normalizeState, defaultState } from '../src/shared/model.js';

const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} ≠ ${b}`);

test('la foto siempre llena el hueco', () => {
  for (const r of [0.4, 1, 2.5]) for (const z of [1, 1.7, 6]) for (const x of [0, 30, 100]) {
    const p = placePhoto({ x, y: 100 - x, z, r }, 120, 26);
    assert.ok(p.left <= 1e-9 && p.top <= 1e-9 && p.left + p.w >= 120 - 1e-9 && p.top + p.h >= 26 - 1e-9);
    near(p.w / p.h, r);
  }
});

test('mover la foto no la saca del hueco', () => {
  const v = { x: 50, y: 50, z: 1, r: 1 };
  assert.deepEqual([viewAt(v, 100, 50, 0, 20).y, viewAt(v, 100, 50, 0, -900).y], [0, 100]);
  assert.equal(viewAt(v, 100, 50, -30, -10).x, 50); // a lo ancho no sobra foto
  near(viewAt(v, 100, 50, 0, -10).y, 20);
});

test('el zoom deja quieto el punto señalado', () => {
  const v = { x: 40, y: 60, z: 1.5, r: 1.6 };
  const spot = (w) => { const p = placePhoto(w, 100, 80); return [(70 - p.left) / p.w, (30 - p.top) / p.h]; };
  const a = spot(v);
  const b = spot(zoomAt(v, 100, 80, 3, 70, 30));
  near(a[0], b[0]); near(a[1], b[1]);
  assert.equal(zoomAt(v, 100, 80, 0.2).z, 1);
});

test('los proyectos sin encuadres se abren igual y los datos raros se limpian', () => {
  const s = defaultState();
  delete s.images.views;
  assert.deepEqual(normalizeState(s).images.views, {});
  assert.deepEqual(normalizeViews({ a: { x: 900, y: 'z', z: 0, r: 2 }, b: 3, c: null }), { a: { x: 100, y: 50, z: 1, r: 2 } });
});
