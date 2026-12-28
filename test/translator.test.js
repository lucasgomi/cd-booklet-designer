import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTranslator } from '../src/shared/i18n/translator.js';
import en from '../src/shared/i18n/en.js';
import ca from '../src/shared/i18n/ca.js';
import { missing, uiTexts, SAME } from '../scripts/ui-texts.js';
import { DICTS } from '../src/renderer/i18n.js';
import fs from 'node:fs';
import { TEMPLATES } from '../src/shared/templates/index.js';

const say = makeTranslator(en);

test('ningún texto de la interfaz se queda sin traducir', () => {
  for (const [id, dict] of [['en', en], ['ca', ca]]) {
    assert.deepEqual(missing(dict).map((x) => `${id} ${x.file}:${x.line} ${x.text}`), []);
  }
});

test('los controles de las plantillas de la galería están traducidos', () => {
  const labels = new Set();
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) if ((k === 'label' || k === 'title') && typeof v === 'string') labels.add(v); else walk(v);
  };
  for (const t of TEMPLATES) { walk(t.controls); walk(t.decorations); labels.add(t.name); labels.add(t.category); }
  // Los formatos de muestra («03:04») se quedan igual.
  const text = [...labels].filter((x) => /\p{L}{3}/u.test(x) && !SAME.has(x));
  for (const [id, dict] of [['en', en], ['ca', ca]]) assert.deepEqual(text.filter((x) => !(x in dict)), [], id);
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
  assert.equal(say('Plantilla «Blanco» aplicada. Ctrl+Z para deshacer.'), 'Template “Blanco” applied. Ctrl+Z to undo.');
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


const slotsOf = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join();

test('los tres diccionarios tienen las mismas claves y ningún texto vacío', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ca).sort());
  for (const id of ['en', 'ca']) {
    assert.deepEqual(Object.keys(DICTS.es).filter((k) => !(k in DICTS[id])), ['app.name'], `faltan en ${id}`); // la marca es igual en todos
    assert.deepEqual(Object.keys(DICTS[id]).filter((k) => !(k in DICTS.es)), [], `sobran en ${id}`);
    for (const [k, v] of Object.entries(DICTS[id])) {
      assert.ok(v.trim(), `${id} ${k}`);
      assert.equal(slotsOf(v), slotsOf(DICTS.es[k]), `variables de ${k} en ${id}`);
    }
  }
});

test('un hueco sólo se pierde al traducir si es una terminación del español', () => {
  // «{0} canci{1}», «sobresale{1}»… van pegados a la palabra: el plural lo pone [singular|plural].
  for (const [id, dict] of [['en', en], ['ca', ca]]) {
    for (const [es, to] of Object.entries(dict)) {
      for (const [, glued, slot] of es.matchAll(/(\p{L}?)(\{\d+\})/gu)) assert.ok(to.includes(slot) || glued, `${id} «${es}» pierde ${slot}`);
    }
  }
});

test('las claves del armazón se usan y el HTML lleva el mismo texto que el diccionario', () => {
  const files = fs.readdirSync(new URL('../src/renderer', import.meta.url), { recursive: true }).filter((f) => /\.(js|html)$/.test(f) && !/i18n/.test(f));
  const src = files.map((f) => fs.readFileSync(new URL(`../src/renderer/${f}`, import.meta.url), 'utf8')).join('\n');
  const built = /^(ws|tool|theme|sel)\./; // t(`ws.${id}`)
  assert.deepEqual(Object.keys(DICTS.es).filter((k) => k !== 'app.name' && !built.test(k) && !src.includes(k)), []);
  const html = fs.readFileSync(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  for (const [, key, text] of html.matchAll(/data-i18n="([^"]+)"[^>]*>([^<]*)</g)) assert.equal(text, DICTS.es[key], key);
});

test('el vocabulario es el de LANGUAGE-GUIDE.md', () => {
  // Sólo lo que está mal en cualquier frase: lo que depende del contexto se revisa a mano.
  const word = (list) => new RegExp(`(?<!\\p{L})(${list})(?!\\p{L})`, 'iu');
  const rules = {
    es: word('sólo|libritos?|folios?|la app|ordenador|pincha|del tirón|prueba de las X|bandeja de atrás|cajón de delante|hojas? de pegatinas|no se pudo|guíame|sorpréndeme|CDs'),
    en: /\d %|\blicense|\b[Cc]olors?\b|\b[Cc]enter\b|[«»]/,
    ca: word('arxius?|app|ordinador|aquest[a-z]*|aquí|fulls? d’etiquetes|cercar|enganxar?'),
  };
  const texts = { es: [...uiTexts().map((x) => x.text), ...Object.values(DICTS.es)], en: [...Object.values(en), ...Object.values(DICTS.en)], ca: [...Object.values(ca), ...Object.values(DICTS.ca)] };
  for (const [id, re] of Object.entries(rules)) assert.deepEqual(texts[id].filter((t) => re.test(t) && !/https?:|Mozilla/.test(t)), [], id);
});

test('un aviso de varias frases se traduce entero, también con dos puntos o con «de»', () => {
  const t = makeTranslator(en);
  assert.equal(t('CD grabado: 3 canciones. Verificación correcta: el índice del CD contiene todas las pistas con su duración. Ya puedes retirarlo.'),
    'CD burned: 3 songs. Verification passed: the CD’s index contains all the tracks with their length. You can now remove it.');
  assert.equal(t('La grabación ha fallado. Código de error de Windows: 0xC0AA0300. Canciones grabadas: 1.'), 'Burning failed. Windows error code: 0xC0AA0300. Songs burned: 1.');
  // Una explicación de varias frases pegada a otra: es un solo texto del diccionario.
  const note = t('Grabación pista a pista, con 2 segundos de pausa entre canciones. Esta grabación no incluye CD-Text (los títulos que muestran algunos reproductores). Para incluirlo, guarda la imagen BIN + CUE. No utilices la grabadora ni apagues el equipo durante la grabación.');
  assert.match(note, /^Track-by-track burning, with a 2-second gap between songs\. This recording does not include CD-Text/);
  assert.doesNotMatch(note, /grabaci|utilices/);
});
