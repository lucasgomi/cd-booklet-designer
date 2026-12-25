// Guardado automático: cada pocos segundos se guarda una copia del proyecto
// en el navegador (IndexedDB), para recuperar el trabajo si se cierra la app,
// la pestaña o se recarga el móvil sin guardar. Funciona igual en escritorio y web.
import { store, subscribe } from './store.js';

import { tx as dbTx } from './idb.js';

const STORE = 'autosave';
const KEEP = 3;      // copias de sesiones anteriores que se conservan
const DELAY = 1500;  // ms sin cambios antes de guardar
const session = String(Date.now());

const MAX_WAIT = 10000; // sin parar de editar, se guarda igualmente cada 10 s

const tx = (mode, fn) => dbTx(STORE, mode, fn);

// Mientras esta ventana esté abierta tiene un cerrojo con su nombre: así otra pestaña
// sabe que este trabajo sigue vivo y no lo ofrece como perdido.
navigator.locks?.request(`cdb-session-${session}`, () => new Promise(() => {})).catch(() => {});
async function liveSessions() {
  try {
    const { held } = await navigator.locks.query();
    return new Set(held.map((l) => l.name.replace('cdb-session-', '')));
  } catch { return new Set(); }
}

/** Copias de sesiones anteriores con cambios sin guardar, la más reciente primero. */
export async function pendingRecoveries() {
  try {
    const live = await liveSessions();
    const all = await tx('readonly', (s) => s.getAll());
    return (all || []).filter((r) => r.session !== session && r.dirty && !live.has(r.session)).sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

export async function forget(id) {
  try { await tx('readwrite', (s) => s.delete(id)); } catch { /* sin IndexedDB */ }
}

async function prune() {
  for (const r of (await pendingRecoveries()).slice(KEEP)) await forget(r.session);
}

/** Hora de la última copia automática y si la última ha fallado. */
export const backup = { at: 0, failed: false };

/** Empieza a guardar: sólo cuando hay cambios sin guardar; al guardar, se borra la copia. */
export function startAutosave(serialize, name) {
  let timer = null;
  let since = 0; // primer cambio que aún no está en la copia
  const write = async () => {
    clearTimeout(timer);
    timer = null;
    since = 0;
    try {
      await tx('readwrite', (s) => s.put({ session, at: Date.now(), dirty: true, name: name(), path: store.filePath, data: serialize() }, session));
      Object.assign(backup, { at: Date.now(), failed: false });
      if (!store.dirty) await forget(session); // se ha guardado mientras
    } catch { backup.failed = true; }
    document.dispatchEvent(new CustomEvent('cdb-backup'));
  };
  subscribe(() => {
    clearTimeout(timer);
    timer = null;
    if (store.dirty) {
      since ||= Date.now();
      timer = setTimeout(write, Math.max(0, Math.min(DELAY, since + MAX_WAIT - Date.now())));
    } else { since = 0; backup.at = 0; forget(session); } // guardado o recién abierto: nada que recuperar
  });
  // El móvil puede cerrar la pestaña sin avisar: al esconderla, lo pendiente se guarda ya.
  const flush = () => { if (timer) write(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);
  prune();
}
