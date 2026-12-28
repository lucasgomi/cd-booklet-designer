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
// El canal de pruebas (/beta/) lleva sus propias cachés: ninguno borra las del otro.
const PREFIX = /\/beta\/$/.test(self.registration.scope) ? 'dsbeta-' : 'ds-';
const CACHE = `${PREFIX}${VERSION}`;
const EXT = `${PREFIX}ext-fonts`;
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
      if (key.startsWith(PREFIX) && key !== CACHE && key !== EXT) await caches.delete(key);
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
  // Sin mirar lo que va tras «?»: print.html?mode=… es siempre el mismo archivo.
  const hit = await cache.match(request, { ignoreSearch: name === CACHE });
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
    // Antes que las navegaciones: la página de imprimir se abre en un marco y no
    // puede acabar guardada como si fuera la portada.
    if (/^v\d+\.\d+\.\d+(-beta\.\d+)?\//.test(rel)) { event.respondWith(cacheFirst(request, CACHE)); return; }
    if (rel === '' || rel === 'index.html') { event.respondWith(networkFirst(request)); return; }
    // Ya guardados al instalar: sin conexión, los de la caché.
    if (rel === 'boot.js' || /^manifest[\w-]*\.webmanifest$/.test(rel)) {
      event.respondWith(fetch(request).catch(async () => (await (await caches.open(CACHE)).match(request)) || Response.error()));
      return;
    }
    if (request.mode === 'navigate') event.respondWith(fetch(request).catch(async () => (await (await caches.open(CACHE)).match('./')) || Response.error()));
    return;
  }
  if (FONT_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(request, EXT));
});
