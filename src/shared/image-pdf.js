// PDF mínimo con una imagen JPEG a página completa en cada hoja, del tamaño
// exacto en milímetros. Lo usa la web para «Guardar PDF» en Safari y en el iPhone,
// que desde su diálogo de imprimir no lo dan con las medidas exactas. Puro.

const PT = 72 / 25.4;
const n2 = (v) => String(Math.round(v * 100) / 100);

/** pages: [{ data: Uint8Array (JPEG), width, height (px), w, h (mm) }] → partes del archivo. */
export function imagePdfParts(pages, title = '') {
  const enc = new TextEncoder();
  const parts = [];
  const at = [];
  let pos = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
  const obj = (id, body) => { at[id] = pos; put(`${id} 0 obj\n`); for (const b of [].concat(body)) put(b); put('\nendobj\n'); };
  // El título, en UTF-16 y en hexadecimal: admite cualquier letra.
  const hex = `FEFF${[...String(title)].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}`;
  put('%PDF-1.4\n');
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const kid = (i) => 4 + i * 3;
  // PrintScaling None: los programas que lo respetan imprimen a tamaño real.
  obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${kid(i)} 0 R`).join(' ')}] >>`);
  obj(3, `<< /Title <${hex}> /Producer (Disc Studio) >>`);
  pages.forEach((p, i) => {
    const k = kid(i);
    const W = n2(p.w * PT);
    const H = n2(p.h * PT);
    const draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${k + 1} 0 R /Resources << /XObject << /I ${k + 2} 0 R >> >> >>`);
    obj(k + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    obj(k + 2, [`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.length} >>\nstream\n`, p.data, '\nendstream']);
  });
  const xref = pos;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return parts;
}
