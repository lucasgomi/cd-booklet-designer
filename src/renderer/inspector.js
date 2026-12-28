// Inspector (derecha): propiedades de lo que hay elegido en el lienzo —una
// capa, un sticker o un texto de la pegatina— y, si no hay nada elegido, las
// de la parte que se ve. La segunda ficha es la lista de capas. En el móvil es
// la herramienta «Propiedades».
import { h, button } from './ui.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { store } from './store.js';
import { getTemplate } from '../shared/templates/index.js';
import { surface } from './surfaces.js';
import { isMobile, setTool } from './workspace.js';
import { layerInspector, layerList, inspHead } from './panels/layers.js';
import { stickerSections, setSelectedSticker } from './panels/images.js';
import { templateSections } from './panels/design.js';
import { spineSections } from './panels/booklet.js';
import { labelTextSections, labelTextsSection, labelBackgroundSection, labelRingsSection, labelListSection, selectText } from './panels/label.js';

let tab = 'props';

const block = (x, onClose) => h('div', { class: 'inspector-body' }, inspHead(x.icon, x.title, onClose), ...x.sections, x.actions || null);

function properties() {
  const s = surface();
  if (s.kind === 'cd') {
    const mine = layerInspector();
    if (mine) return mine;
    const text = labelTextSections();
    if (text) return block(text, () => selectText(null));
    return h('div', { class: 'inspector-body insp-label' }, inspHead('disc', 'Pegatina del CD'), labelBackgroundSection(), labelRingsSection(), labelListSection());
  }
  if (s.kind === 'spine') return block({ icon: 'spine', title: 'Lomos de la caja', sections: spineSections() });
  if (s.kind === 'tray') return layerInspector() || block({ icon: 'tray', title: 'Contraportada de la caja', sections: [...spineSections(), ...templateSections()] });
  const layer = layerInspector();
  if (layer) return layer;
  const sticker = stickerSections();
  if (sticker) return block(sticker, () => { setSelectedSticker(null); document.dispatchEvent(new CustomEvent('cdb-deselect')); });
  const tpl = getTemplate(store.state.templateId);
  return h('div', { class: 'inspector-body' },
    h('div', { class: 'insp-head' }, h('span', { class: 'insp-ico' }, icon('template', { size: 18 })), h('span', { class: 'insp-title' }, h('small', { text: 'Plantilla' }), h('b', { text: tpl.name })),
      button('Cambiar', () => setTool('templates'), { class: 'small' })),
    ...templateSections());
}

export function renderInspector(root = document.getElementById('inspector')) {
  if (root.id === 'inspector' && isMobile()) { root.replaceChildren(); return; }
  const old = root.querySelector('.insp-scroll');
  const top = old?.dataset.tab === tab ? old.scrollTop : 0;
  const tabs = h('div', { class: 'insp-tabs', role: 'tablist' }, ...[['props', 'insp.props'], ['layers', 'insp.layers']].map(([id, key]) => {
    const b = h('button', { type: 'button', class: `insp-tab${tab === id ? ' on' : ''}`, role: 'tab', 'aria-selected': String(tab === id), 'data-insp': id, text: t(key) });
    b.addEventListener('click', () => { tab = id; renderInspector(root); root.querySelector(`[data-insp="${id}"]`)?.focus(); });
    return b;
  }));
  const body = h('div', { class: 'insp-scroll', 'data-tab': tab }, tab === 'layers'
    ? h('div', { class: 'inspector-body insp-layers' }, layerList(), surface().kind === 'cd' ? labelTextsSection() : null)
    : properties());
  root.replaceChildren(...(isMobile() ? [body] : [tabs, body]));
  body.scrollTop = top;
}

/** Vuelve a la ficha «Propiedades» (al elegir algo en el lienzo). */
export function showProperties() { tab = 'props'; }
