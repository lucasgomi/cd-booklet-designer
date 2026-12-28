// Genera los iconos PNG de Disc Studio a partir de src/renderer/brand/logo.svg:
//   build/icon.png (1024 px, Electron e instalador) y los de la PWA. Y los de cada tema
//   (src/shared/theme-icons.js), para la ventana de Windows y la web instalada.
//   node scripts/make-icons.js   (usa Playwright, sólo para desarrollo)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { THEME_ICONS, themeIconSvg } from '../src/shared/theme-icons.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = fs.readFileSync(path.join(root, 'src/renderer/brand/logo.svg'), 'utf8');
// Versión «maskable» (Android recorta en círculo) y la de iOS, que redondea él:
// fondo a sangre, sin esquinas ni filo, y el símbolo con más margen.
const bleed = (pad) => svg.replace(/<rect x="\.5"[^>]*\/>/, '').replace('viewBox="0 0 64 64"', `viewBox="${-pad} ${-pad} ${64 + 2 * pad} ${64 + 2 * pad}"`)
  .replace('<rect width="64" height="64" rx="14"', `<rect x="${-pad}" y="${-pad}" width="${64 + 2 * pad}" height="${64 + 2 * pad}"`);
const out = [
  [svg, 1024, 'build/icon.png'],
  [svg, 192, 'src/renderer/brand/icon-192.png'],
  [svg, 512, 'src/renderer/brand/icon-512.png'],
  [bleed(8), 512, 'src/renderer/brand/icon-maskable-512.png'],
  [bleed(0), 180, 'src/renderer/brand/apple-touch-icon.png'],
  ...Object.keys(THEME_ICONS).flatMap((id) => [
    [themeIconSvg(id), 256, `src/renderer/brand/themes/${id}.png`],
    [themeIconSvg(id, { bleed: 8 }), 512, `src/renderer/brand/themes/${id}-maskable.png`],
    [themeIconSvg(id), 512, `src/renderer/brand/themes/${id}-512.png`],
    [themeIconSvg(id, { bleed: 0 }), 180, `src/renderer/brand/themes/${id}-touch.png`]]),
];
fs.mkdirSync(path.join(root, 'src/renderer/brand/themes'), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [code, size, file] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${code}`);
  await page.screenshot({ path: path.join(root, file), omitBackground: true });
  console.log(file, size);
}
await browser.close();
