// Dibujos generativos dentro de una plantilla. La plantilla declara cada uno en `gens` y lo
// pinta con `drawSlot`; el inspector saca solo sus controles, los mismos que los de un
// «Gráfico generativo» suelto, y lo que cambie el usuario se guarda en `estilo.gens[clave]`.
import { cleanParams, generatorEl, getGenerator, seedFrom } from '../generators/index.js';

/**
 * Un dibujo: {
 *   key, label,
 *   gen, params         generador y valores de partida;
 *   choices?            otras representaciones: [{ value, label, gen, params }] (la primera, la normal);
 *   link?               { parámetro: clave del estilo }: colores que manda la plantilla;
 *   photo?              'background' (por defecto en los de foto) o 'photo';
 * }
 */
export const slotChoice = (slot, style) => slot.choices?.find((c) => c.value === style.gens?.[slot.key]?.choice) || slot.choices?.[0] || slot;

/** Generador y valores con los que se pinta, ya mezclados con lo que ha cambiado el usuario. */
export function slotParams(slot, style, title = '') {
  const pick = slotChoice(slot, style);
  const g = getGenerator(pick.gen);
  const own = style.gens?.[slot.key]?.params || {};
  const base = { ...slot.params, ...pick.params };
  if (base.seed === undefined && g.params.some((d) => d.key === 'seed')) base.seed = seedFrom(title || 'disco');
  const linked = Object.fromEntries(Object.entries({ ...slot.link, ...pick.link }).map(([k, from]) => [k, style[from]]));
  return { gen: pick.gen, params: cleanParams(pick.gen, { ...base, ...own, ...linked }) };
}
/** Claves que no se enseñan en los ajustes del dibujo: van con los colores de la plantilla. */
export const slotLinked = (slot, style) => Object.keys({ ...slot.link, ...slotChoice(slot, style).link });

/**
 * Pinta el dibujo en una caja de w × h mm. `over`: lo propio de esta pieza (el hueco del CD,
 * el recorte de la portada…), como objeto o como función de los valores del usuario; puede
 * traer `gen` para representar lo mismo de otra manera. `style`: estilos CSS de la caja.
 */
export function drawSlot(ctx, slot, { w, h }, over = {}, style = {}) {
  let { gen, params } = slotParams(slot, ctx.style, ctx.values.titulo || ctx.values.artista);
  const { gen: other, ...patch } = typeof over === 'function' ? over(params, gen) : over;
  if (other) gen = other;
  const id = slot.photo === 'photo' ? (ctx.state.images.photos || [])[0] || ctx.state.images.background : ctx.state.images.background;
  const url = ctx.asset(id);
  const el = generatorEl(gen, { ...params, ...patch }, { w, h }, { tracks: ctx.tracks, photo: url ? { id, url } : null, view: ctx.state.images.views?.[id], sample: true, editor: false });
  Object.assign(el.style, { inset: 'auto', width: `${w}mm`, height: `${h}mm`, ...style });
  return el;
}
