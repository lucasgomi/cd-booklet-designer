// Colección abierta: qué discos tiene, añadir otro, pasar de uno a otro, llevar el diseño a
// los demás y elegir cuál va en cada pegatina. Los discos viven en la biblioteca de
// recientes (library.js), cada uno con sus versiones; aquí no hay más datos que ésos.
import { store, commit, savedAssets } from './store.js';
import { h, button, section, row, textInput, numberInput, select, toggle, toast } from './ui.js';
import { icon } from './icons.js';
import { listProjects, getProject, saveNewProject, flushLibrary, updateProject, projectName } from './library.js';
import { readProjectFile, assetIds } from '../shared/project-file.js';
import { discOrder, nextDisc, newDisc, shareDesign, MAX_DISCS } from '../shared/collection.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { homeActions } from './spaces/home.js';
import { bakeAssets } from './photo-looks.js';
import { pieceThumb } from './design-pics.js';
import { setDesign, designAt, sheetConfig, setSheet, freeSlots } from './printing.js';

const newId = () => `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const label = (n) => (n ? `Disco ${n}` : 'Sin número');

/** Discos de la colección abierta, por orden: [{ id, number, name, current, entry }]. */
export async function collectionDiscs() {
  const set = store.state.collection?.id;
  if (!set) return [];
  const list = (await listProjects()).filter((p) => p.set === set && p.id !== store.projectId)
    .map((p) => ({ id: p.id, number: p.disc || '', name: p.name, entry: p }));
  list.push({ id: store.projectId, number: store.state.disc.discNumber, name: projectName(store.state), current: true });
  return list.sort((a, b) => discOrder(a.number) - discOrder(b.number) || a.name.localeCompare(b.name));
}

/** Cambia los demás discos con `fn(state, assets)` → { state, assets }. Devuelve cuántos. */
async function changeOthers(fn, options) {
  let n = 0;
  for (const d of await collectionDiscs()) {
    if (d.current) continue;
    const file = readProjectFile((await getProject(d.id))?.data);
    if (!file.ok) continue;
    const next = fn(file.state, file.assets);
    if (await updateProject(d.id, next.state, next.assets, options)) n += 1;
  }
  return n;
}
/** Nombre y total: los mismos en todos. */
const syncInfo = () => {
  clearTimeout(syncInfo.t);
  const info = { ...store.state.collection };
  syncInfo.t = setTimeout(() => {
    if (store.state.collection?.id === info.id) changeOthers((state, assets) => ({ state: { ...state, collection: { ...info, id: state.collection.id } }, assets }));
  }, 700);
};

async function addDisc() {
  if (!store.state.collection) {
    commit((s) => {
      s.collection = { id: newId(), name: s.disc.title, discs: 1 };
      if (!s.disc.discNumber) s.disc.discNumber = '1';
    }, { rebuild: true });
  }
  const discs = await collectionDiscs();
  const number = nextDisc(discs.map((d) => d.number));
  const total = Math.min(MAX_DISCS, Math.max(store.state.collection.discs, discs.length + 1, number));
  commit((s) => { s.collection.discs = total; }, { rebuild: 'disc' });
  if (!(await flushLibrary())) { toast('Este navegador no permite guardar proyectos en el equipo. Utiliza «Guardar como…» con cada disco.', 'bad', 8000); return; }
  await changeOthers((state, assets) => ({ state: { ...state, collection: { ...state.collection, discs: total } }, assets }));
  const state = newDisc(store.state, number, total);
  const entry = await saveNewProject(state, projectName(state), savedAssets(state));
  if (entry && await homeActions().switchTo(entry)) toast(`Disco ${number} creado con el mismo diseño. Añade sus canciones.`, 'ok', 6000);
}

/** «Poner este diseño en los demás»: qué se lleva y a cuántos. */
function askShare(count) {
  const what = { photos: true, layers: true };
  let done = false;
  const dlg = h('dialog', { class: 'small-dialog', 'aria-labelledby': 'share-title' },
    h('h2', { id: 'share-title', text: 'Aplicar este diseño a los demás discos' }),
    h('p', { text: `Se aplicarán la plantilla, los colores, las tipografías, la caja y la pegatina a ${count === 1 ? 'el otro disco' : `los otros ${count} discos`}. Las canciones y los datos no cambian.` }),
    toggle(true, (v) => { what.photos = v; }, 'Incluir las fotos'),
    toggle(true, (v) => { what.layers = v; }, 'Incluir los elementos añadidos'),
    h('p', { class: 'help', text: 'El diseño anterior se conserva en Inicio, en las versiones de cada proyecto.' }),
    h('footer', { class: 'dialog-actions' }, h('span', { class: 'spacer' }), button('Cancelar', () => dlg.close(), { class: 'ghost' }),
      button('Aplicar el diseño', () => { done = true; dlg.close(); }, { class: 'primary' })));
  document.body.appendChild(dlg);
  dlg.showModal();
  return new Promise((res) => { dlg.addEventListener('close', () => { dlg.remove(); res(done ? what : null); }, { once: true }); });
}

async function share(count) {
  const what = await askShare(count);
  if (!what) return;
  const from = store.state;
  const n = await changeOthers((to, assets) => {
    const state = shareDesign(from, to, what);
    const all = { ...assets, ...store.assets, ...store.originals };
    return { state, assets: Object.fromEntries(assetIds(state).filter((id) => all[id]).map((id) => [id, all[id]])) };
  }, { keep: 'Antes de cambiar el diseño' });
  toast(n === 1 ? 'Diseño aplicado al otro disco.' : `Diseño aplicado a ${n} discos.`, 'ok', 5000);
  homeActions().refresh?.();
}

/** Sección «Colección» de la herramienta Proyecto. */
export function collectionSection() {
  const c = store.state.collection;
  if (!c) {
    return section('Colección',
      h('p', { class: 'help', text: 'Para un recopilatorio de varios CD: crea los demás discos con este mismo diseño y pasa de uno a otro desde aquí.' }),
      button('Añadir otro disco', addDisc, { icon: 'plus', class: 'wide-btn' }));
  }
  const list = h('div', { class: 'discs', role: 'group', 'aria-label': 'Discos de la colección' });
  const shareBtn = button('Aplicar este diseño a los demás…', () => share(list.childElementCount - 1).then(paint), { icon: 'brush', class: 'wide-btn' });
  shareBtn.hidden = true;
  const paint = () => collectionDiscs().then((discs) => {
    shareBtn.hidden = discs.length < 2;
    list.replaceChildren(...discs.map((d) => {
      const b = h('button', { type: 'button', class: `disc-card${d.current ? ' on' : ''}`, 'aria-current': d.current ? 'true' : null, title: d.name },
        h('span', { class: 'disc-pic' }, d.current ? pieceThumb(store.state.booklet.enabled ? 'cover' : 'inside', 56) : d.entry.thumb ? h('img', { src: d.entry.thumb, alt: '' }) : icon('disc', { size: 28 })),
        h('span', { text: label(d.number) }));
      b.addEventListener('click', () => { if (!d.current) homeActions().switchTo(d.entry); });
      return b;
    }));
  });
  paint();
  return section('Colección',
    row('Nombre', textInput(c.name, (v) => { commit((s) => { s.collection.name = v; }, { key: 'collection.name' }); syncInfo(); }, { placeholder: 'Grandes Éxitos' })),
    row('Número total de discos', numberInput(c.discs, { min: 1, max: MAX_DISCS, step: 1 }, (v) => { commit((s) => { s.collection.discs = Math.max(1, Math.round(v) || 1); }, { key: 'collection.discs' }); syncInfo(); }), { half: true }),
    h('p', { class: 'help', text: 'Campos disponibles en los textos: {coleccion}, {disco} y {discos}. Por ejemplo, «Disco {disco} de {discos}».' }),
    list,
    h('div', { class: 'disc-actions' }, button('Añadir otro disco', addDisc, { icon: 'plus', class: 'wide-btn' }), shareBtn,
    button('Separar este disco de la colección', () => commit((s) => { s.collection = null; }, { rebuild: 'disc' }), { class: 'ghost wide-btn' })));
}

// ------------------------------------------------- pegatinas de varios discos

const cache = new Map(); // id → { at, id, name, state, assets }
async function loadDisc(d) {
  if (d.current) return null; // el abierto: siempre al día
  const had = cache.get(d.id);
  if (had?.at === d.entry.at) return had;
  const file = readProjectFile((await getProject(d.id))?.data);
  if (!file.ok) return null;
  await loadCustomFonts(file.state.customFonts);
  const out = { at: d.entry.at, id: d.id, set: d.entry.set, name: label(d.number), state: file.state, assets: await bakeAssets(file.state, file.assets) };
  cache.set(d.id, out);
  return out;
}

/** «Qué disco va en cada pegatina». Vacío si el proyecto no es de una colección. */
export function designPicker(onChange) {
  const host = h('div', { class: 'design-picker' });
  if (!store.state.collection) return host;
  const paint = async () => {
    const discs = await collectionDiscs();
    if (discs.length < 2) { host.replaceChildren(); return; }
    const { selected } = sheetConfig();
    const put = async (slot, d) => setDesign(slot, await loadDisc(d));
    const each = Math.min(discs.length, freeSlots().length);
    host.replaceChildren(h('b', { text: 'Disco de cada pegatina' }),
      ...selected.map((slot) => row(`Pegatina ${slot + 1}`, select(designAt(slot)?.id || store.projectId, discs.map((d) => ({ value: d.id, label: `${label(d.number)}${d.current ? ' (abierto)' : ''}` })),
        async (id) => { await put(slot, discs.find((d) => d.id === id)); onChange?.(); }), { half: true })),
      ...(each > 1 ? [button(each === discs.length ? 'Una de cada disco' : `Los ${each} primeros discos`, async () => {
        const slots = freeSlots().slice(0, each);
        for (const [i, slot] of slots.entries()) await put(slot, discs[i]);
        setSheet({ selected: slots });
        onChange?.();
        paint();
      }, { icon: 'disc' })] : []));
  };
  paint();
  return host;
}
