// Plantillas propias y paquetes para compartirlas (.cdtemplate). Un paquete es un JSON con
// quién lo hizo, su licencia y uno o más diseños; cada diseño, un proyecto sin canciones ni
// datos del disco, con sus imágenes, sus tipografías y una miniatura. Son sólo datos: nada
// de lo que traiga se ejecuta, y al leerlo pasa por la misma limpieza que un proyecto.
import { FILE_FORMAT, FILE_VERSION, defaultState } from './model.js';
import { readProjectFile, assetIds } from './project-file.js';
import { shareDesign } from './collection.js';
import { getTemplate } from './templates/index.js';

export const PACK_FORMAT = 'disc-studio-pack';
export const PACK_VERSION = 1;
const MAX_DESIGNS = 60;
const THUMB = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i;

export const LICENSES = [
  { id: 'CC BY 4.0', name: 'Uso libre con atribución (CC BY 4.0)' },
  { id: 'CC0 1.0', name: 'Dominio público (CC0)' },
  { id: 'CC BY-NC 4.0', name: 'Uso no comercial con atribución (CC BY-NC 4.0)' },
  { id: 'Uso personal', name: 'Solo para uso personal' },
];

const line = (v, max = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
/** Imágenes que son del diseño (las tipografías van siempre). */
export const hasPhotos = (state) => !!(state.images.background || state.images.cover || state.label.image || state.images.photos.length || state.images.stickers.length);

/** El diseño de un proyecto, sin canciones ni datos. `assets`: las fotos sin retocar. */
export function makeDesign(state, assets, { name, photos = true, layers = true, thumb = null } = {}) {
  const clean = shareDesign(state, defaultState(), { photos, layers });
  if (!photos) clean.label.image = null;
  const ids = assetIds(clean);
  return { name: line(name) || 'Mi plantilla', thumb: THUMB.test(thumb || '') ? thumb : null, state: clean, assets: Object.fromEntries(ids.filter((id) => assets[id]).map((id) => [id, assets[id]])) };
}

/** El texto del archivo. */
export function writePack({ name, author = '', license = '', about = '', designs }) {
  return JSON.stringify({ format: PACK_FORMAT, version: PACK_VERSION, name: line(name), author: line(author), license: line(license), about: String(about).trim().slice(0, 1000), created: new Date().toISOString(),
    designs: designs.map((d) => ({ name: d.name, thumb: d.thumb, state: d.state, assets: d.assets })) });
}

/** Un diseño que viene de fuera, saneado; null si no vale. */
function readDesign(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const file = readProjectFile(JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, state: raw.state, assets: raw.assets }));
  if (!file.ok || file.unknownTemplate) return null;
  return makeDesign(file.state, file.assets, { name: raw.name, thumb: raw.thumb });
}

/** Una plantilla de las de antes ({ templateId, style, customFonts }), como diseño. */
export function fromOldTemplate(t) {
  if (!t || typeof t !== 'object' || !getTemplate(t.templateId) || !t.style || typeof t.style !== 'object') return null;
  const d = readDesign({ name: t.name, state: { templateId: t.templateId, styles: { [t.templateId]: t.style }, customFonts: t.customFonts }, assets: {} });
  return d && { ...d, styleOnly: true }; // sólo cambia plantilla, colores y letras
}

/**
 * { ok: true, name, author, license, about, designs, skipped } o { ok: false, reason: 'other' | 'newer' | 'empty' }.
 * `skipped`: diseños que no se han podido leer.
 */
export function readPack(text) {
  let raw;
  try { raw = JSON.parse(String(text).replace(/^\uFEFF/, ''), (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v)); } catch { return { ok: false, reason: 'other' }; }
  if (raw?.format !== PACK_FORMAT) {
    const old = fromOldTemplate(raw);
    return old ? { ok: true, name: old.name, author: '', license: '', about: '', designs: [old], skipped: 0 } : { ok: false, reason: 'other' };
  }
  if (Number(raw.version) > PACK_VERSION) return { ok: false, reason: 'newer' };
  const list = Array.isArray(raw.designs) ? raw.designs.slice(0, MAX_DESIGNS) : [];
  const designs = list.map(readDesign).filter(Boolean);
  if (!designs.length) return { ok: false, reason: 'empty' };
  return { ok: true, name: line(raw.name) || 'Paquete', author: line(raw.author), license: line(raw.license), about: String(raw.about ?? '').trim().slice(0, 1000), designs, skipped: list.length - designs.length };
}

/** Identificadores nuevos para las imágenes: los del paquete podrían pisar los del proyecto. */
export function freshAssets(design, newId) {
  const names = new Map(Object.keys(design.assets).map((id) => [id, newId()]));
  const walk = (v) => {
    if (typeof v === 'string') return names.get(v) || v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [names.get(k) || k, walk(x)]));
    return v;
  };
  return { ...design, state: walk(design.state), assets: Object.fromEntries(Object.entries(design.assets).map(([id, url]) => [names.get(id), url])) };
}

/** Pone el diseño en un proyecto: sus fotos y sus elementos, sólo si el diseño los trae. */
export function applyDesign(design, to) {
  if (design.styleOnly) {
    const id = design.state.templateId;
    return { ...to, templateId: id, styles: { ...to.styles, [id]: design.state.styles[id] }, customFonts: [...new Set([...to.customFonts, ...design.state.customFonts])] };
  }
  return shareDesign(design.state, to, { photos: hasPhotos(design.state), layers: design.state.layers.length > 0 });
}
