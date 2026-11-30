/* DEFRAG.404 service worker: works offline.
   Network first, so a fresh deploy is always used when online.
   Responses (and their status codes, including 404) pass through untouched. */

const CACHE = 'defrag404-v3';
const CORE = [
  '/',
  '/archive/',
  '/about/',
  '/404.html',
  '/assets/css/defrag.css',
  '/assets/js/core.js',
  '/assets/js/notfound.js',
  '/assets/js/home.js',
  '/assets/js/archive.js',
  '/assets/js/about.js',
  '/assets/js/hdd.js',
  '/assets/js/music.js',
  '/assets/fonts/vt323-latin.woff2',
  '/assets/favicon.svg',
  '/assets/video/defrag-trailer.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const KNOWN = { '/': '/', '/archive': '/archive/', '/archive/': '/archive/', '/about': '/about/', '/about/': '/about/' };

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(CACHE);
        const known = KNOWN[url.pathname];
        if (known) {
          const hit = await cache.match(known);
          if (hit) return hit;
        }
        const page = await cache.match('/404.html');
        if (page) return new Response(await page.text(), { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        return new Response('Offline', { status: 503 });
      })
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || new Response('', { status: 504 })))
  );
});
