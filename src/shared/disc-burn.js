// Grabación directa de CDs de audio (escritorio, Windows con IMAPI2).
// Aquí está lo que no depende de Electron ni de Windows, para poder
// probarlo: el PCM de cada pista, el protocolo de líneas JSON con el script
// de PowerShell, los argumentos y el trabajo que se le pasa, y los textos.

import { CD_RATE } from './audio-cd.js';
import { toCdPcm } from './audio/dsp.js';
import { errorText } from './error-text.js';

/** Un sector de CD de audio: 588 muestras estéreo de 16 bits. */
export const SECTOR = 2352;
/** Sectores por segundo (1x). */
export const SECTORS_PER_SEC = 75;
/** Pausa que pone Track-At-Once delante de cada pista (2 s). */
export const PREGAP_SECTORS = 150;
/** Lo más corto que admite el estándar para una pista (4 s). */
export const MIN_TRACK_SECTORS = 4 * SECTORS_PER_SEC;
export const MAX_TRACKS = 99;

/** Bytes rellenados hasta un múltiplo de sector (y al menos `minSectors`). */
export function paddedLength(bytes, minSectors = MIN_TRACK_SECTORS) {
  const sectors = Math.max(minSectors, Math.ceil(bytes / SECTOR));
  return sectors * SECTOR;
}

/** Copia `pcm` con silencio al final hasta un múltiplo de 2352 bytes. */
export function padToSector(pcm, minSectors = MIN_TRACK_SECTORS) {
  const len = paddedLength(pcm.length, minSectors);
  if (len === pcm.length) return pcm;
  const out = new Uint8Array(len);
  out.set(pcm);
  return out;
}

/**
 * PCM crudo de una pista de CD (44,1 kHz, 16 bits, estéreo, little-endian,
 * sin cabecera) a partir de los canales en Float32Array, rellenado a sector.
 */
export function cdTrackPcm(channels) {
  return padToSector(toCdPcm(channels));
}

/** Sectores que ocupa un disco con estas pistas (cada una con su pausa de 2 s). */
export function discSectors(trackBytes) {
  return trackBytes.reduce((n, b) => n + Math.ceil(b / SECTOR) + PREGAP_SECTORS, 0);
}

/** Segundos de audio que caben en estos sectores. */
export const sectorsToSeconds = (s) => Math.floor((s || 0) / SECTORS_PER_SEC);
/** Velocidad «24x» → sectores por segundo para IMAPI. */
export const speedToSectors = (x) => Math.round(x * SECTORS_PER_SEC);
/** Bytes de PCM de CD que ocupan estos segundos. */

// ------------------------------------------------------ protocolo JSON

/**
 * Lector de la salida del script: una línea, un objeto JSON. Junta los trozos
 * que llegan partidos, admite \r\n y BOM, y lo que no es JSON lo pasa como
 * { type: 'log', text } (avisos de PowerShell). Devuelve { push, end }.
 */
export function createLineParser(onMessage) {
  let buf = '';
  const line = (raw) => {
    const text = raw.replace(/^\uFEFF/, '').trim();
    if (!text) return;
    let msg = null;
    if (text.startsWith('{')) {
      try { msg = JSON.parse(text); } catch { msg = null; }
    }
    onMessage(msg && typeof msg === 'object' && typeof msg.type === 'string' ? msg : { type: 'log', text });
  };
  return {
    push(chunk) {
      buf += typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk);
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        line(buf.slice(0, i));
        buf = buf.slice(i + 1);
      }
    },
    end() {
      if (buf) line(buf);
      buf = '';
    },
  };
}

// ------------------------------------------------ argumentos y trabajo

const CONTROL = /[\u0000-\u001f\u007f]/;
const isAbsolute = (p) => /^[A-Za-z]:\\/.test(p) || p.startsWith('/') || p.startsWith('\\\\');

/** Una ruta que se puede pasar tal cual como argumento (sin comillas ni saltos). */
export function checkPath(p, what = 'ruta') {
  if (typeof p !== 'string' || !p || p.length > 1000 || CONTROL.test(p) || p.includes('"') || !isAbsolute(p)) {
    throw new Error(`${what} no válida`);
  }
  return p;
}

/**
 * Argumentos para powershell.exe. Cada uno va en su propio elemento (se
 * lanza sin shell): nada de lo que escribe el usuario se mete en código.
 * El trabajo (pistas, unidad…) va en un JSON aparte que lee el script.
 */
export function powershellArgs(script, action, jobFile = null) {
  if (!['drives', 'burn'].includes(action)) throw new Error('acción no válida');
  const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', checkPath(script, 'script'), '-Action', action];
  if (action === 'burn') args.push('-JobFile', checkPath(jobFile, 'archivo del trabajo'));
  return args;
}

/** Identificador de grabadora de IMAPI2 (p. ej. «\\?\scsi#cdrom&ven_…#{53f5…}»). */
export function checkDriveId(id) {
  if (typeof id !== 'string' || !id || id.length > 512 || CONTROL.test(id)) throw new Error('grabadora no válida');
  return id;
}

/**
 * Comprueba y normaliza el trabajo de grabación antes de escribirlo:
 * { drive, tracks: [rutas .pcm], mode ('dao' | 'tao'), verify, speed (x, 0 = la máxima), eject, cancelFile }.
 */
export function makeBurnJob({ drive, tracks, mode = 'tao', verify = false, speed = 0, eject = true, cancelFile }) {
  if (!Array.isArray(tracks) || !tracks.length) throw new Error('no hay pistas');
  if (tracks.length > MAX_TRACKS) throw new Error(`Un CD de audio admite como máximo ${MAX_TRACKS} pistas.`);
  const x = Number(speed) || 0;
  if (!Number.isInteger(x) || x < 0 || x > 100) throw new Error('velocidad no válida');
  if (!['dao', 'tao'].includes(mode)) throw new Error('modo de grabación no válido');
  return {
    version: 1,
    mode,
    verify: !!verify,
    drive: checkDriveId(drive),
    tracks: tracks.map((p) => checkPath(p, 'pista')),
    speedSectors: x ? speedToSectors(x) : 0,
    eject: !!eject,
    cancelFile: checkPath(cancelFile, 'archivo de cancelar'),
  };
}

// ------------------------------------------------------------- textos

/** Estado del disco metido, en palabras. */
export const MEDIA_TEXT = {
  blank: 'CD vacío, listo para grabar',
  none: 'No hay ningún disco en la grabadora',
  busy: 'La grabadora está leyendo el disco…',
  upsideDown: 'El disco está insertado al revés',
  full: 'El CD contiene datos y está finalizado: inserta uno vacío',
  appendable: 'El CD contiene datos: un CD-Audio necesita un disco vacío',
  rewritableUsed: 'El CD regrabable contiene datos: bórralo antes desde el Explorador de Windows, con «Borrar este disco»',
  notCd: 'El disco no es un CD grabable (puede ser un DVD o un CD prensado)',
  unsupported: 'Esta grabadora no puede grabar un CD-Audio en ese disco',
  unknown: 'No se ha podido identificar el disco',
};

/** Códigos de error del script → texto para la interfaz. */
const ERROR_TEXT = {
  platform: 'La grabación directa solo está disponible en la aplicación de Windows.',
  noimapi: 'El servicio de grabación de Windows (IMAPI2) no está disponible en este equipo.',
  nodrives: 'No se ha encontrado ninguna grabadora de CD.',
  drive: 'No se puede acceder a la grabadora. Puede estar desconectada o en uso por otro programa.',
  noaudio: 'Esta grabadora no puede grabar CD-Audio.',
  media: 'El disco no admite la grabación de un CD-Audio: inserta un CD-R o CD-RW vacío.',
  prepare: 'Windows no ha podido preparar la grabación. El CD no se ha modificado. Vuelve a intentarlo.',
  notblank: 'El CD no está vacío.',
  nospace: 'Las canciones superan la capacidad del CD.',
  nodao: 'Esta grabadora no admite la grabación sin interrupciones con este disco. Elige «Pista a pista».',
  image: 'Windows no ha podido preparar la grabación sin interrupciones. El CD no se ha modificado. Prueba con «Pista a pista».',
  job: 'Los datos de la grabación no son válidos.',
  track: 'Una de las pistas preparadas no es válida.',
  helper: 'No se han podido preparar las pistas para la grabación (PowerShell sin Add-Type).',
  cancelled: 'Grabación cancelada.',
  write: 'La grabación ha fallado.',
  powershell: 'No se ha podido iniciar PowerShell, necesario para la grabación.',
  busy: 'Ya hay una grabación en curso.',
};

/** Texto de un error del script ({ code, message, hresult }). */
export function burnErrorText(err) {
  if (!err) return 'Error desconocido.';
  const base = ERROR_TEXT[err.code] || (err.message ? errorText(err.message) : 'Error desconocido.');
  const extra = err.code === 'nospace' && err.needed && err.free != null
    ? ` Se necesitan ${Math.ceil(err.needed / SECTORS_PER_SEC / 60)} min y hay ${Math.floor(err.free / SECTORS_PER_SEC / 60)} disponibles.`
    : '';
  const detail = err.code && ERROR_TEXT[err.code] && err.message && err.code !== 'cancelled' && err.code !== 'nospace' ? (err.hresult ? ` Código de error de Windows: ${err.hresult}.` : '') : '';
  return base + extra + detail;
}

/** Nombre de la grabadora para la lista: «D: · Marca Modelo». */
export function driveLabel(d) {
  const name = [d.vendor, d.product].map((s) => String(s || '').trim()).filter(Boolean).join(' ') || 'Grabadora';
  const letter = (d.letters || [])[0];
  return letter ? `${letter.replace(/\\$/, '')} · ${name}` : name;
}

/** Fase del progreso → texto. */
export const PHASE_TEXT = {
  decoding: 'Preparando las pistas',
  preparing: 'Preparando el CD',
  writing: 'Grabando',
  closing: 'Finalizando el disco (puede tardar varios minutos)',
  verifying: 'Verificando las pistas',
  ejecting: 'Expulsando el disco',
};
