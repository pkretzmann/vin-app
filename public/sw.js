// Vinlager service worker
// - App-skal: network-first for navigation, fallback til cachet index.html offline
// - /assets/* (hashede filer) og etiketfotos: cache-first
// - GET /api/wines, /api/stats, /api/placements: network-first, fallback til cache (offline-visning)
// - Alt andet (POST/PUT, /api/scan) går direkte til netværket

const VERSION = 'v2';
const SHELL = `shell-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;
const SHELL_FILES = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-180.png', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, RUNTIME].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const cacheable = (res) => res && res.ok && res.type === 'basic';

async function networkFirst(req, cacheName, fallbackUrl) {
  try {
    const res = await fetch(req);
    if (cacheable(res)) (await caches.open(cacheName)).put(fallbackUrl ?? req, res.clone());
    return res;
  } catch (err) {
    const cached = await caches.match(fallbackUrl ?? req);
    if (!cached) throw err;
    // Markér at data kommer fra cache, så UI kan vise "offline"
    const headers = new Headers(cached.headers);
    headers.set('x-from-cache', '1');
    return new Response(cached.body, { status: cached.status, headers });
  }
}

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (cacheable(res)) (await caches.open(RUNTIME)).put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // Kun appens egen side gemmes som app-skal; andre sider (fx manual.html) caches under eget navn
    const isApp = url.pathname === '/' || url.pathname === '/index.html';
    event.respondWith(isApp ? networkFirst(req, SHELL, '/index.html') : networkFirst(req, RUNTIME));
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/api/photo/')) {
    event.respondWith(cacheFirst(req));
  } else if (/^\/api\/(wines|stats|placements|me)/.test(url.pathname)) {
    event.respondWith(networkFirst(req, RUNTIME));
  }
});
