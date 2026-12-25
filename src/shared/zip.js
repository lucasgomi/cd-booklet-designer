// ZIP sin compresión (los WAV apenas se comprimen): lo usa la web cuando el
// navegador no puede escribir en una carpeta. Sin dependencias.

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32. Con `prev` se sigue desde un trozo anterior. */
export function crc32(bytes, prev = 0) {
  let c = (prev ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i += 1) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Partes del ZIP a partir de [{ name, data }] o, si se ha ido escribiendo por trozos,
 * [{ name, parts, crc, size }] (partes: Uint8Array o Blob). Los nombres van
 * en UTF-8 (bit 11). Hasta 4 GB en total (sin ZIP64).
 */
export function zipParts(files, date = new Date()) {
  const enc = new TextEncoder();
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = f.data ? crc32(f.data) : f.crc;
    const length = f.data ? f.data.length : f.size;
    if (offset + length > 0xfffffff0) throw new Error('El archivo ZIP superaría los 4 GB. Guarda menos CD de una vez.');
    const head = new Uint8Array(30 + name.length);
    const v = new DataView(head.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, time, true); v.setUint16(12, day, true); v.setUint32(14, crc, true);
    v.setUint32(18, length, true); v.setUint32(22, length, true); v.setUint16(26, name.length, true);
    head.set(name, 30);
    const c = new Uint8Array(46 + name.length);
    const w = new DataView(c.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true);
    w.setUint16(12, time, true); w.setUint16(14, day, true); w.setUint32(16, crc, true);
    w.setUint32(20, length, true); w.setUint32(24, length, true); w.setUint16(28, name.length, true);
    w.setUint32(42, offset, true);
    c.set(name, 46);
    parts.push(head, ...(f.data ? [f.data] : f.parts));
    central.push(c);
    offset += head.length + length;
  }
  const size = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, size, true); e.setUint32(16, offset, true);
  return [...parts, ...central, end];
}
