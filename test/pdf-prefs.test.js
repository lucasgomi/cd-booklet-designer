// Preferencias de impresión del PDF: tamaño real y papel del tamaño de la página.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withPrintPrefs } from '../src/shared/pdf-prefs.js';
import { imagePdfParts } from '../src/shared/image-pdf.js';

const latin = (b) => Buffer.from(b).toString('latin1');
/** Un PDF pequeño, con la misma forma que los de Chromium. */
function sample(prefs = '') {
  const objs = ['<</Title (á)>>', `<</Type /Catalog\n/Pages 3 0 R${prefs}>>`, '<</Type /Pages\n/Count 1\n/Kids [4 0 R]>>', '<</Type /Page\n/Parent 3 0 R\n/MediaBox [0 0 594.95996 841.91998]>>'];
  let s = '%PDF-1.4\n%\xd3\xeb\xe9\xe1\n';
  const at = objs.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const x = s.length;
  s += `xref\n0 5\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 5\n/Root 2 0 R\n/Info 1 0 R>>\nstartxref\n${x}\n%%EOF\n`;
  return { pdf: Buffer.from(s, 'latin1'), xref: x };
}

test('el PDF pide tamaño real y su propio papel, sin tocar lo que había', () => {
  const { pdf, xref } = sample();
  const out = latin(withPrintPrefs(pdf));
  assert.ok(out.startsWith(latin(pdf)), 'lo original queda igual');
  const pos = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(out)[1]);
  assert.ok(out.slice(pos).startsWith('xref\n2 1\n'));
  assert.match(out.slice(pos), new RegExp(`/Root 2 0 R[\\s\\S]*/Prev ${xref}>>`));
  const obj = out.slice(Number(out.slice(pos).split('\n')[2].slice(0, 10)));
  assert.match(obj, /^2 0 obj\n<<\/Type \/Catalog\n\/Pages 3 0 R\n\/ViewerPreferences << \/PrintScaling \/None \/PickTrayByPDFSize true >>>>\nendobj/);
});

test('las preferencias que pone Chromium se conservan', () => {
  const { pdf } = sample('\n/ViewerPreferences <</Type /ViewerPreferences\n/DisplayDocTitle true>>');
  const out = latin(withPrintPrefs(pdf)).slice(pdf.length);
  assert.match(out, /\/ViewerPreferences <<\/PrintScaling \/None \/PickTrayByPDFSize true\n\/Type \/ViewerPreferences\n\/DisplayDocTitle true>>>>\nendobj/);
});

test('lo que no se reconoce, o ya las lleva, se devuelve igual', () => {
  const odd = Buffer.from('%PDF-1.7\nraro');
  assert.equal(withPrintPrefs(odd), odd);
  const once = withPrintPrefs(sample().pdf);
  assert.equal(withPrintPrefs(once), once);
});

test('el PDF de la web lleva las mismas preferencias', () => {
  const out = imagePdfParts([{ data: new Uint8Array([1]), width: 1, height: 1, w: 210, h: 297 }]).map(latin).join('');
  assert.match(out, /\/PrintScaling \/None \/PickTrayByPDFSize true/);
});
