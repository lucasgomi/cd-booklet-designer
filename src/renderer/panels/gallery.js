// Pestaña «Plantilla»: galería con miniaturas en vivo (con tus datos) de
// todas las plantillas y de los estilos incluidos de la actual.
import { store, commit } from '../store.js';
import { h, section, button, toast } from '../ui.js';
import { icon } from '../icons.js';
import { renderFitted, mountSheet } from '../../shared/render.js';
import { TEMPLATES, getTemplate, templateCategories } from '../../shared/templates/index.js';
import { currentStyle, PANEL_MM } from '../../shared/model.js';
import { switchTemplate } from './design.js';

const PX_PER_MM = 96 / 25.4;
const CACHE_LIMIT = 120;
const cache = new Map(); // clave -> nodo ya maquetado (se clona al reutilizar)
let observer = null;

function dataKey(state) {
  return JSON.stringify([state.disc, state.tracks, state.images.background, state.images.photos, state.groups, state.colorByGroup, state.customFonts]);
}

/** Pinta la miniatura dentro de `box` (que ya está en el DOM y visible). */
function fill(box) {
  const { templateId } = box.dataset;
  const style = JSON.parse(box.dataset.style);
  const key = `${templateId}|${box.dataset.style}|${dataKey(store.state)}`;
  const scale = box.clientWidth / (PANEL_MM * PX_PER_MM);
  let inner = cache.get(key);
  if (inner) {
    inner = inner.cloneNode(true);
    inner.style.transform = `scale(${scale})`;
    box.replaceChildren(inner);
    return;
  }
  const st = {
    ...store.state,
    templateId,
    styles: { ...store.state.styles, [templateId]: style },
    booklet: { enabled: false, coverSide: 'right' },
    images: { ...store.state.images, stickers: [] },
  };
  inner = h('div', { class: 'thumb-inner', style: { transform: `scale(${scale})` } });
  box.replaceChildren(inner);
  try {
    renderFitted(st, store.assets, { editor: false }, (sheet) => mountSheet(inner, sheet));
  } catch (err) {
    box.replaceChildren(h('span', { class: 'muted', text: 'Sin vista previa' }));
    console.warn(err);
    return;
  }
  cache.set(key, inner.cloneNode(true));
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
}

function thumbBox(templateId, style) {
  const box = h('div', { class: 'thumb-box', 'data-template-id': templateId, 'data-style': JSON.stringify(style) });
  observer?.observe(box);
  return box;
}

// Favoritas: se guardan en el equipo (no en el proyecto).
const FAV_KEY = 'cdb-favs';
const favs = new Set((() => { try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; } })());
const saveFavs = () => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch { /* sin almacenamiento */ } };
let query = '';
let filterCat = '';

function card({ templateId, style, label, sub, active, onClick, title, fav = false, cat = '' }) {
  const el = h('div', { class: `gallery-card${active ? ' active' : ''}`, role: 'button', tabindex: 0, title: title || label, 'data-search': `${label} ${title || ''} ${cat}`.toLowerCase() },
    thumbBox(templateId, style),
    h('span', { class: 'gallery-label' }, h('b', { text: label }), sub ? h('small', { text: sub }) : null));
  el.addEventListener('click', (e) => { if (!e.target.closest('.fav-btn')) onClick(); });
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); onClick(); } });
  if (fav) {
    const on = favs.has(templateId);
    const star = h('button', { type: 'button', class: `fav-btn${on ? ' on' : ''}`, title: on ? 'Quitar de favoritas' : 'Añadir a favoritas', 'aria-pressed': String(on) }, icon('star', { size: 16 }));
    star.addEventListener('click', () => {
      if (favs.has(templateId)) favs.delete(templateId); else favs.add(templateId);
      saveFavs();
      renderGalleryPanel(star.closest('.tab-body') || document.getElementById('tab-gallery'));
    });
    el.appendChild(star);
  }
  return el;
}

/** Oculta las plantillas que no encajan con la búsqueda o la categoría (sin repintar). */
function applyFilter(root) {
  const q = query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let shown = 0;
  for (const sec of root.querySelectorAll('.gallery-cat')) {
    const catOk = !filterCat || sec.dataset.cat === filterCat;
    let any = 0;
    for (const c of sec.querySelectorAll('.gallery-card')) {
      const ok = catOk && (!q || c.dataset.search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q));
      c.hidden = !ok;
      if (ok) any += 1;
    }
    sec.hidden = !any;
    shown += sec.dataset.cat === 'Favoritas' ? 0 : any;
  }
  const empty = root.querySelector('.gallery-empty');
  if (empty) empty.hidden = shown > 0;
}

function applyPreset(tpl, preset) {
  commit((s) => {
    s.templateId = tpl.id;
    s.styles[tpl.id] = { ...tpl.defaults, ...preset.style };
  }, { rebuild: true });
  toast(`«${tpl.name} · ${preset.name}» aplicado. Ctrl+Z para deshacer.`, 'ok');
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

export function renderGalleryPanel(root) {
  observer?.disconnect();
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      observer.unobserve(e.target);
      fill(e.target);
    }
  }, { root, rootMargin: '200px' });

  const tpl = getTemplate(store.state.templateId);
  const style = currentStyle(store.state);
  const styleJson = JSON.stringify(style);
  root.replaceChildren();

  root.appendChild(section(`Estilos de «${tpl.name}»`,
    h('div', { class: 'gallery-grid' }, ...(tpl.presets?.length ? tpl.presets : [{ name: 'Por defecto', style: {} }]).map((p) => {
      const st = { ...tpl.defaults, ...p.style };
      return card({
        templateId: tpl.id, style: st, label: p.name, active: JSON.stringify(st) === styleJson,
        onClick: () => applyPreset(tpl, p), title: `Aplicar «${p.name}»: cambia colores y letras, no tus datos`,
      });
    })),
    h('div', { class: 'toolbar' },
      button('Sorpréndeme', surprise, { class: 'primary', icon: 'shuffle', title: 'Plantilla y estilo al azar (Ctrl+Z para volver)' }),
      button('Ajustar a mano en «Diseño» →', () => document.querySelector('#tabs [data-tab="design"]').click()))));

  // Buscador y categorías.
  const cats = templateCategories();
  const search = h('input', { type: 'search', class: 'gallery-search', placeholder: `Buscar entre ${TEMPLATES.length} plantillas…`, value: query, 'aria-label': 'Buscar plantilla' });
  search.addEventListener('input', () => { query = search.value; applyFilter(root); });
  const chip = (name, label = name) => {
    const b = h('button', { type: 'button', class: `chip${filterCat === name ? ' on' : ''}`, text: label, 'aria-pressed': String(filterCat === name) });
    b.addEventListener('click', () => {
      filterCat = filterCat === name ? '' : name;
      for (const x of root.querySelectorAll('.gallery-chips .chip')) { const on = x === b && filterCat === name; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }
      root.querySelector('.gallery-chips .chip[data-all]')?.classList.toggle('on', !filterCat);
      applyFilter(root);
    });
    return b;
  };
  const all = h('button', { type: 'button', class: `chip${filterCat ? '' : ' on'}`, text: 'Todas', 'data-all': '1' });
  all.addEventListener('click', () => { filterCat = ''; for (const x of root.querySelectorAll('.gallery-chips .chip')) x.classList.toggle('on', x === all); applyFilter(root); });
  root.appendChild(h('div', { class: 'gallery-tools' },
    h('label', { class: 'gallery-search-wrap' }, icon('search', { size: 16 }), search),
    h('div', { class: 'gallery-chips' }, all, ...(favs.size ? [chip('Favoritas', '★ Favoritas')] : []), ...cats.map((c) => chip(c.name)))));

  const tplCard = (t) => {
    // Cada plantilla se ve con el estilo que tenga ya en el proyecto (o el suyo por defecto).
    const st = { ...t.defaults, ...(store.state.styles[t.id] || {}) };
    return card({ templateId: t.id, style: st, label: t.name, active: t.id === tpl.id, onClick: () => switchTemplate(t.id), title: t.description, fav: true, cat: t.category || 'Clásicas' });
  };
  const favList = TEMPLATES.filter((t) => favs.has(t.id));
  for (const cat of [...(favList.length ? [{ name: 'Favoritas', templates: favList }] : []), ...cats]) {
    const sec = section(cat.name === 'Favoritas' ? '★ Favoritas' : `${cat.name} · ${cat.templates.length}`, h('div', { class: 'gallery-grid' }, ...cat.templates.map(tplCard)));
    sec.classList.add('gallery-cat');
    sec.dataset.cat = cat.name;
    root.appendChild(sec);
  }
  root.appendChild(h('p', { class: 'empty gallery-empty', hidden: true, text: 'Ninguna plantilla encaja con la búsqueda.' }));
  applyFilter(root);
  root.appendChild(h('p', { class: 'help', text: 'Las miniaturas usan tus canciones e imágenes. Cambiar de plantilla no borra los ajustes de las demás: cada una recuerda los suyos.' }));
}
