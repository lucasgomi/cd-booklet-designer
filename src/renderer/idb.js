// Base de datos del navegador (IndexedDB) compartida: copias automáticas,
// biblioteca de proyectos y versiones. Funciona igual en escritorio y web.
import { isBetaUrl } from '../shared/channel.js';

const DB = isBetaUrl(import.meta.url) ? 'cdbook-beta' : 'cdbook';
const VERSION = 4;
export const STORES = ['autosave', 'projects', 'versions', 'designs', 'fonts', 'cards', 'resources'];

/** La ficha de un proyecto: todo menos su contenido, que con fotos son muchos megas. */
export const cardOf = ({ data, ...card }) => card;

let opening = null;
export function openDb() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const had = new Set(db.objectStoreNames);
      for (const name of STORES) if (!had.has(name)) db.createObjectStore(name);
      if (had.has('projects') && !had.has('cards')) { // antes no había fichas: se sacan de los proyectos
        const cards = req.transaction.objectStore('cards');
        req.transaction.objectStore('projects').openCursor().onsuccess = (e) => {
          const at = e.target.result;
          if (at) { cards.put(cardOf(at.value), at.key); at.continue(); }
        };
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); opening = null; };
      resolve(db);
    };
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening;
}

/** Ejecuta fn(objectStore…) en una transacción (de uno o varios almacenes) y devuelve su resultado. */
export async function tx(store, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const out = fn(...[store].flat().map((name) => t.objectStore(name)));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
