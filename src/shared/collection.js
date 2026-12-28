// Colecciones de varios discos. Cada disco es un proyecto normal, con su archivo; lo que los
// une es `state.collection` = { id, name, discs }: el mismo `id` en todos, el nombre de la
// colección y cuántos discos tiene. El número de cada uno es el de siempre (`disc.discNumber`).
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
export const MAX_DISCS = 99;

export function normalizeCollection(c) {
  if (!c || typeof c !== 'object' || !/^[\w-]{1,40}$/.test(c.id || '')) return null;
  return { id: c.id, name: String(c.name ?? '').slice(0, 300), discs: Math.min(MAX_DISCS, Math.max(1, Math.round(Number(c.discs)) || 1)) };
}

/** Número por el que se ordena («2», «CD 2», «02»…); sin número, al final. */
export const discOrder = (n) => Number(/\d+/.exec(String(n ?? ''))?.[0] ?? Infinity);

/** El siguiente número libre de una colección. */
export function nextDisc(numbers) {
  const taken = numbers.map(discOrder).filter(Number.isFinite);
  return Math.max(0, ...taken) + 1;
}

/** Otro disco con el mismo diseño y los mismos datos, sin canciones. */
export function newDisc(from, number, discs) {
  const s = copy(from);
  s.tracks = [];
  s.groups = {};
  s.disc.discNumber = String(number);
  s.collection = { ...s.collection, discs };
  return s;
}

/** Lo que es de la hoja del diseño y no de cada disco. */
const LOOK = ['templateId', 'layout', 'styles', 'booklet', 'box', 'autoFit', 'autoGrow', 'colorByGroup', 'guides'];

/**
 * Pone en `to` el diseño de `from`. Nunca toca canciones, datos del disco ni el texto del
 * lomo escrito a mano. Con `photos`, también las fotos; con `layers`, los elementos añadidos.
 */
export function shareDesign(from, to, { photos = true, layers = true } = {}) {
  const s = copy(to);
  for (const k of LOOK) if (from[k] !== undefined) s[k] = copy(from[k]);
  // Las tipografías se suman: `to` puede usar las suyas en sus elementos.
  s.customFonts = [...new Set([...(to.customFonts || []), ...(from.customFonts || [])])];
  const face = (f) => `${f.family}|${f.weight}|${f.style}`;
  const news = copy(from.userFonts || []);
  s.userFonts = [...(s.userFonts || []).filter((f) => !news.some((n) => face(n) === face(f))), ...news];
  s.tray = { ...copy(from.tray), spineText: to.tray?.spineText || '' };
  s.label = copy(from.label);
  if (photos) s.images = copy(from.images);
  else s.label.image = to.label?.image ?? null;
  if (layers) {
    s.layers = copy(from.layers);
    s.detached = copy(from.detached || {});
    for (const l of s.layers) if (from.images.looks?.[l.asset]) s.images.looks = { ...s.images.looks, [l.asset]: copy(from.images.looks[l.asset]) };
  }
  s.disc = { ...s.disc, show: copy(from.disc.show), totalFormat: from.disc.totalFormat };
  return s;
}
