// Versión web (GitHub Pages): sustituye al puente de Electron (preload.cjs)
// con lo que ofrece el navegador. En la app de escritorio no hace nada.
import { renderSheet, mountSheet, whenReady, scaledState } from '../shared/render.js';
import { renderLabel, normalizeSheetConfig } from '../shared/disc-label.js';
import { normalizeState, sheetWidth, PANEL_MM } from '../shared/model.js';
import { fetchFontCss, loadCustomFonts } from '../shared/fonts.js';
import { zipParts } from '../shared/zip.js';
import { jpegWithDpi } from '../shared/image-dpi.js';
import { fetchPlaylist, detectService, SERVICE_NAMES } from '../shared/playlist.js';
import { isAllowedMbUrl } from '../shared/musicbrainz.js';

const RELEASES = 'https://github.com/lucasgomi/cd-booklet-designer/releases/latest';
const DPI = 300;
const PX_PER_MM = 96 / 25.4;

// ------------------------------------------------------------- listas

let jsonpSeq = 0;
/** Pide a la API de Deezer por JSONP (no tiene CORS) y devuelve el texto JSON. */
function deezerJsonp(url) {
  const u = new URL(url);
  if (u.hostname !== 'api.deezer.com') {
    const info = detectService(url);
    const err = new Error(`Desde la web no se pueden leer las listas de ${SERVICE_NAMES[info?.service] || 'ese servicio'}: el servicio no lo permite. Pega la lista como texto, o usa la app de escritorio, que sí puede.`);
    err.needsDesktop = true;
    return Promise.reject(err);
  }
  return new Promise((resolve, reject) => {
    const cb = `__cdbDeezer${(jsonpSeq += 1)}`;
    u.searchParams.set('output', 'jsonp');
    u.searchParams.set('callback', cb);
    const script = document.createElement('script');
    const done = () => { delete window[cb]; script.remove(); clearTimeout(timer); };
    const timer = setTimeout(() => { done(); reject(new Error('Deezer no responde.')); }, 15000);
    window[cb] = (data) => { done(); resolve(JSON.stringify(data)); };
    script.onerror = () => { done(); reject(new Error('No hay conexión con Deezer.')); };
    script.src = u.toString();
    document.head.appendChild(script);
  });
}

// ------------------------------------------------------------- archivos

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => resolve(input.files[0] || null));
    input.click();
  });
}

// Sin tildes: algunos navegadores descartan el nombre si lleva caracteres no ASCII.
const safeName = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '')
  .replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

// Grabar CD: con la API de archivos (Chrome, Edge en el ordenador) se
// escribe en una carpeta; en los demás navegadores se descarga un ZIP.
let outDir = null;
let zipFiles = null;
async function pickOutputFolder() {
  if (window.showDirectoryPicker) {
    try {
      outDir = await window.showDirectoryPicker({ id: 'cdb-wav', mode: 'readwrite' });
      zipFiles = null;
      return { name: outDir.name };
    } catch (e) {
      if (e.name === 'AbortError') return null;
    }
  }
  outDir = null;
  zipFiles = [];
  return { name: 'un archivo ZIP', zip: true };
}
async function writeOutput(rel, bytes) {
  if (zipFiles) { zipFiles.push({ name: rel, data: bytes }); return; }
  const parts = String(rel).split('/');
  let dir = outDir;
  for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true });
  const w = await (await dir.getFileHandle(parts.at(-1), { create: true })).createWritable();
  await w.write(bytes);
  await w.close();
}
async function finishOutput(name) {
  if (zipFiles) {
    download(new Blob(zipParts(zipFiles), { type: 'application/zip' }), `${safeName(name) || 'CD'}.zip`);
    zipFiles = null;
  }
  return {};
}

// Con la API de archivos del navegador (Chrome, Edge) «Guardar» sobrescribe
// el mismo archivo; en los demás, descarga una copia.
let projectHandle = null;
const fsApi = typeof window.showSaveFilePicker === 'function';
const CDBOOK = [{ description: 'Proyecto de librito', accept: { 'application/json': ['.cdbook'] } }];

async function openProject() {
  if (fsApi) {
    try {
      const [handle] = await window.showOpenFilePicker({ types: CDBOOK });
      projectHandle = handle;
      const file = await handle.getFile();
      return { data: await file.text(), path: file.name };
    } catch { return null; }
  }
  const file = await pickFile('.cdbook,application/json');
  return file ? { data: await file.text(), path: file.name } : null;
}

async function saveProject({ data, suggestedName, saveAs }) {
  const name = `${safeName(suggestedName) || 'librito'}.cdbook`;
  if (fsApi) {
    try {
      if (!projectHandle || saveAs) projectHandle = await window.showSaveFilePicker({ suggestedName: name, types: CDBOOK });
      const w = await projectHandle.createWritable();
      await w.write(data);
      await w.close();
      return projectHandle.name;
    } catch { return null; }
  }
  download(new Blob([data], { type: 'application/json' }), name);
  return name;
}

// --------------------------------------------------------- plantillas

const TPL_KEY = 'cdb.userTemplates';
const readTemplates = () => { try { return JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); } catch { return []; } };
const writeTemplates = (list) => localStorage.setItem(TPL_KEY, JSON.stringify(list));

// ------------------------------------------------------------ PNG

function crc32(bytes) {
  let c = ~0;
  for (const b of bytes) {
    c ^= b;
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

/** Inserta el bloque pHYs (resolución en ppp) tras IHDR. */
function withDpi(png, dpi) {
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1;
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  const ihdrEnd = 8 + 12 + new DataView(png.buffer, png.byteOffset).getUint32(8);
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, ihdrEnd), 0);
  out.set(chunk, ihdrEnd);
  out.set(png.subarray(ihdrEnd), ihdrEnd + chunk.length);
  return out;
}

let htmlToImage = null;
function loadHtmlToImage() {
  if (htmlToImage) return htmlToImage;
  htmlToImage = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/html-to-image.js', import.meta.url).href;
    s.onload = () => resolve(window.htmlToImage);
    s.onerror = () => reject(new Error('No se pudo cargar el generador de imágenes'));
    document.head.appendChild(s);
  });
  return htmlToImage;
}

const toDataUrl = (blob) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });

/** @font-face de lo que se usa (familia, grosor y estilo), con los archivos incrustados. */
async function fontCss(root, customFonts) {
  const used = new Map(); // familia -> Set('400 normal')
  const add = (stack, weight, style) => {
    for (const f of String(stack || '').split(',')) {
      const fam = f.trim().replace(/^['"]|['"]$/g, '');
      if (!used.has(fam)) used.set(fam, new Set());
      used.get(fam).add(`${weight} ${style === 'italic' ? 'italic' : 'normal'}`);
    }
  };
  for (const el of [root, ...root.querySelectorAll('*')]) {
    const cs = getComputedStyle(el);
    add(cs.fontFamily, cs.fontWeight, cs.fontStyle);
  }
  // Las incluidas (rutas relativas a su CSS) y las descargadas (ya absolutas).
  const local = new URL('../vendor/fonts/fonts.css', import.meta.url).href;
  const sheets = [{ url: local, text: await fetch(local).then((r) => r.text()).catch(() => '') }];
  for (const f of customFonts || []) if (used.has(f)) sheets.push({ url: local, text: await fetchFontCss(f).catch(() => '') });
  const faces = [];
  for (const { url, text } of sheets) {
    for (const block of text.match(/@font-face\s*{[^}]*}/g) || []) {
      const family = /font-family:\s*['"]?([^;'"]+)['"]?;/.exec(block)?.[1];
      if (!family || !used.has(family)) continue;
      const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
      // Sólo latín (las que no indican rango, o las que cubren U+0000-00FF / U+0100…).
      if (range && !/U\+0000-00FF|U\+0100/i.test(range)) continue;
      const src = /url\(['"]?([^)'"]+)['"]?\)/.exec(block)?.[1];
      if (!src) continue;
      const weight = Number(/font-weight:\s*(\d+)/.exec(block)?.[1] || 400);
      const style = /font-style:\s*italic/.test(block) ? 'italic' : 'normal';
      faces.push({ family, weight, style, block, src: new URL(src, url).href });
    }
  }
  // Para cada grosor usado, el más cercano que exista de esa familia.
  const wanted = new Set();
  for (const [family, combos] of used) {
    for (const combo of combos) {
      const [w, style] = combo.split(' ');
      const options = faces.filter((f) => f.family === family && f.style === style);
      const pool = options.length ? options : faces.filter((f) => f.family === family);
      if (!pool.length) continue;
      const best = pool.reduce((a, b) => (Math.abs(b.weight - w) < Math.abs(a.weight - w) ? b : a)).weight;
      for (const f of pool) if (f.weight === best) wanted.add(f);
    }
  }
  let css = '';
  for (const f of wanted) {
    const data = await fetch(f.src).then((r) => r.blob()).then(toDataUrl).catch(() => null);
    if (data) css += f.block.replace(/url\([^)]+\)/, `url(${data})`) + '\n';
  }
  return css;
}

/** Pinta `el` fuera de la vista y lo convierte en PNG o JPEG a la resolución pedida. */
async function elementImage(el, wMm, hMm, customFonts, { dpi = DPI, format = 'png', quality = 92 } = {}) {
  const lib = await loadHtmlToImage();
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${wMm}mm;height:${hMm}mm;background:#fff`;
  document.body.appendChild(host);
  try {
    mountSheet(host, el);
    await whenReady(host);
    const width = Math.round(wMm * PX_PER_MM);
    const height = Math.round(hMm * PX_PER_MM);
    const opts = {
      width, height, pixelRatio: dpi / 96, backgroundColor: '#ffffff', cacheBust: false,
      fontEmbedCSS: await fontCss(el, customFonts), style: { margin: '0' },
    };
    const jpg = format === 'jpg';
    const url = jpg ? await lib.toJpeg(el, { ...opts, quality: quality / 100 }) : await lib.toPng(el, opts);
    const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
    return {
      data: jpg ? jpegWithDpi(bytes, dpi) : withDpi(bytes, dpi),
      type: jpg ? 'image/jpeg' : 'image/png',
      ext: jpg ? 'jpg' : 'png',
      width: Math.round(wMm / 25.4 * dpi),
      height: Math.round(hMm / 25.4 * dpi),
    };
  } finally {
    host.remove();
  }
}

async function exportPng(payload) {
  const state = normalizeState(payload.state);
  await loadCustomFonts(state.customFonts);
  const el = renderSheet(scaledState(state, payload.fitScale || 1, payload.fitCols), payload.assets || {}, { editor: false });
  const res = await elementImage(el, sheetWidth(state), PANEL_MM, state.customFonts, payload);
  download(new Blob([res.data], { type: res.type }), `${safeName(payload.suggestedName) || 'librito'}.${res.ext}`);
  return { path: '', width: res.width, height: res.height };
}

async function exportLabelPng(payload) {
  const state = normalizeState(payload.state);
  await loadCustomFonts(state.customFonts);
  const cfg = normalizeSheetConfig(payload.sheet);
  const el = renderLabel(state, payload.assets || {}, { diameter: cfg.diameter, hole: cfg.hole, bleed: 0 });
  const res = await elementImage(el, cfg.diameter, cfg.diameter, state.customFonts, payload);
  download(new Blob([res.data], { type: res.type }), `${safeName(payload.suggestedName) || 'disco'} - pegatina.${res.ext}`);
  return { path: '', width: res.width, height: res.height };
}

// ------------------------------------------------------------ PDF

/**
 * La página de impresión de la app se monta en un marco oculto y se abre el
 * diálogo de imprimir del navegador (ahí se elige «Guardar como PDF»).
 */
function printJob(payload, mode) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:-30000px;top:0;width:1200px;height:900px;border:0';
    const timer = setTimeout(() => { frame.remove(); reject(new Error('Tiempo de espera agotado al preparar la impresión')); }, 30000);
    window.__cdbPrintApi = {
      printPayload: async () => ({ ...payload, mode }),
      printReady: async (error) => {
        clearTimeout(timer);
        if (error) { frame.remove(); reject(new Error(error)); return; }
        setTimeout(() => {
          frame.contentWindow.focus();
          frame.contentWindow.print();
          // print() espera a que se cierre el diálogo; luego se limpia.
          setTimeout(() => frame.remove(), 1000);
          resolve({ path: '' });
        }, 50);
      },
    };
    frame.src = new URL(`../print/print.html?mode=${mode}`, import.meta.url).href;
    document.body.appendChild(frame);
  });
}

// ------------------------------------------------------------ puente

let menuHandler = () => {};
let dirty = false;

const api = {
  onMenu: (fn) => { menuHandler = fn; },
  setDirty: async (v) => { dirty = !!v; },
  setTitle: async (t) => { document.title = t; },
  closeNow: async () => {},
  appVersion: async () => (await import('./build-info.js').catch(() => ({ VERSION: 'web' }))).VERSION,
  onUpdate: () => {},
  updateStatus: async () => ({ state: 'idle' }),
  checkUpdates: async () => {},
  installUpdate: async () => {},
  openExternal: async (url) => { window.open(url, '_blank', 'noopener'); },
  smokeDir: async () => null,
  smokeOnly: async () => null,
  smokeLong: async () => null,
  initialFile: async () => null,
  openProject,
  saveProject,
  openCue: async () => {
    const f = await pickFile('.cue');
    return f ? { text: await f.text(), durations: {} } : null;
  },
  readCue: async () => null,
  // Desde el navegador sólo Deezer deja leer sus listas (JSONP); el resto
  // de servicios no envía CORS: hay que pegar la lista o usar el escritorio.
  fetchPlaylist: async (url) => {
    try {
      return { ok: true, playlist: await fetchPlaylist(url, deezerJsonp) };
    } catch (err) {
      return { ok: false, error: err.message, needsDesktop: !!err.needsDesktop };
    }
  },
  canFetchPlaylist: (service) => service === 'deezer',
  // MusicBrainz y Cover Art Archive envían CORS: fetch directo (el navegador
  // no deja cambiar el User-Agent; MusicBrainz identifica la web por Origin).
  mbFetch: async (url, as = 'json') => {
    if (!isAllowedMbUrl(url)) return { ok: false, status: 0, error: 'Dirección no permitida.' };
    const res = await fetch(url, { headers: { Accept: as === 'json' ? 'application/json' : 'image/*' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) return { ok: false, status: res.status };
    if (as === 'json') return { ok: true, status: res.status, data: await res.json() };
    const blob = await res.blob();
    const data = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
    return { ok: true, status: res.status, data };
  },
  saveTextFile: async ({ data, suggestedName, extension, mime }) => {
    const name = `${safeName(suggestedName) || 'lista'}.${extension}`;
    download(new Blob([data], { type: `${mime || 'text/plain'};charset=utf-8` }), name);
    return name;
  },
  pathForFile: () => '',
  exportPdf: (payload) => printJob(payload, 'pdf'),
  exportPng,
  exportLabels: (payload, { test = false } = {}) => printJob(payload, test ? 'labels-test' : 'labels'),
  exportLabelPng,
  exportTray: (payload) => printJob(payload, 'tray'),
  exportCalibration: () => printJob({}, 'calibration'),
  pickOutputFolder,
  writeOutput,
  finishOutput,
  smokeFixtures: async () => [],
  showInFolder: async () => {},
  openPath: async () => {},
  listTemplates: async () => readTemplates().sort((a, b) => a.name.localeCompare(b.name)),
  saveTemplate: async (tpl) => {
    const file = `${safeName(tpl.name) || 'plantilla'}.json`;
    writeTemplates([...readTemplates().filter((t) => t.file !== file), { ...tpl, file }]);
    return file;
  },
  deleteTemplate: async (file) => writeTemplates(readTemplates().filter((t) => t.file !== file)),
  exportTemplate: async (tpl) => {
    download(new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' }), `${safeName(tpl.name) || 'plantilla'}.cdtemplate`);
    return tpl.name;
  },
  importTemplate: async () => {
    const f = await pickFile('.cdtemplate,.json');
    return f ? JSON.parse(await f.text()) : null;
  },
  printPayload: async () => null,
  printReady: async () => {},
  smokeCapture: async () => {},
  smokeDone: async () => {},
};

if (!window.api) {
  window.api = api;
  document.documentElement.classList.add('web');
  // Atajos de teclado que en escritorio da el menú.
  const keys = { s: 'save', o: 'open', p: 'export-pdf' };
  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 's' && e.shiftKey) { e.preventDefault(); menuHandler('save-as'); return; }
    if (k === 'p' && e.shiftKey) { e.preventDefault(); menuHandler('export-png'); return; }
    if (keys[k]) { e.preventDefault(); menuHandler(keys[k]); }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  // Enlace a la app de escritorio.
  window.addEventListener('DOMContentLoaded', () => {
    const brand = document.querySelector('.topbar .brand');
    if (!brand) return;
    const a = document.createElement('a');
    a.href = RELEASES;
    a.target = '_blank';
    a.rel = 'noopener';
    a.className = 'web-download';
    a.textContent = '⬇ App para Windows';
    a.title = 'Descarga la app de escritorio (funciona sin internet y exporta el PDF directamente)';
    brand.after(a);
  });
}
