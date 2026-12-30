/* RELEASE est ajouté en tête de ce fichier par scripts/build-offline.js. */
const cachePrefix = 'cap-static:';
const cacheName = cachePrefix + RELEASE.version;
const indexUrl = new URL('/index.html', location.origin).href;
const publicUrls = new Set(RELEASE.assets.map((path) => new URL(path, location.origin).href));

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        // Tout ou rien : une version incomplète ne doit pas être activée.
        await cache.addAll(
          [...publicUrls].map(
            (url) => new Request(url, { cache: 'reload', credentials: 'omit', redirect: 'error' }),
          ),
        );
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
    })(),
  );
});

// Pas de skipWaiting à l'installation : les onglets ouverts gardent leur version jusqu'au rechargement.
self.addEventListener('message', (event) => {
  if (event.data === 'activate-release') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const old = names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Chaque écran est la même page. Une adresse avec extension désigne un fichier.
  const isPage = request.mode === 'navigate' && !/\.\w+$/.test(url.pathname);
  const target = url.origin === location.origin && isPage ? indexUrl : url.href;
  // Le réseau garde le reste, par exemple un serveur de synchronisation : rien de personnel n'entre dans le cache.
  if (!publicUrls.has(target)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(target)) ?? fetch(request);
    })(),
  );
});
