// Comprueba el paquete de Windows ya compilado: que no lleva nada de más, que latest.yml
// cuadra con el instalador y cuánto ocupa. Lo usa windows-check.yml.
//   node scripts/check-package.mjs dist
//   node scripts/check-package.mjs --report smoke-out/report.json   (resultado del recorrido)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const fail = (text) => { console.error(`✘ ${text}`); process.exitCode = 1; };

if (process.argv[2] === '--report') {
  const report = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  const bad = report.steps.filter((s) => !s.ok);
  console.log(`${report.steps.length} pasos, ${bad.length} con fallo, ${report.errors.length} errores de la interfaz`);
  for (const s of bad) fail(`${s.name}: ${s.error}`);
  for (const e of report.errors) fail(e);
} else {
  const dist = process.argv[2] || 'dist';
  const { listPackage } = await import('@electron/asar');
  const files = listPackage(path.join(dist, 'win-unpacked', 'resources', 'app.asar'), { isPack: false }).map((f) => f.replaceAll('\\', '/'));
  const own = files.filter((f) => !f.startsWith('/node_modules'));
  const extra = own.filter((f) => /^\/(test|docs|scripts|\.github|\.git|screens-out|smoke-out|dist)|\.(map|env|pem|key|log)$|CLAUDE|ROADMAP/.test(f));
  if (extra.length) fail(`Sobra en el paquete: ${extra.slice(0, 10).join(', ')}`);
  for (const f of ['/src/main/main.js', '/src/renderer/index.html', '/LICENSE', '/THIRD-PARTY-NOTICES.md']) if (!files.includes(f)) fail(`Falta ${f}`);
  console.log(`${files.length} archivos en el paquete; módulos: ${[...new Set(files.map((f) => f.match(/^\/node_modules\/(@[^/]+\/[^/]+|[^/]+)/)?.[1]).filter(Boolean))].join(', ')}`);
  const yml = fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8');
  const setup = yml.match(/^path: (.+)$/m)[1].trim();
  const hash = crypto.createHash('sha512').update(fs.readFileSync(path.join(dist, setup))).digest('base64');
  if (hash !== yml.match(/^sha512: (.+)$/m)[1].trim()) fail('latest.yml no cuadra con el instalador');
  for (const f of fs.readdirSync(dist).filter((x) => x.endsWith('.exe'))) console.log(`${f}: ${(fs.statSync(path.join(dist, f)).size / 1048576).toFixed(1)} MB`);
}
