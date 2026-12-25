// El diseño de verdad dentro de los dibujos y las fotos de «Imprimir»: las
// pegatinas elegidas sobre la hoja (con la perspectiva de cada foto) y las
// carátulas en pequeño. Son las mismas piezas que se imprimen, no una imagen
// aparte, así que siempre están al día.
import { h } from '../shared/dom.js';
import { store } from './store.js';
import { designAt } from './printing.js';
import { renderSheet, renderFitted, mountSheet, scaledState } from '../shared/render.js';
import { renderTray, fitTray, TRAY } from '../shared/tray.js';
import { renderLabel } from '../shared/disc-label.js';
import { PANEL_MM } from '../shared/model.js';

const PX = 96 / 25.4;

/** Hace `fn` cuando `el` esté en la página (hay que medir) o nunca, si no llega. */
function onceShown(el, fn, tries = 90) {
  if (el.isConnected && el.clientWidth) { fn(); return; }
  if (tries) requestAnimationFrame(() => onceShown(el, fn, tries - 1));
}

/**
 * Capa con el diseño en las pegatinas elegidas, para poner encima de un dibujo
 * o una foto de `W` × `H` puntos. `place(x, y)`: de mm de la hoja a puntos del
 * dibujo. `back`: vista por el dorso, al trasluz. `clip`: contorno (ruta de SVG)
 * de lo que asoma de la hoja; el resto lo tapa la foto (los dedos, el cajón).
 * `over`: lo que va encima del diseño, con ese mismo recorte.
 *
 * `.move(place, { back, clip })` lleva las mismas pegatinas a otra foto; sin
 * `place`, las esconde.
 */
export function designLayer(cfg, W, place, { H = 0, over = null, ...look } = {}) {
  const inner = h('div', { class: 'design-in' }, over);
  const box = h('div', { class: 'design-over', 'aria-hidden': 'true' }, inner);
  // Siempre de W de ancho: si midiera lo que el hueco, al ampliarlo se saldría del diálogo.
  Object.assign(inner.style, { width: `${W}px`, height: `${H}px` });
  const R = cfg.diameter / 2;
  const size = cfg.diameter * PX;
  const discs = [];
  let at = null;
  // Cada pegatina, con un giro plano sacado de sus cuatro puntos cardinales: en
  // algo tan pequeño no se nota la diferencia con la perspectiva exacta, y con
  // `matrix3d` WebKit la pinta encogida y fuera de su sitio.
  const put = () => discs.forEach(([el, s]) => {
    const [e, o, n, b] = [[R, 0], [-R, 0], [0, -R], [0, R]].map(([dx, dy]) => at(s.x + dx, s.y + dy));
    const [a1, a2, b1, b2] = [e[0] - o[0], e[1] - o[1], b[0] - n[0], b[1] - n[1]].map((v) => v / size);
    const mid = [0, 1].map((k) => (e[k] + o[k] + n[k] + b[k]) / 4);
    el.style.transform = `matrix(${[a1, a2, b1, b2, mid[0] - ((a1 + b1) * size) / 2, mid[1] - ((a2 + b2) * size) / 2].map((v) => +v.toFixed(6)).join(',')})`;
  });
  box.move = (to, { back = false, clip = '' } = {}) => {
    inner.style.visibility = to ? '' : 'hidden';
    inner.style.clipPath = clip ? `path("${clip}")` : '';
    box.classList.toggle('back', back);
    at = to;
    if (at) put();
  };
  box.move(place, look);
  onceShown(box, () => {
    new ResizeObserver(() => { inner.style.transform = `scale(${box.clientWidth / W})`; }).observe(box);
    for (const i of cfg.selected.filter((n) => cfg.slots[n])) {
      const s = cfg.slots[i];
      const from = designAt(i) || store;
      const el = h('div', { class: 'design-disc' });
      inner.insertBefore(el, over);
      discs.push([el, s]);
      try { mountSheet(el, renderLabel(from.state, from.assets, { diameter: cfg.diameter, hole: cfg.hole })); } catch (err) { console.warn(err); }
    }
    if (at) put();
  });
  return box;
}

/** Tamaño real de cada pieza, en mm. */
const PIECES = { cover: [PANEL_MM, PANEL_MM], inside: [PANEL_MM, PANEL_MM], tray: [TRAY.w, TRAY.h] };

/** Una carátula del proyecto en pequeño: 'cover', 'inside' o 'tray', de `width` puntos de ancho. */
export function pieceThumb(kind, width) {
  const [w, hh] = PIECES[kind];
  const k = width / (w * PX);
  const page = h('div', { style: { transform: `scale(${k})`, transformOrigin: '0 0', width: 'max-content' } });
  const box = h('span', { class: 'piece-thumb', 'aria-hidden': 'true', style: { width: `${width}px`, height: `${(width * hh) / w}px` } }, page);
  onceShown(box, () => {
    const { state, assets } = store;
    try {
      if (kind === 'cover') { mountSheet(page, renderSheet(state, assets, { editor: false, face: 'cover' })); return; }
      const alone = { ...state, booklet: { ...state.booklet, enabled: false, pages: 0 } };
      const fit = renderFitted(alone, assets, { editor: false }, (el) => mountSheet(page, el));
      if (kind === 'tray') mountSheet(page, renderTray(fitTray(state, assets, fit, (el) => mountSheet(page, el)), assets));
    } catch (err) { console.warn(err); }
  });
  return box;
}
