// Traducciones de la interfaz: español (base), inglés y valenciano/catalán.
//
// Uso:
//   t('menu.save')                     → texto en el idioma actual
//   t('status.tracks', { n: 12 })      → con variables {n}
//   <span data-i18n="menu.save">       → applyI18n() pone el texto
//   data-i18n-title / data-i18n-aria / data-i18n-placeholder para atributos
//   tr('Añadir canciones')             → textos de los paneles: se escriben en
//                                        español y se traducen por el propio texto.
//                                        En pantalla no hace falta llamarla: lo hace
//                                        solo translate.js.
//
// Si falta una clave en un idioma se usa el español, y si tampoco está, la
// propia clave (así se ve enseguida lo que falta por traducir).
// El idioma elegido se guarda en este equipo (localStorage «cdb-lang»).

import shell from './i18n-shell.js';
import { makeTranslator } from '../shared/i18n/translator.js';

const KEY = 'cdb-lang';

export const LANGS = [
  { id: 'es', name: 'Español' },
  { id: 'en', name: 'English' },
  { id: 'ca', name: 'Valencià / Català' },
];

const es = {
  'app.name': 'Disc Studio',
  'app.untitled': 'Sin título',
  'cmd.new': 'Nuevo',
  'cmd.newProject': 'Nuevo proyecto',
  'cmd.home': 'Proyectos',
  'cmd.styles': 'Estilos',
  'cmd.styles.title': 'Explorar todos los estilos',
  'cmd.home.title': 'Proyectos recientes y versiones',
  'cmd.new.title': 'Nuevo proyecto (Ctrl+N)',
  'cmd.open': 'Abrir…',
  'cmd.open.title': 'Abrir proyecto (Ctrl+O)',
  'cmd.save': 'Guardar',
  'cmd.save.title': 'Guardar (Ctrl+S)',
  'cmd.saveAs': 'Guardar como…',
  'cmd.undo': 'Deshacer (Ctrl+Z)',
  'cmd.redo': 'Rehacer (Ctrl+Y)',
  'cmd.template': 'Plantilla',
  'cmd.printNote': 'Imprime al 100 %',
  'cmd.printNote.title': 'Al imprimir el PDF, elige «Tamaño real» o «100 %». No uses «Ajustar a la página».',
  'cmd.exportPng': 'Exportar PNG',
  'cmd.exportPng.title': 'Imagen PNG para imprenta o redes (Ctrl+Mayús+P)',
  'cmd.exportPdf': 'Exportar PDF',
  'cmd.exportPdf.title': 'PDF para imprimir (Ctrl+P)',
  'cmd.exportPdfMobile': 'Exportar PDF (imprimir al 100 %)',
  'cmd.exportPngMobile': 'Exportar PNG',
  'cmd.exportJpg': 'Exportar JPEG',
  'cmd.exportSvg': 'Exportar SVG',
  'cmd.exportLabels': 'Pegatinas del CD (PDF)',
  'cmd.exportTray': 'Trasera de caja normal (PDF)',
  'cmd.calibration': 'Hoja de calibración (PDF)',
  'cmd.settings': 'Ajustes',
  'cmd.about': 'Acerca de y licencias',
  'cmd.more': 'Más opciones',
  'cmd.themeLight': 'Tema claro',
  'cmd.themeDark': 'Tema oscuro',
  'cmd.theme.title': 'Tema claro u oscuro',
  'cmd.windowsApp': 'App para Windows',
  'cmd.zoomIn': 'Acercar',
  'cmd.zoomOut': 'Alejar',
  'cmd.fit': 'Ajustar',
  'cmd.3d': 'Ver en 3D',
  'cmd.fit.title': 'Ajustar a la ventana',
  'stage.size': 'Hoja {w} × {h} mm',
  'stage.sizeBooklet': 'Hoja {w} × {h} mm (librito)',
  'stage.safe': 'Margen de seguridad',
  'stage.safeNote': '(5 mm, no se imprime)',
  'stage.labelHint': 'Pincha un texto para moverlo, girarlo o cambiar su tamaño',
  'stage.grip': 'Alto de las opciones',
  'stage.burnHint': 'Ctrl + clic o Mayús + clic para elegir varias · arrastra ⋮⋮ para ordenar',
  'drop.title': 'Suelta aquí',
  'drop.hint': 'audios → canciones con su duración · imágenes → stickers · .cue → canciones · .cdbook → abrir proyecto',
  'tab.disc': 'Disco',
  'tab.tracks': 'Canciones',
  'tab.gallery': 'Plantilla',
  'tab.design': 'Diseño',
  'tab.images': 'Imágenes',
  'tab.layers': 'Capas',
  'tab.booklet': 'Librito',
  'tab.label': 'Pegatina',
  'tab.burn': 'Grabar',
  'tabs.aria': 'Secciones',
  'dlg.cancel': 'Cancelar',
  'dlg.ok': 'Aceptar',
  'dlg.close': 'Cerrar',
  'save.saved': 'Guardado',
  'save.unsaved': 'Sin guardar',
  'save.autosaved': 'Copia automática al día',
  'save.saved.title': 'Todos los cambios están guardados en el archivo',
  'save.nobackup': 'No se puede hacer la copia automática en este equipo: guarda a menudo.',
  'save.backup.title': 'Sin guardar en el archivo. Copia automática en este equipo a las {time}.',
  'save.unsaved.title': 'Hay cambios sin guardar en el archivo (hay copia automática en este equipo)',
  'status.zoom': 'Zoom',
  'status.size': '{w} × {h} mm',
  'status.dpi': '{dpi} ppp',
  'status.dpi.title': 'Resolución de exportación del PNG y del JPEG (se cambia en Ajustes)',
  'status.tracks': '{n} pistas · {total}',
  'status.noWarnings': 'Sin avisos',
  'status.warnings': '{n} avisos',
  'status.warning1': '1 aviso',
  'status.overCd': 'Más de 80 min',
  'settings.title': 'Ajustes',
  'settings.language': 'Idioma',
  'settings.theme': 'Tema',
  'settings.themeAuto': 'Automático (como el sistema)',
  'settings.themeLight': 'Claro',
  'settings.themeDark': 'Oscuro',
  'settings.dpi': 'Resolución al exportar PNG y JPEG',
  'settings.dpiNote': '300 ppp es lo normal para imprenta. 600 ppp da archivos cuatro veces más grandes.',
  'settings.jpgQuality': 'Calidad del JPEG',
  'settings.motion': 'Reducir animaciones',
  'settings.motionNote': 'También se reducen solas si el sistema lo pide.',
  'settings.privacy': 'Privacidad',
  'settings.privacyText': 'Disc Studio no tiene cuentas, publicidad ni telemetría. Tus proyectos, imágenes y audios se quedan en tu equipo. Sólo se conecta a Internet para descargar tipografías del catálogo y para leer listas de Spotify, Deezer, Tidal o YouTube cuando tú pegas un enlace, o para buscar un disco en MusicBrainz cuando pulsas «Buscar».',
  'settings.offline': 'Sin conexión',
  'settings.offlineReady': 'Lista para usarse sin conexión.',
  'settings.offlineNo': 'Este navegador no permite usarla sin conexión.',
  'settings.offlinePending': 'Preparando el uso sin conexión…',
  'settings.offlineDesktop': 'La app de escritorio funciona siempre sin conexión.',
  'settings.install': 'Instalar como app',
  'pwa.update': 'Hay una versión nueva de Disc Studio.',
  'pwa.reload': 'Actualizar',
  'export.png': 'Generando PNG a {dpi} ppp…',
  'export.pngDone': 'PNG guardado ({w} × {h} px, {dpi} ppp).',
  'export.jpg': 'Generando JPEG a {dpi} ppp…',
  'export.jpgDone': 'JPEG guardado ({w} × {h} px, {dpi} ppp).',
  'export.svgDone': 'SVG guardado. Para la imprenta usa el PDF: los programas de dibujo no leen bien el texto de este SVG.',
  'export.fail': 'No se pudo exportar: {msg}',
  'calib.done': 'Hoja de calibración lista. Imprímela al 100 % y mide las reglas.',
};

const en = {
  'app.untitled': 'Untitled',
  'cmd.new': 'New',
  'cmd.newProject': 'New project',
  'cmd.home': 'Projects',
  'cmd.styles': 'Styles',
  'cmd.styles.title': 'Browse all styles',
  'cmd.home.title': 'Recent projects and versions',
  'cmd.new.title': 'New project (Ctrl+N)',
  'cmd.open': 'Open…',
  'cmd.open.title': 'Open project (Ctrl+O)',
  'cmd.save': 'Save',
  'cmd.save.title': 'Save (Ctrl+S)',
  'cmd.saveAs': 'Save as…',
  'cmd.undo': 'Undo (Ctrl+Z)',
  'cmd.redo': 'Redo (Ctrl+Y)',
  'cmd.template': 'Template',
  'cmd.printNote': 'Print at 100 %',
  'cmd.printNote.title': 'When printing the PDF, choose “Actual size” or “100 %”. Do not use “Fit to page”.',
  'cmd.exportPng': 'Export PNG',
  'cmd.exportPng.title': 'PNG image for print shops or social media (Ctrl+Shift+P)',
  'cmd.exportPdf': 'Export PDF',
  'cmd.exportPdf.title': 'PDF for printing (Ctrl+P)',
  'cmd.exportPdfMobile': 'Export PDF (print at 100 %)',
  'cmd.exportPngMobile': 'Export PNG',
  'cmd.exportJpg': 'Export JPEG',
  'cmd.exportSvg': 'Export SVG',
  'cmd.exportLabels': 'Disc labels (PDF)',
  'cmd.exportTray': 'Jewel case back (PDF)',
  'cmd.calibration': 'Calibration sheet (PDF)',
  'cmd.settings': 'Settings',
  'cmd.about': 'About and licenses',
  'cmd.more': 'More options',
  'cmd.themeLight': 'Light theme',
  'cmd.themeDark': 'Dark theme',
  'cmd.theme.title': 'Light or dark theme',
  'cmd.windowsApp': 'Windows app',
  'cmd.zoomIn': 'Zoom in',
  'cmd.zoomOut': 'Zoom out',
  'cmd.fit': 'Fit',
  'cmd.3d': 'View in 3D',
  'cmd.fit.title': 'Fit to window',
  'stage.size': 'Sheet {w} × {h} mm',
  'stage.sizeBooklet': 'Sheet {w} × {h} mm (booklet)',
  'stage.safe': 'Safety margin',
  'stage.safeNote': '(5 mm, not printed)',
  'stage.labelHint': 'Click a text to move, rotate or resize it',
  'stage.grip': 'Options height',
  'stage.burnHint': 'Ctrl + click or Shift + click to select several · drag ⋮⋮ to reorder',
  'drop.title': 'Drop here',
  'drop.hint': 'audio → tracks with their length · images → stickers · .cue → tracks · .cdbook → open project',
  'tab.disc': 'Disc',
  'tab.tracks': 'Tracks',
  'tab.gallery': 'Template',
  'tab.design': 'Design',
  'tab.images': 'Images',
  'tab.layers': 'Layers',
  'tab.booklet': 'Booklet',
  'tab.label': 'Label',
  'tab.burn': 'Burn',
  'tabs.aria': 'Sections',
  'dlg.cancel': 'Cancel',
  'dlg.ok': 'OK',
  'dlg.close': 'Close',
  'save.saved': 'Saved',
  'save.unsaved': 'Not saved',
  'save.autosaved': 'Auto-backup up to date',
  'save.saved.title': 'All changes are saved to the file',
  'save.nobackup': 'The automatic backup is not working on this device: save often.',
  'save.backup.title': 'Not saved to the file. Automatic backup on this device at {time}.',
  'save.unsaved.title': 'There are unsaved changes (an automatic backup is kept on this device)',
  'status.zoom': 'Zoom',
  'status.dpi': '{dpi} dpi',
  'status.dpi.title': 'Export resolution for PNG and JPEG (change it in Settings)',
  'status.tracks': '{n} tracks · {total}',
  'status.noWarnings': 'No warnings',
  'status.warnings': '{n} warnings',
  'status.warning1': '1 warning',
  'status.overCd': 'Over 80 min',
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.theme': 'Theme',
  'settings.themeAuto': 'Automatic (follow the system)',
  'settings.themeLight': 'Light',
  'settings.themeDark': 'Dark',
  'settings.dpi': 'Resolution for PNG and JPEG exports',
  'settings.dpiNote': '300 dpi is standard for printing. 600 dpi gives files four times larger.',
  'settings.jpgQuality': 'JPEG quality',
  'settings.motion': 'Reduce motion',
  'settings.motionNote': 'Also reduced automatically if your system asks for it.',
  'settings.privacy': 'Privacy',
  'settings.privacyText': 'Disc Studio has no accounts, ads or telemetry. Your projects, images and audio stay on your device. It only goes online to download fonts from the catalogue and to read Spotify, Deezer, Tidal or YouTube playlists when you paste a link, or to look up an album on MusicBrainz when you press «Search».',
  'settings.offline': 'Offline',
  'settings.offlineReady': 'Ready to use offline.',
  'settings.offlineNo': 'This browser does not allow offline use.',
  'settings.offlinePending': 'Getting ready for offline use…',
  'settings.offlineDesktop': 'The desktop app always works offline.',
  'settings.install': 'Install as an app',
  'pwa.update': 'A new version of Disc Studio is available.',
  'pwa.reload': 'Update',
  'export.png': 'Creating PNG at {dpi} dpi…',
  'export.pngDone': 'PNG saved ({w} × {h} px, {dpi} dpi).',
  'export.jpg': 'Creating JPEG at {dpi} dpi…',
  'export.jpgDone': 'JPEG saved ({w} × {h} px, {dpi} dpi).',
  'export.svgDone': 'SVG saved. For printing use the PDF: drawing programs do not read the text in this SVG well.',
  'export.fail': 'Could not export: {msg}',
  'calib.done': 'Calibration sheet ready. Print it at 100 % and measure the rulers.',
};

const ca = {
  'app.untitled': 'Sense títol',
  'cmd.new': 'Nou',
  'cmd.newProject': 'Projecte nou',
  'cmd.home': 'Projectes',
  'cmd.styles': 'Estils',
  'cmd.styles.title': 'Explora tots els estils',
  'cmd.home.title': 'Projectes recents i versions',
  'cmd.new.title': 'Projecte nou (Ctrl+N)',
  'cmd.open': 'Obri…',
  'cmd.open.title': 'Obri un projecte (Ctrl+O)',
  'cmd.save': 'Guarda',
  'cmd.save.title': 'Guarda (Ctrl+S)',
  'cmd.saveAs': 'Guarda com a…',
  'cmd.undo': 'Desfés (Ctrl+Z)',
  'cmd.redo': 'Refés (Ctrl+Y)',
  'cmd.template': 'Plantilla',
  'cmd.printNote': 'Imprimix al 100 %',
  'cmd.printNote.title': 'En imprimir el PDF, tria «Mida real» o «100 %». No uses «Ajusta a la pàgina».',
  'cmd.exportPng': 'Exporta PNG',
  'cmd.exportPng.title': 'Imatge PNG per a impremta o xarxes (Ctrl+Maj+P)',
  'cmd.exportPdf': 'Exporta PDF',
  'cmd.exportPdf.title': 'PDF per a imprimir (Ctrl+P)',
  'cmd.exportPdfMobile': 'Exporta PDF (imprimix al 100 %)',
  'cmd.exportPngMobile': 'Exporta PNG',
  'cmd.exportJpg': 'Exporta JPEG',
  'cmd.exportSvg': 'Exporta SVG',
  'cmd.exportLabels': 'Etiquetes del CD (PDF)',
  'cmd.exportTray': 'Contraportada de caixa normal (PDF)',
  'cmd.calibration': 'Full de calibratge (PDF)',
  'cmd.settings': 'Ajustos',
  'cmd.about': 'Quant a i llicències',
  'cmd.more': 'Més opcions',
  'cmd.themeLight': 'Tema clar',
  'cmd.themeDark': 'Tema fosc',
  'cmd.theme.title': 'Tema clar o fosc',
  'cmd.windowsApp': 'App per a Windows',
  'cmd.zoomIn': 'Apropa',
  'cmd.zoomOut': 'Allunya',
  'cmd.fit': 'Ajusta',
  'cmd.3d': 'Mostra en 3D',
  'cmd.fit.title': 'Ajusta a la finestra',
  'stage.size': 'Full {w} × {h} mm',
  'stage.sizeBooklet': 'Full {w} × {h} mm (llibret)',
  'stage.safe': 'Marge de seguretat',
  'stage.safeNote': '(5 mm, no s’imprimix)',
  'stage.labelHint': 'Fes clic en un text per a moure’l, girar-lo o canviar-ne la mida',
  'stage.grip': 'Alçada de les opcions',
  'stage.burnHint': 'Ctrl + clic o Maj + clic per a triar-ne diverses · arrossega ⋮⋮ per a ordenar',
  'drop.title': 'Deixa-ho ací',
  'drop.hint': 'àudios → cançons amb la seua durada · imatges → adhesius · .cue → cançons · .cdbook → obri el projecte',
  'tab.disc': 'Disc',
  'tab.tracks': 'Cançons',
  'tab.gallery': 'Plantilla',
  'tab.design': 'Disseny',
  'tab.images': 'Imatges',
  'tab.layers': 'Capes',
  'tab.booklet': 'Llibret',
  'tab.label': 'Etiqueta',
  'tab.burn': 'Grava',
  'tabs.aria': 'Seccions',
  'dlg.cancel': 'Cancel·la',
  'dlg.ok': 'D’acord',
  'dlg.close': 'Tanca',
  'save.saved': 'Guardat',
  'save.unsaved': 'Sense guardar',
  'save.autosaved': 'Còpia automàtica al dia',
  'save.saved.title': 'Tots els canvis estan guardats en el fitxer',
  'save.nobackup': 'No es pot fer la còpia automàtica en este equip: guarda sovint.',
  'save.backup.title': 'Sense guardar en l’arxiu. Còpia automàtica en este equip a les {time}.',
  'save.unsaved.title': 'Hi ha canvis sense guardar (hi ha còpia automàtica en este equip)',
  'status.zoom': 'Zoom',
  'status.tracks': '{n} pistes · {total}',
  'status.noWarnings': 'Sense avisos',
  'status.warnings': '{n} avisos',
  'status.warning1': '1 avís',
  'status.overCd': 'Més de 80 min',
  'settings.title': 'Ajustos',
  'settings.language': 'Llengua',
  'settings.theme': 'Tema',
  'settings.themeAuto': 'Automàtic (com el sistema)',
  'settings.themeLight': 'Clar',
  'settings.themeDark': 'Fosc',
  'settings.dpi': 'Resolució en exportar PNG i JPEG',
  'settings.dpiNote': '300 ppp és el normal per a impremta. 600 ppp dona fitxers quatre vegades més grans.',
  'settings.jpgQuality': 'Qualitat del JPEG',
  'settings.motion': 'Reduïx les animacions',
  'settings.motionNote': 'També es reduïxen soles si el sistema ho demana.',
  'settings.privacy': 'Privadesa',
  'settings.privacyText': 'Disc Studio no té comptes, publicitat ni telemetria. Els teus projectes, imatges i àudios es queden en el teu equip. Només es connecta a Internet per a baixar tipografies del catàleg i per a llegir llistes de Spotify, Deezer, Tidal o YouTube quan hi enganxes un enllaç, o per a cercar un disc a MusicBrainz quan prems «Cerca».',
  'settings.offline': 'Sense connexió',
  'settings.offlineReady': 'Preparada per a usar-se sense connexió.',
  'settings.offlineNo': 'Este navegador no permet usar-la sense connexió.',
  'settings.offlinePending': 'Preparant l’ús sense connexió…',
  'settings.offlineDesktop': 'L’app d’escriptori funciona sempre sense connexió.',
  'settings.install': 'Instal·la-la com a app',
  'pwa.update': 'Hi ha una versió nova de Disc Studio.',
  'pwa.reload': 'Actualitza',
  'export.png': 'Generant PNG a {dpi} ppp…',
  'export.pngDone': 'PNG guardat ({w} × {h} px, {dpi} ppp).',
  'export.jpg': 'Generant JPEG a {dpi} ppp…',
  'export.jpgDone': 'JPEG guardat ({w} × {h} px, {dpi} ppp).',
  'export.svgDone': 'SVG guardat. Per a la impremta usa el PDF: els programes de dibuix no lligen bé el text d’este SVG.',
  'export.fail': 'No s’ha pogut exportar: {msg}',
  'calib.done': 'Full de calibratge preparat. Imprimix-lo al 100 % i mesura els regles.',
};

for (const [id, dict] of [['es', es], ['en', en], ['ca', ca]]) Object.assign(dict, shell[id]);

export const DICTS = { es, en, ca };

function detect() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && DICTS[saved]) return saved;
  } catch { /* sin almacenamiento */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language || 'es').toLowerCase();
  if (/^(ca|val)/.test(nav)) return 'ca';
  if (/^en/.test(nav)) return 'en';
  return 'es';
}

let lang = detect();
const listeners = new Set();

export const currentLang = () => lang;

export function t(key, vars) {
  let s = DICTS[lang]?.[key] ?? es[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

// Los textos de los paneles sólo se cargan si hacen falta: pesan más que el resto.
const PANELS = { en: () => import('../shared/i18n/en.js'), ca: () => import('../shared/i18n/ca.js') };
const translators = {};
async function loadPanels(id) {
  if (!PANELS[id] || translators[id]) return;
  try { translators[id] = makeTranslator((await PANELS[id]()).default); } catch (err) { console.warn('sin textos de los paneles', err); }
}
/** Se cumple cuando los textos del idioma de arranque están listos. */
export const langReady = loadPanels(lang);

/** Texto de un panel, escrito en español en el propio código, en el idioma actual. */
export function tr(text) {
  const out = translators[lang]?.(text) ?? text;
  // Los decimales se escriben con coma en el código; en inglés van con punto.
  return lang === 'en' && typeof out === 'string' ? out.replace(/(?<![\d,.])(\d+),(\d{1,2})(?![\d,])/g, '$1.$2') : out;
}

/** Para fechas y números: el idioma en el formato que entiende Intl. */
export const locale = () => ({ es: 'es-ES', en: 'en-GB', ca: 'ca-ES' })[lang];

/** Pone los textos de los elementos con data-i18n* dentro de `root`. */
export function applyI18n(root = document) {
  if (root === document) document.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
}

export async function setLang(id) {
  if (!DICTS[id] || id === lang) return;
  await loadPanels(id);
  lang = id;
  try { localStorage.setItem(KEY, id); } catch { /* sin almacenamiento */ }
  applyI18n();
  for (const fn of listeners) fn(id);
}

export function onLangChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
