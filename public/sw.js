// Pass-through Service Worker scoped strictly to /talentpulse-ai/
// Prevents root portfolio sw.js (nb-portfolio-v1) from serving stale dark-theme cache on /talentpulse-ai/
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map(async (key) => {
          const cache = await caches.open(key);
          const requests = await cache.keys();
          await Promise.all(
            requests
              .filter((req) => req.url.includes('/talentpulse-ai'))
              .map((req) => cache.delete(req))
          );
        })
      );
      await self.clients.claim();
    })()
  );
});

// Pure network pass-through (zero offline stale interception)
self.addEventListener('fetch', () => {});
