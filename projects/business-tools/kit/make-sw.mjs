// Writes each app's service worker: node make-sw.mjs
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const P = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KIT = ['kit/kit.js', 'kit/kit.css', 'kit/xlsx-read.js'].map(f => '../../business-tools/' + f);
const EXTRA = { 'statement-converter': ['pdf.min.mjs', 'pdf.worker.min.mjs'].map(f => '../../business-tools/vendor/pdfjs/' + f) };
for (const app of ['statement-converter', '1099-prep', 'cash-forecast', 'sales-tax-check', 'list-match', 'customer-check', 'loan-check', 'bookkeeping-report', 'rental-property-tracker']) {
  const dir = path.join(P, app, 'app'); if (!fs.existsSync(path.join(dir, 'app.js'))) continue;
  const own = fs.readdirSync(dir, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => f !== 'sw.js' && fs.statSync(path.join(dir, f)).isFile());
  const files = [...own, ...(own.includes('common.js') ? [] : KIT), ...(EXTRA[app] || [])], hash = crypto.createHash('sha1'); for (const f of files) hash.update(fs.readFileSync(path.join(dir, f)));
  fs.writeFileSync(path.join(dir, 'sw.js'), `// Written by business-tools/kit/make-sw.mjs. Keeps this tool's own code so it opens without a connection.
// Files you open in the tool are read in the page and never pass through here.
const CACHE = '${app}-${hash.digest('hex').slice(0, 10)}';
const FILES = ${JSON.stringify(['./', ...files.map(f => f.split('/').map(encodeURIComponent).join('/').replace(/%2E/g, '.'))])};
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('${app}-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)).catch(() => {}); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
`);
  console.log(app, files.length, 'files');
}
