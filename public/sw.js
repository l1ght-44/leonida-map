const CACHE_NAME = 'leonida-pwa-v11';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './extra-markers.json',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Never intercept Range requests (PMTiles 206 partial content)
  if (req.headers.has('range')) return;

  const url = new URL(req.url);

  // Never intercept local sync/SSE API, Vite HMR dev modules, or GitHub API
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.hostname === 'api.github.com' ||
    url.hostname.endsWith('b-cdn.net')
  ) {
    return;
  }

  // Never cache sw.js itself
  if (url.pathname.endsWith('/sw.js')) return;

  // HTML navigations & manifest: Network-first with cached fallback
  const isHtmlOrManifest =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/manifest.webmanifest');

  if (isHtmlOrManifest) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html'))),
    );
    return;
  }

  // Hashed static assets & GTA 6 static data/atlas/base maps: Stale-while-revalidate
  const isSameOriginAsset = url.origin === self.location.origin;
  const isGtaData =
    url.hostname === '6i6.lol' && url.pathname.startsWith('/gta6/');

  if (isSameOriginAsset || isGtaData) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req)
            .then((res) => {
              if (res && res.status === 200) {
                cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached);

          return cached || networkPromise;
        }),
      ),
    );
  }
});
