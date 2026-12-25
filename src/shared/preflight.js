// Inspector antes de imprimir: lo que se sabe del proyecto y de la hoja sin mirar la
// pantalla. Niveles: 'stop' (no se puede imprimir así), 'bad' (saldrá mal, tú decides),
// 'warn' (conviene mirarlo), 'info' y 'ok'. Lo que hay que medir ya pintado (letra
// pequeña, lista que no cabe, fotos) lo añade print-parts.js. Puro.
import { contrastRatio } from './palette.js';
import { palette } from './templates/kit.js';
import { currentStyle, PANEL_MM } from './model.js';
import { layerBox, layerLabel } from './layers.js';

export const SAFE_MM = 3;
export const MIN_PT = 4.5;

const say = (level, text) => ({ level, text });
const list = (names) => (names.length === 1 ? `«${names[0]}»` : `«${names[0]}» y ${names.length - 1} más`);

/** Capas con texto o códigos: qué se corta y qué queda pegado al corte. */
export function checkLayers(layers = []) {
  const seen = layers.filter((l) => !l.hidden && l.opacity !== 0 && ['text', 'qr', 'barcode'].includes(l.type));
  const cut = [];
  const near = [];
  for (const l of seen) {
    const b = layerBox(l);
    const gap = Math.min(b.left, b.top, PANEL_MM - b.right, PANEL_MM - b.bottom);
    if (gap < 0) cut.push(layerLabel(l)); else if (gap < SAFE_MM) near.push(layerLabel(l));
  }
  return [
    cut.length ? say('warn', `${list(cut)} sobresale${cut.length > 1 ? 'n' : ''} de la hoja y quedará cortado al imprimir.`) : null,
    near.length ? say('warn', `${list(near)} está${near.length > 1 ? 'n' : ''} a menos de ${SAFE_MM} mm de la línea de corte.`) : null,
  ].filter(Boolean);
}

/** ¿Se lee la lista sobre su fondo? Sólo con los colores del estilo (una foto detrás no cuenta). */
export function checkContrast(state) {
  const { bg, ink } = palette(currentStyle(state));
  const ratio = contrastRatio(ink, bg);
  return ratio < 3 ? [say('warn', `El texto tiene poco contraste con el fondo (${ratio.toFixed(1).replace('.', ',')}) y puede no leerse bien impreso.`)] : [];
}

/** Papel, marcas y sangrado de las carátulas. */
export function checkPaper(opt) {
  const out = [];
  if (!opt.marks) out.push(say('warn', 'Sin marcas de corte ni sangrado, una pequeña desviación al cortar deja un borde blanco.'));
  else if (!opt.bleed) out.push(say('info', 'Sin sangrado, el corte debe seguir exactamente las marcas para no dejar un borde blanco.'));
  return out;
}

/** La hoja de pegatinas: medidas imposibles, pegatinas gastadas y bordes. */
export function checkSheet(sheet) {
  const { page, slots, diameter, bleed = 0, selected = [], used = [] } = sheet;
  const out = [];
  const again = selected.filter((i) => used.includes(i));
  if (!selected.length) out.push({ ...say('stop', used.length >= slots.length ? 'Esta hoja no tiene pegatinas libres. Empieza una hoja nueva.' : 'Selecciona al menos una pegatina de la hoja.'), choose: true });
  else if (again.length) out.push(say('stop', `La pegatina ${again[0] + 1} está marcada como usada.`));
  else out.push(say('ok', `${selected.length === 1 ? 'Una pegatina seleccionada' : `${selected.length} pegatinas seleccionadas`}, ninguna usada.`));
  const r = diameter / 2;
  const edge = (s) => Math.min(s.x, s.y, page.w - s.x, page.h - s.y) - r;
  const outside = slots.findIndex((s) => edge(s) < -0.5);
  if (outside >= 0) out.push(say('stop', `La pegatina ${outside + 1} sobresale de la hoja. Revisa las medidas.`));
  const pair = slots.flatMap((a, i) => slots.slice(i + 1).map((b, j) => [i, i + 1 + j, Math.hypot(a.x - b.x, a.y - b.y)])).find(([, , d]) => d < diameter - 0.5);
  if (pair) out.push(say('stop', `Las pegatinas ${pair[0] + 1} y ${pair[1] + 1} se superponen. Revisa las medidas.`));
  else if (outside < 0 && Math.min(...slots.map(edge)) - bleed < 3) out.push(say('info', 'Las pegatinas están muy cerca del borde de la hoja y pueden quedar dentro de los márgenes no imprimibles.'));
  if (page.w > 212) out.push(say('info', 'Esta hoja es de tamaño Carta. Selecciona también ese tamaño en el diálogo de impresión.'));
  return out;
}

/** Los avisos, lo más serio primero. */
const ORDER = ['stop', 'bad', 'warn', 'ok', 'info'];
export const sortChecks = (items) => [...items].sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level));
export const blocking = (items) => items.find((c) => c.level === 'stop') || null;
