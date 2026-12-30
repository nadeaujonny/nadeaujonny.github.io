// Written by business-tools/kit/make-sw.mjs. Keeps this tool's own code so it opens without a connection.
// Files you open in the tool are read in the page and never pass through here.
const CACHE = 'list-match-c5472f51b5';
const FILES = ["./","app.css","app.js","core.js","index.html","sample/bank-deposits.csv","sample/payments-recorded.csv","sample/stock-count.csv","sample/website-export.csv","../../business-tools/kit/kit.js","../../business-tools/kit/kit.css","../../business-tools/kit/xlsx-read.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('list-match-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)).catch(() => {}); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
