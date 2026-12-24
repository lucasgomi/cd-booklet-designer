import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { printOptions, canDouble, PAPERS } from '../src/print/pages.js';
import { RESOURCES } from '../src/renderer/assets/manifest.js';

test('opciones de papel: valores raros vuelven a lo normal', () => {
  assert.deepEqual(printOptions(), { paper: 'a4', copies: 1, marks: true, bleed: 3 });
  // Sin marcas de corte no hay sangrado.
  assert.deepEqual(printOptions({ paper: 'letter', copies: '2', marks: false, bleed: 2 }), { paper: 'letter', copies: 2, marks: false, bleed: 0 });
  assert.equal(printOptions({ bleed: '0' }).bleed, 0);
  assert.equal(printOptions({ bleed: 40 }).bleed, 3);
  assert.deepEqual(printOptions({ paper: 'constructor', copies: 7 }), { paper: 'a4', copies: 1, marks: true, bleed: 3 });
  assert.equal(PAPERS.a4.w, 210);
  assert.equal(canDouble({ booklet: { enabled: true } }), false);
});

test('recursos gráficos: identificadores únicos y todos pedidos en ART_REQUESTS.md', () => {
  const ids = RESOURCES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  const doc = readFileSync(new URL('../ART_REQUESTS.md', import.meta.url), 'utf8');
  for (const r of RESOURCES) {
    assert.ok(doc.includes(r.id) && doc.includes(r.file.split('/').pop()), `${r.id} (${r.file}) no está en ART_REQUESTS.md`);
    if (!r.ready) continue;
    for (const f of [r.file, r.still].filter(Boolean)) readFileSync(new URL(`../src/renderer/assets/${f}`, import.meta.url));
  }
});
