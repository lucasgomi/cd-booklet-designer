// Punto de entrada de la interfaz: une estado, paneles, vista previa y menús.
import { store, subscribe, commit, undo, redo, loadProject, markSaved, markDirty, usedAssets } from './store.js';
import { startAutosave, pendingRecoveries, forget } from './autosave.js';
import { startLibrary, versionOnSave, listProjects } from './library.js';
import { openHome } from './home.js';
import { defaultState, normalizeState, FILE_FORMAT, FILE_VERSION } from '../shared/model.js';
import { templateCategories } from '../shared/templates/index.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { applyUserFonts } from '../shared/user-fonts.js';
import { renderDiscPanel } from './panels/disc.js';
import { renderTracksPanel, updateTracksSummary, setupPasteDialog, importCueResult, importAudioFiles } from './panels/tracks.js';
import { renderDesignPanel, refreshUserTemplates, switchTemplate } from './panels/design.js';
import { renderImagesPanel, setSelectedSticker, addStickerFiles } from './panels/images.js';
import { renderBookletPanel } from './panels/booklet.js';
import { renderGalleryPanel } from './panels/gallery.js';
import { renderLabelPanel, refreshLabelPreview, exportLabelsPdf, exportLabelPng } from './panels/label.js';
import { initPreview, schedule, fit, zoomIn, zoomOut, toggleSafe, markTrackRows, fitScale, fitCols, getSpread } from './preview.js';
import { renderBurnPanel, addBurnDrop } from './panels/burn.js';
import * as layersApi from './panels/layers.js';
import { renderLayersPanel, renderInspectors, onLayerSelection, selectLayer, pruneSelection } from './panels/layers.js';
import { exampleProject } from './example.js';
import { toast } from './ui.js';
import { openAbout } from './about.js';
import { icon, hydrateIcons } from './icons.js';
import { initTheme, toggleTheme } from './theme.js';
import { t, applyI18n, onLangChange } from './i18n.js';
import { openSettings } from './settings.js';
import { initStatusbar, updateStatusbar, updateSaveState } from './statusbar.js';
import { initPwa } from './pwa.js';
import { getPref, applyPrefs } from './prefs.js';

const $ = (id) => document.getElementById(id);
export const WEB_PRINT_HINT = 'En el diálogo de imprimir elige «Guardar como PDF» (o tu impresora), escala 100 % / tamaño real y sin márgenes.';
const openPaste = setupPasteDialog();

// ------------------------------------------------------------- pestañas

// Una pestaña nueva = una entrada aquí y su render en `panels`. El grupo
// separa las pestañas en la barra lateral (y no se ve en el móvil).
const TABS = [
  { id: 'disc', label: 'Disco', icon: 'disc', group: 'contenido' },
  { id: 'tracks', label: 'Canciones', icon: 'tracks', group: 'contenido' },
  { id: 'gallery', label: 'Plantilla', icon: 'template', group: 'diseño' },
  { id: 'design', label: 'Diseño', icon: 'design', group: 'diseño' },
  { id: 'images', label: 'Imágenes', icon: 'images', group: 'diseño' },
  { id: 'layers', label: 'Capas', icon: 'layers', group: 'diseño' },
  { id: 'booklet', label: 'Librito', icon: 'booklet', group: 'salida' },
  { id: 'label', label: 'Pegatina', icon: 'sticker', group: 'salida' },
  { id: 'burn', label: 'Grabar', icon: 'burn', group: 'salida' },
];

function buildTabs() {
  const nav = $('tabs');
  const sidebar = nav.parentElement;
  let group = null;
  TABS.forEach((tab, i) => {
    if (group && tab.group !== group) nav.appendChild(Object.assign(document.createElement('span'), { className: 'tab-sep', role: 'presentation' }));
    group = tab.group;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tab = tab.id;
    b.id = `tabbtn-${tab.id}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', `tab-${tab.id}`);
    b.append(Object.assign(document.createElement('span'), { className: 'tab-ico' }), Object.assign(document.createElement('span'), { className: 'tab-text', textContent: t(`tab.${tab.id}`) }));
    b.firstChild.appendChild(icon(tab.icon, { size: 22 }));
    if (i === 0) b.classList.add('active');
    nav.appendChild(b);
    const body = document.createElement('div');
    body.className = 'tab-body';
    body.id = `tab-${tab.id}`;
    body.setAttribute('role', 'tabpanel');
    body.setAttribute('aria-labelledby', b.id);
    body.hidden = i !== 0;
    if (tab.id === 'gallery') {
      // Móvil: al bajar por la galería la vista previa se hace aún más pequeña
      // y vuelve a su tamaño al subir del todo (con margen para que no tiemble).
      body.addEventListener('scroll', () => {
        const mini = document.body.classList.contains('stage-mini');
        if (!mini && body.scrollTop > 80) document.body.classList.add('stage-mini');
        else if (mini && body.scrollTop < 4) document.body.classList.remove('stage-mini');
      }, { passive: true });
    }
    sidebar.appendChild(body);
  });
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-orientation', 'vertical');
}
applyPrefs();
buildTabs();
hydrateIcons();
applyI18n();
initTheme();

// ------------------------------------------------------------- paneles

const panels = {
  disc: () => renderDiscPanel($('tab-disc')),
  tracks: () => renderTracksPanel($('tab-tracks'), { openPaste }),
  gallery: () => renderGalleryPanel($('tab-gallery')),
  design: () => renderDesignPanel($('tab-design')),
  images: () => renderImagesPanel($('tab-images')),
  layers: () => renderLayersPanel($('tab-layers')),
  booklet: () => renderBookletPanel($('tab-booklet'), { exportPdf, exportPng, exportTray, exportSvg }),
  label: () => renderLabelPanel($('tab-label')),
  burn: () => renderBurnPanel($('tab-burn'), $('burn-stage'), { showTab: (n) => showTab(n) }),
};
// Qué paneles dependen de cada tipo de cambio.
const REBUILD = {
  tracks: ['tracks', 'disc'],
  groups: ['tracks'],
  disc: ['disc', 'tracks'],
  design: ['design'],
  images: ['images'],
  layers: ['layers'],
  booklet: ['booklet', 'label'],
  label: ['label'],
};

let galleryStale = true;

function rebuild(which) {
  const names = which === true ? Object.keys(panels) : REBUILD[which] || [];
  // La galería es costosa: sólo se redibuja si está a la vista (y al abrirla).
  if (which && which !== true && !$('tab-gallery').hidden && !names.includes('gallery')) names.push('gallery');
  if ($('tab-gallery').hidden) galleryStale = true;
  // Conserva el scroll de cada panel al redibujarlo.
  for (const n of names) {
    const el = $(`tab-${n}`);
    if (n === 'gallery' && el.hidden) continue;
    const top = el.scrollTop;
    panels[n]();
    el.scrollTop = top;
  }
}

function updateTitle() {
  const name = store.filePath ? store.filePath.split(/[\\/]/).pop() : t('app.untitled');
  const title = `${store.dirty ? '• ' : ''}${name} — Disc Studio`;
  document.title = title;
  window.api.setTitle(title);
  updateSaveState();
}

// Al cambiar de idioma: pestañas, título y barra de estado.
onLangChange(() => {
  for (const tab of TABS) {
    const el = document.querySelector(`#tabbtn-${tab.id} .tab-text`);
    if (el) el.textContent = t(`tab.${tab.id}`);
  }
  updateTitle();
});

subscribe(({ rebuild: which, title }) => {
  if (title) updateTitle();
  if (which === true && pruneSelection()) renderInspectors();
  if (which === true || which === 'fonts') applyUserFonts(store.state.userFonts, store.assets);
  if (which) rebuild(which);
  if (which === true || which === 'tracks' || which === 'disc') markTrackRows();
  if (which === true) $('template-select').value = store.state.templateId;
  updateTracksSummary();
  updateStatusbar();
  schedule();
  if (!$('tab-label').hidden && which !== 'label' && which !== true) refreshLabelPreview();
});

// Editor libre: al elegir una capa se redibujan la vista previa, la lista de
// capas y el inspector. En el móvil se abre la pestaña «Capas», que es donde
// está el inspector.
onLayerSelection(() => {
  rebuild('layers');
  schedule();
  if (window.matchMedia('(max-width: 820px)').matches && document.querySelector('#tabbtn-layers:not(.active)') && store.state.layers.length) {
    const { getSelectedLayer } = layersApi;
    if (getSelectedLayer()) showTab('layers');
  }
});

// Pestañas.
$('tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  showTab(btn.dataset.tab);
});
$('tabs').addEventListener('keydown', (e) => {
  const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
  if (!keys[e.key] || !e.target.closest('button[data-tab]')) return;
  e.preventDefault();
  const btns = [...$('tabs').querySelectorAll('button[data-tab]')];
  const next = btns[(btns.indexOf(e.target.closest('button')) + keys[e.key] + btns.length) % btns.length];
  next.focus();
  showTab(next.dataset.tab);
});
export function showTab(name) {
  for (const b of $('tabs').querySelectorAll('button')) {
    b.classList.toggle('active', b.dataset.tab === name);
    b.setAttribute('aria-selected', String(b.dataset.tab === name));
  }
  for (const n of Object.keys(panels)) $(`tab-${n}`).hidden = n !== name;
  // En «Pegatina» la vista previa grande muestra la pegatina en vez del librito.
  const labelMode = name === 'label';
  document.body.classList.toggle('label-mode', labelMode);
  $('label-stage').hidden = !labelMode;
  // En «Grabar» la vista previa grande es la lista de canciones.
  const burnMode = name === 'burn';
  document.body.classList.toggle('burn-mode', burnMode);
  $('burn-stage').hidden = !burnMode;
  // En la galería del móvil la vista previa se encoge para dejar sitio a las plantillas.
  document.body.classList.toggle('gallery-mode', name === 'gallery');
  document.body.classList.remove('stage-mini');
  if (labelMode) requestAnimationFrame(refreshLabelPreview); else schedule();
  if (name === 'gallery' && galleryStale) {
    galleryStale = false;
    panels.gallery();
  }
}

// Selector de plantilla de la barra superior.
const tplSelect = $('template-select');
for (const cat of templateCategories()) {
  const group = document.createElement('optgroup');
  group.label = cat.name;
  for (const t of cat.templates) group.appendChild(new Option(t.name, t.id));
  tplSelect.appendChild(group);
}
tplSelect.addEventListener('change', () => switchTemplate(tplSelect.value));

// ---------------------------------------------------------- proyectos

function serialize() {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, savedAt: new Date().toISOString(), state: store.state, assets: usedAssets() });
}

function suggestedName() {
  const d = store.state.disc;
  return [d.artist, d.title, d.discNumber && `n${d.discNumber}`].filter(Boolean).join(' - ') || 'librito';
}

async function openFromData(data, path) {
  let parsed;
  try {
    parsed = JSON.parse(data);
  } catch {
    toast('El archivo no es un proyecto válido.', 'bad');
    return;
  }
  if (parsed.format !== FILE_FORMAT || !parsed.state) { toast('El archivo no es un proyecto de Disc Studio.', 'bad'); return; }
  const state = normalizeState(parsed.state);
  await loadCustomFonts(state.customFonts);
  setSelectedSticker(null);
  // Si ya estaba en los recientes, sigue siendo el mismo proyecto (con sus versiones).
  const known = (await listProjects()).find((p) => p.path && p.path === path);
  loadProject(state, parsed.assets || {}, path, known?.id);
  toast(`Abierto ${path.split(/[\\/]/).pop()}`, 'ok');
}

/** Abre un proyecto de los recientes, o una versión anterior suya. */
async function openStored(entry, version = null) {
  try {
    const parsed = JSON.parse((version || entry).data);
    const state = normalizeState(parsed.state);
    await loadCustomFonts(state.customFonts);
    setSelectedSticker(null);
    selectLayer(null);
    loadProject(state, parsed.assets || {}, entry.path || null, entry.id);
    if (version || !entry.path) markDirty();
    toast(version ? 'Versión restaurada. Guárdala para quedarte con ella.' : `Abierto «${entry.name}»`, 'ok', 5000);
    return true;
  } catch {
    toast('No se pudo abrir ese proyecto.', 'bad');
    return false;
  }
}

function showHome() {
  return openHome({
    newProject: () => { if (!confirmDiscard()) return false; commands.new(true); return true; },
    openFile: async () => {
      if (!confirmDiscard()) return false;
      const res = await window.api.openProject();
      if (!res) return false;
      await openFromData(res.data, res.path);
      return true;
    },
    example: () => { if (!confirmDiscard()) return false; commands.example(true); return true; },
    openEntry: (p) => (p.id === store.projectId || confirmDiscard() ? openStored(p) : false),
    restore: (p, v) => (confirmDiscard() ? openStored(p, v) : false),
  });
}

function confirmDiscard() {
  return !store.dirty || confirm('Hay cambios sin guardar. ¿Descartarlos?');
}

async function save(saveAs = false) {
  const path = await window.api.saveProject({ path: store.filePath, data: serialize(), suggestedName: suggestedName(), saveAs });
  if (!path) return false;
  markSaved(path);
  versionOnSave();
  toast('Proyecto guardado.', 'ok');
  return true;
}

function exportPayload() {
  return { state: store.state, assets: usedAssets(), suggestedName: suggestedName(), fitScale, fitCols, spread: getSpread() };
}

async function exportPdf() {
  toast('Generando PDF…', 'info', 20000);
  try {
    const res = await window.api.exportPdf(exportPayload());
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(res.path ? 'PDF guardado. Recuerda: imprimir al 100 % / tamaño real.' : WEB_PRINT_HINT, 'ok', 9000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se pudo exportar el PDF: ${err.message}`, 'bad', 8000);
    return null;
  }
}

async function exportTray() {
  toast('Generando la trasera…', 'info', 20000);
  try {
    const res = await window.api.exportTray(exportPayload());
    if (!res) { toast('Exportación cancelada.'); return null; }
    toast(res.path ? 'Trasera guardada. Imprime al 100 % / tamaño real.' : WEB_PRINT_HINT, 'ok', 8000);
    if (!(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(`No se pudo exportar la trasera: ${err.message}`, 'bad', 8000);
    return null;
  }
}

/** PNG o JPEG a la resolución elegida en Ajustes (150, 300 o 600 ppp). */
async function exportPng(format = 'png') {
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
    toast(t('export.fail', { msg: err.message }), 'bad', 8000);
    return null;
  }
}

async function exportSvg() {
  toast('Generando SVG…', 'info', 20000);
  try {
    const { buildSvg } = await import('./export-svg.js');
    const data = await buildSvg(store.state, usedAssets(), { fitScale, fitCols, spread: getSpread() });
    const path = await window.api.saveTextFile({ data, suggestedName: suggestedName(), extension: 'svg', mime: 'image/svg+xml', filterName: 'Imagen SVG' });
    if (!path) { toast('Exportación cancelada.'); return null; }
    toast(t('export.svgDone'), 'ok', 8000);
    return { path, bytes: data.length };
  } catch (err) {
    toast(t('export.fail', { msg: err.message }), 'bad', 8000);
    return null;
  }
}

async function exportCalibration() {
  try {
    const res = await window.api.exportCalibration();
    if (!res) return null;
    toast(res.path ? t('calib.done') : WEB_PRINT_HINT, 'ok', 8000);
    if (res.path && !(await window.api.smokeDir())) window.api.showInFolder(res.path);
    return res;
  } catch (err) {
    toast(t('export.fail', { msg: err.message }), 'bad', 8000);
    return null;
  }
}

const commands = {
  new: (asked = false) => { if (asked === true || confirmDiscard()) { setSelectedSticker(null); selectLayer(null); loadProject(defaultState()); showTab('disc'); } },
  home: () => showHome(),
  styles: () => import('./style-explorer.js').then((m) => m.openStyleExplorer()),
  open: async () => {
    if (!confirmDiscard()) return;
    const res = await window.api.openProject();
    if (res) await openFromData(res.data, res.path);
  },
  save: () => save(false),
  'save-as': () => save(true),
  'save-and-close': async () => { if (await save(false)) window.api.closeNow(); },
  example: (asked = false) => { if (asked === true || confirmDiscard()) { const ex = exampleProject(); setSelectedSticker(null); selectLayer(null); loadProject(ex.state, ex.assets); } },
  'export-pdf': exportPdf,
  'export-png': () => exportPng('png'),
  'export-jpg': () => exportPng('jpg'),
  'export-svg': exportSvg,
  'view-3d': () => import('./preview3d.js').then((m) => m.open3d()),
  calibration: exportCalibration,
  settings: openSettings,
  'export-tray': exportTray,
  'export-labels': () => { showTab('label'); return exportLabelsPdf(false); },
  undo: () => undo(),
  redo: () => redo(),
  'zoom-in': zoomIn,
  'zoom-out': zoomOut,
  'zoom-fit': fit,
  'toggle-safe': toggleSafe,
  licenses: openAbout,
  theme: toggleTheme,
  // Móvil: vista previa a media pantalla o casi completa.
  'toggle-preview': () => { document.body.classList.toggle('big-preview'); setTimeout(fit, 260); },
};

window.api.onMenu((cmd) => commands[cmd]?.());

// Móvil: menú «⋯» con lo que en el ordenador va en la barra superior.
{
  const menu = $('mobile-menu');
  const btn = $('mobile-menu-btn');
  const setOpen = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(menu.hidden); });
  menu.addEventListener('click', (e) => { if (e.target.closest('button, a')) setOpen(false); });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cmd]');
  if (btn) commands[btn.dataset.cmd]?.();
});
// Deshacer/rehacer fuera de los campos de texto (dentro, el del propio campo).
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.target.closest('input, textarea')) return;
  const k = e.key.toLowerCase();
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
    if (document.body.classList.contains('burn-mode')) { addBurnDrop(e.dataTransfer); return; }
    const files = [...e.dataTransfer.files];
    const ext = (f) => f.name.toLowerCase().split('.').pop();
    const project = files.find((f) => ext(f) === 'cdbook');
    if (project) {
      if (confirmDiscard()) await openFromData(await project.text(), window.api.pathForFile(project) || project.name);
      return;
    }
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
    toast('Suelta archivos de audio (canciones), imágenes (stickers), un .cue o un proyecto .cdbook.', 'warn');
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
        text(`✨ Versión ${status.version} lista. Se instalará sola al cerrar la app.`), spacer(),
        btn('Reiniciar y actualizar ahora', async () => {
          if (store.dirty && !confirm('Hay cambios sin guardar. ¿Reiniciar igualmente? (Cancelar para guardar antes)')) return;
          window.api.installUpdate();
        }, 'primary'),
        btn('Luego', close));
      break;
    case 'portable':
      bar.replaceChildren(
        text(`✨ Hay una versión nueva (${status.version}). La versión portable no se actualiza sola: descarga el nuevo .exe o usa el instalador, que sí se actualiza.`), spacer(),
        btn('Descargar', () => window.api.openExternal(status.url), 'primary'), btn('Luego', close));
      break;
    case 'latest':
      bar.replaceChildren(text(`Tienes la última versión (${status.version}).`), spacer(), btn('Vale', close));
      break;
    case 'dev':
      bar.replaceChildren(text(`Versión de desarrollo (${status.version}): las actualizaciones sólo funcionan en la app instalada.`), spacer(), btn('Vale', close));
      break;
    case 'error':
      bar.className = 'update-bar error';
      bar.replaceChildren(text(`No se pudo buscar actualizaciones: ${status.message}`), spacer(), btn('Cerrar', close));
      break;
    default:
      bar.hidden = true;
      return;
  }
  bar.hidden = false;
}
window.api.onUpdate(renderUpdate);

// ---------------------------------------------------------------- inicio

/** Si quedó trabajo sin guardar de otra sesión, ofrece recuperarlo. */
async function offerRecovery() {
  const [rec] = await pendingRecoveries();
  if (!rec) return;
  const bar = document.createElement('div');
  bar.className = 'update-bar recover-bar';
  const when = new Date(rec.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  const text = document.createElement('span');
  text.textContent = `Tienes un trabajo sin guardar del ${when}${rec.name ? ` («${rec.name}»)` : ''}.`;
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
    btn('Recuperar', 'primary', async () => {
      bar.remove();
      if (store.dirty && !confirm('Hay cambios sin guardar en el proyecto abierto. ¿Sustituirlos por el trabajo recuperado?')) return;
      try {
        const parsed = JSON.parse(rec.data);
        const state = normalizeState(parsed.state);
        await loadCustomFonts(state.customFonts);
        setSelectedSticker(null);
        loadProject(state, parsed.assets || {}, rec.path || null);
        markDirty();
        await forget(rec.session);
        toast('Trabajo recuperado. Guárdalo para no perderlo.', 'ok', 6000);
      } catch {
        toast('No se pudo recuperar la copia.', 'bad');
      }
    }),
    btn('Descartar', '', async () => { bar.remove(); await forget(rec.session); }));
  $('update-bar').after(bar);
}

async function start() {
  initPreview({ selectionChanged: () => rebuild('images'), editTrack });
  setupDrop();
  window.api.updateStatus().then((s) => { if (s && s.state !== 'idle') renderUpdate(s); });
  window.api.appVersion().then((v) => { document.querySelector('.brand').title = `Disc Studio ${v}`; initStatusbar(v); });
  initPwa();
  await refreshUserTemplates().catch(() => {});
  const initial = await window.api.initialFile();
  if (initial) {
    await openFromData(initial.data, initial.path);
  } else {
    // Primer arranque: el ejemplo de las muestras, para ver la app en marcha.
    const ex = exampleProject();
    loadProject(ex.state, ex.assets);
  }
  await document.fonts.ready;
  schedule();
  const smoke = await window.api.smokeDir();
  if (!smoke) {
    startAutosave(serialize, suggestedName);
    startLibrary(serialize, suggestedName);
    offerRecovery();
    // Pantalla de inicio con los recientes (si los hay y no se ha abierto un archivo).
    if (!initial && getPref('showHome') !== false && (await listProjects()).length) showHome();
  }
  if (smoke) {
    const { runSmoke } = await import('./smoke.js');
    runSmoke({ commands, showTab, exportPdf, exportPng, commit, openPaste, exportLabelsPdf, exportLabelPng, exportTray });
  }
}

start();
