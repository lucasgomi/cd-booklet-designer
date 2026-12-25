// Ayuda por herramienta (panel lateral) y bienvenida de la primera vez. Todo
// texto corto: qué hace, cómo se usa y con qué teclas.
import { h, button } from './ui.js';
import { icon } from './icons.js';
import { currentTool, setWorkspace, isMobile } from './workspace.js';
import { isCd } from './surfaces.js';
import { artSlot } from './art.js';
import { getPref, setPref } from './prefs.js';

const HELP = {
  project: ['Proyecto', ['Los datos del disco: se usan en el librito, los lomos y la pegatina a la vez.', 'El interruptor de cada campo lo enseña o lo esconde en el diseño.', 'En «Caja y librito» eliges si hay trasera con lomos, portada o más páginas.']],
  tracks: ['Canciones', ['Escríbelas, pega una lista entera («Título – 3:45» por línea) o tráelas de Spotify, MusicBrainz, un .cue o tus audios.', 'Si un título no cabe, ponle una versión abreviada debajo: en la lista de verdad sigue el entero.', 'Arrastra los puntos para cambiar el orden.']],
  templates: ['Plantillas', ['Las miniaturas son de verdad: llevan tus canciones y tus fotos.', 'Cada plantilla recuerda sus ajustes: puedes ir y volver sin perder nada.', 'Debajo del buscador están los estilos de la elegida; con Ctrl+E se abren todos en grande.']],
  elements: ['Elementos', ['Formas, líneas y códigos QR que van encima de la plantilla.', 'Al añadir uno queda elegido: muévelo en el lienzo o cámbialo en «Propiedades».', 'Los adornos propios de la plantilla se quitan y se ponen aquí.']],
  images: ['Imágenes', ['Portada, fondo de la plantilla, fotos para los collages y stickers.', 'Para imprimir bien, una portada necesita unos 1.400 × 1.400 píxeles.']],
  text: ['Texto', ['Añade textos sueltos. Los que llevan {artista} o {titulo} cambian solos con los datos del disco.', 'Doble clic sobre un texto del lienzo para escribir.']],
  layers: ['Capas', ['El orden de lo que has añadido: arriba, lo que va delante.', 'El ojo esconde; el candado evita moverlo sin querer.', 'Con Mayús o Ctrl eliges varias para alinearlas.']],
  colors: ['Colores', ['Los colores de la plantilla y, si hay portada o fotos, combinaciones sacadas de ellas.', 'Se avisa cuando un texto contrasta poco con su fondo.']],
  fonts: ['Tipografías', ['Pulsa una letra para abrir el catálogo, con filtros y vista previa.', 'Puedes añadir las tuyas desde un archivo; viajan dentro del proyecto.']],
  props: ['Propiedades', ['Lo que se puede cambiar de lo que tienes elegido. Sin nada elegido, los ajustes de la plantilla.']],
  home: ['Inicio', ['Aquí están tus proyectos recientes con sus versiones anteriores.', 'Se guardan solos en este equipo. Para llevártelos, usa «Guardar».']],
  print: ['Imprimir', ['Elige qué imprimir y míralo colocado en el papel, a escala.', 'En «Carátulas» eliges qué va junto en el mismo folio: portada e interior, o portada y trasera.', 'Pegatinas: la primera vez, la prueba de las X averigua cómo se mete la hoja, sin gastar ninguna.', 'En una hoja empezada sale impreso un código: escríbelo y la app sabrá qué pegatinas le quedan.', 'Imprime siempre al 100 % o «tamaño real».']],
  burn: ['Grabar', ['Arrastra tus canciones o carpetas. La app las reparte en CDs si no caben en uno.', 'En Windows se graba desde aquí. En la web se preparan los archivos para el programa de grabación.']],
};
// Lo que en el móvil se hace de otra manera.
const TOUCH = {
  templates: ['Toca una para verla en grande y pasa a las demás con el dedo.', 'Debajo salen sus colores y letras: pruébalos ahí mismo antes de usarla.', 'Cada plantilla recuerda sus ajustes: puedes ir y volver sin perder nada.'],
  text: ['Añade textos sueltos. Los que llevan {artista} o {titulo} cambian solos con los datos del disco.', 'Toca un texto del lienzo y luego «Editar» para cambiarlo.'],
  elements: ['Formas, líneas y códigos QR que van encima de la plantilla.', 'Al añadir uno queda elegido: muévelo con el dedo o toca «Editar».', 'Los adornos propios de la plantilla se quitan y se ponen aquí.'],
  layers: ['El orden de lo que has añadido: arriba, lo que va delante.', 'El ojo esconde; el candado evita moverlo sin querer.'],
};
const CANVAS = [['Mover la vista', 'Espacio + arrastrar'], ['Acercar o alejar', 'Ctrl + rueda'], ['Mover lo elegido', 'Flechas (Mayús, más)'], ['Mover sin imanes', 'Alt al arrastrar'], ['Borrar', 'Supr'], ['Duplicar', 'Ctrl + D'], ['Poner una guía', 'Arrastra desde la regla']];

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
      inDesign && isCd() ? h('p', { class: 'context-note', text: 'Con el CD a la vista, estas herramientas cambian la pegatina. Los textos en curva giran al arrastrarlos alrededor del disco.' }) : null,
      inDesign && isMobile() ? h('p', { class: 'help', text: 'En el lienzo, separa dos dedos para acercarte y arrastra para moverte.' }) : null,
      inDesign ? h('div', { class: 'desk-only' }, h('h3', { text: 'En el lienzo' }), h('dl', { class: 'help-keys' }, ...CANVAS.flatMap(([a, b]) => [h('dt', { text: a }), h('dd', { text: b })]))) : null,
      h('p', { class: 'help' }, h('a', { href: 'https://github.com/lucasgomi/cd-booklet-designer/blob/main/docs/manual.md', target: '_blank', rel: 'noopener', text: 'Manual completo' }), ' · ', h('a', { href: 'https://github.com/lucasgomi/cd-booklet-designer/blob/main/docs/problemas.md', target: '_blank', rel: 'noopener', text: 'Problemas frecuentes' }))),
    h('footer', { class: 'dialog-actions' }, button('Ver la introducción', () => { dlg.close(); openWelcome(); }), button('Cerrar', () => dlg.close(), { class: 'primary' })));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
}

const INTRO = [
  ['folder', 'Crea el proyecto', 'Formato, caja y nombre. Se guarda solo en tu equipo.'],
  ['tracks', 'Trae las canciones', 'Pégalas, impórtalas de una lista o léelas de tus audios.'],
  ['template', 'Elige una plantilla', 'Todas se ven ya con tus datos.'],
  ['brush', 'Hazla tuya', 'Colores, letras, fotos y todo lo que quieras poner encima.'],
  ['print', 'Imprime', 'A tamaño real y con ayuda para meter bien la hoja.'],
  ['burn', 'Prepara el CD', 'La app reparte, convierte y, en Windows, graba.'],
];

export function openWelcome() {
  dlg?.remove();
  const go = (fn) => () => { dlg.close(); fn?.(); };
  dlg = h('dialog', { class: 'welcome', 'aria-labelledby': 'wl-title' },
    artSlot('onb.welcome', { cls: 'welcome-art', fallback: icon('disc', { size: 96 }) }),
    h('div', { class: 'welcome-body' },
      h('h2', { id: 'wl-title', text: 'De las canciones a la caja' }),
      h('ol', {}, ...INTRO.map(([ic, title, text]) => h('li', {}, icon(ic, { size: 20 }), h('span', {}, h('b', { text: title }), h('small', { text }))))),
      h('div', { class: 'dialog-actions' },
        button('Curiosear el ejemplo', go()),
        button('Crear mi primer disco', go(async () => { setWorkspace('home'); (await import('./wizard.js')).openWizard(); }), { class: 'primary' }))));
  dlg.addEventListener('close', () => setPref('welcomed', true));
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.scrollTop = 0; // el foco va a los botones, que están abajo: que no se pierda el principio
}

/** La primera vez que se abre la app, y nunca más. */
export function maybeWelcome() { if (!getPref('welcomed')) openWelcome(); }
document.addEventListener('click', (e) => { if (e.target.closest('#tool-help')) openHelp(); });
