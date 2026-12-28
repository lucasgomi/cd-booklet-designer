// Qué texto va encima de qué color en las plantillas donde no se deduce del nombre del
// control (escenas, fondos con dos colores, bandas, texto sobre foto). Lo usa quien reparte
// una paleta por su cuenta (estilos de la biblioteca y colores de la portada) para que el
// resultado se lea. Sale de medir las plantillas ya pintadas; no toca lo que elige el usuario.
import { contrastRatio, ensureContrast, luminance, hexToRgb, rgbToHex } from './palette.js';

const DARK_PHOTO = '#4A4A4A'; // una foto oscurecida: el texto tiene que ser claro

/** plantilla: [[texto, [fondos], contraste mínimo], …]. Un fondo puede ser un color fijo. */
const TEXT_ON = {
  alambrada: [['logo', ['photo1', 'photo2'], 3], ['ink', ['panel'], 4.5]],
  'arbol-rojo': [['logo', ['sky1', 'sky2', 'ground'], 3], ['ink', ['panel', 'ground'], 4.5]],
  artdeco: [['goldColor', ['bgColor'], 3.5], ['textColor', ['bgColor'], 4.5]],
  'b-degradado': [['ink', ['bg', 'c1', 'c2', 'c3'], 4.5], ['accent', ['bg', 'c1', 'c2', 'c3'], 3.6]],
  bolero: [['ink', ['card', 'ray1', 'ray2'], 4.5], ['accent', ['ray1', 'ray2', 'card'], 3]],
  'c-bento': [['ink', ['tile', 'bg'], 4.5], ['heroInk', ['hero'], 4.5], ['accent', ['tile'], 3]],
  carretera: [['logo', ['sky1', 'sky2', 'ground', 'asphalt'], 3], ['ink', ['panel'], 4.5]],
  cassette: [['inkColor', ['labelColor', 'bgColor'], 4.5], ['textColor', ['bgColor'], 4.5]],
  comic: [['inkColor', ['paperColor', 'panelColor'], 4.5], ['titleColor', ['burstColor'], 3]],
  'f-desenfoque': [['ink', ['card'], 6], ['accent', ['card'], 4.5]],
  'f-duotono': [['light', ['dark'], 3], ['ink', ['bg'], 4.5], ['accent', ['bg'], 3]],
  'f-revista': [['ink', [DARK_PHOTO], 5], ['mast', [DARK_PHOTO], 3], ['accent', [DARK_PHOTO], 3]],
  'f-sangre': [['ink', [DARK_PHOTO, 'bg'], 5], ['accent', [DARK_PHOTO, 'bg'], 3.5]],
  flamenco: [['card', ['band'], 4.5], ['gold', ['band'], 3], ['ink', ['card'], 4.5], ['bg', ['card'], 3]],
  gameboy: [['c0', ['c3', 'c2'], 4.5], ['c1', ['c3'], 3]],
  'header-list': [['headerTitleColor', [DARK_PHOTO, 'headerColor'], 4.5], ['headerInfoColor', [DARK_PHOTO, 'headerColor'], 4.5], ['trackTitleColor', ['bgColor', 'rowColor'], 4.5], ['numberColor', ['bgColor', 'rowColor'], 3], ['durationColor', ['bgColor', 'rowColor'], 3]],
  hiphop90: [['ink', ['card', 'bg', 'c2', 'c1'], 4.5]],
  hongo: [['logo', ['sky1', 'sky2', 'land'], 3], ['ink', ['panel', 'sky1'], 4.5]],
  lineup: [['trackTitleColor', ['bgColor1', 'bgColor2'], 4.5], ['titleColor', ['bgColor1', 'bgColor2'], 4.5], ['infoColor', ['bgColor1', 'bgColor2'], 3], ['numberColor', ['bgColor1', 'bgColor2'], 3], ['separatorColor', ['bgColor1', 'bgColor2'], 2]],
  lofi: [['ink', ['card', 'frame', 'sky1', 'sky2'], 4.5], ['moon', ['sky1', 'sky2'], 3]],
  'luna-llena': [['logo', ['sky1', 'sky2', 'hills', 'hills2'], 3], ['ink', ['panel', 'hills'], 4.5]],
  movida: [['ink', ['card', 'bg'], 4.5], ['c1', ['bg', 'c3'], 2.5], ['c2', ['card'], 2.6]],
  naif: [['logo', ['sky1', 'sky2', 'field', 'field2'], 3], ['ink', ['panel'], 4.5]],
  playlist: [['textColor', ['bgColor', 'topColor'], 4.5], ['dimColor', ['bgColor', 'topColor'], 3]],
  polaroid: [['inkColor', ['paperColor', 'bgColor'], 4.5], ['accentColor', ['paperColor'], 3]],
  'pop-moderno': [['ink', ['bg', 'c1', 'c2', 'c3', 'glass'], 4.5]],
  pop3d: [['inkColor', ['cardColor'], 4.5], ['faceColor', ['inkColor', 'rays1', 'rays2', 'depthColor'], 4.2], ['accentColor', ['cardColor'], 3]],
  'radio-pop': [['badgeTextColor', ['badgeColor'], 3.5], ['textColor', ['panelColor', 'skyTop', 'skyMid'], 3.5], ['mutedColor', ['panelColor'], 3]],
  rave: [['acid', ['bg'], 4], ['accent', ['bg'], 3], ['ink', ['bg'], 4.5]],
  'rock-duro': [['ink', ['bg', 'accent'], 4.5]],
  terminal: [['textColor', ['bgColor'], 4.5], ['accentColor', ['bgColor'], 4.5], ['dimColor', ['bgColor'], 3]],
  'trap-gotico': [['textColor', ['bgColor', 'glowColor'], 4.5], ['chrome1', ['bgColor', 'glowColor'], 4.5], ['chrome2', ['bgColor', 'glowColor'], 3.5], ['numberColor', ['bgColor', 'glowColor'], 3], ['accentColor', ['bgColor', 'glowColor'], 3]],
  'x-salidas': [['ink', ['cell', 'bg'], 4.5], ['accent', ['bg'], 4.5]],
};

/** Las plantillas rehechas traen sus parejas en `textOn` o, si no, heredan las de la anterior. */
export function addTextOn(id, pairs, from) {
  if (pairs || TEXT_ON[from]) TEXT_ON[id] = pairs || TEXT_ON[from];
}

const mix = (a, b, k) => {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return rgbToHex({ r: x.r + (y.r - x.r) * k, g: x.g + (y.g - x.g) * k, b: x.b + (y.b - x.b) * k });
};
const worst = (fg, bgs) => Math.min(...bgs.map((b) => contrastRatio(fg, b)));

/** ¿Este color hace de fondo en la plantilla, aunque por su nombre parezca un texto? */
export const isGround = (tplId, key) => (TEXT_ON[tplId] || []).some(([, on]) => on.includes(key));
/** Las parejas [texto, fondo principal, contraste] de una plantilla. */
export const textPairs = (tplId) => (TEXT_ON[tplId] || []).map(([key, [on], min]) => [key, on, min]);

/**
 * El mismo estilo con los textos legibles sobre lo que tienen debajo. Primero se aclara u
 * oscurece el texto; si va sobre dos colores y ninguno sirve para los dos, el segundo se
 * acerca al primero. `style` lleva todos los colores (los de fábrica incluidos).
 */
export function settleText(tplId, style) {
  const out = { ...style };
  if (tplId === 'f-duotono' && luminance(out.dark) > luminance(out.light)) [out.dark, out.light] = [out.light, out.dark];
  if (tplId === 'f-sangre' && luminance(out.bg) > 0.18) [out.bg, out.ink] = [out.ink, out.bg];
  const settled = new Set();
  for (const [key, on, min] of TEXT_ON[tplId] || []) {
    const value = (k) => (k.startsWith('#') ? k : out[k]);
    // Sobre el primer fondo se lee siempre; entre lo que vale, lo que mejor va con los demás.
    const best = () => {
      const bgs = on.map(value);
      const tries = [out[key], ...bgs.map((b) => ensureContrast(out[key], b, min)), '#FFFFFF', '#111111'].filter((c) => contrastRatio(c, bgs[0]) >= min);
      return tries.find((c) => worst(c, bgs) >= min) || tries.sort((x, y) => worst(y, bgs) - worst(x, bgs))[0] || ensureContrast(out[key], bgs[0], min);
    };
    let fg = best();
    for (const k of on.slice(1)) {
      if (k.startsWith('#') || settled.has(k)) continue; // ya sirve de fondo a otro texto
      const from = out[k];
      for (let step = 1; step <= 10 && contrastRatio(fg, out[k]) < min; step += 1) { out[k] = mix(from, value(on[0]), step / 10); fg = best(); }
    }
    out[key] = fg.toUpperCase();
    on.forEach((k) => settled.add(k));
  }
  return out;
}
