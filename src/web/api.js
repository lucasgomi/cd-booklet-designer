// Versión web (GitHub Pages): sustituye al puente de Electron (preload.cjs)
// con lo que ofrece el navegador. En la app de escritorio no hace nada.
import { renderSheet, mountSheet, whenReady, scaledState } from '../shared/render.js';
import { renderLabel, normalizeSheetConfig } from '../shared/disc-label.js';
import { normalizeState, sheetWidth, PANEL_MM } from '../shared/model.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { fontCss } from '../renderer/font-embed.js';
import { crc32, zipParts } from '../shared/zip.js';
import { jpegWithDpi } from '../shared/image-dpi.js';
import { fetchPlaylist, detectService, SERVICE_NAMES } from '../shared/playlist.js';
import { isAllowedMbUrl } from '../shared/musicbrainz.js';
import { imagePdfParts } from '../shared/image-pdf.js';
import { buildPages } from '../print/pages.js';
import { readOthers } from '../print/others.js';
import { browserKind } from './browser.js';
import { errorText } from '../shared/error-text.js';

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
    const err = new Error(`Las listas de ${SERVICE_NAMES[info?.service] || 'ese servicio'} no se pueden leer desde la web porque el servicio no lo permite. Pega la lista como texto o usa la aplicación de escritorio.`);
    err.needsDesktop = true;
    return Promise.reject(err);
  }
  return new Promise((resolve, reject) => {
    const cb = `__cdbDeezer${(jsonpSeq += 1)}`;
    u.searchParams.set('output', 'jsonp');
    u.searchParams.set('callback', cb);
    const script = document.createElement('script');
    const done = () => { delete window[cb]; script.remove(); clearTimeout(timer); };
    const timer = setTimeout(() => { done(); reject(new Error('Deezer no responde. Vuelve a intentarlo más tarde.')); }, 15000);
    window[cb] = (data) => { done(); resolve(JSON.stringify(data)); };
    script.onerror = () => { done(); reject(new Error('No se ha podido conectar con Deezer. Comprueba la conexión.')); };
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
/** Escribe un archivo; con `append`, un trozo más al final (las imágenes de CD son enormes). */
async function writeOutput(rel, bytes, { append = false } = {}) {
  if (zipFiles) {
    // En Blob, el navegador puede dejarlo en el disco en vez de en la memoria.
    let f = append && zipFiles.find((x) => x.name === rel);
    if (!f) { f = { name: rel, parts: [], crc: 0, size: 0 }; zipFiles.push(f); }
    f.parts.push(new Blob([bytes]));
    f.crc = crc32(bytes, f.crc);
    f.size += bytes.length;
    return;
  }
  const parts = String(rel).split('/');
  let dir = outDir;
  for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true });
  const handle = await dir.getFileHandle(parts.at(-1), { create: true });
  const w = await handle.createWritable({ keepExistingData: append });
  if (append) await w.seek((await handle.getFile()).size);
  await w.write(bytes);
  await w.close();
}
/** Borra un archivo a medio escribir (se ha cancelado o ha fallado). */
async function dropOutput(rel) {
  if (zipFiles) { zipFiles = zipFiles.filter((f) => f.name !== rel); return; }
  const parts = String(rel).split('/');
  let dir = outDir;
  for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p);
  await dir.removeEntry(parts.at(-1));
}
async function finishOutput(name) {
  if (zipFiles) {
    download(new Blob(zipParts(zipFiles), { type: 'application/zip' }), `${safeName(name) || 'CD'}.zip`);
    zipFiles = null;
  }
  return {};
}

// Con la API de archivos del navegador (Chrome, Edge) «Guardar» sobrescribe
// el mismo archivo; en los demás, descarga una copia. Cada archivo va unido a
// su proyecto (por id): si no, guardar uno nuevo machacaría el anterior.
const projectHandles = new Map();
let openedHandle = null;
const fsApi = typeof window.showSaveFilePicker === 'function';
const CDBOOK = [{ description: 'Proyecto de Disc Studio', accept: { 'application/json': ['.cdbook'] } }];

async function openProject() {
  if (fsApi) {
    try {
      const [handle] = await window.showOpenFilePicker({ types: CDBOOK });
      openedHandle = handle;
      const file = await handle.getFile();
      return { data: await file.text(), path: file.name };
    } catch { return null; }
  }
  const file = await pickFile('.cdbook,application/json');
  return file ? { data: await file.text(), path: file.name } : null;
}

/** El último archivo abierto es el de este proyecto. */
function bindProject(id) {
  if (openedHandle) projectHandles.set(id, openedHandle);
  openedHandle = null;
}

async function saveProject({ id, data, suggestedName, saveAs }) {
  const name = `${safeName(suggestedName) || 'libreto'}.cdbook`;
  if (fsApi) {
    let handle = saveAs ? null : projectHandles.get(id);
    try {
      handle ||= await window.showSaveFilePicker({ suggestedName: name, types: CDBOOK });
    } catch (err) {
      if (err.name === 'AbortError') return null; // ha cancelado
      throw err;
    }
    const w = await handle.createWritable();
    await w.write(data);
    await w.close();
    projectHandles.set(id, handle);
    return handle.name;
  }
  download(new Blob([data], { type: 'application/json' }), name);
  return name;
}

// --------------------------------------------------------- plantillas
// Las de versiones anteriores: sólo se leen y se borran (las nuevas, en user-templates.js).

const TPL_KEY = 'cdb.userTemplates';
const readTemplates = () => { try { return JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); } catch { return []; } };
const writeTemplates = (list) => localStorage.setItem(TPL_KEY, JSON.stringify(list));

// ------------------------------------------------------------ PNG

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
    s.onerror = () => reject(new Error('No se ha podido cargar el generador de imágenes. Recarga la página y vuelve a intentarlo'));
    document.head.appendChild(s);
  });
  return htmlToImage;
}

const BROWSER = browserKind(navigator.userAgent, navigator.maxTouchPoints);
const WEBKIT = BROWSER !== 'other';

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
  download(new Blob([res.data], { type: res.type }), `${safeName(payload.suggestedName) || 'libreto'}.${res.ext}`);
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

/** Cada hoja del trabajo como JPEG a 300 ppp: [{ data, w, h }], con las medidas en mm. */
async function pageImages(payload, mode) {
  const state = payload.state ? normalizeState(payload.state) : null;
  const others = readOthers(payload);
  const fonts = state && [...new Set([state, ...others.map((o) => o.state)].flatMap((s) => s.customFonts))];
  if (state) await loadCustomFonts(fonts);
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;left:-30000px;top:0;background:#fff';
  document.body.appendChild(root);
  try {
    const out = [];
    for (const page of await buildPages(root, { ...payload, others, mode }, state)) {
      const w = parseFloat(page.style.width);
      const h = parseFloat(page.style.height);
      out.push({ data: (await mountedImage(page, w, h, fonts, { dpi: DPI, format: 'jpg', quality: 95 })).data, w, h });
      page.remove();
    }
    return out;
  } finally {
    root.remove();
  }
}

/** PDF exacto. Para WebKit, que desde su diálogo de imprimir no lo da con las medidas exactas (ver iosPrint y webkitPrint). */
export async function pdfBlob(payload, mode) {
  const pages = [];
  // El tamaño real del lienzo puede diferir en un píxel del calculado.
  for (const p of await pageImages(payload, mode)) pages.push({ ...p, ...await jpegSize(p.data) });
  return new Blob(imagePdfParts(pages, payload.suggestedName || 'Disc Studio'), { type: 'application/pdf' });
}
async function jpegSize(bytes) {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  try { img.src = url; await img.decode(); return { width: img.naturalWidth, height: img.naturalHeight }; } finally { URL.revokeObjectURL(url); }
}

const PDF_NAMES = { labels: 'pegatinas', 'labels-test': 'hoja de prueba', 'labels-x': 'prueba de orientación', tray: 'contraportada', calibration: 'calibración', pdf: 'carátulas' };

const pdfName = (payload, mode) => `${[safeName(payload.suggestedName), PDF_NAMES[mode]].filter(Boolean).join(' - ')}.pdf`;

/** Guarda el PDF exacto (sólo hace falta en WebKit; los demás lo dan en su diálogo de imprimir). */
async function savePdf(payload, mode) {
  download(await pdfBlob(payload, mode), pdfName(payload, mode));
  return { path: '', pdf: true };
}

/** iPhone y iPad: el PDF exacto, al menú del sistema (share-print.js). Si el navegador no deja, se descarga. */
async function iosPrint(payload, mode) {
  const { canSharePdf, sharePrint } = await import('./share-print.js');
  if (!canSharePdf()) return savePdf(payload, mode);
  return sharePrint(async () => new File([await pdfBlob(payload, mode)], pdfName(payload, mode), { type: 'application/pdf' }));
}

/**
 * Safari en el Mac. Dos diferencias con los demás:
 * - Al imprimir un marco sale la página que lo contiene. Por eso las hojas se
 *   montan en la propia app, que se esconde sólo en el papel.
 * - La web no puede fijar el papel ni los márgenes: cada píxel se pinta a 0,8 pt en
 *   vez de a 0,75 (un 6,7 % más grande) y, si algo es más ancho que la zona
 *   imprimible, lo encoge todo. Cada hoja va en una caja del tamaño que diga él, sin
 *   salirse, y reducida justo lo que él amplía: sale a tamaño real sea cual sea el
 *   margen. Se centra a lo ancho y se cuelga de arriba, que es lo que se sabe seguro:
 *   el alto de la caja no siempre es el del papel. Las apaisadas van giradas, porque el
 *   folio sale de pie.
 * Cada hoja va como imagen: en vivo, WebKit pinta mal en papel algunos recortes y fotos.
 */
const WEBKIT_ZOOM = 0.75 / 0.8;
let printed = null; // lo último que se ha mandado imprimir
async function webkitPrint(payload, mode) {
  const pages = await pageImages(payload, mode);
  for (const img of printed?.querySelectorAll('img') || []) URL.revokeObjectURL(img.src);
  printed?.remove();
  printed = document.createElement('div');
  printed.className = 'webkit-print';
  printed.setAttribute('aria-hidden', 'true');
  for (const { data, w, h } of pages) {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([data], { type: 'image/jpeg' }));
    img.alt = '';
    // De pie, la hoja mide pw × ph; `half`, media hoja ya reducida. El margen de arriba
    // se toma igual que los de los lados (en margin-top, el % va respecto al ancho).
    const [pw, ph] = w > h ? [h, w] : [w, h];
    const half = (v) => `${(v * WEBKIT_ZOOM) / 2}mm`;
    img.style.cssText = `width:${w}mm;height:${h}mm;top:${half(ph)};margin-top:calc(50% - ${half(pw)});transform:translate(-50%,-50%)${w > h ? ' rotate(90deg)' : ''} scale(${WEBKIT_ZOOM})`;
    const box = document.createElement('div');
    box.className = 'webkit-page';
    box.appendChild(img);
    printed.appendChild(box);
  }
  document.body.appendChild(printed);
  await Promise.all([...printed.querySelectorAll('img')].map((im) => im.decode()));
  // print() puede no esperar y seguir leyendo la hoja mientras se elige la
  // impresora: se queda montada (fuera de la vista) hasta la siguiente impresión.
  window.print();
  return { path: '', direct: true };
}

/**
 * La página de impresión de la app se monta en un marco oculto y se abre el
 * diálogo de imprimir del navegador (ahí se elige «Guardar como PDF»).
 */
function printJob(payload, mode) {
  if (BROWSER === 'ios') return iosPrint(payload, mode);
  if (payload.asPdf) return savePdf(payload, mode);
  if (WEBKIT) return webkitPrint(payload, mode);
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:-30000px;top:0;width:1200px;height:900px;border:0';
    const timer = setTimeout(() => { frame.remove(); reject(new Error('La preparación de la impresión ha tardado demasiado. Vuelve a intentarlo.')); }, 30000);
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

const NO_BURN = { ok: false, error: { code: 'web', message: 'La versión web no puede grabar CD. Usa la aplicación de Windows o guarda los WAV.' } };

let menuHandler = () => {};
let dirty = false;

const api = {
  onMenu: (fn) => { menuHandler = fn; },
  setDirty: async (v) => { dirty = !!v; },
  setTitle: async (t) => { document.title = t; },
  // El icono con el que se instala la web en el teléfono o el ordenador. Si ya está
  // instalada no cambia: lo decide el sistema.
  setThemeIcon: async (id) => {
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', new URL(`../renderer/brand/themes/${id}-touch.png`, import.meta.url).href);
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', id === 'graphite' ? 'manifest.webmanifest' : `manifest-${id}.webmanifest`);
  },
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
  bindProject,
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
      return { ok: false, error: errorText(err), needsDesktop: !!err.needsDesktop };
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
  exportLabels: (payload, { test = false, trial = null, asPdf = false } = {}) => (Number.isInteger(trial) ? printJob({ ...payload, trial }, 'labels-x') : printJob({ ...payload, asPdf }, test ? 'labels-test' : 'labels')),
  exportLabelPng,
  exportTray: (payload) => printJob(payload, 'tray'),
  exportCalibration: ({ asPdf = false } = {}) => printJob({ asPdf }, 'calibration'),
  // ¿Hace falta un botón aparte para guardar el PDF? (En el iPhone va en el mismo menú.)
  separatePdf: () => BROWSER === 'webkit',
  pickOutputFolder,
  writeOutput,
  dropOutput,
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
  deleteTemplate: async (file) => writeTemplates(readTemplates().filter((t) => t.file !== file)),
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
