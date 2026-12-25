// Grabar CDs de audio desde el proceso principal: lanza el script de
// PowerShell (IMAPI2) y le pasa las pistas en archivos temporales.
// No importa Electron para poder probarlo con un PowerShell de mentira.
import { spawn as nodeSpawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createLineParser, powershellArgs, makeBurnJob, MAX_TRACKS, SECTOR } from '../shared/disc-burn.js';

const fail = (code, message = '', extra = {}) => ({ ok: false, error: { code, message, ...extra } });

/** powershell.exe de Windows (por ruta completa: no depende del PATH). */
export function powershellPath(env = process.env) {
  const exe = path.win32.join(env.SystemRoot || env.windir || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return fs.existsSync(exe) ? exe : 'powershell.exe';
}

/**
 * opts: { script, tmpRoot, platform = process.platform, spawn, powershell }.
 * Devuelve { drives, prepare, writeTrack, burn, cancel, discard, cleanup }.
 */
export function createBurner({ script, tmpRoot, platform = process.platform, spawn = nodeSpawn, powershell = null }) {
  const jobs = new Map();
  let running = null;

  /** Lanza el script y va pasando cada mensaje a onMessage. Resuelve con { code, messages, stderr }. */
  function run(action, jobFile, onMessage = () => {}, timeoutMs = 0) {
    return new Promise((resolve) => {
      let child;
      try {
        child = spawn(powershell || powershellPath(), powershellArgs(script, action, jobFile), { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (e) {
        resolve({ code: -1, messages: [], stderr: e.message, spawnError: true });
        return;
      }
      const messages = [];
      let stderr = '';
      let timer = 0;
      const parser = createLineParser((m) => { messages.push(m); onMessage(m); });
      child.stdout.setEncoding?.('utf8');
      child.stdout.on('data', (d) => parser.push(d));
      child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-4000); });
      let settled = false;
      const finish = (code, spawnError = false) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        parser.end();
        resolve({ code, messages, stderr, spawnError });
      };
      child.on('error', (e) => { stderr += e.message; finish(-1, true); });
      child.on('close', (code) => finish(code));
      if (timeoutMs) timer = setTimeout(() => { child.kill(); }, timeoutMs);
    });
  }

  /** El resultado del script: el último 'done'/'drives' o el último 'error'. */
  function outcome(res) {
    const err = [...res.messages].reverse().find((m) => m.type === 'error');
    if (err) return { ok: false, error: { ...err } };
    if (res.spawnError) return fail('powershell', res.stderr.trim());
    const done = [...res.messages].reverse().find((m) => m.type === 'done' || m.type === 'drives');
    if (done && res.code === 0) return { ok: true, ...done };
    return fail('write', (res.stderr || '').trim().split(/\r?\n/).slice(-3).join(' ') || `El proceso de grabación ha terminado con un error (código ${res.code} de PowerShell). Vuelve a intentarlo.`);
  }

  const notWindows = () => platform !== 'win32';

  async function drives() {
    if (notWindows()) return fail('platform');
    const r = outcome(await run('drives', null, () => {}, 90000));
    if (!r.ok) return r;
    const list = [].concat(r.drives ?? []).map((d) => ({ ...d, letters: [].concat(d.letters ?? []), media: d.media ? { ...d.media, speeds: [].concat(d.media.speeds ?? []) } : null }));
    return list.length ? { ok: true, drives: list } : fail('nodrives');
  }

  /** Carpeta temporal para las pistas de un CD. */
  function prepare() {
    if (notWindows()) return fail('platform');
    fs.mkdirSync(tmpRoot, { recursive: true });
    const dir = fs.mkdtempSync(path.join(tmpRoot, 'disc-studio-burn-'));
    const id = path.basename(dir);
    jobs.set(id, { dir, tracks: [] });
    return { ok: true, id };
  }

  const trackFile = (job, index) => path.join(job.dir, `pista-${String(index + 1).padStart(2, '0')}.pcm`);

  /** Escribe (o añade, con append) el PCM de la pista `index` (desde 0). */
  function writeTrack(id, index, bytes, { append = false } = {}) {
    const job = jobs.get(id);
    if (!job) return fail('job', 'trabajo desconocido');
    if (!Number.isInteger(index) || index < 0 || index >= MAX_TRACKS) return fail('job', 'pista no válida');
    if (!(bytes instanceof Uint8Array)) return fail('job', 'datos no válidos');
    const file = trackFile(job, index);
    if (append) fs.appendFileSync(file, bytes); else fs.writeFileSync(file, bytes);
    job.tracks[index] = file;
    return { ok: true };
  }

  /** Graba las pistas del trabajo. onProgress recibe los mensajes 'progress' y 'log'. */
  async function burn(id, { drive, mode = 'tao', verify = false, speed = 0, eject = true } = {}, onProgress = () => {}) {
    if (notWindows()) return fail('platform');
    if (running) return fail('busy');
    const job = jobs.get(id);
    if (!job) return fail('job', 'trabajo desconocido');
    const tracks = [];
    for (let i = 0; i < job.tracks.length; i += 1) {
      const f = job.tracks[i];
      if (!f || !fs.existsSync(f)) return fail('track', `falta la pista ${i + 1}`);
      if (fs.statSync(f).size % SECTOR) return fail('track', `la pista ${i + 1} no está rellenada a sector`);
      tracks.push(f);
    }
    let data;
    try {
      data = makeBurnJob({ drive, tracks, mode, verify, speed, eject, cancelFile: path.join(job.dir, 'cancelar') });
    } catch (e) {
      return fail('job', e.message);
    }
    running = true;
    const jobFile = path.join(job.dir, 'trabajo.json');
    fs.writeFileSync(jobFile, JSON.stringify(data), 'utf8');
    try {
      const res = await run('burn', jobFile, (m) => { if (m.type === 'progress' || m.type === 'log') onProgress(m); });
      return outcome(res);
    } finally {
      running = null;
      discard(id);
    }
  }

  /** Pide parar: el script lo mira entre pistas y mientras lee cada una. */
  function cancel(id) {
    const job = jobs.get(id);
    if (!job) return { ok: false };
    try { fs.writeFileSync(path.join(job.dir, 'cancelar'), '1'); } catch { /* ya no existe */ }
    return { ok: true };
  }

  /** Borra las pistas temporales (si no se está grabando con ellas). */
  function discard(id) {
    const job = jobs.get(id);
    if (!job) return { ok: true };
    jobs.delete(id);
    try { fs.rmSync(job.dir, { recursive: true, force: true }); } catch { /* se borrará con los temporales */ }
    return { ok: true };
  }

  /** Al cerrar la app: si se está grabando se pide parar; luego fuera temporales. */
  function cleanup() {
    for (const id of [...jobs.keys()]) {
      if (running) cancel(id);
      else discard(id);
    }
  }

  return { drives, prepare, writeTrack, burn, cancel, discard, cleanup, isBusy: () => !!running };
}
