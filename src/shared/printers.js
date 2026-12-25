// Perfiles de impresora y orientación de la hoja. Puro: lo usan la pantalla
// de imprimir, el asistente de pegatinas y las pruebas.
//
//   feed   por dónde se mete la hoja: 'rear' (bandeja trasera), 'front'
//          (cajón frontal) o 'manual' (ranura de una en una). Cambia la
//          explicación y el dibujo; no cambia lo que se imprime.
//   face   cara de la hoja que recibe tinta tal y como la metes: 'up' (la que
//          miras al meterla), 'down' (la que no ves) o '' (sin averiguar).
//          Con el cajón de delante se da por hecho 'down', salvo que la prueba
//          de las X haya dicho otra cosa.
//   arrow  borde donde sale la flecha «▲ ARRIBA» de la hoja de prueba: 'first'
//          (el que entró primero, lo habitual), 'last' o '' (sin averiguar).
//   scaleX, scaleY  corrección de escala en % (100 = ninguna): se mide con la hoja
//          de calibración y se aplica a todo lo que se imprime.
//   offsetX, offsetY  ajuste fino en mm sobre el papel, ya puesto como sale.
let seq = 0;
const pid = () => { seq += 1; return `pr_${Date.now().toString(36)}${seq.toString(36)}`; };
const clamp = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0));
/** Más de un 3 % no es la impresora: es que está ajustando al papel, y eso se quita en su ventana. */
export const MAX_SCALE = 3;
const scale = (v) => +Math.min(100 + MAX_SCALE, Math.max(100 - MAX_SCALE, Number(v) || 100)).toFixed(2);
const oneOf = (v, list) => (list.includes(v) ? v : '');

export const FEEDS = ['rear', 'front', 'manual'];

/** En el cajón de delante el papel da la vuelta por dentro: se imprime siempre la cara de abajo. */
export const facesDown = (feed) => feed === 'front';

export function normalizePrinter(p = {}) {
  const feed = oneOf(p.feed, FEEDS);
  return {
    id: p.id || pid(),
    name: String(p.name || 'Mi impresora').slice(0, 60),
    feed,
    face: facesDown(feed) && !(p.checked && p.face === 'up') ? 'down' : oneOf(p.face, ['up', 'down']),
    arrow: oneOf(p.arrow, ['first', 'last']),
    offsetX: clamp(p.offsetX, 10),
    offsetY: clamp(p.offsetY, 10),
    scaleX: scale(p.scaleX),
    scaleY: scale(p.scaleY),
    checked: !!p.checked,
  };
}

export function normalizePrinters(data) {
  const list = (Array.isArray(data?.list) ? data.list : []).map(normalizePrinter);
  if (!list.length) list.push(normalizePrinter());
  return { current: list.some((p) => p.id === data?.current) ? data.current : list[0].id, list };
}

/** Lo que se olvida al empezar de cero: el nombre se queda. */
export const UNCALIBRATED = { feed: '', face: '', arrow: '', checked: false, offsetX: 0, offsetY: 0, scaleX: 100, scaleY: 100 };

/**
 * Corrección según lo que mide una regla de `len` mm impresa sin corregir:
 * { scale } o { error: 'read' (no es una medida) | 'fit' (la impresora ajusta al papel) }.
 */
export function scaleFrom(measured, len) {
  const m = Number(measured);
  if (!Number.isFinite(m) || m < len * 0.5 || m > len * 1.5) return { error: 'read' };
  const pct = (100 * len) / m;
  return Math.abs(pct - 100) > MAX_SCALE ? { error: 'fit' } : { scale: +pct.toFixed(2) };
}
export const hasScale = (p) => p.scaleX !== 100 || p.scaleY !== 100;

/** ¿Se sabe ya todo lo que hace falta para decir cómo meter la hoja? */
export const isCalibrated = (p) => !!(p.feed && p.face && p.arrow);

/**
 * Hoja tal y como hay que mandarla a imprimir. La página se gira 180° si la
 * hoja se mete al revés, o si la impresora saca lo de arriba por el borde que
 * entra el último; si pasan las dos cosas, se compensan.
 */
export function effectiveSheet(sheet, p) {
  return { ...sheet, rotated: !!sheet.rotated !== (p.arrow === 'last'), offsetX: p.offsetX, offsetY: p.offsetY };
}

/**
 * Cómo hay que meter la hoja de pegatinas, en datos (el texto y el dibujo
 * salen de aquí): cara que se ve al meterla y borde que entra primero.
 */
export function feedOrientation(sheet, p) {
  return {
    known: isCalibrated(p),
    stickersVisible: p.face === 'up' ? true : p.face === 'down' ? false : null,
    leadingEdge: sheet.rotated ? 'bottom' : 'top',
  };
}

/**
 * Ajuste nuevo a partir de lo que se ha desviado la hoja de prueba, mirándola
 * con la flecha «ARRIBA» hacia arriba (mm, + a la derecha / hacia abajo). El
 * ajuste se guarda en coordenadas del papel que sale: si la página va girada,
 * la desviación que se ve es la contraria.
 */
export function correctOffsets(p, dx, dy, rotated = false) {
  const k = rotated ? -1 : 1;
  return { offsetX: +clamp(p.offsetX - k * (Number(dx) || 0), 10).toFixed(2), offsetY: +clamp(p.offsetY - k * (Number(dy) || 0), 10).toFixed(2) };
}
