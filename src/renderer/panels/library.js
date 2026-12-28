// Biblioteca de «Elementos»: formas, iconos, gráficos generativos, texturas y lo que guarda
// cada uno. Todo se añade como capa del editor libre, en la parte del disco que se esté viendo.
import { store, commit, addAsset, originalAsset } from '../store.js';
import { h, section, button, toast, prompt } from '../ui.js';
import { icon } from '../icons.js';
import { tr } from '../i18n.js';
import { tx } from '../idb.js';
import { newId } from '../../shared/tracklist.js';
import { searchHit, searchText } from '../../shared/style-library.js';
import { normalizeLayers, panelSize } from '../../shared/layers.js';
import { prepareTracks } from '../../shared/render.js';
import { currentStyle } from '../../shared/model.js';
import { SHAPES, SHAPE_GROUPS, shapeSvg } from '../../shared/shapes.js';
import { GENERATORS, GEN_GROUPS, cleanParams, generatorEl, seedFrom } from '../../shared/generators/index.js';
import { addLayer, getSelectedLayers, insertLayers, currentPanel } from './layers.js';
import { firstPhoto } from './generators.js';
import { importShape } from '../shape-tools.js';

const GROUPS = [...SHAPE_GROUPS, ...GEN_GROUPS, ['mine', 'Mis recursos']];
const TABS = [['all', 'Todo'], ['shapes', 'Formas'], ['icon', 'Iconos'], ['gen', 'Gráficos'], ['texture', 'Texturas'], ['mine', 'Míos']];
const TAB_OF = { shape: 'shapes', line: 'shapes', icon: 'icon', image: 'gen', math: 'gen', music: 'gen', audio: 'gen', texture: 'texture', mine: 'mine' };
let tab = 'all';
let query = '';
let mine = null; // [{ id, name, layers, assets, looks, at }]

// ------------------------------------------------------------- añadir

function addShape(s) { addLayer('shape', { shape: s.id, ...(s.group === 'line' ? { w: 40, h: 14 } : {}) }); }

function addGenerator(g) {
  const page = panelSize(currentPanel());
  const whole = g.group === 'texture';
  const params = { ...(g.params.some((d) => d.key === 'seed') ? { seed: seedFrom(store.state.disc.title || g.id) } : {}) };
  const phrase = [store.state.disc.artist, store.state.disc.title].filter(Boolean).join(' · ');
  if (g.id === 'letras' && phrase) params.text = `${phrase} · `;
  addLayer('gen', {
    gen: g.id, params: cleanParams(g.id, params), asset: g.needs === 'image' ? firstPhoto() : null,
    ...(whole ? { x: page.w / 2, y: page.h / 2, w: page.w, h: page.h } : { w: 70, h: g.group === 'audio' ? 30 : 70 }),
  });
}

async function loadMine() {
  mine = ((await tx('resources', 'readonly', (s) => s.getAll()).catch(() => [])) || []).sort((a, b) => b.at - a.at);
}

/** Guarda lo elegido en el lienzo, con sus fotos, para usarlo en otros discos. */
export async function saveResource(ids = getSelectedLayers()) {
  const { state } = store;
  const layers = state.layers.filter((l) => ids.includes(l.id)).map((l) => ({ ...l }));
  if (!layers.length) return;
  const name = await prompt('Guardar en la biblioteca', 'Nombre del recurso:', layers[0].name || '');
  if (!name?.trim()) return;
  const used = layers.map((l) => l.asset).filter((id) => id && store.assets[id]);
  const item = {
    id: newId('rs'), name: name.trim().slice(0, 80), at: Date.now(), layers,
    assets: Object.fromEntries(used.map((id) => [id, originalAsset(id)])),
    looks: Object.fromEntries(used.filter((id) => state.images.looks?.[id]).map((id) => [id, state.images.looks[id]])),
    views: Object.fromEntries(used.filter((id) => state.images.views?.[id]).map((id) => [id, state.images.views[id]])),
  };
  try { await tx('resources', 'readwrite', (s) => s.put(item, item.id)); } catch { toast('Este navegador no permite guardar recursos.', 'bad'); return; }
  await loadMine();
  repaint();
  toast(`«${item.name}» guardado en «Mis recursos».`, 'ok');
}

function addMine(item) {
  const names = new Map(Object.keys(item.assets || {}).map((id) => [id, newId('img')]));
  for (const [id, url] of Object.entries(item.assets || {})) addAsset(names.get(id), url);
  const layers = normalizeLayers(item.layers).map((l) => ({ ...l, asset: names.get(l.asset) || null }));
  const move = (from) => Object.fromEntries(Object.entries(from || {}).map(([id, v]) => [names.get(id), v]));
  insertLayers(layers, { panel: currentPanel(), also: (s) => { s.images.looks = { ...s.images.looks, ...move(item.looks) }; s.images.views = { ...s.images.views, ...move(item.views) }; } });
}

async function removeMine(item) {
  await tx('resources', 'readwrite', (s) => s.delete(item.id));
  await loadMine();
  repaint();
  toast(`«${item.name}» quitado de «Mis recursos».`, 'info');
}

// ------------------------------------------------------------- pintar

const card = (name, thumb, onClick, attrs = {}) => {
  const b = h('button', { type: 'button', class: 'lib-card', ...attrs }, h('span', { class: 'lib-thumb' }, thumb), h('span', { class: 'lib-name', text: name, ...(attrs['data-mine'] ? { 'data-raw': '' } : {}) }));
  b.addEventListener('click', onClick);
  return b;
};

/** Miniatura de un generador: se dibuja al acercarse a la vista, con las canciones del disco. */
const seen = 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); e.target._draw(); }
}, { rootMargin: '120px' }) : null;
function genThumb(g) {
  const el = h('span', { class: 'lib-gen' });
  if (g.thumbBack) el.style.background = g.thumbBack;
  if (g.needs === 'audio') { el.appendChild(icon('tracks', { size: 26 })); return el; }
  el._draw = () => {
    try {
      const { state } = store;
      const own = state.tracks.length ? prepareTracks(state, currentStyle(state)) : [];
      const tracks = own.some((t) => t.seconds) ? own : [210, 254, 187, 305, 232, 198, 276, 221].map((seconds) => ({ seconds }));
      el.appendChild(generatorEl(g.id, { ...g.thumb, seed: 7 }, { w: 60, h: 60 }, { tracks, sample: true }));
    } catch (err) { console.warn(err); }
  };
  if (seen) seen.observe(el); else el._draw();
  return el;
}
const shapeThumb = (s) => { const [w, hh] = s.group === 'line' ? [40, 14] : [30, 30]; return h('span', { class: `lib-shape${s.group === 'line' ? ' long' : ''}`, innerHTML: shapeSvg(s, { fill: 'currentColor', w, h: hh }) }); };

function mineThumb(item) {
  const l = item.layers[0];
  if (l.type === 'shape') return shapeThumb(SHAPES.find((s) => s.id === l.shape) || { d: normalizeLayers([l])[0]?.d });
  if (l.type === 'gen') { const g = GENERATORS.find((x) => x.id === l.gen); return g ? genThumb({ ...g, thumb: l.params }) : icon('sparkles', { size: 24 }); }
  if (l.type === 'image' && item.assets[l.asset]) return h('img', { src: item.assets[l.asset], alt: '', loading: 'lazy' });
  return icon({ text: 'text', qr: 'qr', rect: 'square', ellipse: 'circle', line: 'line' }[l.type] || 'layers', { size: 24 });
}

let host = null;
function repaint() { if (host?.isConnected) paint(); }

function paint() {
  const q = query.trim();
  // Vale en español y en el idioma de la interfaz.
  const hit = (...words) => !q || searchHit(searchText(words.flatMap((w) => [w, tr(w)]).join(' ')), q);
  const inTab = (g) => q || tab === 'all' || TAB_OF[g] === tab;
  const blocks = [];
  for (const [g, title] of GROUPS) {
    if (!inTab(g)) continue;
    let cards;
    if (g === 'mine') {
      cards = (mine || []).filter((m) => !q || searchHit(searchText(m.name), q)).map((m) => h('div', { class: 'lib-mine' }, card(m.name, mineThumb(m), () => addMine(m), { 'data-mine': m.id }),
        button('✕', () => removeMine(m), { class: 'icon small ghost lib-del', title: 'Quitar de la biblioteca' })));
      if (!cards.length && !q && tab === 'mine') { blocks.push(h('p', { class: 'muted', text: 'Elige algo en el lienzo y pulsa «Guardar en la biblioteca» en sus propiedades: lo tendrás aquí en todos tus discos.' })); continue; }
    } else {
      cards = [...SHAPES.filter((s) => s.group === g && hit(s.name, title)).map((s) => card(s.name, shapeThumb(s), () => addShape(s), { 'data-shape': s.id, title: s.name })),
        ...GENERATORS.filter((x) => x.group === g && hit(x.name, x.description, title)).map((x) => card(x.name, genThumb(x), () => addGenerator(x), { 'data-gen-add': x.id, title: x.description }))];
    }
    if (cards.length) blocks.push(h('h4', { class: 'lib-title', text: title }), h('div', { class: `lib-grid${['shape', 'line', 'icon'].includes(g) ? ' small' : ''}` }, ...cards));
  }
  host.replaceChildren(...(blocks.length ? blocks : [h('p', { class: 'muted', text: 'Nada con ese nombre.' })]));
}

export function librarySection() {
  const search = h('input', { type: 'search', class: 'lib-search', placeholder: 'Buscar en la biblioteca', 'aria-label': 'Buscar en la biblioteca', value: query });
  search.addEventListener('input', () => { query = search.value; paint(); });
  const tabs = h('div', { class: 'gallery-chips lib-tabs', role: 'group', 'aria-label': 'Tipo de recurso' }, ...TABS.map(([id, label]) => {
    const b = h('button', { type: 'button', class: `chip${tab === id ? ' on' : ''}`, 'aria-pressed': String(tab === id), text: label });
    b.addEventListener('click', () => { tab = id; for (const x of tabs.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); } paint(); });
    return b;
  }));
  host = h('div', { class: 'lib-list' });
  paint();
  if (!mine) loadMine().then(repaint);
  return section('Biblioteca', search, tabs, button('Importar una forma…', importShape, { icon: 'plus', class: 'wide-btn', title: 'La silueta de un PNG con fondo transparente o de un SVG' }), host);
}
