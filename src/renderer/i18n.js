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
  'cmd.open': 'Abrir…',
  'cmd.save': 'Guardar',
  'cmd.save.title': 'Guardar (Ctrl+S)',
  'cmd.saveAs': 'Guardar como…',
  'cmd.undo': 'Deshacer (Ctrl+Z)',
  'cmd.redo': 'Rehacer (Ctrl+Y)',
  'cmd.exportPng': 'Exportar PNG',
  'cmd.exportPdf': 'Exportar PDF',
  'cmd.exportPdfMobile': 'Exportar PDF (imprimir al 100 %)',
  'cmd.exportJpg': 'Exportar JPEG',
  'cmd.exportSvg': 'Exportar SVG',
  'cmd.exportLabels': 'Pegatinas del CD (PDF)',
  'cmd.exportTray': 'Contraportada con lomos (PDF)',
  'cmd.settings': 'Ajustes',
  'cmd.about': 'Acerca de y licencias',
  'cmd.more': 'Más opciones',
  'cmd.windowsApp': 'Aplicación para Windows',
  'cmd.zoomIn': 'Acercar',
  'cmd.zoomOut': 'Alejar',
  'cmd.fit': 'Ajustar',
  'cmd.3d': 'Ver en 3D',
  'cmd.fit.title': 'Ajustar a la ventana',
  'stage.safe': 'Margen de seguridad',
  'stage.grip': 'Altura de las opciones',
  'drop.title': 'Suelta aquí',
  'drop.hint': 'audio → canciones con su duración · imágenes → stickers · .cue → canciones · .cdbook → abrir proyecto',
  'dlg.close': 'Cerrar',
  'save.saved': 'Guardado',
  'save.unsaved': 'Sin guardar',
  'save.saved.title': 'Todos los cambios están guardados en el archivo',
  'save.nobackup': 'No se puede crear la copia automática en este equipo. Guarda el proyecto con frecuencia.',
  'save.backup.title': 'Sin guardar en el archivo. Copia automática en este equipo a las {time}.',
  'save.unsaved.title': 'Hay cambios sin guardar en el archivo. Se conserva una copia automática en este equipo.',
  'status.dpi': '{dpi} ppp',
  'status.dpi.title': 'Resolución de exportación del PNG y del JPEG (se cambia en Ajustes)',
  'status.tracks': '{n} canciones · {total}',
  'status.warnings': '{n} avisos',
  'status.warning1': '1 aviso',
  'status.overCd': 'Más de 80 min',
  'settings.title': 'Ajustes',
  'settings.language': 'Idioma',
  'settings.theme': 'Tema',
  'settings.dpi': 'Resolución al exportar PNG y JPEG',
  'settings.dpiNote': '300 ppp es el valor habitual para imprenta. A 600 ppp, la imagen tiene cuatro veces más píxeles.',
  'settings.jpgQuality': 'Calidad del JPEG',
  'settings.motion': 'Reducir animaciones',
  'settings.motionNote': 'También se reducen automáticamente si el sistema lo indica.',
  'settings.privacy': 'Privacidad',
  'settings.privacyText': 'Disc Studio no tiene cuentas, publicidad ni telemetría. Los proyectos, las imágenes y el audio permanecen en tu equipo. Solo se conecta a Internet para descargar tipografías del catálogo, leer listas de Spotify, Deezer, Tidal o YouTube al pegar un enlace, buscar discos en MusicBrainz al pulsar «Buscar» y comprobar si hay una versión nueva.',
  'settings.updates': 'Actualizaciones',
  'settings.beta': 'Recibir versiones de prueba',
  'settings.betaNote': 'Salen antes y pueden tener fallos. Guarda una copia de tus proyectos antes de activarlo.',
  'settings.betaTitle': 'Versión de prueba',
  'settings.betaWeb': 'Para ver lo nuevo antes de tiempo. Puede tener fallos y guarda sus proyectos aparte: los tuyos no se tocan.',
  'settings.betaOn': 'Estás en la versión de prueba. Los proyectos de aquí no salen en la normal: para pasarlos, guarda el archivo.',
  'settings.betaOpen': 'Abrir la versión de prueba',
  'settings.betaLeave': 'Volver a la versión normal',
  'settings.checkUpdates': 'Buscar actualizaciones',
  'settings.offline': 'Sin conexión',
  'settings.offlineReady': 'Disponible sin conexión.',
  'settings.offlineNo': 'Este navegador no permite el uso sin conexión.',
  'settings.offlinePending': 'Preparando el uso sin conexión…',
  'settings.offlineDesktop': 'La aplicación de escritorio funciona siempre sin conexión.',
  'pwa.update': 'Hay una versión nueva de Disc Studio.',
  'pwa.reload': 'Actualizar',
  'export.png': 'Generando PNG a {dpi} ppp…',
  'export.pngDone': 'PNG guardado ({w} × {h} px, {dpi} ppp).',
  'export.jpg': 'Generando JPEG a {dpi} ppp…',
  'export.jpgDone': 'JPEG guardado ({w} × {h} px, {dpi} ppp).',
  'export.svgDone': 'SVG guardado. Para imprenta, usa el PDF: algunos programas de dibujo no interpretan bien el texto de este SVG.',
  'export.fail': 'No se ha podido exportar. {msg}',
  'calib.done': 'Hoja de calibración generada. Imprímela al 100 % y mide las dos reglas.',
};

const en = {
  'app.untitled': 'Untitled',
  'cmd.new': 'New',
  'cmd.newProject': 'New project',
  'cmd.home': 'Projects',
  'cmd.styles': 'Styles',
  'cmd.styles.title': 'Browse all styles',
  'cmd.home.title': 'Recent projects and versions',
  'cmd.open': 'Open…',
  'cmd.save': 'Save',
  'cmd.save.title': 'Save (Ctrl+S)',
  'cmd.saveAs': 'Save as…',
  'cmd.undo': 'Undo (Ctrl+Z)',
  'cmd.redo': 'Redo (Ctrl+Y)',
  'cmd.exportPng': 'Export PNG',
  'cmd.exportPdf': 'Export PDF',
  'cmd.exportPdfMobile': 'Export PDF (print at 100%)',
  'cmd.exportJpg': 'Export JPEG',
  'cmd.exportSvg': 'Export SVG',
  'cmd.exportLabels': 'Disc labels (PDF)',
  'cmd.exportTray': 'Back inlay with spines (PDF)',
  'cmd.settings': 'Settings',
  'cmd.about': 'About and licences',
  'cmd.more': 'More options',
  'cmd.windowsApp': 'Windows app',
  'cmd.zoomIn': 'Zoom in',
  'cmd.zoomOut': 'Zoom out',
  'cmd.fit': 'Fit',
  'cmd.3d': 'View in 3D',
  'cmd.fit.title': 'Fit to window',
  'stage.safe': 'Safety margin',
  'stage.grip': 'Options height',
  'drop.title': 'Drop here',
  'drop.hint': 'audio → songs with their length · images → stickers · .cue → songs · .cdbook → open project',
  'dlg.close': 'Close',
  'save.saved': 'Saved',
  'save.unsaved': 'Unsaved',
  'save.saved.title': 'All changes are saved to the file',
  'save.nobackup': 'The automatic backup cannot be created on this computer. Save the project often.',
  'save.backup.title': 'Not saved to the file. Automatic backup on this computer at {time}.',
  'save.unsaved.title': 'There are changes not saved to the file. An automatic backup is kept on this computer.',
  'status.dpi': '{dpi} dpi',
  'status.dpi.title': 'Export resolution for PNG and JPEG (change it in Settings)',
  'status.tracks': '{n} songs · {total}',
  'status.warnings': '{n} warnings',
  'status.warning1': '1 warning',
  'status.overCd': 'Over 80 min',
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.theme': 'Theme',
  'settings.dpi': 'Resolution for PNG and JPEG exports',
  'settings.dpiNote': '300 dpi is the usual value for printing. At 600 dpi, the image has four times as many pixels.',
  'settings.jpgQuality': 'JPEG quality',
  'settings.motion': 'Reduce motion',
  'settings.motionNote': 'Also reduced automatically if the system requests it.',
  'settings.privacy': 'Privacy',
  'settings.privacyText': 'Disc Studio has no accounts, ads or telemetry. Projects, images and audio stay on your computer. It only connects to the Internet to download fonts from the catalogue, read Spotify, Deezer, Tidal or YouTube playlists when you paste a link, search for discs on MusicBrainz when you press “Search” and check for a new version.',
  'settings.updates': 'Updates',
  'settings.beta': 'Get test versions',
  'settings.betaNote': 'They come out earlier and may have bugs. Save a copy of your projects before turning this on.',
  'settings.betaTitle': 'Test version',
  'settings.betaWeb': 'See what’s new early. It may have bugs and keeps its projects separately: yours are not touched.',
  'settings.betaOn': 'You are in the test version. Projects made here do not appear in the regular one: to move them, save the file.',
  'settings.betaOpen': 'Open the test version',
  'settings.betaLeave': 'Back to the regular version',
  'settings.checkUpdates': 'Check for updates',
  'settings.offline': 'Offline',
  'settings.offlineReady': 'Available offline.',
  'settings.offlineNo': 'This browser does not allow offline use.',
  'settings.offlinePending': 'Getting ready for offline use…',
  'settings.offlineDesktop': 'The desktop app always works offline.',
  'pwa.update': 'A new version of Disc Studio is available.',
  'pwa.reload': 'Update',
  'export.png': 'Creating PNG at {dpi} dpi…',
  'export.pngDone': 'PNG saved ({w} × {h} px, {dpi} dpi).',
  'export.jpg': 'Creating JPEG at {dpi} dpi…',
  'export.jpgDone': 'JPEG saved ({w} × {h} px, {dpi} dpi).',
  'export.svgDone': 'SVG saved. For printing, use the PDF: some drawing programs do not interpret the text in this SVG correctly.',
  'export.fail': 'Could not export. {msg}',
  'calib.done': 'Calibration sheet created. Print it at 100% and measure both rulers.',
};

const ca = {
  'status.dpi': '{dpi} ppp',
  'status.dpi.title': 'Resolució d’exportació del PNG i del JPEG (es canvia en Ajustos)',
  'app.untitled': 'Sense títol',
  'cmd.new': 'Nou',
  'cmd.newProject': 'Projecte nou',
  'cmd.home': 'Projectes',
  'cmd.styles': 'Estils',
  'cmd.styles.title': 'Explorar tots els estils',
  'cmd.home.title': 'Projectes recents i versions',
  'cmd.open': 'Obrir…',
  'cmd.save': 'Guardar',
  'cmd.save.title': 'Guardar (Ctrl+S)',
  'cmd.saveAs': 'Guardar com a…',
  'cmd.undo': 'Desfer (Ctrl+Z)',
  'cmd.redo': 'Refer (Ctrl+Y)',
  'cmd.exportPng': 'Exportar PNG',
  'cmd.exportPdf': 'Exportar PDF',
  'cmd.exportPdfMobile': 'Exportar PDF (imprimir al 100 %)',
  'cmd.exportJpg': 'Exportar JPEG',
  'cmd.exportSvg': 'Exportar SVG',
  'cmd.exportLabels': 'Etiquetes del CD (PDF)',
  'cmd.exportTray': 'Contraportada amb lloms (PDF)',
  'cmd.settings': 'Ajustos',
  'cmd.about': 'Quant a i llicències',
  'cmd.more': 'Més opcions',
  'cmd.windowsApp': 'Aplicació per a Windows',
  'cmd.zoomIn': 'Acostar',
  'cmd.zoomOut': 'Allunyar',
  'cmd.fit': 'Ajustar',
  'cmd.3d': 'Veure en 3D',
  'cmd.fit.title': 'Ajustar a la finestra',
  'stage.safe': 'Marge de seguretat',
  'stage.grip': 'Alçària de les opcions',
  'drop.title': 'Solta ací',
  'drop.hint': 'àudio → cançons amb la seua durada · imatges → stickers · .cue → cançons · .cdbook → obrir projecte',
  'dlg.close': 'Tancar',
  'save.saved': 'Guardat',
  'save.unsaved': 'Sense guardar',
  'save.saved.title': 'Tots els canvis estan guardats en el fitxer',
  'save.nobackup': 'No es pot crear la còpia automàtica en este equip. Guarda el projecte amb freqüència.',
  'save.backup.title': 'Sense guardar en el fitxer. Còpia automàtica en este equip a les {time}.',
  'save.unsaved.title': 'Hi ha canvis sense guardar en el fitxer. Es conserva una còpia automàtica en este equip.',
  'status.tracks': '{n} cançons · {total}',
  'status.warnings': '{n} avisos',
  'status.warning1': '1 avís',
  'status.overCd': 'Més de 80 min',
  'settings.title': 'Ajustos',
  'settings.language': 'Idioma',
  'settings.theme': 'Tema',
  'settings.dpi': 'Resolució en exportar PNG i JPEG',
  'settings.dpiNote': '300 ppp és el valor habitual per a impremta. A 600 ppp, la imatge té quatre vegades més píxels.',
  'settings.jpgQuality': 'Qualitat del JPEG',
  'settings.motion': 'Reduir les animacions',
  'settings.motionNote': 'També es reduïxen automàticament si el sistema ho indica.',
  'settings.privacy': 'Privacitat',
  'settings.privacyText': 'Disc Studio no té comptes, publicitat ni telemetria. Els projectes, les imatges i l’àudio es queden en el teu equip. Només es connecta a Internet per a descarregar tipografies del catàleg, llegir llistes de Spotify, Deezer, Tidal o YouTube en apegar un enllaç, buscar discos en MusicBrainz en prémer «Buscar» i comprovar si hi ha una versió nova.',
  'settings.updates': 'Actualitzacions',
  'settings.beta': 'Rebre versions de prova',
  'settings.betaNote': 'Ixen abans i poden tindre errors. Guarda una còpia dels teus projectes abans d’activar-ho.',
  'settings.betaTitle': 'Versió de prova',
  'settings.betaWeb': 'Per a vore les novetats abans d’hora. Pot tindre errors i guarda els projectes a banda: els teus no es toquen.',
  'settings.betaOn': 'Estàs en la versió de prova. Els projectes d’ací no apareixen en la normal: per a passar-los, guarda el fitxer.',
  'settings.betaOpen': 'Obrir la versió de prova',
  'settings.betaLeave': 'Tornar a la versió normal',
  'settings.checkUpdates': 'Buscar actualitzacions',
  'settings.offline': 'Sense connexió',
  'settings.offlineReady': 'Disponible sense connexió.',
  'settings.offlineNo': 'Este navegador no permet l’ús sense connexió.',
  'settings.offlinePending': 'Preparant l’ús sense connexió…',
  'settings.offlineDesktop': 'L’aplicació d’escriptori funciona sempre sense connexió.',
  'pwa.update': 'Hi ha una versió nova de Disc Studio.',
  'pwa.reload': 'Actualitzar',
  'export.png': 'Generant PNG a {dpi} ppp…',
  'export.pngDone': 'PNG guardat ({w} × {h} px, {dpi} ppp).',
  'export.jpg': 'Generant JPEG a {dpi} ppp…',
  'export.jpgDone': 'JPEG guardat ({w} × {h} px, {dpi} ppp).',
  'export.svgDone': 'SVG guardat. Per a impremta, usa el PDF: alguns programes de dibuix no interpreten bé el text d’este SVG.',
  'export.fail': 'No s’ha pogut exportar. {msg}',
  'calib.done': 'Full de calibratge generat. Imprimix-lo al 100 % i mesura les dos regles.',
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
/** «100 %» en castellano y valenciano; «100%» en inglés. */
export const percent = (n) => `${typeof n === 'number' ? n.toLocaleString(locale(), { maximumFractionDigits: 2 }) : n}${lang === 'en' ? '' : ' '}%`;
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
