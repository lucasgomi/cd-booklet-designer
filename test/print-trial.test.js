// La prueba de las X contra impresoras de mentira: las cuatro posibles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { firstWay, nextWay, wayResult, xSpots, xPlace, xColor, looksSameTurned, X_SIZE, X_STROKE } from '../src/shared/print-trial.js';
import { effectiveSheet, normalizePrinter, isCalibrated, FEEDS } from '../src/shared/printers.js';
import { LABEL_SHEETS, defaultSheetConfig } from '../src/shared/disc-label.js';
import { codeSpot } from '../src/print/pages.js';

/** Dónde cae la X en la hoja, mirando las pegatinas con ARRIBA arriba. */
function printX({ inkUp, topLeads }, way) {
  if (way.visible !== inkUp) return 'back';
  const edge = topLeads ? way.lead : way.lead === 'top' ? 'bottom' : 'top';
  return edge === 'top' ? 'ok' : 'end';
}

test('prueba de las X: acierta con cualquier impresora en tres intentos como mucho', () => {
  for (const feed of FEEDS) {
    // Un cajón de delante sólo imprime la cara de abajo.
    for (const inkUp of feed === 'front' ? [false] : [true, false]) {
      for (const topLeads of [true, false]) {
        let way = firstWay(feed);
        let n = 1;
        for (let where = printX({ inkUp, topLeads }, way); where !== 'ok'; where = printX({ inkUp, topLeads }, way)) { way = nextWay(way, where, feed); n += 1; assert.ok(n <= 3); }
        const r = wayResult(way);
        const p = normalizePrinter({ feed, ...r.printer });
        assert.ok(isCalibrated(p));
        assert.equal(p.face, inkUp ? 'up' : 'down');
        // La hoja se manda como se mandó la X que cayó bien: sin girar.
        assert.equal(effectiveSheet({ rotated: r.rotated }, p).rotated, false);
        // Y si otra hoja se mete al contrario, la app lo compensa.
        assert.equal(effectiveSheet({ rotated: !r.rotated }, p).rotated, true);
      }
    }
  }
});

test('cajón de delante: las pegatinas van siempre hacia abajo', () => {
  assert.equal(firstWay('front').visible, false);
  for (const lead of ['top', 'bottom']) for (const where of ['end', 'back']) assert.equal(nextWay({ visible: false, lead }, where, 'front').visible, false);
  assert.equal(nextWay({ visible: true, lead: 'top' }, 'back', 'rear').visible, false);
  // También los perfiles guardados antes con la cara equivocada.
  assert.equal(normalizePrinter({ feed: 'front', face: 'up', arrow: 'first' }).face, 'down');
});

test('prueba de las X: nunca toca un CD, ni con la hoja girada, ni las X se pisan', () => {
  const half = (X_SIZE + X_STROKE) / 2;
  for (const s of LABEL_SHEETS) {
    const cfg = defaultSheetConfig(s.id);
    const spots = xSpots(cfg);
    // Con dos basta: el tercer intento ya cae en otra esquina que el primero.
    assert.ok(spots.length >= 2, `${s.id}: ${spots.length} sitios`);
    for (const [i, a] of spots.entries()) {
      // Muestreo de todo el cuadrado de la X, derecha y girada 180°.
      for (let dx = -half; dx <= half; dx += half / 4) {
        for (let dy = -half; dy <= half; dy += half / 4) {
          for (const [x, y] of [[a.x + dx, a.y + dy], [cfg.page.w - a.x - dx, cfg.page.h - a.y - dy]]) {
            assert.ok(x > 5 && y > 5 && x < cfg.page.w - 5 && y < cfg.page.h - 5, `${s.id}: se sale`);
            for (const o of cfg.slots) assert.ok(Math.hypot(x - o.x, y - o.y) > cfg.diameter / 2 + 1, `${s.id}: toca un CD`);
          }
        }
      }
      for (const b of spots.slice(i + 1)) assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) > X_SIZE + X_STROKE);
    }
    // El código de la hoja no cae encima de ninguna X.
    const c = codeSpot(cfg);
    assert.ok(c && spots.every((a) => a.y + half < c.y || a.x - half > c.x + 36), `${s.id}: el código pisa una X`);
  }
  assert.equal(xPlace(0, { ...defaultSheetConfig('a4-3'), slots: [{ x: 20, y: 20 }, { x: 190, y: 20 }] }), null);
  for (let n = 0; n < 4; n += 1) assert.notEqual(xColor(n).id, xColor(n + 1).id);
});

test('prueba de las X: qué hojas se ven igual giradas', () => {
  const same = Object.fromEntries(LABEL_SHEETS.map((s) => [s.id, looksSameTurned(defaultSheetConfig(s.id))]));
  assert.deepEqual(same, { 'a4-3': false, 'a4-2': true, 'a4-1': true, 'letter-2': true });
});

test('cajón de delante: si la X sale por detrás dos veces seguidas, esa impresora es distinta', () => {
  let way = firstWay('front');
  way = nextWay(way, 'back', 'front', 1); // la primera: hoja mal puesta o doble cara
  assert.equal(way.visible, false);
  way = nextWay(way, 'back', 'front', 2);
  assert.equal(way.visible, true);
  const p = normalizePrinter({ feed: 'front', ...wayResult(way).printer, checked: true });
  assert.equal(p.face, 'up'); // comprobado con la prueba: se respeta
});
