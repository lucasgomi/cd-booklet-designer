// Monta la versión web en dist-web/ para GitHub Pages: los mismos archivos de
// la interfaz, con src/web/api.js haciendo de puente en lugar de Electron.
//   npm run build:web   (después de npm install, que prepara src/vendor)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_ICONS } from '../src/shared/theme-icons.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const out = path.join(root, 'dist-web');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (process.env.WEB_VERSION) pkg.version = process.env.WEB_VERSION.replace(/^v/, '');

if (!fs.existsSync(path.join(src, 'vendor', 'fonts.js'))) {
  console.error('Falta src/vendor: ejecuta antes «npm install» (o node scripts/prepare-vendor.js).');
  process.exit(1);
}
fs.rmSync(out, { recursive: true, force: true });
// Cada versión va en su carpeta (v1.8.0/…): así el navegador nunca mezcla
// archivos en caché de una versión anterior con los nuevos.
const ver = `v${pkg.version}`;
const app = path.join(out, ver);
for (const dir of ['renderer', 'shared', 'print', 'vendor', 'web']) {
  fs.cpSync(path.join(src, dir), path.join(app, dir), { recursive: true, filter: (f) => !f.endsWith('.map') });
}
fs.writeFileSync(path.join(app, 'web', 'build-info.js'), `export const VERSION = ${JSON.stringify(`${pkg.version} (web)`)};\n`);
fs.copyFileSync(path.join(root, 'build', 'icon.png'), path.join(out, 'icon.png'));

// La raíz es la propia app (la dirección no cambia nunca), con sus archivos
// apuntando a la carpeta de esta versión.
const appHtml = fs.readFileSync(path.join(src, 'renderer', 'index.html'), 'utf8')
  .replace("script-src 'self'", "script-src 'self' https://api.deezer.com") // Deezer, por JSONP: sólo en la web
  .replace(/(href|src)="\.\.\//g, `$1="${ver}/`)
  .replace(/(href|src)="\.\//g, `$1="${ver}/renderer/`)
  .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <script src="boot.js"></script>\n  <link rel="manifest" href="manifest.webmanifest">\n  <link rel="apple-touch-icon" href="${ver}/renderer/brand/apple-touch-icon.png">\n  <meta name="apple-mobile-web-app-capable" content="yes">\n  <meta name="apple-mobile-web-app-title" content="Disc Studio">`);
fs.writeFileSync(path.join(out, 'index.html'), appHtml);
// Si el navegador tiene en caché la página de una versión anterior, sus
// archivos ya no existen: se recarga una vez con la página nueva.
fs.writeFileSync(path.join(out, 'boot.js'), `// Generado por scripts/build-web.js
// Para saber qué letras se han usado (pwa.js): por defecto sólo se apuntan 250 archivos.
if (performance.setResourceTimingBufferSize) performance.setResourceTimingBufferSize(3000);
window.addEventListener('error', (e) => {
  const t = e.target;
  if (!t || !/^(SCRIPT|LINK)$/.test(t.tagName)) return;
  let tried = false;
  try { tried = sessionStorage.getItem('cdb-reload') === '1'; sessionStorage.setItem('cdb-reload', '1'); } catch (err) { /* sin almacenamiento */ }
  if (!tried) location.replace(location.pathname + '?r=' + Date.now() + location.hash);
}, true);
window.addEventListener('load', () => { try { sessionStorage.removeItem('cdb-reload'); } catch (err) { /* sin almacenamiento */ } });
`);
// ------------------------------------------------------------------ PWA
// Manifest para instalarla como app y un Service Worker que guarda la versión
// actual para usarla sin conexión.
const BETA = /-beta/.test(pkg.version);
const manifest = (theme, name) => {
  const at = `${ver}/renderer/brand/themes/${theme}`;
  const [bg] = THEME_ICONS[theme];
  return JSON.stringify({
    name,
    short_name: name,
    description: 'Diseña, imprime y graba CD: libretos, pegatinas y discos de audio.',
    lang: 'es',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: bg,
    theme_color: bg,
    categories: ['design', 'music', 'productivity'],
    icons: [
      { src: `${at}.png`, sizes: '256x256', type: 'image/png' },
      { src: `${at}-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${at}-maskable.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }, null, 2);
};
// Uno por tema: la app se instala con el icono del tema que se está usando (web/api.js).
const manifests = (dir, name) => { for (const id of Object.keys(THEME_ICONS)) fs.writeFileSync(path.join(dir, id === 'graphite' ? 'manifest.webmanifest' : `manifest-${id}.webmanifest`), manifest(id, name)); };
manifests(out, BETA ? 'Disc Studio Beta' : 'Disc Studio');
// Se guardan al instalarse todos los archivos de la versión menos las
// tipografías (14 MB) y los textos completos de las licencias: las
// tipografías se guardan la primera vez que se usan.
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
// Las de la propia interfaz (los trece temas) sí: sin conexión tiene que verse igual.
const uiFont = (rel) => /\/(inter-latin-[4-7]00|dm-sans-latin-[4-7]00|rubik-latin-[5-7]00|archivo-black-latin-400|barlow-condensed-latin-[5-7]00|arimo-latin-[4-7]00|jetbrains-mono-latin-400)-normal\.woff2$/.test(rel);
const lazy = (rel) => !uiFont(rel) && (/\/vendor\/fonts\/.*\.(woff2?|ttf)$/.test(rel) || /(licenses-text\.js|THIRD-PARTY-LICENSES\.txt)$/.test(rel));
const files = walk(app).map((f) => `${ver}/${path.relative(app, f).split(path.sep).join('/')}`).filter((f) => !lazy(`/${f}`) && !/\/brand\/themes\//.test(f));
const swTemplate = fs.readFileSync(path.join(root, 'src', 'web', 'sw.js'), 'utf8');
fs.writeFileSync(path.join(out, 'sw.js'), swTemplate
  .replace('__VERSION__', ver)
  .replace('[/* __PRECACHE__ */]', JSON.stringify(['./', 'manifest.webmanifest', 'boot.js', ...files], null, 0)));

// Enlaces antiguos (/renderer/index.html o /v1.x.x/…): a la dirección principal.
const home = (to) => `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Disc Studio</title>
  <script>location.replace(${to} + location.hash);</script>
</head>
<body><a href="/cd-booklet-designer/">Abrir Disc Studio</a></body>
</html>
`;
fs.mkdirSync(path.join(out, 'renderer'));
fs.writeFileSync(path.join(out, 'renderer', 'index.html'), home("'../'"));
// GitHub Pages sirve 404.html para cualquier ruta que no existe: la primera
// parte de la ruta es la del sitio (/cd-booklet-designer/).
fs.writeFileSync(path.join(out, '404.html'), home("'/' + (location.pathname.split('/')[1] || '') + '/'"));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
// La carpeta del canal de pruebas existe siempre: si no hay ninguna versión de prueba en
// marcha, lleva la misma que la raíz, con los proyectos que se hicieron allí.
// `beta.yml` pone encima la de prueba.
if (!BETA) {
  const beta = path.join(out, 'beta');
  fs.mkdirSync(beta);
  for (const f of [ver, 'icon.png', 'index.html', 'boot.js', 'sw.js']) fs.cpSync(path.join(out, f), path.join(beta, f), { recursive: true });
  manifests(beta, 'Disc Studio Beta');
}
console.log(`Web lista en ${path.relative(root, out)}/${ver}/ (versión ${pkg.version})`);
