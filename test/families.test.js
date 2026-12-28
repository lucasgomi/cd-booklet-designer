import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, templateCategories, ALL_TEMPLATES, REMADE, isRetired, TEMPLATE_COUNT, FEATURED, getTemplate, familyOf, onePerFamily } from '../src/shared/templates/index.js';
import { defaultState, normalizeState, setTemplate, placeholderValues } from '../src/shared/model.js';
import { fillTemplate } from '../src/shared/text.js';

test('las destacadas existen, no se repiten y no hay dos de la misma familia', () => {
  assert.equal(new Set(FEATURED).size, FEATURED.length);
  for (const id of FEATURED) assert.ok(getTemplate(id), id);
  assert.equal(onePerFamily(FEATURED.map(getTemplate)).length, FEATURED.length);
});

test('una familia enseña una tarjeta: la que está en uso o la principal', () => {
  const f = familyOf(getTemplate('carretera-2'));
  assert.equal(f.members.length, 3);
  assert.equal(TEMPLATE_COUNT, TEMPLATES.length - 2);
  const shown = (current) => onePerFamily(TEMPLATES, current).filter((t) => t.family).map((t) => t.id);
  assert.deepEqual(shown('jazz-2'), ['arbol-rojo-2']);
  assert.deepEqual(shown('carretera-2'), ['carretera-2']);
  assert.equal(familyOf(getTemplate('ley-latina-2')), null);
});

test('las retiradas no se ofrecen, pero un proyecto que las usa las conserva', () => {
  const offered = new Set(TEMPLATES.map((t) => t.id));
  const retired = ALL_TEMPLATES.filter((t) => !offered.has(t.id));
  assert.ok(retired.length > 50);
  for (const t of retired) {
    assert.ok(isRetired(t.id), t.id);
    const s = normalizeState({ templateId: t.id, tracks: [{ title: 'Una' }], styles: { [t.id]: { titleFont: 'Lora' } } });
    assert.equal(s.templateId, t.id);
    assert.equal(s.styles[t.id].titleFont, 'Lora');
    assert.equal(familyOf(t), null);
  }
  for (const [old, next] of Object.entries(REMADE)) { assert.ok(isRetired(old) && getTemplate(old), old); assert.ok(offered.has(next), next); }
  for (const id of FEATURED) assert.ok(offered.has(id), id);
  assert.ok(offered.has(defaultState().templateId));
  assert.deepEqual(templateCategories().map((c) => c.name), ['Con letra', 'Con foto', 'Objetos', 'Con dibujo', 'Por género', 'Rock transgresivo']);
});

test('el texto del CD va a juego en los proyectos nuevos y no cambia en los guardados', () => {
  assert.deepEqual(defaultState().label.texts.map((t) => t.auto), [true, true]);
  const saved = defaultState();
  for (const t of saved.label.texts) delete t.auto;
  const s = normalizeState(saved);
  assert.deepEqual(s.label.texts.map((t) => t.auto), [false, false]);
  s.label.texts[1].color = '#FF0000';
  setTemplate(s, 'b-suiza');
  assert.deepEqual(s.label.texts.map((t) => t.auto), [true, false]);
  assert.deepEqual(normalizeState({ disc: {} }).label.texts.map((t) => t.auto), [false, false]);
});

test('con una canción, el pie va en singular', () => {
  const s = defaultState();
  s.tracks = [{ title: 'Sal', duration: 184, group: '' }];
  const v = placeholderValues(s);
  assert.equal(fillTemplate('{pistas} temas · {fecha}', v), '1 tema');
  assert.equal(fillTemplate('{pistas} canciones', v), '1 canción');
  s.tracks.push({ title: 'Mar', duration: 100, group: '' });
  assert.equal(fillTemplate('{pistas} temas', placeholderValues(s)), '2 temas');
  assert.equal(fillTemplate('{pistas} temas', placeholderValues({ ...s, layout: 1, tracks: s.tracks.slice(1) })), '1 temas');
});
