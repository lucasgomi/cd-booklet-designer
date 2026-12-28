// Los trece temas: que no falte ningún color y que todo se lea (WCAG AA).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrastRatio as contrast } from '../src/shared/palette.js';

const css = (f) => readFileSync(new URL(`../src/renderer/styles/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const vars = (block) => Object.fromEntries([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const base = {};
for (const m of css('tokens.css').matchAll(/:root[^{]*\{([^}]*)\}/g)) Object.assign(base, vars(m[1]));
const themes = { graphite: base };
for (const id of ['analog', 'acid', 'titanium', 'swiss', 'pearl', 'tide', 'aurora', 'sakura', 'moonlight', 'fireworks', 'phosphor', 'riso']) {
  const m = css('themes.css').match(new RegExp(`:root\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`));
  assert.ok(m, `falta el tema ${id}`);
  themes[id] = { ...base, ...vars(m[1]) };
}
const resolve = (t, v, n = 0) => { const m = /^var\((--[\w-]+)\)$/.exec(t[v] || ''); return m && n < 9 ? resolve(t, m[1], n + 1) : t[v]; };

// [texto, fondo, contraste mínimo]
const PAIRS = [
  ...['--bg', '--panel', '--raised', '--sunken'].flatMap((bg) => [['--text', bg, 7], ['--text-2', bg, 4.5]]),
  ['--muted', '--bg', 4.5], ['--muted', '--panel', 4.5], ['--muted', '--sunken', 4.5],
  ['--ink-strong', '--panel', 4.5], ['--ink', '--panel', 3], ['--ink', '--bg', 3],
  ['--primary-fg', '--primary-bg', 4.5], ['--tile-fg', '--tile-bg', 4.5], ['--chip-fg', '--chip-bg', 4.5],
  ['--ok', '--panel', 4.5], ['--warn', '--panel', 4.5], ['--bad', '--panel', 4.5], ['--ruler-fg', '--ruler-bg', 4.5],
];

for (const [id, t] of Object.entries(themes)) {
  test(`contraste del tema ${id}`, () => {
    const bad = [];
    for (const [fg, bg, min] of PAIRS) {
      const a = resolve(t, fg);
      const b = resolve(t, bg);
      if (!/^#/.test(a || '') || !/^#/.test(b || '')) { bad.push(`${fg} o ${bg} no es un color: ${a} / ${b}`); continue; }
      const c = contrast(a, b);
      if (c < min) bad.push(`${fg} sobre ${bg}: ${c.toFixed(2)} (mínimo ${min})`);
    }
    assert.deepEqual(bad, []);
  });
}

test('los colores pedidos para cada tema están en su paleta', () => {
  const want = {
    graphite: ['#141518', '#25262b', '#35363c', '#b9a2ff', '#f0f0f3'],
    analog: ['#211f1b', '#34312b', '#575146', '#eba65d', '#ede5d5'],
    acid: ['#101010', '#383838', '#d0fa39', '#f5f5f5'],
    titanium: ['#111820', '#202b36', '#384957', '#68b8f5', '#dce5ed'],
    swiss: ['#f5f4f0', '#e4e2dc', '#222222', '#e63b32', '#ffffff'],
    tide: ['#04090d', '#0b151c', '#1d3441', '#6bd9c2', '#e9f3f2'],
    aurora: ['#060914', '#0e1324', '#232d4d', '#4fe3a0', '#e9eefb'],
    sakura: ['#0f080c', '#1b1016', '#3b2632', '#f79cbd', '#faecf1'],
    moonlight: ['#08090b', '#121417', '#2c3037', '#dfe4ec', '#f0f2f5'],
    fireworks: ['#0a0807', '#17120e', '#372c21', '#f6bf5a', '#faf0e2'],
    phosphor: ['#060b07', '#0d160f', '#203527', '#4dff88', '#d8ffe2'],
    riso: ['#f6f0e4', '#fbf7ee', '#e6dccb', '#2b3fbf', '#1f2340'],
    pearl: ['#f7f8fa', '#e6e9ef', '#cbd1dc', '#5968d9', '#252938'],
  };
  for (const [id, list] of Object.entries(want)) {
    const has = new Set(Object.values(themes[id]).map((v) => v.toLowerCase()));
    assert.deepEqual(list.filter((c) => !has.has(c)), [], id);
  }
});
