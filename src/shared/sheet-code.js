// Código de la hoja de pegatinas: cuatro letras o números que se imprimen en
// un hueco vacío de la hoja («K7-M3»). Las dos primeras son de esa hoja y no
// cambian; las otras dos dicen el formato y qué pegatinas están gastadas. Al ir
// todo dentro, vale en cualquier equipo, aunque la app no conozca la hoja. Puro.
import { sheetPreset } from './disc-label.js';

// Sin 0/O ni 1/I, que se confunden al copiarlos a mano.
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// El orden forma parte del código: los formatos nuevos, al final (hasta 8).
const FORMATS = ['a4-3', 'a4-2', 'a4-1', 'letter-2'];

const check = (id, body) => (ABC.indexOf(id[0]) * 7 + ABC.indexOf(id[1]) * 11 + body * 5 + (body >> 3)) % 16;

/** Identificador nuevo de dos caracteres, distinto de los que ya se conocen. */
export function newSheetId(taken = [], random = Math.random) {
  let id = '';
  for (let i = 0; i < 200; i += 1) {
    id = ABC[Math.floor(random() * 32)] + ABC[Math.floor(random() * 32)];
    if (!taken.includes(id)) break;
  }
  return id;
}

/** Código de una hoja con esas pegatinas gastadas, o '' si el formato no tiene. */
export function encodeSheet({ id, sheetId, used = [] }) {
  const f = FORMATS.indexOf(sheetId);
  if (f < 0 || !/^..$/.test(id || '') || [...id].some((c) => !ABC.includes(c))) return '';
  const mask = used.reduce((m, i) => (i >= 0 && i < 3 ? m | (1 << i) : m), 0);
  const body = (f << 3) | mask;
  const n = (body << 4) | check(id, body);
  return `${id}-${ABC[n >> 5]}${ABC[n & 31]}`;
}

/** Lee un código escrito a mano: { id, sheetId, used } o null si está mal copiado. */
export function decodeSheet(text) {
  const s = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (s.length !== 4 || [...s].some((c) => !ABC.includes(c))) return null;
  const id = s.slice(0, 2);
  const n = (ABC.indexOf(s[2]) << 5) | ABC.indexOf(s[3]);
  const body = n >> 4;
  const sheetId = FORMATS[body >> 3];
  if (!sheetId || check(id, body) !== (n & 15)) return null;
  const used = [0, 1, 2].filter((i) => body & (1 << i));
  return used.every((i) => i < sheetPreset(sheetId).slots.length) ? { id, sheetId, used } : null;
}
