// Doblar el libreto y meterlo en la caja, con fotos y con la carátula de verdad puesta en el
// papel (shared/booklet-scenes.js). El diseño se dibuja en un canvas, en perspectiva y por
// trocitos: con `matrix3d`, WebKit lo pinta fuera de su sitio.
import { h } from '../shared/dom.js';
import { snapshot, store, usedAssets } from './store.js';
import { artFrames, artSlot } from './art.js';
import { frameSequence } from './motion.js';
import { elementCanvas, crop } from './raster.js';
import { renderSheet, scaledState } from '../shared/render.js';
import { sheetWidth, PANEL_MM } from '../shared/model.js';
import { isMultipage } from '../shared/pages.js';
import { homography } from '../shared/feed-scenes.js';
import { FOLD, CASE } from '../shared/booklet-scenes.js';
import { fitScale, fitCols } from './preview.js';

const [W, H] = [1200, 900];
const TEX = 600;
const GRID = 14;

/** Dibuja `src` (cuadrada) en las cuatro esquinas de `quad`. */
function warp(g, src, quad) {
  const at = homography(quad, 1, 1);
  const n = src.width;
  const step = n / GRID;
  const tri = (a, b, c) => { // tres esquinas [u, v] en puntos de la imagen
    const [p, q, r] = [a, b, c].map(([u, v]) => at(u / n, v / n));
    const mid = [0, 1].map((k) => (p[k] + q[k] + r[k]) / 3);
    const out = [p, q, r].map((x) => { const d = Math.hypot(x[0] - mid[0], x[1] - mid[1]) || 1; return x.map((v, k) => v + ((v - mid[k]) / d) * 0.8); }); // un pelo más grande: sin rendijas
    const den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const m = [0, 1].map((k) => [((q[k] - p[k]) * (c[1] - a[1]) - (r[k] - p[k]) * (b[1] - a[1])) / den, ((r[k] - p[k]) * (b[0] - a[0]) - (q[k] - p[k]) * (c[0] - a[0])) / den]);
    g.save();
    g.beginPath();
    out.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.clip();
    g.transform(m[0][0], m[1][0], m[0][1], m[1][1], p[0] - m[0][0] * a[0] - m[0][1] * a[1], p[1] - m[1][0] * a[0] - m[1][1] * a[1]);
    g.drawImage(src, 0, 0);
    g.restore();
  };
  for (let i = 0; i < GRID; i += 1) {
    for (let j = 0; j < GRID; j += 1) {
      const [x, y, X, Y] = [i * step, j * step, (i + 1) * step, (j + 1) * step];
      tri([x, y], [X, y], [X, Y]);
      tri([x, y], [X, Y], [x, Y]);
    }
  }
}

/** Las dos caras que se ven: { cover, back } (canvas). Suelta, la carátula es blanca por detrás. */
async function faces(single) {
  const { state } = store;
  const assets = usedAssets();
  const fitted = scaledState(state, fitScale, fitCols);
  const one = (opts) => elementCanvas(renderSheet(fitted, assets, { editor: false, ...opts }), PANEL_MM, PANEL_MM, TEX);
  if (isMultipage(state)) return { cover: await one({ spread: [1] }), back: await one({ spread: [state.booklet.pages] }) };
  if (single && state.booklet.enabled) return { cover: await one({ face: 'cover' }) };
  const wide = sheetWidth(state);
  const full = await elementCanvas(renderSheet(fitted, assets, { editor: false }), wide, PANEL_MM, Math.round(TEX * (wide / PANEL_MM)));
  if (!state.booklet.enabled) return { cover: full };
  const s = full.height;
  const left = state.booklet.coverSide === 'left';
  return { cover: crop(full, left ? 0 : s, 0, s, s), back: crop(full, left ? s : 0, 0, s, s) };
}

let made = null; // { now, fold, art }

/** La secuencia: con `fold`, primero se dobla. Sin fotos, el sitio provisional. */
export function assemblyGuide({ fold = false } = {}) {
  const folds = artFrames('print.fold-booklet');
  const cases = artFrames('print.case-assembly');
  if (!folds || !cases) return artSlot('print.case-assembly');
  const views = [];
  const photo = (src, scene, text, ms) => {
    const canvas = h('canvas', { width: W, height: H, 'aria-hidden': 'true' });
    views.push({ canvas, scene });
    return { el: h('div', { class: 'assembly-photo' }, canvas, h('img', { src, width: W, height: H, alt: '', decoding: 'async' })), text, ms };
  };
  const frames = [];
  if (fold) {
    const text = 'Dobla por la marca central, con la portada en la cara exterior.';
    [1500, 900, 900, 1500].forEach((ms, i) => frames.push(photo(folds[i], FOLD[i], text, ms)));
    frames.push(photo(folds[4], FOLD[4], 'Repasa el doblez con el dedo para que quede plano.', 2400));
  }
  frames.push(photo(cases[0], CASE[0], 'Abre la caja.', 2200));
  const slide = fold ? 'Introduce el libreto bajo las pestañas de la tapa, con la portada hacia fuera.' : 'Introduce la carátula bajo las pestañas de la tapa, con la cara impresa hacia fuera.';
  [1300, 1100, 1800].forEach((ms, i) => frames.push(photo(cases[i + 1], CASE[i + 1], slide, ms)));
  frames.push(photo(cases[4], CASE[4], 'Cierra la caja.', 2800));
  const box = frameSequence({ frames, w: W, h: H, label: 'Montaje de la carátula' });
  // La pantalla se vuelve a montar con cada cambio de opciones: el diseño, sólo si es otro.
  const now = snapshot();
  if (made?.now !== now || made.fold !== fold) made = { now, fold, art: faces(!fold) };
  made.art.then((art) => {
    for (const { canvas, scene } of views) for (const side of ['back', 'cover']) if (scene[side] && art[side]) warp(canvas.getContext('2d'), art[side], scene[side]);
  }).catch((err) => console.warn(err)); // sin el diseño, el papel se queda en blanco
  return h('figure', { class: 'art' }, box);
}
