/**
 * GYM 360 — Safe PWA Service Worker
 * Caches ONLY public static assets and offline fallback.
 * NEVER caches Supabase API responses, Auth tokens, payment calls, or private PII.
 */
const CACHE_NAME = 'gym360-public-v3';
const PUBLIC_ASSETS = [
  './',
  './index.html',
  './offline.html',
  './manifest.json',
  './assets/css/tokens.css',
  './assets/css/landing.css',
  './assets/css/dashboard.css',
  './assets/css/auth.css',
  './assets/icons/icon-192.svg',
  './assets/icons/icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PUBLIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (
    req.method !== 'GET' ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('razorpay.com') ||
    url.pathname.includes('/functions/v1/')
  ) {
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('./offline.html'))
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : { title: 'GYM 360', body: 'New fitness update available.' };
  event.waitUntil(
    self.registration.showNotification(data.title || 'GYM 360', {
      body: data.body || '',
      icon: './assets/icons/icon-192.svg',
      badge: './assets/icons/icon-192.svg'
    })
  );
});
