// Selector de tipografías: todo Google Fonts con buscador, filtros por tipo
// y estilo, y vista previa con tu propio texto.
import { store, commit, addAsset } from './store.js';
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { newId } from '../shared/tracklist.js';
import { inspectFont, applyUserFonts, isUserFont, USER_FONT_ACCEPT, FORMAT_MIME } from '../shared/user-fonts.js';
import { googleCatalog, FONT_CATEGORIES, FONT_TAGS, FONT_SOURCES, loadPreviewFont, previewFamily, loadCustomFonts, isBundled } from '../shared/fonts.js';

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
  return store.state.disc.title || store.state.disc.artist || 'Tu disco, tu portada';
}

function chip(label, active, onClick) {
  const b = h('button', { type: 'button', class: `chip${active ? ' on' : ''}`, text: label });
  b.addEventListener('click', onClick);
  return b;
}

function build() {
  dlg = h('dialog', { class: 'font-picker' });
  const search = h('input', { type: 'search', placeholder: 'Buscar tipografía…', class: 'fp-search' });
  const sample = h('input', { type: 'text', class: 'fp-sample', title: 'Texto de la vista previa' });
  const size = h('input', { type: 'range', min: 14, max: 56, value: 30, class: 'fp-size', title: 'Tamaño de la vista previa' });
  const sort = h('select', { class: 'fp-sort', 'aria-label': 'Orden' },
    h('option', { value: 'popular', text: 'Más populares' }),
    h('option', { value: 'az', text: 'A–Z' }),
    h('option', { value: 'new', text: 'Más nuevas' }));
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
    h('p', { class: 'help fp-note', text: 'Todas son libres para uso personal y comercial. Las marcadas «incluida» funcionan sin internet; el resto se descarga (de Google Fonts, Fontshare o Fontsource) la primera vez que la eliges.' }),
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
  const preview = h('div', { class: 'fp-preview', text });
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
      h('b', { text: f.family }),
      h('span', { class: 'muted', text: `${FONT_CATEGORIES.find((c) => c.id === f.cat)?.label || ''} · ${f.weights.length} grosor${f.weights.length === 1 ? '' : 'es'}` }),
      f.offline ? h('span', { class: 'badge', text: 'incluida' }) : null,
      h('span', { class: 'fp-src', text: `${FONT_SOURCES.find((x) => x.id === f.src)?.label || 'Google Fonts'} · ${f.license}`, title: 'Origen y licencia' })));
  const pick = () => { dlg.returnValue = f.family; dlg.close(f.family); };
  el.addEventListener('click', pick);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  return el;
}

/** Sube tipografías del equipo y las guarda dentro del proyecto. */
async function uploadFonts() {
  const input = h('input', { type: 'file', accept: USER_FONT_ACCEPT, multiple: true });
  const files = await new Promise((resolve) => {
    input.addEventListener('change', () => resolve([...input.files]));
    input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
  const added = [];
  const warnings = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = inspectFont(bytes, file.name);
    if (!info.format) { warnings.push(`«${file.name}» no es una tipografía TTF, OTF, WOFF ni WOFF2.`); continue; }
    if (info.restricted) warnings.push(`La licencia de «${info.family}» no permite incrustarla en documentos: comprueba que puedes usarla antes de imprimir o compartir el proyecto.`);
    const url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(new Blob([bytes], { type: FORMAT_MIME[info.format] })); });
    const id = newId('font');
    addAsset(id, url);
    added.push({ family: info.family, weight: info.weight, style: info.style, format: info.format, asset: id, file: file.name });
  }
  if (added.length) {
    commit((s) => {
      s.userFonts = [...(s.userFonts || []).filter((f) => !added.some((a) => a.family === f.family && a.weight === f.weight && a.style === f.style)), ...added];
    }, { rebuild: 'fonts' });
    await applyUserFonts(store.state.userFonts, store.assets);
    toast(`${added.length === 1 ? `«${added[0].family}» añadida` : `${added.length} tipografías añadidas`}: va dentro del proyecto.`, 'ok', 5000);
  }
  if (warnings.length) toast(warnings.join(' '), 'warn', 9000);
  render();
}

/** Familias propias del proyecto con sus grosores. */
function userFamilies() {
  const map = new Map();
  for (const f of store.state.userFonts || []) {
    if (!map.has(f.family)) map.set(f.family, []);
    map.get(f.family).push(f);
  }
  return [...map.entries()];
}

function renderMine() {
  const fams = userFamilies();
  const upload = h('button', { type: 'button', class: 'with-icon small' }, icon('plus', { size: 16 }), h('span', { text: 'Subir tipografía (TTF, OTF, WOFF, WOFF2)…' }));
  upload.addEventListener('click', uploadFonts);
  const items = fams.map(([family, faces]) => {
    const b = h('button', { type: 'button', class: `chip fp-own${family === filters.current ? ' on' : ''}`, title: `${family} · ${faces.map((f) => `${f.weight}${f.style === 'italic' ? ' cursiva' : ''}`).join(', ')}` },
      h('span', { text: family, style: { fontFamily: `'${family}'` } }));
    b.addEventListener('click', () => { dlg.returnValue = family; dlg.close(family); });
    const del = h('button', { type: 'button', class: 'icon ghost', title: `Quitar «${family}» del proyecto`, 'aria-label': `Quitar ${family}` }, icon('x', { size: 15 }));
    del.addEventListener('click', () => {
      if (!confirm(`¿Quitar «${family}» del proyecto? Los textos que la usen pasarán a la tipografía por defecto.`)) return;
      commit((s) => { s.userFonts = (s.userFonts || []).filter((f) => f.family !== family); }, { rebuild: 'fonts' });
      render();
    });
    return h('span', { class: 'fp-own-wrap' }, b, del);
  });
  ui.mine.replaceChildren(
    h('span', { class: 'muted fp-label', text: 'Tus tipografías:' }),
    ...items, upload,
    fams.length ? null : h('small', { class: 'muted', text: 'Se guardan dentro del proyecto, así se ven igual en otro equipo.' }));
}

function render() {
  const { grid, cats, tags, sources, count, sample } = ui;
  renderMine();
  sources.replaceChildren(
    h('span', { class: 'muted fp-label', text: 'Origen:' }),
    ...FONT_SOURCES.map((x) => chip(x.label, filters.src === x.id, () => { filters.src = filters.src === x.id ? '' : x.id; render(); })));
  cats.replaceChildren(
    chip('Todas', !filters.cat, () => { filters.cat = ''; render(); }),
    chip('Incluidas (sin internet)', filters.cat === 'offline', () => { filters.cat = 'offline'; render(); }),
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
  if (!list.length) grid.prepend(h('p', { class: 'muted', text: 'Ninguna tipografía coincide.' }));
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
