import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === 'vendor' ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : /\.js$/.test(e.name) ? [path.join(dir, e.name)] : []));

test('los archivos se eligen con pickFiles: Safari pierde los selectores sueltos', () => {
  // burn.js los tiene fijos en la página.
  const own = files('src').filter((f) => /type(:| =) 'file'/.test(fs.readFileSync(f, 'utf8'))).map((f) => f.split(path.sep).pop()).sort();
  assert.deepEqual(own, ['burn.js', 'pick-files.js']);
});
