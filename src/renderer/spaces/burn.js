// Espacio «Grabar»: monta el panel de grabación en su propia pantalla.
import { h } from '../ui.js';
import { renderBurnPanel, addBurnDrop } from '../panels/burn.js';
import { homeActions } from './home.js';
import { openHelp } from '../help.js';

export { addBurnDrop };
export function renderBurn(root) {
  if (!root.firstChild) {
    root.append(h('aside', { class: 'burn-side block', id: 'tab-burn' }), h('section', { class: 'burn-stage block', id: 'burn-stage' }));
  }
  renderBurnPanel(root.firstChild, root.lastChild, { showTab: (n) => homeActions().go(n), help: () => openHelp('burn') });
}
