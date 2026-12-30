// Written by business-tools/kit/make-sw.mjs. Keeps this tool's own code so it opens without a connection.
// Files you open in the tool are read in the page and never pass through here.
const CACHE = 'statement-converter-94ee603465';
const FILES = ["./","app.css","app.js","core.js","index.html","ocr.js","sample/Business%20card%20Nov%202026.pdf","sample/Harbor%20Bank%20checking%20Nov%202026.pdf","sample/Harbor%20Bank%20checking%20Oct%202026.pdf","sample/Paper%20statement%2C%20scanned.pdf","../../business-tools/kit/kit.js","../../business-tools/kit/kit.css","../../business-tools/kit/xlsx-read.js","../../business-tools/vendor/pdfjs/pdf.min.mjs","../../business-tools/vendor/pdfjs/pdf.worker.min.mjs"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('statement-converter-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)).catch(() => {}); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
