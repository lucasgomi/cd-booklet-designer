// CD de audio: reparto de canciones entre discos, WAV de CD (44,1 kHz,
// 16 bits, estéreo) y las listas para el programa de grabación.

export const CD_RATE = 44100;
export const CD_LIMITS = [{ min: 80, label: 'CD de 80 min (700 MB)' }, { min: 74, label: 'CD de 74 min (650 MB)' }];

/**
 * Reparte las canciones en discos por orden. Con `split`, cuando una no cabe
 * empieza el disco siguiente; sin él, todas van al 1 y las que se pasan se
 * marcan como que no entran. Cuenta la pausa entre canciones (no antes de la
 * primera). Devuelve [{ items: [{ ...item, start, end, over }], total }].
 */
export function layoutDiscs(items, { limitSec = 80 * 60, gapSec = 2, split = true } = {}) {
  const discs = [{ items: [], total: 0 }];
  for (const it of items) {
    const len = it.duration || 0;
    let d = discs[discs.length - 1];
    const gap = d.items.length ? gapSec : 0;
    if (split && d.items.length && d.total + gap + len > limitSec) {
      d = { items: [], total: 0 };
      discs.push(d);
    }
    const g = d.items.length ? gapSec : 0;
    const start = d.total + g;
    const end = start + len;
    d.items.push({ ...it, start, end, over: end > limitSec });
    d.total = end;
  }
  return discs.filter((d) => d.items.length);
}

// ---------------------------------------------------------- etiquetas

const enc = new TextEncoder();
const u32le = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
const u32be = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const join = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const pad = (b) => (b.length & 1 ? join([b, new Uint8Array(1)]) : b);
const chunk = (id, body) => join([ascii(id), u32le(body.length), pad(body)]);

/** Bloque LIST/INFO (las etiquetas «de toda la vida» de los WAV). */
function infoChunk(tags) {
  const map = [['INAM', tags.title], ['IART', tags.artist], ['IPRD', tags.album], ['ICRD', tags.year], ['ITRK', tags.track && String(tags.track)], ['IGNR', tags.genre]];
  const subs = map.filter(([, v]) => v).map(([id, v]) => chunk(id, join([enc.encode(String(v)), new Uint8Array(1)])));
  return subs.length ? chunk('LIST', join([ascii('INFO'), ...subs])) : new Uint8Array(0);
}

/** Etiqueta ID3v2.3 (la leen el explorador de Windows y muchos reproductores). */
function id3Chunk(tags) {
  const utf16 = (s) => { const b = new Uint8Array(2 + s.length * 2); b[0] = 0xff; b[1] = 0xfe; for (let i = 0; i < s.length; i += 1) { b[2 + i * 2] = s.charCodeAt(i) & 255; b[3 + i * 2] = s.charCodeAt(i) >> 8; } return b; };
  const frame = (id, v) => { const body = join([new Uint8Array([1]), utf16(String(v))]); return join([ascii(id), u32be(body.length), new Uint8Array(2), body]); };
  const map = [['TIT2', tags.title], ['TPE1', tags.artist], ['TPE2', tags.albumArtist], ['TALB', tags.album], ['TYER', tags.year], ['TRCK', tags.track && String(tags.track)], ['TCON', tags.genre]];
  const frames = join(map.filter(([, v]) => v).map(([id, v]) => frame(id, v)));
  if (!frames.length) return new Uint8Array(0);
  const n = frames.length;
  const size = new Uint8Array([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);
  return chunk('id3 ', join([ascii('ID3'), new Uint8Array([3, 0, 0]), size, frames]));
}

/**
 * WAV PCM de 16 bits a partir de los canales (Float32Array, de -1 a 1), con
 * las etiquetas dentro (título, artista, álbum, año, pista y género).
 */
export function encodeWav(channels, rate = CD_RATE, tags = {}) {
  const n = channels[0].length;
  const ch = channels.length;
  const pcm = new Uint8Array(n * ch * 2);
  const out = new Int16Array(pcm.buffer);
  for (let i = 0; i < n; i += 1) {
    for (let c = 0; c < ch; c += 1) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      out[i * ch + c] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
    }
  }
  const fmt = new Uint8Array(16);
  const v = new DataView(fmt.buffer);
  v.setUint16(0, 1, true); v.setUint16(2, ch, true); v.setUint32(4, rate, true); v.setUint32(8, rate * ch * 2, true); v.setUint16(12, ch * 2, true); v.setUint16(14, 16, true);
  const body = join([ascii('WAVE'), chunk('fmt ', fmt), infoChunk(tags), chunk('data', pcm), id3Chunk(tags)]);
  return join([ascii('RIFF'), u32le(body.length), body]);
}

// Windows-1252: la codificación que esperan los programas de grabación
// antiguos en las listas .m3u y .cue (las tildes y la ñ caben).
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
/** Cambia lo que no cabe en Windows-1252 (letras con otros acentos, emojis…). */
export function cp1252Safe(str) {
  return [...String(str || '')].map((c) => {
    const code = c.codePointAt(0);
    if (code < 0x80 || (code >= 0xa0 && code <= 0xff) || CP1252.includes(c)) return c;
    const plain = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return plain.length && [...plain].every((x) => x.codePointAt(0) < 0x80) ? plain : '_';
  }).join('');
}
/** Texto en bytes de Windows-1252 (para .m3u y .cue). */
export function toCp1252(str) {
  return Uint8Array.from([...cp1252Safe(str)], (c) => {
    const code = c.codePointAt(0);
    const i = CP1252.indexOf(c);
    return i >= 0 && code > 0xff ? 0x80 + i : code;
  });
}

/** Nombre de archivo seguro en Windows: «Título.wav» (o «01 - Título.wav» con número). */
export function wavName(n, title, numbered = false) {
  const clean = cp1252Safe(title || 'Pista').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 100) || 'Pista';
  return numbered ? `${String(n).padStart(2, '0')} - ${clean}.wav` : `${clean}.wav`;
}

/** Nombres de archivo de un CD, sin repetidos (dos canciones con el mismo título). */
export function wavNames(items, numbered = false, withArtist = false) {
  const seen = new Map();
  return items.map((it, i) => {
    let name = wavName(i + 1, withArtist && it.artist ? `${it.artist} - ${it.title}` : it.title, numbered);
    const key = name.toLowerCase();
    const k = (seen.get(key) || 0) + 1;
    seen.set(key, k);
    if (k > 1) name = name.replace(/\.wav$/, ` (${k}).wav`);
    return name;
  });
}

const mmssff = (sec) => {
  const f = Math.round(sec * 75);
  return `${String(Math.floor(f / 4500)).padStart(2, '0')}:${String(Math.floor(f / 75) % 60).padStart(2, '0')}:${String(f % 75).padStart(2, '0')}`;
};

/** Lista .m3u con los archivos en orden (rutas relativas a la carpeta del CD). */
export function m3u(items, names = wavNames(items)) {
  return `#EXTM3U\r\n${items.map((it, i) => `#EXTINF:${Math.round(it.duration || 0)},${it.artist ? `${it.artist} - ` : ''}${it.title}\r\n${names[i]}`).join('\r\n')}\r\n`;
}

/** Hoja .cue de un CD: una pista por archivo WAV. */
export function cue(items, { artist = '', title = '' } = {}, names = wavNames(items)) {
  const q = (s) => String(s || '').replace(/"/g, "'");
  const lines = [];
  if (artist) lines.push(`PERFORMER "${q(artist)}"`);
  if (title) lines.push(`TITLE "${q(title)}"`);
  items.forEach((it, i) => {
    lines.push(`FILE "${names[i]}" WAVE`, `  TRACK ${String(i + 1).padStart(2, '0')} AUDIO`, `    TITLE "${q(it.title)}"`);
    if (it.artist) lines.push(`    PERFORMER "${q(it.artist)}"`);
    if (i > 0) lines.push(`    PREGAP ${mmssff(2)}`);
    lines.push('    INDEX 01 00:00:00');
  });
  return `${lines.join('\r\n')}\r\n`;
}

/** Formato m:ss / h:mm:ss para la interfaz. */
export function clock(sec) {
  const s = Math.round(sec || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

// ------------------------------------------------- limpieza de descargas

// Coletillas habituales de los vídeos y audios descargados.
const JUNK = [
  'official\\s*(music\\s*)?(video|audio|lyric\\s*video|visualizer|videoclip)', '(music|lyric|lyrics)\\s*video', 'video\\s*(oficial|clip)', 'videoclip(\\s*oficial)?',
  'audio(\\s*oficial)?', 'lyrics?', 'letra', 'con\\s*letra', 'visuali[sz]er', 'hd', 'hq', '4k', '1080p', '720p', 'remaster(ed)?(\\s*\\d{4})?(\\s*version)?',
  'explicit', 'clean', 'en\\s*vivo\\s*oficial', 'videoclip\\s*oficial', 'official',
];
const JUNK_RE = new RegExp(`\\s*[([](\\s*(${JUNK.join('|')})\\s*)[)\\]]`, 'gi');

/**
 * Herramientas para corregir los datos de las canciones descargadas. Cada una
 * recibe { title, artist, file } y devuelve los campos que cambian.
 */
export const SONG_TOOLS = {
  /** Quita «(Official Video)», «[HD]», «(Letra)», « | Canal»… del título. */
  clean: ({ title }) => ({
    title: String(title || '').replace(JUNK_RE, '').replace(/\s+[|｜]\s+.*$/, '').replace(/\s+-\s+(YouTube|Topic)$/i, '')
      .replace(/\s*\.(mp3|m4a|wav|flac|webm|opus|ogg)$/i, '').replace(/\s{2,}/g, ' ').trim() || title,
  }),
  /** «Artista - Título» (del título actual o del nombre del archivo). */
  split: ({ title, artist, file }) => {
    for (const src of [title, String(file || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ')]) {
      const m = /^\s*(?:\d{1,3}\s*[-.)]\s*)?(.+?)\s+[-–—]\s+(.+?)\s*$/.exec(src || '');
      if (m) return { artist: m[1].trim(), ...SONG_TOOLS.clean({ title: m[2] }) };
    }
    return { artist, title };
  },
  /** Título sacado del nombre del archivo. */
  fromFile: ({ file }) => ({ title: String(file || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[-.)]\s*/, '').trim() }),
  swap: ({ title, artist }) => ({ title: artist || '', artist: title || '' }),
  /** Quita « - Topic» y «VEVO» del artista (canales de YouTube). */
  cleanArtist: ({ artist }) => ({ artist: String(artist || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s*(Official|Oficial)$/i, '').trim() }),
};

/**
 * AIFF sin comprimir (el navegador no lo decodifica): { rate, channels }
 * con las muestras en Float32Array. null si no es un AIFF que se entienda.
 */
export function decodeAiff(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const id = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (id(0) !== 'FORM' || !/AIF[FC]/.test(id(8))) return null;
  let p = 12;
  let ch = 0; let frames = 0; let bits = 0; let rate = 0; let data = -1; let little = false;
  while (p + 8 <= bytes.length) {
    const cid = id(p);
    const len = v.getUint32(p + 4);
    if (cid === 'COMM') {
      ch = v.getUint16(p + 8); frames = v.getUint32(p + 10); bits = v.getUint16(p + 14);
      const exp = v.getUint16(p + 16) & 0x7fff;
      const mant = v.getUint32(p + 18) * 2 ** 32 + v.getUint32(p + 22);
      rate = Math.round(mant * 2 ** (exp - 16383 - 63));
      if (id(8) === 'AIFC' && len >= 22) {
        const comp = id(p + 26);
        if (comp === 'sowt') little = true; else if (comp !== 'NONE') return null;
      }
    } else if (cid === 'SSND') data = p + 16 + v.getUint32(p + 8);
    p += 8 + len + (len & 1);
  }
  if (!ch || !rate || data < 0 || ![8, 16, 24, 32].includes(bits)) return null;
  const size = bits / 8;
  const n = Math.min(frames, Math.floor((bytes.length - data) / (size * ch)));
  const channels = Array.from({ length: ch }, () => new Float32Array(n));
  for (let i = 0; i < n; i += 1) {
    for (let c = 0; c < ch; c += 1) {
      const o = data + (i * ch + c) * size;
      let s;
      if (size === 1) s = v.getInt8(o) / 128;
      else if (size === 2) s = v.getInt16(o, little) / 32768;
      else if (size === 3) {
        const [a, b, d] = little ? [bytes[o + 2], bytes[o + 1], bytes[o]] : [bytes[o], bytes[o + 1], bytes[o + 2]];
        s = (((a << 24) | (b << 16) | (d << 8)) >> 8) / 8388608;
      } else s = v.getInt32(o, little) / 2147483648;
      channels[c][i] = s;
    }
  }
  return { rate, channels };
}
