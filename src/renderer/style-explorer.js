// Explorador de estilos: los de la plantilla actual o, en «Todas», una tarjeta por
// plantilla con su estilo de base (los demás se eligen en la tira de colores). Si hay
// filtros o búsqueda, cada una enseña su primer estilo que encaja. Con buscador,
// favoritos, vista previa grande al pasar el ratón (o al tocar en el móvil),
// comparar con el actual y aplicar todo, sólo los colores o sólo las letras.
import { narrow } from './narrow.js';
import { tr } from './i18n.js';
import { store, commit } from './store.js';
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { TEMPLATES, getTemplate } from '../shared/templates/index.js';
import { currentStyle, setTemplate, PANEL_MM } from '../shared/model.js';
import { renderFitted, mountSheet } from '../shared/render.js';
import { describeStyle, MOODS, HUES, PALETTES, colorNames, searchText, searchHit } from '../shared/style-library.js';
import { thumbObserver, thumbBox, swatchStrip, styleStrip, stateWith } from './thumbs.js';
import { isMobile } from './workspace.js';
import { surface, showPanel } from './surfaces.js';
import { openDesignViewer } from './design-viewer.js';
import { pickFace, showPiece } from './panels/gallery.js';

const PX_PER_MM = 96 / 25.4;
const FAV_KEY = 'cdb-style-favs';
const SIZE_KEY = 'cdb-style-size';

const favs = new Set((() => { try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; } })());
const saveFavs = () => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch { /* sin almacenamiento */ } };


// Claves de color y de letra de una plantilla (para aplicar sólo una parte).
function keySets(tpl) {
  const colors = new Set();
  const fonts = new Set();
  for (const sec of tpl.controls || []) {
    for (const c of sec.items || []) {
      if (c.type === 'color' || c.type === 'opacity') colors.add(c.key);
      if (c.type === 'font') { fonts.add(c.family); if (c.weight) fonts.add(c.weight); }
    }
  }
  return { colors, fonts };
}

let items = null; // todos los estilos, calculados una vez
function allItems() {
  if (items) return items;
  items = [];
  for (const tpl of TEMPLATES) {
    const { fonts: fontKeys } = keySets(tpl);
    tpl.presets.forEach((p, i) => {
      const style = { ...tpl.defaults, ...p.style };
      const d = describeStyle(tpl, style, p);
      const pal = p.palette ? PALETTES.find((x) => x.id === p.palette) : null;
      const changesFonts = Object.keys(p.style).some((k) => fontKeys.has(k));
      items.push({
        key: `${tpl.id}::${p.name}`, tpl, preset: p, index: i, style, ...d,
        fonts: changesFonts, library: !!p.library,
        search: searchText(`${p.name} ${tpl.name} ${tpl.category || ''} ${[...d.tags].join(' ')} ${colorNames(d).join(' ')} ${pal?.name || ''} ${tr(tpl.name)} ${tr(tpl.category || '')} ${colorNames(d).map((c) => tr(c)).join(' ')} ${MOODS.filter((m) => d.tags.has(m.id)).map((m) => tr(m.name)).join(' ')}`),
      });
    });
  }
  return items;
}

// ----------------------------------------------------------------- estado

const view = {
  scope: 'tpl', // 'tpl' (plantilla actual) | 'all'
  q: '',
  moods: new Set(),
  hues: new Set(),
  onlyFavs: false,
  onlyFonts: false,
  size: (() => { try { return localStorage.getItem(SIZE_KEY) || 'm'; } catch { return 'm'; } })(),
  compare: 'new', // 'new' | 'cur' | 'both'
  cover: true,
};

let dlg = null;
let ui = null;
let observer = null;
let selected = null; // item elegido (vista previa)
let shown = [];

function matches(it) {
  if (view.scope === 'tpl' && it.tpl.id !== store.state.templateId) return false;
  if (view.onlyFavs && !favs.has(it.key)) return false;
  if (view.onlyFonts && !it.fonts) return false;
  for (const m of view.moods) if (!it.tags.has(m)) return false;
  if (view.hues.size && ![...view.hues].some((x) => it.hues.has(x))) return false;
  if (view.q) {
    if (!searchHit(it.search, view.q)) return false;
  }
  return true;
}

const filtering = () => !!(view.q || view.moods.size || view.hues.size || view.onlyFavs || view.onlyFonts);
/** En «Todas» sale una vez cada plantilla; en favoritos, cada estilo guardado. */
const onePerTemplate = () => view.scope === 'all' && !view.onlyFavs;
const firstOfEach = (list) => { const seen = new Set(); return list.filter((x) => !seen.has(x.tpl.id) && seen.add(x.tpl.id)); };

function isCurrent(it) {
  return it.tpl.id === store.state.templateId && JSON.stringify(it.style) === JSON.stringify(currentStyle(store.state));
}

// ----------------------------------------------------------------- aplicar

function apply(it, mode = 'all') {
  if (!it) return;
  const { tpl } = it;
  const sameTpl = tpl.id === store.state.templateId;
  const base = sameTpl ? currentStyle(store.state) : { ...tpl.defaults, ...(store.state.styles[tpl.id] || {}) };
  let next = it.style;
  if (mode !== 'all') {
    const { colors, fonts } = keySets(tpl);
    const keys = mode === 'colors' ? colors : fonts;
    next = { ...base };
    for (const k of keys) if (k in it.style) next[k] = it.style[k];
  }
  commit((s) => { setTemplate(s, tpl.id); s.styles[tpl.id] = next; }, { rebuild: true });
  if (isMobile() && dlg.open) dlg.close(); // a verlo en grande
  const what = mode === 'colors' ? 'Colores:' : mode === 'fonts' ? 'Tipografías:' : '';
  toast(`${what ? `${what} ` : ''}«${tr(it.tpl.name)} · ${it.preset.name}» aplicado. Ctrl+Z para deshacer.`, 'ok');
  if (!dlg.open) { if (surface().kind === 'sheet') showPanel(pickFace() === 'cover' ? 'cover' : 'list'); return; }
  refreshActive();
  renderPreview();
}

// ------------------------------------------------------------ vista previa

let previewTimer = 0;
let pinned = false; // tras un clic, pasar por encima de otra tarjeta ya no cambia la elegida
function select(it, { now = false } = {}) {
  selected = it;
  for (const c of ui.grid.querySelectorAll('.sx-card.sel')) c.classList.remove('sel');
  ui.grid.querySelector(`.sx-card[data-key="${CSS.escape(it.key)}"]`)?.classList.add('sel');
  clearTimeout(previewTimer);
  if (now) renderPreview(); else previewTimer = setTimeout(renderPreview, 90);
}

function sheetInto(host, state) {
  // Caja con el tamaño ya reducido y, dentro, la hoja a tamaño real escalada.
  const frame = h('div', { class: 'sx-big-inner' });
  const inner = h('div', { class: 'sx-big-sheet' });
  frame.appendChild(inner);
  host.replaceChildren(frame);
  const { sheet } = renderFitted(state, store.assets, { editor: false }, (el) => mountSheet(inner, el));
  const wMm = parseFloat(sheet.style.width) || PANEL_MM;
  host.style.aspectRatio = `${wMm} / ${PANEL_MM}`; // la caja toma la forma de la hoja
  const avail = host.clientWidth || 300;
  const scale = avail / (wMm * PX_PER_MM);
  inner.style.transform = `scale(${scale})`;
  frame.style.width = `${wMm * PX_PER_MM * scale}px`;
  frame.style.height = `${PANEL_MM * PX_PER_MM * scale}px`;
}

function renderPreview() {
  if (!ui || isMobile()) return; // en el móvil, design-viewer.js
  const it = selected;
  const p = ui.preview;
  if (!it) {
    p.info.replaceChildren(h('p', { class: 'muted', text: 'Coloca el puntero sobre un estilo o tócalo para ampliarlo.' }));
    p.stage.replaceChildren();
    p.actions.hidden = true;
    p.styles.replaceChildren();
    return;
  }
  p.actions.hidden = false;
  const booklet = view.cover && store.state.booklet.enabled;
  p.coverToggle.hidden = !store.state.booklet.enabled;
  const fav = favs.has(it.key);
  p.favBtn.classList.toggle('on', fav);
  p.favBtn.setAttribute('aria-pressed', String(fav));
  p.favBtn.lastChild.textContent = fav ? 'En favoritos' : 'Favorito';
  const cur = isCurrent(it);
  p.info.replaceChildren(
    h('div', { class: 'sx-p-title' }, h('b', { text: it.preset.name, 'data-raw': '', 'data-now': tr('actual') }), cur ? h('span', { class: 'sx-badge', text: 'Actual' }) : null),
    h('small', { class: 'muted', text: `${it.tpl.name}${it.tpl.id !== store.state.templateId ? ' · otra plantilla' : ''}${it.fonts ? ' · cambia la tipografía' : ''}` }),
    swatchStrip(it.swatches, 'swatches big'),
    h('div', { class: 'sx-tags' }, ...MOODS.filter((m) => it.tags.has(m.id)).map((m) => h('span', { class: 'sx-tag', text: m.name }))));
  p.styles.replaceChildren(...(it.tpl.presets.length > 1 ? [styleStrip(it.tpl, (x) => x === it.preset, (x) => { pinned = true; selected = byKey(`${it.tpl.id}::${x.name}`); renderPreview(); })] : []));
  const mine = stateWith(store.state.templateId, currentStyle(store.state), { booklet });
  const theirs = stateWith(it.tpl.id, it.style, { booklet });
  p.stage.className = `sx-p-stage mode-${view.compare}`;
  const boxes = [];
  if (view.compare !== 'cur') boxes.push(['Este estilo', theirs]);
  if (view.compare !== 'new') boxes.push(['Diseño actual', mine]);
  p.stage.replaceChildren(...boxes.map(([label]) => h('figure', { class: 'sx-big' }, h('div', { class: 'sx-big-host' }), view.compare === 'both' ? h('figcaption', { text: label }) : '')));
  // Medir ya montado.
  requestAnimationFrame(() => {
    [...p.stage.querySelectorAll('.sx-big-host')].forEach((host, i) => {
      try { sheetInto(host, boxes[i][1]); } catch (err) { host.replaceChildren(h('span', { class: 'muted', text: 'Sin vista previa' })); console.warn(err); }
    });
  });
  p.applyFonts.disabled = !it.fonts;
}

// ------------------------------------------------------------------ rejilla

function card(it) {
  const el = h('div', { class: `sx-card${isCurrent(it) ? ' active' : ''}${selected?.key === it.key ? ' sel' : ''}`, role: 'option', tabindex: -1, 'data-key': it.key, 'aria-label': `«${it.preset.name}», ${it.tpl.name}` },
    thumbBox(it.tpl.id, it.style, observer, isMobile() ? pickFace() : ''),
    h('span', { class: 'sx-label' },
      onePerTemplate() ? h('b', { text: it.tpl.name }) : h('b', { text: it.preset.name, 'data-raw': '' }),
      view.scope !== 'all' ? null : view.onlyFavs ? h('small', { text: it.tpl.name }) : filtering() ? h('small', { text: it.preset.name, 'data-raw': '' }) : null,
      swatchStrip(it.swatches)));
  const on = favs.has(it.key);
  const star = h('button', { type: 'button', class: `fav-btn${on ? ' on' : ''}`, title: on ? 'Quitar de favoritos' : 'Añadir a favoritos', 'aria-pressed': String(on), tabindex: -1 }, icon('star', { size: 16 }));
  star.addEventListener('click', (e) => { e.stopPropagation(); toggleFav(it); });
  el.appendChild(star);
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !pinned) select(it); });
  el.addEventListener('click', () => {
    pinned = true;
    select(it, { now: true });
    focusCard(el);
    if (isMobile()) viewLarge(it);
  });
  el.addEventListener('dblclick', () => apply(it));
  return el;
}

function toggleFav(it) {
  if (favs.has(it.key)) favs.delete(it.key); else favs.add(it.key);
  saveFavs();
  const c = ui.grid.querySelector(`.sx-card[data-key="${CSS.escape(it.key)}"] .fav-btn`);
  if (c) { const on = favs.has(it.key); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }
  if (selected?.key === it.key) renderPreview();
  updateCounts();
  if (view.onlyFavs) renderGrid();
}

function focusCard(el) {
  for (const c of ui.grid.querySelectorAll('.sx-card[tabindex="0"]')) c.tabIndex = -1;
  el.tabIndex = 0;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest' });
}

function refreshActive() {
  for (const c of ui.grid.querySelectorAll('.sx-card')) {
    const it = shown.find((x) => x.key === c.dataset.key);
    if (it) c.classList.toggle('active', isCurrent(it));
  }
}

const BATCH = 120;
let rendered = 0;
let moreObs = null;

function renderGrid() {
  observer?.disconnect();
  observer = thumbObserver(ui.grid);
  moreObs?.disconnect();
  pinned = false;
  shown = allItems().filter(matches);
  if (onePerTemplate()) shown = firstOfEach(shown);
  // En «todas», la plantilla actual primero.
  if (view.scope === 'all') {
    const cur = store.state.templateId;
    shown.sort((a, b) => (a.tpl.id === cur ? 0 : 1) - (b.tpl.id === cur ? 0 : 1));
  }
  ui.grid.replaceChildren();
  ui.grid.className = `sx-grid size-${view.size}`;
  rendered = 0;
  if (!shown.length) {
    ui.grid.appendChild(h('div', { class: 'sx-empty' },
      h('b', { text: 'Ningún estilo coincide con estos filtros.' }),
      h('button', { type: 'button', class: 'small', text: 'Quitar los filtros', onclick: clearFilters })));
  }
  more();
  const n = shown.length;
  ui.count.textContent = onePerTemplate() ? `${n} plantilla${n === 1 ? '' : 's'}` : `${n} estilo${n === 1 ? '' : 's'}`;
  updateCounts();
  const first = ui.grid.querySelector('.sx-card');
  if (first) first.tabIndex = 0;
  ui.grid.scrollTop = 0;
}

/** Pinta las tarjetas por tandas (hay muchos). */
function more() {
  const slice = shown.slice(rendered, rendered + BATCH);
  let lastTpl = rendered ? shown[rendered - 1].tpl.id : null;
  for (const it of slice) {
    if (view.scope === 'all' && !onePerTemplate() && it.tpl.id !== lastTpl) {
      ui.grid.appendChild(h('div', { class: 'sx-group', role: 'presentation' }, h('b', { text: it.tpl.name }), h('small', { class: 'muted', text: it.tpl.category || 'Clásicas' })));
      lastTpl = it.tpl.id;
    }
    ui.grid.appendChild(card(it));
  }
  rendered += slice.length;
  if (rendered < shown.length) {
    const sentinel = h('div', { class: 'sx-more' });
    ui.grid.appendChild(sentinel);
    moreObs = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      moreObs.disconnect();
      sentinel.remove();
      more();
    }, { root: ui.grid, rootMargin: '600px' });
    moreObs.observe(sentinel);
  }
}

function clearFilters() {
  view.q = ''; view.moods.clear(); view.hues.clear(); view.onlyFavs = false; view.onlyFonts = false;
  ui.search.value = '';
  renderFilters();
  renderGrid();
}

// --------------------------------------------------------------- filtros

function countFor(pred) {
  // Cuántos saldrían si se añadiera este filtro (con los demás puestos).
  const list = allItems().filter((it) => matches(it) && pred(it));
  return (onePerTemplate() ? firstOfEach(list) : list).length;
}

function updateCounts() {
  for (const b of ui.filters.querySelectorAll('[data-mood]')) {
    const id = b.dataset.mood;
    const n = view.moods.has(id) ? shown.length : countFor((it) => it.tags.has(id));
    b.querySelector('small').textContent = n;
    b.disabled = !n && !view.moods.has(id);
  }
  ui.favCount.textContent = String(allItems().filter((it) => favs.has(it.key) && (view.scope === 'all' || it.tpl.id === store.state.templateId)).length);
  const tplN = allItems().filter((it) => it.tpl.id === store.state.templateId).length;
  ui.scopeTpl.querySelector('small').textContent = tplN;
  ui.scopeAll.querySelector('small').textContent = TEMPLATES.length;
}

function chipBtn(label, on, fn, attrs = {}) {
  const b = h('button', { type: 'button', class: `chip${on ? ' on' : ''}`, 'aria-pressed': String(on), ...attrs }, h('span', { text: label }), h('small', { text: '' }));
  b.addEventListener('click', () => { fn(); });
  return b;
}

function renderFilters() {
  const f = ui.filters;
  const moods = h('div', { class: 'sx-chips' }, ...MOODS.map((m) => chipBtn(m.name, view.moods.has(m.id), () => {
    if (view.moods.has(m.id)) view.moods.delete(m.id); else view.moods.add(m.id);
    renderFilters(); renderGrid();
  }, { 'data-mood': m.id })));
  const hues = h('div', { class: 'sx-hues' }, ...HUES.map((c) => {
    const on = view.hues.has(c.id);
    const b = h('button', { type: 'button', class: `sx-hue${on ? ' on' : ''}`, title: c.name, 'aria-label': c.name, 'aria-pressed': String(on) });
    b.style.setProperty('--c', c.hex);
    b.addEventListener('click', () => { if (on) view.hues.delete(c.id); else view.hues.add(c.id); renderFilters(); renderGrid(); });
    return b;
  }));
  const check = (label, key) => {
    const input = h('input', { type: 'checkbox', checked: view[key] });
    input.addEventListener('change', () => { view[key] = input.checked; renderGrid(); });
    return h('label', { class: 'check' }, input, h('span', { text: label }));
  };
  const anyFilter = view.q || view.moods.size || view.hues.size || view.onlyFavs || view.onlyFonts;
  f.replaceChildren(
    h('div', { class: 'sx-f-sec' }, h('h4', { text: 'Ambiente' }), moods),
    h('div', { class: 'sx-f-sec' }, h('h4', { text: 'Color' }), hues),
    h('div', { class: 'sx-f-sec sx-f-checks' }, check('Solo los que cambian la tipografía', 'onlyFonts')),
    ...(anyFilter ? [h('button', { type: 'button', class: 'ghost small sx-clear', onclick: clearFilters }, icon('x', { size: 14 }), h('span', { text: 'Quitar filtros' }))] : []));
  ui.favToggle.classList.toggle('on', view.onlyFavs);
  ui.favToggle.setAttribute('aria-pressed', String(view.onlyFavs));
}

// ------------------------------------------------------------ teclado

function onKey(e) {
  if (e.target.closest('input, select, textarea')) {
    if (e.key === 'ArrowDown' && e.target === ui.search) { e.preventDefault(); const c = ui.grid.querySelector('.sx-card'); if (c) { focusCard(c); c.click(); } }
    return;
  }
  const cards = [...ui.grid.querySelectorAll('.sx-card')];
  const cur = document.activeElement?.closest?.('.sx-card');
  const i = cards.indexOf(cur);
  if (i < 0) return;
  const cols = Math.max(1, Math.round(ui.grid.clientWidth / cur.getBoundingClientRect().width));
  let j = i;
  if (e.key === 'ArrowRight') j = i + 1;
  else if (e.key === 'ArrowLeft') j = i - 1;
  else if (e.key === 'ArrowDown') j = i + cols;
  else if (e.key === 'ArrowUp') j = i - cols;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = cards.length - 1;
  else if (e.key === 'Enter') { e.preventDefault(); apply(shown.find((x) => x.key === cur.dataset.key)); return; }
  else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFav(shown.find((x) => x.key === cur.dataset.key)); return; }
  else return;
  e.preventDefault();
  j = Math.max(0, Math.min(cards.length - 1, j));
  const next = cards[j];
  focusCard(next);
  select(shown.find((x) => x.key === next.dataset.key));
}

// ------------------------------------------------------------ móvil

/**
 * A pantalla completa: una plantilla, sus cuatro piezas y, abajo, sus estilos. Con las
 * flechas se pasa a la plantilla siguiente, no a otro estilo de la misma.
 */
function viewLarge(it, list = shown) {
  const one = firstOfEach([it, ...list]); // de la tocada, el estilo que se ha tocado
  const items = firstOfEach(list).map((x) => one.find((y) => y.tpl === x.tpl));
  openDesignViewer({
    title: 'Estilos',
    index: items.indexOf(it),
    items: items.map((x) => {
      const current = x.tpl.id === store.state.templateId;
      const own = current && view.scope === 'tpl'; // el diseño abierto, con lo que se le haya cambiado
      return { key: x.key, tpl: x.tpl, presets: x.tpl.presets, style: own ? currentStyle(store.state) : x.style, own, name: x.tpl.name, note: x.tpl.description, current };
    }),
    isFav: (x, p) => favs.has(styleOf(x, p).key),
    onFav: (x, p) => toggleFav(styleOf(x, p)),
    // El que ya está puesto y sin tocar se queda como está.
    onUse: (x, p, piece) => { if (p || !x.own) apply(styleOf(x, p)); showPiece(piece); },
    parts: {
      hasFonts: (x, p) => styleOf(x, p).fonts,
      colors: (x, p) => { if (p || !x.own) apply(styleOf(x, p), 'colors'); },
      fonts: (x, p) => apply(styleOf(x, p), 'fonts'),
    },
    onLeave: (x) => { if (!dlg?.open) return; const el = [...ui.grid.querySelectorAll('.sx-card')].find((c) => byKey(c.dataset.key).tpl === x.tpl); if (el) { select(byKey(el.dataset.key)); focusCard(el); } },
  });
}
// El estilo que se ve en el visor: el que se tocó o el elegido en la tira.
const styleOf = (x, p) => byKey(p ? `${x.tpl.id}::${p.name}` : x.key);
const byKey = (key) => allItems().find((x) => x.key === key);

// ------------------------------------------------------------------- abrir

function seg(options, get, set, label) {
  const g = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const paint = () => { for (const b of g.children) { const on = b.dataset.v === get(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } };
  for (const [v, l, t] of options) {
    const b = h('button', { type: 'button', class: 'seg-btn', role: 'radio', 'data-v': v, text: l, title: t || l });
    b.addEventListener('click', () => { set(v); paint(); });
    g.appendChild(b);
  }
  paint();
  return g;
}

function build() {
  dlg = h('dialog', { class: 'sx-dlg', 'aria-label': 'Explorador de estilos' });
  dlg.addEventListener('close', () => { observer?.disconnect(); moreObs?.disconnect(); });
  dlg.addEventListener('keydown', onKey);
  const search = h('input', { type: 'search', class: 'sx-search', placeholder: narrow.matches ? 'Buscar: «neón», «jazz»…' : 'Buscar: «neón», «oscuro», «jazz», «Bebas»…', 'aria-label': 'Buscar estilos' });
  let t = 0;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { view.q = search.value; renderFilters(); renderGrid(); }, 120); });
  const scopeTpl = h('button', { type: 'button', class: 'seg-btn', role: 'radio' }, h('span', { text: 'Esta plantilla ' }), h('small', { text: '' }));
  const scopeAll = h('button', { type: 'button', class: 'seg-btn', role: 'radio' }, h('span', { text: 'Todas ' }), h('small', { text: '' }));
  const paintScope = () => { for (const [b, v] of [[scopeTpl, 'tpl'], [scopeAll, 'all']]) { b.classList.toggle('on', view.scope === v); b.setAttribute('aria-checked', String(view.scope === v)); } };
  scopeTpl.addEventListener('click', () => { view.scope = 'tpl'; paintScope(); renderGrid(); });
  scopeAll.addEventListener('click', () => { view.scope = 'all'; paintScope(); renderGrid(); });
  const favCount = h('small', { text: '0' });
  const favToggle = h('button', { type: 'button', class: 'chip sx-favs', 'aria-pressed': 'false', title: 'Solo favoritos' }, icon('star', { size: 14 }), h('span', { text: 'Favoritos' }), favCount);
  favToggle.addEventListener('click', () => { view.onlyFavs = !view.onlyFavs; renderFilters(); renderGrid(); });
  const sizeSeg = seg([['s', 'S', 'Miniaturas pequeñas'], ['m', 'M', 'Miniaturas medianas'], ['l', 'L', 'Miniaturas grandes']], () => view.size, (v) => {
    view.size = v; try { localStorage.setItem(SIZE_KEY, v); } catch { /* */ }
    ui.grid.className = `sx-grid size-${v}`;
    // Volver a pintar las miniaturas a su nuevo tamaño.
    renderGrid();
  }, 'Tamaño de las miniaturas');
  const closeBtn = h('button', { type: 'button', class: 'icon ghost', title: 'Cerrar (Esc)', 'aria-label': 'Cerrar' }, icon('x', { size: 18 }));
  closeBtn.addEventListener('click', () => dlg.close());
  const filterBtn = h('button', { type: 'button', class: 'ghost small mobile-only sx-filter-btn' }, icon('sliders', { size: 16 }), h('span', { text: 'Filtros' }));
  filterBtn.addEventListener('click', () => dlg.classList.toggle('filters-open'));
  const count = h('span', { class: 'sx-count muted' });

  const grid = h('div', { class: 'sx-grid', role: 'listbox', 'aria-label': 'Estilos' });
  const filters = h('aside', { class: 'sx-filters' });

  // Panel de vista previa.
  const info = h('div', { class: 'sx-p-info' });
  const styles = h('div', { class: 'sx-p-styles' });
  const stage = h('div', { class: 'sx-p-stage' });
  const favBtn = h('button', { type: 'button', class: 'ghost small sx-fav' }, icon('star', { size: 16 }), h('span', { text: 'Favorito' }));
  favBtn.addEventListener('click', () => selected && toggleFav(selected));
  const applyAll = h('button', { type: 'button', class: 'primary', text: 'Aplicar este estilo' });
  applyAll.addEventListener('click', () => apply(selected));
  const applyColors = h('button', { type: 'button', class: 'small', text: 'Solo los colores' });
  applyColors.addEventListener('click', () => apply(selected, 'colors'));
  const applyFonts = h('button', { type: 'button', class: 'small', text: 'Solo las tipografías' });
  applyFonts.addEventListener('click', () => apply(selected, 'fonts'));
  const compare = seg([['new', 'Nuevo'], ['both', 'Comparar'], ['cur', 'Actual']], () => view.compare, (v) => { view.compare = v; renderPreview(); }, 'Comparar con el estilo actual');
  const coverInput = h('input', { type: 'checkbox', checked: view.cover });
  coverInput.addEventListener('change', () => { view.cover = coverInput.checked; renderPreview(); });
  const coverToggle = h('label', { class: 'check' }, coverInput, h('span', { text: 'Mostrar la portada' }));
  const actions = h('div', { class: 'sx-p-actions' },
    applyAll,
    h('div', { class: 'sx-p-row' }, applyColors, applyFonts, favBtn),
    h('div', { class: 'sx-p-row' }, compare, coverToggle),
    h('p', { class: 'help', text: 'Doble clic o Intro para aplicar · flechas para moverse · F para marcar como favorito. Los textos y las canciones no cambian.' }));
  const previewPane = h('section', { class: 'sx-preview', 'aria-label': 'Vista previa' }, stage, info, styles, actions);

  dlg.append(
    h('header', { class: 'sx-head' },
      h('div', { class: 'sx-title' }, icon('palette', { size: 20 }), h('b', { text: 'Estilos' }), count),
      h('div', { class: 'seg sx-scope', role: 'radiogroup', 'aria-label': 'Filtro de estilos' }, scopeTpl, scopeAll),
      h('label', { class: 'sx-search-wrap' }, icon('search', { size: 16 }), search),
      favToggle, filterBtn, sizeSeg, closeBtn),
    h('div', { class: 'sx-body' }, filters, grid, previewPane));
  document.body.appendChild(dlg);
  ui = { search, grid, filters, count, favToggle, favCount, scopeTpl, scopeAll, preview: { info, styles, stage, actions, favBtn, applyFonts, coverToggle }, paintScope };
}

/** Abre el explorador. scope: 'tpl' (la plantilla actual; en el móvil, el visor) o 'all'. */
export function openStyleExplorer({ scope, q } = {}) {
  if (!dlg) build();
  if (dlg.open) return { dlg, view };
  if (scope) view.scope = scope;
  // En el móvil, los de la plantilla abierta se eligen en el visor, no en una cuadrícula.
  if (isMobile() && scope === 'tpl') {
    const all = allItems();
    const now = all.find(isCurrent) || all.find((x) => x.tpl.id === store.state.templateId);
    if (now) { viewLarge(now, all); return { dlg, view }; }
  }
  if (isMobile()) view.scope = 'all';
  if (q !== undefined) { clearFilters(); view.q = q; ui.search.value = q; }
  ui.paintScope();
  dlg.classList.remove('filters-open');
  dlg.showModal();
  renderFilters();
  renderGrid();
  // Empieza enseñando el estilo que se está usando (o el primero).
  selected = shown.find(isCurrent) || shown[0] || null;
  if (selected) {
    const el = ui.grid.querySelector(`.sx-card[data-key="${CSS.escape(selected.key)}"]`);
    if (el) { el.classList.add('sel'); el.tabIndex = 0; requestAnimationFrame(() => el.scrollIntoView({ block: 'center' })); }
  }
  requestAnimationFrame(renderPreview);
  if (!matchMedia('(pointer: coarse)').matches) ui.search.focus();
  return { dlg, view };
}

