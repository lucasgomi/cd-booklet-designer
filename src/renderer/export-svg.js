// Exportar la hoja como SVG (escritorio y web). Es un SVG con la hoja dentro
// (foreignObject), las imágenes y las tipografías incrustadas: se ve igual en
// cualquier navegador y mide lo mismo que el papel (mm). Los programas de
// dibujo como Inkscape o Illustrator no leen bien ese contenido: para la
// imprenta, el PDF sigue siendo lo indicado.
import { renderSheet, mountSheet, whenReady, scaledState } from '../shared/render.js';
import { sheetWidth, PANEL_MM } from '../shared/model.js';
import { fontCss, loadHtmlToImage } from './font-embed.js';

const PX_PER_MM = 96 / 25.4;

export async function buildSvg(state, assets, { fitScale = 1, fitCols, spread = null } = {}) {
  const lib = await loadHtmlToImage();
  const wMm = sheetWidth(state, spread);
  const hMm = PANEL_MM;
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${wMm}mm;height:${hMm}mm;background:#fff`;
  document.body.appendChild(host);
  try {
    const el = renderSheet(scaledState(state, fitScale, fitCols), assets, { editor: false, spread });
    mountSheet(host, el);
    await whenReady(host);
    const width = Math.round(wMm * PX_PER_MM);
    const height = Math.round(hMm * PX_PER_MM);
    const url = await lib.toSvg(el, { width, height, backgroundColor: '#ffffff', cacheBust: false, fontEmbedCSS: await fontCss(el, state.customFonts), style: { margin: '0' } });
    let svg = decodeURIComponent(url.slice(url.indexOf(',') + 1));
    // Tamaño físico en mm, con la misma escala interna.
    svg = svg.replace(/<svg\b[^>]*>/, (tag) => {
      const clean = tag.replace(/\s(width|height|viewBox)="[^"]*"/g, '');
      return clean.replace(/^<svg/, `<svg width="${wMm}mm" height="${hMm}mm" viewBox="0 0 ${width} ${height}"`);
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
  } finally {
    host.remove();
  }
}
