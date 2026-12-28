import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_TEMPLATES } from '../src/shared/templates/index.js';
import { isGround, textPairs } from '../src/shared/text-on.js';
import { libraryPresets, describeStyle, hueFamily, legible, tonalStyle, PALETTES, colorNames, searchText, searchHit } from '../src/shared/style-library.js';
import { contrastRatio, roleForKey, backgroundFor } from '../src/shared/palette.js';

const lib = ALL_TEMPLATES.flatMap((t) => t.presets.filter((p) => p.library).map((p) => [t, p]));

test('los estilos se encuentran por color, en singular, plural, masculino o femenino', () => {
  assert.ok(colorNames({ bg: '#000000', hues: new Set(['neutro', 'rojo']) }).includes('negro'));
  assert.ok(colorNames({ bg: '#000000', hues: new Set(['neutro', 'rojo']) }).includes('rojo'));
  assert.ok(colorNames({ bg: '#FFFFFF', hues: new Set(['neutro']) }).includes('blanco'));
  const text = searchText('Póster «Neón» de euros, negro y azul');
  for (const q of ['negra', 'negros', 'azules', 'poster', 'neon azul', '']) assert.ok(searchHit(text, q), q);
  for (const q of ['rosa', 'negro verde', 'ros']) assert.ok(!searchHit(text, q), q);
});

test('hay más de 400 estilos nuevos y todos los nombres son distintos dentro de cada plantilla', () => {
  assert.ok(lib.length >= 400, `sólo ${lib.length}`);
  for (const t of ALL_TEMPLATES) {
    const names = t.presets.map((p) => p.name);
    assert.equal(new Set(names).size, names.length, `${t.id} repite nombre`);
  }
});

test('los estilos nuevos sólo tocan controles que existen y con colores válidos', () => {
  for (const [t, p] of lib) {
    for (const [k, v] of Object.entries(p.style)) {
      assert.ok(k in t.defaults, `${t.id}/${p.name}: ${k} no existe`);
      if (/^#/.test(String(v))) assert.match(v, /^#[0-9A-F]{6}$/i);
    }
  }
});

test('los textos se leen sobre su fondo (4,5:1) en las plantillas con control de fondo', () => {
  for (const [t, p] of lib) {
    const keys = t.controls.flatMap((s) => s.items.filter((c) => c.type === 'color').map((c) => c.key));
    if (!keys.some((k) => roleForKey(k) === 'bg')) continue;
    const st = { ...t.defaults, ...p.style };
    // Donde se sabe sobre qué va cada texto, lo comprueba la prueba siguiente con su fondo de verdad.
    const known = new Set(textPairs(t.id).map(([k]) => k));
    for (const k of keys) {
      if (roleForKey(k) !== 'text' || !(k in p.style) || known.has(k) || isGround(t.id, k)) continue;
      const bg = backgroundFor(k, keys);
      if (bg && bg in p.style) assert.ok(contrastRatio(st[k], st[bg]) >= 4.4, `${t.id}/${p.name}: ${k} sobre ${bg}`);
    }
  }
});

test('los textos que van sobre bandas, escenas o fotos también se leen', () => {
  for (const [t, p] of lib) {
    const st = { ...t.defaults, ...p.style };
    for (const [k, on, min] of textPairs(t.id)) {
      const bg = on.startsWith('#') ? on : st[on];
      assert.ok(contrastRatio(st[k], bg) >= min - 0.1, `${t.id}/${p.name}: ${k} sobre ${on}`);
    }
  }
});

test('son deterministas y el reparto por tonos conserva el contraste', () => {
  const t = ALL_TEMPLATES.find((x) => x.id === 'gameboy');
  assert.deepEqual(libraryPresets(t).map((p) => p.name), libraryPresets(t).map((p) => p.name));
  const st = tonalStyle(t, PALETTES.find((p) => p.id === 'medianoche').roles);
  assert.ok(Object.keys(st).length >= 4);
  for (const [, p] of lib.filter(([x]) => x.id === 'gameboy')) assert.ok(legible(t, p.style));
});

test('etiquetas y familias de color', () => {
  assert.equal(hueFamily('#E4002B'), 'rojo');
  assert.equal(hueFamily('#2F6FD6'), 'azul');
  assert.equal(hueFamily('#8C8C8C'), 'neutro');
  const t = ALL_TEMPLATES.find((x) => x.id === 'header-list');
  const dark = t.presets.find((p) => p.name === 'Medianoche');
  const d = describeStyle(t, { ...t.defaults, ...dark.style }, dark);
  assert.ok(d.tags.has('oscuro'));
  assert.ok(d.swatches.length >= 3);
});
