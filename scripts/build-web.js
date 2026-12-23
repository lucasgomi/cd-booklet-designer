// Monta la versión web en dist-web/ para GitHub Pages: los mismos archivos de
// la interfaz, con src/web/api.js haciendo de puente en lugar de Electron.
//   npm run build:web   (después de npm install, que prepara src/vendor)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
  .replace(/(href|src)="\.\.\//g, `$1="${ver}/`)
  .replace(/(href|src)="\.\//g, `$1="${ver}/renderer/`)
  .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <script src="boot.js"></script>\n  <link rel="icon" href="icon.png">');
fs.writeFileSync(path.join(out, 'index.html'), appHtml);
// Si el navegador tiene en caché la página de una versión anterior, sus
// archivos ya no existen: se recarga una vez con la página nueva.
fs.writeFileSync(path.join(out, 'boot.js'), `// Generado por scripts/build-web.js
window.addEventListener('error', (e) => {
  const t = e.target;
  if (!t || !/^(SCRIPT|LINK)$/.test(t.tagName)) return;
  let tried = false;
  try { tried = sessionStorage.getItem('cdb-reload') === '1'; sessionStorage.setItem('cdb-reload', '1'); } catch (err) { /* sin almacenamiento */ }
  if (!tried) location.replace(location.pathname + '?r=' + Date.now() + location.hash);
}, true);
window.addEventListener('load', () => { try { sessionStorage.removeItem('cdb-reload'); } catch (err) { /* sin almacenamiento */ } });
`);
// Enlaces antiguos (/renderer/index.html o /v1.x.x/…): a la dirección principal.
const home = (to) => `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>CD Booklet Designer</title>
  <script>location.replace(${to} + location.hash);</script>
</head>
<body><a href="/cd-booklet-designer/">Abrir CD Booklet Designer</a></body>
</html>
`;
fs.mkdirSync(path.join(out, 'renderer'));
fs.writeFileSync(path.join(out, 'renderer', 'index.html'), home("'../'"));
// GitHub Pages sirve 404.html para cualquier ruta que no existe: la primera
// parte de la ruta es la del sitio (/cd-booklet-designer/).
fs.writeFileSync(path.join(out, '404.html'), home("'/' + (location.pathname.split('/')[1] || '') + '/'"));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`Web lista en ${path.relative(root, out)}/${ver}/ (versión ${pkg.version})`);
