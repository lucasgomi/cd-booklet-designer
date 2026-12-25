// Duración y formato (frecuencia, bits y canales) de un archivo de audio leyendo sólo sus cabeceras (sin
// decodificarlo): WAV, AIFF, FLAC, MP3, M4A/AAC y OGG (Vorbis y Opus).
// `read(offset, length)` devuelve una promesa con un Uint8Array.

const latin1 = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
const be32 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
const le32 = (b, o) => b[o] + (b[o + 1] << 8) + (b[o + 2] << 16) + ((b[o + 3] << 24) >>> 0);
const syncsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];

async function wav(read, size) {
  let p = 12;
  let f = null;
  for (let i = 0; i < 64 && p + 8 <= size; i += 1) {
    const h = await read(p, 8);
    const id = latin1(h, 0, 4);
    const len = le32(h, 4);
    if (id === 'fmt ') { const b = await read(p + 8, 16); f = { byteRate: le32(b, 8), rate: le32(b, 4), channels: b[2], bits: b[14], codec: b[0] === 3 ? 'WAV (coma flotante)' : 'WAV' }; }
    if (id === 'data') return f?.byteRate ? { duration: Math.min(len, size - p - 8) / f.byteRate, rate: f.rate, channels: f.channels, bits: f.bits, codec: f.codec } : null;
    p += 8 + len + (len & 1);
  }
  return null;
}

async function aiff(read, size) {
  let p = 12;
  for (let i = 0; i < 64 && p + 8 <= size; i += 1) {
    const h = await read(p, 8);
    const len = be32(h, 4);
    if (latin1(h, 0, 4) === 'COMM') {
      const c = await read(p + 8, 18);
      const frames = be32(c, 2);
      // Frecuencia en coma flotante de 80 bits.
      const exp = ((c[8] & 0x7f) << 8) | c[9];
      const mant = be32(c, 10) * 2 ** 32 + be32(c, 14);
      const rate = mant * 2 ** (exp - 16383 - 63);
      return rate ? { duration: frames / rate, rate: Math.round(rate), channels: c[1], bits: c[7], codec: 'AIFF' } : null;
    }
    p += 8 + len + (len & 1);
  }
  return null;
}

async function flac(read, start) {
  const b = await read(start, 42);
  const rate = (b[18] << 12) | (b[19] << 4) | (b[20] >> 4);
  const samples = (b[21] & 0x0f) * 2 ** 32 + be32(b, 22);
  return rate && samples ? { duration: samples / rate, rate, channels: ((b[20] >> 1) & 7) + 1, bits: (((b[20] & 1) << 4) | (b[21] >> 4)) + 1, codec: 'FLAC' } : null;
}

const MP3_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const MP3_KBPS = {
  v1l3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  v2l3: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
async function mp3(read, size, start) {
  const b = await read(start, Math.min(size - start, 64 * 1024));
  for (let i = 0; i + 4 < b.length; i += 1) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
    const ver = (b[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
    const layer = (b[i + 1] >> 1) & 3;
    const br = b[i + 2] >> 4;
    const sr = (b[i + 2] >> 2) & 3;
    if (ver === 1 || layer !== 1 || br === 0 || br === 15 || sr === 3) continue;
    const rate = MP3_RATES[ver][sr];
    const kbps = (ver === 3 ? MP3_KBPS.v1l3 : MP3_KBPS.v2l3)[br];
    const spf = ver === 3 ? 1152 : 576;
    const mono = (b[i + 3] >> 6) === 3;
    const info = (duration, avg = 0) => ({ duration, rate, channels: mono ? 1 : 2, bits: 0, codec: 'MP3', kbps: avg || Math.round(((size - start - i) * 8) / 1000 / duration) });
    // Cabecera Xing/Info (VBR) o VBRI: número total de tramas.
    const side = ver === 3 ? (mono ? 17 : 32) : (mono ? 9 : 17);
    const x = i + 4 + side;
    const tag = latin1(b, x, 4);
    if ((tag === 'Xing' || tag === 'Info') && (b[x + 7] & 1)) return info((be32(b, x + 8) * spf) / rate);
    if (latin1(b, i + 36, 4) === 'VBRI') return info((be32(b, i + 36 + 14) * spf) / rate);
    return info(((size - start - i) * 8) / (kbps * 1000), kbps); // CBR
  }
  return null;
}

async function mp4(read, size) {
  // Busca moov → mvhd recorriendo las cajas (moov puede ir al final).
  const walk = async (from, to, want) => {
    let p = from;
    for (let i = 0; i < 400 && p + 8 <= to; i += 1) {
      const h = await read(p, 16);
      let len = be32(h, 0);
      const type = latin1(h, 4, 4);
      let head = 8;
      if (len === 1) { len = be32(h, 8) * 2 ** 32 + be32(h, 12); head = 16; }
      if (len === 0) len = to - p;
      if (type === want) return { start: p + head, end: p + len };
      if (len < 8) return null;
      p += len;
    }
    return null;
  };
  const moov = await walk(0, size, 'moov');
  if (!moov) return null;
  const mvhd = await walk(moov.start, moov.end, 'mvhd');
  if (!mvhd) return null;
  const b = await read(mvhd.start, 32);
  const duration = b[0] === 1 ? (be32(b, 24) * 2 ** 32 + be32(b, 28)) / be32(b, 20) : be32(b, 16) / be32(b, 12);
  // La descripción del audio (mp4a o alac) está dentro de moov: se busca por su nombre.
  const box = await read(moov.start, Math.min(moov.end - moov.start, 512 * 1024));
  for (let i = 4; i + 32 < box.length; i += 1) {
    const type = latin1(box, i, 4);
    if ((type !== 'mp4a' && type !== 'alac') || be32(box, i - 4) < 36 || be32(box, i - 4) > 4096) continue;
    const alac = type === 'alac';
    return { duration, rate: (box[i + 28] << 8) | box[i + 29], channels: box[i + 21], bits: alac ? box[i + 23] : 0, codec: alac ? 'ALAC' : 'AAC' };
  }
  return { duration };
}

async function ogg(read, size) {
  const head = await read(0, Math.min(size, 4096));
  let rate = 0;
  let opus = false;
  const v = latin1(head, 0, head.length).indexOf('\u0001vorbis');
  const o = latin1(head, 0, head.length).indexOf('OpusHead');
  if (o >= 0) { opus = true; rate = 48000; } else if (v >= 0) rate = le32(head, v + 12);
  if (!rate) return null;
  // La posición (granule) de la última página dice cuántas muestras hay.
  const n = Math.min(size, 65536);
  const tail = await read(size - n, n);
  for (let i = tail.length - 14; i >= 0; i -= 1) {
    if (tail[i] === 0x4f && tail[i + 1] === 0x67 && tail[i + 2] === 0x67 && tail[i + 3] === 0x53) {
      const g = le32(tail, i + 6) + le32(tail, i + 10) * 2 ** 32;
      const skip = opus ? (head[o + 10] | (head[o + 11] << 8)) : 0;
      return { duration: (g - skip) / rate, rate, channels: opus ? head[o + 9] : head[v + 11], bits: 0, codec: opus ? 'Opus' : 'Vorbis' };
    }
  }
  return null;
}

/** Segundos, o null si el formato no se entiende. */
export const audioDuration = async (read, size) => (await audioInfo(read, size))?.duration ?? null;

/** { duration, rate, channels, bits (0 si es con pérdida), codec, kbps } o null. Nunca falla. */
export async function audioInfo(read, size) {
  try {
    const h = await read(0, 12);
    const magic = latin1(h, 0, 4);
    if (magic === 'RIFF' && latin1(h, 8, 4) === 'WAVE') return await wav(read, size);
    if (magic === 'FORM' && /AIF[FC]/.test(latin1(h, 8, 4))) return await aiff(read, size);
    if (magic === 'OggS') return await ogg(read, size);
    if (latin1(h, 4, 4) === 'ftyp') return await mp4(read, size);
    let start = 0;
    if (magic.startsWith('ID3')) start = syncsafe(h, 6) + 10;
    const m = await read(start, 4);
    if (latin1(m, 0, 4) === 'fLaC') return await flac(read, start);
    return await mp3(read, size, start);
  } catch {
    return null;
  }
}
