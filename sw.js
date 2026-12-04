const CACHE = 'avigenio-cobb-network-v1';
const ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('avigenio-cobb-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  const navigation = request.mode === 'navigate';
  if (!navigation && !ASSETS.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, { cache: 'no-store' });
      if (response.ok) {
        try {
          await cache.put(request, response.clone());
          if (navigation && (url.pathname === '/' || url.pathname === '/index.html')) {
            await cache.put('/index.html', response.clone());
          }
        } catch (error) { /* A cache failure must not prevent online access. */ }
      }
      return response;
    } catch (error) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (navigation && (url.pathname === '/' || url.pathname === '/index.html')) {
        const fallback = await cache.match('/index.html');
        if (fallback) return fallback;
      }
      return Response.error();
    }
  })());
});
