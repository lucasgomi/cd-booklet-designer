import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPalette, contrastRatio, ensureContrast, harmonies, paletteRoles, styleFromRoles, roleForKey, hexToRgb } from '../src/shared/palette.js';
import { jpegWithDpi, jpegDpi } from '../src/shared/image-dpi.js';
import { ALL_TEMPLATES } from '../src/shared/templates/index.js';

test('contraste WCAG', () => {
  assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF')), 21);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
  const fixed = ensureContrast('#888888', '#999999', 4.5);
  assert.ok(contrastRatio(fixed, '#999999') >= 4.5);
});

test('colores dominantes de una imagen', () => {
  // 70 % rojo, 30 % azul.
  const data = new Uint8ClampedArray(100 * 4);
  for (let i = 0; i < 100; i += 1) data.set(i < 70 ? [220, 30, 40, 255] : [20, 40, 200, 255], i * 4);
  const p = extractPalette(data, { k: 4 });
  assert.equal(p.length, 2);
  const first = hexToRgb(p[0].hex);
  assert.ok(first.r > 200 && first.b < 60);
  assert.ok(Math.abs(p[0].weight - 0.7) < 0.02);
});

test('armonías y papeles', () => {
  const hm = harmonies('#3366CC');
  for (const k of ['complementaria', 'analoga', 'monocroma', 'triada']) assert.ok(hm[k].every((c) => /^#[0-9A-F]{6}$/.test(c)), k);
  const roles = paletteRoles(['#F4EFE6', '#1A1A1A', '#D9452B', '#2B6CD9']);
  assert.equal(roles.bg, '#F4EFE6');
  assert.ok(contrastRatio(roles.text, roles.bg) >= 4.5);
  assert.ok(contrastRatio(roles.accent, roles.bg) >= 3);
  assert.equal(roleForKey('bgColor'), 'bg');
  assert.equal(roleForKey('inkColor'), 'text');
  assert.equal(roleForKey('accentColor'), 'accent');
});

test('la paleta se puede aplicar a todas las plantillas', () => {
  const roles = paletteRoles(['#101820', '#F2AA4C', '#E8E8E8']);
  for (const t of ALL_TEMPLATES) {
    const style = styleFromRoles(t.controls, roles);
    for (const [k, v] of Object.entries(style)) {
      assert.ok(/^#[0-9A-F]{6}$/.test(v), `${t.id}.${k}`);
      assert.ok(k in t.defaults, `${t.id}: ${k} no está en defaults`);
    }
  }
});

test('JPEG con resolución', () => {
  const jfif = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xD9]);
  assert.equal(jpegDpi(jpegWithDpi(jfif, 600)), 600);
  const bare = new Uint8Array([0xFF, 0xD8, 0xFF, 0xDB, 0, 2, 0xFF, 0xD9]);
  const out = jpegWithDpi(bare, 300);
  assert.equal(out.length, bare.length + 18);
  assert.equal(jpegDpi(out), 300);
});

test('cada texto contrasta con el fondo sobre el que va', async () => {
  const { backgroundFor } = await import('../src/shared/palette.js');
  const keys = ['bgColor', 'headerColor', 'headerTitleColor', 'inkColor'];
  assert.equal(backgroundFor('headerTitleColor', keys), 'headerColor');
  assert.equal(backgroundFor('inkColor', keys), 'bgColor');
  const roles = paletteRoles(['#F4EFE6', '#1A1A1A', '#2B6CD9']);
  const tpl = ALL_TEMPLATES.find((t) => t.id === 'header-list');
  const st = styleFromRoles(tpl.controls, roles);
  assert.ok(contrastRatio(st.headerTitleColor, st.headerColor) >= 4.5);
});
