import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, GEN_GROUPS, cleanParams, cleanAudio, drawGenerator } from '../src/shared/generators/index.js';
import { SHAPES, SHAPE_GROUPS, shapeSvg } from '../src/shared/shapes.js';
import { THEME_ICONS, themeIconSvg } from '../src/shared/theme-icons.js';

const tracks = [180, 95, 0, 412, 240].map((seconds) => ({ seconds }));
// Una «foto» de mentira: un degradado con una mancha.
const px = (cols, rows) => {
  const lum = (i, j) => Math.min(1, Math.max(0, (i / cols + j / rows) / 2 + (Math.hypot(i / cols - 0.5, j / rows - 0.5) < 0.2 ? -0.4 : 0)));
  return { cols, rows, lum, rgb: (i, j) => [0, 1, 2].map(() => lum(i, j) * 255) };
};
const audio = { name: 'prueba.wav', seconds: 10, peaks: Uint8Array.from({ length: 400 }, (_, i) => Math.abs(Math.sin(i / 9)) * 255), bands: 24, frames: 100, spectrum: Uint8Array.from({ length: 2400 }, (_, i) => (i * 7) % 256) };
const env = { w: 120, h: 120, tracks, px, audio };
const drawable = GENERATORS.filter((g) => !g.raster);

test('cada generador tiene un id propio, grupo y controles completos', () => {
  assert.equal(new Set(GENERATORS.map((g) => g.id)).size, GENERATORS.length);
  const groups = new Set(GEN_GROUPS.map(([id]) => id));
  for (const g of GENERATORS) {
    assert.ok(groups.has(g.group), `${g.id}: ${g.group}`);
    for (const p of g.params) assert.ok(p.key && p.label && 'value' in p, `${g.id}.${p.key}`);
    if (g.needs === 'audio') assert.equal(g.group, 'audio');
  }
});

test('el mismo número da siempre el mismo dibujo, y sale entero', () => {
  for (const g of drawable) {
    const [a, b] = [drawGenerator(g.id, {}, env), drawGenerator(g.id, {}, env)];
    assert.equal(a, b, g.id);
    assert.ok(a.length > 40, `${g.id}: vacío`);
    assert.doesNotMatch(a, /NaN|undefined|Infinity/, g.id);
  }
  for (const g of drawable.filter((x) => x.params.some((p) => p.key === 'seed' && p.when?.(cleanParams(x.id, {})) !== false))) assert.notEqual(drawGenerator(g.id, { seed: 2 }, env), drawGenerator(g.id, { seed: 3 }, env), g.id);
});

test('los extremos de cada control también se dibujan', () => {
  for (const g of drawable) {
    for (const p of g.params) {
      const values = p.type === 'number' ? [p.min, p.max] : p.type === 'select' ? p.options.map((o) => o.value) : p.type === 'toggle' ? [true, false] : [];
      for (const v of values) assert.doesNotMatch(drawGenerator(g.id, { [p.key]: v }, { ...env, w: 60, h: 40 }), /NaN|undefined|Infinity/, `${g.id}.${p.key} = ${v}`);
    }
  }
});

test('los que trabajan píxel a píxel llenan la imagen, siempre igual y con cada opción', () => {
  for (const g of GENERATORS.filter((x) => x.raster)) {
    const paint = (raw) => g.paint(cleanParams(g.id, raw), { g: px, image: {}, w: 24, h: 18 });
    const a = paint({ bg: '' });
    assert.equal(a.data.length, a.w * a.h * 4, g.id);
    assert.deepEqual(a.data, paint({ bg: '' }).data, g.id);
    assert.ok(a.data.some((v, i) => i % 4 === 3 && v === 255), `${g.id}: vacío`);
    for (const p of g.params) {
      const values = p.type === 'number' ? [p.min, p.max] : p.type === 'select' ? p.options.map((o) => o.value) : p.type === 'toggle' ? [true, false] : [];
      for (const v of values) { const b = paint({ [p.key]: v }); assert.equal(b.data.length, b.w * b.h * 4, `${g.id}.${p.key} = ${v}`); }
    }
  }
});

test('paletas: cada color sale de la paleta elegida, y el ASCII de antes no cambia', () => {
  const hexes = (id, raw) => new Set(drawGenerator(id, raw, env).match(/(?:fill|stroke)="#[0-9a-f]{6}"/gi).map((x) => x.slice(-8, -1).toLowerCase()));
  for (const id of ['ascii', 'braille', 'modulacion', 'puntillismo', 'letras']) {
    const own = { paint: 'palette', pal: 'own', k1: '#010101', k2: '#020202', k3: '#030303', k4: '#040404', k5: '#050505', ink: '#010101', bg: '' };
    for (const by of ['tone', 'near']) assert.ok([...hexes(id, { ...own, by })].every((c) => /^#(0[1-5])\1\1$/.test(c)), `${id} ${by}`);
  }
  const before = { chars: '@%#*+=-:. ', size: 2.2, tight: 1, font: 'JetBrains Mono', weight: 700, paint: 'one', ink: '#111111' };
  assert.equal(drawGenerator('ascii', before, env), drawGenerator('ascii', {}, env));
  assert.doesNotMatch(drawGenerator('ascii', before, env), /stroke/);
});

test('con el disco vacío, de una canción o sin duraciones no se rompe', () => {
  for (const g of drawable.filter((x) => x.needs === 'tracks')) {
    for (const list of [[], [{ seconds: 200 }], [{ seconds: 0 }, { seconds: 0 }]]) assert.doesNotMatch(drawGenerator(g.id, {}, { ...env, tracks: list }), /NaN|undefined|Infinity/, g.id);
    assert.notEqual(drawGenerator(g.id, {}, env), drawGenerator(g.id, {}, { ...env, tracks: [...tracks].reverse() }), `${g.id}: no sigue el orden`);
  }
});

test('lo que llega de un archivo no puede meter código en el dibujo', () => {
  const evil = '"/><script>alert(1)</script><image href="https://malo.example/x"';
  for (const g of GENERATORS) {
    const raw = Object.fromEntries(g.params.map((p) => [p.key, evil]));
    const p = cleanParams(g.id, { ...raw, nuevo: evil });
    assert.ok(!('nuevo' in p), g.id);
    if (drawable.includes(g)) assert.doesNotMatch(drawGenerator(g.id, raw, env), /<script|<image|malo\.example"/, g.id);
  }
});

test('del audio sólo se queda lo que hace falta para dibujarlo', () => {
  assert.equal(cleanAudio({ peaks: 5 }), null);
  const a = cleanAudio({ name: 'x'.repeat(900), seconds: 'no', peaks: 'AAAA', bands: 9999, extra: 1 });
  assert.deepEqual([a.name.length, a.seconds, a.bands, 'extra' in a], [200, 0, 64, false]);
});

test('formas e iconos: ids propios y trazados bien hechos', () => {
  assert.equal(new Set(SHAPES.map((s) => s.id)).size, SHAPES.length);
  const groups = new Set(SHAPE_GROUPS.map(([id]) => id));
  for (const s of SHAPES) {
    assert.ok(groups.has(s.group), s.id);
    assert.match(s.d, /^M[-\d\sMLHVCSQTAZmlhvcsqtaz.,]+$/, s.id);
    assert.match(shapeSvg(s.id, { fill: 'rgba(255, 0, 0, 1)', stroke: '#00ff00', width: 1 }), /fill="rgba\(255, 0, 0, 1\)".*stroke="#00ff00"/, s.id);
    assert.doesNotMatch(String(shapeSvg(s.id, { fill: '"><script>' })), /<script/, s.id);
  }
});

test('hay un icono de la aplicación por tema', () => {
  for (const id of Object.keys(THEME_ICONS)) assert.match(themeIconSvg(id), /^<svg[^>]+viewBox/, id);
});
