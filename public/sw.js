const CACHE_NAME = 'isra-ethniconnect-v2';
const OFFLINE_URL = '/offline.html';
const APP_SHELL = [
  '/',
  '/billing',
  '/customers',
  '/history',
  '/inventory',
  '/reports',
  '/settings',
  '/login',
  OFFLINE_URL,
  '/manifest.json',
  '/isra-mark.png',
  '/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key === CACHE_NAME ? null : caches.delete(key))))
    )
  );
  self.clients.claim();
});

const store = (request, response) => {
  if (!response.ok) return;
  const copy = response.clone();
  caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
};

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const { origin, pathname } = new URL(event.request.url);
  if (origin !== self.location.origin) return;

  // Invoices, stock and customer data always come from the network.
  if (pathname.startsWith('/api/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          store(event.request, response);
          return response;
        })
        .catch(async () =>
          (await caches.match(event.request)) ||
          // Same page with a different query, e.g. /history?query=...
          (await caches.match(event.request, { ignoreSearch: true })) ||
          caches.match(OFFLINE_URL)
        )
    );
    return;
  }

  const isStatic =
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/isra-mark.png' ||
    pathname === '/isra-logo-original.png';

  if (isStatic) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          store(event.request, response);
          return response;
        });
      })
    );
  }
});
