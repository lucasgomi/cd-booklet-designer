// Formas a medida: unir varias capas en una sola, sacar la silueta de un PNG o un SVG y
// convertir cualquiera de ellas en el marco de una foto. Todo se dibuja en un lienzo y se
// sigue su borde (shared/trace.js); del archivo importado sólo queda ese trazado.
import { store, commit } from './store.js';
import { toast, pickImages } from './ui.js';
import { pickPhoto } from './panels/generators.js';
import { selectLayer, addLayer } from './panels/layers.js';
import { getShape } from '../shared/shapes.js';
import { layerId, makeLayer } from '../shared/layers.js';
import { tidyGroups } from '../shared/layer-ops.js';
import { traceShape } from '../shared/trace.js';

const SIDE = 1600; // lado mayor del lienzo: en una pieza de 120 mm, menos de 0,1 mm por punto
const TYPES = ['rect', 'ellipse', 'line', 'shape', 'image'];
const byId = (id) => store.state.layers.find((l) => l.id === id);

function canvasOf(w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
  return { c, g: c.getContext('2d', { willReadFrequently: true }) };
}
const alphaOf = (g, w, h) => { const { data } = g.getImageData(0, 0, w, h); const out = new Uint8Array(w * h); for (let i = 0; i < out.length; i += 1) out[i] = data[i * 4 + 3]; return out; };

/** Rellena la silueta de una capa en `g`, que está en mm. */
function fillLayer(g, l) {
  g.save();
  g.translate(l.x, l.y);
  g.rotate(((l.rot || 0) * Math.PI) / 180);
  g.translate(-l.w / 2, -l.h / 2);
  const s = l.type === 'shape' && l.shape !== 'custom' ? getShape(l.shape) : null;
  const d = l.type === 'shape' ? s?.d || l.d : l.type === 'image' ? l.mask : '';
  g.beginPath();
  if (d) {
    const [a, b] = s?.group === 'icon' ? [Math.min(l.w, l.h), Math.min(l.w, l.h)] : [l.w, l.h];
    g.translate((l.w - a) / 2, (l.h - b) / 2);
    g.scale(a / 100, b / 100);
    g.fill(new Path2D(d), 'evenodd');
  } else {
    const r = Math.min(l.type === 'line' ? 0 : l.radius || 0, l.w / 2, l.h / 2);
    if (l.type === 'ellipse') g.ellipse(l.w / 2, l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
    else { g.moveTo(r, 0); for (const [x, y, u, v] of [[l.w, 0, l.w, l.h], [l.w, l.h, 0, l.h], [0, l.h, 0, 0], [0, 0, l.w, 0]]) g.arcTo(x, y, u, v, r); g.closePath(); }
    g.fill();
  }
  g.restore();
}

/** La silueta de unas capas: { d, x, y, w, h } en mm, o null. */
function outline(layers) {
  const pts = layers.flatMap((l) => { const a = ((l.rot || 0) * Math.PI) / 180; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const [x, y] = [(i * l.w) / 2, (j * l.h) / 2]; return [l.x + x * Math.cos(a) - y * Math.sin(a), l.y + x * Math.sin(a) + y * Math.cos(a)]; }); });
  const [x0, y0] = [0, 1].map((k) => Math.min(...pts.map((p) => p[k])));
  const [x1, y1] = [0, 1].map((k) => Math.max(...pts.map((p) => p[k])));
  const k = SIDE / Math.max(x1 - x0, y1 - y0);
  const { c, g } = canvasOf((x1 - x0) * k, (y1 - y0) * k);
  g.scale(k, k);
  g.translate(-x0, -y0);
  for (const l of layers) fillLayer(g, l);
  const r = traceShape(alphaOf(g, c.width, c.height), c.width, c.height);
  return r && { d: r.d, x: +(x0 + (r.box.x + r.box.w / 2) / k).toFixed(3), y: +(y0 + (r.box.y + r.box.h / 2) / k).toFixed(3), w: +(r.box.w / k).toFixed(3), h: +(r.box.h / k).toFixed(3) };
}

/** Una forma de la biblioteca (o el círculo) como trazado de rectas, en su caja entera. */
export function flatShape(id) {
  if (id === 'ellipse') return outline([{ type: 'ellipse', x: 50, y: 50, w: 100, h: 100 }]).d;
  const { c, g } = canvasOf(SIDE, SIDE);
  g.scale(SIDE / 100, SIDE / 100);
  g.fill(new Path2D(getShape(id).d), 'evenodd');
  return traceShape(alphaOf(g, c.width, c.height), c.width, c.height, { box: { x: 0, y: 0, w: SIDE, h: SIDE } })?.d || '';
}

export const canUnite = (ids) => {
  const list = store.state.layers.filter((l) => ids.includes(l.id));
  return list.length > 1 && list.every((l) => TYPES.includes(l.type) && !l.locked && l.panel === list[0].panel);
};

/** Une las capas en una sola forma, con el color de la de delante. Si alguna lleva foto, sale un marco con esa foto. */
export function uniteLayers(ids) {
  if (!canUnite(ids)) return;
  const list = store.state.layers.filter((l) => ids.includes(l.id));
  const o = outline(list);
  if (!o) { toast('Estas formas no se pueden unir.', 'bad'); return; }
  const top = list[list.length - 1];
  const photo = [...list].reverse().find((l) => l.type === 'image' && l.asset);
  const { d, ...place } = o;
  const look = Object.fromEntries(['opacity', 'shadow', 'shadowColor', 'shadowBlur', 'shadowX', 'shadowY', 'shadowOpacity'].map((k) => [k, top[k]]));
  const shape = [...list].reverse().find((l) => l.type !== 'image') || {};
  const edge = { stroke: top.stroke || '', strokeW: top.strokeW || 0.5 };
  const made = makeLayer(photo ? 'image' : 'shape', { id: layerId(), panel: top.panel, ...place, ...look, ...edge, ...(photo ? { asset: photo.asset, mask: d, maskId: 'custom' } : { shape: 'custom', d, fill: shape.fill ?? '#e2766b' }) });
  commit((s) => { s.layers = tidyGroups(s.layers.flatMap((l) => (l.id === top.id ? [made] : ids.includes(l.id) ? [] : [l]))); }, { rebuild: 'layers' });
  selectLayer(made.id);
  toast('Formas unidas en una sola. Ctrl+Z para deshacer.', 'ok');
}

/** La silueta de una imagen: por su transparencia o, si no tiene, por lo que destaca del fondo. */
async function silhouette(url) {
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch { return null; }
  const [iw, ih] = [img.naturalWidth || 1000, img.naturalHeight || 1000];
  const k = SIDE / Math.max(iw, ih);
  const [w, h] = [Math.max(1, Math.round(iw * k)), Math.max(1, Math.round(ih * k))];
  const { g } = canvasOf(w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  const out = new Uint8Array(w * h);
  let clear = 0;
  for (let i = 0; i < out.length; i += 1) { out[i] = data[i * 4 + 3]; if (out[i] < 128) clear += 1; }
  if (clear < out.length * 0.002) {
    const corner = [0, w - 1, (h - 1) * w, h * w - 1];
    const back = [0, 1, 2].map((q) => corner.reduce((s, i) => s + data[i * 4 + q], 0) / 4);
    for (let i = 0; i < out.length; i += 1) out[i] = Math.min(255, 2 * Math.max(...back.map((b, q) => Math.abs(data[i * 4 + q] - b))));
  }
  const r = traceShape(out, w, h);
  return r && { d: r.d, ratio: r.box.h / r.box.w };
}
const NO_SHAPE = 'No se distingue ninguna forma en esta imagen. Usa un PNG con fondo transparente, o un dibujo de un solo color sobre fondo liso.';

async function pickShape() {
  const [file] = await pickImages({ accept: 'image/png,image/svg+xml,image/webp,.svg' });
  if (!file) return null;
  const s = await silhouette(file.url);
  if (!s) toast(NO_SHAPE, 'bad', 7000);
  return s && { ...s, name: file.name.replace(/\.\w+$/, '').slice(0, 80) };
}

/** Importa la silueta de un archivo como una forma más. */
export async function importShape() {
  const s = await pickShape();
  if (!s) return;
  const w = s.ratio > 1 ? 50 / s.ratio : 50;
  addLayer('shape', { shape: 'custom', d: s.d, name: s.name, w: +w.toFixed(2), h: +(w * s.ratio).toFixed(2) });
}

const patch = (id, props) => commit((s) => { const l = s.layers.find((x) => x.id === id); if (l) Object.assign(l, props); }, { rebuild: 'layers' });

/** Pone de marco una forma de la biblioteca ('' es el rectángulo de siempre). */
export const setFrame = (id, shapeId) => patch(id, { maskId: shapeId, mask: shapeId ? flatShape(shapeId) : '', ...(byId(id)?.type === 'gen' ? { clip: 'rect' } : {}) });
/** Marco importado: conserva el ancho y toma la proporción de la forma. */
export async function importFrame(id) {
  const s = await pickShape();
  const l = byId(id);
  if (s && l) patch(id, { mask: s.d, maskId: 'custom', h: +(l.w * s.ratio).toFixed(2) });
}

/** De una forma (o de la silueta de una imagen) a un marco con la foto que se elija. */
export async function photoInside(id) {
  const asset = await pickPhoto();
  const l = byId(id);
  if (!asset || !l) return;
  let mask = '';
  let maskId = '';
  let place = {};
  if (l.type === 'image') {
    const s = await silhouette(store.assets[l.asset]);
    if (!s) { toast(NO_SHAPE, 'bad', 7000); return; }
    mask = s.d; maskId = 'custom';
    place = { h: +(l.w * s.ratio).toFixed(2) };
  } else if (l.type !== 'rect') {
    const o = outline([{ ...l, rot: 0 }]);
    if (!o) return;
    mask = o.d;
    maskId = l.type === 'ellipse' ? 'ellipse' : l.type === 'shape' && l.shape !== 'custom' && getShape(l.shape).group !== 'icon' ? l.shape : 'custom';
    // La caja se ciñe a la forma; si la capa está girada, su centro gira con ella.
    const a = ((l.rot || 0) * Math.PI) / 180;
    const [dx, dy] = [o.x - l.x, o.y - l.y];
    place = { w: o.w, h: o.h, x: +(l.x + dx * Math.cos(a) - dy * Math.sin(a)).toFixed(3), y: +(l.y + dx * Math.sin(a) + dy * Math.cos(a)).toFixed(3) };
  }
  commit((s) => {
    const i = s.layers.findIndex((x) => x.id === id);
    if (i < 0) return;
    const { type, shape, d, fill, fit, asset: old, view, ...keep } = s.layers[i];
    s.layers[i] = makeLayer('image', { ...keep, ...place, mask, maskId, asset });
  }, { rebuild: 'layers' });
  selectLayer(id);
}
