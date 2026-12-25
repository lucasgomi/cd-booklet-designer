import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createGrants, readLimited, writeAtomic } from '../src/main/files.js';
import { checkPayload, cueAudioPath, externalUrl, isAppPage } from '../src/main/guards.js';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'disc-studio-'));

test('escritura segura: cambia el archivo entero y no deja restos', async () => {
  const dir = temp();
  const f = path.join(dir, 'a.cdbook');
  await writeAtomic(f, 'uno');
  await Promise.all([writeAtomic(f, 'x'.repeat(500000)), writeAtomic(f, 'último')]);
  assert.equal(fs.readFileSync(f, 'utf8'), 'último');
  assert.deepEqual(fs.readdirSync(dir), ['a.cdbook']);
});

test('escritura segura: si falla, el archivo de antes sigue igual', async () => {
  const dir = temp();
  const f = path.join(dir, 'a.cdbook');
  await writeAtomic(f, 'bueno');
  // Unos datos que se rompen a mitad de escribir.
  await assert.rejects(writeAtomic(f, (async function* roto() { yield 'mal'; throw new Error('corte'); }())), /corte/);
  assert.equal(fs.readFileSync(f, 'utf8'), 'bueno');
  assert.deepEqual(fs.readdirSync(dir), ['a.cdbook']);
  await writeAtomic(f, 'otra vez'); // la cola no se queda atascada
  assert.equal(fs.readFileSync(f, 'utf8'), 'otra vez');
});

test('no se leen archivos enormes ni carpetas', async () => {
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'g'), Buffer.alloc(2000));
  await assert.rejects(readLimited(path.join(dir, 'g'), 1000), /demasiado grande/);
  await assert.rejects(readLimited(dir, 1000), /No es un archivo/);
});

test('sólo se guarda sin preguntar donde el usuario ya eligió', async () => {
  const dir = temp();
  const g = createGrants();
  const old = path.join(dir, 'viejo.cdbook');
  fs.writeFileSync(old, '{}');
  fs.writeFileSync(path.join(dir, 'notas.txt'), '');
  assert.equal(await g.canSaveProject(old), true);
  assert.equal(await g.canSaveProject(path.join(dir, 'nuevo.cdbook')), false);
  assert.equal(await g.canSaveProject(path.join(dir, 'notas.txt')), false);
  assert.equal(await g.canSaveProject('suelto.cdbook'), false);
  assert.equal(await g.canSaveProject(null), false);
  assert.equal(g.has(old), false);
  g.add(path.join(dir, 'x', '..', 'nuevo.json'));
  assert.equal(await g.canSaveProject(path.join(dir, 'nuevo.json')), true);
});

test('enlaces: sólo https', () => {
  assert.equal(externalUrl('https://musicbrainz.org/release/1'), 'https://musicbrainz.org/release/1');
  for (const u of ['http://a.com', 'file:///etc/passwd', 'javascript:alert(1)', 'ms-settings:', 'https://a:b@c.com', '', null]) assert.equal(externalUrl(u), null, String(u));
});

test('las peticiones sólo valen desde las páginas de la app', () => {
  const root = path.resolve('src');
  const url = (...p) => pathToFileURL(path.join(root, ...p)).href;
  assert.equal(isAppPage(`${url('print', 'print.html')}?mode=pdf`, root), true);
  assert.equal(isAppPage(url('..', 'package.json'), root), false);
  for (const u of ['https://a.com/src/x.html', 'about:blank', 'file://servidor/src/x.html', '']) assert.equal(isAppPage(u, root), false, u);
});

test('las medidas de exportación se quedan en lo razonable', () => {
  const p = checkPayload({ state: {}, dpi: 1e9, quality: 'x', sheet: { diameter: 1e6, hole: 15 }, spread: [1, 2, 3, 4] });
  assert.deepEqual([p.dpi, p.quality, p.sheet.diameter, p.sheet.hole, p.spread.length], [600, 92, 130, 15, 2]);
  assert.equal(checkPayload({ state: {} }).dpi, 300);
  assert.throws(() => checkPayload({ state: 'x' }));
  assert.throws(() => checkPayload(null));
});

test('un .cue no apunta a otra máquina', () => {
  const w = path.win32;
  assert.equal(cueAudioPath('D:\\cds\\a.cue', 'a.wav', w), 'D:\\cds\\a.wav');
  assert.equal(cueAudioPath('D:\\cds\\a.cue', 'E:\\b.wav', w), 'E:\\b.wav');
  for (const n of ['\\\\malo\\x\\a.wav', '//malo/a.wav', 'file://malo/a.wav']) assert.equal(cueAudioPath('D:\\cds\\a.cue', n, w), null, n);
});
