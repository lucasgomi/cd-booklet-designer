// Saca del código todos los textos de la interfaz, como los busca el traductor
// (src/renderer/translate.js): los literales tal cual y las plantillas con {0}, {1}…
//   node scripts/ui-texts.js        → los que faltan por traducir en cada idioma
//   node scripts/ui-texts.js --all  → todos, con el archivo donde están
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Ni la prueba automática, ni los diccionarios, ni lo que se imprime dentro de un diseño.
const SKIP = /(smoke|i18n[\w-]*|example|google-fonts|sw)\.js$|shared.i18n/;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

// Atributos y claves cuyo valor se lee en pantalla.
const UI_KEYS = /^(text|title|label|aria-label|ariaLabel|placeholder|alt|help|description|name|hint|note|sub|caption|category|unit|group|msg|message|why|fix|body|summary|empty|short|long|detail|info|section|what|how|where|intro|filterName|ok|cta|action|done|step|steps|tip|more|lead|buttons)$/;
const word = /[a-záéíóúñü]{2,}/i;
const code = /^[a-z0-9_.:#/\-[\]()=,*>+~"'%\s]*$/; // selectores, clases, valores CSS… (todo en minúsculas)

function looksLikeText(raw, strong) {
  const s = raw.replace(/\{\d+\}/g, '0');
  if (!word.test(s) || /^([\s\d×·.,:()%+/-]|mm|cm|MB|KB|GB|px|ppp|dB|kHz|Hz|kb\/s|min|CD|PDF|PNG|JPEG|SVG|WAV)+$/.test(s) || /^(font-|width:|\d+ \d+px|\{\d+\} \d+px)|gl_|vec[234]|outgoing|#include/.test(s) || /^(https?:|data:|\.{0,2}\/|--|@|<|(\{\d+\}|0)?M\d)/.test(s.trim()) || /[{};]\s*$|var\(--|rgba?\(|gradient\(|\bpx\b.*\bsolid|url\(/.test(s)) return false;
  if (/[áéíóúñ¿¡«»…]/i.test(s)) return true;
  if (strong) return !/^[a-z]+(-[a-z0-9]+)+$/.test(s);
  return /^[A-ZÁÉÍÓÚÑ¿¡]/.test(s) ? /^[A-Z][a-z]+( |$)/.test(s) || / [a-z]{2,}/.test(s) : / /.test(s) && !code.test(s);
}

/** [{ text, file, line }] */
export function uiTexts() {
  const out = new Map();
  for (const file of ['renderer', 'shared', 'web', 'print', 'main'].flatMap((d) => walk(path.join(root, 'src', d))).filter((f) => f.endsWith('.js') && !SKIP.test(f) && !f.includes(`${path.sep}vendor${path.sep}`))) {
    const src = fs.readFileSync(file, 'utf8');
    const ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    const inTemplates = /shared\/templates\//.test(file.split(path.sep).join('/'));
    const add = (text, node, strong) => {
      const s = text.replace(/\s+/g, ' ').trim();
      if (s && looksLikeText(s, strong) && !out.has(s)) out.set(s, { text: s, file: path.relative(root, file), line: node.loc.start.line });
    };
    const visit = (n, strong = false, key = '') => {
      if (!n || typeof n.type !== 'string') return;
      switch (n.type) {
        case 'ImportDeclaration': case 'ExportAllDeclaration': return;
        case 'Literal': if (typeof n.value === 'string' && (!inTemplates || strong || key === 'C')) add(n.value, n, strong); return;
        case 'TemplateLiteral': {
          if (!inTemplates || strong) { let i = 0; add(n.quasis.map((q, k) => q.value.cooked + (k < n.expressions.length ? `{${i++}}` : '')).join(''), n, strong); }
          n.expressions.forEach((e) => visit(e, false));
          return;
        }
        // Los nombres de las paletas y parejas de letras también son propios.
        case 'VariableDeclarator': if (/^(PALETTES|FONT_PAIRS)$/.test(n.id.name)) return; visit(n.init, false, n.id.name); return;
        case 'Property': {
          const k = n.key.name ?? n.key.value;
          if (inTemplates && k === 'presets') return; // los nombres de los estilos son nombres propios
          if (/^(defaults|colors|fonts|style)$/.test(k) && inTemplates && k !== 'colors' && k !== 'fonts') return; // textos de muestra del diseño
          visit(n.value, UI_KEYS.test(String(k)), String(k));
          if (n.computed) visit(n.key);
          return;
        }
        case 'ConditionalExpression': visit(n.test); visit(n.consequent, strong); visit(n.alternate, strong); return;
        case 'LogicalExpression': visit(n.left, strong); visit(n.right, strong); return;
        case 'MemberExpression': visit(n.object); if (n.computed && n.property.type !== 'Literal') visit(n.property); return;
        case 'BinaryExpression': {
          if (/^[=!]=/.test(n.operator)) return;
          if (n.operator !== '+') break;
          // 'a' + x + 'b' se lee en pantalla de una pieza: es como una plantilla.
          const parts = [];
          const flat = (x) => { if (x.type === 'BinaryExpression' && x.operator === '+') { flat(x.left); flat(x.right); } else parts.push(x); };
          flat(n);
          if (!parts.some((x) => /Literal/.test(x.type) && typeof (x.value ?? '') === 'string')) break;
          let i = 0;
          let text = '';
          for (const x of parts) {
            if (x.type === 'Literal') text += x.value;
            else if (x.type === 'TemplateLiteral') x.quasis.forEach((q, k) => { text += q.value.cooked + (k < x.expressions.length ? `{${i++}}` : ''); x.expressions[k] && visit(x.expressions[k]); });
            else { text += `{${i++}}`; visit(x, strong); }
          }
          if (!inTemplates || strong) add(text, n, strong);
          return;
        }
        case 'CallExpression': {
          const f = n.callee.name || n.callee.property?.name;
          if (/^(t|querySelector|querySelectorAll|closest|matches|getElementById|addEventListener|setItem|getItem|removeItem|import|warn|error|log|RegExp|invoke)$/.test(f)) { n.arguments.slice(f === 't' ? 1 : 0).filter((a) => !/Literal/.test(a.type)).forEach((a) => visit(a)); return; }
          break;
        }
        default:
      }
      for (const [k, v] of Object.entries(n)) {
        if (k === 'loc' || k === 'type') continue;
        if (Array.isArray(v)) v.forEach((x) => visit(x, strong && n.type === 'ArrayExpression')); else if (v && typeof v === 'object') visit(v);
      }
    };
    visit(ast);
  }
  return [...out.values()];
}

/** Lo que es igual en todos los idiomas: nombres propios, unidades, plantillas… */
export const SAME = new Set(["Atkinson", "Jarvis", "Floyd-Steinberg", "{0} stroke=\"{1}\" stroke-width=\"{2}\" stroke-linejoin=\"round\" opacity=\"{3}\">{4}</g>", "Top", "Right", "Bottom", "Left", "image", "math", "music", "texture", "audio", "windows", "Beta", "Disc Studio {0}", "#EXTM3U {0}", "#EXTINF:{0},{1}{2} {3}", "{0} TRK · {1}", "position:absolute;font:7pt/1.3 Inter,sans-serif;color:#444;{0}",
  "github.com/lucasgomi/cd-booklet-designer", "Electron", "design", "text", "cd", "{0}{1} — Disc Studio", 
  "Files", "Disc Studio", "ón", "user-guide user-guide-{0} dragging", "AbortError", "#e9f1ee", "Bricolage Grotesque, Inter, sans-serif", 
  "Inter, sans-serif", "Caveat, cursive", "rotate({0} {1} {2})", "translate({0} {1})", "Google Fonts", "Aa", 
  "Aa ▾", "Ctrl + D", "Cover Art Archive", "Montserrat", "pt", "Alt + ↑", "Alt + ↓", "{0} bits", "{0} kbps", 
  "{0} LUFS", "ón que no se lee", "16px '{0}'", "{0} mm · {1}°", "icon{0} st-b", "em", "m:ss", "Spotify", 
  "Deezer", "Tidal", "translateY({0}px) scale({1}) rotate(-90deg)", "translate(-50%, -50%) rotate({0}deg)", 
  "{0} (3D).png", "min(100%, 300px, {0}vh)", "check", "info", "LUFS", "dBTP", "ms", "⌀ 117 mm", "ok", "Graphite Studio", 
  "Analog", "Acid Disc", "Titanium", "Swiss Edition", "Pearl", "Tide", "Aurora", "Sakura", "Moonlight", "Fireworks", "{0}px \"JetBrains Mono\", monospace", "16px \"JetBrains Mono\"", "Phosphor", "Riso", "{0} - {1}.wav", "Opus", "Vorbis", "Bypass", 
  "transparent {0}mm, {1} {2}mm, {3} {4}mm, {5} {6}mm", "transparent {0}mm, {1} {2}mm", "calc({0} * {1})", 
  "Fontshare", "Fontsource", "{0} 0 obj", "q {0} 0 0 {1} 0 0 cm /I Do Q", "trailer << /Size {0} /Root 1 0 R /Info 3 0 R >> startxref {1} %%EOF", 
  "Permanent Marker", "[{fecha}]", "Rock Salt", "Unbounded", "Minimal", "Inter", "Monoton", "Retro 70s", 
  "Shrikhand", "Bagel Fat One", "Poppins", "Rubik Mono One", "Archivo Black", "Space Mono", "Pop 3D", "Bungee", 
  "{titulo}!", "Bangers", "Retro 3D", "Nabla", "Tilt Neon", "Kaushan Script", "Special Elite", "Ley latina", 
  "Est enim, iudices, haec non scripta, sed nata lex; quam non didicimus, accepimus, legimus", "Cormorant Garamond", 
  "Digital", "{0}{1}% auto", "Apple Music", "top", "bottom", "drop-shadow({0}mm {1}mm {2}mm {3})", "White girl music", 
  "Bauhaus", "Bento", "Coquette", "Pixel", "Fanzine", "Flamenco", "Rap / trap", "Heavy metal", "Indie", "Jazz", 
  "Lo-fi", "Playlist", "Polaroid", "Pop", "Logo", "Rave", "Setlist", "Synthwave", "PARENTAL", "1 H 16 MIN", 
  "1H 16MIN", "1 h 16 min", "76 MIN", "{0}H {1}MIN", "{0} h {1} min", "{0} MIN", "{0} H {1} MIN", "{0}{1} 12px '{2}'", 
  "scale({0}, {1})", "position:absolute;inset:0;transform:scale({0},{1});transform-origin:50% 50%", "calc({0} - 0.5mm)", 
  "deny", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36", 
  "Accept", "Disc Studio - hoja de calibración.pdf", "{0} - pegatina", "{0} - contraportada.pdf", "{0} - pegatina.png"]);
export const missing = (dict) => uiTexts().filter((x) => !(x.text in dict) && !SAME.has(x.text));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--all')) for (const x of uiTexts()) console.log(`${x.file}:${x.line}\t${x.text}`);
  else {
    for (const id of ['en', 'ca']) {
      const list = missing((await import(`../src/shared/i18n/${id}.js`)).default);
      console.log(`${id}: faltan ${list.length}`);
      for (const x of list) console.log(`  ${x.file}:${x.line}\t${x.text}`);
    }
  }
}
