// «Mis plantillas»: guardar el diseño abierto, volver a usarlo en otro disco y compartirlo
// en un archivo. Viven en IndexedDB (igual en Windows y en la web); las que guardaban las
// versiones anteriores se siguen leyendo de donde estaban.
import { tr } from './i18n.js';
import { store, commit, addAsset, savedAssets, usedAssets } from './store.js';
import { h, button, row, select, textInput, textArea, toggle, toast } from './ui.js';
import { icon } from './icons.js';
import { tx } from './idb.js';
import { thumbOf } from './library.js';
import { getTemplate } from '../shared/templates/index.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { newId } from '../shared/tracklist.js';
import { searchText } from '../shared/style-library.js';
import { makeDesign, writePack, readPack, fromOldTemplate, freshAssets, applyDesign, hasPhotos, LICENSES } from '../shared/template-pack.js';

let mine = []; // { id, name, thumb, state, assets, at, pack? } y, de antes, { old: archivo }

export async function refreshUserTemplates() {
  const [own, old] = await Promise.all([
    tx('designs', 'readonly', (s) => s.getAll()).catch(() => []),
    window.api.listTemplates().catch(() => []),
  ]);
  mine = [...(own || []).sort((a, b) => b.at - a.at), ...old.map((t) => { const d = fromOldTemplate(t); return d && { ...d, id: `old:${t.file}`, old: t.file }; }).filter(Boolean)];
}
export const userTemplates = () => mine;
const redraw = () => commit(() => {}, { rebuild: 'design' });
const put = async (d) => { const id = newId('ds'); await tx('designs', 'readwrite', (s) => s.put({ ...d, id, at: Date.now() }, id)); };

/** Diálogo pequeño con formulario. `onOk` devuelve false para no cerrarlo. */
function form(title, body, ok, onOk) {
  const dlg = h('dialog', { class: 'small-dialog', 'aria-label': title }, h('h2', { text: title }), ...body,
    h('footer', { class: 'dialog-actions' }, h('span', { class: 'spacer' }), button('Cancelar', () => dlg.close(), { class: 'ghost' }),
      button(ok, async () => { if ((await onOk()) !== false) dlg.close(); }, { class: 'primary' })));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
}

export function saveCurrentDesign() {
  const v = { name: '', photos: true, layers: true };
  const { state } = store;
  form('Guardar como plantilla', [
    h('p', { text: `Guarda el diseño completo de este disco («${tr(getTemplate(state.templateId).name)}», con los colores, las tipografías, la caja y la pegatina), sin las canciones ni los datos.` }),
    row('Nombre', textInput('', (x) => { v.name = x; }, { placeholder: 'Mis recopilatorios' })),
    hasPhotos(state) ? toggle(true, (x) => { v.photos = x; }, 'Incluir las fotos') : null,
    state.layers.length ? toggle(true, (x) => { v.layers = x; }, 'Incluir los elementos añadidos') : null,
  ].filter(Boolean), 'Guardar', async () => {
    if (!v.name.trim()) { toast('Escribe un nombre.', 'warn'); return false; }
    try {
      const thumb = await thumbOf({ ...state, booklet: { ...state.booklet, enabled: false, pages: 0 } }, usedAssets(), { fonts: true });
      await put(makeDesign(state, savedAssets(), { ...v, thumb }));
    } catch { toast('Este navegador no permite guardar plantillas.', 'bad'); return false; }
    await refreshUserTemplates();
    redraw();
    toast(`Plantilla «${v.name.trim()}» guardada en este equipo.`, 'ok');
    return true;
  });
}

export async function useDesign(d) {
  const fresh = freshAssets(d, () => newId('img'));
  await loadCustomFonts(fresh.state.customFonts);
  for (const [id, url] of Object.entries(fresh.assets)) addAsset(id, url);
  commit((s) => { Object.assign(s, applyDesign(fresh, s)); }, { rebuild: true });
  toast(`Plantilla «${d.name}» aplicada. Ctrl+Z para deshacer.`, 'ok');
}

async function removeDesign(d) {
  if (!confirm(`¿Quieres borrar la plantilla «${d.name}»? Los discos que la usan no cambian.`)) return;
  if (d.old) await window.api.deleteTemplate(d.old); else await tx('designs', 'readwrite', (s) => s.delete(d.id));
  await refreshUserTemplates();
  redraw();
}

function share() {
  let who = '';
  try { who = localStorage.getItem('cdb-pack-author') || ''; } catch { /* sin almacenamiento */ }
  const v = { name: mine.length === 1 ? mine[0].name : '', author: who, license: LICENSES[0].id, about: '', ids: new Set(mine.map((d) => d.id)) };
  const fonts = () => mine.some((d) => v.ids.has(d.id) && d.state.userFonts.length);
  const note = h('p', { class: 'help' });
  const paint = () => { note.textContent = `Las fotos${fonts() ? ' y las tipografías que has subido' : ''} se incluyen en el archivo. Comparte solo contenido propio o que tengas permiso para distribuir.`; };
  paint();
  form('Compartir plantillas', [
    h('div', { class: 'pack-list' }, ...mine.map((d) => toggle(true, (on) => { if (on) v.ids.add(d.id); else v.ids.delete(d.id); paint(); }, d.name))),
    row('Nombre del paquete', textInput(v.name, (x) => { v.name = x; }, { placeholder: 'Mis plantillas' })),
    row('Autor', textInput(v.author, (x) => { v.author = x; }, { placeholder: 'Nombre o firma' })),
    row('Licencia', select(v.license, LICENSES.map((l) => ({ value: l.id, label: l.name })), (x) => { v.license = x; })),
    row('Descripción', textArea('', (x) => { v.about = x; }, { rows: 2 })), note,
  ], 'Guardar archivo', async () => {
    const designs = mine.filter((d) => v.ids.has(d.id));
    if (!designs.length) { toast('Selecciona al menos una plantilla.', 'warn'); return false; }
    try { localStorage.setItem('cdb-pack-author', v.author); } catch { /* sin almacenamiento */ }
    const name = v.name.trim() || 'Mis plantillas';
    const path = await window.api.saveTextFile({ data: writePack({ ...v, name, designs }), suggestedName: name, extension: 'cdtemplate', mime: 'application/json', filterName: 'Plantillas de Disc Studio' });
    if (!path) return false;
    toast(designs.length === 1 ? 'Plantilla guardada en un archivo.' : `${designs.length} plantillas guardadas en un archivo.`, 'ok');
    return true;
  });
}

const MAX_FILE = 200 * 1024 * 1024;
/** Instala un .cdtemplate (elegido o soltado en la ventana), enseñando antes qué trae. */
export async function installPack(file) {
  if (file.size > MAX_FILE) { toast('El archivo supera el tamaño máximo de un paquete de plantillas.', 'bad'); return; }
  const pack = readPack(await file.text());
  if (!pack.ok) {
    toast({ newer: 'El archivo se creó con una versión más reciente de Disc Studio. Actualiza la aplicación.', empty: 'El archivo no contiene ninguna plantilla compatible con esta versión.', other: 'El archivo no contiene plantillas de Disc Studio.' }[pack.reason], 'bad', 7000);
    return;
  }
  form(pack.name, [
    h('p', { text: [pack.author && `De ${pack.author}.`, pack.license && `Licencia: ${pack.license}.`].filter(Boolean).join(' ') || 'Autor no indicado.' }),
    pack.about ? h('p', { text: pack.about }) : null,
    h('ul', { class: 'pack-pics' }, ...pack.designs.map((d) => h('li', {}, d.thumb ? h('img', { src: d.thumb, alt: '' }) : icon('template', { size: 28 }), h('span', { text: d.name })))),
    pack.skipped ? h('p', { class: 'help', text: pack.skipped === 1 ? 'Hay otra que no es compatible con esta versión.' : `Hay otras ${pack.skipped} que no son compatibles con esta versión.` }) : null,
  ].filter(Boolean), pack.designs.length === 1 ? 'Añadir' : `Añadir las ${pack.designs.length}`, async () => {
    try {
      for (const d of [...pack.designs].reverse()) await put({ ...d, pack: { name: pack.name, author: pack.author, license: pack.license } });
    } catch { toast('No hay espacio suficiente en este equipo para guardarlas.', 'bad'); return false; }
    await refreshUserTemplates();
    redraw();
    toast('Plantillas añadidas a «Mis plantillas».', 'ok');
    return true;
  });
}

function pickPack() {
  const input = h('input', { type: 'file', accept: '.cdtemplate,.json,application/json' });
  input.addEventListener('change', () => { if (input.files[0]) installPack(input.files[0]); });
  input.click();
}

/** Sección «Mis plantillas» de la galería. */
export function userTemplatesSection() {
  const cards = mine.map((d) => {
    const by = [d.pack?.author && `de ${d.pack.author}`, d.pack?.license].filter(Boolean).join(' · ');
    const use = h('button', { type: 'button', class: 'mine-use', title: [d.name, by].filter(Boolean).join(', ') },
      h('span', { class: 'mine-pic' }, d.thumb ? h('img', { src: d.thumb, alt: '' }) : icon('template', { size: 28 })), h('b', { text: d.name, 'data-raw': '' }), h('small', { text: by || getTemplate(d.state.templateId).name }));
    use.addEventListener('click', () => useDesign(d));
    return h('div', { class: 'gallery-card mine', 'data-search': searchText(`${d.name} ${by} ${d.pack?.name || ''} mis plantillas`) }, use,
      button('Borrar', () => removeDesign(d), { class: 'icon small ghost icon-only mine-x', icon: 'trash', title: `Borrar «${d.name}»` }));
  });
  return h('section', { class: 'panel-section gallery-cat', 'data-cat': 'Propias' }, h('h3', { text: 'Mis plantillas' }),
    h('div', { class: 'gallery-grid' }, ...cards));
}
/** Sus botones, siempre a la vista. */
export const userTemplatesTools = () => h('section', { class: 'panel-section' }, mine.length ? null : h('h3', { text: 'Mis plantillas' }),
  mine.length ? null : h('p', { class: 'help', text: 'Guarda el diseño de este disco para usarlo en otros o compartirlo.' }),
  h('div', { class: 'toolbar' }, button('Guardar este diseño…', saveCurrentDesign, { icon: 'save' }), button('Añadir desde un archivo…', pickPack, { icon: 'open' }),
    mine.length ? button('Compartir…', share, { icon: 'export' }) : null));
