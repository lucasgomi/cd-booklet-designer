import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readProjectFile, repairJson, cleanStyle, assetIds } from '../src/shared/project-file.js';
import { defaultState, FILE_FORMAT, FILE_VERSION } from '../src/shared/model.js';
import { ALL_TEMPLATES } from '../src/shared/templates/index.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
/** Proyecto con de todo un poco. */
const exampleProject = () => {
  const s = defaultState();
  s.templateId = 'terminal';
  s.styles = { terminal: { ...ALL_TEMPLATES.find((t) => t.id === 'terminal').defaults } };
  s.disc.artist = 'Artista «de» \\ "Ejemplo"';
  s.tracks = Array.from({ length: 24 }, (_, i) => ({ id: `t${i}`, title: `Canción {${i}} "viva"`, shortTitle: '', duration: 180 + i, group: '' }));
  s.images.cover = 'c1';
  return { state: s, assets: { c1: PNG } };
};
const file = (state, assets = {}, extra = {}) => JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, state, assets, ...extra });

test('un proyecto normal sale igual que entró', () => {
  const ex = exampleProject();
  const r = readProjectFile(file(ex.state, ex.assets));
  assert.equal(r.ok, true);
  assert.deepEqual([r.repaired, r.newer, r.migrated, r.missing, r.unknownTemplate], [false, false, false, 0, false]);
  const again = readProjectFile(file(r.state, r.assets));
  assert.deepEqual(again.state, r.state);
  assert.deepEqual(r.state.tracks.map((t) => [t.title, t.duration]), ex.state.tracks.map((t) => [t.title, t.duration]));
  assert.deepEqual(r.state.styles[ex.state.templateId], { ...ALL_TEMPLATES.find((t) => t.id === ex.state.templateId).defaults, ...ex.state.styles?.[ex.state.templateId] });
});

test('ningún estilo de la app se pierde al limpiarlo', () => {
  for (const tpl of ALL_TEMPLATES) {
    for (const p of [{ values: tpl.defaults }, ...tpl.presets]) {
      const style = { ...tpl.defaults, ...(p.values || p.style || {}) };
      assert.deepEqual(cleanStyle(tpl.id, style), style, `${tpl.id} · ${p.name}`);
    }
  }
});

test('archivo cortado: se recupera lo que estaba entero, se corte donde se corte', () => {
  const ex = exampleProject();
  const whole = file(ex.state, { ...ex.assets, extra: PNG });
  const inAssets = readProjectFile(whole.slice(0, whole.indexOf('"assets"') + 40));
  assert.equal(inAssets.ok && inAssets.repaired, true);
  assert.equal(inAssets.state.tracks.length, ex.state.tracks.length);
  const start = whole.indexOf('"tracks"') + 200;
  for (let i = start; i < start + 300; i += 1) {
    const r = readProjectFile(whole.slice(0, i));
    assert.equal(r.ok, true, `corte en ${i}`);
    assert.ok(r.state.tracks.length < ex.state.tracks.length);
  }
  for (let i = 1; i < 60; i += 1) assert.doesNotThrow(() => readProjectFile(whole.slice(0, i)));
});

test('reparar JSON no se lía con comillas y llaves dentro de un texto', () => {
  assert.deepEqual(repairJson('{"a":"x}],\\"{","b":[1,2,{"c":3},{"d":"co'), { a: 'x}],"{', b: [1, 2, { c: 3 }, {}] });
  assert.equal(repairJson('hola'), null);
});

test('lo que no es un proyecto se dice claro', () => {
  assert.equal(readProjectFile('').reason, 'empty');
  assert.equal(readProjectFile('\0\0\0\0').reason, 'empty'); // corte de luz en Windows
  assert.equal(readProjectFile('{"hola":1}').reason, 'other');
  assert.equal(readProjectFile('[]').reason, 'other');
  assert.equal(readProjectFile('no soy json').reason, 'damaged');
  assert.equal(readProjectFile('{"format":"cdbook","state":7}').reason, 'damaged');
  assert.equal(readProjectFile(`\uFEFF${file(defaultState())}`).ok, true);
});

test('un proyecto manipulado no rompe la app ni mete nada raro', () => {
  const colorKey = Object.entries(ALL_TEMPLATES.find((t) => t.id === 'terminal').defaults).find(([, v]) => /^#/.test(v))[0];
  const r = readProjectFile(`{"format":"cdbook","version":99,"state":{"__proto__":{"malo":1},"templateId":"no-existe","disc":"x","tracks":[null,5,{"title":{"a":1},"duration":"NaN"},{"title":"Bien","duration":"61"}],
    "images":{"stickers":"no","photos":[1,"a"],"cover":"fuera"},"layers":{"x":1},"label":[],"styles":{"terminal":{"%s":"\\"><script>x</script>"},"constructor":{}},"userFonts":[3]},
    "assets":{"fuera":"https://ejemplo.com/espia.png","html":"data:text/html,<script>","bien":"${PNG}"}}`.replace('%s', colorKey));
  assert.equal(r.ok, true);
  assert.equal({}.malo, undefined);
  assert.equal(r.newer, true);
  assert.equal(r.unknownTemplate, true);
  assert.deepEqual(Object.keys(r.assets), ['bien']);
  assert.equal(r.missing, 2);
  assert.deepEqual(r.state.tracks.map((t) => t.duration), [null, 61]);
  assert.equal(r.state.tracks[1].title, 'Bien');
  assert.deepEqual(r.state.images.stickers, []);
  assert.deepEqual(r.state.layers, []);
  assert.ok(!JSON.stringify(r.state).includes('<script'));
});

test('imágenes en uso: portada, fotos, capas y tipografías', () => {
  const s = defaultState();
  s.images.cover = 'a'; s.images.photos = ['b', 'a']; s.layers = [{ type: 'image', asset: 'c' }, { type: 'text' }]; s.userFonts = [{ family: 'X', asset: 'd' }];
  assert.deepEqual(assetIds(s).sort(), ['a', 'b', 'c', 'd']);
});

test('proyectos hechos con versiones antiguas: se abren sin perder nada', () => {
  // Sacados de las propias versiones 1.8.0, 2.0.0, 3.0.0 y 3.3.0.
  for (const v of ['1.8.0', '2.0.0', '3.0.0', '3.3.0']) {
    const text = fs.readFileSync(new URL(`./fixtures/proyecto-${v}.cdbook`, import.meta.url), 'utf8');
    const old = JSON.parse(text).state;
    const { state } = readProjectFile(text);
    assert.equal(state.templateId, old.templateId, v);
    assert.deepEqual(state.tracks.map((t) => [t.title, t.duration, t.group]), old.tracks.map((t) => [t.title, t.duration, t.group]), v);
    for (const [k, x] of Object.entries(old.disc)) assert.deepEqual(state.disc[k], x, `${v} disc.${k}`);
    const style = Object.entries(old.styles[old.templateId]);
    assert.ok(style.length > 5);
    for (const [k, x] of style) assert.deepEqual(state.styles[old.templateId][k], x, `${v} estilo ${k}`);
  }
});
