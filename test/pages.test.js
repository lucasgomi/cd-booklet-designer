import test from 'node:test';
import assert from 'node:assert/strict';
import { imposition, spreads, listPage, panelForPage, pageForPanel, isMultipage } from '../src/shared/pages.js';
import { normalizeState, sheetWidth } from '../src/shared/model.js';

test('imposición a caballete de 8 páginas', () => {
  assert.deepEqual(imposition(8).map((s) => s.pages), [[8, 1], [2, 7], [6, 3], [4, 5]]);
  // Cada página sale una vez y cada cara suma N+1.
  for (const n of [4, 8, 12, 16]) {
    const all = imposition(n).flatMap((s) => s.pages).sort((a, b) => a - b);
    assert.deepEqual(all, Array.from({ length: n }, (_, i) => i + 1));
    for (const s of imposition(n)) assert.equal(s.pages[0] + s.pages[1], n + 1);
  }
  assert.deepEqual(imposition(6), []);
});

test('pliegos, página de la lista y paneles', () => {
  const s = normalizeState({ booklet: { enabled: true, pages: 8, listPage: 5 } });
  assert.ok(isMultipage(s));
  assert.deepEqual(spreads(s), [[1], [2, 3], [4, 5], [6, 7], [8]]);
  assert.equal(listPage(s), 5);
  assert.equal(panelForPage(s, 1), 'cover');
  assert.equal(panelForPage(s, 5), 'list');
  assert.equal(panelForPage(s, 6), 'p6');
  assert.equal(pageForPanel(s, 'p6'), 6);
  assert.equal(sheetWidth(s, [2, 3]), 240);
  assert.equal(sheetWidth(s, [1]), 120);
});

test('los proyectos de antes siguen con su hoja de siempre', () => {
  const s = normalizeState({ booklet: { enabled: true } });
  assert.ok(!isMultipage(s));
  assert.equal(sheetWidth(s), 240);
  assert.equal(listPage(normalizeState({ booklet: { enabled: true, pages: 4, listPage: 9 } })), 4);
});
