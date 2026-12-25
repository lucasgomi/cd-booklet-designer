// Biblioteca de proyectos recientes y versiones, en el navegador (IndexedDB).
// Cada proyecto con contenido se guarda solo unos segundos después de cada
// cambio (con una miniatura), y cada cierto tiempo se apunta una versión para
// poder volver atrás. No sustituye al archivo .cdbook: es una ayuda local.
import { store, subscribe } from './store.js';
import { tx } from './idb.js';
import { FILE_FORMAT, FILE_VERSION } from '../shared/model.js';
import { loadHtmlToImage } from './font-embed.js';

const MAX_PROJECTS = 40;
const MAX_VERSIONS = 15;
const VERSION_EVERY = 10 * 60 * 1000; // una versión cada 10 minutos de trabajo
const DELAY = 2500;

let serializeFn = () => '';
let nameFn = () => '';
let timer = null;
let lastSaved = '';

/** ¿Merece la pena guardarlo? (un proyecto vacío no entra en la lista). */
function hasContent(state) {
  const d = state.disc;
  return !!(state.tracks.length || d.artist || d.title || state.layers?.length || state.images.cover || state.images.background);
}

export async function listProjects() {
  try {
    const all = await tx('projects', 'readonly', (s) => s.getAll());
    return (all || []).sort((a, b) => b.at - a.at);
  } catch { return []; }
}

export async function getProject(id) {
  try { return await tx('projects', 'readonly', (s) => s.get(id)); } catch { return null; }
}

export async function listVersions(id) {
  try {
    const all = await tx('versions', 'readonly', (s) => s.getAll());
    return (all || []).filter((v) => v.project === id).sort((a, b) => b.at - a.at);
  } catch { return []; }
}

export async function deleteProject(id) {
  const versions = await listVersions(id);
  await tx('projects', 'readwrite', (s) => s.delete(id)).catch(() => {});
  await tx('versions', 'readwrite', (s) => { for (const v of versions) s.delete(v.key); }).catch(() => {});
}

export async function renameProject(id, name) {
  const p = await getProject(id);
  if (!p) return;
  p.name = name;
  p.customName = true;
  await tx('projects', 'readwrite', (s) => s.put(p, id));
}

export async function duplicateProject(id) {
  const p = await getProject(id);
  if (!p) return null;
  const copy = { ...p, id: `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: `${p.name} (copia)`, customName: true, path: null, at: Date.now() };
  await tx('projects', 'readwrite', (s) => s.put(copy, copy.id));
  return copy;
}

/** Miniatura JPEG pequeña de la hoja que se ve en la vista previa. */
async function thumbnail() {
  const sheet = document.querySelector('#sheet-host .cdb-sheet');
  if (!sheet || document.hidden) return null;
  try {
    await loadHtmlToImage();
    // Sin incrustar tipografías: para una miniatura basta y es mucho más rápido.
    const clone = sheet.cloneNode(true);
    clone.querySelectorAll('.cdb-safe, .cdb-fold, .cdb-handle, .cdb-guide').forEach((e) => e.remove());
    clone.querySelectorAll('.selected').forEach((e) => e.classList.remove('selected'));
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-30000px;top:0';
    host.appendChild(clone);
    document.body.appendChild(host);
    // Se mide la copia: en Inicio, la hoja de verdad está oculta y mide cero.
    const w = clone.offsetWidth;
    const h = clone.offsetHeight;
    try {
      if (!w || !h) return null;
      return await window.htmlToImage.toJpeg(clone, { width: w, height: h, pixelRatio: 240 / Math.max(w, h), quality: 0.72, skipFonts: true, backgroundColor: '#ffffff', cacheBust: false });
    } finally { host.remove(); }
  } catch { return null; }
}

async function saveNow({ forceVersion = false } = {}) {
  // Sin tocar (p. ej. el ejemplo del primer arranque) no entra en la lista:
  // sólo lo que tiene cambios o se abrió de un archivo.
  if (!store.projectId || !hasContent(store.state) || !(store.dirty || store.filePath || forceVersion)) return;
  const data = serializeFn();
  if (data === lastSaved && !forceVersion) return;
  const id = store.projectId;
  const prev = await getProject(id);
  const thumb = await thumbnail() || prev?.thumb || null;
  const now = Date.now();
  const entry = {
    id, at: now, data, thumb,
    name: prev?.customName ? prev.name : nameFn(),
    customName: !!prev?.customName,
    path: store.filePath || prev?.path || null,
    tracks: store.state.tracks.length,
    template: store.state.templateId,
    created: prev?.created || now,
  };
  try {
    await tx('projects', 'readwrite', (s) => s.put(entry, id));
    lastSaved = data;
    const versions = await listVersions(id);
    if (forceVersion || !versions.length || now - versions[0].at > VERSION_EVERY) {
      if (versions[0]?.data !== data) {
        const key = `${id}:${now}`;
        await tx('versions', 'readwrite', (s) => {
          s.put({ key, project: id, at: now, data, thumb, saved: forceVersion }, key);
          for (const old of versions.slice(MAX_VERSIONS - 1)) s.delete(old.key);
        });
      }
    }
    const all = await listProjects();
    for (const old of all.slice(MAX_PROJECTS)) await deleteProject(old.id);
  } catch { /* sin IndexedDB (modo privado…): la biblioteca no está disponible */ }
}

/** Apunta en los recientes un proyecto recién creado que aún no se ha abierto (discos 2, 3…). */
export async function saveNewProject(state, name) {
  const id = `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const data = JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, savedAt: new Date().toISOString(), state, assets: {} });
  await tx('projects', 'readwrite', (s) => s.put({ id, at: now, data, thumb: null, name, customName: true, path: null, tracks: 0, template: state.templateId, created: now }, id)).catch(() => {});
}

/** Guarda como versión el archivo tal como venía, antes de adaptarlo o repararlo. */
export async function keepOriginal(id, data) {
  const at = Date.now();
  const key = `${id}:original-${at}`;
  await tx('versions', 'readwrite', (s) => s.put({ key, project: id, at, data, thumb: null, saved: true, original: true }, key)).catch(() => {});
}

/** Al guardar el archivo se apunta una versión (aunque no hayan pasado 10 minutos). */
export function versionOnSave() {
  clearTimeout(timer);
  return saveNow({ forceVersion: true });
}

export function startLibrary(serialize, name) {
  serializeFn = serialize;
  nameFn = name;
  subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(() => saveNow(), DELAY);
  });
  // Al cerrar o esconder la pestaña, se guarda lo pendiente.
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) { clearTimeout(timer); saveNow(); } });
}
