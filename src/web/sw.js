// Service Worker de Disc Studio (web). scripts/build-web.js rellena la
// versión y la lista de archivos y lo copia a la raíz del sitio.
//
// - La página (index.html) se pide primero a la red: si hay conexión, siempre
//   se carga la última versión. Sin conexión, la guardada.
// - Los archivos de cada versión (/vX.Y.Z/…) no cambian nunca: se sirven de la
//   caché y, si no están, se piden y se guardan (así las tipografías quedan
//   guardadas la primera vez que se usan).
// - Las tipografías del catálogo en línea se guardan al usarlas.
// - Lo demás (listas de Deezer…) va siempre a la red.
const VERSION = '__VERSION__';
const CACHE = `ds-${VERSION}`;
const EXT = 'ds-ext-fonts';
const PRECACHE = [/* __PRECACHE__ */];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'api.fontshare.com', 'cdn.fontshare.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // De poco en poco: si falla uno, no se pierde todo lo demás.
    for (let i = 0; i < PRECACHE.length; i += 20) {
      await Promise.all(PRECACHE.slice(i, i + 20).map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => null)));
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('ds-') && key !== CACHE && key !== EXT) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
  if (event.data === 'version') event.source?.postMessage({ type: 'version', version: VERSION });
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put('./', res.clone());
    return res;
  } catch {
    return (await cache.match('./')) || Response.error();
  }
}

async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin === scope.origin && url.pathname.startsWith(scope.pathname)) {
    const rel = url.pathname.slice(scope.pathname.length);
    if (request.mode === 'navigate' || rel === '' || rel === 'index.html') { event.respondWith(networkFirst(request)); return; }
    if (/^v\d+\.\d+\.\d+\//.test(rel)) { event.respondWith(cacheFirst(request, CACHE)); return; }
    return;
  }
  if (FONT_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(request, EXT));
});
