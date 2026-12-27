import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, TEMPLATE_COUNT, FEATURED, getTemplate, familyOf, onePerFamily } from '../src/shared/templates/index.js';

test('las destacadas existen, no se repiten y no hay dos de la misma familia', () => {
  assert.equal(new Set(FEATURED).size, FEATURED.length);
  for (const id of FEATURED) assert.ok(getTemplate(id), id);
  assert.equal(onePerFamily(FEATURED.map(getTemplate)).length, FEATURED.length);
});

test('una familia enseña una tarjeta: la que está en uso o la principal', () => {
  const f = familyOf(getTemplate('naif'));
  assert.equal(f.members.length, 6);
  assert.equal(TEMPLATE_COUNT, TEMPLATES.length - 5);
  const shown = (current) => onePerFamily(TEMPLATES, current).filter((t) => t.family).map((t) => t.id);
  assert.deepEqual(shown('jazz'), ['arbol-rojo']);
  assert.deepEqual(shown('naif'), ['naif']);
  assert.equal(familyOf(getTemplate('ley-latina')), null);
});
