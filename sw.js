// Network-first service worker: works offline, never serves stale code when online.
// Only the app itself is cached — never your data requests.
const CACHE = 'logbook-v6';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'store.js', 'sync.js', 'notify.js', 'config.js', 'vendor/deps.js', 'manifest.json', 'icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) return;
  e.respondWith(
    // no-cache: always revalidate, so a fresh app.js never runs with a stale styles.css from the HTTP cache.
    fetch(e.request, { cache: 'no-cache' })
      .then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request)),
  );
});
