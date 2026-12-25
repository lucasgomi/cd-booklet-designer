import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAYS, FLIP, LOAD, placer } from '../src/shared/feed-scenes.js';
import { LABEL_SHEETS } from '../src/shared/disc-label.js';

const A43 = LABEL_SHEETS.find((s) => s.id === 'a4-3');
const PHOTOS = [...Object.values(TRAYS), ...FLIP, ...LOAD].filter((s) => s.quad);
const ring = (scene, sheet, slot, back, rotated = false) => {
  const at = placer(scene, { ...sheet, rotated }, back);
  return Array.from({ length: 24 }, (_, i) => at(slot.x + (sheet.diameter / 2) * Math.cos((i * Math.PI) / 12), slot.y + (sheet.diameter / 2) * Math.sin((i * Math.PI) / 12)));
};
const mid = (pts) => [0, 1].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length);
const span = (pts, k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
/** ¿A qué lado del borde a→b queda el punto? (positivo, dentro) */
const side = ([ax, ay], [bx, by], [x, y]) => ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);

test('las pegatinas caen dentro de la hoja en todas las fotos y formatos', () => {
  for (const scene of PHOTOS) {
    for (const sheet of LABEL_SHEETS) for (const rotated of [false, true]) for (const slot of sheet.slots) {
      for (const p of ring(scene, sheet, slot, !!scene.back, rotated)) {
        // La hoja combada se sale un poco por la izquierda de sus esquinas.
        scene.quad.forEach((a, i) => assert.ok(side(a, scene.quad[(i + 1) % 4], p) > -(scene.bow || 0), `${sheet.id} se sale de la hoja`));
      }
    }
  }
});

test('de frente, las pegatinas son redondas también si la hoja no es A4', () => {
  for (const scene of [FLIP[0], FLIP[3]]) for (const sheet of LABEL_SHEETS) {
    const pts = ring(scene, sheet, sheet.slots[0], !!scene.back);
    assert.ok(Math.abs(span(pts, 0) / span(pts, 1) - 1) < 0.02, sheet.id);
  }
});

test('voltear no es girar: la pegatina 1 cambia de lado y sigue arriba', () => {
  const at = (scene, slot, rotated) => mid(ring(scene, A43, A43.slots[slot], !!scene.back, rotated));
  const center = (scene) => mid(scene.quad);
  for (const scene of FLIP) {
    const [x, y] = at(scene, 0);
    assert.equal(x > center(scene)[0], !scene.back);
    assert.ok(y < center(scene)[1]);
    // Girada, la 1 va abajo y al otro lado.
    const [gx, gy] = at(scene, 0, true);
    assert.equal(gx > center(scene)[0], !!scene.back);
    assert.ok(gy > center(scene)[1]);
  }
});

test('la pegatina 1 entra la primera, o la última si la hoja va girada', () => {
  // En el cajón se entra hacia arriba de la foto; en la bandeja de atrás, hacia abajo.
  for (const scene of [...LOAD.filter((s) => s.quad), TRAYS.front]) {
    const y = (slot, rotated) => mid(ring(scene, A43, A43.slots[slot], true, rotated))[1];
    assert.ok(y(0, false) < y(2, false) && y(0, true) > y(2, true));
  }
  const y = (slot, rotated) => mid(ring(TRAYS.rear, A43, A43.slots[slot], false, rotated))[1];
  assert.ok(y(0, false) > y(2, false) && y(0, true) < y(2, true));
});
