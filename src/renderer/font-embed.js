// Tipografías incrustadas para las imágenes que se generan en la página
// (PNG/JPEG de la web y SVG en las dos versiones): sólo las familias, grosores
// y estilos que usa la hoja, con los archivos dentro como data URL.
import { fetchFontCss } from '../shared/fonts.js';

const toDataUrl = (blob) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });

/** @font-face de lo que se usa (familia, grosor y estilo), con los archivos incrustados. */
export async function fontCss(root, customFonts) {
  const used = new Map(); // familia -> Set('400 normal')
  const add = (stack, weight, style) => {
    for (const f of String(stack || '').split(',')) {
      const fam = f.trim().replace(/^['"]|['"]$/g, '');
      if (!used.has(fam)) used.set(fam, new Set());
      used.get(fam).add(`${weight} ${style === 'italic' ? 'italic' : 'normal'}`);
    }
  };
  for (const el of [root, ...root.querySelectorAll('*')]) {
    const cs = getComputedStyle(el);
    add(cs.fontFamily, cs.fontWeight, cs.fontStyle);
  }
  // Las incluidas (rutas relativas a su CSS) y las descargadas (ya absolutas).
  const local = new URL('../vendor/fonts/fonts.css', import.meta.url).href;
  const sheets = [{ url: local, text: await fetch(local).then((r) => r.text()).catch(() => '') }];
  for (const f of customFonts || []) if (used.has(f)) sheets.push({ url: local, text: await fetchFontCss(f).catch(() => '') });
  // Las tipografías subidas por el usuario (ya van como data URL).
  const own = document.getElementById('cdb-user-fonts')?.textContent;
  if (own) sheets.push({ url: local, text: own });
  const faces = [];
  for (const { url, text } of sheets) {
    for (const block of text.match(/@font-face\s*{[^}]*}/g) || []) {
      const family = /font-family:\s*['"]?([^;'"]+)['"]?;/.exec(block)?.[1];
      if (!family || !used.has(family)) continue;
      const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
      // Sólo latín (las que no indican rango, o las que cubren U+0000-00FF / U+0100…).
      if (range && !/U\+0000-00FF|U\+0100/i.test(range)) continue;
      const src = /url\(['"]?([^)'"]+)['"]?\)/.exec(block)?.[1];
      if (!src) continue;
      const weight = Number(/font-weight:\s*(\d+)/.exec(block)?.[1] || 400);
      const style = /font-style:\s*italic/.test(block) ? 'italic' : 'normal';
      faces.push({ family, weight, style, block, src: new URL(src, url).href });
    }
  }
  // Para cada grosor usado, el más cercano que exista de esa familia.
  const wanted = new Set();
  for (const [family, combos] of used) {
    for (const combo of combos) {
      const [w, style] = combo.split(' ');
      const options = faces.filter((f) => f.family === family && f.style === style);
      const pool = options.length ? options : faces.filter((f) => f.family === family);
      if (!pool.length) continue;
      const best = pool.reduce((a, b) => (Math.abs(b.weight - w) < Math.abs(a.weight - w) ? b : a)).weight;
      for (const f of pool) if (f.weight === best) wanted.add(f);
    }
  }
  let css = '';
  for (const f of wanted) {
    const data = await fetch(f.src).then((r) => r.blob()).then(toDataUrl).catch(() => null);
    if (data) css += f.block.replace(/url\([^)]+\)/, `url(${data})`) + '\n';
  }
  return css;
}


let htmlToImage = null;
/** Carga html-to-image (sólo cuando hace falta). */
export function loadHtmlToImage() {
  if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
  if (htmlToImage) return htmlToImage;
  htmlToImage = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/html-to-image.js', import.meta.url).href;
    s.onload = () => resolve(window.htmlToImage);
    s.onerror = () => { htmlToImage = null; reject(new Error('No se ha podido cargar el generador de imágenes. Recarga la página y vuelve a intentarlo')); };
    document.head.appendChild(s);
  });
  return htmlToImage;
}
