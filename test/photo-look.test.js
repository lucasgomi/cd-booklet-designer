import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLook, normalizeLook, normalizeLooks, LOOK_PRESETS } from '../src/shared/photo-look.js';
import { normalizeState } from '../src/shared/model.js';

const one = (rgb, look) => [...applyLook(new Uint8ClampedArray([...rgb, 255]), 1, 1, look)];

test('sin ajustes no cambia ni un píxel', () => {
  assert.equal(normalizeLook({}), null);
  assert.equal(normalizeLook({ dark: '#000000' }), null);
  assert.deepEqual(one([10, 120, 240], {}), [10, 120, 240, 255]);
});
test('cada ajuste hace lo que dice', () => {
  const [r, g] = one([100, 100, 100], { exposure: 1 });
  assert.ok(Math.abs(r - 100 * 2 ** (1 / 2.2)) < 1.5 && r === g, 'un paso de luz es el doble de luz');
  assert.ok(one([100, 100, 100], { light: 50 })[0] > 100);
  assert.deepEqual(one([0, 255, 255], { light: 80 }).slice(0, 2), [0, 255], 'el brillo no quema los extremos');
  assert.ok(one([60, 60, 60], { contrast: 50 })[0] < 60 && one([200, 200, 200], { contrast: 50 })[0] > 200);
  const w = one([128, 128, 128], { warmth: 50 });
  assert.ok(w[0] > 128 && w[2] < 128);
  const s = one([200, 80, 40], { saturation: -100 });
  assert.ok(s[0] === s[1] && s[1] === s[2]);
  const bw = one([200, 80, 40], { tone: 'gray' });
  assert.ok(bw[0] === bw[1] && bw[1] === bw[2]);
  assert.deepEqual(one([0, 0, 0], { tone: 'duo', dark: '#102030', pale: '#ffffff' }).slice(0, 3), [16, 32, 48]);
  assert.equal(one([9, 9, 9], { opacity: 50 })[3], 128);
});
test('desenfocar: conserva la luz media y no mancha los bordes transparentes', () => {
  const n = 40;
  const px = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) { const i = (y * n + x) * 4; if (x < n / 2) px.set([0, 0, 0, 0], i); else px.set([200, 30, 30, 255], i); }
  applyLook(px, n, n, { blur: 100 });
  const mid = (20 * n + 20) * 4;
  assert.ok(px[mid + 3] > 60 && px[mid + 3] < 200, 'borde suave');
  assert.ok(Math.abs(px[mid] - 200) <= 2, 'del mismo color, sin oscurecerse');
});
test('lo que venga del archivo se sanea', () => {
  assert.deepEqual(Object.keys(normalizeLooks({ a: { contrast: 999 }, b: 'x', c: {}, d: { tone: 'url(x)' } })), ['a']);
  assert.equal(normalizeLooks({ a: { contrast: 999 } }).a.contrast, 100);
  assert.deepEqual(normalizeState({}).images.looks, {});
  assert.ok(LOOK_PRESETS.every((p) => p.id === 'none' || normalizeLook(p.look)));
});
