// node projects/customer-check/tools/make-sample.mjs  ->  app/sample/sales-by-customer.csv, laid out like QuickBooks' "Sales by Customer Detail"
// A made-up coffee roaster's wholesale accounts, with problems planted for the tool to find (listed in PLANTED, used by the tests).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
let seed = 20261229; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)], between = (a, b) => a + rnd() * (b - a);
const day = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5, iso = (n) => new Date(n * 864e5).toISOString().slice(0, 10), us = (s) => `${s.slice(5, 7)}/${s.slice(8)}/${s.slice(0, 4)}`;
const START = day('2025-01-02'), END = day('2026-12-28');
const A = ['Anchor', 'Bluebird', 'Cedar', 'Driftwood', 'Ember', 'Fern', 'Gull', 'Harbor', 'Ivy', 'Juniper', 'Kelp', 'Lantern', 'Marlin', 'North', 'Olive', 'Pier', 'Quay', 'Redondo', 'Sandbar', 'Tide', 'Upland', 'Vista', 'Wharf', 'Yarrow', 'Zephyr', 'Strand', 'Palos', 'Dune', 'Cove', 'Sparrow'];
const B = ['Cafe', 'Bakery', 'Diner', 'Market', 'Bistro', 'Deli', 'Coffee Bar', 'Kitchen', 'Grill', 'Books & Coffee', 'Hotel', 'Cowork', 'Pantry', 'Donuts', 'Tea House'];
const names = new Set(); const fresh = () => { for (;;) { const n = `${pick(A)} ${pick(B)}`; if (!names.has(n)) { names.add(n); return n; } } };
const PRODUCTS = [['House blend 5 lb', 38], ['Espresso 5 lb', 42], ['Decaf 5 lb', 40], ['Single origin 5 lb', 49], ['Cold brew concentrate, case', 54]];
export const PLANTED = { quiet: [], late: [], less: [], fresh: [], top: 'Harbor Grocery Co-op' };
const custs = [];
const add = (name, gap, bags, o = {}) => custs.push({ name, gap, bags, from: START + Math.floor(between(0, 40)), to: END, ...o });
add(PLANTED.top, 7, 30);
for (let i = 0; i < 9; i++) add(fresh(), 7, between(4, 10)); for (let i = 0; i < 14; i++) add(fresh(), 14, between(4, 12)); for (let i = 0; i < 16; i++) add(fresh(), 30, between(5, 16)); for (let i = 0; i < 5; i++) add(fresh(), 90, between(8, 20));
// stopped ordering: two weekly, two fortnightly, one monthly
for (const [gap, ago] of [[7, 75], [7, 48], [14, 110], [14, 70], [30, 160]]) { const n = fresh(); PLANTED.quiet.push(n); add(n, gap, between(6, 12), { to: END - ago }); }
// overdue but not yet gone
for (const [gap, ago] of [[30, 58], [30, 66], [14, 33]]) { const n = fresh(); PLANTED.late.push(n); add(n, gap, between(6, 12), { to: END - ago }); }
// still ordering on time, but about half as much since the summer
for (const gap of [7, 14, 14, 30]) { const n = fresh(); PLANTED.less.push(n); add(n, gap, between(10, 16), { halveFrom: day('2026-07-01') }); }
// started in the last two months
for (const [gap, ago] of [[7, 50], [14, 44], [14, 30], [30, 38], [7, 16], [30, 9]]) { const n = fresh(); PLANTED.fresh.push(n); add(n, gap, between(4, 9), { from: END - ago }); }
// people who bought once or twice
for (let i = 0; i < 9; i++) { const d = START + Math.floor(between(30, 600)); add(fresh(), 400, between(2, 5), { from: d, to: d + (rnd() < 0.3 ? 420 : 1) }); }
let inv = 1001; const out = [];
custs.sort((a, b) => a.name < b.name ? -1 : 1);
for (const c of custs) {
  const rows = []; let total = 0;
  for (let d = c.from; d <= c.to; d += Math.max(1, Math.round(c.gap + between(-0.18, 0.18) * c.gap))) {
    let wd = d; while ([0, 6].includes(new Date(wd * 864e5).getUTCDay())) wd++; if (wd > c.to) break;
    const k = (c.halveFrom && wd >= c.halveFrom ? 0.45 : 1) * (1 + (wd - START) / 730 * 0.06), n = rnd() < 0.35 ? 2 : 1, num = inv++;
    for (let i = 0; i < n; i++) { const [p, price] = PRODUCTS[i ? 1 + Math.floor(rnd() * 4) : 0], qty = Math.max(1, Math.round(c.bags * k * between(0.8, 1.2) / n)), amt = qty * price; total += amt; rows.push(['', us(iso(wd)), 'Invoice', num, 'Wholesale coffee', p, qty, price.toFixed(2), amt.toFixed(2)]); }
    if (rnd() < 0.012) { const amt = 38 * 2; total -= amt; rows.push(['', us(iso(wd + 3)), 'Credit Memo', inv++, 'Wholesale coffee', 'Damaged bags returned', -2, '38.00', (-amt).toFixed(2)]); }
  }
  if (!rows.length) continue;
  out.push([c.name], ...rows, [`Total for ${c.name}`, '', '', '', '', '', '', '', '$' + total.toLocaleString('en-US', { minimumFractionDigits: 2 })]);
}
const q = (v) => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
const csv = [['Pier Avenue Coffee Roasters'], ['Sales by Customer Detail'], ['January 2025 - December 2026'], [], ['', 'Date', 'Transaction Type', 'Num', 'Product/Service', 'Memo/Description', 'Qty', 'Sales Price', 'Amount'], ...out, ['TOTAL']].map(r => r.map(q).join(',')).join('\n') + '\n';
if (process.argv[1] === fileURLToPath(import.meta.url)) { const f = path.join(path.dirname(fileURLToPath(import.meta.url)), '../app/sample/sales-by-customer.csv'); fs.writeFileSync(f, csv); console.log(f, csv.split('\n').length, 'lines', custs.length, 'customers'); }
