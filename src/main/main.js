// Proceso principal: ventana, menús, diálogos de archivo y exportación.
import { app, BrowserWindow, Menu, dialog, ipcMain, net, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { audioDuration } from './audio.js';
import { withDpi } from './png.js';
import { jpegWithDpi } from '../shared/image-dpi.js';
import { fetchPlaylist } from '../shared/playlist.js';
import { createBurner } from './burn.js';
import { isAllowedMbUrl, userAgent as mbUserAgent } from '../shared/musicbrainz.js';
import { initUpdates, checkForUpdates, installUpdateNow, lastUpdateStatus } from './updater.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '..');
const PRELOAD = path.join(here, 'preload.cjs');
const SMOKE_DIR = process.env.CDBOOK_SMOKE || null;
const PANEL_MM = 120;
const PNG_DPI = 300;

// La app se llamaba «CD Booklet Designer»: sus datos (plantillas propias,
// hojas de pegatinas empezadas, favoritas…) siguen en la misma carpeta.
// La prueba automática usa un perfil suyo: ni toca los datos de nadie ni choca
// con otra prueba que esté en marcha a la vez.
app.setPath('userData', SMOKE_DIR ? path.join(SMOKE_DIR, 'perfil') : path.join(app.getPath('appData'), 'CD Booklet Designer'));

let mainWindow = null;
if (SMOKE_DIR) console.log('[main] arrancando prueba en', SMOKE_DIR);
let dirty = false;
let forceClose = false;
const printJobs = new Map(); // webContents.id -> { payload, resolve }

const templatesDir = () => path.join(app.getPath('userData'), 'plantillas');

// ---------------------------------------------------------------- ventana

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 680,
    show: true,
    backgroundColor: '#171b1a',
    title: 'Disc Studio',
    icon: path.join(SRC, '..', 'build', 'icon.png'),
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false },
  });
  mainWindow.loadFile(path.join(SRC, 'renderer', 'index.html'));
  if (SMOKE_DIR) logConsole(mainWindow, 'ui');
  mainWindow.on('close', (e) => {
    // Cerrar a mitad de una grabación deja el CD inservible.
    if (burner.isBusy() && !SMOKE_DIR) {
      const stop = dialog.showMessageBoxSync(mainWindow, {
        type: 'warning',
        buttons: ['Seguir grabando', 'Parar y salir'],
        defaultId: 0,
        cancelId: 0,
        title: 'Grabando un CD',
        message: 'Se está grabando un CD. Si sales ahora, el CD se queda a medias (un CD-R no se puede volver a usar).',
      });
      if (stop === 0) { e.preventDefault(); return; }
      burner.cleanup();
    }
    if (!dirty || forceClose || SMOKE_DIR) return;
    e.preventDefault();
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['Guardar', 'No guardar', 'Cancelar'],
      defaultId: 0,
      cancelId: 2,
      title: 'Cambios sin guardar',
      message: '¿Guardar los cambios del proyecto antes de salir?',
    });
    if (choice === 0) mainWindow.webContents.send('menu', 'save-and-close');
    else if (choice === 1) { forceClose = true; mainWindow.close(); }
  });
  // Abrir enlaces externos en el navegador.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  buildMenu();
}

function send(cmd) {
  mainWindow?.webContents.send('menu', cmd);
}

function buildMenu() {
  const template = [
    { label: 'Archivo', submenu: [
      { label: 'Nuevo proyecto', accelerator: 'CmdOrCtrl+N', click: () => send('new') },
      { label: 'Abrir proyecto…', accelerator: 'CmdOrCtrl+O', click: () => send('open') },
      { label: 'Proyectos recientes y versiones…', accelerator: 'CmdOrCtrl+Shift+O', click: () => send('home') },
      { label: 'Guardar', accelerator: 'CmdOrCtrl+S', click: () => send('save') },
      { label: 'Guardar como…', accelerator: 'CmdOrCtrl+Shift+S', click: () => send('save-as') },
      { type: 'separator' },
      { label: 'Cargar ejemplo', click: () => send('example') },
      { type: 'separator' },
      { label: 'Exportar PDF (A4, tamaño real)…', accelerator: 'CmdOrCtrl+P', click: () => send('export-pdf') },
      { label: 'Exportar PNG…', accelerator: 'CmdOrCtrl+Shift+P', click: () => send('export-png') },
      { label: 'Exportar JPEG…', click: () => send('export-jpg') },
      { label: 'Exportar SVG…', click: () => send('export-svg') },
      { label: 'Exportar pegatinas del CD (PDF)…', click: () => send('export-labels') },
      { label: 'Exportar trasera de caja normal (PDF)…', click: () => send('export-tray') },
      { label: 'Hoja de calibración de la impresora (PDF)…', click: () => send('calibration') },
      { type: 'separator' },
      { label: 'Ajustes…', accelerator: 'CmdOrCtrl+,', click: () => send('settings') },
      { type: 'separator' },
      { role: 'quit', label: 'Salir' },
    ] },
    { label: 'Editar', submenu: [
      { label: 'Deshacer', accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
      { label: 'Rehacer', accelerator: 'CmdOrCtrl+Y', click: () => send('redo') },
      { type: 'separator' },
      { label: 'Explorar estilos…', accelerator: 'CmdOrCtrl+E', click: () => send('styles') },
      { type: 'separator' },
      { role: 'cut', label: 'Cortar' },
      { role: 'copy', label: 'Copiar' },
      { role: 'paste', label: 'Pegar' },
      { role: 'selectAll', label: 'Seleccionar todo' },
    ] },
    { label: 'Ayuda', submenu: [
      { label: 'Buscar actualizaciones…', click: () => checkForUpdates(true) },
      { label: 'Página del proyecto', click: () => shell.openExternal('https://github.com/lucasgomi/cd-booklet-designer') },
      { label: 'Acerca de y licencias…', click: () => send('licenses') },
      { type: 'separator' },
      { label: `Versión ${app.getVersion()}`, enabled: false },
    ] },
    { label: 'Ver', submenu: [
      { label: 'Acercar', accelerator: 'CmdOrCtrl+=', click: () => send('zoom-in') },
      { label: 'Alejar', accelerator: 'CmdOrCtrl+-', click: () => send('zoom-out') },
      { label: 'Ajustar a la ventana', accelerator: 'CmdOrCtrl+0', click: () => send('zoom-fit') },
      { type: 'separator' },
      { label: 'Mostrar/ocultar margen de seguridad', accelerator: 'CmdOrCtrl+M', click: () => send('toggle-safe') },
      { type: 'separator' },
      { role: 'toggleDevTools', label: 'Herramientas de desarrollo' },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ------------------------------------------------------------- utilidades

/** En modo prueba, muestra en la terminal los mensajes de la consola. */
function logConsole(win, tag) {
  win.webContents.on('console-message', (_e, _level, message, line, source) => {
    console.log(`[${tag}] ${message} (${path.basename(source || '')}:${line})`);
  });
  win.webContents.on('render-process-gone', (_e, d) => console.log(`[${tag}] proceso caído`, d));
}

function readTextAuto(file) {
  const buf = fs.readFileSync(file);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('windows-1252').decode(buf);
  }
}

function safeName(s) {
  return String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

async function askSavePath(title, defaultName, filters) {
  if (SMOKE_DIR) return path.join(SMOKE_DIR, defaultName);
  const res = await dialog.showSaveDialog(mainWindow, {
    title,
    defaultPath: path.join(app.getPath('documents'), defaultName),
    filters,
  });
  return res.canceled ? null : res.filePath;
}

// --------------------------------------------------------- exportaciones

/** Abre una ventana oculta con la página de impresión y espera a que esté lista. */
async function renderJob(payload, { offscreen = false, width = 1200, height = 900 } = {}) {
  const win = new BrowserWindow({
    show: false,
    width,
    height,
    useContentSize: true,
    enableLargerThanScreen: true,
    webPreferences: { preload: PRELOAD, contextIsolation: true, offscreen, sandbox: false, backgroundThrottling: false },
  });
  if (SMOKE_DIR) logConsole(win, `export-${payload.mode}`);
  const ready = new Promise((resolve, reject) => {
    printJobs.set(win.webContents.id, { payload, resolve, reject });
    setTimeout(() => reject(new Error('Tiempo de espera agotado al preparar la exportación')), 30000);
  });
  await win.loadFile(path.join(SRC, 'print', 'print.html'), { query: { mode: payload.mode } });
  try {
    await ready;
  } finally {
    printJobs.delete(win.webContents.id);
  }
  return win;
}

async function exportPdf(payload, filePath) {
  const win = await renderJob({ ...payload, mode: payload.mode === 'tray' ? 'tray' : 'pdf' });
  try {
    const pdf = await win.webContents.printToPDF({
      landscape: !payload.parts?.includes('pair'),
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margins: { marginType: 'none' },
    });
    fs.writeFileSync(filePath, pdf);
  } finally {
    win.destroy();
  }
}

/** Hoja de pegatinas (o de prueba, según `mode`) en PDF a tamaño real, en vertical. */
async function exportLabels(payload, filePath, mode) {
  const win = await renderJob({ ...payload, mode });
  try {
    const pdf = await win.webContents.printToPDF({
      landscape: false,
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margins: { marginType: 'none' },
    });
    fs.writeFileSync(filePath, pdf);
  } finally {
    win.destroy();
  }
}

/** Captura la ventana oculta y la guarda como PNG o JPEG con su resolución. */
async function captureTo(win, filePath, width, height, { dpi = PNG_DPI, format = 'png', quality = 92 } = {}) {
  win.setContentSize(width, height);
  await new Promise((r) => setTimeout(r, 400));
  let image = await win.webContents.capturePage({ x: 0, y: 0, width, height });
  const got = image.getSize();
  if (got.width !== width || got.height !== height) image = image.resize({ width, height, quality: 'best' });
  const data = format === 'jpg'
    ? Buffer.from(jpegWithDpi(image.toJPEG(Math.max(1, Math.min(100, quality))), dpi))
    : withDpi(image.toPNG(), dpi);
  fs.writeFileSync(filePath, data);
  return { width, height };
}

/** Una pegatina sola en PNG o JPEG (para imprentas o para verla). */
async function exportLabelPng(payload, filePath) {
  const dpi = payload.dpi || PNG_DPI;
  const size = Math.round((payload.sheet?.diameter || 117) * (dpi / 25.4));
  const win = await renderJob({ ...payload, mode: 'label-png', dpi }, { offscreen: true, width: size, height: size });
  try {
    return await captureTo(win, filePath, size, size, { ...payload, dpi });
  } finally {
    win.destroy();
  }
}

async function exportPng(payload, filePath) {
  const dpi = payload.dpi || PNG_DPI;
  const pages = Number(payload.state.booklet?.pages);
  const widthMm = payload.state.booklet.enabled && [4, 8, 12, 16].includes(pages)
    ? PANEL_MM * Math.max(1, payload.spread?.length || 1) // un pliego del librito de varias páginas
    : payload.state.booklet.enabled ? PANEL_MM * 2 : PANEL_MM;
  const width = Math.round(widthMm * (dpi / 25.4));
  const height = Math.round(PANEL_MM * (dpi / 25.4));
  const win = await renderJob({ ...payload, mode: 'png', dpi }, { offscreen: true, width, height });
  try {
    return await captureTo(win, filePath, width, height, { ...payload, dpi });
  } finally {
    win.destroy();
  }
}

/** Hoja de calibración: reglas, cuadrado y círculo a tamaño real en A4 vertical. */
async function exportCalibration(filePath) {
  const win = await renderJob({ mode: 'calibration' });
  try {
    const pdf = await win.webContents.printToPDF({ landscape: false, pageSize: 'A4', printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
    fs.writeFileSync(filePath, pdf);
  } finally {
    win.destroy();
  }
}

// ---------------------------------------------------------------- IPC

ipcMain.handle('print:payload', (e) => printJobs.get(e.sender.id)?.payload ?? null);
ipcMain.handle('print:ready', (e, error) => {
  const job = printJobs.get(e.sender.id);
  if (!job) return;
  if (error) job.reject(new Error(error)); else job.resolve();
});

ipcMain.handle('app:set-dirty', (_e, value) => { dirty = !!value; });
ipcMain.handle('app:set-title', (_e, title) => mainWindow?.setTitle(title));
ipcMain.handle('app:close-now', () => { forceClose = true; mainWindow?.close(); });
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('update:check', () => checkForUpdates(true));
ipcMain.handle('update:status', () => lastUpdateStatus());
ipcMain.handle('update:install', () => { forceClose = true; installUpdateNow(); });
ipcMain.handle('shell:external', (_e, url) => {
  if (/^https:\/\/github\.com\//.test(url)) shell.openExternal(url);
});
ipcMain.handle('app:smoke-dir', () => SMOKE_DIR);
// Para iterar rápido: CDBOOK_SMOKE_ONLY=vinyl,cassette npm run smoke
ipcMain.handle('app:smoke-long', () => (SMOKE_DIR && process.env.CDBOOK_SMOKE_LONG ? Number(process.env.CDBOOK_SMOKE_LONG) : 0));
ipcMain.handle('app:smoke-only', () => (SMOKE_DIR && process.env.CDBOOK_SMOKE_ONLY ? process.env.CDBOOK_SMOKE_ONLY.split(',') : null));
ipcMain.handle('app:initial-file', () => {
  const arg = process.argv.slice(1).find((a) => a.toLowerCase().endsWith('.cdbook') && fs.existsSync(a));
  return arg ? { path: arg, data: fs.readFileSync(arg, 'utf8') } : null;
});

ipcMain.handle('project:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir proyecto',
    filters: [{ name: 'Proyecto de librito', extensions: ['cdbook', 'json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const file = res.filePaths[0];
  return { path: file, data: fs.readFileSync(file, 'utf8') };
});

ipcMain.handle('project:save', async (_e, { path: current, data, suggestedName, saveAs }) => {
  let file = current;
  if (!file || saveAs) {
    file = await askSavePath('Guardar proyecto', `${safeName(suggestedName) || 'librito'}.cdbook`,
      [{ name: 'Proyecto de librito', extensions: ['cdbook'] }]);
    if (!file) return null;
  }
  fs.writeFileSync(file, data, 'utf8');
  return file;
});

// Listas públicas de Spotify, Deezer, Tidal y YouTube (desde aquí no hay
// problema de CORS). Sólo se piden direcciones de esos servicios.
const PLAYLIST_HOSTS = /^https:\/\/(open\.spotify\.com|api\.deezer\.com|(www\.)?deezer\.com|deezer\.page\.link|link\.deezer\.com|embed\.tidal\.com|www\.youtube\.com)\//;
ipcMain.handle('playlist:fetch', async (_e, url) => {
  const get = async (u) => {
    if (!PLAYLIST_HOSTS.test(u)) throw new Error('Dirección no permitida.');
    const res = await fetch(u, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(res.status === 404 ? 'No existe o es privada.' : `El servicio ha respondido ${res.status}.`);
    return res.text();
  };
  try {
    return { ok: true, playlist: await fetchPlaylist(url, get) };
  } catch (err) {
    return { ok: false, error: /fetch failed|timeout|ENOTFOUND/i.test(String(err)) ? 'No hay conexión con el servicio.' : err.message };
  }
});

// MusicBrainz y Cover Art Archive: desde aquí se puede mandar el User-Agent
// que piden sus normas. Sólo se piden sus direcciones (y archive.org, donde
// están las imágenes): cada redirección se comprueba antes de seguirla. La
// cola de una petición por segundo va en el renderer. net.request usa la red
// de Chromium (respeta el proxy del sistema).
const MB_MAX_BYTES = 20 * 1024 * 1024;
function mbRequest(url, accept) {
  return new Promise((resolve, reject) => {
    const req = net.request({ url, redirect: 'manual' });
    req.setHeader('User-Agent', mbUserAgent(app.getVersion()));
    req.setHeader('Accept', accept);
    const timer = setTimeout(() => { req.abort(); reject(new Error('timeout')); }, 30000);
    const fail = (err) => { clearTimeout(timer); reject(err); };
    let hops = 0;
    req.on('redirect', (_status, _method, next) => {
      if (isAllowedMbUrl(next) && ++hops <= 5) req.followRedirect();
      else { req.abort(); fail(new Error('Dirección no permitida.')); }
    });
    req.on('response', (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > MB_MAX_BYTES) { req.abort(); fail(new Error('Demasiado grande.')); return; }
        chunks.push(c);
      });
      res.on('end', () => {
        clearTimeout(timer);
        const type = [].concat(res.headers['content-type'] || '')[0];
        resolve({ status: res.statusCode, type, body: Buffer.concat(chunks) });
      });
      res.on('error', fail);
    });
    req.on('error', fail);
    req.end();
  });
}
ipcMain.handle('mb:fetch', async (_e, url, as = 'json') => {
  if (!isAllowedMbUrl(url)) return { ok: false, status: 0, error: 'Dirección no permitida.' };
  const res = await mbRequest(url, as === 'json' ? 'application/json' : 'image/*');
  if (res.status < 200 || res.status >= 300) return { ok: false, status: res.status };
  if (as === 'json') return { ok: true, status: res.status, data: JSON.parse(res.body.toString('utf8')) };
  const mime = (res.type || 'image/jpeg').split(';')[0];
  return { ok: true, status: res.status, data: `data:${mime};base64,${res.body.toString('base64')}` };
});

ipcMain.handle('file:save-text', async (_e, { data, suggestedName, filterName, extension }) => {
  const file = await askSavePath('Guardar', `${safeName(suggestedName) || 'lista'}.${extension}`, [{ name: filterName || extension.toUpperCase(), extensions: [extension] }]);
  if (!file) return null;
  fs.writeFileSync(file, data, 'utf8');
  return file;
});

ipcMain.handle('cue:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar archivo .cue',
    filters: [{ name: 'Hoja CUE', extensions: ['cue'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return readCue(res.filePaths[0]);
});

ipcMain.handle('cue:read', (_e, file) => (file && file.toLowerCase().endsWith('.cue') && fs.existsSync(file) ? readCue(file) : null));

/** Lee un .cue y la duración de los audios a los que apunta (para la última pista). */
function readCue(file) {
  const text = readTextAuto(file);
  const durations = {};
  for (const m of text.matchAll(/^\s*FILE\s+"?(.+?)"?\s+\S+\s*$/gim)) {
    const name = m[1];
    durations[name] = audioDuration(path.resolve(path.dirname(file), name));
  }
  return { path: file, text, durations };
}

ipcMain.handle('export:calibration', async () => {
  const file = await askSavePath('Hoja de calibración', 'Disc Studio - hoja de calibración.pdf', [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await exportCalibration(file);
  return { path: file };
});

ipcMain.handle('export:pdf', async (_e, payload) => {
  const file = await askSavePath('Exportar PDF', `${safeName(payload.suggestedName) || 'librito'}.pdf`,
    [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await exportPdf(payload, file);
  return { path: file };
});

ipcMain.handle('export:png', async (_e, payload) => {
  const jpg = payload.format === 'jpg';
  const file = await askSavePath(jpg ? 'Exportar JPEG' : 'Exportar PNG', `${safeName(payload.suggestedName) || 'librito'}.${jpg ? 'jpg' : 'png'}`,
    [jpg ? { name: 'Imagen JPEG', extensions: ['jpg', 'jpeg'] } : { name: 'Imagen PNG', extensions: ['png'] }]);
  if (!file) return null;
  const size = await exportPng(payload, file);
  return { path: file, ...size };
});

ipcMain.handle('export:labels', async (_e, payload, { test = false, trial = null } = {}) => {
  const isTrial = Number.isInteger(trial);
  const name = isTrial ? `prueba-x-${trial + 1}` : test ? `hoja-de-prueba-pegatinas${payload.sheet?.rotated ? '-girada' : ''}` : `${safeName(payload.suggestedName) || 'disco'} - pegatina`;
  const file = await askSavePath(test || isTrial ? 'Hoja de prueba' : 'Exportar pegatinas', `${name}.pdf`, [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await exportLabels(isTrial ? { ...payload, trial } : payload, file, isTrial ? 'labels-x' : test ? 'labels-test' : 'labels');
  return { path: file };
});

ipcMain.handle('export:tray', async (_e, payload) => {
  const file = await askSavePath('Exportar trasera', `${safeName(payload.suggestedName) || 'disco'} - trasera.pdf`, [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await exportPdf({ ...payload, mode: 'tray' }, file);
  return { path: file };
});

ipcMain.handle('export:label-png', async (_e, payload) => {
  const file = await askSavePath('Exportar pegatina', `${safeName(payload.suggestedName) || 'disco'} - pegatina.png`,
    [{ name: 'Imagen PNG', extensions: ['png'] }]);
  if (!file) return null;
  const size = await exportLabelPng(payload, file);
  return { path: file, ...size };
});

// ------------------------------------------------- grabar CD: carpeta de WAV

let burnDir = null;
ipcMain.handle('burn:pick-folder', async () => {
  if (SMOKE_DIR) {
    burnDir = path.join(SMOKE_DIR, 'grabar');
    fs.rmSync(burnDir, { recursive: true, force: true });
    fs.mkdirSync(burnDir, { recursive: true });
    return { name: burnDir };
  }
  const r = await dialog.showOpenDialog(mainWindow, { title: 'Carpeta donde guardar los WAV', properties: ['openDirectory', 'createDirectory', 'promptToCreate'] });
  if (r.canceled || !r.filePaths[0]) return null;
  burnDir = r.filePaths[0];
  return { name: burnDir };
});
ipcMain.handle('burn:write', (_e, rel, bytes) => {
  if (!burnDir) throw new Error('No hay carpeta elegida');
  const root = path.resolve(burnDir);
  const file = path.resolve(root, String(rel));
  if (!file.startsWith(root + path.sep)) throw new Error('Ruta no válida');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
});
ipcMain.handle('burn:finish', () => {
  if (burnDir && !SMOKE_DIR) shell.openPath(burnDir);
  return { path: burnDir };
});
// Grabación directa (sólo Windows, con IMAPI2 desde PowerShell). El script
// tiene que estar fuera del asar para que PowerShell pueda leerlo
// («asarUnpack» en package.json).
const burner = createBurner({
  script: path.join(here, 'burn', 'imapi-burn.ps1').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`),
  tmpRoot: path.join(app.getPath('temp'), 'Disc Studio'),
});
ipcMain.handle('burn:drives', () => burner.drives());
ipcMain.handle('burn:prepare', () => burner.prepare());
ipcMain.handle('burn:track', (_e, id, index, bytes, opts) => burner.writeTrack(String(id), index,
  bytes instanceof Uint8Array ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) : bytes, opts || {}));
ipcMain.handle('burn:disc', (e, id, options) => burner.burn(String(id), options || {}, (m) => {
  if (!e.sender.isDestroyed()) e.sender.send('burn:progress', m);
}));
ipcMain.handle('burn:cancel', (_e, id) => burner.cancel(String(id)));
ipcMain.handle('burn:discard', (_e, id) => burner.discard(String(id)));
app.on('will-quit', () => burner.cleanup());

// Audios de prueba para la prueba automática.
ipcMain.handle('app:smoke-fixtures', () => {
  if (!SMOKE_DIR) return [];
  const dir = path.join(here, '..', '..', 'test', 'fixtures');
  return fs.readdirSync(dir).map((name) => ({ name, data: new Uint8Array(fs.readFileSync(path.join(dir, name))) }));
});

ipcMain.handle('shell:show', (_e, file) => shell.showItemInFolder(file));
ipcMain.handle('shell:open', (_e, file) => shell.openPath(file));

// Plantillas propias: un JSON por plantilla en la carpeta de datos del usuario.
ipcMain.handle('templates:list', () => {
  const dir = templatesDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    try {
      return { file: f, ...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) };
    } catch {
      return null;
    }
  }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
});

ipcMain.handle('templates:save', (_e, tpl) => {
  const dir = templatesDir();
  fs.mkdirSync(dir, { recursive: true });
  const file = `${safeName(tpl.name) || 'plantilla'}.json`;
  fs.writeFileSync(path.join(dir, file), JSON.stringify(tpl, null, 2), 'utf8');
  return file;
});

ipcMain.handle('templates:delete', (_e, file) => {
  const target = path.join(templatesDir(), path.basename(file));
  if (fs.existsSync(target)) fs.unlinkSync(target);
});

ipcMain.handle('templates:export', async (_e, tpl) => {
  const file = await askSavePath('Exportar plantilla', `${safeName(tpl.name) || 'plantilla'}.cdtemplate`,
    [{ name: 'Plantilla de librito', extensions: ['cdtemplate'] }]);
  if (!file) return null;
  fs.writeFileSync(file, JSON.stringify(tpl, null, 2), 'utf8');
  return file;
});

ipcMain.handle('templates:import', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar plantilla',
    filters: [{ name: 'Plantilla de librito', extensions: ['cdtemplate', 'json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
});

// ---------------------------------------------------------------- arranque

app.whenReady().then(() => {
  if (SMOKE_DIR) console.log('[main] listo');
  createWindow();
  initUpdates((status) => mainWindow?.webContents.send('update', status));
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((err) => {
  console.error('Error al iniciar', err);
  dialog.showErrorBox('Disc Studio', String(err?.stack || err));
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Prueba automática (npm run smoke): la interfaz se maneja sola y al
// terminar pide capturas de la ventana.
ipcMain.handle('smoke:capture', async (_e, name) => {
  if (!SMOKE_DIR) return null;
  const img = await mainWindow.webContents.capturePage();
  const file = path.join(SMOKE_DIR, `${name}.png`);
  fs.writeFileSync(file, img.toPNG());
  return file;
});
ipcMain.handle('smoke:done', (_e, report) => {
  if (!SMOKE_DIR) return;
  fs.writeFileSync(path.join(SMOKE_DIR, 'report.json'), JSON.stringify(report, null, 2));
  forceClose = true;
  app.quit();
});
