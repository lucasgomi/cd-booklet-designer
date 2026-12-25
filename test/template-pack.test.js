import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDesign, writePack, readPack, freshAssets, applyDesign, PACK_FORMAT } from '../src/shared/template-pack.js';
import { defaultState, currentStyle } from '../src/shared/model.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const source = () => {
  const s = defaultState();
  Object.assign(s.disc, { artist: 'Artista de Ejemplo', title: 'Privado' });
  s.tracks = [{ id: 't', title: 'Secreta', shortTitle: '', duration: 1, group: '' }];
  s.templateId = 'jazz'; s.styles.jazz = { ...currentStyle(s) };
  s.images.cover = 'img_a'; s.images.looks = { img_a: { contrast: 20 } }; s.images.views = { img_a: { x: 10, y: 20, z: 2, r: 1 } };
  s.userFonts = [{ family: 'Mía', weight: 400, style: 'normal', format: 'woff2', asset: 'font_a', file: 'm.woff2' }];
  return s;
};
const assets = { img_a: PNG, font_a: 'data:font/woff2;base64,AAAA', suelta: PNG };

test('paquete: ida y vuelta, con fotos y letras y sin nada personal', () => {
  const text = writePack({ name: 'Paquete', author: 'Alguien', license: 'CC0 1.0', designs: [makeDesign(source(), assets, { name: 'Una', thumb: PNG })] });
  assert.ok(!text.includes('Secreta') && !text.includes('Privado') && !text.includes('Artista de Ejemplo') && !text.includes('suelta'));
  const p = readPack(text);
  assert.ok(p.ok);
  assert.deepEqual([p.author, p.license, p.designs.length, p.skipped], ['Alguien', 'CC0 1.0', 1, 0]);
  const d = p.designs[0];
  assert.deepEqual([d.name, d.thumb, d.state.templateId, Object.keys(d.assets).sort().join()], ['Una', PNG, 'jazz', 'font_a,img_a']);
  assert.equal(d.state.images.looks.img_a.contrast, 20);
});

test('sin fotos, las del disco donde se pone se quedan', () => {
  const d = makeDesign(source(), assets, { name: 'Una', photos: false });
  assert.deepEqual(Object.keys(d.assets), ['font_a']);
  const to = defaultState(); to.images.cover = 'suya'; to.disc.title = 'Otro'; to.tracks = [{ title: 'x' }];
  const r = applyDesign(d, to);
  assert.deepEqual([r.templateId, r.images.cover, r.disc.title, r.tracks.length, r.userFonts.length], ['jazz', 'suya', 'Otro', 1, 1]);
});

test('las imágenes entran con otro nombre: no pisan las del proyecto', () => {
  let n = 0;
  const d = freshAssets(makeDesign(source(), assets, { name: 'Una' }), () => `nuevo${(n += 1)}`);
  assert.ok(!JSON.stringify(d).includes('img_a'));
  const id = d.state.images.cover;
  assert.ok(d.assets[id] && d.state.images.looks[id] && d.state.images.views[id]);
});

test('lo que venga manipulado no pasa', () => {
  assert.equal(readPack('nada').reason, 'other');
  assert.equal(readPack('null').reason, 'other');
  assert.equal(readPack(JSON.stringify({ format: PACK_FORMAT, version: 99, designs: [] })).reason, 'newer');
  assert.equal(readPack(JSON.stringify({ format: PACK_FORMAT, version: 1, designs: [{ state: { templateId: 'no-existe' } }, 3] })).reason, 'empty');
  const bad = JSON.stringify({ format: PACK_FORMAT, version: 1, name: 'x'.repeat(999), designs: [{ name: '<b>', thumb: 'javascript:alert(1)', state: { templateId: 'jazz', images: { cover: 'a' }, styles: { jazz: { bg: 'url(https://x)' } } }, assets: { a: 'https://malo/x.png', b: 'data:text/html,<script>' } }] });
  const p = readPack(bad);
  assert.equal(p.name.length, 120);
  assert.equal(p.designs[0].thumb, null);
  assert.deepEqual(p.designs[0].assets, {});
  assert.ok(!JSON.stringify(p).includes('https://'));
});

test('las plantillas de versiones anteriores siguen sirviendo', () => {
  const p = readPack(JSON.stringify({ name: 'Vieja', templateId: 'jazz', style: { bg: '#123456' }, customFonts: ['Rubik'] }));
  assert.ok(p.ok);
  const to = defaultState(); to.box = 'slim'; to.booklet.enabled = true;
  const r = applyDesign(p.designs[0], to);
  assert.deepEqual([r.templateId, r.styles.jazz.bg, r.box, r.booklet.enabled, r.customFonts.join()], ['jazz', '#123456', 'slim', true, 'Rubik']);
});
