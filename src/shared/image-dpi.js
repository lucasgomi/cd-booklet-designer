// Resolución (ppp) dentro de un JPEG: el bloque JFIF (APP0) guarda la
// densidad. Si la imagen ya trae JFIF se cambia; si no, se añade tras SOI.
// Funciona con Uint8Array (navegador) y con Buffer (Node/Electron).
export function jpegWithDpi(jpg, dpi) {
  const d = Math.max(1, Math.min(65535, Math.round(dpi)));
  const isJfif = jpg[2] === 0xFF && jpg[3] === 0xE0
    && jpg[6] === 0x4A && jpg[7] === 0x46 && jpg[8] === 0x49 && jpg[9] === 0x46 && jpg[10] === 0;
  if (isJfif) {
    const out = new Uint8Array(jpg);
    out[13] = 1; // unidades: puntos por pulgada
    out[14] = d >> 8; out[15] = d & 255;
    out[16] = d >> 8; out[17] = d & 255;
    return out;
  }
  const app0 = new Uint8Array([0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 2, 1, d >> 8, d & 255, d >> 8, d & 255, 0, 0]);
  const out = new Uint8Array(jpg.length + app0.length);
  out.set(jpg.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(jpg.subarray(2), 2 + app0.length);
  return out;
}

/** Lee la densidad de un JPEG con JFIF (para las pruebas). */
export function jpegDpi(jpg) {
  if (!(jpg[2] === 0xFF && jpg[3] === 0xE0 && jpg[13] === 1)) return null;
  return (jpg[14] << 8) | jpg[15];
}
