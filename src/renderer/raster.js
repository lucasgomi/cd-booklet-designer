// Un trozo del diseño convertido en imagen (lo usan la vista 3D y las fotos de montaje).
import { store } from './store.js';
import { mountSheet, whenReady } from '../shared/render.js';
import { fontCss, loadHtmlToImage } from './font-embed.js';

const PX_PER_MM = 96 / 25.4;

/** Pinta un elemento (en mm) fuera de la vista y lo devuelve como canvas. */
export async function elementCanvas(el, wMm, hMm, pxWidth) {
  const lib = await loadHtmlToImage();
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${wMm}mm;height:${hMm}mm`;
  document.body.appendChild(host);
  try {
    mountSheet(host, el);
    await whenReady(host);
    const width = Math.round(wMm * PX_PER_MM);
    const height = Math.round(hMm * PX_PER_MM);
    return await lib.toCanvas(el, { width, height, pixelRatio: pxWidth / width, cacheBust: false, fontEmbedCSS: await fontCss(el, store.state.customFonts), style: { margin: '0' } });
  } finally { host.remove(); }
}

export function crop(src, x, y, w, hgt) {
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  c.getContext('2d').drawImage(src, x, y, w, hgt, 0, 0, w, hgt);
  return c;
}
