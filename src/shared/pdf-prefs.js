// Preferencias de impresión dentro del PDF: tamaño real y papel del tamaño de la página.
// Acrobat las aplica al abrir su diálogo; sin ellas usa el papel que tenga puesto la
// impresora (a menudo Carta) y descuadra las pegatinas. Puro.

const PREFS = '/PrintScaling /None /PickTrayByPDFSize true';
export const PRINT_PREFS = `/ViewerPreferences << ${PREFS} >>`;

/**
 * Añade las preferencias al final del PDF, como una actualización: lo que ya había no se
 * toca. Si el archivo no tiene la forma esperada, se devuelve tal cual.
 */
export function withPrintPrefs(pdf) {
  const bytes = new Uint8Array(pdf.buffer, pdf.byteOffset, pdf.byteLength);
  const text = new TextDecoder('latin1').decode(bytes);
  const tail = text.slice(text.lastIndexOf('trailer'));
  const m = /^trailer\s*<<([\s\S]*?)>>\s*startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail);
  const root = m && /\/Root\s+(\d+)\s+0\s+R/.exec(m[1]);
  if (!root) return pdf;
  const head = `\n${root[1]} 0 obj`;
  const at = text.lastIndexOf(head);
  const end = text.indexOf('endobj', at);
  if (at < 0 || end < 0) return pdf;
  const body = text.slice(at + head.length, end);
  if (!/\/Type\s*\/Catalog/.test(body) || body.includes('/PrintScaling')) return pdf;
  // Chromium ya pone unas preferencias (enseñar el título): se completan.
  const next = /\/ViewerPreferences\s*<</.test(body)
    ? body.replace(/\/ViewerPreferences\s*<</, (x) => `${x}${PREFS}\n`)
    : body.replace(/>>\s*$/, () => `\n${PRINT_PREFS}>>\n`);
  if (next === body) return pdf;
  const start = bytes.length + 1;
  const obj = `\n${root[1]} 0 obj${next.trimEnd()}\nendobj\n`;
  const xref = bytes.length + obj.length;
  const added = obj + ['xref', `${root[1]} 1`, `${String(start).padStart(10, '0')} 00000 n `, 'trailer', `<<${m[1]}`, `/Prev ${m[2]}>>`, 'startxref', xref, '%%EOF', ''].join('\n');
  const out = new Uint8Array(bytes.length + added.length);
  out.set(bytes);
  for (let i = 0; i < added.length; i++) out[bytes.length + i] = added.charCodeAt(i);
  return out;
}
