// En Windows y sin grabadora: comprueba que el script de grabación compila su código,
// que IMAPI2 monta el disco sin pausas y que la imagen lleva las canciones tal cual.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { powershellPath } from '../src/main/burn.js';

const script = path.resolve('src/main/burn/imapi-burn.ps1');
const run = (action) => {
  const r = spawnSync(powershellPath(), ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', script, '-Action', action], { encoding: 'utf8' });
  console.log(`--- ${action} (${r.status})\n${r.stdout}${r.stderr}`);
  return r.stdout.split(/\r?\n/).filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
};
const drives = run('drives').at(-1);
const check = run('check').find((m) => m.type === 'check');
const good = check?.results?.length === 3 && check.results.every((r) => r.seamless && r.same && r.starts.join() === '0,300,750' && r.leadout === 1125);
console.log(good ? 'Bien: la imagen sale sin pausas y con las muestras exactas.' : 'MAL');
process.exit(good && ['drives', 'error'].includes(drives?.type) ? 0 : 1);
