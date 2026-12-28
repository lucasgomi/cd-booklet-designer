// Herramienta «Plantillas»: biblioteca visual con miniaturas en vivo (con tus
// datos). Arriba, buscador, filtros y categorías; debajo, las plantillas y, al
// final, los estilos de la elegida y las plantillas propias.
import { tr } from '../i18n.js';
import { store, commit } from '../store.js';
import { h, section, row, select, button, toast } from '../ui.js';
import { icon } from '../icons.js';
import { thumbObserver, thumbBox as rawThumbBox, swatchStrip } from '../thumbs.js';
import { describeStyle, MOODS, colorNames, searchText, searchHit } from '../../shared/style-library.js';
import { TEMPLATES, REMADE, isRetired, TEMPLATE_COUNT, FEATURED, getTemplate, templateCategories, familyOf, onePerFamily } from '../../shared/templates/index.js';
import { currentStyle, setTemplate } from '../../shared/model.js';
import { isMobile, closePanel } from '../workspace.js';
import { surface, showPanel, onSurfaceChange } from '../surfaces.js';
import { openDesignViewer } from '../design-viewer.js';
import { switchTemplate } from './design.js';
import { userTemplates, userTemplatesSection, userTemplatesTools } from '../user-templates.js';

let observer = null;
const thumbBox = (templateId, style, face) => rawThumbBox(templateId, style, observer, face);

// En el móvil se elige mirando la portada o el interior: de entrada, lo que se
// estaba viendo en el lienzo.
let face = null;
onSurfaceChange(() => { face = null; });
const seesCover = () => { const s = surface(); return s.face === 'cover' || !!s.spread?.includes(1); };
const hasCover = () => store.state.booklet.enabled || !!store.state.booklet.pages;
export const pickFace = () => (hasCover() ? face ?? (seesCover() ? 'cover' : '') : '');
/** Tras elegir, se vuelve al lienzo por la cara que se estaba mirando. */
function showPicked() {
  closePanel();
  if (surface().kind === 'sheet') showPanel(pickFace() === 'cover' ? 'cover' : 'list');
}
/** Interruptor «Portada / Interior» (null si el proyecto no lleva portada). */
export function faceSwitch(onChange) {
  if (!hasCover()) return null;
  return h('div', { class: 'seg face-switch', role: 'radiogroup', 'aria-label': 'Cara de la vista previa' }, ...[['cover', 'Portada'], ['', 'Interior']].map(([v, text]) => {
    const on = pickFace() === v;
    const b = h('button', { type: 'button', class: `seg-btn${on ? ' on' : ''}`, role: 'radio', 'aria-checked': String(on), text });
    b.addEventListener('click', () => { if (pickFace() !== v) { face = v; onChange(); } });
    return b;
  }));
}

// Favoritas: se guardan en el equipo (no en el proyecto).
const FAV_KEY = 'cdb-favs';
// Una que se ha rehecho pasa a la nueva; una retirada deja de salir.
const stored = (key) => { try { return [...new Set(JSON.parse(localStorage.getItem(key) || '[]').map((id) => REMADE[id] || id))]; } catch { return []; } };
const favs = new Set(stored(FAV_KEY));
export const isFav = (id) => favs.has(id);
function toggleFav(id) { if (favs.has(id)) favs.delete(id); else favs.add(id); saveFavs(); }
const saveFavs = () => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch { /* sin almacenamiento */ } };
// Las últimas que se han usado, también en este equipo.
const RECENT_KEY = 'cdb-recent-tpl';
let recent = stored(RECENT_KEY);
function remember(id) {
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, 8);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch { /* sin almacenamiento */ }
}
export const recentTemplates = () => recent.filter((id) => TEMPLATES.some((t) => t.id === id));
let query = '';
let filterCat = 'Destacadas';
/** Al abrir la galería desde «Ver todas». */
export const showAllTemplates = () => { filterCat = ''; query = ''; };
let filtersOpen = false;

function card({ templateId, style, label, sub, active, onClick, title, fav = false, cat = '', words = '', swatches = null, isNew = false, side = '', named = false }) {
  // `named`: el nombre de un estilo es un nombre propio y no se traduce.
  const el = h('div', { class: `gallery-card${active ? ' active' : ''}`, title: title || label, 'data-search': searchText(`${label} ${title || ''} ${cat} ${words} ${words.split(' ').map((w) => tr(w)).join(' ')} ${tr(label)} ${tr(title || '')} ${tr(cat)}`) },
    // Un botón de verdad por encima de la tarjeta: con el teclado y para el lector de
    // pantalla, el nombre y no el diseño entero, y sin un botón dentro de otro.
    h('button', { type: 'button', class: 'card-hit', 'aria-label': named ? `«${label}»` : label, 'aria-pressed': String(!!active) }),
    thumbBox(templateId, style, side),
    h('span', { class: 'gallery-label' }, h('b', { text: label, 'data-raw': named ? '' : null }), sub ? h('small', { text: sub }) : null, swatches ? swatchStrip(swatches) : null));
  if (isNew) el.appendChild(h('span', { class: 'sx-new', text: 'Nuevo' }));
  el.addEventListener('click', (e) => { if (!e.target.closest('.fav-btn')) onClick(); });
  if (fav) {
    const on = favs.has(templateId);
    const star = h('button', { type: 'button', class: `fav-btn${on ? ' on' : ''}`, title: on ? 'Quitar de favoritas' : 'Añadir a favoritas', 'aria-label': `${label}, favorita`, 'aria-pressed': String(on) }, icon('heart', { size: 16 }));
    star.addEventListener('click', () => {
      toggleFav(templateId);
      renderGalleryPanel(document.getElementById('tool-body'));
    });
    el.appendChild(star);
  }
  return el;
}

/** Palabras por las que también se encuentra una plantilla: sus colores y su ambiente. */
function lookWords(t) {
  const d = describeStyle(t, t.defaults);
  return [...colorNames(d), ...[...d.tags].map((id) => `${id} ${MOODS.find((m) => m.id === id)?.name || ''}`)].join(' ');
}

/** Oculta las plantillas que no encajan con la búsqueda o la categoría (sin repintar). */
function applyFilter(root) {
  const q = query.trim();
  const featured = filterCat === 'Destacadas' && !q; // al buscar, se busca en todas
  const cat = filterCat === 'Destacadas' && q ? '' : filterCat;
  let shown = 0;
  for (const sec of root.querySelectorAll('.gallery-cat')) {
    const catOk = cat ? sec.dataset.cat === cat : !['Destacadas', 'Favoritas', 'Recientes'].includes(sec.dataset.cat);
    let any = 0;
    for (const c of sec.querySelectorAll('.gallery-card')) {
      const ok = catOk && searchHit(c.dataset.search, q);
      c.hidden = !ok;
      if (ok) any += 1;
    }
    sec.hidden = !any;
    shown += any;
  }
  root.classList.toggle('searching', q.length > 0);
  const all = root.querySelector('.gallery-all');
  if (all) all.hidden = !featured;
  const more = root.querySelector('.gallery-more');
  if (more) {
    more.hidden = !q.length;
    more.querySelector('span').textContent = `Buscar «${q}» en todos los estilos`;
  }
  const empty = root.querySelector('.gallery-empty');
  if (empty) empty.hidden = shown > 0;
}

function applyPreset(tpl, preset) {
  commit((s) => {
    setTemplate(s, tpl.id);
    s.styles[tpl.id] = { ...tpl.defaults, ...preset.style };
  }, { rebuild: true });
  remember(tpl.id);
  toast(`«${tr(tpl.name)} · ${preset.name}» aplicado. Ctrl+Z para deshacer.`, 'ok');
}

function surprise() {
  const options = TEMPLATES.flatMap((t) => (t.presets?.length ? t.presets.map((p) => [t, p]) : [[t, { name: 'Por defecto', style: {} }]]));
  const current = JSON.stringify(currentStyle(store.state));
  let pick;
  for (let i = 0; i < 10; i += 1) {
    pick = options[Math.floor(Math.random() * options.length)];
    if (JSON.stringify({ ...pick[0].defaults, ...pick[1].style }) !== current) break;
  }
  applyPreset(pick[0], pick[1]);
}

/** Pasa de una plantilla a otra de su familia («Escena»). */
export function familySelect(tpl, family) {
  return row(family.option, select(tpl.id, family.members.map((m) => ({ value: m.id, label: m.name })), useTemplate));
}

/** Aplica una plantilla y la apunta en «Recientes». */
export function useTemplate(id) { remember(id); switchTemplate(id); }

export function renderGalleryPanel(root) {
  observer?.disconnect();
  observer = thumbObserver(root);

  const tpl = getTemplate(store.state.templateId);
  const style = currentStyle(store.state);
  const styleJson = JSON.stringify(style);
  const presets = tpl.presets?.length ? tpl.presets : [{ name: 'Por defecto', style: {} }];
  const total = TEMPLATES.reduce((n, t) => n + (t.presets?.length || 1), 0);
  const openExplorer = (scope, q) => import('../style-explorer.js').then((m) => m.openStyleExplorer({ scope, q }));
  const cats = templateCategories().map((c) => ({ ...c, templates: onePerFamily(c.templates, tpl.id) }));
  const family = familyOf(tpl);
  root.replaceChildren();

  // Buscador y categorías.
  const search = h('input', { type: 'search', class: 'gallery-search', placeholder: 'Nombre, color, ambiente…', value: query, 'aria-label': 'Buscar plantilla por nombre, color o ambiente' });
  search.addEventListener('input', () => { query = search.value; applyFilter(root); root.scrollTop = 0; });
  const chips = h('div', { class: 'gallery-chips' });
  const paintChips = () => { for (const x of chips.children) { const on = x.dataset.cat === filterCat; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); } };
  const chip = (name, text = name, ic = null) => {
    const b = h('button', { type: 'button', class: 'chip', 'data-cat': name }, ic ? icon(ic, { size: 14 }) : null, h('span', { text }));
    b.addEventListener('click', () => { filterCat = filterCat === name ? '' : name; paintChips(); applyFilter(root); root.scrollTop = 0; });
    return b;
  };
  const favList = TEMPLATES.filter((t) => favs.has(t.id));
  const recentList = recentTemplates().map(getTemplate);
  if ((filterCat === 'Favoritas' && !favList.length) || (filterCat === 'Recientes' && !recentList.length) || (filterCat === 'Propias' && !userTemplates().length)) filterCat = '';
  chips.append(chip('Destacadas'), chip('', 'Todas'), ...(favList.length ? [chip('Favoritas', 'Favoritas', 'heart')] : []), ...(recentList.length ? [chip('Recientes', 'Recientes', 'history')] : []), ...(userTemplates().length ? [chip('Propias', 'Propias', 'save')] : []), ...cats.map((c) => chip(c.name)));
  paintChips();
  chips.classList.toggle('open', filtersOpen);
  const filter = h('button', { type: 'button', class: 'icon', title: 'Ver todas las categorías', 'aria-label': 'Ver todas las categorías', 'aria-expanded': String(filtersOpen) }, icon('filter', { size: 18 }));
  filter.addEventListener('click', () => { filtersOpen = !filtersOpen; chips.classList.toggle('open', filtersOpen); filter.setAttribute('aria-expanded', String(filtersOpen)); });
  root.appendChild(h('div', { class: 'gallery-tools' },
    h('div', { class: 'gallery-row' }, h('label', { class: 'gallery-search-wrap' }, icon('search', { size: 18 }), search), filter,
      isMobile() ? button('', () => { surprise(); showPicked(); }, { icon: 'shuffle', class: 'icon', title: 'Aplicar una plantilla y un estilo al azar', 'aria-label': 'Al azar' }) : null), chips,
    isMobile() ? faceSwitch(() => { const top = root.scrollTop; renderGalleryPanel(root); root.scrollTop = top; }) : null));

  // Móvil: tocar una abre el visor, que las pasa con el dedo a pantalla completa.
  const view = (id) => {
    // Las de una familia van seguidas: se pasa de una escena a otra con el dedo.
    const order = [...new Set([...root.querySelectorAll('.gallery-cat:not([hidden]) .gallery-card:not([hidden]) .thumb-box')].map((b) => b.dataset.templateId))].flatMap((x) => familyOf(getTemplate(x))?.members || [getTemplate(x)]);
    openDesignViewer({
      title: 'Plantillas',
      index: order.findIndex((t) => t.id === id),
      items: order.map((t) => ({ tpl: t, style: { ...t.defaults, ...(store.state.styles[t.id] || {}) }, name: t.name, note: t.description, presets: t.presets, current: t.id === tpl.id })),
      isFav: (it) => isFav(it.tpl.id),
      onFav: (it) => { toggleFav(it.tpl.id); renderGalleryPanel(root); },
      onUse: (it, preset) => { if (preset) applyPreset(it.tpl, preset); else { useTemplate(it.tpl.id); toast(`Plantilla «${it.name}» aplicada. Ctrl+Z para deshacer.`, 'ok'); } showPicked(); },
    });
  };

  const tplCard = (t, alone = false) => {
    const f = alone ? null : familyOf(t);
    // Cada plantilla se ve con el estilo que tenga ya en el proyecto (o el suyo por defecto).
    const st = { ...t.defaults, ...(store.state.styles[t.id] || {}) };
    return card({ templateId: t.id, style: st, side: isMobile() ? pickFace() : '', label: f ? f.name : t.name, active: t.id === tpl.id, onClick: () => (isMobile() ? view(t.id) : useTemplate(t.id)), title: f ? f.description : t.description, fav: true, cat: t.category || 'Clásicas', words: (f ? f.members : [t]).map((x) => (f ? `${x.name} ${tr(x.name)} ${x.description} ${lookWords(x)}` : lookWords(x))).join(' ') });
  };

  // Estilos de la plantilla elegida: unos cuantos aquí (el actual el primero) y
  // el resto en el explorador, que los enseña en grande con filtros.
  const ordered = [...presets].sort((a, b) => {
    const on = (p) => (JSON.stringify({ ...tpl.defaults, ...p.style }) === styleJson ? 0 : 1);
    return on(a) - on(b);
  }).slice(0, 8);
  if (isRetired(tpl.id)) {
    root.appendChild(h('section', { class: 'panel-section retired-note' },
      h('p', { class: 'help', text: 'Este disco usa una plantilla que ya no está en la galería. Se queda como está.' }),
      REMADE[tpl.id] ? button('Probar la versión nueva', () => useTemplate(REMADE[tpl.id]), { icon: 'template' }) : null));
  }
  if (family) root.appendChild(h('section', { class: 'panel-section' }, familySelect(tpl, family)));
  root.appendChild(h('section', { class: 'panel-section style-rail' },
    h('div', { class: 'sec-head' }, h('h3', { text: `Estilos de «${tr(tpl.name)}»` }),
      button(`Ver los ${presets.length}`, () => openExplorer('tpl'), { class: 'link-btn', title: 'Ver todos los estilos de esta plantilla en grande' })),
    h('div', { class: 'style-row' }, ...ordered.map((p) => {
      const st = { ...tpl.defaults, ...p.style };
      return card({
        named: true,
        templateId: tpl.id, style: st, label: p.name, active: JSON.stringify(st) === styleJson,
        swatches: describeStyle(tpl, st, p).swatches,
        onClick: () => applyPreset(tpl, p), title: `Aplicar «${p.name}»: cambia los colores y las tipografías, no los datos`,
      });
    })),
    h('div', { class: 'toolbar' },
      button(`Explorar ${total} estilos`, () => openExplorer('all'), { icon: 'palette', title: 'Todos los estilos de todas las plantillas, con filtros por color y ambiente (Ctrl+E)' }),
      button('Al azar', surprise, { icon: 'shuffle', title: 'Aplicar una plantilla y un estilo al azar (Ctrl+Z para deshacer)' }))));

  const featured = onePerFamily(FEATURED.map((id) => (family?.members.some((m) => m.id === id) ? tpl : getTemplate(id))), tpl.id);
  const groups = [
    { name: 'Destacadas', templates: featured },
    ...(favList.length ? [{ name: 'Favoritas', templates: favList }] : []),
    ...(recentList.length ? [{ name: 'Recientes', templates: recentList }] : []), ...cats];
  for (const cat of groups) {
    const sec = section(cat.name, h('div', { class: 'gallery-grid' }, ...cat.templates.map((t) => tplCard(t, ['Favoritas', 'Recientes'].includes(cat.name)))));
    sec.classList.add('gallery-cat');
    sec.dataset.cat = cat.name;
    root.appendChild(sec);
  }
  root.appendChild(button(`Ver las ${TEMPLATE_COUNT} plantillas`, () => { filterCat = ''; paintChips(); applyFilter(root); root.scrollTop = 0; }, { icon: 'template', class: 'wide-btn gallery-all' }));
  if (userTemplates().length) root.appendChild(userTemplatesSection());
  root.appendChild(h('p', { class: 'empty gallery-empty', hidden: true, text: 'Ninguna plantilla coincide con la búsqueda.' }));
  const more = button('', () => openExplorer('all', query.trim()), { icon: 'palette', class: 'wide-btn gallery-more' });
  root.appendChild(more);
  root.append(userTemplatesTools());
  applyFilter(root);
}
