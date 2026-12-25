// Orientación del papel: recorre todas las combinaciones de
// docs/rediseno/orientacion-papel.md con un modelo físico de la impresora.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEDS, normalizePrinter, normalizePrinters, isCalibrated, effectiveSheet, feedOrientation, correctOffsets } from '../src/shared/printers.js';

// Tabla del documento: cara, flecha, hoja girada → ¿página girada?
const TABLE = [
  ['up', 'first', false, false], ['up', 'first', true, true], ['up', 'last', false, true], ['up', 'last', true, false],
  ['down', 'first', false, false], ['down', 'first', true, true], ['down', 'last', false, true], ['down', 'last', true, false],
];

/**
 * Impresora de mentira: dice en qué borde de la HOJA cae la parte de arriba de
 * la página. `arrow` es el borde que recibe la parte de arriba de la página.
 */
function edgeOfPageTop({ arrow, sheetRotated }) {
  const first = sheetRotated ? 'bottom' : 'top';
  const last = first === 'top' ? 'bottom' : 'top';
  return arrow === 'first' ? first : last;
}

test('orientación: todas las combinaciones imprimen la pegatina 1 junto a ARRIBA', () => {
  for (const feed of FEEDS) {
    for (const [face, arrow, rotated, expected] of TABLE) {
      if (feed === 'front' && face === 'up') continue; // no existe: el cajón imprime la cara de abajo
      const p = normalizePrinter({ feed, face, arrow });
      assert.ok(isCalibrated(p));
      const page = effectiveSheet({ rotated, selected: [0] }, p);
      const name = `${feed} ${face} ${arrow} ${rotated}`;
      assert.equal(page.rotated, expected, name);
      // Si la página va girada, lo que toca ARRIBA es su parte de abajo.
      const edge = edgeOfPageTop({ arrow, sheetRotated: rotated });
      assert.equal(page.rotated ? (edge === 'top' ? 'bottom' : 'top') : edge, 'top', name);
      const o = feedOrientation({ rotated }, p);
      assert.deepEqual(o, { known: true, stickersVisible: face === 'up', leadingEdge: rotated ? 'bottom' : 'top' }, name);
    }
  }
});

test('orientación: sin calibrar no se inventa la cara', () => {
  const p = normalizePrinter({ feed: 'rear' });
  assert.equal(isCalibrated(p), false);
  assert.equal(feedOrientation({ rotated: false }, p).stickersVisible, null);
  assert.equal(effectiveSheet({ rotated: false }, p).rotated, false);
});

test('ajuste fino: corregir lo medido deja la impresión en su sitio', () => {
  // La impresora desvía lo impreso (ex, ey) sobre el papel que sale. Con la
  // página girada, quien mira la hoja con la flecha arriba ve lo contrario.
  for (const rotated of [false, true]) {
    const error = { x: 1.4, y: -0.8 };
    const k = rotated ? -1 : 1;
    const p = normalizePrinter({ offsetX: 0.5, offsetY: 0.2 });
    const seen = { x: k * (error.x + p.offsetX), y: k * (error.y + p.offsetY) };
    const fixed = correctOffsets(p, seen.x, seen.y, rotated);
    assert.ok(Math.abs(error.x + fixed.offsetX) < 0.011 && Math.abs(error.y + fixed.offsetY) < 0.011, `girada: ${rotated}`);
  }
  assert.equal(correctOffsets(normalizePrinter({}), 99, 0).offsetX, -10);
});

test('perfiles: siempre queda uno y los valores raros se limpian', () => {
  const none = normalizePrinters(null);
  assert.equal(none.list.length, 1);
  assert.equal(none.current, none.list[0].id);
  const odd = normalizePrinter({ feed: 'abajo', face: 'x', arrow: 1, offsetX: 'a', name: '' });
  assert.deepEqual([odd.feed, odd.face, odd.arrow, odd.offsetX, odd.name], ['', '', '', 0, 'Mi impresora']);
  const two = normalizePrinters({ current: 'b', list: [{ id: 'a' }, { id: 'b' }] });
  assert.equal(two.current, 'b');
});
