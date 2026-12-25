// La prueba de las X: averigua cómo hay que meter la hoja de pegatinas sin
// gastar ninguna. Se imprime una X pequeña en una esquina donde no hay CDs, ni
// siquiera con la hoja al revés. Si cae donde enseña la app, así es como se mete;
// si no, se prueba de otra forma con una X de otro color en la misma hoja. Puro
// (docs/rediseno/orientacion-papel.md).

import { facesDown } from './printers.js';

export const X_COLORS = [
  { id: 'roja', color: '#d3281e' },
  { id: 'azul', color: '#1a5fd0' },
  { id: 'verde', color: '#17833a' },
  { id: 'naranja', color: '#d96a00' },
  { id: 'morada', color: '#7a35b8' },
];
/** Color del intento `n` (0, 1, 2…). */
export const xColor = (n) => X_COLORS[n % X_COLORS.length];

export const X_SIZE = 8;    // mm de lado
export const X_STROKE = 1.8; // mm de grosor
const X_CLEAR = 1.5;         // mm libres hasta la pegatina, por si la hoja entra algo movida

/**
 * Sitios para la X en la página, arriba y pegados a las esquinas: ninguno toca
 * una pegatina ni como está la hoja ni girada 180°. Primero, los de la izquierda.
 */
export function xSpots(cfg) {
  const { w, h } = cfg.page;
  const R = cfg.diameter / 2 + (cfg.bleed || 0) + X_CLEAR;
  const r = (X_SIZE + X_STROKE) / 2;
  const clear = (x, y) => cfg.slots.every((s) => Math.hypot(Math.max(Math.abs(x - s.x) - r, 0), Math.max(Math.abs(y - s.y) - r, 0)) > R);
  const safe = ({ x, y }) => clear(x, y) && clear(w - x, h - y);
  const near = [[11, 11], [22, 11], [11, 22]];
  return [...near, ...near.map(([x, y]) => [w - x, y])].map(([x, y]) => ({ x, y })).filter(safe);
}
/** Centro de la X del intento `n`, o null si en esta hoja no hay ningún sitio seguro. */
export function xPlace(n, cfg) {
  const spots = xSpots(cfg);
  return spots.length ? spots[n % spots.length] : null;
}

/**
 * ¿La hoja se ve igual girada 180° (dos CDs en fila, uno centrado)? Entonces, sin
 * estrenar, no se sabe cuál es su borde de arriba: la primera X lo marca y hace
 * falta otra, metiendo la hoja con ese borde primero.
 */
export const looksSameTurned = ({ slots, page }) => slots.every((a) => slots.some((b) => Math.hypot(page.w - a.x - b.x, page.h - a.y - b.y) < 2));

/**
 * Primera forma de meter la hoja que se prueba: la más corriente según por dónde
 * entra. En el cajón de delante, siempre pegatinas hacia abajo; por detrás o por la ranura va recto y se imprime la que se ve.
 */
export const firstWay = (feed) => ({ visible: !facesDown(feed), lead: 'top' });

/**
 * Forma siguiente según dónde ha caído la X:
 *   'end'   en la cara de las pegatinas, en la esquina contraria → se gira
 *   'back'  en el dorso → se voltea; en el cajón de delante no, porque ahí las
 *           pegatinas van hacia abajo: es que la hoja se ha metido mal o está
 *           puesta la doble cara, y se repite igual. Si vuelve a salir por detrás
 *           (`backs`), esa impresora es distinta: entonces sí se voltea
 */
export function nextWay(way, where, feed, backs = 0) {
  if (where === 'end') return { ...way, lead: way.lead === 'top' ? 'bottom' : 'top' };
  if (where === 'back' && (!facesDown(feed) || backs >= 2)) return { ...way, visible: !way.visible };
  return way;
}

/**
 * Lo que se guarda cuando la X cae en su sitio: el perfil de la impresora y si
 * la hoja va girada. La página se manda siempre igual que en la prueba, sin girar.
 */
export function wayResult(way) {
  const rotated = way.lead === 'bottom';
  return { printer: { face: way.visible ? 'up' : 'down', arrow: rotated ? 'last' : 'first' }, rotated };
}
