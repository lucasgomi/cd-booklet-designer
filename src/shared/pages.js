// Libritos de varias páginas (4, 8, 12 o 16) cosidos por el centro
// (encuadernación a caballete). Página 1 = portada, la última =
// contraportada; la lista va en la página que se elija y el resto son
// páginas libres que se rellenan con capas (textos, fotos…).
//
// Imposición: cada hoja de papel lleva 4 páginas (2 por cara). Con N páginas
// hay N/4 hojas; la hoja k (desde 0) lleva por fuera [N-2k, 1+2k] y por
// dentro [2+2k, N-1-2k]. Se imprime a doble cara girando por el lado corto,
// se doblan todas juntas y se grapan por el pliegue.

export const PAGE_COUNTS = [4, 8, 12, 16];

/** ¿El librito es de varias páginas? (0 = la hoja de siempre: portada + lista). */
export function isMultipage(state) {
  return !!state?.booklet?.enabled && PAGE_COUNTS.includes(Number(state.booklet.pages));
}

export function pageCount(state) {
  return isMultipage(state) ? Number(state.booklet.pages) : 0;
}

/** Página donde va la lista de canciones (entre 2 y N). */
export function listPage(state) {
  const n = pageCount(state);
  const p = Number(state.booklet.listPage) || 2;
  return Math.min(n, Math.max(2, p));
}

/** Pliegos en orden de lectura: la portada sola, las dobles y la contraportada sola. */
export function spreads(state) {
  const n = pageCount(state);
  if (!n) return [];
  const out = [[1]];
  for (let p = 2; p < n; p += 2) out.push([p, p + 1]);
  out.push([n]);
  return out;
}

/** Nombre corto de un pliego («Portada», «2–3», «Contraportada»). */
export function spreadLabel(state, spread) {
  const n = pageCount(state);
  if (spread.length === 1) return spread[0] === 1 ? 'Portada' : spread[0] === n ? 'Contraportada' : `Pág. ${spread[0]}`;
  return `${spread[0]}–${spread[1]}`;
}

/** Panel de capas de cada página: 'cover' (1), 'list' (la de la lista) o 'pN'. */
export function panelForPage(state, page) {
  if (page === 1) return 'cover';
  if (page === listPage(state)) return 'list';
  return `p${page}`;
}

/** Página a la que corresponde un panel de capas. */
export function pageForPanel(state, panel) {
  if (panel === 'cover') return 1;
  if (panel === 'list') return listPage(state);
  const m = /^p(\d+)$/.exec(panel || '');
  return m ? Number(m[1]) : null;
}

/**
 * Caras a imprimir, en orden: [{ sheet, side: 'fuera'|'dentro', pages: [izq, der] }].
 */
export function imposition(n) {
  if (!PAGE_COUNTS.includes(n)) return [];
  const out = [];
  for (let k = 0; k < n / 4; k += 1) {
    out.push({ sheet: k + 1, side: 'fuera', pages: [n - 2 * k, 1 + 2 * k] });
    out.push({ sheet: k + 1, side: 'dentro', pages: [2 + 2 * k, n - 1 - 2 * k] });
  }
  return out;
}
