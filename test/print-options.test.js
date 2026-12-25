import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { printOptions, canDouble, canPair, PAPERS } from '../src/print/pages.js';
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
    // Los de varios fotogramas, uno a uno.
    const files = Array.from({ length: r.frames || 1 }, (_, i) => r.file.replace('{n}', i + 1));
    for (const f of files) readFileSync(new URL(`../src/renderer/assets/${f}`, import.meta.url));
  }
});

test('dos carátulas en un folio: sólo con caja normal y sin librito de varias páginas', () => {
  assert.equal(canPair({ booklet: { enabled: false } }), true);
  assert.equal(canPair({ box: 'jewel', booklet: { enabled: true, pages: 0 } }), true);
  assert.equal(canPair({ box: 'slim', booklet: { enabled: true, pages: 0 } }), false);
  assert.equal(canPair({ box: 'jewel', booklet: { enabled: true, pages: 8 } }), false);
  // 14 de margen + 120 + 14 + 118 de trasera + 9 de marcas, de pie en cualquiera de los papeles.
  for (const p of Object.values(PAPERS)) assert.ok(14 + 120 + 14 + 118 + 9 < p.h && 151 + 2 * 9 < p.w);
});

test('la hoja imprime sus colores aunque el navegador traiga quitados los fondos', () => {
  // Chrome, Edge y Firefox quitan los fondos si la página no lo pide así.
  const html = readFileSync(new URL('../src/print/print.html', import.meta.url), 'utf8');
  assert.match(html, /html \{ -webkit-print-color-adjust: exact; print-color-adjust: exact; \}/);
});
