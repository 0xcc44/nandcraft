// Nandcraft service worker — cache-first so the game works fully offline.
const CACHE = 'nandcraft-v25';
const ASSETS = [
  '.', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/main.js', 'js/game.js', 'js/editor.js', 'js/levels.js',
  'js/components.js', 'js/sim.js', 'js/verify.js', 'js/sound.js', 'js/skin.js',
  'assets/icon.svg', 'assets/icon-maskable.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first with cache fallback: always fresh when online, still works offline.
// Same-origin only: third-party requests (the analytics beacon) are left to the browser,
// so a blocked or offline beacon fails on its own instead of through us. And if a fetch
// fails with nothing cached, answer with a proper network error rather than null.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error())
  );
});
