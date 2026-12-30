// node --test projects/cash-forecast/tests/core.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { forecast, moves, occurrences, expected, readOpen, lateness, monday, sheets, WEEKS } from '../app/core.js'; import { parseCSV, readRows, addDays, workbook } from '../../business-tools/kit/kit.js';
const S = '2026-01-05', plan = (o) => ({ start: S, cash: 1000, cushion: 0, lateDays: 0, late: {}, writeOff: 90, sales: {}, invoices: [], bills: [], regular: [], ...o });
const inv = (id, due, amount, o) => ({ id, who: 'Acme', due, amount, ...o });

test('weeks start on Monday', () => { assert.equal(monday('2026-12-29'), '2026-12-28'); assert.equal(monday('2026-12-28'), '2026-12-28'); assert.equal(monday('2026-12-27'), '2026-12-21'); });
test('each week opens where the last one closed, and the parts add up', () => {
  const f = forecast(plan({ invoices: [inv(1, '2026-01-07', 500)], bills: [{ id: 1, who: 'V', due: '2026-01-15', amount: 700.1 }], regular: [{ id: 1, name: 'Rent', group: 'rent', amount: 300, every: 'monthly', next: '2026-01-20' }] }));
  assert.equal(f.weeks.length, WEEKS); f.weeks.forEach((w, i) => { if (i) assert.equal(w.open, f.weeks[i - 1].close); }); assert.equal(f.weeks[0].close, 1500); assert.equal(f.weeks[1].close, 799.9); assert.equal(f.weeks[2].close, 499.9); assert.equal(f.end, -100.1);
});
test('how often things repeat', () => {
  const o = (every, next) => occurrences({ every, next, amount: 1 }, S, '2026-04-05');
  assert.deepEqual(o('monthly', '2026-01-31'), ['2026-01-31', '2026-02-28', '2026-03-31']); assert.equal(o('weekly', '2026-01-09').length, 13); assert.equal(o('biweekly', '2026-01-09').length, 7); assert.deepEqual(o('quarterly', '2026-01-30'), ['2026-01-30']); assert.deepEqual(o('once', '2026-02-01'), ['2026-02-01']);
  assert.deepEqual(o('semimonthly', '2026-01-15'), ['2026-01-15', '2026-01-30', '2026-02-15', '2026-02-28', '2026-03-15', '2026-03-30']);
  assert.deepEqual(o('biweekly', '2025-12-26').slice(0, 2), ['2026-01-09', '2026-01-23']); // a next date that has gone by keeps its rhythm
});
test('when an invoice is expected', () => {
  const p = plan({ lateDays: 5, late: { acme: 20 } });
  assert.equal(expected(inv(1, '2026-01-10', 1), p), '2026-01-30'); assert.equal(expected({ ...inv(1, '2026-01-10', 1), who: 'Other' }, p), '2026-01-15'); assert.equal(expected(inv(1, '2025-12-01', 1), p), '2026-01-12'); // already overdue: at least a week
  assert.equal(expected(inv(1, '2025-09-01', 1), p), null); assert.equal(expected(inv(1, '2026-01-10', 1, { on: '2026-02-02' }), p), '2026-02-02');
});
test('what-ifs: later, lower, and a customer who never pays', () => {
  const p = plan({ invoices: [inv(1, '2026-01-07', 500)], sales: { weekly: 100, costPct: 40 } });
  assert.equal(forecast(p, { late: 14 }).weeks[0].lines.invoices, undefined); assert.equal(forecast(p, { sales: -.5 }).in, 500 + 650); assert.equal(forecast(p, { without: 'ACME' }).in, 1300); assert.equal(forecast(p).out, -520);
});
test('the suggested moves are ones that work', () => {
  const p = plan({ cash: 100, cushion: 50, invoices: [inv(1, '2026-01-28', 400), inv(2, '2026-01-29', 80)], bills: [{ id: 'b', who: 'V', due: '2026-01-14', amount: 300 }] }), m = moves(p);
  assert.equal(m.need, 250); assert.equal(m.recovers, true); assert.deepEqual(m.list.filter(x => x.ok).map(x => x.kind + x.item.id).sort(), ['collect1', 'delayb']);
  for (const x of m.list.filter(x => x.ok)) { const q = structuredClone(p); (x.kind === 'collect' ? q.invoices : q.bills).find(i => i.id === x.item.id).on = x.date; assert.equal(forecast(q).first, null); }
  assert.deepEqual(moves(plan({ cash: 5000 })).list, []);
});
test('two dips: the worse, later one is what gets reported and fixed', () => {
  const b = (id, due, amount) => ({ id, who: 'V' + id, due, amount }), p = plan({ cash: 100, cushion: 50, bills: [b(1, '2026-01-14', 80), b(2, '2026-02-04', 900)], invoices: [inv(1, '2026-01-20', 300), inv(2, '2026-02-18', 900)] }), m = moves(p);
  assert.equal(m.low.close, -580); assert.equal(m.need, 630); assert.equal(m.spells, 2); assert.ok(m.recovers); for (const x of m.list.filter(x => x.ok)) { const q = structuredClone(p); (x.kind === 'collect' ? q.invoices : q.bills).find(i => i.id === x.item.id).on = x.date; assert.equal(forecast(q).first, null, x.kind + x.item.id); }
  assert.ok(m.list.length);
});
test('QuickBooks Open Invoices and Unpaid Bills layouts', () => {
  const a = readOpen(parseCSV('Open Invoices\nPier Print\n\n,Date,Transaction type,Num,Due date,Open balance\nAcme Co (2),,,,,\n,01/02/2026,Invoice,1001,02/01/2026,"1,250.00"\n,01/03/2026,Credit Memo,1002,01/03/2026,-50.00\nTotal for Acme Co,,,,,"1,200.00"\nTOTAL,,,,,"1,200.00"')); assert.equal(a.kind, 'invoices'); assert.deepEqual(a.rows.map(r => [r.who, r.due, r.amount]), [['Acme Co', '2026-02-01', 1250], ['Acme Co', '2026-01-03', -50]]);
  const b = readOpen(parseCSV('Vendor,Bill no,Due date,Amount,Open balance\nPaper Co,9,1/20/2026,500,200')); assert.equal(b.kind, 'bills'); assert.equal(b.rows[0].amount, 200);
  assert.equal(readOpen(parseCSV('a,b\n1,2')).ok, false);
});
test('A/R Aging Detail: the aging buckets are not customers', () => { const a = readOpen(parseCSV('A/R Aging Detail Report\n\nDate,Transaction type,Num,Customer,Due date,Amount,Open balance\n1 - 30 days past due,,,,,,\n12/01/2025,Invoice,7,Bo,12/31/2025,90,90\nCurrent,,,,,,\n01/01/2026,Invoice,8,Cy,01/31/2026,40,40')); assert.deepEqual(a.rows.map(r => r.who), ['Bo', 'Cy']); });
test('lateness uses the middle value and needs two invoices', () => { const l = lateness([['A', '2026-01-01', '2026-01-05'], ['A', '2026-02-01', '2026-02-07'], ['A', '2026-03-01', '2026-06-01'], ['B', '2026-01-01', '2026-01-20'], ['C', '2026-01-10', '2026-01-01'], ['C', '2026-01-10', '2026-01-02']].map(([who, due, paid]) => ({ who, due, paid }))); assert.equal(l.by.a, 6); assert.equal(l.by.b, undefined); assert.equal(l.by.c, 0); });
test('the workbook holds the same closing balances as the screen, beside live formulas', () => {
  const p = plan({ invoices: [inv(1, '2026-01-07', 500)], regular: [{ id: 1, name: 'Pay', group: 'payroll', amount: 200, every: 'weekly', next: '2026-01-09' }] }), s = sheets(p), row = s[0].rows.find(r => (r[0]?.v || r[0]) === 'Cash at the end of the week'); assert.deepEqual(row.slice(1, 14).map(c => c.v), forecast(p).weeks.map(w => w.close)); assert.ok(row.slice(1, 14).every(c => c.f)); assert.ok(!JSON.stringify(s).includes('@close')); assert.ok(workbook(s).length > 3000);
});
test('the sample shop: short once, and one invoice fixes it', async () => {
  const d = new URL('../app/sample/', import.meta.url), rd = async (f) => readOpen(await readRows(new Uint8Array(fs.readFileSync(new URL(f, d))))), s = JSON.parse(fs.readFileSync(new URL('plan.json', d))), l = lateness((await rd('paid-invoices.csv')).paid), id = (r, i) => ({ id: i, ...r });
  const p = plan({ ...s, late: l.by, lateDays: l.all, invoices: (await rd('open-invoices.csv')).rows.map(id), bills: (await rd('unpaid-bills.csv')).rows.map(id), regular: s.regular.map(({ day, ...r }) => ({ ...r, next: addDays(S, day) })) }), f = forecast(p), m = moves(p); assert.equal(f.low.close, -2248.7); assert.equal(m.recovers, true); assert.deepEqual(m.list.filter(x => x.ok).map(x => x.item.who), ['Ridgeway Builders']); assert.equal(f.late.length, 1);
});
test('Xero columns are read, and drafts, voids and paid invoices are not money on the way', () => {
  const x = readOpen(parseCSV(`Contact,Invoice Number,Invoice Date,Due Date,Total,Paid,Due\nAcme,INV-1,5 Dec 2026,4 Jan 2027,"1,200.00",200.00,"1,000.00"`)); assert.deepEqual(x.rows.map(r => [r.who, r.due, r.amount]), [['Acme', '2027-01-04', 1000]]);
  const s = readOpen(parseCSV(`Invoice #,Client,Due Date,Status,Amount\n7,Zed,2026-12-31,Paid,300\n8,Zed,2026-12-31,Sent,200\n9,Zed,2026-12-31,Draft,900\n10,Zed,2026-12-31,Void,900`)); assert.deepEqual(s.rows.map(r => r.amount), [200]);
});
