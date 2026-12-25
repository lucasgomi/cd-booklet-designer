// Selector de tipografías: todo Google Fonts con buscador, filtros por tipo
// y estilo, y vista previa con tu propio texto.
import { store } from './store.js';
import { h } from './ui.js';
import { icon } from './icons.js';
import { projectFamilies, deviceFamilies, devicePreview, useDeviceFont, removeFromProject, pickFontFiles, facesText } from './my-fonts.js';
import { isUserFont } from '../shared/user-fonts.js';
import { googleCatalog, FONT_CATEGORIES, FONT_TAGS, FONT_SOURCES, loadPreviewFont, previewFamily, loadCustomFonts, isBundled } from '../shared/fonts.js';
import { tr } from './i18n.js';

const PAGE = 48;
const PREVIEW_KEY = 'cdb.fontPreview';

let dlg = null;
let ui = null;
let resolveFn = null;
const filters = { q: '', cat: '', tag: '', src: '', sort: 'popular', current: '' };

function previewText() {
  try {
    const saved = localStorage.getItem(PREVIEW_KEY);
    if (saved) return saved;
  } catch { /* sin almacenamiento */ }
  return store.state.disc.title || store.state.disc.artist || 'Título de ejemplo';
}

function chip(label, active, onClick) {
  const b = h('button', { type: 'button', class: `chip${active ? ' on' : ''}`, text: label });
  b.addEventListener('click', onClick);
  return b;
}

function build() {
  dlg = h('dialog', { class: 'font-picker', 'aria-label': 'Elegir tipografía' });
  const search = h('input', { type: 'search', placeholder: 'Buscar tipografía…', class: 'fp-search' });
  const sample = h('input', { type: 'text', class: 'fp-sample', title: 'Texto de la vista previa' });
  const size = h('input', { type: 'range', min: 14, max: 56, value: 30, class: 'fp-size', title: 'Tamaño de la vista previa' });
  const sort = h('select', { class: 'fp-sort', 'aria-label': 'Orden' },
    h('option', { value: 'popular', text: 'Más populares' }),
    h('option', { value: 'az', text: 'A–Z' }),
    h('option', { value: 'new', text: 'Más recientes' }));
  const cats = h('div', { class: 'fp-chips' });
  const tags = h('div', { class: 'fp-chips' });
  const sources = h('div', { class: 'fp-chips fp-sources' });
  // En el móvil, el texto de prueba, el orden, el origen y las propias van plegados.
  const more = h('button', { type: 'button', class: 'icon fp-more', title: 'Más opciones', 'aria-label': 'Más opciones', 'aria-expanded': 'false' }, icon('filter', { size: 18 }));
  more.addEventListener('click', () => { const on = dlg.classList.toggle('more'); more.classList.toggle('on', on); more.setAttribute('aria-expanded', String(on)); });
  const grid = h('div', { class: 'fp-grid' });
  const mine = h('div', { class: 'fp-mine' });
  const count = h('span', { class: 'muted' });
  const close = h('button', { type: 'button', text: 'Cancelar' });
  dlg.append(
    h('div', { class: 'fp-head' },
      h('h2', { text: 'Elegir tipografía' }), count, h('div', { class: 'spacer' }), close),
    h('div', { class: 'fp-tools' }, search, more, sample, size, sort),
    mine, cats, tags, sources,
    h('p', { class: 'help fp-note', text: 'Todas permiten el uso personal y comercial. Las marcadas como «incluida» funcionan sin conexión; las demás se descargan de Google Fonts, Fontshare o Fontsource la primera vez que se eligen.' }),
    grid);
  document.body.appendChild(dlg);

  search.addEventListener('input', () => { filters.q = search.value.trim().toLowerCase(); render(); });
  sample.addEventListener('input', () => {
    try { localStorage.setItem(PREVIEW_KEY, sample.value); } catch { /* sin almacenamiento */ }
    clearTimeout(sample._t);
    sample._t = setTimeout(render, 350);
  });
  size.addEventListener('input', () => grid.style.setProperty('--fp-size', `${size.value}px`));
  sort.addEventListener('change', () => { filters.sort = sort.value; render(); });
  close.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { const r = resolveFn; resolveFn = null; r?.(dlg.returnValue || null); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  grid.style.setProperty('--fp-size', '30px');
  ui = { search, sample, size, sort, cats, tags, sources, grid, count, mine };
}

function matches() {
  const used = new Set(store.state.customFonts || []);
  let list = googleCatalog().filter((f) => {
    if (filters.q && !f.family.toLowerCase().includes(filters.q)) return false;
    if (filters.cat === 'offline') { if (!f.offline) return false; } else if (filters.cat === 'used') { if (!used.has(f.family) && f.family !== filters.current) return false; } else if (filters.cat && f.cat !== filters.cat) return false;
    if (filters.tag && !f.tags.includes(filters.tag)) return false;
    if (filters.src && f.src !== filters.src) return false;
    return true;
  });
  if (filters.sort === 'az') list = [...list].sort((a, b) => a.family.localeCompare(b.family));
  else if (filters.sort === 'new') list = [...list].sort((a, b) => b.year - a.year || a.rank - b.rank);
  else list = [...list].sort((a, b) => a.rank - b.rank);
  return list;
}

let observer = null;
function card(f, text) {
  const preview = h('div', { class: 'fp-preview', 'data-raw': '', 'data-off': tr('sin conexión'), text });
  if (f.offline) {
    preview.style.fontFamily = `'${f.family}'`;
  } else {
    preview.classList.add('loading');
    preview._font = f;
  }
  // Un div y no un <button>: así la tarjeta crece con su contenido en todos los navegadores.
  const el = h('div', { class: `fp-card${f.family === filters.current ? ' current' : ''}`, title: f.family, role: 'button', tabindex: 0 },
    preview,
    h('div', { class: 'fp-meta' },
      h('b', { text: f.family, 'data-raw': '' }),
      h('span', { class: 'muted', text: `${FONT_CATEGORIES.find((c) => c.id === f.cat)?.label || ''} · ${f.weights.length} grosor${f.weights.length === 1 ? '' : 'es'}` }),
      f.offline ? h('span', { class: 'badge', text: 'incluida' }) : null,
      h('span', { class: 'fp-src', text: `${FONT_SOURCES.find((x) => x.id === f.src)?.label || 'Google Fonts'} · ${f.license}`, title: 'Origen y licencia' })));
  const pick = () => { dlg.returnValue = f.family; dlg.close(f.family); };
  el.addEventListener('click', pick);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  return el;
}

function renderMine() {
  const fams = projectFamilies();
  const others = deviceFamilies();
  const upload = h('button', { type: 'button', class: 'with-icon small' }, icon('plus', { size: 16 }), h('span', { text: 'Subir tipografía (TTF, OTF, WOFF, WOFF2)…' }));
  upload.addEventListener('click', async () => { if (await pickFontFiles()) render(); });
  const own = (family, css, faces, pick) => {
    const b = h('button', { type: 'button', class: `chip fp-own${family === filters.current ? ' on' : ''}`, title: `${family} · ${facesText(faces)}` },
      h('span', { text: family, style: { fontFamily: `'${css}'` } }));
    b.addEventListener('click', async () => { await pick?.(); dlg.returnValue = family; dlg.close(family); });
    return b;
  };
  const items = fams.map(([family, faces]) => {
    const del = h('button', { type: 'button', class: 'icon ghost', title: `Quitar «${family}» del proyecto`, 'aria-label': `Quitar ${family}` }, icon('x', { size: 15 }));
    del.addEventListener('click', () => { if (removeFromProject(family)) render(); });
    return h('span', { class: 'fp-own-wrap' }, own(family, family, faces), del);
  });
  ui.mine.replaceChildren(
    h('span', { class: 'muted fp-label', text: 'Tipografías propias:' }),
    ...items, ...others.map(([family, faces]) => own(family, devicePreview(family), faces, () => useDeviceFont(family))), upload,
    fams.length || others.length ? '' : h('small', { class: 'muted', text: 'Se incluyen en el proyecto y quedan disponibles en este equipo para otros proyectos.' }));
}

function render() {
  const { grid, cats, tags, sources, count, sample } = ui;
  renderMine();
  sources.replaceChildren(
    h('span', { class: 'muted fp-label', text: 'Origen:' }),
    ...FONT_SOURCES.map((x) => chip(x.label, filters.src === x.id, () => { filters.src = filters.src === x.id ? '' : x.id; render(); })));
  cats.replaceChildren(
    chip('Todas', !filters.cat, () => { filters.cat = ''; render(); }),
    chip('Incluidas (sin conexión)', filters.cat === 'offline', () => { filters.cat = 'offline'; render(); }),
    chip('En este proyecto', filters.cat === 'used', () => { filters.cat = 'used'; render(); }),
    ...FONT_CATEGORIES.map((c) => chip(c.label, filters.cat === c.id, () => { filters.cat = filters.cat === c.id ? '' : c.id; render(); })));
  tags.replaceChildren(
    h('span', { class: 'muted fp-label', text: 'Estilo:' }),
    ...FONT_TAGS.map((t) => chip(t.label, filters.tag === t.id, () => { filters.tag = filters.tag === t.id ? '' : t.id; render(); })));

  const list = matches();
  count.textContent = `${list.length} tipografías`;
  const text = sample.value || 'Aa';
  observer?.disconnect();
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const p = e.target;
      observer.unobserve(p);
      loadPreviewFont(p._font, text).then((ok) => {
        p.classList.remove('loading');
        if (ok) p.style.fontFamily = `'${previewFamily(p._font.family)}'`;
        else p.classList.add('offline');
      });
    }
  }, { root: grid, rootMargin: '200px' });
  grid.replaceChildren();
  grid.scrollTop = 0;
  let shown = 0;
  const more = () => {
    const slice = list.slice(shown, shown + PAGE);
    shown += slice.length;
    for (const f of slice) {
      const c = card(f, text);
      grid.insertBefore(c, sentinel);
      const p = c.querySelector('.fp-preview');
      if (p._font) observer.observe(p);
    }
    if (shown >= list.length) sentinel.remove();
  };
  const sentinel = h('div', { class: 'fp-sentinel' });
  grid.appendChild(sentinel);
  if (!list.length) grid.prepend(h('p', { class: 'muted', text: 'Ninguna tipografía coincide con la búsqueda.' }));
  new IntersectionObserver((entries, obs) => {
    if (!sentinel.isConnected) { obs.disconnect(); return; }
    if (entries.some((e) => e.isIntersecting)) more();
  }, { root: grid, rootMargin: '400px' }).observe(sentinel);
  more();
}

/** Abre el selector. Resuelve con la familia elegida (ya cargada) o null. */
export async function openFontPicker(current = '') {
  if (!dlg) build();
  filters.current = current;
  ui.sample.value = previewText();
  dlg.returnValue = '';
  render();
  dlg.showModal();
  if (matchMedia('(hover: hover)').matches) ui.search.focus(); // en el móvil saldría el teclado encima
  const family = await new Promise((r) => { resolveFn = r; });
  if (family && !isBundled(family) && !isUserFont(family)) await loadCustomFonts([family]);
  return family || null;
}

/** Botón que muestra la tipografía actual (en su letra) y abre el selector. */
export function fontButton(family, onPick, { placeholder = 'Elegir…' } = {}) {
  const b = h('button', { type: 'button', class: 'font-button', title: 'Cambiar tipografía' },
    h('span', { class: 'fb-name', text: family || placeholder, style: { fontFamily: family ? `'${family}'` : 'inherit' } }),
    h('span', { class: 'fb-more', text: 'Aa ▾' }));
  b.addEventListener('click', async () => {
    const f = await openFontPicker(family);
    if (f) onPick(f);
  });
  return b;
}
