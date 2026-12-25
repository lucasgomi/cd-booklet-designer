// Un CD de audio visto por dentro: sectores, lo que cabe de verdad, cómo se unen las
// pistas y las hojas .cue. Sin interfaz ni archivos, para poder probarlo.
import { MIN_TRACK_SECTORS, SECTOR, SECTORS_PER_SEC, padToSector } from './disc-burn.js';

/** Sectores de música que caben (hasta donde empieza la salida del disco). */
export const DISC_SECTORS = { 80: 359847, 74: 333000 };
export const capacitySec = (min) => (DISC_SECTORS[min] || DISC_SECTORS[80]) / SECTORS_PER_SEC;
/** Lo que ocupa una canción en el CD: sectores enteros y 4 segundos como poco. */
export const trackSec = (sec) => Math.max(MIN_TRACK_SECTORS, Math.ceil((sec || 0) * SECTORS_PER_SEC - 1e-6)) / SECTORS_PER_SEC;

/**
 * Une las pistas a sectores enteros. Con pausa, cada una se rellena con silencio. Sin
 * ella, las muestras que no llenan el último sector pasan al principio de la siguiente:
 * si se rellenaran, en un directo se oiría un chasquido entre canciones.
 */
export function sectorJoiner(gapSec = 0) {
  let carry = new Uint8Array(0);
  return {
    add(pcm, last = false) {
      let all = pcm;
      if (carry.length) { all = new Uint8Array(carry.length + pcm.length); all.set(carry); all.set(pcm, carry.length); }
      const whole = Math.floor(all.length / SECTOR);
      if (last || gapSec > 0 || whole < MIN_TRACK_SECTORS) { carry = new Uint8Array(0); return padToSector(all); }
      carry = all.slice(whole * SECTOR);
      return all.subarray(0, whole * SECTOR);
    },
  };
}

/** Posición mm:ss:ff (75 cuadros por segundo). */
export function msf(sectors) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(sectors / 4500))}:${p(Math.floor(sectors / 75) % 60)}:${p(sectors % 75)}`;
}
const quote = (s) => `"${String(s).replace(/"/g, "'").replace(/[\u0000-\u001f]+/g, ' ').trim()}"`;

/**
 * Hoja .cue. tracks: [{ title, artist, sectors, gap }], con `gap` en sectores de silencio
 * antes de la pista. Con `file`, todo va en un .bin; si no, cada pista tiene su `file` .wav.
 * Los programas que graban CD-Text lo sacan de estos títulos.
 */
export function cueSheet({ title = '', artist = '', year = '', genre = '', file = '', tracks }) {
  const out = [];
  if (genre) out.push(`REM GENRE ${quote(genre)}`);
  if (year) out.push(`REM DATE ${String(year).replace(/[^\d-]/g, '').slice(0, 10)}`);
  if (artist) out.push(`PERFORMER ${quote(artist)}`);
  if (title) out.push(`TITLE ${quote(title)}`);
  if (file) out.push(`FILE ${quote(file)} BINARY`);
  let at = 0;
  tracks.forEach((t, i) => {
    if (!file) out.push(`FILE ${quote(t.file)} WAVE`);
    out.push(`  TRACK ${String(i + 1).padStart(2, '0')} AUDIO`);
    if (t.title) out.push(`    TITLE ${quote(t.title)}`);
    if (t.artist) out.push(`    PERFORMER ${quote(t.artist)}`);
    if (t.gap && file) { out.push(`    INDEX 00 ${msf(at)}`); at += t.gap; } else if (t.gap) out.push(`    PREGAP ${msf(t.gap)}`);
    out.push(`    INDEX 01 ${msf(file ? at : 0)}`);
    at += t.sectors;
  });
  const text = `${out.join('\r\n')}\r\n`;
  return /[^\x00-\x7f]/.test(text) ? `\ufeff${text}` : text; // con acentos, que se sepa que es UTF-8
}

/**
 * Reparto equilibrado: los mismos discos que llenando uno tras otro, en el mismo orden,
 * pero con duraciones parecidas. Devuelve los índices donde empieza cada disco (sin el 0).
 */
export function balancedBreaks(lengths, { limitSec, gapSec }) {
  const cut = (max) => {
    const starts = [];
    let total = 0;
    lengths.forEach((d, i) => {
      if (i && total + gapSec + d > max) { starts.push(i); total = d; } else total += (i ? gapSec : 0) + d;
    });
    return starts;
  };
  const discs = cut(limitSec).length;
  if (!discs) return [];
  let lo = Math.max(...lengths);
  let hi = limitSec;
  if (lo > hi) return cut(limitSec);
  for (let i = 0; i < 40; i += 1) { const mid = (lo + hi) / 2; if (cut(mid).length > discs) lo = mid; else hi = mid; }
  return cut(hi);
}

/** Orden que llena menos CDs (de la más larga a la más corta, en el primero donde quepa). */
export function packOrder(lengths, { limitSec, gapSec }) {
  const discs = [];
  lengths.map((d, i) => [d, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([d, i]) => {
    let disc = discs.find((x) => x.total + gapSec + d <= limitSec);
    if (!disc) { disc = { total: -gapSec, items: [] }; discs.push(disc); }
    disc.total += gapSec + d;
    disc.items.push(i);
  });
  return discs.flatMap((x) => x.items.sort((a, b) => a - b));
}
