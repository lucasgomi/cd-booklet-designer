import test from 'node:test';
import assert from 'node:assert/strict';
import { COVER_DESIGNS, BY_TEMPLATE } from '../src/shared/templates/covers.js';
import { DISC_FACES } from '../src/shared/templates/disc-faces.js';
import { ALL_TEMPLATES } from '../src/shared/templates/index.js';
import { normalizeState } from '../src/shared/model.js';

test('cada plantilla tiene portada propia o un diseño asignado que existe', () => {
  const designs = new Set(COVER_DESIGNS.map((c) => c.id));
  assert.equal(designs.size, COVER_DESIGNS.length);
  for (const tpl of ALL_TEMPLATES) {
    if (!tpl.renderCover) assert.ok(designs.has(BY_TEMPLATE[tpl.id]), `${tpl.id} no tiene diseño de portada`);
  }
  for (const id of Object.keys(BY_TEMPLATE)) assert.ok(ALL_TEMPLATES.some((x) => x.id === id), `${id} no es una plantilla`);
});

test('los proyectos con librito de antes conservan su portada', () => {
  assert.equal(normalizeState({ booklet: { enabled: true } }).booklet.coverDesign, 'legacy');
  assert.equal(normalizeState({ booklet: { enabled: true, coverDesign: 'sol' } }).booklet.coverDesign, 'sol');
  assert.equal(normalizeState({}).booklet.coverDesign, '');
});

test('cada diseño de portada tiene su fondo de disco', () => {
  assert.deepEqual(Object.keys(DISC_FACES).sort(), COVER_DESIGNS.map((c) => c.id).sort());
});
