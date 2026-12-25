// Archivos del usuario: escritura segura y rutas que la interfaz puede usar.
import fs from 'node:fs/promises';
import path from 'node:path';

const queue = new Map(); // ruta -> última escritura pendiente
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** En Windows un antivirus puede tener el archivo cogido un momento. */
async function rename(from, to) {
  for (let i = 0; ; i += 1) {
    try { return await fs.rename(from, to); } catch (err) {
      if (i >= 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) throw err;
      await wait(60 * (i + 1));
    }
  }
}

async function write(file, data) {
  // Si es un enlace, se cambia el archivo al que apunta y no el enlace.
  const target = await fs.realpath(file).catch(() => file);
  const tmp = path.join(path.dirname(target), `.${path.basename(target).slice(0, 80)}.${process.pid}-${Date.now().toString(36)}.tmp`);
  try {
    const fd = await fs.open(tmp, 'wx');
    try { await fd.writeFile(data); await fd.sync(); } finally { await fd.close(); }
    await rename(tmp, target);
  } catch (err) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw err;
  }
}

/**
 * Escribe en un archivo aparte y lo cambia de golpe: si se va la luz o se llena el
 * disco a mitad, el archivo de antes sigue entero. Dos guardados seguidos van en fila.
 */
export function writeAtomic(file, data) {
  const key = path.resolve(file);
  const job = (queue.get(key) || Promise.resolve()).catch(() => {}).then(() => write(key, data));
  queue.set(key, job);
  const clean = () => { if (queue.get(key) === job) queue.delete(key); };
  job.then(clean, clean);
  return job;
}

/** Lee un archivo si no pasa de `maxBytes`. */
export async function readLimited(file, maxBytes) {
  const info = await fs.stat(file);
  if (!info.isFile()) throw new Error('No es un archivo.');
  if (info.size > maxBytes) throw new Error(`El archivo es demasiado grande (${Math.round(info.size / 1048576)} MB).`);
  return fs.readFile(file);
}

/** Rutas que han salido de un diálogo o de un archivo abierto: sólo ésas se usan sin preguntar. */
export function createGrants() {
  const known = new Set();
  const key = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  const valid = (p) => typeof p === 'string' && p.length < 4096 && !p.includes('\0') && path.isAbsolute(p);
  return {
    add(p) { if (valid(p)) known.add(key(p)); return p; },
    has: (p) => valid(p) && known.has(key(p)),
    /** Un proyecto de otro día se puede volver a guardar en su sitio si sigue ahí. */
    async canSaveProject(p) {
      if (!valid(p)) return false;
      if (known.has(key(p))) return true;
      return path.extname(p).toLowerCase() === '.cdbook' && fs.stat(p).then((s) => s.isFile(), () => false);
    },
  };
}
