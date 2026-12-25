import test from 'node:test';
import assert from 'node:assert/strict';
import { browserKind } from '../src/web/browser.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit';

test('en el iPhone y el iPad, todos los navegadores cuentan como iOS', () => {
  assert.equal(browserKind(`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, 5), 'ios');
  assert.equal(browserKind(`${IPHONE} Mobile/15E148`, 5), 'ios', 'añadida a la pantalla de inicio');
  for (const other of ['CriOS/138.0', 'FxiOS/140.0', 'EdgiOS/138.0']) {
    assert.equal(browserKind(`${IPHONE} ${other} Mobile/15E148 Safari/604.1`, 5), 'ios', other);
  }
  assert.equal(browserKind(`${MAC}/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15`, 5), 'ios', 'el iPad dice ser un Mac');
});

test('Safari en el Mac es WebKit y los demás, no', () => {
  assert.equal(browserKind(`${MAC}/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15`, 0), 'webkit');
  assert.equal(browserKind(`${MAC}/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36`, 0), 'other');
  assert.equal(browserKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0', 10), 'other');
  assert.equal(browserKind('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36', 5), 'other');
  assert.equal(browserKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0', 0), 'other');
});
