// Keeps this page's own files so it opens without a connection after the first visit.
// It only ever stores the app's code and sample files; your own files are read in the
// page and never fetched, so they are never stored here.
const CACHE = 'subscription-tracker-v2';
const FILES = ['./', 'index.html', 'app.js', 'core.js', 'xlsx.js', 'style.css', "sample/sample-card-positive-charges.csv","sample/sample-checking.csv"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('subscription-tracker-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  // newest version when online, the saved copy when not
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
