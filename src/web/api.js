// Versión web (GitHub Pages): sustituye al puente de Electron (preload.cjs)
// con lo que ofrece el navegador. En la app de escritorio no hace nada.
import { renderSheet, mountSheet, whenReady, scaledState } from '../shared/render.js';
import { renderLabel, normalizeSheetConfig } from '../shared/disc-label.js';
import { normalizeState, sheetWidth, PANEL_MM } from '../shared/model.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { fontCss } from '../renderer/font-embed.js';
import { zipParts } from '../shared/zip.js';
import { jpegWithDpi } from '../shared/image-dpi.js';
import { fetchPlaylist, detectService, SERVICE_NAMES } from '../shared/playlist.js';
import { isAllowedMbUrl } from '../shared/musicbrainz.js';
import { imagePdfParts } from '../shared/image-pdf.js';
import { buildPages } from '../print/pages.js';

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

// Safari, y cualquier navegador del iPhone y del iPad: todos llevan WebKit.
const WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);

/** Convierte en PNG o JPEG un elemento ya montado, a la resolución pedida. */
async function mountedImage(el, wMm, hMm, customFonts, { dpi = DPI, format = 'png', quality = 92 } = {}) {
  const lib = await loadHtmlToImage();
  const opts = {
    width: Math.round(wMm * PX_PER_MM), height: Math.round(hMm * PX_PER_MM), pixelRatio: dpi / 96, backgroundColor: '#ffffff', cacheBust: false,
    fontEmbedCSS: await fontCss(el, customFonts), style: { margin: '0' },
  };
  const jpg = format === 'jpg';
  const draw = () => (jpg ? lib.toJpeg(el, { ...opts, quality: quality / 100 }) : lib.toPng(el, opts));
  let url = await draw();
  // WebKit da la imagen por lista antes de cargar las fotos y las letras que
  // lleva dentro: se repite hasta que dos seguidas salen iguales.
  for (let i = 0, last = ''; WEBKIT && i < 5 && url !== last; i += 1) {
    last = url;
    await new Promise((res) => { setTimeout(res, 120); });
    url = await draw();
  }
  const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
  return {
    data: jpg ? jpegWithDpi(bytes, dpi) : withDpi(bytes, dpi),
    type: jpg ? 'image/jpeg' : 'image/png',
    ext: jpg ? 'jpg' : 'png',
    width: Math.round(wMm / 25.4 * dpi),
    height: Math.round(hMm / 25.4 * dpi),
  };
}

/** Pinta `el` fuera de la vista y lo convierte en imagen. */
async function elementImage(el, wMm, hMm, customFonts, options) {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${wMm}mm;height:${hMm}mm;background:#fff`;
  document.body.appendChild(host);
  try {
    mountSheet(host, el);
    await whenReady(host);
    return await mountedImage(el, wMm, hMm, customFonts, options);
  } finally {
    host.remove();
  }
}

async function exportPng(payload) {
  const state = normalizeState(payload.state);
  await loadCustomFonts(state.customFonts);
  const el = renderSheet(scaledState(state, payload.fitScale || 1, payload.fitCols), payload.assets || {}, { editor: false, spread: payload.spread });
  const res = await elementImage(el, sheetWidth(state, payload.spread), PANEL_MM, state.customFonts, payload);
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
 * PDF de verdad, con cada página como imagen a 300 ppp. Para WebKit: al imprimir
 * la página, cambia la escala (un cuadrado de 120 mm sale de 113 o de 128) y
 * añade una hoja en blanco; en un PDF A4 las medidas son las que son.
 */
export async function pdfBlob(payload, mode) {
  const state = payload.state ? normalizeState(payload.state) : null;
  const fonts = state?.customFonts;
  if (state) await loadCustomFonts(fonts);
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;left:-30000px;top:0;background:#fff';
  document.body.appendChild(root);
  try {
    const out = [];
    for (const page of await buildPages(root, { ...payload, mode }, state)) {
      const w = parseFloat(page.style.width);
      const h = parseFloat(page.style.height);
      const img = await mountedImage(page, w, h, fonts, { dpi: DPI, format: 'jpg', quality: 95 });
      // El tamaño real del lienzo, que puede diferir en un píxel del calculado.
      const px = await jpegSize(img.data);
      out.push({ data: img.data, ...px, w, h });
      page.remove();
    }
    return new Blob(imagePdfParts(out, payload.suggestedName || 'Disc Studio'), { type: 'application/pdf' });
  } finally {
    root.remove();
  }
}
async function jpegSize(bytes) {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  try { img.src = url; await img.decode(); return { width: img.naturalWidth, height: img.naturalHeight }; } finally { URL.revokeObjectURL(url); }
}

const PDF_NAMES = { labels: 'pegatinas', 'labels-test': 'hoja de prueba', 'labels-x': 'prueba X', tray: 'trasera', calibration: 'calibración', pdf: 'carátulas' };

/**
 * Prepara el PDF y enseña el botón para imprimirlo: el menú de compartir sólo
 * se puede abrir justo después de un toque, y el PDF tarda unos segundos.
 */
async function pdfJob(payload, mode) {
  const blob = await pdfBlob(payload, mode);
  const name = `${[safeName(payload.suggestedName), PDF_NAMES[mode]].filter(Boolean).join(' - ')}.pdf`;
  const file = new File([blob], name, { type: 'application/pdf' });
  const share = !!navigator.canShare?.({ files: [file] });
  return new Promise((resolve) => {
    let res = null;
    const dlg = document.createElement('dialog');
    dlg.className = 'pdf-ready';
    const add = (tag, text, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
    const act = (text, cls, fn) => { const b = add('button', text, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const row = add('div', '', 'pdf-ready-actions');
    if (share) {
      row.append(act('Imprimir…', 'primary', async () => {
        try {
          await navigator.share({ files: [file] });
        } catch (err) {
          // Al cerrar el menú no se sabe si se ha llegado a imprimir: que lo diga quien lo ha hecho.
          if (err?.name === 'AbortError') { res = { path: '', pdf: true }; quit.textContent = 'Ya está impresa'; return; }
          download(blob, name);
        }
        res = { path: '', pdf: true };
        dlg.close();
      }));
    }
    const quit = act('Cancelar', 'ghost', () => dlg.close());
    row.append(act('Guardar el PDF', share ? '' : 'primary', () => { download(blob, name); res = { path: '', pdf: true }; dlg.close(); }), quit);
    dlg.append(add('h2', 'La hoja está lista'),
      add('p', share ? 'Toca «Imprimir…» y, en el menú que sale, elige «Imprimir». Papel A4 y escala 100 %.' : 'Guarda el PDF, ábrelo e imprímelo en A4 con la escala al 100 %.'), row);
    dlg.addEventListener('close', () => { dlg.remove(); resolve(res); });
    document.body.appendChild(dlg);
    dlg.showModal();
  });
}

/**
 * La página de impresión de la app se monta en un marco oculto y se abre el
 * diálogo de imprimir del navegador (ahí se elige «Guardar como PDF»).
 */
function printJob(payload, mode) {
  if (WEBKIT) return pdfJob(payload, mode);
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

const NO_BURN = { ok: false, error: { code: 'web', message: 'La web no puede grabar CDs: usa la app de Windows o guarda los WAV.' } };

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
  exportLabels: (payload, { test = false, trial = null } = {}) => (Number.isInteger(trial) ? printJob({ ...payload, trial }, 'labels-x') : printJob(payload, test ? 'labels-test' : 'labels')),
  exportLabelPng,
  exportTray: (payload) => printJob(payload, 'tray'),
  exportCalibration: () => printJob({}, 'calibration'),
  pickOutputFolder,
  writeOutput,
  finishOutput,
  // La web no graba CDs: sólo la app de Windows (con IMAPI2).
  canBurnDisc: () => ({ available: false, reason: 'web' }),
  burnDrives: async () => NO_BURN,
  burnPrepare: async () => NO_BURN,
  burnWriteTrack: async () => NO_BURN,
  burnDisc: async () => NO_BURN,
  burnCancel: async () => NO_BURN,
  burnDiscard: async () => ({ ok: true }),
  onBurnProgress: () => () => {},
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
}
