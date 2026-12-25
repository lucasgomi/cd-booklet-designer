// Visor de diseños del móvil: una plantilla o un estilo por pantalla, en
// grande y con los datos del proyecto; se pasa al siguiente con el dedo. Lo
// usan la galería de plantillas y el explorador de estilos.
import { store } from './store.js';
import { h, button } from './ui.js';
import { icon } from './icons.js';
import { currentStyle } from '../shared/model.js';
import { describeStyle } from '../shared/style-library.js';
import { thumbBox, fillThumb, swatchStrip } from './thumbs.js';
import { pickFace, faceSwitch } from './panels/gallery.js';

let dlg = null;

/**
 * items: [{ tpl, style, name, note, presets?, swatches?, fonts?, current }].
 * isFav/onFav(item), onUse(item, preset|null), onLeave(item) al volver a la lista;
 * parts: { colors, fonts } para aplicar sólo una parte.
 */
export function openDesignViewer({ title, items, index = 0, isFav, onFav, onUse, onLeave, parts }) {
  dlg?.remove();
  let at = Math.max(0, index);
  let compare = false;
  const chosen = new Map(); // posición -> estilo elegido en la tira de abajo
  const styleOf = (i) => (chosen.has(i) ? { ...items[i].tpl.defaults, ...chosen.get(i).style } : items[i].style);

  const count = h('span', { class: 'dv-count' });
  const fav = h('button', { type: 'button', class: 'icon ghost dv-fav' }, icon('heart', { size: 22 }));
  fav.addEventListener('click', () => { onFav(items[at]); paintInfo(); });
  const back = h('button', { type: 'button', class: 'icon ghost', 'aria-label': 'Volver a la lista', title: 'Volver a la lista' }, icon('chevron-left', { size: 24 }));
  back.addEventListener('click', () => dlg.close());
  const slides = items.map((it, i) => h('div', { class: 'dv-slide', role: 'group', 'aria-label': `${it.name}, ${i + 1} de ${items.length}` }));
  const pager = h('div', { class: 'dv-pager', tabindex: 0, 'aria-label': 'Desliza para ver más diseños' }, ...slides);
  const faces = h('div', { class: 'dv-faces' });
  const info = h('div', { class: 'dv-info', 'aria-live': 'polite' });
  const strip = h('div', { class: 'dv-styles', role: 'group', 'aria-label': 'Colores y tipografías' });
  const actions = h('footer', { class: 'dv-actions' });
  const me = h('dialog', { class: 'dv-dlg', 'aria-label': title },
    h('header', { class: 'dv-head' }, back, count, faces, fav), pager, info, strip, actions);
  dlg = me;

  // Sólo están pintados el que se ve y sus vecinos.
  function paintSlides() {
    slides.forEach((slide, i) => {
      const near = Math.abs(i - at) <= 1;
      if (!near) { if (slide.firstChild) slide.replaceChildren(); return; }
      const mine = compare && i === at;
      const tplId = mine ? store.state.templateId : items[i].tpl.id;
      const style = mine ? currentStyle(store.state) : styleOf(i);
      const key = `${tplId}|${pickFace()}|${JSON.stringify(style)}`;
      if (slide.dataset.key === key && slide.firstChild) return;
      slide.dataset.key = key;
      const box = thumbBox(tplId, style, null, pickFace());
      slide.replaceChildren(box);
      fillThumb(box);
    });
  }

  function paintInfo() {
    const it = items[at];
    const on = isFav(it);
    count.textContent = `${at + 1} de ${items.length}`;
    fav.classList.toggle('on', on);
    fav.setAttribute('aria-pressed', String(on));
    fav.setAttribute('aria-label', on ? 'Quitar de favoritos' : 'Añadir a favoritos');
    info.replaceChildren(h('div', { class: 'dv-name' }, h('b', { text: compare ? 'Diseño actual' : it.name }), it.current && !compare ? h('span', { class: 'sx-badge', text: 'Actual' }) : null),
      h('p', { text: compare ? '' : it.note || '' }));
    if (it.swatches) info.append(swatchStrip(it.swatches, 'swatches big'));
  }

  function paintStrip() {
    const it = items[at];
    const list = it.presets || [];
    strip.hidden = list.length < 2;
    const picked = chosen.get(at);
    const nowJson = JSON.stringify(it.style);
    strip.replaceChildren(...(strip.hidden ? [] : list).map((p) => {
      const style = { ...it.tpl.defaults, ...p.style };
      const on = picked ? picked === p : JSON.stringify(style) === nowJson;
      const b = h('button', { type: 'button', class: `dv-style${on ? ' on' : ''}`, 'aria-pressed': String(on) }, swatchStrip(describeStyle(it.tpl, style, p).swatches.slice(0, 4)), h('span', { text: p.name }));
      b.addEventListener('click', () => { chosen.set(at, p); compare = false; const x = strip.scrollLeft; paint(); strip.scrollLeft = x; });
      return b;
    }));
    strip.scrollLeft = 0;
    const first = strip.querySelector('.on');
    if (first && first.offsetLeft + first.offsetWidth > strip.clientWidth) strip.scrollLeft = first.offsetLeft - 16;
  }

  function paintActions() {
    const it = items[at];
    const finish = (fn) => () => { onLeaveSkip = true; dlg.close(); fn(); };
    const cmp = button('Comparar', () => { compare = !compare; paint(); }, { class: `dv-compare${compare ? ' on' : ''}`, title: 'Ver el diseño actual' });
    cmp.setAttribute('aria-pressed', String(compare));
    actions.replaceChildren(
      h('div', { class: 'dv-row' }, cmp, button(title === 'Estilos' ? 'Usar este estilo' : 'Usar esta plantilla', finish(() => onUse(it, chosen.get(at) || null)), { class: 'primary dv-use' })));
    if (parts) {
      const fonts = button('Solo las tipografías', finish(() => parts.fonts(it)));
      fonts.disabled = !it.fonts;
      actions.prepend(h('div', { class: 'dv-row' }, button('Solo los colores', finish(() => parts.colors(it))), fonts));
    }
  }

  const paintFaces = () => faces.replaceChildren(faceSwitch(() => { paintFaces(); paintSlides(); }) || '');
  function paint() { paintSlides(); paintInfo(); paintStrip(); paintActions(); }

  let onLeaveSkip = false;
  const go = (i, smooth = true) => slides[Math.max(0, Math.min(items.length - 1, i))].scrollIntoView({ inline: 'center', block: 'nearest', behavior: smooth ? 'smooth' : 'instant' });
  // Cuál está en el centro: lo dice el propio desplazamiento.
  pager.addEventListener('scroll', () => {
    const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : 1;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(pager.scrollLeft / step)));
    if (i === at) return;
    at = i;
    compare = false;
    paint();
  }, { passive: true });
  dlg.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); go(at + d); }
  });
  me.addEventListener('close', () => { if (!onLeaveSkip) onLeave?.(items[at]); me.remove(); if (dlg === me) dlg = null; });
  document.body.appendChild(dlg);
  dlg.showModal();
  go(at, false);
  paintFaces();
  paint();
}
