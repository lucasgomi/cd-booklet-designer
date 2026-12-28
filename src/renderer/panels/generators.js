// Gráficos generativos en el inspector. Los controles salen de `params` de cada generador,
// así que son los mismos para un objeto suelto que para el dibujo de una plantilla.
import { h, row, propSection, numberInput, colorInput, select, toggle, textInput, button, pickImages, toast } from '../ui.js';
import { store, addAsset } from '../store.js';
import { fontButton } from '../fontpicker.js';
import { cropper } from './cropper.js';
import { cleanParams, getGenerator, GENERATORS } from '../../shared/generators/index.js';
import { TONE } from '../../shared/generators/image.js';
import { newId } from '../../shared/tracklist.js';
import { errorText } from '../../shared/error-text.js';

/** Color con la opción «sin color» (cadena vacía). */
export function colorOrNone(value, onChange) {
  let last = value || '#000000';
  const on = h('input', { type: 'checkbox', checked: !!value, title: 'Aplicar color' });
  const picker = colorInput(last, (v) => { last = v; if (on.checked) onChange(v); });
  picker.classList.toggle('off', !value);
  on.addEventListener('change', () => { picker.classList.toggle('off', !on.checked); onChange(on.checked ? last : ''); });
  return h('div', { class: 'color-none' }, on, picker);
}

/** Alturas sueltas: se elige un bloque en el plano y se le pone altura. */
function cellsControl(p, set) {
  let at = 0;
  const values = Array.from({ length: p.cols * p.rows }, (_, i) => p.heights[i] ?? null);
  const box = h('div', { class: 'gen-cells' });
  const paint = () => {
    const slider = numberInput(values[at] ?? 0, { min: 0, max: 120, step: 1, unit: 'mm' }, (v) => { values[at] = v; const b = box.querySelector('.on'); if (b) b.textContent = String(v); set('heights', [...values]); });
    box.replaceChildren(
      h('div', { class: 'gen-plan', role: 'group', 'aria-label': 'Edificios', style: { gridTemplateColumns: `repeat(${p.cols}, minmax(0, 1fr))` } }, ...values.map((v, i) => {
        const b = h('button', { type: 'button', class: `gen-cell${i === at ? ' on' : ''}`, 'aria-pressed': String(i === at), 'aria-label': `Edificio ${i + 1}`, 'data-raw': '', text: v === null ? '·' : String(Math.round(v)) });
        b.addEventListener('click', () => { at = i; paint(); });
        return b;
      })),
      row('Altura del edificio elegido', slider, { wide: true, help: 'Con 0, el solar queda vacío. Un punto es una altura al azar.' }));
  };
  paint();
  return h('div', { class: 'field wide' }, box);
}

/** Controles de un generador. set(clave, valor, { redraw }); `skip`: claves que manda otro sitio. */
export function generatorControls(id, params, set, { skip = [], tone = false } = {}) {
  const g = getGenerator(id);
  const p = cleanParams(id, params);
  const defs = tone ? TONE : g.params.filter((d) => !d.tone);
  return defs.filter((d) => !skip.includes(d.key) && (!d.when || d.when(p))).map((d) => {
    const v = p[d.key];
    // Los que esconden o enseñan otros controles vuelven a montar el panel.
    const opts = { redraw: g.params.some((x) => x.when) && d.type !== 'number' && d.type !== 'color' };
    const put = (x) => set(d.key, x, opts);
    const o = { wide: true, help: d.help };
    if (d.type === 'number') return row(d.label, numberInput(v, d, (x) => set(d.key, x, { redraw: false })), o);
    if (d.type === 'color') return row(d.label, d.none ? colorOrNone(v, put) : colorInput(v, put), o);
    if (d.type === 'select') return row(d.label, select(v, d.options, (x) => put(d.options.find((q) => String(q.value) === x).value)), o);
    if (d.type === 'toggle') return h('div', { class: 'field wide' }, toggle(v, put, d.label));
    if (d.type === 'text') return row(d.label, textInput(v, put, { maxLength: d.max || 80 }), o);
    if (d.type === 'font') return row(d.label, fontButton(v, (x) => set(d.key, x, { font: x, redraw: true })), o);
    if (d.type === 'cells') return cellsControl(p, set);
    return null;
  }).filter(Boolean);
}

/** Fotos que ya están en el proyecto: [{ value, label }]. */
function projectPhotos() {
  const { images, label, layers } = store.state;
  const out = new Map();
  const add = (id, name) => { if (id && store.assets[id] && !out.has(id)) out.set(id, name); };
  add(images.background, 'Imagen de fondo');
  add(images.cover, 'Portada');
  (images.photos || []).forEach((id, i) => add(id, `Foto ${i + 1}`));
  add(label?.image, 'Imagen del CD');
  for (const l of layers) add(l.asset, l.name || 'Otra imagen');
  return [...out].map(([value, name]) => ({ value, label: name }));
}
export const firstPhoto = () => projectPhotos()[0]?.value || null;
export async function pickPhoto() {
  const [file] = await pickImages({ multiple: false });
  if (!file) return null;
  const id = newId('img');
  addAsset(id, file.url);
  return id;
}

export async function pickAudio() {
  const input = h('input', { type: 'file', accept: 'audio/*,.flac,.aiff,.aif,.m4a' });
  const file = await new Promise((done) => { input.addEventListener('change', () => done(input.files[0] || null)); input.addEventListener('cancel', () => done(null)); input.click(); });
  if (!file) return null;
  toast(`Leyendo «${file.name}»…`, 'info', 20000);
  try {
    const { audioShape } = await import('../audio-shape.js');
    const out = await audioShape(file);
    toast(`«${file.name}» leído. El audio no se guarda en el proyecto, solo su dibujo.`, 'ok', 5000);
    return out;
  } catch (err) { toast(`No se ha podido leer «${file.name}»: ${errorText(err)}`, 'bad', 6000); return null; }
}

/** Secciones del inspector de una capa generativa. set(clave de la capa, valor); setParam, de un ajuste suyo. */
export function generatorSections(l, { set, setParam }) {
  const g = getGenerator(l.gen);
  const source = [];
  // Cambiar de generador dentro de su grupo conserva lo que comparten (colores, semilla, encuadre).
  source.push(row('Tipo', select(l.gen, GENERATORS.filter((x) => x.group === g.group).map((x) => ({ value: x.id, label: x.name })), (v) => set({ gen: v, params: cleanParams(v, l.params) })), { wide: true }));
  if (g.needs === 'image') {
    const photos = projectPhotos();
    if (photos.length) source.push(row('Foto', select(l.asset || '', [...(l.asset ? [] : [{ value: '', label: 'Ninguna' }]), ...photos], (v) => set({ asset: v || null, view: null })), { wide: true }));
    source.push(h('div', { class: 'field wide inline' }, button(photos.length ? 'Otra foto…' : 'Elegir una foto…', async () => { const id = await pickPhoto(); if (id) set({ asset: id, view: null }); }, { icon: 'images' })));
    const crop = l.asset ? cropper(l.asset, { layer: l.id }) : null;
    if (crop) source.push(h('div', { class: 'field wide' }, crop));
  }
  if (g.needs === 'audio') {
    source.push(h('div', { class: 'field wide' }, button(l.audio ? 'Otro audio…' : 'Elegir un audio…', async () => { const a = await pickAudio(); if (a) set({ audio: a }); }, { icon: 'tracks' }),
      l.audio ? h('small', { class: 'help', text: `Dibujado a partir de «${l.audio.name}».` }) : h('small', { class: 'help', text: 'Elige una canción de tu equipo. Se lee aquí mismo: no se envía a ningún sitio ni se guarda en el proyecto.' })));
  }
  if (g.needs === 'tracks' || (g.needs === 'maybe-tracks' && l.params.from === 'tracks')) source.push(durationNote());
  const out = [propSection('Contenido', source.filter(Boolean), { icon: 'shapes', open: true, id: 'gen.source' }),
    propSection('Dibujo', generatorControls(l.gen, l.params, setParam), { icon: 'sliders', open: true, id: 'gen.params' })];
  if (g.needs === 'image') out.push(propSection('Tono', generatorControls(l.gen, l.params, setParam, { tone: true, skip: l.asset ? ['zoom', 'cx', 'cy'] : [] }), { icon: 'images', id: 'gen.tone' }));
  return out;
}

/** Qué canciones se están dibujando sin saber cuánto duran. */
export function durationNote() {
  const { tracks } = store.state;
  const without = tracks.filter((t) => !Number(t.duration)).length;
  if (!tracks.length) return h('p', { class: 'help warn', text: 'Añade las canciones en «Canciones» para dibujarlas.' });
  if (without === tracks.length) return h('p', { class: 'help warn', text: 'Las canciones no tienen duración: se dibujan todas iguales.' });
  if (without) return h('p', { class: 'help warn', text: `Canciones sin duración: ${without}. Se dibujan con el trazo mínimo.` });
  return h('p', { class: 'help', text: 'Sigue las duraciones de «Canciones»: si cambian, el dibujo también.' });
}
