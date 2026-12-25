// Estado de la aplicación + historial para deshacer/rehacer.
import { defaultState, normalizeState } from '../shared/model.js';
import { assetIds } from '../shared/project-file.js';

const HISTORY_LIMIT = 80;
const COALESCE_MS = 900;

export const store = {
  state: defaultState(),
  assets: {},          // id -> data URL de lo que se ve (las fotos, ya retocadas)
  originals: {},       // id -> data URL sin retocar, sólo de las retocadas (photo-looks.js)
  filePath: null,
  dirty: false,
  projectId: null,     // id en la biblioteca de proyectos recientes (library.js)
};

const listeners = new Set();
let past = [];
let future = [];
let lastKey = null;
let lastTime = 0;
let current = JSON.stringify(store.state);
let clean = current; // lo que hay guardado; null si hay que guardar de todas formas

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(detail) {
  for (const fn of listeners) fn(detail);
}

function setDirty(value) {
  if (store.dirty === value) return;
  store.dirty = value;
  window.api?.setDirty(value);
  emit({ title: true });
}

/**
 * Aplica un cambio. `key` agrupa cambios seguidos del mismo campo (p. ej.
 * al escribir) en un solo paso de deshacer. `rebuild` indica qué paneles
 * deben redibujarse: 'tracks', 'design', 'images', 'disc', 'booklet' o true (todos).
 */
export function commit(mutate, { key = null, rebuild = false } = {}) {
  mutate(store.state);
  const next = JSON.stringify(store.state);
  if (next === current) { emit({ rebuild }); return; }
  const now = Date.now();
  if (!(key && key === lastKey && now - lastTime < COALESCE_MS)) {
    past.push(current);
    if (past.length > HISTORY_LIMIT) past.shift();
  }
  future = [];
  current = next;
  lastKey = key;
  lastTime = now;
  setDirty(current !== clean);
  emit({ rebuild });
}

export function undo() {
  if (!past.length) return false;
  future.push(current);
  current = past.pop();
  store.state = JSON.parse(current);
  lastKey = null;
  setDirty(current !== clean); // volver justo a lo guardado no deja nada pendiente
  emit({ rebuild: true });
  return true;
}

export function redo() {
  if (!future.length) return false;
  past.push(current);
  current = future.pop();
  store.state = JSON.parse(current);
  lastKey = null;
  setDirty(current !== clean);
  emit({ rebuild: true });
  return true;
}

/** Carga un proyecto entero (nuevo, abierto o ejemplo). */
export function loadProject(state, assets = {}, filePath = null, projectId = null) {
  store.projectId = projectId || `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  store.state = normalizeState(state);
  store.assets = { ...assets };
  store.originals = {};
  store.filePath = filePath;
  past = [];
  future = [];
  lastKey = null;
  current = JSON.stringify(store.state);
  clean = current;
  store.dirty = true; // fuerza la notificación
  setDirty(false);
  emit({ rebuild: true });
}

/** Marca el proyecto con cambios sin guardar (p. ej. tras recuperar una copia automática). */
export function markDirty() {
  clean = null;
  setDirty(true);
}

/** El estado de ahora, para saber luego si ha cambiado. */
export const snapshot = () => current;

/** `saved` es lo que se guardó: si se ha seguido editando mientras, aún quedan cambios. */
export function markSaved(filePath, saved = current) {
  store.filePath = filePath;
  clean = saved;
  setDirty(current !== saved);
  emit({ title: true });
}

export function addAsset(id, dataUrl) {
  store.assets[id] = dataUrl;
  delete store.originals[id];
}

/** La foto sin retocar. */
export const originalAsset = (id) => store.originals[id] || store.assets[id];
/** Pone lo que se ve de una foto (null: la original) y repinta. */
export function showAsset(id, url) {
  const src = originalAsset(id);
  if (url) { store.originals[id] = src; store.assets[id] = url; } else { store.assets[id] = src; delete store.originals[id]; }
  emit({ rebuild: 'images' });
}

/** Imágenes en uso, tal como se ven (para pintar y exportar). */
export function usedAssets(state = store.state) {
  const ids = new Set(assetIds(state));
  return Object.fromEntries(Object.entries(store.assets).filter(([id]) => ids.has(id)));
}

/** Imágenes en uso sin retocar: las que se guardan en el proyecto. */
export function savedAssets(state = store.state) {
  return { ...usedAssets(state), ...Object.fromEntries(Object.entries(store.originals).filter(([id]) => assetIds(state).includes(id))) };
}
