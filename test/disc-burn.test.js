// Grabación directa (IMAPI2): lo que se puede probar sin Windows ni grabadora.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  SECTOR, MIN_TRACK_SECTORS, PREGAP_SECTORS, paddedLength, padToSector, cdTrackPcm, discSectors, createLineParser,
  powershellArgs, makeBurnJob, checkDriveId, burnErrorText, driveLabel, sectorsToSeconds, speedToSectors,
} from '../src/shared/disc-burn.js';
import { encodeWav } from '../src/shared/audio-cd.js';
import { toCdPcm as pcm16le } from '../src/shared/audio/dsp.js';
import { createBurner, powershellPath } from '../src/main/burn.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(here, '..', 'src', 'main', 'burn', 'imapi-burn.ps1');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cdbook-burn-'));

// ------------------------------------------------------------- PCM

test('relleno a sector de 2352 bytes y mínimo de 4 s', () => {
  assert.equal(SECTOR, 588 * 4);
  assert.equal(paddedLength(0), MIN_TRACK_SECTORS * SECTOR);
  assert.equal(paddedLength(1, 0), SECTOR);
  assert.equal(paddedLength(SECTOR * 400, 0), SECTOR * 400);
  assert.equal(paddedLength(SECTOR * 400 + 1), SECTOR * 401);
  const pcm = new Uint8Array(SECTOR * 400 + 10).fill(7);
  const out = padToSector(pcm);
  assert.equal(out.length, SECTOR * 401);
  assert.equal(out[SECTOR * 400 + 9], 7);
  assert.equal(out[SECTOR * 400 + 10], 0, 'el relleno es silencio');
  const exact = new Uint8Array(SECTOR * 300);
  assert.equal(padToSector(exact), exact, 'si ya es múltiplo no se copia');
});

test('PCM de CD: 16 bits little-endian intercalado, mono duplicado', () => {
  const l = Float32Array.from([0, 1, -1, 0.5, 2]);
  const r = Float32Array.from([0.25, -0.5, 0, -2, 0]);
  const pcm = cdTrackPcm([l, r]);
  assert.equal(pcm.length % SECTOR, 0);
  assert.equal(pcm.length, MIN_TRACK_SECTORS * SECTOR);
  const v = new DataView(pcm.buffer);
  const s = (i) => v.getInt16(i * 2, true);
  assert.deepEqual([s(0), s(1)], [0, Math.round(0.25 * 32767)]);
  assert.deepEqual([s(2), s(3)], [32767, -16384]);
  assert.deepEqual([s(4), s(5)], [-32768, 0]);
  assert.deepEqual([s(8), s(9)], [32767, 0], 'se recorta a ±1');
  assert.equal(pcm[3], (Math.round(0.25 * 32767) >> 8) & 255, 'byte alto después (little-endian)');
  const mono = cdTrackPcm([l]);
  const m = new DataView(mono.buffer);
  assert.equal(m.getInt16(4, true), m.getInt16(6, true), 'mono: L = R');
});

test('el PCM es el mismo que va dentro del WAV', () => {
  const ch = [Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 10)), Float32Array.from({ length: 1000 }, (_, i) => Math.cos(i / 7))];
  const wav = encodeWav(ch);
  const pcm = pcm16le(ch);
  const at = Buffer.from(wav).indexOf('data');
  assert.ok(at > 0);
  assert.deepEqual(wav.slice(at + 8, at + 8 + pcm.length), pcm);
});

test('sectores de un disco con la pausa de 2 s por pista', () => {
  assert.equal(PREGAP_SECTORS, 150);
  assert.equal(discSectors([SECTOR * 300, SECTOR * 1000]), 300 + 1000 + 300);
  assert.equal(sectorsToSeconds(360000), 4800);
  assert.equal(speedToSectors(24), 1800);
});

// --------------------------------------------------------- protocolo

test('líneas JSON: trozos partidos, \\r\\n, BOM y texto suelto', () => {
  const got = [];
  const p = createLineParser((m) => got.push(m));
  p.push('\uFEFF{"type":"progress","phase":"wri');
  p.push('ting","track":1}\r\n{"type":"done","tracks":2}\nAVISO: algo de PowerShell\r\n');
  p.push(Buffer.from('{"type":"error","code":"nomedia"'));
  assert.equal(got.length, 3);
  p.push('}');
  p.end();
  assert.deepEqual(got, [
    { type: 'progress', phase: 'writing', track: 1 },
    { type: 'done', tracks: 2 },
    { type: 'log', text: 'AVISO: algo de PowerShell' },
    { type: 'error', code: 'nomedia' },
  ]);
  const odd = [];
  const q = createLineParser((m) => odd.push(m));
  q.push('{roto\n[1,2]\n{"sin":"tipo"}\n\n');
  assert.deepEqual(odd.map((m) => m.type), ['log', 'log', 'log']);
});

// ------------------------------------------------------- argumentos

test('argumentos de PowerShell: separados, validados y sin texto del usuario', () => {
  const script = 'C:\\Archivos de programa\\Disc Studio\\resources\\app.asar.unpacked\\src\\main\\burn\\imapi-burn.ps1';
  const a = powershellArgs(script, 'drives');
  assert.deepEqual(a, ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', script, '-Action', 'drives']);
  const b = powershellArgs(script, 'burn', 'C:\\Users\\José\\AppData\\Local\\Temp\\Disc Studio\\x\\trabajo.json');
  assert.deepEqual(b.slice(-2), ['-JobFile', 'C:\\Users\\José\\AppData\\Local\\Temp\\Disc Studio\\x\\trabajo.json']);
  assert.throws(() => powershellArgs(script, 'drives; calc'));
  assert.throws(() => powershellArgs(script, 'burn'), /trabajo/);
  assert.throws(() => powershellArgs('imapi-burn.ps1', 'drives'), /script/, 'ruta relativa');
  assert.throws(() => powershellArgs('C:\\a" -Command "calc.ps1', 'drives'), /script/, 'comillas');
  assert.throws(() => powershellArgs(script, 'burn', 'C:\\a\nb.json'), /trabajo/, 'salto de línea');
});

test('trabajo de grabación: se comprueba todo', () => {
  const drive = '\\\\?\\scsi#cdrom&ven_marca&prod_modelo#5&1a2b3c&0&000000#{53f56308-b6bf-11d0-94f2-00a0c91efb8b}';
  const job = makeBurnJob({ drive, tracks: ['C:\\t\\pista-01.pcm', 'C:\\t\\pista-02.pcm'], speed: 16, eject: 1, mode: 'dao', verify: 1, cancelFile: 'C:\\t\\cancelar' });
  assert.throws(() => makeBurnJob({ drive, tracks: ['/t/a.pcm'], mode: 'x', cancelFile: '/t/c' }), /modo/);
  assert.deepEqual(job, { version: 1, mode: 'dao', verify: true, drive, tracks: ['C:\\t\\pista-01.pcm', 'C:\\t\\pista-02.pcm'], speedSectors: 1200, eject: true, cancelFile: 'C:\\t\\cancelar' });
  assert.equal(makeBurnJob({ drive, tracks: ['/t/a.pcm'], cancelFile: '/t/c' }).speedSectors, 0, 'sin velocidad: la máxima');
  assert.throws(() => makeBurnJob({ drive, tracks: [], cancelFile: '/t/c' }), /pistas/);
  assert.throws(() => makeBurnJob({ drive, tracks: Array(100).fill('/t/a.pcm'), cancelFile: '/t/c' }), /99/);
  assert.throws(() => makeBurnJob({ drive, tracks: ['/t/a.pcm'], speed: 2.5, cancelFile: '/t/c' }), /velocidad/);
  assert.throws(() => makeBurnJob({ drive, tracks: ['pista.pcm'], cancelFile: '/t/c' }), /pista/);
  assert.throws(() => makeBurnJob({ drive: 'a\u0000b', tracks: ['/t/a.pcm'], cancelFile: '/t/c' }), /grabadora/);
  assert.throws(() => checkDriveId(''), /grabadora/);
});

test('textos de errores y de la grabadora', () => {
  assert.match(burnErrorText({ code: 'platform' }), /Windows/);
  assert.match(burnErrorText({ code: 'nospace', needed: 75 * 60 * 81, free: 75 * 60 * 79 }), /81 min y hay 79/);
  assert.match(burnErrorText({ code: 'write', message: 'Fallo', hresult: '0xC0AA0300' }), /ha fallado\. Código de error de Windows: 0xC0AA0300\.$/);
  assert.equal(burnErrorText({ code: 'raro', message: 'El disco no gira' }), 'El disco no gira.');
  assert.equal(driveLabel({ vendor: 'MARCA ', product: 'Grabadora X', letters: ['E:\\'] }), 'E: · MARCA Grabadora X');
  assert.equal(driveLabel({ letters: [] }), 'Grabadora');
});

// -------------------------------------------------------------- script

test('el script de PowerShell lleva BOM y no ejecuta texto', () => {
  const raw = fs.readFileSync(SCRIPT);
  assert.deepEqual([...raw.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'UTF-8 con BOM para Windows PowerShell 5.1');
  const src = raw.toString('utf8');
  assert.match(src, /\[ValidateSet\('drives', 'burn', 'check'\)\]/);
  assert.doesNotMatch(src, /Invoke-Expression|\biex\b|-EncodedCommand|\[ScriptBlock\]::Create/i);
  assert.doesNotMatch(src, /Get-Content -Path|Test-Path -Path|Get-Item -Path/, 'las rutas van con -LiteralPath');
  assert.match(src, /IMAPI2\.MsftDiscFormat2TrackAtOnce/);
  assert.match(src, /AddAudioTrack/);
  assert.match(src, /ReleaseMedia/);
});

// Si hay PowerShell (pwsh) en el equipo, se comprueba que el script se lee.
const pwsh = process.env.CDBOOK_PWSH || (() => { try { execFileSync('pwsh', ['-v'], { stdio: 'ignore' }); return 'pwsh'; } catch { return null; } })();
test('el script se analiza sin errores en PowerShell', { skip: !pwsh && 'no hay pwsh' }, () => {
  const check = path.join(tmp, 'parse.ps1');
  fs.writeFileSync(check, 'param([string]$Path)\n$t = $null; $e = $null\n[void][System.Management.Automation.Language.Parser]::ParseFile($Path, [ref]$t, [ref]$e)\n$e.Count\n');
  const out = execFileSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', check, '-Path', SCRIPT], { encoding: 'utf8' });
  assert.equal(out.trim(), '0');
});

// El script entero contra una IMAPI2 de mentira que exige el mismo orden que la de verdad. En
// Windows se usa el PowerShell 5.1 de la app y la imagen del disco la monta el propio Windows.
const shell = process.platform === 'win32' ? powershellPath() : pwsh;
const TRACKS = [300, 450].map((n, i) => {
  const file = path.join(tmp, `fake-${i}.pcm`);
  fs.writeFileSync(file, Buffer.alloc(n * SECTOR, i + 1));
  return file;
});
function fakeBurn(rules = '', job = {}) {
  const out = path.join(tmp, `fake-out-${Math.random().toString(36).slice(2)}`);
  const jobFile = `${out}.json`;
  fs.writeFileSync(jobFile, JSON.stringify({ version: 1, drive: 'x', tracks: TRACKS, mode: 'tao', verify: false, speedSectors: 750, eject: true, cancelFile: `${out}.cancel`, ...job }));
  const r = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(here, 'fixtures', 'fake-imapi.ps1'), '-Script', SCRIPT, '-JobFile', jobFile, '-Out', out, '-Rules', rules], { encoding: 'utf8' });
  const messages = r.stdout.split(/\r?\n/).filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0));
  return { last: messages.at(-1), audio: read(out), steps: read(`${out}.log`).toString().trim().split('\n'), info: r.stdout + r.stderr };
}
const noShell = { skip: !shell && 'no hay PowerShell' };

test('grabar pista a pista: la velocidad, con el disco ya preparado', noShell, () => {
  const { last, audio, steps, info } = fakeBurn();
  assert.equal(last?.type, 'done', info);
  assert.equal(last.speedIgnored, false);
  assert.deepEqual(steps, ['prepare', 'speed 750', `track ${300 * SECTOR}`, `track ${450 * SECTOR}`, 'release', 'eject']);
  assert.ok(audio.equals(Buffer.concat(TRACKS.map((f) => fs.readFileSync(f)))), 'el audio llega entero');
});

test('grabar: velocidad no admitida y grabadora ocupada no lo impiden', noShell, () => {
  const { last, info } = fakeBurn('nospeed,busy');
  assert.equal(last?.type, 'done', info);
  assert.equal(last.speedIgnored, true);
});

test('grabar: sólo se culpa al disco si el fallo es del disco', noShell, () => {
  const used = fakeBurn('used');
  assert.equal(used.last?.code, 'media', used.info);
  const odd = fakeBurn('odd');
  assert.equal(odd.last?.code, 'prepare', odd.info);
  assert.equal(odd.last.hresult, '0xC0AA02FF');
});

test('grabar sin interrupciones: la imagen de Windows y el orden de las llamadas', { skip: process.platform !== 'win32' && 'la imagen sólo la monta Windows' }, () => {
  const { last, steps, info } = fakeBurn('', { mode: 'dao' });
  assert.equal(last?.type, 'done', info);
  assert.deepEqual(steps.slice(0, 3), ['prepare', 'sectors 2', 'speed 750'], info);
  assert.match(steps[3], /^image \d{7,}$/);
});

// ------------------------------------------------- proceso principal

/** PowerShell de mentira: emite las líneas dadas y termina con `code`. */
function fakeSpawn(script, calls) {
  return (exe, args, opts) => {
    calls.push({ exe, args, opts });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => {};
    const { lines, code = 0, wait } = script(args);
    setImmediate(async () => {
      for (const l of lines) { child.stdout.emit('data', `${l}\n`); if (wait) await wait(); }
      child.emit('close', code);
    });
    return child;
  };
}

test('fuera de Windows no se lanza nada', async () => {
  const calls = [];
  const b = createBurner({ script: SCRIPT, tmpRoot: tmp, platform: 'linux', spawn: fakeSpawn(() => ({ lines: [] }), calls) });
  assert.deepEqual(await b.drives(), { ok: false, error: { code: 'platform', message: '' } });
  assert.equal(b.prepare().ok, false);
  assert.equal((await b.burn('x', {})).error.code, 'platform');
  assert.equal(calls.length, 0);
});

test('lista de grabadoras (con arrays de un solo elemento de PowerShell)', async () => {
  const calls = [];
  const drives = { type: 'drives', drives: { id: 'id1', letters: 'E:\\', vendor: 'MARCA', product: 'X', cdr: true, cdrw: true, media: { state: 'blank', freeSeconds: 4800, speeds: 24 } } };
  const b = createBurner({ script: SCRIPT, tmpRoot: tmp, platform: 'win32', powershell: 'powershell.exe', spawn: fakeSpawn(() => ({ lines: ['WARNING: algo', JSON.stringify(drives)] }), calls) });
  const r = await b.drives();
  assert.equal(r.ok, true);
  assert.deepEqual(r.drives[0].letters, ['E:\\']);
  assert.deepEqual(r.drives[0].media.speeds, [24]);
  assert.equal(calls[0].opts.windowsHide, true);
  assert.deepEqual(calls[0].args.slice(-2), ['-Action', 'drives']);
  const none = createBurner({ script: SCRIPT, tmpRoot: tmp, platform: 'win32', powershell: 'p', spawn: fakeSpawn(() => ({ lines: ['{"type":"drives","drives":[]}'] }), []) });
  assert.equal((await none.drives()).error.code, 'nodrives');
  const err = createBurner({ script: SCRIPT, tmpRoot: tmp, platform: 'win32', powershell: 'p', spawn: fakeSpawn(() => ({ lines: ['{"type":"error","code":"noimapi"}'], code: 2 }), []) });
  assert.equal((await err.drives()).error.code, 'noimapi');
  const crash = createBurner({ script: SCRIPT, tmpRoot: tmp, platform: 'win32', powershell: 'p', spawn: fakeSpawn(() => ({ lines: [], code: 1 }), []) });
  assert.equal((await crash.drives()).error.code, 'write');
});

test('grabar: pistas temporales, trabajo JSON, progreso, ocupado y limpieza', async () => {
  const calls = [];
  let seenJob = null;
  let release;
  const gate = new Promise((r) => { release = r; });
  const b = createBurner({
    script: SCRIPT, tmpRoot: tmp, platform: 'win32', powershell: 'p',
    spawn: fakeSpawn((args) => {
      seenJob = JSON.parse(fs.readFileSync(args[args.indexOf('-JobFile') + 1], 'utf8'));
      return {
        lines: [
          '{"type":"progress","phase":"preparing","track":0,"tracks":2,"percent":0,"total":0}',
          '{"type":"progress","phase":"writing","track":1,"tracks":2,"percent":50,"total":25}',
          '{"type":"progress","phase":"closing","track":2,"tracks":2,"percent":100,"total":100}',
          '{"type":"done","tracks":2,"ejected":true}',
        ],
        wait: () => gate,
      };
    }, calls),
  });
  const prep = b.prepare();
  assert.equal(prep.ok, true);
  assert.equal(b.writeTrack(prep.id, 0, new Uint8Array(SECTOR * 300)).ok, true);
  assert.equal(b.writeTrack(prep.id, 1, new Uint8Array(SECTOR * 300)).ok, true);
  assert.equal(b.writeTrack(prep.id, 1, new Uint8Array(SECTOR), { append: true }).ok, true);
  assert.equal(b.writeTrack(prep.id, 120, new Uint8Array(1)).ok, false);
  assert.equal(b.writeTrack('../../etc', 0, new Uint8Array(1)).ok, false, 'id desconocido');
  const progress = [];
  const p = b.burn(prep.id, { drive: 'id1', speed: 8, eject: true }, (m) => progress.push(m));
  assert.equal((await b.burn(prep.id, { drive: 'id1' })).error.code, 'busy');
  assert.equal(b.isBusy(), true);
  release();
  const r = await p;
  assert.deepEqual(r, { ok: true, type: 'done', tracks: 2, ejected: true });
  assert.equal(seenJob.tracks.length, 2);
  assert.equal(seenJob.speedSectors, 600);
  assert.equal(seenJob.drive, 'id1');
  assert.equal(fs.existsSync(path.join(tmp, prep.id)), false, 'las pistas temporales se borran');
  assert.deepEqual(progress.map((m) => m.phase), ['preparing', 'writing', 'closing']);
  assert.equal(b.isBusy(), false);
});

test('grabar: pista sin rellenar, cancelar y descartar', async () => {
  const b = createBurner({ script: SCRIPT, tmpRoot: tmp, platform: 'win32', powershell: 'p', spawn: fakeSpawn(() => ({ lines: ['{"type":"error","code":"cancelled","written":1}'], code: 2 }), []) });
  const a = b.prepare();
  b.writeTrack(a.id, 0, new Uint8Array(SECTOR * 300 + 1));
  assert.equal((await b.burn(a.id, { drive: 'id1' })).error.code, 'track');
  const c = b.prepare();
  b.writeTrack(c.id, 0, new Uint8Array(SECTOR * 300));
  assert.equal(b.cancel(c.id).ok, true);
  assert.equal(fs.existsSync(path.join(tmp, c.id, 'cancelar')), true);
  const r = await b.burn(c.id, { drive: 'id1' });
  assert.deepEqual(r.error, { type: 'error', code: 'cancelled', written: 1 });
  const d = b.prepare();
  b.discard(d.id);
  assert.equal(fs.existsSync(path.join(tmp, d.id)), false);
});
