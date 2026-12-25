// «Tus tipografías»: las que sube el usuario van dentro del proyecto y, además, se
// recuerdan en este equipo (IndexedDB) para usarlas en otros sin volver a buscarlas.
import { store, commit, addAsset } from './store.js';
import { h, section, button, toast } from './ui.js';
import { tx } from './idb.js';
import { newId } from '../shared/tracklist.js';
import { inspectFont, applyUserFonts, familyUsed, USER_FONT_ACCEPT, FORMAT_MIME } from '../shared/user-fonts.js';
import { previewFamily } from '../shared/fonts.js';

const FONT_FILE = /\.(ttf|otf|woff2?)$/i;
export const isFontFile = (f) => FONT_FILE.test(f.name);
const faceKey = (f) => `${f.family}|${f.weight}|${f.style}`;
const faceName = (f) => `${f.weight}${f.style === 'italic' ? ' cursiva' : ''}`;
export const facesText = (faces) => [...faces].sort((a, b) => a.weight - b.weight).map(faceName).join(', ');

let device = []; // [{ family, weight, style, format, file, data }]
export async function refreshDeviceFonts() {
  device = (await tx('fonts', 'readonly', (s) => s.getAll()).catch(() => null)) || [];
}
const remember = (faces) => tx('fonts', 'readwrite', (s) => { for (const f of faces) s.put(f, faceKey(f)); }).catch(() => null);

const byFamily = (faces) => {
  const map = new Map();
  for (const f of faces) map.set(f.family, [...(map.get(f.family) || []), f]);
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
};
/** Familias del proyecto, con sus grosores. */
export const projectFamilies = () => byFamily(store.state.userFonts || []);
/** Las de este equipo que no están en el proyecto. */
export const deviceFamilies = () => { const here = new Set((store.state.userFonts || []).map((f) => f.family)); return byFamily(device.filter((f) => !here.has(f.family))); };

async function addToProject(faces) {
  const added = faces.map(({ data, ...f }) => { const asset = newId('font'); addAsset(asset, data); return { ...f, asset }; });
  // Antes de repintar los controles: así ya saben qué grosores tiene.
  await applyUserFonts([...store.state.userFonts, ...added], store.assets);
  const news = new Set(added.map(faceKey));
  commit((s) => { s.userFonts = [...s.userFonts.filter((f) => !news.has(faceKey(f))), ...added]; }, { rebuild: 'fonts' });
}

/** Añade archivos de tipografía al proyecto y a este equipo. Devuelve cuántos han valido. */
export async function addFontFiles(files) {
  const faces = [];
  const warnings = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = inspectFont(bytes, file.name);
    if (!info.format) { warnings.push(`«${file.name}» no es una tipografía TTF, OTF, WOFF ni WOFF2 válida.`); continue; }
    if (info.restricted) warnings.push(`La licencia de «${info.family}» no permite incrustarla en documentos. Comprueba que puedes usarla antes de imprimir o compartir el proyecto.`);
    const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(new Blob([bytes], { type: FORMAT_MIME[info.format] })); });
    faces.push({ family: info.family, weight: info.weight, style: info.style, format: info.format, file: file.name, data });
  }
  if (faces.length) {
    await addToProject(faces);
    await remember(faces);
    await refreshDeviceFonts();
    const names = [...new Set(faces.map((f) => f.family))];
    toast(names.length === 1 ? `«${names[0]}» añadida (${facesText(faces)}).` : `${names.length} tipografías añadidas.`, 'ok', 5000);
  }
  if (warnings.length) toast([...new Set(warnings)].join(' '), 'warn', 9000);
  return faces.length;
}

export async function pickFontFiles() {
  const input = h('input', { type: 'file', accept: USER_FONT_ACCEPT, multiple: true });
  const files = await new Promise((resolve) => {
    input.addEventListener('change', () => resolve([...input.files]));
    input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
  return files.length ? addFontFiles(files) : 0;
}

/** Mete en el proyecto una familia guardada en este equipo. */
export const useDeviceFont = (family) => addToProject(device.filter((f) => f.family === family));

/** La quita del proyecto; en el equipo se queda. */
export function removeFromProject(family) {
  if (familyUsed(store.state, family) && !confirm(`«${family}» está en uso. Si la quitas, esos textos se mostrarán con otra tipografía. ¿Quieres quitarla?`)) return false;
  commit((s) => { s.userFonts = s.userFonts.filter((f) => f.family !== family); }, { rebuild: 'fonts' });
  return true;
}

export async function forget(family) {
  if (!confirm(`¿Quieres borrar «${family}» de este equipo? Los proyectos que la incluyen no cambian.`)) return false;
  await tx('fonts', 'readwrite', (s) => { for (const f of device) if (f.family === family) s.delete(faceKey(f)); }).catch(() => null);
  await refreshDeviceFonts();
  return true;
}

const previews = new Map();
/** Nombre con el que se puede enseñar una familia del equipo sin meterla en el proyecto. */
export function devicePreview(family) {
  const name = previewFamily(family);
  if (!previews.has(family)) {
    const [face] = device.filter((f) => f.family === family).sort((a, b) => Math.abs(a.weight - 400) - Math.abs(b.weight - 400));
    const font = new FontFace(name, `url(${face.data})`);
    previews.set(family, font.load().then((f) => document.fonts.add(f)).catch(() => null));
  }
  return name;
}

const line = (family, css, info, ...actions) => h('div', { class: 'my-font' },
  h('span', { class: 'mf-name' }, h('b', { text: family, style: { fontFamily: `'${css}'` } }), h('small', { text: info })), ...actions);

/** Sección de la herramienta «Tipografías». */
export function myFontsSection() {
  const redraw = () => commit(() => {}, { rebuild: 'design' });
  const here = projectFamilies();
  const others = deviceFamilies();
  return section('Tipografías propias',
    here.length || others.length ? null : h('p', { class: 'help', text: 'Súbelas desde un archivo o suéltalas en la ventana. Se incluyen en el proyecto y quedan disponibles en este equipo para otros.' }),
    ...here.map(([family, faces]) => line(family, family, `${facesText(faces)} · ${familyUsed(store.state, family) ? 'en uso' : 'sin usar'}`,
      button('Quitar', () => removeFromProject(family), { class: 'small ghost', title: `Quitar «${family}» de este proyecto` }))),
    others.length ? h('h4', { class: 'mf-title', text: 'Guardadas en este equipo' }) : null,
    ...others.map(([family, faces]) => line(family, devicePreview(family), facesText(faces),
      button('Usar', () => useDeviceFont(family), { class: 'small', title: `Añadir «${family}» a este proyecto` }),
      button('Borrar', async () => { if (await forget(family)) redraw(); }, { class: 'icon small ghost icon-only', icon: 'trash', title: `Borrar «${family}» de este equipo` }))),
    h('div', { class: 'toolbar' }, button('Subir tipografías…', pickFontFiles, { icon: 'plus' })));
}
