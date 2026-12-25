// Ayuda por herramienta (panel lateral) y bienvenida de la primera vez. Todo
// texto corto: qué hace, cómo se usa y con qué teclas.
import { h, button } from './ui.js';
import { icon } from './icons.js';
import { currentTool, setWorkspace, isMobile } from './workspace.js';
import { isCd } from './surfaces.js';
import { artSlot } from './art.js';
import { getPref, setPref } from './prefs.js';

const HELP = {
  project: ['Proyecto', ['Los datos del disco se utilizan a la vez en el libreto, los lomos y la pegatina.', 'El interruptor de cada campo lo muestra o lo oculta en el diseño.', 'En «Caja y libreto» se elige si el disco lleva contraportada con lomos, portada o más páginas.']],
  tracks: ['Canciones', ['Escribe las canciones, pega una lista («Título – 3:45» en cada línea) o impórtalas de Spotify, MusicBrainz, una hoja .cue o tus archivos de audio.', 'Si un título no cabe, escribe debajo una versión abreviada: solo se usa en el diseño y el título completo se conserva en la lista.', 'Arrastra una canción por su tirador para cambiar el orden.']],
  templates: ['Plantillas', ['Las miniaturas se generan con tus canciones y tus fotos.', 'Cada plantilla conserva sus ajustes al cambiar a otra.', 'Los estilos de la plantilla aparecen bajo el buscador. Ctrl+E abre el explorador con todos los estilos.']],
  elements: ['Elementos', ['Formas, líneas y códigos QR que se superponen a la plantilla.', 'Cada elemento queda seleccionado al añadirlo: muévelo en el lienzo o modifícalo en «Propiedades».', 'Aquí también se muestran u ocultan los adornos de la plantilla.']],
  images: ['Imágenes', ['Portada, fondo de la plantilla, fotos para los collages y stickers.', 'Para imprimir la portada con nitidez se necesitan unos 1.400 × 1.400 píxeles.']],
  text: ['Texto', ['Añade textos independientes de la plantilla. Los que contienen {artista} o {titulo} se actualizan con los datos del disco.', 'Haz doble clic en un texto del lienzo para editarlo.']],
  layers: ['Capas', ['Orden de los elementos añadidos: el primero de la lista queda delante.', 'El ojo oculta la capa; el candado impide moverla por error.', 'Mantén Mayús o Ctrl para seleccionar varias capas y alinearlas.']],
  colors: ['Colores', ['Colores de la plantilla y, si hay portada o fotos, combinaciones extraídas de ellas.', 'Se muestra un aviso cuando un texto tiene poco contraste con su fondo.']],
  fonts: ['Tipografías', ['Selecciona una tipografía para abrir el catálogo, con filtros y vista previa.', 'También puedes añadir tipografías desde un archivo; se guardan dentro del proyecto.']],
  props: ['Propiedades', ['Ajustes del elemento seleccionado. Sin selección, se muestran los de la plantilla.']],
  home: ['Inicio', ['Contiene los proyectos recientes y sus versiones anteriores.', 'Se guardan automáticamente en este equipo. Para usarlos en otro, utiliza «Guardar».']],
  print: ['Imprimir', ['Elige qué imprimir y comprueba su posición en el papel, a escala.', 'En «Carátulas» se elige qué piezas comparten hoja: portada e interior, o portada y contraportada.', 'Pegatinas: la primera vez, la prueba de orientación determina cómo colocar la hoja sin gastar ninguna pegatina.', 'Las hojas empezadas llevan impreso un código: escríbelo para recuperar qué pegatinas quedan libres.', 'Imprime siempre al 100 % («tamaño real»).']],
  burn: ['Grabar', ['Arrastra canciones o carpetas. Si no caben en un CD, se reparten en varios.', 'En Windows la grabación se realiza desde la aplicación. En la web se preparan los archivos para otro programa de grabación.']],
};
// Lo que en el móvil se hace de otra manera.
const TOUCH = {
  templates: ['Toca una plantilla para ampliarla y desliza para ver las demás.', 'Debajo aparecen sus estilos: puedes probarlos antes de usarla.', 'Cada plantilla conserva sus ajustes al cambiar a otra.'],
  text: ['Añade textos independientes de la plantilla. Los que contienen {artista} o {titulo} se actualizan con los datos del disco.', 'Toca un texto del lienzo y después «Editar» para modificarlo.'],
  elements: ['Formas, líneas y códigos QR que se superponen a la plantilla.', 'Cada elemento queda seleccionado al añadirlo: arrástralo para moverlo o toca «Editar».', 'Aquí también se muestran u ocultan los adornos de la plantilla.'],
  layers: ['Orden de los elementos añadidos: el primero de la lista queda delante.', 'El ojo oculta la capa; el candado impide moverla por error.'],
};
const CANVAS = [['Mover la vista', 'Espacio + arrastrar'], ['Acercar o alejar', 'Ctrl + rueda'], ['Mover la selección', 'Flechas (Mayús, mayor paso)'], ['Mover sin ajuste automático', 'Alt al arrastrar'], ['Borrar', 'Supr'], ['Duplicar', 'Ctrl + D'], ['Añadir una guía', 'Arrastra desde la regla']];

let dlg = null;
/** Abre la ayuda de una herramienta o espacio (sin argumento, de la herramienta abierta). */
export function openHelp(id = null) {
  const key = id || currentTool();
  const [title, all] = HELP[key] || HELP.templates;
  const items = (isMobile() && TOUCH[key]) || all;
  dlg?.remove();
  const inDesign = !id;
  dlg = h('dialog', { class: 'help-dlg', 'aria-labelledby': 'help-title' },
    h('header', {}, icon('help', { size: 22 }), h('h2', { id: 'help-title', text: title }), button('✕', () => dlg.close(), { class: 'icon ghost', title: 'Cerrar' })),
    h('div', { class: 'help-body' },
      h('ul', {}, ...items.map((x) => h('li', { text: x }))),
      inDesign && isCd() ? h('p', { class: 'context-note', text: 'En la parte «CD», estas herramientas modifican la pegatina. Los textos en curva giran al arrastrarlos alrededor del disco.' }) : null,
      inDesign && isMobile() ? h('p', { class: 'help', text: 'En el lienzo, separa dos dedos para ampliar y arrastra para desplazar la vista.' }) : null,
      inDesign ? h('div', { class: 'desk-only' }, h('h3', { text: 'En el lienzo' }), h('dl', { class: 'help-keys' }, ...CANVAS.flatMap(([a, b]) => [h('dt', { text: a }), h('dd', { text: b })]))) : null,
      h('p', { class: 'help' }, h('a', { href: 'https://github.com/lucasgomi/cd-booklet-designer/blob/main/docs/manual.md', target: '_blank', rel: 'noopener', text: 'Manual completo' }), ' · ', h('a', { href: 'https://github.com/lucasgomi/cd-booklet-designer/blob/main/docs/problemas.md', target: '_blank', rel: 'noopener', text: 'Problemas frecuentes' }))),
    h('footer', { class: 'dialog-actions' }, button('Ver la introducción', () => { dlg.close(); openWelcome(); }), button('Cerrar', () => dlg.close(), { class: 'primary' })));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
}

const INTRO = [
  ['folder', 'Crea el proyecto', 'Elige el formato, la caja y el nombre. El proyecto se guarda automáticamente en tu equipo.'],
  ['tracks', 'Añade las canciones', 'Pégalas, impórtalas de una lista o extráelas de tus archivos de audio.'],
  ['template', 'Elige una plantilla', 'Todas se muestran con los datos de tu disco.'],
  ['brush', 'Personaliza el diseño', 'Cambia colores, tipografías y fotos, y añade otros elementos.'],
  ['print', 'Imprime', 'A tamaño real, con instrucciones para colocar la hoja.'],
  ['burn', 'Prepara el CD', 'Reparte y convierte las canciones y, en Windows, graba el disco.'],
];

export function openWelcome() {
  dlg?.remove();
  const go = (fn) => () => { dlg.close(); fn?.(); };
  dlg = h('dialog', { class: 'welcome', 'aria-labelledby': 'wl-title' },
    artSlot('onb.welcome', { cls: 'welcome-art', fallback: icon('disc', { size: 96 }) }),
    h('div', { class: 'welcome-body' },
      h('h2', { id: 'wl-title', text: 'Del diseño a la caja' }),
      h('ol', {}, ...INTRO.map(([ic, title, text]) => h('li', {}, icon(ic, { size: 20 }), h('span', {}, h('b', { text: title }), h('small', { text }))))),
      h('div', { class: 'dialog-actions' },
        button('Ver el ejemplo', go()),
        button('Crear un proyecto', go(async () => { setWorkspace('home'); (await import('./wizard.js')).openWizard(); }), { class: 'primary' }))));
  dlg.addEventListener('close', () => setPref('welcomed', true));
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.scrollTop = 0; // el foco va a los botones, que están abajo: que no se pierda el principio
}

/** La primera vez que se abre la app, y nunca más. */
export function maybeWelcome() { if (!getPref('welcomed')) openWelcome(); }
document.addEventListener('click', (e) => { if (e.target.closest('#tool-help')) openHelp(); });
