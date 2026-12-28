// Biblioteca de proyectos recientes y versiones, en el navegador (IndexedDB).
// Cada proyecto con contenido se guarda solo unos segundos después de cada
// cambio (con una miniatura), y cada cierto tiempo se apunta una versión para
// poder volver atrás. No sustituye al archivo .cdbook: es una ayuda local.
import { store, subscribe, snapshot } from './store.js';
import { tx, cardOf } from './idb.js';
import { FILE_FORMAT, FILE_VERSION } from '../shared/model.js';
import { cloneDesign } from '../shared/dom.js';
import { renderSheet, mountSheet } from '../shared/render.js';
import { bakeAssets } from './photo-looks.js';
import { fontCss } from './font-embed.js';

const MAX_PROJECTS = 40; // con archivo propio; los que sólo están aquí se guardan bastantes más
const MAX_LOOSE = 200;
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

/** Fichas de los proyectos, sin su contenido (`data`): ése, con getProject. */
export async function listProjects() {
  try {
    const all = await tx('cards', 'readonly', (s) => s.getAll());
    return (all || []).sort((a, b) => b.at - a.at);
  } catch { return []; }
}

export async function getProject(id) {
  try { return await tx('projects', 'readonly', (s) => s.get(id)); } catch { return null; }
}

export async function listVersions(id) {
  try {
    const all = await tx('versions', 'readonly', (s) => s.getAll(versionsOf(id)));
    return (all || []).sort((a, b) => b.at - a.at);
  } catch { return []; }
}
const versionsOf = (id) => IDBKeyRange.bound(`${id}:`, `${id}:\uffff`);
/** Sólo sus claves y fechas ([{ key, at }]), la más reciente primero. */
async function versionKeys(id) {
  const keys = await tx('versions', 'readonly', (s) => s.getAllKeys(versionsOf(id))).catch(() => []);
  return (keys || []).map((key) => ({ key, at: Number(/(\d+)$/.exec(key)?.[1]) || 0 })).sort((a, b) => b.at - a.at);
}

const putProject = (p) => tx(['projects', 'cards'], 'readwrite', (s, cards) => { s.put(p, p.id); cards.put(cardOf(p), p.id); });

export async function deleteProject(id) {
  await tx(['projects', 'cards', 'versions'], 'readwrite', (s, cards, versions) => { s.delete(id); cards.delete(id); versions.delete(versionsOf(id)); }).catch(() => {});
}

export async function renameProject(id, name) {
  const p = await getProject(id);
  if (!p) return;
  p.name = name;
  p.customName = true;
  await putProject(p);
}

export async function duplicateProject(id) {
  const p = await getProject(id);
  if (!p) return null;
  const copy = { ...p, id: `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: `${p.name} (copia)`, customName: true, path: null, at: Date.now() };
  await putProject(copy);
  return copy;
}

// Para una miniatura sobran las fotos enteras: se cambian por copias pequeñas, que se
// guardan para la siguiente (el autoguardado hace una cada vez).
const small = new Map();
function smallCopy(url) {
  if (!small.has(url)) {
    if (small.size > 40) small.delete(small.keys().next().value);
    small.set(url, (async () => {
      const bmp = await createImageBitmap(await (await fetch(url)).blob());
      const k = Math.min(1, 480 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      return c.toDataURL('image/webp', 0.8);
    })().catch(() => url));
  }
  return small.get(url);
}
const BIG = 200_000;
const bigData = (url) => url && url.length > BIG && /^data:image\/(jpeg|png|webp)/.test(url);
async function shrinkPhotos(root) {
  await Promise.all([root, ...root.querySelectorAll('*')].map(async (el) => {
    if (el.localName === 'img' && bigData(el.src)) { el.src = await smallCopy(el.src); await el.decode().catch(() => {}); return; }
    const bg = el.style?.backgroundImage;
    if (!bg || bg.length < BIG) return;
    const url = /url\("([^"]+)"\)/.exec(bg)?.[1];
    if (bigData(url)) el.style.backgroundImage = bg.replace(url, await smallCopy(url));
  }));
}

/**
 * Miniatura JPEG pequeña de la hoja que se ve en la vista previa. La hoja lleva todos sus
 * estilos dentro (la impresión la pinta igual, sin CSS de la app), así que se dibuja tal
 * cual: html-to-image copiaría los ~380 estilos de cada elemento y bloquea un buen rato.
 */
async function thumbnail(sheet = document.querySelector('#sheet-host .cdb-sheet'), fonts = null) {
  if (!sheet || document.hidden) return null;
  const host = document.createElement('div');
  try {
    const clone = cloneDesign(sheet, { images: true });
    clone.querySelectorAll('.cdb-safe, .cdb-fold, .cdb-handle, .cdb-guide').forEach((e) => e.remove());
    clone.style.transform = 'none';
    clone.style.margin = '0';
    host.style.cssText = 'position:fixed;left:-30000px;top:0';
    host.appendChild(clone);
    document.body.appendChild(host);
    // Se mide la copia: en Inicio, la hoja de verdad está oculta y mide cero.
    const w = clone.offsetWidth;
    const hgt = clone.offsetHeight;
    if (!w || !hgt) return null;
    await shrinkPhotos(clone);
    // Sin tipografías (salvo las de «Mis plantillas»): a este tamaño no se notan.
    const css = fonts ? await fontCss(clone, fonts) : '';
    const xml = new XMLSerializer().serializeToString(clone);
    const k = 240 / Math.max(w, hgt);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${hgt * k}" viewBox="0 0 ${w} ${hgt}"><style><![CDATA[${css}]]></style><foreignObject width="${w}" height="${hgt}">${xml}</foreignObject></svg>`;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(hgt * k);
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } catch { return null; } finally { host.remove(); }
}

const pack = (state, assets) => JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, savedAt: new Date().toISOString(), state, assets });
/** Colección y número, para agrupar sin leer el proyecto entero. */
const discInfo = (state) => ({ set: state.collection?.id || null, setName: state.collection?.name || '', discs: state.collection?.discs || 0, disc: state.disc.discNumber || '' });
/** Nombre de un proyecto que no está abierto, como lo pone la app. */
export const projectName = (state) => [state.disc.artist, state.disc.title, state.disc.discNumber && `n${state.disc.discNumber}`].filter(Boolean).join(' - ') || 'libreto';

/** Miniatura de un proyecto que no está abierto. */
export async function thumbOf(state, assets, { fonts = false } = {}) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-30000px;top:0';
  document.body.appendChild(host);
  try {
    const el = renderSheet(state, await bakeAssets(state, assets), { editor: false });
    mountSheet(host, el);
    return await thumbnail(el, fonts ? state.customFonts : null);
  } catch { return null; } finally { host.remove(); }
}

async function saveNow({ forceVersion = false } = {}) {
  // Sin tocar (p. ej. el ejemplo del primer arranque) no entra en la lista:
  // sólo lo que tiene cambios o se abrió de un archivo.
  if (!store.projectId || !hasContent(store.state) || !(store.dirty || store.filePath || forceVersion || store.state.collection)) return false;
  const now0 = `${store.projectId}|${store.dirty}|${store.filePath}|${snapshot()}`;
  if (now0 === lastSaved && !forceVersion) return true;
  const data = serializeFn();
  const id = store.projectId;
  const prev = await tx('cards', 'readonly', (s) => s.get(id)).catch(() => null);
  const thumb = await thumbnail() || prev?.thumb || null;
  const now = Date.now();
  const entry = {
    id, at: now, data, thumb,
    name: prev?.customName ? prev.name : nameFn(),
    customName: !!prev?.customName,
    path: store.filePath || prev?.path || null,
    unsaved: store.dirty, // el archivo, si lo hay, aún no lleva estos cambios
    ...discInfo(store.state),
    tracks: store.state.tracks.length,
    template: store.state.templateId,
    created: prev?.created || now,
  };
  try {
    await putProject(entry);
    lastSaved = now0;
    const versions = await versionKeys(id);
    if (forceVersion || !versions.length || now - versions[0].at > VERSION_EVERY) {
      const key = `${id}:${now}`;
      await tx('versions', 'readwrite', (s) => {
        s.put({ key, project: id, at: now, data, thumb, saved: forceVersion }, key);
        for (const old of versions.slice(MAX_VERSIONS - 1)) s.delete(old.key);
      });
    }
    const all = await listProjects();
    // Los que sólo están aquí no tienen otra copia: se guardan muchos más.
    for (const old of [...all.filter((p) => p.path && !p.unsaved).slice(MAX_PROJECTS), ...all.filter((p) => !p.path || p.unsaved).slice(MAX_LOOSE)]) await deleteProject(old.id);
    return true;
  } catch { return false; /* sin IndexedDB (modo privado…): la biblioteca no está disponible */ }
}

/** Apunta en los recientes un proyecto recién creado que aún no se ha abierto (discos 2, 3…). */
export async function saveNewProject(state, name, assets = {}) {
  const id = `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const entry = { id, at: now, data: pack(state, assets), thumb: await thumbOf(state, assets), name, customName: false, path: null, unsaved: true, ...discInfo(state), tracks: state.tracks.length, template: state.templateId, created: now };
  try { await putProject(entry); return entry; } catch { return null; }
}

/** Cambia un proyecto guardado sin abrirlo. `keep`: lo de antes queda como versión, con ese texto. */
export async function updateProject(id, state, assets, { keep = '' } = {}) {
  const p = await getProject(id);
  if (!p) return false;
  const now = Date.now();
  if (keep) await tx('versions', 'readwrite', (s) => s.put({ key: `${id}:${now}`, project: id, at: now, data: p.data, thumb: p.thumb, note: keep }, `${id}:${now}`));
  Object.assign(p, { data: pack(state, assets), thumb: keep ? await thumbOf(state, assets) || p.thumb : p.thumb, unsaved: true, ...discInfo(state), tracks: state.tracks.length, template: state.templateId, at: now });
  await putProject(p);
  return true;
}

/** Guarda ya en los recientes el proyecto abierto; false si no se ha podido. */
export function flushLibrary() {
  clearTimeout(timer);
  return saveNow();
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
