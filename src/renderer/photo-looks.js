// Pone al día las fotos retocadas: `store.assets` lleva la que se ve y `store.originals`, la
// de verdad, que es la que se guarda en el proyecto. Aquí también está el diálogo «Retocar».
import { store, commit, subscribe, originalAsset, showAsset } from './store.js';
import { h, button, row, section, colorInput } from './ui.js';
import { LOOK_NONE, LOOK_PRESETS, normalizeLook, normalizeLooks, applyLook } from '../shared/photo-look.js';

const MAX_SIDE = 4000; // de sobra para 120 mm a 600 ppp, aunque se amplíe algo

let worker = null;
let jobs = new Map();
let serial = 0;
function inWorker(px, w, hgt, look) {
  if (!worker) {
    worker = new Worker(new URL('./look-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); if (data.error) j?.reject(new Error(data.error)); else j?.resolve(data.px); };
    worker.onerror = () => { for (const j of jobs.values()) j.reject(new Error('worker')); jobs = new Map(); worker = null; };
  }
  serial += 1;
  const id = serial;
  return new Promise((resolve, reject) => { jobs.set(id, { resolve, reject }); worker.postMessage({ id, px, w, h: hgt, look }, [px.buffer]); });
}

async function pixels(url, max) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height);
  return { c, g, data: g.getImageData(0, 0, c.width, c.height) };
}

/** La foto `url` con los ajustes, como data URL. */
async function bake(url, look) {
  const { c, g, data } = await pixels(url, MAX_SIDE);
  const { width, height } = c;
  let px;
  try { px = await inWorker(data.data, width, height, look); } catch { const again = g.getImageData(0, 0, width, height); px = applyLook(again.data, width, height, look); }
  g.putImageData(new ImageData(px, width, height), 0, 0);
  // Con transparencia (la suya o la del ajuste), PNG; si no, JPEG.
  const clear = look.opacity < 100 || !/^data:image\/jpe?g/i.test(url);
  const blob = await new Promise((res) => { c.toBlob(res, clear ? 'image/png' : 'image/jpeg', 0.94); });
  c.width = 0;
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}

const done = new Map(); // id → ajustes con los que está hecha la que se ve
let busy = null;
let project = null;

async function update() {
  if (project !== store.projectId) { done.clear(); project = store.projectId; }
  const looks = store.state.images.looks || {};
  for (const id of new Set([...Object.keys(looks), ...done.keys()])) {
    const look = normalizeLook(looks[id]);
    const key = look ? JSON.stringify(look) : '';
    const src = originalAsset(id);
    if (!src || (done.get(id) || '') === key) continue;
    if (!look) { done.delete(id); showAsset(id, null); continue; }
    try {
      const url = await bake(src, look);
      if (project !== store.projectId) return update();
      if (originalAsset(id) !== src) continue;
      done.set(id, key);
      showAsset(id, url);
    } catch (err) { console.warn('retoque', err); done.set(id, key); }
  }
  return JSON.stringify(normalizeLooks(store.state.images.looks)) === JSON.stringify(normalizeLooks(looks)) ? undefined : update();
}

const pending = () => project !== store.projectId ? Object.keys(store.state.images.looks || {}).length > 0 || done.size > 0
  : [...new Set([...Object.keys(store.state.images.looks || {}), ...done.keys()])].some((id) => originalAsset(id) && (done.get(id) || '') !== (normalizeLook(store.state.images.looks?.[id]) ? JSON.stringify(normalizeLook(store.state.images.looks[id])) : ''));

/** Espera a que las fotos que se ven lleven los ajustes de ahora (antes de exportar). */
export async function looksReady() {
  while (busy || pending()) { busy ||= update().finally(() => { busy = null; }); await busy; }
}
export function initLooks() { subscribe(() => { if (pending() && !busy) looksReady(); }); }

/** Imágenes de un proyecto que no está abierto, ya retocadas. */
export async function bakeAssets(state, assets) {
  const out = { ...assets };
  for (const [id, look] of Object.entries(normalizeLooks(state.images?.looks))) if (out[id]) { try { out[id] = await bake(out[id], look); } catch { /* se queda la original */ } }
  return out;
}

export const hasLook = (id) => !!normalizeLook(store.state.images.looks?.[id]);

// ------------------------------------------------------------- diálogo

const SLIDERS = [
  ['exposure', 'Exposición', -2, 2, 0.05], ['light', 'Brillo', -100, 100, 1], ['contrast', 'Contraste', -100, 100, 1],
  ['saturation', 'Saturación', -100, 100, 1], ['warmth', 'Temperatura', -100, 100, 1], ['blur', 'Desenfoque', 0, 100, 1], ['opacity', 'Opacidad', 0, 100, 1],
];

/** Botón que abre el retoque de una foto. */
export const lookButton = (id, attrs = {}) => button(hasLook(id) ? 'Editar retoque…' : 'Retocar…', () => openLook(id), { icon: 'sliders', class: 'small', ...attrs });

export async function openLook(id) {
  const src = originalAsset(id);
  if (!src) return;
  let look = { ...LOOK_NONE, ...normalizeLook(store.state.images.looks?.[id]) };
  const base = await pixels(src, 760);
  const mini = await pixels(src, 132);
  const paintOn = (p, l) => {
    const d = new ImageData(new Uint8ClampedArray(p.data.data), p.c.width, p.c.height);
    applyLook(d.data, d.width, d.height, l);
    return d;
  };
  const canvas = h('canvas', { width: base.c.width, height: base.c.height, role: 'img', 'aria-label': 'La foto, con los ajustes aplicados' });
  const g = canvas.getContext('2d');
  let waiting = 0;
  let raw = false; // enseñando la original
  const paint = () => { if (!waiting) waiting = requestAnimationFrame(() => { waiting = 0; g.putImageData(paintOn(base, raw ? null : look), 0, 0); }); };
  const sliders = h('div', { class: 'look-sliders' });
  const presets = h('div', { class: 'look-presets', role: 'group', 'aria-label': 'Filtros' });
  const same = (a, b) => JSON.stringify(normalizeLook(a)) === JSON.stringify(normalizeLook(b));
  const mark = () => { for (const b of presets.children) { const on = same({ ...LOOK_PRESETS.find((p) => p.id === b.dataset.look).look, dark: look.dark, pale: look.pale }, look); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
  const set = (patch) => { look = { ...look, ...patch }; paint(); mark(); };
  const build = () => {
    sliders.replaceChildren(...SLIDERS.map(([k, name, min, max, step]) => {
      const out = h('output', { text: String(look[k]) });
      const input = h('input', { type: 'range', min, max, step, 'aria-label': name });
      input.value = look[k];
      input.addEventListener('input', () => { out.textContent = String(+input.value); set({ [k]: +input.value }); });
      input.addEventListener('dblclick', () => { input.value = LOOK_NONE[k]; out.textContent = String(LOOK_NONE[k]); set({ [k]: LOOK_NONE[k] }); });
      return h('label', { class: 'look-row' }, h('span', { text: name }), input, out);
    }), ...(look.tone === 'duo' ? [row('Tinta oscura', colorInput(look.dark, (v) => set({ dark: v })), { half: true }), row('Tinta clara', colorInput(look.pale, (v) => set({ pale: v })), { half: true })] : []));
  };
  presets.append(...LOOK_PRESETS.map((p) => {
    const c = h('canvas', { width: mini.c.width, height: mini.c.height });
    c.getContext('2d').putImageData(paintOn(mini, p.look), 0, 0);
    const b = h('button', { type: 'button', class: 'look-preset', 'data-look': p.id }, c, h('span', { text: p.name }));
    b.addEventListener('click', () => { look = { ...LOOK_NONE, dark: look.dark, pale: look.pale, ...p.look }; build(); paint(); mark(); });
    return b;
  }));
  const compare = button('Ver la original', () => {}, { icon: 'eye', class: 'ghost small', title: 'Mantén pulsado para ver la original' });
  const show = (v) => { raw = v; compare.classList.toggle('on', v); paint(); };
  compare.addEventListener('pointerdown', (e) => { compare.setPointerCapture(e.pointerId); show(true); });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) compare.addEventListener(ev, () => show(false));
  compare.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') show(true); });
  compare.addEventListener('keyup', () => show(false));
  const dlg = h('dialog', { class: 'crop-dialog look-dialog', 'aria-labelledby': 'look-title' },
    h('header', {}, h('h2', { id: 'look-title', text: 'Retocar la foto' }), button('Cerrar', () => dlg.close(), { class: 'icon ghost icon-only', icon: 'x', title: 'Cerrar sin aplicar cambios' })),
    h('div', { class: 'look-body' }, h('div', { class: 'look-stage' }, canvas), h('div', { class: 'look-side' }, presets, section('Ajustes', sliders))),
    h('footer', { class: 'dialog-actions' }, compare, h('span', { class: 'spacer' }), button('Cancelar', () => dlg.close(), { class: 'ghost' }),
      button('Hecho', () => {
        const next = normalizeLook(look);
        commit((s) => { const { [id]: _, ...rest } = s.images.looks || {}; s.images.looks = next ? { ...rest, [id]: next } : rest; }, { rebuild: 'images' });
        dlg.close();
      }, { class: 'primary' })));
  dlg.addEventListener('close', () => { cancelAnimationFrame(waiting); dlg.remove(); });
  document.body.appendChild(dlg);
  build(); paint(); mark();
  dlg.showModal();
}
