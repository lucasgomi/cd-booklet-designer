import test from 'node:test';
import assert from 'node:assert/strict';
import { blocking, checkContrast, checkLayers, checkPaper, checkSheet, sortChecks } from '../src/shared/preflight.js';
import { hasScale, normalizePrinter, scaleFrom } from '../src/shared/printers.js';
import { LABEL_SHEETS, defaultSheetConfig } from '../src/shared/disc-label.js';
import { defaultState } from '../src/shared/model.js';
import { makeLayer } from '../src/shared/layers.js';

test('los formatos de la app se pueden imprimir', () => {
  for (const s of LABEL_SHEETS) assert.equal(blocking(checkSheet(defaultSheetConfig(s.id))), null, s.id);
});

test('no deja imprimir sin elegir, encima de una usada ni con medidas imposibles', () => {
  const s = defaultSheetConfig('a4-3');
  assert.match(blocking(checkSheet({ ...s, selected: [] })).text, /Selecciona/);
  assert.match(blocking(checkSheet({ ...s, selected: [], used: [0, 1, 2] })).text, /no tiene pegatinas libres/);
  assert.match(blocking(checkSheet({ ...s, selected: [1], used: [1] })).text, /pegatina 2 está marcada como usada/);
  assert.match(blocking(checkSheet({ ...s, slots: [{ x: 40, y: 64 }] })).text, /sobresale/);
  assert.match(blocking(checkSheet({ ...s, slots: [{ x: 105, y: 80 }, { x: 105, y: 150 }] })).text, /se superponen/);
});

test('textos junto al corte o cortados', () => {
  const l = (x, extra = {}) => ({ ...makeLayer('text'), name: 'Rótulo', x, y: 60, w: 40, h: 10, ...extra });
  assert.deepEqual(checkLayers([l(60)]), []);
  assert.match(checkLayers([l(22)])[0].text, /a menos de 3 mm/);
  assert.match(checkLayers([l(5)])[0].text, /quedará cortado/);
  assert.deepEqual(checkLayers([l(5, { hidden: true }), { ...l(5), type: 'rect' }]), []);
});

test('contraste, papel y orden', () => {
  assert.deepEqual(checkContrast(defaultState()), []);
  assert.equal(checkPaper({ marks: false, bleed: 0 })[0].level, 'warn');
  assert.equal(checkPaper({ marks: true, bleed: 0 })[0].level, 'info');
  assert.deepEqual(checkPaper({ marks: true, bleed: 3 }), []);
  assert.deepEqual(sortChecks([{ level: 'info' }, { level: 'ok' }, { level: 'stop' }, { level: 'warn' }]).map((c) => c.level), ['stop', 'warn', 'ok', 'info']);
});

test('escala: corrige lo pequeño y avisa si la impresora ajusta al papel', () => {
  assert.deepEqual(scaleFrom(150, 150), { scale: 100 });
  assert.deepEqual(scaleFrom(149, 150), { scale: 100.67 });
  assert.ok(Math.abs((149 / 150) * (scaleFrom(149, 150).scale / 100) - 1) < 1e-4);
  assert.deepEqual(scaleFrom(141, 150), { error: 'fit' });
  assert.deepEqual(scaleFrom(15, 150), { error: 'read' });
  assert.deepEqual(scaleFrom('', 150), { error: 'read' });
  assert.equal(hasScale(normalizePrinter({})), false); // las de antes, sin tocar
  assert.equal(normalizePrinter({ scaleX: 250 }).scaleX, 103);
});
