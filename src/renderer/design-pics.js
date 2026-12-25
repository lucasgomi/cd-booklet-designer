// El diseño de verdad dentro de los dibujos y las fotos de «Imprimir»: las
// pegatinas elegidas sobre la hoja (con la perspectiva de cada foto) y las
// carátulas en pequeño. Son las mismas piezas que se imprimen, no una imagen
// aparte, así que siempre están al día.
import { h } from '../shared/dom.js';
import { store } from './store.js';
import { renderSheet, renderFitted, mountSheet, scaledState } from '../shared/render.js';
import { renderTray, TRAY } from '../shared/tray.js';
import { renderLabel } from '../shared/disc-label.js';
import { PANEL_MM } from '../shared/model.js';

const PX = 96 / 25.4;

/** Lleva los milímetros de la hoja a los puntos de la foto (Gauss, 8 incógnitas). */
export function homography(quad, w, hgt) {
  const m = [];
  [[0, 0], [w, 0], [w, hgt], [0, hgt]].forEach(([X, Y], i) => {
    const [x, y] = quad[i];
    m.push([X, Y, 1, 0, 0, 0, -x * X, -x * Y, x], [0, 0, 0, X, Y, 1, -y * X, -y * Y, y]);
  });
  for (let c = 0; c < 8; c += 1) {
    let p = c;
    for (let r = c + 1; r < 8; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 8; r += 1) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      for (let j = c; j < 9; j += 1) m[r][j] -= k * m[c][j];
    }
  }
  const s = m.map((row, i) => row[8] / row[i]);
  return (x, y) => { const d = s[6] * x + s[7] * y + 1; return [(s[0] * x + s[1] * y + s[2]) / d, (s[3] * x + s[4] * y + s[5]) / d]; };
}

/** Hace `fn` cuando `el` esté en la página (hay que medir) o nunca, si no llega. */
function onceShown(el, fn, tries = 90) {
  if (el.isConnected && el.clientWidth) { fn(); return; }
  if (tries) requestAnimationFrame(() => onceShown(el, fn, tries - 1));
}

/**
 * Capa con el diseño en las pegatinas elegidas, para poner encima de un dibujo
 * o una foto de `W` puntos de ancho. `place(x, y)`: de mm de la hoja a puntos
 * del dibujo. `front`: contorno de lo que va por delante (la mano de la foto).
 */
export function designLayer(cfg, W, place, { cls = '', front = '', H = 0 } = {}) {
  const inner = h('div', { class: 'design-in' });
  if (front) inner.style.cssText = `width:${W}px;height:${H}px;clip-path:path(evenodd, "M0 0H${W}V${H}H0Z ${front}")`;
  const box = h('div', { class: `design-over ${cls}`, 'aria-hidden': 'true' }, inner);
  const D = cfg.diameter;
  const R = D / 2;
  onceShown(box, () => {
    new ResizeObserver(() => { inner.style.transform = `scale(${box.clientWidth / W})`; }).observe(box);
    for (const i of cfg.selected) {
      const s = cfg.slots[i];
      if (!s) continue;
      // Cada pegatina, con un giro plano sacado de sus cuatro puntos cardinales:
      // en algo tan pequeño no se nota la diferencia con la perspectiva exacta, y
      // con `matrix3d` WebKit la pinta encogida y fuera de su sitio.
      const [e, o, n, b] = [[R, 0], [-R, 0], [0, -R], [0, R]].map(([dx, dy]) => place(s.x + dx, s.y + dy));
      const [a1, a2, b1, b2] = [e[0] - o[0], e[1] - o[1], b[0] - n[0], b[1] - n[1]].map((v) => v / (D * PX));
      const mid = [0, 1].map((k) => (e[k] + o[k] + n[k] + b[k]) / 4);
      const half = (D * PX) / 2;
      const t = [a1, a2, b1, b2, mid[0] - (a1 + b1) * half, mid[1] - (a2 + b2) * half].map((v) => +v.toFixed(6));
      const one = h('div', { class: 'design-disc', style: { transform: `matrix(${t.join(',')})` } });
      inner.appendChild(one);
      try { mountSheet(one, renderLabel(store.state, store.assets, { diameter: D, hole: cfg.hole })); } catch (err) { console.warn(err); }
    }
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
      if (kind === 'tray') mountSheet(page, renderTray(scaledState(state, fit.scale, fit.cols), assets));
    } catch (err) { console.warn(err); }
  });
  return box;
}
