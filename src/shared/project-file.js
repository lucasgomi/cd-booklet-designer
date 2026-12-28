// Leer un .cdbook sin fiarse de él: puede venir cortado, manipulado o de otra versión.
// Devuelve un estado que la app puede abrir o el motivo por el que no se puede.
import { FILE_FORMAT, FILE_VERSION, normalizeState } from './model.js';
import { getTemplate } from './templates/index.js';

const MAX_TRACKS = 500;
const MAX_ITEMS = 1000; // capas, adornos, fotos…
const MAX_TEXT = 20000;
const MAX_ASSET = 80 * 1024 * 1024; // letras de base64
const ASSET = /^data:(image\/(png|jpe?g|webp|gif|avif|bmp|svg\+xml)|font\/[\w+.-]+|application\/(octet-stream|(x-)?font[\w+.-]*|vnd\.ms-opentype))[;,]/i;
const COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%/a-z-]{1,60}\)|[a-z]{3,20})$/i;

/**
 * Cierra un JSON cortado (disco lleno, copia a medias): se queda con todo lo que
 * estaba entero y descarta el último valor a medias. null si no hay nada que salvar.
 */
export function repairJson(text) {
  const stack = [];
  let inText = false;
  let safe = 0; // hasta aquí todo está entero…
  let open = ''; // …y esto es lo que falta por cerrar
  const mark = (i) => { safe = i; open = stack.map((c) => (c === '{' ? '}' : ']')).reverse().join(''); };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inText) {
      if (c === '\\') i += 1;
      else if (c === '"') inText = false;
    } else if (c === '"') inText = true;
    else if (c === '{' || c === '[') { stack.push(c); mark(i + 1); } else if (c === '}' || c === ']') { stack.pop(); mark(i + 1); } else if (c === ',') mark(i);
  }
  if (!safe) return null;
  try { return JSON.parse(text.slice(0, safe) + open); } catch { return null; }
}

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const objects = (v, max) => (Array.isArray(v) ? v.filter(isObject).slice(0, max) : []);
const strings = (v, max) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, max) : []);

/** Ajustes de una plantilla: los colores son colores y los números, números. */
export function cleanStyle(templateId, style) {
  const base = getTemplate(templateId)?.defaults;
  if (!base || !isObject(style)) return {};
  return Object.fromEntries(Object.entries(style).filter(([k, v]) => {
    const def = base[k];
    // Dibujos generativos: sus números los repasa cada generador al pintar.
    if (k === 'gens') return isObject(v) && JSON.stringify(v).length < MAX_TEXT && Object.values(v).every((x) => isObject(x) && (x.params === undefined || isObject(x.params)));
    if (def === undefined) return typeof v !== 'object' || v === null;
    if (typeof def === 'number') return Number.isFinite(v) || (typeof v === 'string' && /^[\w.%-]{0,20}$/.test(v));
    if (typeof def === 'string' && /^#[0-9a-f]{3,8}$/i.test(def)) return v === '' || (typeof v === 'string' && COLOR.test(v));
    return typeof v !== 'string' || v.length <= MAX_TEXT;
  }));
}

/** Deja cada parte con la forma que espera la app. */
function cleanState(raw) {
  const s = { ...raw };
  for (const k of ['disc', 'images', 'booklet', 'tray', 'label', 'groups', 'styles', 'guides', 'detached']) if (!isObject(s[k])) delete s[k];
  if (s.disc) {
    s.disc = { ...s.disc };
    for (const k of ['artist', 'title', 'discNumber', 'date']) if (s.disc[k] !== undefined) s.disc[k] = String(s.disc[k] ?? '').slice(0, MAX_TEXT);
  }
  s.tracks = objects(s.tracks, MAX_TRACKS).map((t) => {
    const secs = t.duration === null || t.duration === '' ? NaN : Number(t.duration);
    const out = { ...t, duration: Number.isFinite(secs) && secs >= 0 ? secs : null };
    for (const k of ['title', 'shortTitle', 'group']) out[k] = String(t[k] ?? '').slice(0, 2000);
    return out;
  });
  if (s.images) {
    s.images = { ...s.images, stickers: objects(s.images.stickers, MAX_ITEMS), photos: strings(s.images.photos, MAX_ITEMS) };
    if (!isObject(s.images.views)) delete s.images.views;
  }
  if (!isObject(s.collection)) delete s.collection;
  if (s.layers !== undefined) s.layers = objects(s.layers, MAX_ITEMS);
  s.customFonts = strings(s.customFonts, 100);
  s.userFonts = objects(s.userFonts, 100);
  s.styles = Object.fromEntries(Object.entries(s.styles || {}).filter(([id]) => getTemplate(id)).map(([id, v]) => [id, cleanStyle(id, v)]));
  if (typeof s.templateId !== 'string') delete s.templateId;
  return s;
}

/** Imágenes y tipografías que usa un proyecto (ids). */
export function assetIds(state) {
  return [...new Set([
    state.images.background, state.images.cover, state.label?.image,
    ...state.images.stickers.map((x) => x.asset), ...(state.images.photos || []),
    ...(state.layers || []).map((l) => l.asset), ...(state.userFonts || []).map((f) => f.asset),
  ].filter(Boolean))];
}

/**
 * { ok: true, state, assets, repaired, newer, migrated, missing, unknownTemplate } o
 * { ok: false, reason: 'empty' | 'damaged' | 'other' }.
 */
export function readProjectFile(text) {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  if (!src.replace(/[\s\0]+/g, '')) return { ok: false, reason: 'empty' };
  let raw;
  let repaired = false;
  // Fuera las claves que podrían tocar los objetos de la app.
  const safe = (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v);
  try { raw = JSON.parse(src, safe); } catch {
    const saved = repairJson(src);
    raw = saved && JSON.parse(JSON.stringify(saved), safe);
    repaired = true;
  }
  if (!isObject(raw)) return { ok: false, reason: repaired ? 'damaged' : 'other' };
  if (raw.format !== FILE_FORMAT) return { ok: false, reason: repaired ? 'damaged' : 'other' };
  if (!isObject(raw.state)) return { ok: false, reason: 'damaged' };
  let state;
  try { state = normalizeState(cleanState(raw.state)); } catch { return { ok: false, reason: 'damaged' }; }
  const assets = Object.fromEntries(Object.entries(isObject(raw.assets) ? raw.assets : {})
    .filter(([, v]) => typeof v === 'string' && v.length <= MAX_ASSET && ASSET.test(v)));
  const version = Number(raw.version) || 0;
  return {
    ok: true, state, assets, repaired,
    newer: version > FILE_VERSION,
    migrated: version < FILE_VERSION,
    missing: assetIds(state).filter((id) => !assets[id]).length,
    unknownTemplate: typeof raw.state.templateId === 'string' && !getTemplate(raw.state.templateId),
  };
}
