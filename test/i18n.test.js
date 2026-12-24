import test from 'node:test';
import assert from 'node:assert/strict';
import { DICTS, t } from '../src/renderer/i18n.js';

test('los idiomas no tienen claves que no existan en español', () => {
  for (const id of ['en', 'ca']) {
    for (const k of Object.keys(DICTS[id])) assert.ok(k in DICTS.es, `${id}: ${k}`);
  }
});

test('el inglés y el valenciano traducen casi todo', () => {
  const same = new Set(['app.name', 'status.size']); // iguales en todos
  for (const id of ['en', 'ca']) {
    const missing = Object.keys(DICTS.es).filter((k) => !(k in DICTS[id]) && !same.has(k));
    assert.ok(missing.length <= 4, `${id}: faltan ${missing.join(', ')}`);
  }
});

test('las variables se sustituyen', () => {
  assert.match(t('status.tracks', { n: 3, total: '10:00' }), /3 .* 10:00/);
});
