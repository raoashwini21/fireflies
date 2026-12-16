// Keeps Fireflies working offline. It caches only the app itself; nothing you type is ever stored.
// Network first, so a new version shows up straight away; the cache is the fallback when offline.
const V = 'fireflies-letgo-v7';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'art/dusk.webp', 'art/night.webp', 'art/hand-closed.webp', 'art/hand-open.webp', 'art/hand-bare.webp', 'art/seed.webp', 'art/keeper.webp', 'art/hand-night.webp', 'fonts/shantell-sans-latin-500-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request)));
});
