// Móvil: con algo elegido en el lienzo (una capa, un sticker o un texto de la
// pegatina), la fila de herramientas deja su sitio a lo que se puede hacer con
// ello. «Editar» abre sus propiedades en la hoja.
import { store } from './store.js';
import { h } from './ui.js';
import { icon } from './icons.js';
import { t, onLangChange } from './i18n.js';
import { isMobile, setTool } from './workspace.js';
import { surface } from './surfaces.js';
import { getSelectedLayers, selectLayer, duplicateLayers, removeLayers, reorderLayer, canGroup, isGrouped, groupLayers, ungroupLayers, setPicking } from './panels/layers.js';
import { canUnite, uniteLayers } from './shape-tools.js';
import { getSelectedSticker, setSelectedSticker, duplicateSticker, removeSticker, moveSticker } from './panels/images.js';
import { getSelectedLabelText, selectText, duplicateText, removeText, moveText } from './panels/label.js';

/** Lo elegido y sus acciones; null si no hay nada. */
function selection() {
  const { kind } = surface();
  if (kind === 'cd' && getSelectedLabelText()) {
    const id = getSelectedLabelText();
    return { copy: () => duplicateText(id), up: () => moveText(id, 1), down: () => moveText(id, -1), del: () => removeText(id), done: () => selectText(null) };
  }
  const ids = getSelectedLayers();
  if (ids.length) {
    // Con varias, en vez del orden (que sigue en «Editar»), lo que se hace con ellas juntas.
    const several = [];
    if (canGroup(ids)) several.push(['layers', 'group', () => { groupLayers(ids); setPicking(false); paintSelectionBar(); }]);
    else if (isGrouped(ids)) several.push(['layers', 'ungroup', () => { ungroupLayers(ids); paintSelectionBar(); }]);
    if (canUnite(ids)) several.push(['shapes', 'unite', () => { setPicking(false); uniteLayers(ids); }]);
    return { several, copy: () => duplicateLayers(ids), up: () => reorderLayer(ids, 'up'), down: () => reorderLayer(ids, 'down'), del: () => removeLayers(ids), done: () => selectLayer(null) };
  }
  const st = getSelectedSticker();
  if (kind !== 'sheet' || !st || !store.state.images.stickers.some((x) => x.id === st)) return null;
  return {
    copy: () => duplicateSticker(st), up: () => moveSticker(st, 1), down: () => moveSticker(st, -1), del: () => removeSticker(st),
    done: () => { setSelectedSticker(null); document.dispatchEvent(new CustomEvent('cdb-deselect')); },
  };
}

export function paintSelectionBar() {
  const bar = document.getElementById('sel-bar');
  const sel = isMobile() ? selection() : null;
  bar.hidden = !sel;
  document.body.classList.toggle('has-sel', !!sel);
  if (!sel) { bar.replaceChildren(); return; }
  const btn = (ic, key, fn, cls = '') => {
    const b = h('button', { type: 'button', class: `rail-btn ${cls}`, 'data-sel': key }, icon(ic, { size: 22 }), h('span', { class: 'rail-text', text: t(`sel.${key}`) }));
    b.addEventListener('click', fn);
    return b;
  };
  bar.replaceChildren(btn('pencil', 'edit', () => setTool('props')), ...(sel.several?.length ? sel.several.map((x) => btn(...x)) : []), btn('copy', 'copy', sel.copy),
    ...(sel.several?.length ? [] : [btn('up', 'up', sel.up), btn('down', 'down', sel.down)]),
    btn('trash', 'del', sel.del, 'danger'), btn('check', 'done', sel.done, 'sel-done'));
}

export function initSelectionBar() { onLangChange(paintSelectionBar); }
