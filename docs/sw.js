// Keeps Fireflies working offline. It only caches the app itself, never anything you add.
const V = 'fireflies-v5';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'engine.js', 'lines.js', 'util.js', 'manifest.webmanifest',
  'vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js', 'vendor/lang/eng.traineddata.gz'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && !u.pathname.includes('/sample/')) { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); }
    return res;
  })));
});
