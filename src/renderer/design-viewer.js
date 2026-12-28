// Visor de diseños del móvil: una plantilla (o un estilo) a pantalla completa y con
// los datos del proyecto. Con el dedo se pasa por sus piezas: portada, lista,
// contraportada y CD. Debajo, sus estilos; con las flechas de arriba, la plantilla
// anterior y la siguiente. Lo usan la galería y el explorador de estilos.
import { store } from './store.js';
import { h, button } from './ui.js';
import { icon } from './icons.js';
import { currentStyle } from '../shared/model.js';
import { thumbBox, fillThumb, styleStrip } from './thumbs.js';
import { pickFace, hasCover } from './panels/gallery.js';

let dlg = null;

/**
 * items: [{ tpl, style, name, note, presets?, preset?, fonts?, current }].
 * isFav/onFav(item, estilo), onUse(item, estilo | null, pieza), onLeave(item) al volver a
 * la lista; parts: { colors, fonts }(item, estilo) para aplicar sólo una parte.
 * `estilo` es el elegido en la tira de abajo, si se ha tocado alguno.
 */
export function openDesignViewer({ title, items, index = 0, isFav, onFav, onUse, onLeave, parts }) {
  dlg?.remove();
  let at = Math.max(0, index);
  let compare = false;
  const chosen = new Map(); // posición -> estilo elegido en la tira de abajo
  const picked = () => chosen.get(at) || null;
  const styleNow = () => (picked() ? { ...items[at].tpl.defaults, ...picked().style } : items[at].style);
  const PIECES = [['cover', 'Portada'], ['', 'Lista'], ['tray', 'Contraportada'], ['disc', 'CD']];
  let piece = Math.max(0, PIECES.findIndex(([id]) => id === (hasCover() ? pickFace() : '')));

  const ico = (name, label, fn, cls = '') => {
    const b = h('button', { type: 'button', class: `icon ghost ${cls}`, 'aria-label': label, title: label }, icon(name, { size: 24 }));
    b.addEventListener('click', fn);
    return b;
  };
  const move = (d) => () => { at = (at + d + items.length) % items.length; compare = false; paint(); };
  const prev = ico('chevron-left', 'Diseño anterior', move(-1), 'dv-prev');
  const next = ico('chevron-right', 'Diseño siguiente', move(1), 'dv-next');
  prev.hidden = next.hidden = items.length < 2;
  const fav = ico('heart', 'Añadir a favoritos', () => { onFav(items[at], picked()); paintInfo(); }, 'dv-fav');
  const name = h('div', { class: 'dv-name', 'aria-live': 'polite' });
  const slides = PIECES.map(([id, text]) => h('div', { class: `dv-slide dv-${id || 'list'}`, role: 'group', 'aria-label': text }));
  const pager = h('div', { class: 'dv-pager', tabindex: 0, 'aria-label': 'Desliza para ver las piezas del diseño' }, ...slides);
  const tabs = h('div', { class: 'dv-tabs seg face-switch', role: 'group', 'aria-label': 'Pieza' }, ...PIECES.map(([, text], i) => {
    const b = h('button', { type: 'button', class: 'seg-btn', text });
    b.addEventListener('click', () => go(i));
    return b;
  }));
  const note = h('p', { class: 'dv-note' });
  const strip = h('div', { class: 'dv-strip' });
  const actions = h('footer', { class: 'dv-actions' });
  const me = h('dialog', { class: 'dv-dlg', 'aria-label': title },
    h('header', { class: 'dv-head' }, ico('x', 'Volver a la lista', () => dlg.close(), 'dv-back'), prev, name, next, fav), pager, tabs, note, strip, actions);
  dlg = me;

  // Primero la pieza que se ve; las otras, cuando el teléfono tenga un rato.
  let turn = 0;
  function paintSlides() {
    const tplId = compare ? store.state.templateId : items[at].tpl.id;
    const style = compare ? currentStyle(store.state) : styleNow();
    const key = `${tplId}|${JSON.stringify(style)}`;
    const mine = ++turn;
    const fill = (i) => {
      const slide = slides[i];
      if (!slide || mine !== turn || !slide.isConnected || slide.dataset.key === key) return;
      slide.dataset.key = key;
      const box = thumbBox(tplId, style, null, PIECES[i][0]);
      slide.replaceChildren(box);
      fillThumb(box);
    };
    fill(piece);
    PIECES.map((_, i) => i).filter((i) => i !== piece).sort((a, b) => Math.abs(a - piece) - Math.abs(b - piece))
      .forEach((i, n) => setTimeout(() => fill(i), 60 * (n + 1)));
  }

  function paintInfo() {
    const it = items[at];
    const on = isFav(it, picked());
    fav.classList.toggle('on', on);
    fav.setAttribute('aria-pressed', String(on));
    fav.setAttribute('aria-label', on ? 'Quitar de favoritos' : 'Añadir a favoritos');
    const label = it.preset ? h('b', { text: (picked() || it.preset).name, 'data-raw': '' }) : h('b', { text: it.name });
    name.replaceChildren(compare ? h('b', { text: 'Diseño actual' }) : label,
      it.current && !compare && !picked() ? h('span', { class: 'sx-badge', text: 'Actual' }) : h('small', { text: compare ? '' : it.preset ? it.tpl.name : `${at + 1} de ${items.length}` }));
    note.textContent = it.preset ? '' : it.note || '';
    note.hidden = !note.textContent;
    [...tabs.children].forEach((b, i) => { b.classList.toggle('on', i === piece); b.setAttribute('aria-pressed', String(i === piece)); });
  }

  function paintStrip() {
    const it = items[at];
    const nowJson = JSON.stringify(it.style);
    const isOn = (p) => (picked() ? picked() === p : JSON.stringify({ ...it.tpl.defaults, ...p.style }) === nowJson);
    strip.hidden = (it.presets || []).length < 2;
    const same = strip.dataset.tpl === it.tpl.id;
    const x = same ? strip.firstChild?.scrollLeft : null;
    const y = same ? strip.scrollTop : null; // tumbado, los estilos van en cuadrícula
    strip.dataset.tpl = it.tpl.id;
    strip.replaceChildren(strip.hidden ? '' : styleStrip(it.tpl, isOn, (p) => { chosen.set(at, p); compare = false; paint(); }));
    const row = strip.firstElementChild;
    const first = row?.querySelector('.on');
    if (row) row.scrollLeft = x ?? (first && first.offsetLeft + first.offsetWidth > row.clientWidth ? first.offsetLeft - 16 : 0);
    strip.scrollTop = y ?? (first && first.offsetTop - strip.offsetTop + first.offsetHeight > strip.clientHeight ? first.offsetTop - strip.offsetTop - 12 : 0);
  }

  function paintActions() {
    const it = items[at];
    const finish = (fn) => () => { skipLeave = true; dlg.close(); fn(); };
    const cmp = button('Comparar', () => { compare = !compare; paint(); }, { icon: 'eye', class: `dv-compare${compare ? ' on' : ''}`, title: 'Ver el diseño actual' });
    cmp.setAttribute('aria-pressed', String(compare));
    actions.replaceChildren(
      h('div', { class: 'dv-row' }, cmp, button(title === 'Estilos' ? 'Usar este estilo' : 'Usar esta plantilla', finish(() => onUse(it, picked(), PIECES[piece][0])), { class: 'primary dv-use' })));
    if (parts) {
      const fonts = button('Solo las tipografías', finish(() => parts.fonts(it, picked())));
      fonts.disabled = !it.fonts && !picked();
      actions.prepend(h('div', { class: 'dv-row' }, button('Solo los colores', finish(() => parts.colors(it, picked()))), fonts));
    }
  }

  function paint() { paintSlides(); paintInfo(); paintStrip(); paintActions(); }

  let skipLeave = false;
  const go = (i, smooth = true) => slides[Math.max(0, Math.min(slides.length - 1, i))].scrollIntoView({ inline: 'center', block: 'nearest', behavior: smooth ? 'smooth' : 'instant' });
  // Qué pieza está en el centro: lo dice el propio desplazamiento.
  pager.addEventListener('scroll', () => {
    const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : 1;
    const i = Math.max(0, Math.min(slides.length - 1, Math.round(pager.scrollLeft / step)));
    if (i !== piece) { piece = i; paintInfo(); }
  }, { passive: true });
  dlg.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); go(piece + d); }
  });
  me.addEventListener('close', () => { if (!skipLeave) onLeave?.(items[at]); me.remove(); if (dlg === me) dlg = null; });
  document.body.appendChild(dlg);
  dlg.showModal();
  go(piece, false);
  paint();
  // Al girar el teléfono cambia el sitio: se vuelve a pintar a su tamaño.
  let wide = pager.clientWidth;
  const size = new ResizeObserver(() => {
    if (pager.clientWidth === wide) return;
    wide = pager.clientWidth;
    for (const s of slides) delete s.dataset.key;
    paintSlides();
    go(piece, false);
  });
  size.observe(pager);
  me.addEventListener('close', () => size.disconnect());
}
