// Perfiles de impresora y orientación de la hoja. Puro: lo usan la pantalla
// de imprimir, el asistente de pegatinas y las pruebas.
//
//   feed   por dónde se mete la hoja: 'rear' (bandeja trasera), 'front'
//          (cajón frontal) o 'manual' (ranura de una en una). Cambia la
//          explicación y el dibujo; no cambia lo que se imprime.
//   face   cara de la hoja que recibe tinta tal y como la metes: 'up' (la que
//          miras al meterla), 'down' (la que no ves) o '' (sin averiguar).
//          Con el cajón de delante es siempre 'down'.
//   arrow  borde donde sale la flecha «▲ ARRIBA» de la hoja de prueba: 'first'
//          (el que entró primero, lo habitual), 'last' o '' (sin averiguar).
//   offsetX, offsetY  ajuste fino en mm sobre el papel, ya puesto como sale.
let seq = 0;
const pid = () => { seq += 1; return `pr_${Date.now().toString(36)}${seq.toString(36)}`; };
const clamp = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0));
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
    face: facesDown(feed) ? 'down' : oneOf(p.face, ['up', 'down']),
    arrow: oneOf(p.arrow, ['first', 'last']),
    offsetX: clamp(p.offsetX, 10),
    offsetY: clamp(p.offsetY, 10),
    checked: !!p.checked,
  };
}

export function normalizePrinters(data) {
  const list = (Array.isArray(data?.list) ? data.list : []).map(normalizePrinter);
  if (!list.length) list.push(normalizePrinter());
  return { current: list.some((p) => p.id === data?.current) ? data.current : list[0].id, list };
}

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
