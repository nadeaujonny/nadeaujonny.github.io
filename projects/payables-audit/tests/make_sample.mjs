// Builds app/sample.js: a made-up year of payments with known problems planted in it, and tests/truth.json listing them.
import fs from 'node:fs';
let s = 2026; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const D0 = Date.UTC(2026, 0, 1) / 864e5, iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10), dow = (d) => ((d + 4) % 7 + 7) % 7;
const workday = (d) => { while ([0, 6].includes(dow(d))) d++; return Math.min(d, D0 + 364 - (dow(D0 + 364) === 6 ? 1 : dow(D0 + 364) === 0 ? 2 : 0)); };
const LIMIT = 5000, CLERKS = ['D. Alvarez', 'M. Chen', 'R. Okafor', 'T. Brandt', 'S. Patel', 'J. Whitfield'];
const A = ['Northgate', 'Bayline', 'Meridian', 'Delmar', 'Redwood', 'Cascade', 'Ironwood', 'Lakeshore', 'Keystone', 'Granite', 'Bluewater', 'Copperfield', 'Westbrook', 'Eastlake', 'Silverline', 'Oakridge', 'Stonebridge', 'Highland', 'Prairie', 'Canyon', 'Evergreen', 'Beacon', 'Tidewater', 'Foxglove'];
const B = [['Supply', 900], ['Electric', 1400], ['Packaging', 650], ['Industrial', 2100], ['Tooling', 1700], ['Office Products', 180], ['Janitorial', 320], ['Staffing', 3800], ['Fasteners', 420], ['Metals', 4200], ['Plastics', 2600], ['Calibration', 780], ['Logistics', 1150], ['Printing', 260], ['Safety', 380], ['Freight Lines', 540]];
const vendors = []; const seen = new Set();
while (vendors.length < 110) { const a = pick(A), [b, med] = pick(B), name = `${a} ${b}`; if (seen.has(name)) continue; seen.add(name); vendors.push({ name, med: med * (0.6 + rnd() * 0.9), sig: 0.15 + rnd() * 0.7, weight: Math.exp(gauss() * 0.9), style: int(0, 3), start: int(1000, 60000), rate: 1 + rnd() * 30, used: new Set() }); }
// a vendor's invoice numbers climb with the date, with gaps for its other customers. Invoices issued together get numbers in a row.
const number = (v, d, together) => { let n = v.start + Math.round(v.rate * (d - D0) + (together ? 0 : rnd() * v.rate)); while (v.used.has(n)) n++; v.used.add(n); return [`INV-${String(n).padStart(6, '0')}`, String(n), `${v.name.slice(0, 2).toUpperCase()}${n}`, `${n}-${10 + n % 89}`][v.style]; };
const rows = [], truth = { same: [], keyed: [], twoVendors: [], reversed: [], hard: [], splits: [], nearLimit: [], round: [], weekend: [], slips: [] };
const add = (r, tag) => { r.tag = tag; rows.push(r); return r; };
const cum = []; vendors.reduce((a, v, i) => cum[i] = a + v.weight, 0);
const anyVendor = () => { const x = rnd() * cum.at(-1); return vendors[cum.findIndex(c => c >= x)]; };
const clerkOf = (v) => CLERKS[(v.name.length + v.style) % 2 ? int(0, 5) : (v.name.charCodeAt(0) + v.name.length) % 6];
// ordinary invoices
for (let i = 0; i < 3300; i++) { const v = anyVendor(), amount = Math.max(12, v.med * Math.exp(gauss() * v.sig)); add({ v, vendor: v.name, date: workday(D0 + int(0, 364)), amount: Math.round(amount * 100) / 100, entered_by: clerkOf(v), po: rnd() < .7 ? 'PO' + int(40000, 49999) : '' }); }
// fixed charges that repeat: these must not be called duplicates
for (const [name, amount, every] of [['Lakeshore Property Management', 8400, 30.4], ['Cascade Equipment Leasing', 1250, 30.4], ['Beacon Software', 2000, 30.4], ['Prairie Janitorial Services', 450, 7], ['Evergreen Uniform Service', 186.5, 7], ['Granite Security Monitoring', 325, 30.4]])
  for (let k = 0, d = D0 + int(1, 6), seq = int(2000, 9000); d < D0 + 365; k++, d += every) add({ invoice: `${name.slice(0, 3).toUpperCase()}-${seq + k}`, vendor: name, date: workday(Math.round(d)), amount, entered_by: 'S. Patel', po: '' });
// one purchase split to stay under the limit
for (let i = 0; i < 8; i++) { const v = pick(vendors.filter(v => v.med > 900)), total = int(6200, 13800), n = total > 9400 ? 3 : 2, d = workday(D0 + int(5, 350)), who = i < 6 ? 'M. Chen' : pick(CLERKS); let left = total;
  for (let k = 0; k < n; k++) { const a = k === n - 1 ? left : Math.round(total / n * (0.9 + rnd() * 0.2)); left -= a; add({ v, issued: d, vendor: v.name, date: workday(d + (rnd() < .5 ? 0 : k)), amount: Math.min(a, 4990) + int(0, 99) / 100, entered_by: who, po: '' }, 'splits:' + i); } }
// one person with a habit of amounts just under the limit
for (let i = 0; i < 22; i++) { const v = pick(vendors.filter(v => v.med > 1200)); add({ v, vendor: v.name, date: workday(D0 + int(0, 364)), amount: int(4760, 4995) + pick([0, 0, .5, .75, .99]), entered_by: 'R. Okafor', po: '' }, 'nearLimit'); }
// one vendor that bills in round thousands
for (let i = 0, seq = 310; i < 19; i++) add({ invoice: 'SCG-' + (seq += int(1, 4)), vendor: 'Summit Consulting Group', date: workday(D0 + int(0, 364)), amount: i < 14 ? pick([2000, 3000, 3000, 4000, 5000, 8000, 10000]) : int(1800, 9500) + int(0, 99) / 100, entered_by: 'J. Whitfield', po: '' }, i < 14 ? 'round' : undefined);
// one person entering invoices at the weekend
for (let i = 0; i < 18; i++) { const v = anyVendor(); let d = D0 + int(0, 355); while (![0, 6].includes(dow(d))) d++; add({ v, vendor: v.name, date: d, amount: Math.round(v.med * Math.exp(gauss() * v.sig) * 100) / 100, entered_by: 'T. Brandt', po: '' }, 'weekend'); }
// number every invoice so far, vendor by vendor in the order they were issued
for (const r of [...rows].filter(r => r.v).sort((a, b) => (a.issued ?? a.date) - (b.issued ?? b.date))) r.invoice = number(r.v, r.issued ?? r.date, r.issued != null);
const base = rows.slice(0, 3300), big = () => pick(base.filter(r => r.amount > 400 && r.date < D0 + 300));
// paid twice, same number
for (let i = 0; i < 12; i++) { const r = big(); r.tag = 'same'; add({ ...r, date: workday(r.date + int(3, 40)), entered_by: pick(CLERKS) }, 'same'); }
// paid twice, number keyed differently
const mangle = [(x) => x.replace('-', ''), (x) => x.replace(/0/, 'O'), (x) => x + 'A', (x) => x + '-R', (x) => { const i = Math.max(1, x.length - 4); return x.slice(0, i) + x[i + 1] + x[i] + x.slice(i + 2); }, (x) => x.replace(/(\d)/, '0$1'), (x) => x.slice(0, -3) + x.slice(-2), (x) => x.toLowerCase().replace('inv', 'INV ')];
for (let i = 0; i < 12; i++) { let r = big(); while (r.tag || mangle[i % 8](r.invoice) === r.invoice) r = big(); r.tag = 'keyed'; add({ ...r, invoice: mangle[i % 8](r.invoice), date: workday(r.date + int(2, 12)), entered_by: pick(CLERKS) }, 'keyed'); }
// the vendor exists twice in the vendor list
const twin = (n, k) => k < 3 ? n + pick([' Inc', ', LLC', ' Co.']) : n.replace(/ (\w+)$/, (m, w) => ' ' + w + pick([' Group', ' West', ' Services']));
for (let i = 0; i < 5; i++) { let r = big(); while (r.tag) r = big(); r.tag = 'twoVendors'; add({ ...r, vendor: twin(r.vendor, i), date: workday(r.date + int(5, 45)), entered_by: pick(CLERKS) }, 'twoVendors'); }
// paid twice, then caught and credited
for (let i = 0; i < 2; i++) { let r = big(); while (r.tag) r = big(); r.tag = 'reversed'; const d = add({ ...r, date: workday(r.date + int(5, 20)) }, 'reversed'); add({ ...r, invoice: 'CM-' + r.invoice, date: workday(d.date + int(10, 30)), amount: -r.amount }, 'credit'); }
// paid twice with a new number, weeks apart: the kind this tool should not be expected to find
for (let i = 0; i < 3; i++) { let r = big(); while (r.tag) r = big(); r.tag = 'hard'; const d = workday(r.date + int(35, 60)); add({ ...r, invoice: number(r.v, d), date: d }, 'hard'); }
// decimal point in the wrong place
const counts = {}; for (const r of base) counts[r.vendor] = (counts[r.vendor] || 0) + 1;
for (let i = 0; i < 6; i++) { let r = big(); while (r.tag || counts[r.vendor] < 8) r = big(); r.amount = Math.round(r.amount * 1000) / 100; r.tag = 'slips'; }
// shuffle within the day, then write
rows.sort((a, b) => a.date - b.date || (a.invoice < b.invoice ? -1 : 1));
rows.forEach((r, i) => { if (r.tag && r.tag !== 'credit') (truth[r.tag.split(':')[0]] ??= []).push(r.tag.includes(':') ? [+r.tag.split(':')[1], i] : i); });
truth.splits = Object.values(truth.splits.reduce((m, [g, i]) => ((m[g] ??= []).push(i), m), {}));
const q = (v) => /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
const csv = ['invoice,vendor,date,amount,entered_by,po', ...rows.map(r => [r.invoice, r.vendor, iso(r.date), r.amount.toFixed(2), r.entered_by, r.po].map(q).join(','))].join('\n');
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// A made-up year of payments from tests/make_sample.mjs. No real vendors, people or amounts.\nexport default { limit: ${LIMIT}, csv: ${JSON.stringify(csv)} };\n`);
fs.writeFileSync(new URL('./truth.json', import.meta.url), JSON.stringify(truth));
console.log(rows.length, 'rows', Object.fromEntries(Object.entries(truth).map(([k, v]) => [k, v.length])));
