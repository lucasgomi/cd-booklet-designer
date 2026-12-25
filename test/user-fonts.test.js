import test from 'node:test';
import assert from 'node:assert/strict';
import { fontFormat, inspectFont, styleFromName, userFontCss, familyUsed } from '../src/shared/user-fonts.js';

/** TrueType mínimo con tablas «name» (familia y estilo) y «OS/2» (grosor, fsType, cursiva). */
function fakeTtf({ family = 'Letra Inventada', sub = 'Bold Italic', weight = 700, fsType = 0, italic = true } = {}) {
  const utf16 = (s) => { const b = new Uint8Array(s.length * 2); [...s].forEach((c, i) => { b[i * 2] = 0; b[i * 2 + 1] = c.charCodeAt(0); }); return b; };
  const recs = [[1, utf16(family)], [2, utf16(sub)]];
  const strings = 6 + recs.length * 12;
  const nameLen = strings + recs.reduce((n, [, b]) => n + b.length, 0);
  const name = new Uint8Array(nameLen);
  const nd = new DataView(name.buffer);
  nd.setUint16(2, recs.length); nd.setUint16(4, strings);
  let off = 0;
  recs.forEach(([id, bytes], i) => {
    const r = 6 + i * 12;
    nd.setUint16(r, 3); nd.setUint16(r + 2, 1); nd.setUint16(r + 4, 0x409); nd.setUint16(r + 6, id); nd.setUint16(r + 8, bytes.length); nd.setUint16(r + 10, off);
    name.set(bytes, strings + off); off += bytes.length;
  });
  const os2 = new Uint8Array(78);
  const od = new DataView(os2.buffer);
  od.setUint16(4, weight); od.setUint16(8, fsType); od.setUint16(62, italic ? 1 : 0);
  const tables = [['OS/2', os2], ['name', name]];
  const head = 12 + tables.length * 16;
  const total = head + tables.reduce((n, [, b]) => n + b.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x00010000); dv.setUint16(4, tables.length);
  let pos = head;
  tables.forEach(([tag, bytes], i) => {
    const r = 12 + i * 16;
    [...tag].forEach((c, k) => dv.setUint8(r + k, c.charCodeAt(0)));
    dv.setUint32(r + 8, pos); dv.setUint32(r + 12, bytes.length);
    out.set(bytes, pos); pos += bytes.length;
  });
  return out;
}

test('reconoce los formatos por su firma', () => {
  assert.equal(fontFormat(fakeTtf()), 'truetype');
  assert.equal(fontFormat(new TextEncoder().encode('wOF2xxxxxxxxxxxx')), 'woff2');
  assert.equal(fontFormat(new TextEncoder().encode('wOFFxxxxxxxxxxxx')), 'woff');
  assert.equal(fontFormat(new TextEncoder().encode('OTTOxxxxxxxxxxxx')), 'opentype');
  assert.equal(fontFormat(new TextEncoder().encode('<html>xxxxxxxxxx')), null);
});

test('lee la familia, el grosor y la cursiva de un TTF', () => {
  const info = inspectFont(fakeTtf(), 'cualquiera.ttf');
  assert.equal(info.family, 'Letra Inventada');
  assert.equal(info.weight, 700);
  assert.equal(info.style, 'italic');
  assert.equal(info.restricted, false);
});

test('avisa de las licencias que no dejan incrustar', () => {
  assert.equal(inspectFont(fakeTtf({ fsType: 2 }), 'x.ttf').restricted, true);
  assert.equal(inspectFont(fakeTtf({ fsType: 8 }), 'x.ttf').restricted, false); // editable: sí se puede
});

test('WOFF2: se deduce del nombre del archivo', () => {
  const info = inspectFont(new TextEncoder().encode('wOF2xxxxxxxxxxxx'), 'MiLetra-SemiBold.woff2');
  assert.equal(info.family, 'Mi Letra');
  assert.equal(info.weight, 600);
  assert.deepEqual(styleFromName('Light Italic'), { weight: 300, style: 'italic' });
});

test('@font-face con el archivo incrustado', () => {
  const css = userFontCss([{ family: "Mi'Letra", weight: 700, style: 'normal', format: 'woff2', asset: 'f1' }], { f1: 'data:font/woff2;base64,AAAA' });
  assert.match(css, /font-family:'MiLetra';src:url\(data:font\/woff2;base64,AAAA\) format\('woff2'\);font-weight:700/);
  assert.equal(userFontCss([{ family: 'X', asset: 'nada' }], {}), '');
});

test('sabe si una familia se está usando', () => {
  const state = { styles: { a: { titleFont: 'Mi "letra"' } }, label: { list: { font: 'Otra' } }, layers: [], tray: {} };
  assert.ok(familyUsed(state, 'Mi "letra"') && familyUsed(state, 'Otra'));
  assert.ok(!familyUsed(state, 'Mi') && !familyUsed(state, 'titleFont'));
});
