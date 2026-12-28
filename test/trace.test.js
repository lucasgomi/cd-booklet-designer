import test from 'node:test';
import assert from 'node:assert/strict';
import { traceShape, traceContours, cleanPath, clipOf, areaOf } from '../src/shared/trace.js';
import { shapeSvg } from '../src/shared/shapes.js';
import { normalizeLayer } from '../src/shared/layers.js';

const paint = (w, h, on) => Uint8Array.from({ length: w * h }, (_, i) => (on(i % w, Math.floor(i / w)) ? 255 : 0));
const areaOfPath = (d) => d.split('Z').filter(Boolean).reduce((s, l) => s + areaOf(l.slice(1).split('L').map((p) => p.split(' ').map(Number))), 0);

test('un cuadrado sale con cuatro esquinas y su caja', () => {
  const r = traceShape(paint(60, 40, (x, y) => x >= 10 && x < 50 && y >= 5 && y < 35), 60, 40);
  assert.ok(Math.abs(r.box.w - 40) < 0.1 && Math.abs(r.box.h - 30) < 0.1 && Math.abs(r.box.x - 10) < 0.1);
  assert.ok(Math.abs(Math.abs(areaOfPath(r.d)) - 10000) < 60);
});

test('los huecos restan y dos manchas sueltas siguen siendo una sola forma', () => {
  const ring = traceShape(paint(100, 100, (x, y) => { const q = Math.hypot(x - 49.5, y - 49.5); return q < 45 && q > 20; }), 100, 100);
  assert.equal(ring.d.split('Z').length - 1, 2);
  assert.ok(Math.abs(Math.abs(areaOfPath(ring.d)) / 10000 - (Math.PI / 4) * (1 - (20 / 45) ** 2)) < 0.02);
  assert.equal(traceContours(paint(50, 20, (x, y) => (x < 15 || x > 30) && y > 3), 50, 20).length, 2);
});

test('nada, o demasiado ruido, no es una forma', () => {
  assert.equal(traceShape(paint(50, 50, () => false), 50, 50), null);
  let s = 7;
  assert.equal(traceShape(paint(400, 400, () => { s = (s * 16807) % 2147483647; return s % 3 === 0; }), 400, 400), null);
});

test('un trazado que viene en un proyecto sólo puede llevar números', () => {
  const d = 'M0 0L100 0L50 100Z';
  assert.equal(cleanPath(d), d);
  for (const bad of ['M0 0"/><script>', 'M0 0L1 1Z" onload="x', 'url(#a)', '', null, 'M0 0C1 1 2 2 3 3Z']) assert.equal(cleanPath(bad), '');
  assert.equal(normalizeLayer({ type: 'shape', shape: 'custom', d: '<b>' }), null);
  assert.equal(normalizeLayer({ type: 'image', mask: '"><i>', maskId: 'x' }).mask, '');
  assert.equal(normalizeLayer({ type: 'image', mask: d, maskId: 'custom' }).mask, d);
  assert.match(clipOf(`${d}M10 10L20 10L15 20Z`), /^polygon\(evenodd, 0% 0%, .*0% 0%\)$/);
});

test('las muestras de la biblioteca toman el color del texto', () => {
  assert.match(shapeSvg('star5', { fill: 'currentColor' }), /fill="currentColor"/);
  assert.match(shapeSvg('star5', { fill: 'url(#x)' }), /fill="none"/);
});
