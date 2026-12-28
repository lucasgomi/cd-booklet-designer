// Service Worker de la web: qué responde a cada petición y qué guarda.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = 'https://ejemplo.test/app/';

function worker({ online = true } = {}) {
  const store = new Map();
  const key = (r) => new URL(typeof r === 'string' ? r : r.url, ROOT).href;
  const cache = { match: async (r, o) => store.get(o?.ignoreSearch ? key(r).split('?')[0] : key(r)), put: async (r, res) => { store.set(key(r), res); }, add: async () => {} };
  const on = {};
  const ctx = {
    URL, Response, console,
    Request: class { constructor(url) { this.url = new URL(url, ROOT).href; } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: async (r) => { if (!online) throw new Error('sin conexión'); return new Response(`red:${key(r)}`); },
    self: { registration: { scope: ROOT }, clients: { claim: async () => {} }, addEventListener: (n, f) => { on[n] = f; } },
  };
  vm.runInNewContext(fs.readFileSync(new URL('../src/web/sw.js', import.meta.url), 'utf8').replace('__VERSION__', 'v9.9.9'), ctx);
  const ask = async (rel, mode = 'no-cors') => {
    let res;
    on.fetch({ request: { url: new URL(rel, ROOT).href, method: 'GET', mode }, respondWith: (p) => { res = p; } });
    return res ? (await res).text() : null;
  };
  return { ask, store, off: () => { online = false; } };
}

test('la página de imprimir no pisa la portada guardada', async () => {
  const w = worker();
  await w.ask('', 'navigate');
  await w.ask('v9.9.9/print/print.html?embed=1', 'navigate');
  w.off();
  assert.equal(await w.ask('', 'navigate'), `red:${ROOT}`);
});

test('sin conexión responde la portada y el arranque guardados', async () => {
  const w = worker();
  await w.ask('', 'navigate');
  w.store.set(`${ROOT}boot.js`, new Response('arranque'));
  w.off();
  assert.equal(await w.ask('boot.js'), 'arranque');
  w.store.set(`${ROOT}v9.9.9/print/print.html`, new Response('imprimir'));
  assert.equal(await w.ask('v9.9.9/print/print.html?mode=pdf', 'navigate'), 'imprimir');
  assert.equal(await w.ask('otra-direccion', 'navigate'), `red:${ROOT}`);
});

test('lo de fuera (listas de Deezer…) no se toca', async () => {
  assert.equal(await worker().ask('https://api.deezer.com/playlist/1'), null);
});

test('el canal de pruebas sale de la dirección y no de cómo se llame una carpeta', async () => {
  const { isBetaUrl, otherChannel } = await import('../src/shared/channel.js');
  assert.equal(isBetaUrl('https://ejemplo.test/app/beta/v4.2.0/renderer/idb.js'), true);
  assert.equal(isBetaUrl('https://ejemplo.test/app/v4.2.0/renderer/idb.js'), false);
  assert.equal(isBetaUrl('file:///C:/Users/beta/app/renderer/idb.js'), false);
  assert.equal(otherChannel('https://ejemplo.test/app/index.html?r=1#x'), 'https://ejemplo.test/app/beta/');
  assert.equal(otherChannel('https://ejemplo.test/app/beta/'), 'https://ejemplo.test/app/');
});
