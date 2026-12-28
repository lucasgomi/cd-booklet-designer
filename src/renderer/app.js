// Punto de entrada de la interfaz: une estado, paneles, vista previa y menús.
import { initLooks, looksReady } from './photo-looks.js';
import { store, subscribe, commit, undo, redo, loadProject, markSaved, markDirty, usedAssets, savedAssets, snapshot } from './store.js';
import { startAutosave, pendingRecoveries, forget } from './autosave.js';
import { startLibrary, versionOnSave, getProject, listProjects, keepOriginal, flushLibrary, projectName } from './library.js';
import { renderHome, initHome } from './spaces/home.js';
import { defaultState, FILE_FORMAT, FILE_VERSION } from '../shared/model.js';
import { readProjectFile } from '../shared/project-file.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { addFontFiles, isFontFile, refreshDeviceFonts } from './my-fonts.js';
import { applyUserFonts } from '../shared/user-fonts.js';
import { updateTracksSummary, setupPasteDialog, importCueResult, importAudioFiles } from './panels/tracks.js';
import { refreshUserTemplates, installPack } from './user-templates.js';
import { setSelectedSticker, addStickerFiles } from './panels/images.js';
import { refreshLabelPreview, onLabelSelection, selectText } from './panels/label.js';
import { exportLabelsPdf, exportLabelPng, webPrintHint, printScale, otherDesigns } from './printing.js';
import { initPreview, schedule, fit, zoomIn, zoomOut, zoomReal, toggleSafe, markTrackRows, fitScale, fitCols, getSpread } from './preview.js';
import { renderBurn, addBurnDrop } from './spaces/burn.js';
import { railPlayer } from './player.js';
import { initPrint, renderPrint, printParts, openStickerAssistant } from './spaces/print.js';
import { getSelectedLayer, isPicking, onLayerSelection, selectLayer, pruneSelection } from './panels/layers.js';
import { initWorkspace, setWorkspace, currentWorkspace, setTool, currentTool, togglePanel, bindMenu, isMobile, isPanelOpen, closePanel } from './workspace.js';
import { initSelectionBar, paintSelectionBar } from './selection-bar.js';
import { initTools, renderTool } from './tools.js';
import { renderInspector, showProperties } from './inspector.js';
import { surface, setSurface, onSurfaceChange } from './surfaces.js';
import { clearGuides, redrawRulers } from './canvas-tools.js';
import { refreshStrip } from './strip.js';
import { initWarnings } from './warnings.js';
import { exampleProject } from './example.js';
import { toast } from './ui.js';
import { openAbout } from './about.js';
import { icon, hydrateIcons } from './icons.js';
import { initTheme } from './theme.js';
import { brandMark, brandName } from './art.js';
import { initWaves, refreshWaves } from './waves.js';
import { t, tr, applyI18n, onLangChange, currentLang, locale } from './i18n.js';
import { startTranslator } from './translate.js';
import { openSettings } from './settings.js';
import { initStatusbar, updateStatusbar, updateSaveState } from './statusbar.js';
import { initPwa } from './pwa.js';
import { getPref, applyPrefs } from './prefs.js';
import { isBetaUrl, isBetaVersion } from '../shared/channel.js';
import { openHelp, maybeWelcome } from './help.js';
import { errorText } from '../shared/error-text.js';

const $ = (id) => document.getElementById(id);
const openPaste = setupPasteDialog();

// ---------------------------------------------- espacios y herramientas

window.api.setBetaChannel?.(!!getPref('beta'));
startTranslator().then(() => window.api.setLanguage?.(currentLang()));
onLangChange(() => window.api.setLanguage?.(currentLang()));
applyPrefs();
initTheme();
initWaves();
hydrateIcons();
applyI18n();
brandMark($('brand-mark'));
brandName($('brand-name'));
initTools({ openPaste });

// Los espacios que no son «Diseñar» se pintan al entrar y, si algo cambia
// mientras no se ven, otra vez al volver.
const spaces = { home: () => renderHome($('ws-home')), print: () => renderPrint($('ws-print')), burn: () => renderBurn($('ws-burn')) };
const stale = new Set(Object.keys(spaces));
let sideTimer = null;

function showSpace(id) {
  if (spaces[id] && (stale.has(id) || id === 'home')) { stale.delete(id); spaces[id](); }
  if (id === 'design') { paintSides(); schedule(); requestAnimationFrame(() => { fitStage(); }); }
  if (id !== 'home') refreshWaves();
}
function fitStage() {
  if (surface().kind === 'cd') refreshLabelPreview(); else { fit(); redrawRulers(); }
  refreshStrip({ thumbs: false });
}

/** Panel de la herramienta e inspector. `except`: el que tiene el foco (no se toca mientras se escribe). */
function paintSides({ except = null } = {}) {
  if (currentWorkspace() !== 'design') return;
  if (isPanelOpen() && (!except || !$('tool-body').contains(except))) renderTool();
  paintSelectionBar();
  if (!except || !$('inspector').contains(except)) renderInspector();
}

/** La parte del disco que se ve: hoja o CD. */
function paintSurface() {
  const cd = surface().kind === 'cd';
  document.body.classList.toggle('label-mode', cd);
  $('canvas').hidden = cd;
  $('label-stage').hidden = !cd;
  $('canvas-wrap').classList.toggle('is-cd', cd);
  refreshStrip({ thumbs: false });
  paintSides();
  if (cd) requestAnimationFrame(refreshLabelPreview);
  updateStatusbar();
}
onSurfaceChange(paintSurface);

/** En el móvil, al abrir una lista larga se empieza por lo que ya está elegido. */
function showChosen() {
  const body = $('tool-body');
  body.scrollTop = 0;
  const card = [...body.querySelectorAll('.gallery-card.active')].find((x) => x.offsetParent);
  if (card && card.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom) card.scrollIntoView({ block: 'center' });
}

initWorkspace({
  onWorkspace: showSpace,
  onTool: (id) => { if (!isPanelOpen()) return; renderTool(id); if (isMobile()) showChosen(); },
  onLayout: () => requestAnimationFrame(() => { fitStage(); renderInspector(); }),
});

railPlayer($('rail-vu'));

bindMenu('project-name', 'project-menu');
bindMenu('export-btn', 'export-menu');
bindMenu('mobile-menu-btn', 'mobile-menu');
bindMenu('view-btn', 'view-menu', { place: 'above', keep: true });

/** Abre un espacio, una herramienta o una parte del disco por su nombre. */
export function showTab(name) {
  const to = {
    home: ['home'], print: ['print'], burn: ['burn'],
    project: ['design', 'project'], disc: ['design', 'project'], booklet: ['design', 'project'],
    gallery: ['design', 'templates'], design: ['design', isMobile() ? null : 'templates'],
    label: ['design', 'text', 'cd'],
  }[name] || ['design', name];
  setWorkspace(to[0]);
  if (to[2]) setSurface(to[2]);
  if (to[1]) setTool(to[1]);
}

function updateTitle() {
  const name = store.filePath ? store.filePath.split(/[\\/]/).pop() : t('app.untitled');
  const title = `${store.dirty ? '• ' : ''}${name} — Disc Studio`;
  document.title = title;
  window.api.setTitle(title);
  updateSaveState();
}
onLangChange(() => { updateTitle(); renderInspector(); });

subscribe(({ rebuild: which, title }) => {
  if (title) updateTitle();
  if (which === true) pruneSelection();
  if (which === true || which === 'fonts') {
    const more = otherDesigns(); // discos de la colección que van en la misma hoja de pegatinas
    applyUserFonts([...store.state.userFonts, ...more.flatMap((d) => d.state.userFonts)], Object.assign({}, ...more.map((d) => d.assets), store.assets));
  }
  if (which) {
    paintSides();
    if (which === true || which === 'booklet') paintSurface();
  } else if (!title) {
    // Escribiendo o arrastrando: el otro lado se pone al día al parar.
    clearTimeout(sideTimer);
    sideTimer = setTimeout(() => { if (currentTool() !== 'templates') paintSides({ except: document.activeElement }); else if (!$('inspector').contains(document.activeElement)) renderInspector(); }, 400);
  }
  for (const id of ['home', 'print']) stale.add(id);
  if (which === true || which === 'tracks' || which === 'disc') markTrackRows();
  updateTracksSummary();
  updateStatusbar();
  schedule();
  if (surface().kind === 'cd') refreshLabelPreview();
});

// Al elegir algo en el lienzo se enseñan sus propiedades (en el móvil, la
// herramienta «Propiedades»).
function onSelection(any) {
  if (isPicking()) { paintSides(); return; } // eligiendo varias en la lista: no se cierra
  if (any) showProperties();
  if (any && isMobile() && currentTool() !== 'props') setTool('props', { open: false });
  paintSides();
}
onLayerSelection(() => { onSelection(!!getSelectedLayer()); schedule(); if (surface().kind === 'cd') refreshLabelPreview(); });
onLabelSelection(({ focus }) => {
  onSelection(true);
  if (!focus) return;
  if (isMobile()) setTool('props');
  const ta = [...document.querySelectorAll('[data-label-text]')].find((x) => x.offsetParent);
  ta?.focus();
  ta?.select();
});
document.addEventListener('cdb-deselect', () => { paintSides(); schedule(); });
// Móvil: doble toque en un texto abre su hoja, y al añadir algo que se coloca
// con el dedo la hoja se quita para verlo.
document.addEventListener('cdb-edit', () => { if (isMobile()) setTool('props'); });
document.addEventListener('cdb-added', () => { if (isMobile()) closePanel({ focus: false }); });
initSelectionBar();

// ---------------------------------------------------------- proyectos

function serialize() {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, savedAt: new Date().toISOString(), state: store.state, assets: savedAssets() });
}

function suggestedName() {
  return projectName(store.state);
}

const BAD_FILE = {
  empty: 'El archivo está vacío.',
  damaged: 'El archivo está dañado y no se puede abrir.',
  other: 'El archivo no es un proyecto de Disc Studio.',
};

/** Lo que hay que saber del proyecto que se acaba de abrir, en una frase; '' si nada. */
function fileNotes(file) {
  if (file.repaired) return `El archivo está incompleto. Se han recuperado los datos legibles${file.missing ? '; faltan imágenes' : ''}. Revisa el proyecto y guárdalo con otro nombre.`;
  if (file.newer) return 'Este proyecto se creó con una versión más reciente de Disc Studio y puede mostrarse incompleto. Actualiza la aplicación antes de guardarlo.';
  if (file.unknownTemplate) return 'Esta versión no incluye la plantilla del proyecto y se ha sustituido por otra. El original se conserva en Inicio, en las versiones anteriores del proyecto.';
  if (file.missing) return file.missing === 1 ? 'Falta una imagen o tipografía que el archivo no incluye.' : `Faltan ${file.missing} imágenes o tipografías que el archivo no incluye.`;
  return '';
}

async function openFromData(data, path) {
  const file = readProjectFile(data);
  // Si ya estaba en los recientes, sigue siendo el mismo proyecto (con sus versiones).
  const known = (await listProjects()).find((p) => p.path && p.path === path);
  if (!file.ok) {
    if (file.reason !== 'other' && known && confirm(`${BAD_FILE[file.reason]} Hay una copia guardada en este equipo, del ${new Date(known.at).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })}. ¿Quieres abrirla?`)) {
      const ok = await openStored(known);
      if (ok) markDirty(); // el archivo sigue mal hasta que se guarde encima
      return ok;
    }
    toast(BAD_FILE[file.reason], 'bad', 7000);
    return false;
  }
  await loadCustomFonts(file.state.customFonts);
  setSelectedSticker(null);
  selectLayer(null);
  // Uno cortado se abre sin su ruta: «Guardar» no pisa el original.
  loadProject(file.state, file.assets, file.repaired ? null : path, known?.id);
  if (file.repaired || file.migrated || file.newer || file.unknownTemplate) keepOriginal(store.projectId, data);
  if (file.repaired) markDirty();
  const notes = fileNotes(file);
  toast(notes || `Abierto ${path.split(/[\\/]/).pop()}`, notes ? 'warn' : 'ok', notes ? 12000 : undefined);
  return true;
}

/** Abre el archivo elegido y lo deja unido al proyecto, para que «Guardar» escriba en él. */
async function openPicked(res) {
  const ok = await openFromData(res.data, res.path);
  if (ok) window.api.bindProject?.(store.projectId); // sólo la web: el escritorio guarda por su ruta
  return ok;
}

/** Abre un proyecto de los recientes, o una versión anterior suya. */
async function openStored(entry, version = null) {
  try {
    const { ok, state, assets } = readProjectFile((version || await getProject(entry.id))?.data);
    if (!ok) throw new Error('dañado');
    await loadCustomFonts(state.customFonts);
    setSelectedSticker(null);
    selectLayer(null);
    loadProject(state, assets, entry.path || null, entry.id);
    if (version || !entry.path || entry.unsaved) markDirty();
    toast(version ? 'Versión restaurada. Guarda el proyecto para conservarla.' : `Proyecto «${entry.name}» abierto`, 'ok', 5000);
    return true;
  } catch {
    toast('No se ha podido abrir el proyecto.', 'bad');
    return false;
  }
}

function setupHome() {
  initHome({
    // Proyecto nuevo con lo elegido en el asistente ({ state, tool }).
    create: (state, tool = 'project') => {
      if (!confirmDiscard()) return false;
      setSelectedSticker(null);
      selectLayer(null);
      loadProject(state);
      setSurface('list');
      setWorkspace('design');
      setTool(tool);
      return true;
    },
    canDiscard: confirmDiscard,
    recover: recoverWork,
    openFile: async () => {
      if (!confirmDiscard()) return false;
      const res = await window.api.openProject();
      if (!res) return false;
      return openPicked(res);
    },
    example: () => { if (!confirmDiscard()) return false; commands.example(true); return true; },
    go: showTab,
    // Otro disco de la colección: lo abierto se guarda antes en los recientes, sin preguntar.
    switchTo: async (p) => {
      if (!(await flushLibrary()) && !confirmDiscard()) return false;
      const now = (await listProjects()).find((x) => x.id === p.id); // puede haber cambiado desde que se pintó la lista
      return now ? openStored(now) : false;
    },
    refresh: () => { if (currentWorkspace() === 'home') setWorkspace('home'); },
    openEntry: (p) => (p.id === store.projectId ? true : confirmDiscard() ? openStored(p) : false),
    restore: (p, v) => (confirmDiscard() ? openStored(p, v) : false),
  });
}

function confirmDiscard() {
  return !store.dirty || confirm('Hay cambios sin guardar. Si continúas, se perderán. ¿Quieres descartarlos?');
}

let saving = null;
/** Guarda; si ya se está guardando, espera a que acabe (Ctrl+S dos veces seguidas). */
function save(saveAs = false) {
  saving = (saving || Promise.resolve()).then(() => saveFile(saveAs)).finally(() => { saving = null; });
  return saving;
}

async function saveFile(saveAs) {
  let path;
  const saved = snapshot();
  const id = store.projectId;
  try {
    path = await window.api.saveProject({ id: store.projectId, path: store.filePath, data: serialize(), suggestedName: suggestedName(), saveAs });
  } catch (err) {
    toast(`No se ha podido guardar el proyecto. ${errorText(err, '')} Los cambios siguen abiertos: prueba con «Guardar como…».`, 'bad', 9000);
    return false;
  }
  if (!path) return false;
  if (id !== store.projectId) return true; // mientras se ha abierto otro
  markSaved(path, saved);
  versionOnSave();
  navigator.storage?.persist?.().catch(() => {}); // que el navegador no borre las copias por falta de sitio
  toast('Proyecto guardado.', 'ok');
  return true;
}

function exportPayload() {
  return { state: store.state, assets: usedAssets(), suggestedName: suggestedName(), fitScale, fitCols, spread: getSpread(), print: getPref('print'), scale: printScale() };
}

/** PDF del librito; `extra.parts` puede añadir la trasera al mismo archivo. */
async function exportPdf(extra = {}) {
  await looksReady();
  toast('Generando PDF…', 'info', 20000);
  try {
    const res = await window.api.exportPdf({ ...exportPayload(), ...extra });
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(res.path ? 'PDF guardado. Imprímelo al 100 % (tamaño real).' : webPrintHint(res), 'ok', 9000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se ha podido exportar el PDF. ${errorText(err)}`, 'bad', 8000);
    return null;
  }
}

async function exportTray({ asPdf = false } = {}) {
  await looksReady();
  toast('Generando la contraportada…', 'info', 20000);
  try {
    const res = await window.api.exportTray({ ...exportPayload(), asPdf });
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(res.path ? 'Contraportada guardada. Imprímela al 100 % (tamaño real).' : webPrintHint(res), 'ok', 8000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se ha podido exportar la contraportada. ${errorText(err)}`, 'bad', 8000);
    return null;
  }
}

/** PNG o JPEG a la resolución elegida en Ajustes (150, 300 o 600 ppp). */
async function exportPng(format = 'png') {
  await looksReady();
  const jpg = format === 'jpg';
  const dpi = getPref('dpi');
  toast(t(jpg ? 'export.jpg' : 'export.png', { dpi }), 'info', 30000);
  try {
    const res = await window.api.exportPng({ ...exportPayload(), dpi, format: jpg ? 'jpg' : 'png', quality: getPref('jpgQuality') });
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(t(jpg ? 'export.jpgDone' : 'export.pngDone', { w: res.width, h: res.height, dpi }), 'ok', 6000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(t('export.fail', { msg: tr(errorText(err)) }), 'bad', 8000);
    return null;
  }
}

async function exportSvg() {
  await looksReady();
  toast('Generando SVG…', 'info', 20000);
  try {
    const { buildSvg } = await import('./export-svg.js');
    const data = await buildSvg(store.state, usedAssets(), { fitScale, fitCols, spread: getSpread() });
    const path = await window.api.saveTextFile({ data, suggestedName: suggestedName(), extension: 'svg', mime: 'image/svg+xml', filterName: 'Imagen SVG' });
    if (!path) { toast('Exportación cancelada.'); return null; }
    toast(t('export.svgDone'), 'ok', 8000);
    return { path, bytes: data.length };
  } catch (err) {
    toast(t('export.fail', { msg: tr(errorText(err)) }), 'bad', 8000);
    return null;
  }
}

async function exportCalibration({ asPdf = false } = {}) {
  try {
    const res = await window.api.exportCalibration({ asPdf });
    if (!res) return null;
    toast(res.path ? t('calib.done') : webPrintHint(res), 'ok', 8000);
    if (res.path && !(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(t('export.fail', { msg: tr(errorText(err)) }), 'bad', 8000);
    return null;
  }
}

initWarnings();
initLooks();
initPrint({ payload: exportPayload, exportPdf, exportTray, exportCalibration, help: () => openHelp('print') });

const commands = {
  // Al crear desde el menú se pregunta lo justo (formato, caja, plantilla…).
  new: async (asked = false) => {
    if (asked === true) { setSelectedSticker(null); selectLayer(null); loadProject(defaultState()); showTab('project'); return; }
    setWorkspace('home');
    (await import('./wizard.js')).openWizard();
  },
  home: () => setWorkspace('home'),
  'go-print': () => setWorkspace('print'),
  help: () => openHelp(currentWorkspace() === 'design' ? null : currentWorkspace()),
  'toggle-panel': () => togglePanel(),
  'clear-guides': clearGuides,
  'zoom-100': () => { if (surface().kind !== 'cd') zoomReal(); },
  styles: () => import('./style-explorer.js').then((m) => m.openStyleExplorer({ scope: 'all' })),
  'tpl-styles': () => import('./style-explorer.js').then((m) => m.openStyleExplorer({ scope: 'tpl' })),
  open: async () => {
    if (!confirmDiscard()) return;
    const res = await window.api.openProject();
    if (res && await openPicked(res)) setWorkspace('design');
  },
  // Doble clic en otro .cdbook con la app ya abierta (sólo escritorio).
  'open-initial': async () => {
    const res = confirmDiscard() && await window.api.initialFile();
    if (res && await openPicked(res)) setWorkspace('design');
  },
  save: () => save(false),
  'save-as': () => save(true),
  'save-and-close': async () => { if (await save(false)) window.api.closeNow(); },
  example: (asked = false) => { if (asked === true || confirmDiscard()) { const ex = exampleProject(); setSelectedSticker(null); selectLayer(null); loadProject(ex.state, ex.assets); setWorkspace('design'); } },
  'export-pdf': () => exportPdf({ parts: printParts() }),
  'export-png': () => exportPng('png'),
  'export-jpg': () => exportPng('jpg'),
  'export-svg': exportSvg,
  'view-3d': () => import('./preview3d.js').then((m) => m.open3d()),
  calibration: exportCalibration,
  settings: openSettings,
  'export-tray': exportTray,
  'export-labels': () => { setWorkspace('print'); openStickerAssistant(); },
  undo: () => undo(),
  redo: () => redo(),
  'zoom-in': zoomIn,
  'zoom-out': zoomOut,
  'zoom-fit': fit,
  'toggle-safe': toggleSafe,
  licenses: openAbout,
};

window.api.onMenu((cmd) => commands[cmd]?.());

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cmd]');
  if (btn) commands[btn.dataset.cmd]?.();
});
// Deshacer/rehacer fuera de los campos de texto (dentro, el del propio campo).
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (e.target.closest('input, textarea')) return;
  if (k === 'e' && !e.shiftKey && !e.altKey) { e.preventDefault(); commands.styles(); return; }
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
});

/** Lleva a la pestaña «Canciones» y enfoca la versión abreviada de esa canción. */
function editTrack(index) {
  showTab('tracks');
  const row = document.querySelectorAll('.track-row')[index];
  if (!row) return;
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  row.classList.add('flash');
  setTimeout(() => row.classList.remove('flash'), 1400);
  (row.querySelector('.short') || row.querySelector('.title'))?.focus();
}

// Arrastrar y soltar: imágenes -> stickers, .cue -> canciones, .cdbook -> proyecto.
function setupDrop() {
  const overlay = $('drop-overlay');
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; depth += 1; overlay.hidden = false; });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) overlay.hidden = true; });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    overlay.hidden = true;
    if (currentWorkspace() === 'burn') { addBurnDrop(e.dataTransfer); return; }
    const files = [...e.dataTransfer.files];
    const ext = (f) => f.name.toLowerCase().split('.').pop();
    const project = files.find((f) => ext(f) === 'cdbook');
    if (project) {
      if (confirmDiscard()) await openFromData(await project.text(), window.api.pathForFile(project) || project.name);
      return;
    }
    const pack = files.find((f) => ext(f) === 'cdtemplate');
    if (pack) { showTab('templates'); await installPack(pack); return; }
    const fonts = files.filter(isFontFile);
    if (fonts.length) { showTab('fonts'); await addFontFiles(fonts); return; }
    const cue = files.find((f) => ext(f) === 'cue');
    if (cue) {
      const res = await window.api.readCue(window.api.pathForFile(cue));
      importCueResult(res || { text: await cue.text(), durations: {} });
      showTab('tracks');
      return;
    }
    const audios = files.filter((f) => f.type.startsWith('audio/') || /\.(wav|mp3|flac|m4a|aac|ogg|opus|aiff?)$/i.test(f.name));
    if (audios.length) {
      showTab('tracks');
      await importAudioFiles(audios);
      return;
    }
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length) {
      const read = await Promise.all(images.map((f) => new Promise((res) => {
        const r = new FileReader();
        r.onload = () => res({ name: f.name, url: r.result });
        r.onerror = () => res(null);
        r.readAsDataURL(f);
      })));
      await addStickerFiles(read.filter(Boolean));
      showTab('images');
      return;
    }
    toast('Suelta archivos de audio (canciones), imágenes (stickers), una hoja .cue o un proyecto .cdbook.', 'warn');
  });
}

// ------------------------------------------------------- actualizaciones

function renderUpdate(status) {
  const bar = $('update-bar');
  const close = () => { bar.hidden = true; };
  const btn = (label, fn, cls = '') => {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  };
  const text = (t) => { const s = document.createElement('span'); s.textContent = t; return s; };
  const spacer = () => { const s = document.createElement('div'); s.className = 'spacer'; return s; };
  bar.className = 'update-bar';
  switch (status.state) {
    case 'checking':
      bar.replaceChildren(text('Buscando actualizaciones…'));
      break;
    case 'downloading': {
      const p = document.createElement('progress');
      p.max = 100;
      p.value = status.percent || 0;
      bar.replaceChildren(text(`Descargando la versión ${status.version || 'nueva'}…`), p, spacer(), btn('Ocultar', close));
      break;
    }
    case 'ready':
      bar.replaceChildren(
        text(`La versión ${status.version} está lista. Se instalará al cerrar la aplicación.`), spacer(),
        btn('Reiniciar y actualizar', async () => {
          if (store.dirty && !confirm('Hay cambios sin guardar que se perderán al reiniciar. ¿Quieres reiniciar? (Cancela para guardar antes)')) return;
          window.api.installUpdate();
        }, 'primary'),
        btn('Más tarde', close));
      break;
    case 'portable':
      bar.replaceChildren(
        text(`Hay una versión nueva (${status.version}). La versión portátil no se actualiza automáticamente: descarga el nuevo .exe o utiliza la versión instalable.`), spacer(),
        btn('Descargar', () => window.api.openExternal(status.url), 'primary'), btn('Más tarde', close));
      break;
    case 'latest':
      bar.replaceChildren(text(`Tienes la última versión (${status.version}).`), spacer(), btn('Aceptar', close));
      break;
    case 'dev':
      bar.replaceChildren(text(`Versión de desarrollo (${status.version}): las actualizaciones solo están disponibles en la aplicación instalada.`), spacer(), btn('Aceptar', close));
      break;
    case 'error':
      bar.className = 'update-bar error';
      bar.replaceChildren(text(`No se han podido buscar actualizaciones: ${status.message}`), spacer(), btn('Cerrar', close));
      break;
    default:
      bar.hidden = true;
      return;
  }
  bar.hidden = false;
}
window.api.onUpdate(renderUpdate);

// ---------------------------------------------------------------- inicio

/** Abre un trabajo sin guardar de otra sesión. Devuelve false si se cancela o falla. */
async function recoverWork(rec) {
  if (store.dirty && !confirm('El proyecto abierto tiene cambios sin guardar. ¿Quieres sustituirlo por el trabajo recuperado?')) return false;
  try {
    const { ok, state, assets } = readProjectFile(rec.data);
    if (!ok) throw new Error('dañada');
    await loadCustomFonts(state.customFonts);
    setSelectedSticker(null);
    loadProject(state, assets, rec.path || null);
    markDirty();
    await forget(rec.session);
    document.querySelector('.recover-bar')?.remove();
    setWorkspace('design');
    toast('Trabajo recuperado. Guarda el proyecto para conservarlo.', 'ok', 6000);
    return true;
  } catch {
    toast('No se ha podido recuperar la copia.', 'bad');
    return false;
  }
}

/** Si quedó trabajo sin guardar de otra sesión, ofrece recuperarlo. */
async function offerRecovery() {
  const [rec] = await pendingRecoveries();
  if (!rec) return;
  const bar = document.createElement('div');
  bar.className = 'update-bar recover-bar';
  const when = new Date(rec.at).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' });
  const text = document.createElement('span');
  text.textContent = `Hay un trabajo sin guardar del ${when}${rec.name ? ` («${rec.name}»)` : ''}.`;
  bar.appendChild(icon('save', { size: 16 }));
  const btn = (label, cls, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  };
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  bar.append(text, spacer,
    btn('Recuperar', 'primary', async () => { bar.remove(); await recoverWork(rec); }),
    btn('Descartar', '', async () => { bar.remove(); await forget(rec.session); }));
  $('update-bar').after(bar);
}

async function start() {
  initPreview({ selectionChanged: (id) => onSelection(!!id), editTrack });
  setupHome();
  paintSurface();
  setupDrop();
  window.api.updateStatus().then((s) => { if (s && s.state !== 'idle') renderUpdate(s); });
  window.api.appVersion().then((v) => { document.querySelector('.brand').title = `Disc Studio ${v}`; if (isBetaVersion(v) || isBetaUrl(import.meta.url)) $('brand-name').after(Object.assign(document.createElement('span'), { className: 'sx-badge beta-badge', textContent: 'Beta' })); initStatusbar(v); });
  initPwa();
  await Promise.all([refreshUserTemplates(), refreshDeviceFonts()]).catch(() => {});
  const initial = await window.api.initialFile().catch(() => { toast('No se ha podido abrir el proyecto.', 'bad'); return null; });
  if (!initial || !(await openFromData(initial.data, initial.path))) {
    // Primer arranque: el ejemplo de las muestras, para ver la app en marcha.
    const ex = exampleProject();
    loadProject(ex.state, ex.assets);
  }
  await document.fonts.ready;
  setWorkspace('design');
  setTool('templates', { open: false });
  schedule();
  const smoke = await window.api.smokeDir();
  if (!smoke) {
    startAutosave(serialize, suggestedName);
    startLibrary(serialize, suggestedName);
    offerRecovery();
    // Pantalla de inicio con los recientes (si los hay y no se ha abierto un archivo).
    if (!initial && getPref('showHome') !== false && (await listProjects()).length) setWorkspace('home'); else maybeWelcome();
  }
  if (smoke) {
    const { runSmoke } = await import('./smoke.js');
    runSmoke({ commands, showTab, exportPdf, exportPng, commit, openPaste, exportLabelsPdf, exportLabelPng, exportTray, setWorkspace, setTool, setSurface, selectText });
  }
}

start();
