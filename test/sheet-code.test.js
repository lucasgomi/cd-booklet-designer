import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeSheet, decodeSheet, newSheetId } from '../src/shared/sheet-code.js';
import { LABEL_SHEETS } from '../src/shared/disc-label.js';

test('código de hoja: ida y vuelta de todos los formatos y pegatinas gastadas', () => {
  for (const s of LABEL_SHEETS) {
    assert.ok(s.slots.length <= 3, `${s.id}: el código guarda hasta 3 pegatinas`);
    for (let m = 0; m < 2 ** s.slots.length; m += 1) {
      const used = [0, 1, 2].filter((i) => m & (1 << i));
      for (const id of ['K7', '22', 'ZZ', 'A9']) {
        const code = encodeSheet({ id, sheetId: s.id, used });
        assert.match(code, /^[2-9A-HJ-NP-Z]{2}-[2-9A-HJ-NP-Z]{2}$/);
        assert.deepEqual(decodeSheet(code), { id, sheetId: s.id, used });
        assert.deepEqual(decodeSheet(` ${code.toLowerCase().replace('-', ' ')} `), { id, sheetId: s.id, used });
      }
    }
  }
});

test('código de hoja: lo mal copiado casi siempre se nota y nunca rompe', () => {
  for (const t of ['', 'K7', 'K7-M', 'O0-1I', 'K7-M3-Q', null, 'ññññ']) assert.equal(decodeSheet(t), null);
  const abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let bad = 0;
  let all = 0;
  const good = encodeSheet({ id: 'K7', sheetId: 'a4-3', used: [0] }).replace('-', '');
  for (let i = 0; i < 4; i += 1) for (const c of abc) { if (c === good[i]) continue; all += 1; if (decodeSheet(good.slice(0, i) + c + good.slice(i + 1))) bad += 1; }
  assert.ok(bad / all < 0.08, `${bad} de ${all} errores de una letra pasan`);
  assert.equal(encodeSheet({ id: 'K7', sheetId: 'otro', used: [] }), '');
});

test('código de hoja: identificadores sin repetir', () => {
  const seq = [0, 0, 0.99, 0.5];
  let i = 0;
  assert.equal(newSheetId(['22'], () => seq[(i += 1) - 1]), 'ZJ');
});
