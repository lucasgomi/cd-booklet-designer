// Comprobaciones de lo que llega de la interfaz. Sin Electron, para poder probarlas.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Enlaces que se pueden abrir en el navegador: sólo https y sin usuario ni contraseña. */
export function externalUrl(raw) {
  try {
    const u = new URL(String(raw));
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

/** ¿Es una página de la propia app (dentro de `root`)? */
export function isAppPage(url, root) {
  try {
    const u = new URL(String(url));
    if (u.protocol !== 'file:' || u.host) return false;
    const rel = path.relative(root, fileURLToPath(u));
    return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
  } catch {
    return false;
  }
}

const clamp = (v, min, max, def) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Number(v))) : def);

/** Deja los datos de una exportación dentro de lo razonable (el tamaño decide la memoria). */
export function checkPayload(payload) {
  if (!payload || typeof payload !== 'object' || !payload.state || typeof payload.state !== 'object') throw new Error('Datos de exportación no válidos.');
  const out = { ...payload, dpi: Math.round(clamp(payload.dpi, 72, 600, 300)), quality: Math.round(clamp(payload.quality, 1, 100, 92)) };
  if (payload.sheet) out.sheet = { ...payload.sheet, diameter: clamp(payload.sheet.diameter, 20, 130, 117) };
  if (payload.spread) out.spread = [].concat(payload.spread).slice(0, 2);
  return out;
}

/** Audio al que apunta un .cue: nunca en otra máquina (una ruta de red mandaría la sesión de Windows). */
export function cueAudioPath(cueFile, name, p = path) {
  if (/^[\\/]{2}/.test(name) || /^[a-z][a-z0-9+.-]+:/i.test(name.replace(/^[a-z]:[\\/]/i, ''))) return null;
  return p.resolve(p.dirname(cueFile), name);
}
