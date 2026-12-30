// Proceso principal: ventana, menús, diálogos de archivo y exportación.
import { app, BrowserWindow, Menu, dialog, ipcMain, net, session, shell } from 'electron';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { audioDuration } from './audio.js';
import { withDpi } from './png.js';
import { jpegWithDpi } from '../shared/image-dpi.js';
import { fetchPlaylist } from '../shared/playlist.js';
import { makeTranslator } from '../shared/i18n/translator.js';
import { createBurner } from './burn.js';
import { createGrants, readLimited, writeAtomic } from './files.js';
import { checkPayload, cueAudioPath, externalUrl, isAppPage } from './guards.js';
import { isAllowedMbUrl, userAgent as mbUserAgent } from '../shared/musicbrainz.js';
import { THEME_ICONS } from '../shared/theme-icons.js';
import { initUpdates, setBetaChannel, checkForUpdates, installUpdateNow, lastUpdateStatus } from './updater.js';
import { withPrintPrefs } from '../shared/pdf-prefs.js';
import { errorText } from '../shared/error-text.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '..');
const PRELOAD = path.join(here, 'preload.cjs');
const PRINT_PRELOAD = path.join(here, 'preload-print.cjs');
const MAX_PROJECT = 400 * 1024 * 1024;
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
if (SMOKE_DIR) app.commandLine.appendSwitch('lang', 'es'); // la prueba busca los textos en español
let dirty = false;
let forceClose = false;
const printJobs = new Map(); // webContents.id -> { payload, resolve }

const grants = createGrants();

// ------------------------------------------------------------- seguridad

/** Atiende un canal sólo si lo pide la página de la app desde su ventana. */
function handle(channel, fn, allowed = (e) => e.sender === mainWindow?.webContents) {
  ipcMain.handle(channel, (e, ...args) => {
    if (!allowed(e) || !e.senderFrame || e.senderFrame.parent || !isAppPage(e.senderFrame.url, SRC)) throw new Error('Petición no permitida.');
    return fn(e, ...args);
  });
}
const handleJob = (channel, fn) => handle(channel, fn, (e) => printJobs.has(e.sender.id));

function openLink(raw) {
  const url = externalUrl(raw);
  if (url) shell.openExternal(url).catch(() => {});
}

// Ninguna ventana sale de la app: los enlaces van al navegador.
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (e) => e.preventDefault());
  contents.on('will-redirect', (e) => e.preventDefault());
  contents.on('will-attach-webview', (e) => e.preventDefault());
  contents.setWindowOpenHandler(({ url }) => { openLink(url); return { action: 'deny' }; });
});

// Ni cámara, ni micrófono, ni ubicación: sólo copiar al portapapeles.
function limitPermissions() {
  const ok = (permission) => permission === 'clipboard-sanitized-write';
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(ok(permission)));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => ok(permission));
}

const templatesDir = () => path.join(app.getPath('userData'), 'plantillas');

// ---------------------------------------------------------------- ventana

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1000, // cabe en un portátil de 1366 × 768 con Windows al 125 %
    minHeight: 600,
    show: true,
    backgroundColor: '#171b1a',
    title: 'Disc Studio',
    autoHideMenuBar: true, // sale con Alt; los atajos (Ctrl+S, Ctrl+Z…) funcionan igual
    icon: path.join(SRC, '..', 'build', 'icon.png'),
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  mainWindow.loadFile(path.join(SRC, 'renderer', 'index.html'));
  if (SMOKE_DIR) logConsole(mainWindow, 'ui');
  mainWindow.on('close', (e) => {
    // Cerrar a mitad de una grabación deja el CD inservible.
    if (burner.isBusy() && !SMOKE_DIR) {
      const stop = dialog.showMessageBoxSync(mainWindow, {
        type: 'warning',
        buttons: ['Continuar la grabación', 'Detener y salir'].map((b) => say(b)),
        defaultId: 0,
        cancelId: 0,
        title: say('Grabando un CD'),
        message: say('Hay una grabación en curso. Si sales ahora, el CD quedará incompleto y un CD-R no se podrá volver a usar.'),
      });
      if (stop === 0) { e.preventDefault(); return; }
      burner.cleanup();
    }
    if (!dirty || forceClose || SMOKE_DIR) return;
    e.preventDefault();
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['Guardar', 'No guardar', 'Cancelar'].map((b) => say(b)),
      defaultId: 0,
      cancelId: 2,
      title: say('Cambios sin guardar'),
      message: say('¿Quieres guardar los cambios del proyecto antes de salir?'),
    });
    if (choice === 0) mainWindow.webContents.send('menu', 'save-and-close');
    else if (choice === 1) { forceClose = true; mainWindow.close(); }
  });
  // Si la página se cae, se vuelve a abrir: al arrancar ofrece la copia automática.
  mainWindow.webContents.on('render-process-gone', (_e, { reason }) => {
    if (reason === 'clean-exit' || SMOKE_DIR || mainWindow.isDestroyed()) return;
    dirty = false;
    dialog.showMessageBoxSync(mainWindow, {
      type: 'error', buttons: ['Reiniciar la aplicación'].map((b) => say(b)), title: 'Disc Studio',
      message: say('Se ha producido un error y la aplicación debe reiniciarse. Al abrirla podrás recuperar el trabajo no guardado.'),
    });
    mainWindow.reload();
  });
  buildMenu();
}

function send(cmd) {
  mainWindow?.webContents.send('menu', cmd);
}

// Idioma del menú y de los avisos: el que tenga puesto la interfaz.
let say = (text) => text;
handle('app:set-language', async (_e, lang) => {
  const dict = lang === 'en' ? (await import('../shared/i18n/en.js')).default : lang === 'ca' ? (await import('../shared/i18n/ca.js')).default : null;
  const translate = dict && makeTranslator(dict);
  say = (text) => translate?.(text) ?? text;
  buildMenu();
});

function buildMenu() {
  const template = [
    { label: say('Archivo'), submenu: [
      { label: say('Nuevo proyecto'), accelerator: 'CmdOrCtrl+N', click: () => send('new') },
      { label: say('Abrir proyecto…'), accelerator: 'CmdOrCtrl+O', click: () => send('open') },
      { label: say('Proyectos recientes y versiones…'), accelerator: 'CmdOrCtrl+Shift+O', click: () => send('home') },
      { label: say('Guardar'), accelerator: 'CmdOrCtrl+S', click: () => send('save') },
      { label: say('Guardar como…'), accelerator: 'CmdOrCtrl+Shift+S', click: () => send('save-as') },
      { type: 'separator' },
      { label: say('Abrir el proyecto de ejemplo'), click: () => send('example') },
      { type: 'separator' },
      { label: say('Exportar PDF (tamaño real)…'), accelerator: 'CmdOrCtrl+P', click: () => send('export-pdf') },
      { label: say('Exportar PNG…'), accelerator: 'CmdOrCtrl+Shift+P', click: () => send('export-png') },
      { label: say('Exportar JPEG…'), click: () => send('export-jpg') },
      { label: say('Exportar SVG…'), click: () => send('export-svg') },
      { label: say('Exportar pegatinas del CD (PDF)…'), click: () => send('export-labels') },
      { label: say('Exportar contraportada (PDF)…'), click: () => send('export-tray') },
      { label: say('Exportar hoja de calibración (PDF)…'), click: () => send('calibration') },
      { type: 'separator' },
      { label: say('Ajustes…'), accelerator: 'CmdOrCtrl+,', click: () => send('settings') },
      { type: 'separator' },
      { role: 'quit', label: say('Salir') },
    ] },
    { label: say('Editar'), submenu: [
      { label: say('Deshacer'), accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
      { label: say('Rehacer'), accelerator: 'CmdOrCtrl+Y', click: () => send('redo') },
      { type: 'separator' },
      { label: say('Explorar estilos…'), accelerator: 'CmdOrCtrl+E', click: () => send('styles') },
      { type: 'separator' },
      { role: 'cut', label: say('Cortar') },
      { role: 'copy', label: say('Copiar') },
      { role: 'paste', label: say('Pegar') },
      { role: 'selectAll', label: say('Seleccionar todo') },
    ] },
    { label: say('Ayuda'), submenu: [
      { label: say('Buscar actualizaciones…'), click: () => checkForUpdates(true) },
      { label: say('Página del proyecto'), click: () => shell.openExternal('https://github.com/lucasgomi/cd-booklet-designer') },
      { label: say('Acerca de y licencias…'), click: () => send('licenses') },
      { type: 'separator' },
      { label: say(`Versión ${app.getVersion()}`), enabled: false },
    ] },
    { label: say('Ver'), submenu: [
      { label: say('Acercar'), accelerator: 'CmdOrCtrl+=', click: () => send('zoom-in') },
      { label: say('Alejar'), accelerator: 'CmdOrCtrl+-', click: () => send('zoom-out') },
      { label: say('Ajustar a la ventana'), accelerator: 'CmdOrCtrl+0', click: () => send('zoom-fit') },
      { type: 'separator' },
      { label: say('Mostrar/ocultar margen de seguridad'), accelerator: 'CmdOrCtrl+M', click: () => send('toggle-safe') },
      { type: 'separator' },
      { role: 'toggleDevTools', label: say('Herramientas de desarrollo') },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ------------------------------------------------------------- utilidades

/** En modo prueba, muestra en la terminal los mensajes de la consola. */
function logConsole(win, tag) {
  win.webContents.on('console-message', (e) => {
    console.log(`[${tag}] ${e.message} (${path.basename(e.sourceId || '')}:${e.lineNumber})`);
  });
  win.webContents.on('render-process-gone', (_e, d) => console.log(`[${tag}] proceso caído`, d));
}

async function readTextAuto(file) {
  const buf = await readLimited(file, 5 * 1024 * 1024);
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
  if (SMOKE_DIR) return grants.add(path.join(SMOKE_DIR, defaultName));
  const res = await dialog.showSaveDialog(mainWindow, {
    title: say(title),
    defaultPath: path.join(app.getPath('documents'), defaultName),
    filters,
  });
  return res.canceled || !res.filePath ? null : grants.add(res.filePath);
}

// --------------------------------------------------------- exportaciones

/**
 * Monta el encargo en una ventana oculta, espera a que esté listo y llama a `work(win)`.
 * La ventana se cierra siempre: también si falla, si se cae o si tarda demasiado.
 */
async function withRender(payload, { offscreen = false, width = 1200, height = 900 }, work) {
  const win = new BrowserWindow({
    show: false,
    width,
    height,
    useContentSize: true,
    enableLargerThanScreen: true,
    webPreferences: { preload: PRINT_PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true, offscreen, backgroundThrottling: false },
  });
  const id = win.webContents.id;
  if (SMOKE_DIR) logConsole(win, `export-${payload.mode}`);
  let timer;
  try {
    const failed = new Promise((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('La exportación ha tardado demasiado. Prueba con una resolución menor.')), 90000);
      win.webContents.once('render-process-gone', () => reject(new Error('No hay memoria suficiente para la exportación. Prueba con una resolución menor.')));
    });
    const ready = new Promise((resolve, reject) => { printJobs.set(id, { payload, resolve, reject }); });
    const run = async () => {
      await win.loadFile(path.join(SRC, 'print', 'print.html'), { query: { mode: payload.mode } });
      await ready;
      return work(win);
    };
    ready.catch(() => {}); // si falla antes la carga, no queda suelto
    return await Promise.race([run(), failed]);
  } finally {
    clearTimeout(timer);
    printJobs.delete(id);
    if (!win.isDestroyed()) win.destroy();
  }
}

/** Páginas a tamaño real en PDF. */
async function savePdf(payload, filePath, landscape = false) {
  const pdf = await withRender(payload, {}, (win) => win.webContents.printToPDF({
    landscape, pageSize: 'A4', printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' },
  }));
  await writeAtomic(filePath, withPrintPrefs(pdf));
}

const exportPdf = (payload, filePath) => savePdf({ ...payload, mode: payload.mode === 'tray' ? 'tray' : 'pdf' }, filePath, !payload.parts?.includes('pair'));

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
  await writeAtomic(filePath, data);
  return { width, height };
}

/** Una pegatina sola en PNG o JPEG (para imprentas o para verla). */
async function exportLabelPng(payload, filePath) {
  const dpi = payload.dpi || PNG_DPI;
  const size = Math.round((payload.sheet?.diameter || 117) * (dpi / 25.4));
  return withRender({ ...payload, mode: 'label-png', dpi }, { offscreen: true, width: size, height: size },
    (win) => captureTo(win, filePath, size, size, { ...payload, dpi }));
}

async function exportPng(payload, filePath) {
  const dpi = payload.dpi || PNG_DPI;
  const pages = Number(payload.state.booklet?.pages);
  const widthMm = payload.state.booklet?.enabled && [4, 8, 12, 16].includes(pages)
    ? PANEL_MM * Math.max(1, payload.spread?.length || 1) // un pliego del librito de varias páginas
    : payload.state.booklet?.enabled ? PANEL_MM * 2 : PANEL_MM;
  const width = Math.round(widthMm * (dpi / 25.4));
  const height = Math.round(PANEL_MM * (dpi / 25.4));
  return withRender({ ...payload, mode: 'png', dpi }, { offscreen: true, width, height },
    (win) => captureTo(win, filePath, width, height, { ...payload, dpi }));
}

// ---------------------------------------------------------------- IPC

handleJob('print:payload', (e) => printJobs.get(e.sender.id)?.payload ?? null);
handleJob('print:ready', (e, error) => {
  const job = printJobs.get(e.sender.id);
  if (!job) return;
  if (error) job.reject(new Error(error)); else job.resolve();
});

handle('app:set-dirty', (_e, value) => { dirty = !!value; });
handle('app:set-title', (_e, title) => mainWindow?.setTitle(String(title).slice(0, 200)));
// El icono de la ventana y de la barra de tareas, con el tema. El del acceso directo es el del .exe.
handle('app:theme-icon', (_e, id) => {
  if (Object.hasOwn(THEME_ICONS, id)) mainWindow?.setIcon(path.join(SRC, 'renderer', 'brand', 'themes', `${id}.png`));
});
handle('app:close-now', () => { forceClose = true; mainWindow?.close(); });
handle('app:version', () => app.getVersion());
handle('update:check', () => checkForUpdates(true));
handle('update:channel', (_e, on) => setBetaChannel(on === true));
handle('update:status', () => lastUpdateStatus());
handle('update:install', () => { forceClose = true; installUpdateNow(); });
handle('shell:external', (_e, url) => openLink(url));
handle('app:smoke-dir', () => SMOKE_DIR);
// Para iterar rápido: CDBOOK_SMOKE_ONLY=vinyl,cassette npm run smoke
handle('app:smoke-long', () => (SMOKE_DIR && process.env.CDBOOK_SMOKE_LONG ? Number(process.env.CDBOOK_SMOKE_LONG) : 0));
handle('app:smoke-only', () => (SMOKE_DIR && process.env.CDBOOK_SMOKE_ONLY ? process.env.CDBOOK_SMOKE_ONLY.split(',') : null));

/** El .cdbook con el que se ha abierto la app (doble clic en el archivo). */
const projectArg = (argv, cwd = process.cwd()) => {
  const arg = argv.slice(1).find((a) => a.toLowerCase().endsWith('.cdbook') && !a.startsWith('--'));
  return arg ? path.resolve(cwd, arg) : null;
};
let pendingFile = projectArg(process.argv);
async function readProject(file) {
  const data = (await readLimited(file, MAX_PROJECT)).toString('utf8');
  return { path: grants.add(file), data };
}
handle('app:initial-file', async () => {
  const file = pendingFile;
  pendingFile = null;
  return file && fs.existsSync(file) ? readProject(file) : null;
});

handle('project:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: say('Abrir proyecto'),
    filters: [{ name: say('Proyecto de Disc Studio'), extensions: ['cdbook', 'json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return readProject(res.filePaths[0]);
});

handle('project:save', async (_e, { path: current, data, suggestedName, saveAs }) => {
  if (typeof data !== 'string') throw new Error('Proyecto no válido.');
  let file = await grants.canSaveProject(current) ? current : null;
  if (!file || saveAs) {
    file = await askSavePath('Guardar proyecto', `${safeName(suggestedName) || 'libreto'}.cdbook`,
      [{ name: say('Proyecto de Disc Studio'), extensions: ['cdbook'] }]);
    if (!file) return null;
  }
  await writeAtomic(file, data);
  return file;
});

// Listas públicas de Spotify, Deezer, Tidal y YouTube (desde aquí no hay
// problema de CORS). Sólo se piden direcciones de esos servicios.
const PLAYLIST_HOSTS = /^https:\/\/(open\.spotify\.com|api\.deezer\.com|(www\.)?deezer\.com|deezer\.page\.link|link\.deezer\.com|embed\.tidal\.com|www\.youtube\.com)\//;
handle('playlist:fetch', async (_e, url) => {
  const get = async (u) => {
    if (!PLAYLIST_HOSTS.test(u)) throw new Error('Dirección no permitida.');
    const res = await fetch(u, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(res.status === 404 ? 'La lista no existe o es privada.' : `El servicio ha devuelto un error (${res.status}). Vuelve a intentarlo más tarde.`);
    return res.text();
  };
  try {
    return { ok: true, playlist: await fetchPlaylist(url, get) };
  } catch (err) {
    return { ok: false, error: /timeout/i.test(String(err)) ? 'No se ha podido conectar con el servicio. Comprueba la conexión.' : errorText(err) };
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
        if (size > MB_MAX_BYTES) { req.abort(); fail(new Error('La respuesta del servicio es demasiado grande.')); return; }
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
handle('mb:fetch', async (_e, url, as = 'json') => {
  if (!isAllowedMbUrl(url)) return { ok: false, status: 0, error: 'Dirección no permitida.' };
  const res = await mbRequest(url, as === 'json' ? 'application/json' : 'image/*');
  if (res.status < 200 || res.status >= 300) return { ok: false, status: res.status };
  if (as === 'json') return { ok: true, status: res.status, data: JSON.parse(res.body.toString('utf8')) };
  const mime = (res.type || 'image/jpeg').split(';')[0];
  return { ok: true, status: res.status, data: `data:${mime};base64,${res.body.toString('base64')}` };
});

handle('file:save-text', async (_e, { data, suggestedName, filterName, extension }) => {
  if (!/^[a-z0-9]{1,8}$/i.test(extension)) throw new Error('Tipo de archivo no válido.');
  const file = await askSavePath('Guardar', `${safeName(suggestedName) || 'lista'}.${extension}`, [{ name: filterName || extension.toUpperCase(), extensions: [extension] }]);
  if (!file) return null;
  await writeAtomic(file, String(data));
  return file;
});

handle('cue:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: say('Importar hoja .cue'),
    filters: [{ name: say('Hoja CUE'), extensions: ['cue'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return readCue(res.filePaths[0]);
});

handle('cue:read', (_e, file) => (typeof file === 'string' && /\.cue$/i.test(file) && path.isAbsolute(file) && fs.existsSync(file) ? readCue(file) : null));

/** Lee un .cue y la duración de los audios a los que apunta (para la última pista). */
async function readCue(file) {
  const text = await readTextAuto(file);
  const durations = {};
  for (const m of text.matchAll(/^\s*FILE\s+"?(.+?)"?\s+\S+\s*$/gim)) {
    const name = m[1];
    const audio = cueAudioPath(file, name);
    durations[name] = audio ? audioDuration(audio) : null;
  }
  return { path: file, text, durations };
}

handle('export:calibration', async () => {
  const file = await askSavePath('Hoja de calibración', 'Disc Studio - hoja de calibración.pdf', [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await savePdf({ mode: 'calibration' }, file);
  return { path: file };
});

handle('export:pdf', async (_e, raw) => {
  const payload = checkPayload(raw);
  const file = await askSavePath('Exportar PDF', `${safeName(payload.suggestedName) || 'libreto'}.pdf`,
    [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await exportPdf(payload, file);
  return { path: file };
});

handle('export:png', async (_e, raw) => {
  const payload = checkPayload(raw);
  const jpg = payload.format === 'jpg';
  const file = await askSavePath(jpg ? 'Exportar JPEG' : 'Exportar PNG', `${safeName(payload.suggestedName) || 'libreto'}.${jpg ? 'jpg' : 'png'}`,
    [jpg ? { name: 'Imagen JPEG', extensions: ['jpg', 'jpeg'] } : { name: 'Imagen PNG', extensions: ['png'] }]);
  if (!file) return null;
  const size = await exportPng(payload, file);
  return { path: file, ...size };
});

handle('export:labels', async (_e, raw, { test = false, trial = null } = {}) => {
  const payload = checkPayload(raw);
  const isTrial = Number.isInteger(trial);
  const name = isTrial ? `prueba-x-${trial + 1}` : test ? `hoja-de-prueba-pegatinas${payload.sheet?.rotated ? '-girada' : ''}` : `${safeName(payload.suggestedName) || 'disco'} - pegatina`;
  const file = await askSavePath(test || isTrial ? 'Hoja de prueba' : 'Exportar pegatinas', `${name}.pdf`, [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await savePdf({ ...payload, ...(isTrial ? { trial } : {}), mode: isTrial ? 'labels-x' : test ? 'labels-test' : 'labels' }, file);
  return { path: file };
});

handle('export:tray', async (_e, raw) => {
  const payload = checkPayload(raw);
  const file = await askSavePath('Exportar contraportada', `${safeName(payload.suggestedName) || 'disco'} - contraportada.pdf`, [{ name: 'PDF', extensions: ['pdf'] }]);
  if (!file) return null;
  await exportPdf({ ...payload, mode: 'tray' }, file);
  return { path: file };
});

handle('export:label-png', async (_e, raw) => {
  const payload = checkPayload(raw);
  const file = await askSavePath('Exportar pegatina', `${safeName(payload.suggestedName) || 'disco'} - pegatina.png`,
    [{ name: 'Imagen PNG', extensions: ['png'] }]);
  if (!file) return null;
  const size = await exportLabelPng(payload, file);
  return { path: file, ...size };
});

// ------------------------------------------------- grabar CD: carpeta de WAV

let burnDir = null;
handle('burn:pick-folder', async () => {
  burnStarted.clear();
  if (SMOKE_DIR) {
    burnDir = path.join(SMOKE_DIR, 'grabar');
    fs.rmSync(burnDir, { recursive: true, force: true });
    fs.mkdirSync(burnDir, { recursive: true });
    return { name: burnDir };
  }
  const r = await dialog.showOpenDialog(mainWindow, { title: say('Carpeta donde guardar los WAV'), properties: ['openDirectory', 'createDirectory', 'promptToCreate'] });
  if (r.canceled || !r.filePaths[0]) return null;
  burnDir = r.filePaths[0];
  return { name: burnDir };
});
const burnStarted = new Set(); // archivos que se escriben por trozos en esta tanda
/** Ruta dentro de la carpeta elegida, y sólo ahí. */
function outputFile(rel) {
  if (!burnDir) throw new Error('No se ha elegido ninguna carpeta');
  const root = path.resolve(burnDir);
  const file = path.resolve(root, String(rel));
  if (!file.startsWith(root + path.sep)) throw new Error('Ruta no válida');
  return file;
}
handle('burn:write', async (_e, rel, bytes, opts) => {
  const file = outputFile(rel);
  if (!(bytes instanceof Uint8Array)) throw new Error('Datos no válidos');
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!opts?.append) { await writeAtomic(file, data); burnStarted.add(file); } else if (burnStarted.has(file)) await fsp.appendFile(file, data);
  else throw new Error('El archivo no se ha abierto para escritura');
});
// Un archivo a medias se borra, pero sólo si se ha escrito en esta tanda.
handle('burn:drop', async (_e, rel) => {
  const file = outputFile(rel);
  if (burnStarted.delete(file)) await fsp.rm(file, { force: true });
});
handle('burn:finish', () => {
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
handle('burn:drives', () => burner.drives());
handle('burn:prepare', () => burner.prepare());
handle('burn:track', (_e, id, index, bytes, opts) => burner.writeTrack(String(id), index,
  bytes instanceof Uint8Array ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) : bytes, opts || {}));
handle('burn:disc', (e, id, options) => burner.burn(String(id), options || {}, (m) => {
  if (!e.sender.isDestroyed()) e.sender.send('burn:progress', m);
}));
handle('burn:cancel', (_e, id) => burner.cancel(String(id)));
handle('burn:discard', (_e, id) => burner.discard(String(id)));
app.on('will-quit', () => burner.cleanup());

// Audios de prueba para la prueba automática.
handle('app:smoke-fixtures', () => {
  if (!SMOKE_DIR) return [];
  // La app instalada no lleva los archivos de prueba: se le dice dónde están.
  const dir = process.env.CDBOOK_SMOKE_FIXTURES || path.join(here, '..', '..', 'test', 'fixtures');
  return fs.readdirSync(dir).map((name) => ({ name, data: new Uint8Array(fs.readFileSync(path.join(dir, name))) }));
});

handle('shell:show', (_e, file) => { if (grants.has(file)) shell.showItemInFolder(path.resolve(file)); });
handle('shell:open', (_e, file) => (grants.has(file) && /\.pdf$/i.test(file) ? shell.openPath(path.resolve(file)) : 'Archivo no permitido.'));

// Plantillas propias de versiones anteriores, un JSON por plantilla: se leen y se borran.
// Las nuevas las guarda la propia interfaz (src/renderer/user-templates.js).
const MAX_TEMPLATE = 60 * 1024 * 1024;
const readTemplate = async (file) => {
  const tpl = JSON.parse((await readLimited(file, MAX_TEMPLATE)).toString('utf8'));
  if (!tpl || typeof tpl !== 'object' || Array.isArray(tpl)) throw new Error('El archivo no es una plantilla.');
  return tpl;
};
handle('templates:list', async () => {
  const dir = templatesDir();
  const names = await fsp.readdir(dir).catch(() => []);
  const list = await Promise.all(names.filter((f) => f.endsWith('.json')).map((f) => readTemplate(path.join(dir, f)).then((t) => ({ ...t, file: f }), () => null)));
  return list.filter((t) => t?.name).sort((a, b) => String(a.name).localeCompare(String(b.name)));
});

handle('templates:delete', async (_e, file) => {
  const name = path.basename(String(file));
  if (name.endsWith('.json')) await fsp.rm(path.join(templatesDir(), name), { force: true });
});

// ---------------------------------------------------------------- arranque

// Una sola ventana: abrir otro proyecto con doble clic lo lleva a la que ya hay, y
// dos copias no se pisan los datos. La prueba automática tiene su propio perfil.
const first = !!SMOKE_DIR || app.requestSingleInstanceLock();
if (!first) app.quit();
app.on('second-instance', (_e, argv, cwd) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  pendingFile = projectArg(argv, cwd);
  if (pendingFile) send('open-initial');
});

if (first) app.whenReady().then(() => {
  if (SMOKE_DIR) console.log('[main] listo');
  limitPermissions();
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
handle('smoke:capture', async (_e, name) => {
  if (!SMOKE_DIR) return null;
  const img = await mainWindow.webContents.capturePage();
  const file = path.join(SMOKE_DIR, `${name}.png`);
  fs.writeFileSync(file, img.toPNG());
  return file;
});
handle('smoke:done', (_e, report) => {
  if (!SMOKE_DIR) return;
  fs.writeFileSync(path.join(SMOKE_DIR, 'report.json'), JSON.stringify(report, null, 2));
  forceClose = true;
  app.quit();
});
