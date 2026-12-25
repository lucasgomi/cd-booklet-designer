// Encuadre de cada foto: qué trozo se ve en su hueco y con cuánto zoom. Se
// guarda por foto en `state.images.views` y vale para cualquier plantilla:
//   x, y  0-100, como `object-position`: qué parte queda dentro
//   z     zoom, 1 = lo justo para llenar el hueco
//   r     proporción de la foto (ancho / alto)
// Las plantillas no saben nada de esto: se aplica a la hoja ya pintada.

export const MAX_ZOOM = 6;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);

export function normalizeView(v) {
  if (!v || typeof v !== 'object') return null;
  return { x: clamp(num(v.x, 50), 0, 100), y: clamp(num(v.y, 50), 0, 100), z: clamp(num(v.z, 1), 1, MAX_ZOOM), r: clamp(num(v.r, 1), 0.05, 20) };
}

export function normalizeViews(views) {
  const out = {};
  if (views && typeof views === 'object' && !Array.isArray(views)) {
    for (const [id, v] of Object.entries(views)) { const n = normalizeView(v); if (n) out[id] = n; }
  }
  return out;
}

/** Tamaño y sitio de la foto respecto a un hueco de w × h. */
export function placePhoto(view, w, h) {
  const k = Math.max(w / view.r, h) * view.z; // alto de la foto
  const W = k * view.r;
  return { w: W, h: k, left: ((w - W) * view.x) / 100, top: ((h - k) * view.y) / 100 };
}

/** El encuadre que deja la foto en (left, top); si no sobra foto en un eje, ahí se queda como está. */
export function viewAt(view, w, h, left, top) {
  const p = placePhoto(view, w, h);
  const axis = (room, at, old) => (room < -0.01 ? clamp((at * 100) / room, 0, 100) : old);
  return { ...view, x: axis(w - p.w, left, view.x), y: axis(h - p.h, top, view.y) };
}

/** Cambia el zoom sin mover el punto (px, py) del hueco. */
export function zoomAt(view, w, h, z, px = w / 2, py = h / 2) {
  const a = placePhoto(view, w, h);
  const next = { ...view, z: clamp(z, 1, MAX_ZOOM) };
  const b = placePhoto(next, w, h);
  return viewAt(next, w, h, px - ((px - a.left) / a.w) * b.w, py - ((py - a.top) / a.h) * b.h);
}

/** Huecos de la hoja `root` que enseñan la foto `url`: [{ el, bg }] (`bg`: va como fondo en CSS). */
export function photoFrames(root, url) {
  if (!url) return [];
  const out = [];
  for (const el of root.querySelectorAll('img')) if (el.style.objectFit === 'cover' && el.getAttribute('src') === url) out.push({ el, bg: false });
  for (const el of root.querySelectorAll('div')) if (el.style.backgroundImage.includes('url("data:image') && el.style.backgroundImage.includes(url)) out.push({ el, bg: true });
  return out;
}

/** Aplica los encuadres guardados. Lo que hay que medir va a `afterMount`. */
export function applyPhotoViews(root, state, assets, afterMount) {
  for (const [id, raw] of Object.entries(state.images.views || {})) {
    const v = normalizeView(raw);
    if (!v || !assets[id]) continue;
    const at = `${v.x}% ${v.y}%`;
    for (const { el, bg } of photoFrames(root, assets[id])) {
      if (!bg) {
        // Escalar desde el mismo punto que fija `object-position` equivale a una foto más grande.
        el.style.objectPosition = at;
        if (v.z > 1) { el.style.transformOrigin = at; el.style.transform = `scale(${v.z})`; }
        continue;
      }
      // Encima de la foto puede ir un degradado: ése sigue llenando el hueco.
      const over = el.style.backgroundImage.startsWith('url(') ? '' : '100% 100%, ';
      el.style.backgroundPosition = over ? `0 0, ${at}` : at;
      el.style.backgroundSize = over ? `${over}cover` : 'cover';
      afterMount.push(() => {
        if (el.clientWidth) el.style.backgroundSize = `${over}${(placePhoto(v, el.clientWidth, el.clientHeight).w / el.clientWidth) * 100}% auto`;
      });
    }
  }
}
