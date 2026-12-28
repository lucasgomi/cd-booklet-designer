// Gráficos generativos: un registro común para el objeto «Gráfico generativo» del editor
// libre (capa `gen` de layers.js) y para los dibujos de las plantillas (templates/gen.js).
//
// Un generador es { id, name, description, group, needs?, params, draw(p, env) }:
//   params  controles, cada uno con su valor de fábrica (`value`). Los tipos son los de las
//           plantillas (number, color, select, toggle, text, font) y `cells` (alturas sueltas).
//           `when(p)` esconde los que no vienen al caso; `none`, un color que puede faltar.
//   draw    devuelve SVG en milímetros. env: { w, h, tracks, px (fotos), audio }.
//   raster  en vez de `draw`, `paint(p, …)` devuelve píxeles (duotono y los que trabajan píxel a píxel).
// Todo es determinista: los mismos números dan el mismo dibujo en la pantalla y en el papel.
// Uno nuevo se añade a su archivo: el inspector, el guardado y la exportación salen solos.
import { h } from '../dom.js';
import { normalizeView, placePhoto } from '../photo-view.js';
import { clamp, col, isColor, hashSeed, noise } from './kit.js';
import image from './image.js';
import math from './math.js';
import music from './music.js';

export const GENERATORS = [...image, ...math, ...music];
export const GEN_GROUPS = [['image', 'A partir de una foto'], ['math', 'Matemáticos y geométricos'], ['music', 'Con las duraciones del disco'], ['audio', 'Con el sonido de una canción'], ['texture', 'Texturas']];
export const getGenerator = (id) => GENERATORS.find((g) => g.id === id) || null;

const COUNT_MAX = 400; // edificios sueltos

/** Los valores de un generador, completos y dentro de sus límites. Lo que no es suyo se descarta. */
export function cleanParams(id, raw) {
  const g = getGenerator(id);
  if (!g) return {};
  const from = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(g.params.map((d) => {
    const v = from[d.key];
    let out = d.value;
    if (d.type === 'number') { const n = Number(v); if (v !== undefined && v !== null && v !== '' && Number.isFinite(n)) out = clamp(n, d.min, d.max); } else if (d.type === 'color') { if (isColor(v) || (d.none && v === '')) out = v; } else if (d.type === 'select') { const o = d.options.find((x) => String(x.value) === String(v)); if (o) out = o.value; } else if (d.type === 'toggle') { if (typeof v === 'boolean') out = v; } else if (d.type === 'cells') out = Array.isArray(v) ? v.slice(0, COUNT_MAX).map((x) => (Number.isFinite(x) ? clamp(x, 0, 120) : null)) : [];
    else if (typeof v === 'string') out = v.slice(0, d.max || 80);
    return [d.key, out];
  }));
}

// ---------------------------------------------------------------- audio

/** Lo que se guarda de un archivo de audio para dibujarlo: { name, seconds, peaks, bands, frames, spectrum } (base64). */
const bytes = (text, max) => { try { const s = atob(text); return Uint8Array.from({ length: Math.min(max, s.length) }, (_, i) => s.charCodeAt(i)); } catch { return new Uint8Array(0); } };
export function cleanAudio(a) {
  if (!a || typeof a !== 'object' || typeof a.peaks !== 'string') return null;
  const n = (v, hi) => clamp(Math.round(Number(v) || 0), 0, hi);
  return { name: String(a.name || '').slice(0, 200), seconds: n(a.seconds, 86400), peaks: a.peaks.slice(0, 8000), bands: n(a.bands, 64), frames: n(a.frames, 400), spectrum: typeof a.spectrum === 'string' ? a.spectrum.slice(0, 40000) : '' };
}
const readAudio = (a) => { const c = cleanAudio(a); return c && c.peaks ? { ...c, peaks: bytes(c.peaks, 4000), spectrum: bytes(c.spectrum, 25600) } : null; };

// ---------------------------------------------------------------- fotos

const canvas = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(hh)) });
const LOADED = new Map(); // foto ya descodificada, para no esperar en cada repintado
const mark = (photo) => `${photo.id}·${photo.url.length}·${photo.url.slice(-40)}`;

/** Lector de la foto: px(cols, rows) la reduce promediando, con su encuadre y su tono. */
function reader(img, p, w, hh, view) {
  const r = img.naturalWidth / img.naturalHeight || 1;
  const base = { x: 50, y: 50, z: 1, ...view, r };
  const v = { ...base, z: base.z * p.zoom, x: clamp(base.x + (p.cx - 50), 0, 100), y: clamp(base.y + (p.cy - 50), 0, 100) };
  const at = placePhoto(v, w, hh);
  return (cols, rows) => {
    const [kx, ky] = [cols / w, rows / hh];
    let src = img;
    let [sw, sh] = [img.naturalWidth || 1, img.naturalHeight || 1];
    // Por mitades: de golpe, el navegador se salta píxeles.
    while (sw > at.w * kx * 2 && sw > 16 && sh > 16) {
      const half = canvas(sw / 2, sh / 2);
      half.getContext('2d').drawImage(src, 0, 0, half.width, half.height);
      src = half;
      [sw, sh] = [half.width, half.height];
    }
    const c = canvas(cols, rows);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; // lo transparente es papel
    g.fillRect(0, 0, cols, rows);
    g.drawImage(src, at.left * kx, at.top * ky, at.w * kx, at.h * ky);
    return grid(g.getImageData(0, 0, cols, rows).data, cols, rows, p);
  };
}
function grid(data, cols, rows, p) {
  const fix = (v) => { const t = clamp((v - 0.5) * p.contrast + 0.5 + p.bright, 0, 1); return p.invert ? 1 - t : t; };
  const lum = new Float32Array(cols * rows);
  for (let i = 0; i < lum.length; i += 1) lum[i] = fix((data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255);
  return { cols, rows, lum: (i, j) => lum[j * cols + i], rgb: (i, j) => [0, 1, 2].map((k) => fix(data[(j * cols + i) * 4 + k] / 255) * 255) };
}
/** Sin foto: una esfera iluminada sobre ondas, para las muestras y las plantillas recién puestas. */
function sample(p, w, hh, seed = 1) {
  const at = noise(seed + 40);
  return (cols, rows) => {
    const data = new Uint8ClampedArray(cols * rows * 4);
    const R = Math.min(w, hh) * 0.4;
    for (let j = 0, o = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1, o += 4) {
        const [x, y] = [((i + 0.5) / cols) * w, ((j + 0.5) / rows) * hh];
        const [u, v] = [(x - w / 2) / R, (y - hh / 2) / R];
        const q = u * u + v * v;
        const t = q < 1 ? clamp(-u * 0.45 - v * 0.5 + Math.sqrt(1 - q) * 0.75, 0.02, 1) : 0.55 + 0.4 * Math.sin(Math.sqrt(q) * 7 + at(x / 30, y / 30) * 3);
        data[o] = 255 * clamp(t * 1.15, 0, 1); data[o + 1] = 235 * t; data[o + 2] = 255 * clamp(0.25 + t * 0.6, 0, 1); data[o + 3] = 255;
      }
    }
    return grid(data, cols, rows, p);
  };
}

// ---------------------------------------------------------------- pintar

const DONE = new Map();
/** Guarda los últimos dibujos: el ajuste de la lista pinta la misma hoja muchas veces. */
function memo(key, make) {
  if (DONE.has(key)) { const v = DONE.get(key); DONE.delete(key); DONE.set(key, v); return v; }
  const v = make();
  DONE.set(key, v);
  if (DONE.size > 60) DONE.delete(DONE.keys().next().value);
  // Las imágenes ocupan varios megas cada una: de esas, sólo las últimas.
  const heavy = [...DONE].filter(([, x]) => typeof x !== 'string');
  if (heavy.length > 8) DONE.delete(heavy[0][0]);
  return v;
}
/** Número corto para la semilla que sale de un título. */
export const seedFrom = (text) => (hashSeed(text) % 999) + 1;

/** El SVG de un generador que no necesita foto (o con `px` ya preparado). */
export function drawGenerator(id, params, env) {
  const g = getGenerator(id);
  const p = cleanParams(id, params);
  return g.draw(p, { tracks: [], ...env });
}
const svg = (w, hh, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none" style="display:block;width:100%;height:100%">${body}</svg>`;

/**
 * El elemento ya pintado, que llena su hueco (w × h mm).
 * env: { tracks: [{ seconds }], photo: { id, url } | null, view, audio, sample (dibujo de muestra
 *   si no hay foto), editor }. `radius` y `round` los pone quien lo coloca.
 */
export function generatorEl(id, params, { w, h: hh }, env = {}) {
  const g = getGenerator(id);
  const box = h('div', { class: 'cdb-gen', 'data-gen': id, style: { position: 'absolute', inset: 0, overflow: 'hidden' } });
  if (!g) return box;
  const p = cleanParams(id, params);
  box._gen = { gen: id, params: p, asset: env.photo?.id || null }; // para convertirlo en un objeto suelto
  if (p.bg) box.style.background = col(p.bg);
  const tracks = (env.tracks || []).map((t) => ({ seconds: Number(t.seconds) || 0 }));
  const empty = (text) => { if (env.editor) box.appendChild(h('span', { class: 'cdb-layer-empty', text })); return box; };
  const audio = g.needs === 'audio' ? readAudio(env.audio) : null;
  if (g.needs === 'audio' && !audio) return empty('Elige un audio');
  const key = [id, w, hh, JSON.stringify(p)];
  if (g.needs !== 'image') {
    if (g.needs) key.push(tracks.map((t) => t.seconds).join());
    if (audio) key.push(env.audio.name, env.audio.peaks.length, env.audio.peaks.slice(0, 200));
    box.innerHTML = memo(key.join('|'), () => svg(w, hh, g.draw(p, { w, h: hh, tracks, audio })));
    return box;
  }
  const { photo } = env;
  if (!photo && !env.sample) return empty('Elige una foto');
  const view = normalizeView(env.view);
  const show = (img) => {
    const px = img ? reader(img, p, w, hh, view) : sample(p, w, hh);
    const k = [...key, photo ? mark(photo) : 'muestra', JSON.stringify(view)].join('|');
    let el;
    if (g.raster) {
      const made = memo(k, () => { const r = g.paint(p, { g: px, image: img || {}, w, h: hh }); const c = canvas(r.w, r.h); c.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0); return c; });
      el = canvas(made.width, made.height);
      el.getContext('2d').drawImage(made, 0, 0);
      Object.assign(el.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' });
    } else {
      el = h('div', { style: { position: 'absolute', inset: 0 } });
      el.innerHTML = memo(k, () => svg(w, hh, g.draw(p, { w, h: hh, tracks, px })));
    }
    box.appendChild(el);
  };
  if (!photo) { show(null); return box; }
  // La <img> no se ve: por ella esperan la exportación y la encuentran el encuadre y el aviso de resolución.
  const hold = h('img', { draggable: false, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0 } });
  const id2 = mark(photo);
  const ready = LOADED.get(id2);
  if (ready) show(ready);
  else {
    hold.addEventListener('load', () => {
      if (LOADED.size > 12) LOADED.delete(LOADED.keys().next().value);
      LOADED.set(id2, hold);
      if (box.childElementCount < 2) show(hold);
    }, { once: true });
  }
  hold.src = photo.url;
  box.prepend(hold);
  if (!ready && hold.complete && hold.naturalWidth) { LOADED.set(id2, hold); show(hold); }
  return box;
}
