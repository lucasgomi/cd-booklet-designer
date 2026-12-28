// Fábrica de plantillas «Carátula + lista» con poco código: colores,
// tipografías y ajustes propios en una sola declaración, más piezas para
// fotos (la imagen de fondo y las fotos de los collages).
import { h, fontStack, rgba } from '../dom.js';
import { standardControls, COMMON_DEFAULTS, trackColumns, text, fill, layer, svgUrl, grain } from './kit.js';
import { seeded, hashSeed, listColumns, COLUMNS_CONTROL, deco, panelOf } from './common.js';

export { h, fontStack, rgba, trackColumns, text, fill, layer, svgUrl, grain, seeded, hashSeed, deco, panelOf };

/**
 * def: { id, name, description, category,
 *   colors: [[clave, etiqueta, valor]], fonts: [[etiqueta, prefijo, familia, grosor, tamaño]],
 *   texts?: [[clave, etiqueta]], options?: [control…] (sección «Forma»), defaults?: {…},
 *   decorations?, presets?, render(ctx), renderCover?(ctx),
 *   renderDisc?(ctx) (fondo de la pegatina, 120 × 120), discText?(estilo) → { color, band? },
 *   discOwn? (true: el fondo del CD ya lleva el título y el artista, sin los textos en curva de siempre),
 *   gens? (dibujos generativos con ajustes propios, ver gen.js),
 *   textOn? (parejas de texto y fondo, como en text-on.js) }
 */
export function template(def) {
  const defaults = { ...COMMON_DEFAULTS };
  for (const [key, , value] of def.colors) defaults[key] = value;
  for (const [, p, family, weight, size] of def.fonts) Object.assign(defaults, { [`${p}Font`]: family, [`${p}Weight`]: weight, [`${p}Size`]: size });
  // Columnas automáticas: el ajuste pasa a dos si la letra encoge demasiado.
  const options = [...(def.options || [])];
  if (def.columns !== false) { defaults.columns = 'auto'; options.push(COLUMNS_CONTROL); }
  Object.assign(defaults, def.defaults || {});
  const controls = standardControls(def.colors.map(([k, l]) => [k, l]), def.fonts.map(([l, p]) => [l, p]), def.texts);
  if (def.gens) defaults.gens = {};
  if (options.length) controls.unshift({ section: 'Forma', items: options });
  return {
    id: def.id,
    category: def.category,
    name: def.name,
    description: def.description,
    defaults,
    decorations: def.decorations || [],
    presets: def.presets || [{ name: 'Original', style: {} }, { name: 'Invertido', style: { bg: defaults.ink, ink: defaults.bg } }],
    controls,
    render: def.render,
    ...Object.fromEntries(['renderCover', 'renderDisc', 'discText', 'discOwn', 'spine', 'textOn', 'gens'].filter((k) => def[k]).map((k) => [k, def[k]])),
  };
}

// ------------------------------------------------------------------ fotos

/** La imagen de fondo del proyecto (o null). */
export const bgPhoto = (ctx) => ctx.asset(ctx.state.images.background);

/** Fotos de los collages; si no hay, la de fondo. */
export function photoList(ctx) {
  const list = (ctx.state.images.photos || []).map((id) => ctx.asset(id)).filter(Boolean);
  if (list.length) return list;
  const bg = bgPhoto(ctx);
  return bg ? [bg] : [];
}

/**
 * Una foto que cubre su caja. Sin foto, un relleno de color con rayas
 * suaves (para que la plantilla se vea bien antes de subir nada).
 */
export function photoBox(url, { style = {}, filter = '', fallback = ['#3A3F4B', '#5B6372'], seed = 1 } = {}) {
  if (url) {
    return h('div', { style: { position: 'relative', overflow: 'hidden', ...style } },
      h('img', { src: url, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter } }));
  }
  const r = seeded(seed * 97 + 13);
  const angle = Math.round(r() * 180);
  return h('div', {
    style: {
      position: 'relative', overflow: 'hidden', ...style,
      background: `repeating-linear-gradient(${angle}deg, ${rgba('#FFFFFF', 0.07)} 0 1.2mm, transparent 1.2mm 2.8mm), linear-gradient(${angle + 60}deg, ${fallback[0]}, ${fallback[1]})`,
    },
  });
}

/** Total de segundos de la lista. */
export const totalSeconds = (tracks) => tracks.reduce((a, t) => a + (t.seconds || 0), 0);

/** Lista estándar con la letra y colores de la plantilla (una o dos columnas). */
export function list(s, tracks, opts = {}) {
  return trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, cols: listColumns(s), ...opts });
}

/** Columna flexible (lo habitual: título arriba y la lista llenando el resto). */
export const column = (style, ...children) => h('div', { style: { position: 'absolute', display: 'flex', flexDirection: 'column', ...style } }, ...children);

