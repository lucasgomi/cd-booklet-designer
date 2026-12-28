// Abre la web en muchos tamaños, idiomas y temas y avisa de lo que se sale, se corta o
// no se alcanza. Pasa por los espacios, las herramientas, los diálogos y el asistente de
// pegatinas entero, con títulos muy largos y muchas canciones.
//   npm run build:web && npm run check:screens
//   node scripts/check-screens.js --sizes 320x568,1366x768 --langs en --themes pearl --out carpeta [--all]
// Necesita Playwright, que no es dependencia del proyecto (npm i -g playwright). Termina
// con error si encuentra algo. --all guarda captura de todo; si no, sólo de los fallos.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
const list = (name, def) => arg(name, def).split(',');
const SIZES = list('sizes', '320x568,375x667,390x844,393x852,430x932,844x390,768x1024,1024x768,1280x720,1366x768,1920x1080,2560x1440');
const LANGS = list('langs', 'es,en,ca');
const THEMES = list('themes', 'graphite,analog,acid,titanium,swiss,pearl,tide,aurora,sakura,moonlight,fireworks,phosphor,riso');
const OUT = path.resolve(arg('out', path.join(root, 'screens-out')));
const ALL = process.argv.includes('--all');

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch {
  console.error('Falta Playwright: npm i -g playwright (y NODE_PATH="$(npm root -g)").');
  process.exit(2);
}

// ------------------------------------------------------------- servidor

const dist = path.join(root, 'dist-web');
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error('Antes: npm run build:web'); process.exit(2); }
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/manifest+json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/cd-booklet-designer/, '');
  const file = path.join(dist, rel.endsWith('/') ? `${rel}index.html` : rel);
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/cd-booklet-designer/`;

// ----------------------------------------------------- dentro de la página

function inPage() {
  const name = (e) => `${e.localName}${e.id ? `#${e.id}` : ''}${typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/).join('.')}` : ''} «${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 40)}»`;
  // Lo que se mueve de lado a propósito, y los diseños (tienen sus propios avisos).
  const SLIDES = '.style-row, .gallery-chips, .fp-chips, .layouts, #canvas, .stage, .strip, .tool-row, .chips, #strip, pre';
  const DESIGN = '.cdb-sheet, .cdb-label, .cdb-tray, .cdb-spine, .cdb-disc, .thumb-inner, .piece-thumb, .design-disc, .print-page, svg, canvas';
  const slides = (e) => {
    for (let a = e.parentElement; a; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth + 1 && (a.matches(SLIDES) || getComputedStyle(a).overflowY === 'hidden')) return true;
    return false;
  };
  window.problems = (touch) => {
    const out = new Set();
    const W = innerWidth;
    const H = innerHeight;
    if (document.documentElement.scrollWidth > W + 1) out.add(`PÁGINA más ancha que la pantalla: ${document.documentElement.scrollWidth}`);
    const dialog = [...document.querySelectorAll('dialog[open]')].pop();
    if (dialog) {
      const r = dialog.getBoundingClientRect();
      if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.add(`DIÁLOGO fuera de la pantalla: ${name(dialog).slice(0, 60)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    }
    for (const e of (dialog || document.body).querySelectorAll('*')) {
      if (e.closest(DESIGN) || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cs = getComputedStyle(e);
      const extra = e.scrollWidth - e.clientWidth;
      if (/auto|scroll/.test(cs.overflowX) && /auto|scroll/.test(cs.overflowY) && extra > 1 && e.clientWidth && !e.matches(SLIDES)) {
        // Quién lo empuja: lo que más se sale por la derecha (aunque esté dentro de un dibujo).
        const edge = r.left + e.clientLeft + e.clientWidth - e.scrollLeft + 1;
        const far = [...e.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > edge).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
        out.add(`BARRA horizontal: ${name(e).slice(0, 70)} +${extra}${far ? ` por ${name(far).slice(0, 80)} en ${name(far.parentElement).slice(0, 40)}` : ''}`);
      }
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && extra > 1 && e.clientWidth && /hidden|clip/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis') out.add(`TEXTO cortado: ${name(e)} +${extra}`);
      if (e.matches('button, a[href], select, input:not([type=hidden]), textarea, summary') && !slides(e)) {
        if (r.left < -1 || r.right > W + 1) out.add(`CONTROL fuera: ${name(e)} ${Math.round(r.left)}..${Math.round(r.right)}`);
        if (touch && Math.min(r.width, r.height) < 24 && !/checkbox|radio|range/.test(e.type) && cs.display !== 'inline') out.add(`CONTROL pequeño: ${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    // Los botones del pie de un diálogo se tienen que ver sin buscar.
    for (const b of dialog?.querySelectorAll('footer button, .dialog-actions button') || []) {
      const r = b.getBoundingClientRect();
      if (r.width && (r.bottom > H + 1 || r.top < 0)) out.add(`BOTÓN del pie fuera de la vista: ${name(b)}`);
    }
    // Español a la vista con la aplicación en otro idioma. Lo del usuario lleva data-raw o va entre comillas.
    const spanish = window.spanishWords;
    if (spanish) {
      const look = (text, e, where) => {
        const own = text.replace(/«[^»]*»|“[^”]*”|\{\w+\}|Archivo Black|Heavy metal/g, '').trim();
        const word = (own.toLowerCase().match(/\p{L}{3,}/gu) || []).find((w) => spanish.has(w));
        if (word && !e.closest(`${DESIGN}, [data-raw], [translate=no], [lang], textarea, pre, code`.replace('[lang]', '[lang]:not(html)'))) out.add(`SIN TRADUCIR${where} (${word}): «${own.slice(0, 90)}» en ${name(e).slice(0, 40)}`);
      };
      const walk = document.createTreeWalker(dialog || document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (walk.currentNode.data.trim() && !e.matches('script, style') && e.checkVisibility()) look(walk.currentNode.data, e, ''); }
      for (const e of (dialog || document.body).querySelectorAll('[aria-label], [title], [placeholder], img[alt]')) {
        if (e.checkVisibility()) for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (e.hasAttribute(a)) look(e.getAttribute(a), e, ` (${a})`);
      }
    }
    return [...out];
  };
  window.close_ = () => document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  window.unfold = (sel) => document.querySelectorAll(`${sel} details`).forEach((d) => { d.open = true; });
}

async function prepare({ lang }) {
  const B = [...document.scripts].map((s) => s.src).find((s) => s.includes('/web/api.js')).replace('web/api.js', '');
  const load = (f) => import(`${B}renderer/${f}`);
  window.close_();
  window.m = Object.fromEntries(await Promise.all(['store', 'workspace', 'surfaces', 'example', 'theme', 'i18n', 'help', 'settings', 'about', 'wizard', 'style-explorer', 'warnings', 'playlist-dialog', 'musicbrainz-dialog', 'preview3d', 'user-templates', 'spaces/print', 'panels/burn', 'fontpicker', 'printing', 'sound-dialog', 'panels/cropper', 'photo-looks'].map(async (f) => [f.split('/').pop(), await load(`${f}.js`)])));
  await window.m.i18n.setLang(lang);
  if (lang !== 'es') {
    // Palabras que están en los textos en español y nunca en los traducidos.
    const { default: dict } = await import(`${B}shared/i18n/${lang}.js`);
    const words = (list) => new Set(list.join(' ').toLowerCase().replace(/«[^»]*»|\{\w+\}/g, ' ').match(/\p{L}{3,}/gu));
    const other = words(Object.values(dict));
    window.spanishWords = new Set([...words(Object.keys(dict))].filter((w) => !other.has(w)));
  }
  // Nombres larguísimos, sin espacios y muchas canciones: contenido de verdad, no la demo.
  const { state, assets } = window.m.example.exampleProject();
  state.disc.title = 'Un título de disco larguísimo que no se acaba nunca, edición especial de aniversario';
  state.disc.artist = 'La Orquesta Interminable de Artistas de Ejemplo y sus Colaboradores';
  const base = state.tracks[0];
  state.tracks = Array.from({ length: 28 }, (_, i) => ({ ...base, id: `t${i}`, title: i % 5 ? `Canción de ejemplo ${i + 1}` : `Supercalifragilisticoespialidosoinacabable ${i + 1} (versión extendida en directo, remasterizada)` }));
  window.m.store.loadProject(state, assets);
}

// --------------------------------------------------------------- recorrido

const states = {
  ...Object.fromEntries(['home', 'design', 'print', 'burn'].map((w) => [`espacio-${w}`, [`m.workspace.setWorkspace('${w}')`]])),
  ...Object.fromEntries(['project', 'tracks', 'templates', 'elements', 'images', 'text', 'layers', 'colors', 'fonts', 'props'].map((t) => [`herramienta-${t}`, [`m.workspace.setWorkspace('design'); m.surfaces.setSurface('list'); m.workspace.setTool('${t}'); setTimeout(() => unfold('#ws-design'), 60)`]])),
  ...Object.fromEntries(['cover', 'cd', 'tray', 'spine'].map((s) => [`parte-${s}`, [`m.workspace.setWorkspace('design'); m.surfaces.setSurface('${s}'); m.workspace.setTool('props'); setTimeout(() => unfold('#ws-design'), 60)`]])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`imprimir-${i}`, [`m.workspace.closePanel(); m.workspace.setWorkspace('print'); document.querySelectorAll('[data-print]')[${i}]?.click(); setTimeout(() => unfold('#ws-print'), 80)`]])),
  ayuda: ['m.help.openHelp()'],
  bienvenida: ['m.help.openWelcome()'],
  ajustes: ['m.settings.openSettings()'],
  licencias: ['m.about.openAbout()'],
  'asistente-proyecto': ['m.wizard.openWizard()'],
  estilos: ["m['style-explorer'].openStyleExplorer()"],
  letras: ['m.fontpicker.openFontPicker()', 700],
  avisos: ['m.warnings.openWarnings()'],
  lista: ["m['playlist-dialog'].openPlaylistDialog({})"],
  musicbrainz: ["m['musicbrainz-dialog'].openMusicBrainzDialog({})"],
  'mi-plantilla': ["m['user-templates'].saveCurrentDesign()"],
  'codigo-hoja': ["m.printing.openSheetCode('')"],
  'grabar-canciones': ["m.workspace.setWorkspace('burn')"],
  sonido: ["m.workspace.setWorkspace('burn'); [...document.querySelectorAll('#ws-burn .wide-btn')].find((b) => b.textContent.trim() === m.i18n.tr('Escuchar y ajustar…')).click(); setTimeout(() => { document.querySelectorAll('dialog[open] .snd-preset')[2]?.click(); unfold('dialog[open]'); }, 500)", 1500],
  '3d': ['m.preview3d.open3d()', 1500],
};

let found = 0;
let checked = 0;
fs.mkdirSync(OUT, { recursive: true });
const browser = await playwright.chromium.launch();

for (const size of SIZES) {
  const [width, height] = size.split('x').map(Number);
  const touch = width <= 820 || height <= 500;
  for (const lang of LANGS) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'es-ES', serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('cdb-prefs', '{"welcomed":true,"reduceMotion":true}'));
    await context.addInitScript(inPage);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(`EXCEPCIÓN ${e.message}`));
    page.on('console', (x) => { if (x.type() === 'error' && !/ERR_|Failed to load resource/.test(x.text())) errors.push(`CONSOLA ${x.text().slice(0, 160)}`); });
    page.on('dialog', (d) => d.accept());
    await page.goto(url, { timeout: 30000 });
    await page.waitForFunction(() => window.api && document.querySelector('#ws-home'), null, { timeout: 20000 });
    await page.waitForTimeout(600);
    await page.evaluate(prepare, { lang });

    await page.evaluate(() => window.m.workspace.setWorkspace('burn')); // la lista se monta al entrar
    await page.setInputFiles('#burn-files-input', ['tono.wav', 'tono.flac', 'tono-cbr.mp3'].map((f) => path.join(root, 'test', 'fixtures', f)));

    const seen = new Set();
    const check = async (theme, id) => {
      checked += 1;
      const bad = [...await page.evaluate((t) => window.problems(t), touch), ...errors.splice(0)].filter((x) => !seen.has(x));
      bad.forEach((x) => seen.add(x));
      const file = path.join(OUT, `${size}-${lang}-${theme}-${id}.png`);
      if (bad.length || ALL) await page.screenshot({ path: file });
      if (!bad.length) return;
      found += bad.length;
      console.log(`${size} ${lang} ${theme} ${id}\n${bad.map((x) => `   ${x}`).join('\n')}`);
    };

    for (const theme of THEMES) {
      await page.evaluate((t) => { window.close_(); window.m.theme.setTheme(t); }, theme);
      for (const [id, [code, wait = 260]] of Object.entries(states)) {
        try {
          await page.evaluate(`window.close_(); (async () => { ${code} })().catch((e) => console.error(e)); undefined`);
        } catch (e) { errors.push(`NO ABRE ${e.message.slice(0, 120)}`); }
        await page.waitForTimeout(wait);
        await check(theme, id);
      }
      // El asistente de pegatinas, paso a paso, desde una impresora sin estrenar.
      await page.evaluate(() => { window.close_(); localStorage.removeItem('cdb-printers'); window.m.printing.setPrinter?.({ feed: '', face: '', arrow: '', checked: false }); window.m.print.openStickerAssistant(); });
      for (let step = 0; step < 9; step += 1) {
        await page.waitForTimeout(260);
        await check(theme, `pegatinas-${step}`);
        const go = await page.evaluate(() => {
          const d = document.querySelector('dialog.sticker-assistant');
          const see = (s) => [...d.querySelectorAll(s)].filter((x) => x.offsetWidth && !x.disabled);
          const now = d.querySelector('[aria-current=step]')?.dataset.step;
          const pick = see('.wz-choice');
          // Nada de imprimir aquí: se salta con «Ya está impresa».
          const already = see('button').find((x) => x.textContent.trim() === window.m.i18n.tr('Ya se ha impreso'));
          const next = already || (pick.length ? pick[now === 'feed' ? 1 : now === 'done' ? 1 : 0] : see('footer .primary').find((b) => !b.querySelector('svg')));
          if (next) next.click();
          return !!next;
        });
        if (!go) break;
      }
    }
    await context.close();
  }
}
await browser.close();
server.close();
console.log(`${checked} pantallas comprobadas, ${found} problemas.${found || ALL ? ` Capturas en ${OUT}` : ''}`);
process.exit(found ? 1 : 0);
