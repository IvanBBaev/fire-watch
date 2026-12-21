/* global self, caches, SHELL, VERSION */
// The build supplies only immutable entry assets, catalogs and install metadata.
// API responses, credentials, navigation parameters and tiles never enter this cache.
const prefix = 'fire-watch-shell-';
const name = prefix + VERSION;
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(name).then((cache) => cache.addAll(SHELL)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search || !SHELL.includes(url.pathname)) return;
  if (url.pathname === '/') {
    if (request.mode === 'navigate') {
      event.respondWith(fetch(request).catch(async () => (await caches.open(name)).match('/')));
    }
    return;
  }
  event.respondWith(
    (async () => (await (await caches.open(name)).match(request)) ?? fetch(request))(),
  );
});
