// node --test projects/customer-check/tests/core.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { readSales, analyze, nameKey, why, sheets, LABEL } from '../app/core.js'; import { parseCSV, readRows, addDays } from '../../business-tools/kit/kit.js'; import { PLANTED } from '../tools/make-sample.mjs';
const AS = '2026-12-29', csv = (s) => parseCSV(s.trim());
// one sale every `gap` days, the last one `ago` days before the day asked about
const every = (who, gap, n, ago, amount = 100) => Array.from({ length: n }, (_, i) => ({ who, date: addDays(AS, -ago - gap * (n - 1 - i)), amount, num: '' }));
const one = (sales, who, opt) => analyze(sales, AS, opt).customers.find(c => c.name === who);

test('a monthly customer: on time, late, then gone quiet', () => {
  assert.equal(one(every('A', 30, 8, 20), 'A').status, 'steady'); assert.equal(one(every('A', 30, 8, 40), 'A').status, 'steady'); // ten days over is not late
  const late = one(every('A', 30, 8, 50), 'A'); assert.equal(late.status, 'late'); assert.equal(late.gap, 30); assert.equal(late.since, 50); assert.equal(late.due, addDays(AS, -20));
  assert.equal(one(every('A', 30, 8, 95), 'A').status, 'quiet'); assert.match(why(one(every('A', 30, 8, 95), 'A')), /every 30 days\. Nothing for 95 days/);
});
test('a weekly customer gets two weeks of grace before anyone is told to call', () => { assert.equal(one(every('W', 7, 30, 12), 'W').status, 'steady'); assert.equal(one(every('W', 7, 30, 22), 'W').status, 'quiet'); assert.equal(one(every('W', 14, 20, 30), 'W').status, 'late'); });
test('the usual gap is the middle one, so a single long break in the past does not change it', () => { const s = [...every('M', 30, 6, 10), ...every('M', 30, 5, 10 + 30 * 5 + 200)]; assert.equal(one(s, 'M').gap, 30); assert.equal(one(s, 'M').status, 'steady'); });
test('new, bought once, and now and then', () => {
  assert.equal(one(every('N', 7, 3, 5), 'N').status, 'new'); assert.equal(one(every('O', 1, 1, 300), 'O').status, 'once'); assert.equal(one(every('P', 1, 1, 90), 'P').status, 'occasional'); assert.equal(one(every('Q', 200, 2, 100), 'Q').status, 'occasional');
  assert.equal(one(every('O', 400, 2, 500), 'O').status, 'occasional'); // two orders long ago is not a regular who went quiet
});
test('still on time but buying much less', () => {
  const s = [...every('L', 14, 13, 5, 250), ...every('L', 14, 26, 5 + 14 * 13, 600)]; const c = one(s, 'L'); assert.equal(c.status, 'less'); assert.match(why(c), /5[0-9]% less/);
  assert.equal(one([...every('L', 14, 13, 5, 500), ...every('L', 14, 26, 5 + 14 * 13, 600)], 'L').status, 'steady'); // 17% down is ordinary
});
test('an invoice with several lines is one order, and a credit lowers the spend without being an order', () => {
  const s = [{ who: 'A', date: '2026-12-01', amount: 100, num: '7' }, { who: 'A', date: '2026-12-01', amount: 50, num: '7' }, { who: 'A', date: '2026-12-04', amount: -30, num: '8' }]; const c = one(s, 'A');
  assert.equal(c.orders, 1); assert.equal(c.year, 120); assert.equal(c.avg, 150);
});
test('names that differ only in Inc, capitals or punctuation are one customer', () => { assert.equal(nameKey('Acme, Inc.'), nameKey('ACME INC')); const a = analyze([...every('Acme, Inc.', 30, 3, 10), ...every('ACME INC', 30, 2, 100)], AS); assert.equal(a.customers.length, 1); assert.equal(a.customers[0].orders, 5); assert.equal(a.customers[0].name, 'Acme, Inc.'); });
test('how much rests on a few customers, and who came back', () => {
  const s = [...every('Big', 30, 12, 5, 500), ...every('Mid', 30, 12, 5, 300), ...every('Sm1', 30, 12, 5, 100), ...every('Sm2', 30, 12, 5, 100), ...every('Old', 30, 6, 400, 100), ...every('Big', 30, 6, 5 + 360, 500)];
  const a = analyze(s, AS); assert.equal(a.yearTotal, 12000); assert.equal(a.top1, 0.5); assert.equal(a.topName, 'Big'); assert.equal(a.n80, 2); assert.equal(a.active, 4);
  assert.equal(a.hadPrior, 2); assert.equal(a.kept, 1); assert.equal(a.retention, 0.5); // Big came back, Old did not
});
test('sales by month split into first-time and returning customers add up to everything', () => {
  const s = [...every('A', 30, 5, 5, 100), ...every('B', 30, 2, 5, 40)]; const a = analyze(s, AS), t = a.months.reduce((n, m) => n + m.fresh + m.back, 0); assert.equal(t, 580); assert.equal(a.months.at(-1).month, '2026-12');
  assert.equal(a.months.reduce((n, m) => n + m.fresh, 0), 140); // each customer's first month only
});
test('sales after the day asked about are ignored', () => { const a = analyze([...every('A', 30, 4, 5), { who: 'A', date: '2027-02-01', amount: 999, num: '' }], AS); assert.equal(a.yearTotal, 400); });
test('QuickBooks Sales by Customer Detail: names on their own line, totals skipped, payments left out, credits negative', () => {
  const r = readSales(csv(`Bright Cafe\nSales by Customer Detail\n\n,Date,Transaction Type,Num,Memo/Description,Qty,Amount\nAcme Diner\n,12/01/2026,Invoice,1001,Beans,2,"1,076.00"\n,12/03/2026,Payment,55,,,"1,076.00"\n,12/05/2026,Credit Memo,1002,Return,-1,-38.00\nTotal for Acme Diner,,,,,,"$1,038.00"\nZed Hotel\n,12/02/2026,Sales Receipt,1003,Beans,1,54.00\nTOTAL,,,,,,"$1,092.00"`));
  assert.deepEqual(r.sales.map(s => [s.who, s.date, s.amount, s.num]), [['Acme Diner', '2026-12-01', 1076, '1001'], ['Acme Diner', '2026-12-05', -38, '1002'], ['Zed Hotel', '2026-12-02', 54, '1003']]); assert.equal(r.left.notSales, 1);
});
test('a flat invoice list and a shop’s order export', () => {
  assert.deepEqual(readSales(csv(`Invoice #,Client,Invoice Date,Status,Total\n7,Zed,2026-12-01,Paid,300\n8,Zed,2026-12-02,Void,900\n9,,2026-12-03,Sent,50`)).sales.map(s => [s.who, s.amount]), [['Zed', 300]]);
  assert.deepEqual(readSales(csv(`Name,Email,Financial Status,Created at,Total\n#1001,a@x.com,paid,2026-12-01 10:00:00 -0800,54.00`)).sales.map(s => [s.who, s.date, s.amount, s.num]), [['a@x.com', '2026-12-01', 54, '#1001']]);
  assert.equal(readSales(csv(`a,b\n1,2`)).ok, false);
});
test('the sample roaster: every planted customer is found, and nobody else is accused', async () => {
  const r = readSales(await readRows(new Uint8Array(fs.readFileSync(new URL('../app/sample/sales-by-customer.csv', import.meta.url))))), a = analyze(r.sales, AS);
  for (const k of ['quiet', 'late', 'less', 'fresh']) assert.deepEqual(a[k].map(c => c.name).sort(), PLANTED[k].slice().sort(), k);
  assert.equal(a.topName, PLANTED.top); assert.ok(a.atRisk > 50000); assert.ok(Object.keys(LABEL).every(k => typeof LABEL[k] === 'string'));
});
test('the workbook', () => { const a = analyze([...every('A', 30, 8, 95), ...every('B', 30, 8, 5)], AS), sh = sheets(a); assert.deepEqual(sh.map(s => s.name), ['Call first', 'Everyone', 'By month']); assert.equal(sh[0].rows.length, 2); assert.equal(sh[0].rows[1][0], 'A'); assert.match(JSON.stringify(sh[1].rows.at(-1)), /SUM\(H2:H3\)/); });
test('thousands of customers stay quick', () => { const s = []; for (let i = 0; i < 3000; i++) s.push(...every('C' + i, 7 + i % 40, 20, i % 90)); const t = Date.now(); const a = analyze(s, AS); assert.equal(a.customers.length, 3000); assert.ok(Date.now() - t < 3000); });
