import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTranslator } from '../src/shared/i18n/translator.js';
import en from '../src/shared/i18n/en.js';
import ca from '../src/shared/i18n/ca.js';
import { missing } from '../scripts/ui-texts.js';

const say = makeTranslator(en);

test('ningún texto de la interfaz se queda sin traducir', () => {
  for (const [id, dict] of [['en', en], ['ca', ca]]) {
    assert.deepEqual(missing(dict).map((x) => `${id} ${x.file}:${x.line} ${x.text}`), []);
  }
});

test('las traducciones sólo usan huecos que existen y marcas bien cerradas', () => {
  for (const dict of [en, ca]) {
    for (const [es, to] of Object.entries(dict)) {
      const slots = new Set(es.match(/\{\w+\}/g) || []);
      for (const s of to.match(/\{\w+\}/g) || []) assert.ok(slots.has(s), `«${es}» → ${s}`);
      assert.equal((to.match(/\*\*/g) || []).length, (es.match(/\*\*/g) || []).length, `negritas: ${es}`);
      assert.ok(to.trim(), es);
    }
  }
});

test('huecos, singular y plural', () => {
  assert.equal(say('Leyendo 1 canción…'), 'Reading 1 song…');
  assert.equal(say('Leyendo 3 canciones…'), 'Reading 3 songs…');
  assert.equal(say('Hay 1 canción que no se lee en este CD: quítalas antes de grabar.'), 'There is 1 unreadable song on this CD: remove it before burning.');
});

test('lo que va entre comillas es del usuario y no se traduce', () => {
  assert.equal(say('Abrir «Luna»'), 'Open “Luna”');
  assert.equal(say('«Blanco» puesta. Ctrl+Z para deshacer.'), '“Blanco” applied. Ctrl+Z to undo.');
});

test('trozos y frases seguidas; lo desconocido se queda igual', () => {
  assert.equal(say('Abierto ahora · hace 5 min · sin archivo'), 'Open now · 5 min ago · no file');
  assert.equal(say('Proyecto guardado. Proyecto guardado.'), 'Project saved. Project saved.');
  assert.equal(say('Texto inventado que nadie ha escrito'), null);
  assert.equal(say('3:45'), null);
});

test('los huecos van numerados: uno con nombre se vería tal cual en pantalla', () => {
  const fields = /\{(artista|titulo|disco|discos|fecha|pistas|total|coleccion)\}/g; // los escribe el usuario
  for (const [lang, dict] of [['en', en], ['ca', ca]]) {
    for (const [k, v] of Object.entries(dict)) assert.doesNotMatch(`${k} ${v}`.replace(fields, ''), /\{[a-z]\w*\}/i, `${lang}: ${k}`);
  }
});
