// Contenido del panel izquierdo: qué enseña cada herramienta del raíl. Con el
// CD en el lienzo, las herramientas de diseño trabajan sobre la pegatina.
import { h, section, button } from './ui.js';
import { t } from './i18n.js';
import { surface, isCd } from './surfaces.js';
import { renderDiscPanel } from './panels/disc.js';
import { renderTracksPanel } from './panels/tracks.js';
import { renderGalleryPanel } from './panels/gallery.js';
import { renderImagesPanel, addStickers } from './panels/images.js';
import { elementsSection, piecesSection, textSection, renderLayersPanel, layerList } from './panels/layers.js';
import { librarySection } from './panels/library.js';
import { templateControls, decorationToggles, moreFontsSection } from './panels/design.js';
import { myFontsSection } from './my-fonts.js';
import { identitySection } from './panels/identity.js';
import {
  labelPresetsSection, labelBackgroundSection, labelTextsSection, labelListSection, labelRingsSection, labelFontsSection,
} from './panels/label.js';
import { renderInspector } from './inspector.js';

const fields = (title, controls, empty) => section(title, controls.length ? h('div', { class: 'fields' }, ...controls) : h('p', { class: 'muted', text: empty }));

const label = {
  templates: () => [labelPresetsSection()],
  elements: () => [elementsSection(), librarySection(), piecesSection(), labelRingsSection(), labelListSection()],
  images: () => [labelBackgroundSection()],
  text: () => [labelTextsSection()],
  layers: () => [section('Capas', layerList()), labelTextsSection()],
  colors: () => [labelBackgroundSection(), identitySection(() => renderTool())],
  fonts: () => [labelFontsSection()],
};

const booklet = {
  templates: (root) => renderGalleryPanel(root),
  elements: () => [
    elementsSection(),
    librarySection(),
    piecesSection(),
    section('Stickers', h('p', { class: 'help', text: 'Imágenes PNG con transparencia que se colocan libremente sobre el diseño.' }), h('div', { class: 'toolbar' }, button('Añadir stickers…', addStickers, { icon: 'sticker' }))),
    fields('Adornos de la plantilla', decorationToggles(), 'Esta plantilla no tiene adornos independientes.'),
  ],
  images: (root) => renderImagesPanel(root),
  text: () => [textSection(), fields('Textos de la plantilla', templateControls(['text', 'textarea']), 'Esta plantilla solo usa los datos del disco, que se editan en «Proyecto».')],
  layers: (root) => renderLayersPanel(root),
  colors: () => [
    fields('Colores de la plantilla', templateControls(['color']), 'Esta plantilla no tiene colores modificables.'),
    section('', button('Explorar otros colores…', () => import('./style-explorer.js').then((m) => m.openStyleExplorer({ scope: 'tpl' })), { icon: 'palette', class: 'wide-btn' })),
    identitySection(() => renderTool()),
  ],
  fonts: () => [fields('Tipografía de la plantilla', templateControls(['font']), 'Esta plantilla no tiene tipografías modificables.'), myFontsSection(), moreFontsSection()],
};

let tool = 'templates';
let options = {};
const $ = (id) => document.getElementById(id);

/** Pinta la herramienta elegida (sin argumento, vuelve a pintar la que hay). */
export function renderTool(id = tool) {
  const root = $('tool-body');
  const same = id === tool && root.dataset.tool === id && root.dataset.cd === String(isCd());
  const top = same ? root.scrollTop : 0;
  tool = id;
  root.dataset.tool = id;
  root.dataset.cd = String(isCd());
  $('tool-title').textContent = t(`tool.${id}`);
  if (id === 'project') renderDiscPanel(root);
  else if (id === 'tracks') renderTracksPanel(root, options);
  else if (id === 'props') renderInspector(root);
  else {
    const out = (isCd() ? label : booklet)[id](root);
    if (Array.isArray(out)) root.replaceChildren(...out.filter(Boolean));
    if (isCd()) root.prepend(h('p', { class: 'context-note' }, 'Estás diseñando la ', h('b', { text: 'pegatina del CD' }), '. Para el libreto, elige arriba la portada o el interior.'));
    else if (surface().kind === 'spine' && ['elements', 'text', 'layers'].includes(id)) {
      root.prepend(h('p', { class: 'context-note', text: 'Los lomos solo llevan su texto. Lo que añadas irá a la página de la lista.' }));
    }
  }
  root.scrollTop = top;
}

/** opts: { openPaste } (diálogo de pegar la lista de canciones). */
export function initTools(opts) { options = opts; }
