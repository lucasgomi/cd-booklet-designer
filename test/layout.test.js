import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, normalizeState, setTemplate, LAYOUT } from '../src/shared/model.js';
import { shareDesign } from '../src/shared/collection.js';
import { settleText } from '../src/shared/text-on.js';
import { contrastRatio } from '../src/shared/palette.js';

test('un proyecto guardado sin «layout» se sigue pintando con las reglas de antes', () => {
  const old = defaultState();
  delete old.layout;
  assert.equal(normalizeState(old).layout, 1);
  assert.equal(normalizeState({ ...old, layout: 1 }).layout, 1);
  assert.equal(normalizeState({ ...old, layout: 'x' }).layout, 1);
  assert.equal(normalizeState(defaultState()).layout, LAYOUT);
});

test('elegir otra plantilla pasa a las reglas de ahora; elegir la misma, no', () => {
  const s = { ...defaultState(), layout: 1 };
  setTemplate(s, s.templateId);
  assert.equal(s.layout, 1);
  setTemplate(s, 'movida');
  assert.equal(s.layout, LAYOUT);
  assert.equal(s.templateId, 'movida');
});

test('llevar el diseño a los otros discos de la colección lleva también sus reglas', () => {
  const to = { ...defaultState(), layout: 1 };
  assert.equal(shareDesign(defaultState(), to).layout, LAYOUT);
});

test('settleText no toca lo que ya se lee y arregla lo que no', () => {
  const ok = { labelColor: '#FFFFFF', bgColor: '#FFFFFF', inkColor: '#111111', textColor: '#111111' };
  assert.deepEqual(settleText('cassette', ok), ok);
  const bad = settleText('cassette', { ...ok, inkColor: '#FFFFFF' });
  assert.ok(contrastRatio(bad.inkColor, bad.labelColor) >= 4.5);
  assert.deepEqual(settleText('no-existe', { a: '#123456' }), { a: '#123456' });
  const duo = settleText('f-duotono', { dark: '#FFEEDD', light: '#201010', bg: '#FFFFFF', ink: '#111111', accent: '#111111' });
  assert.equal(duo.dark, '#201010');
});
