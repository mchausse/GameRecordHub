// Pages always come from the network, so a deployment is never hidden by an old copy.
// The only thing kept is the page shown when there is no connection.
const CACHE = 'offline-page-v1';
const OFFLINE_PAGE = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.add(new Request(OFFLINE_PAGE, { cache: 'reload' })))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name !== CACHE) await caches.delete(name);
    }
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try {
      return await event.preloadResponse ?? await fetch(event.request);
    } catch {
      return await caches.match(OFFLINE_PAGE) ?? Response.error();
    }
  })());
});
