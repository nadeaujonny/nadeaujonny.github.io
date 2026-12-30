// Written by business-tools/kit/make-sw.mjs. Keeps this tool's own code so it opens without a connection.
// Files you open in the tool are read in the page and never pass through here.
const CACHE = 'bookkeeping-report-0f031ec9f5';
const FILES = ["./","app.css","app.js","books-core.js","common.js","index.html","samples.js","samples/sample-business-card.csv","samples/sample-business-checking.csv","samples/sample-paypal-activity.csv","samples/sample-quickbooks-transaction-detail.csv"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('bookkeeping-report-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)).catch(() => {}); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
