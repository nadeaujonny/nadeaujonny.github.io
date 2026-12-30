// node --test projects/loan-check/tests/core.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { work, periodRate, payoffEarly, yardstick, compare, paidByMonth, sheets, FREQ } from '../app/core.js';
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('a plain loan comes back to its own rate', () => {
  const w = work({ kind: 'rate', amount: 10000, rate: 12, months: 12, freq: 'monthly' });
  assert.equal(w.payment, 888.49); assert.equal(w.n, 12); near(w.apr, 12, 0.005); near(w.total, 10661.85, 0.05); assert.equal(w.owed.at(-1), 0);
  near(work({ kind: 'rate', amount: 250000, rate: 7.25, months: 120, freq: 'monthly' }).payment, 2935.03, 0.01); // checked against a standard amortization table
});
test('a fee taken out of the money raises the real rate', () => {
  const w = work({ kind: 'rate', amount: 10000, rate: 12, months: 12, freq: 'monthly', feePct: 3, feeFlat: 100 });
  assert.equal(w.fees, 400); assert.equal(w.cash, 9600); assert.ok(w.apr > 19.5 && w.apr < 20.5, String(w.apr)); assert.equal(w.stated, 12);
});
test('no interest is a rate of zero, and nothing divides by zero', () => { const w = work({ kind: 'rate', amount: 1200, rate: 0, months: 12, freq: 'monthly' }); assert.equal(w.payment, 100); assert.equal(w.apr, 0); assert.equal(w.cost, 0); });
test('a cash advance: the factor rate looks small and the yearly rate is not', () => {
  const w = work({ kind: 'factor', amount: 50000, factor: 1.3, payBy: 'months', months: 6, freq: 'daily' });
  assert.equal(w.total, 65000); assert.equal(w.n, 126); assert.equal(w.cost, 15000); assert.ok(w.apr > 100 && w.apr < 115, String(w.apr));
  // the rate found really does make the payments worth the cash
  let v = 0, d = 1; for (const p of w.pays) { d *= 1 + w.rate; v += p / d; } near(v, 50000, 0.01);
});
test('a fixed payment sets how long it runs, and the last payment is whatever is left', () => {
  const w = work({ kind: 'factor', amount: 10000, factor: 1.25, payBy: 'payment', payment: 300, freq: 'weekly' });
  assert.equal(w.n, 42); assert.equal(w.lastPayment, 200); assert.equal(w.total, 12500);
});
test('a share of sales: slower sales stretch it out and lower the rate, the dollars stay the same', () => {
  const fast = work({ kind: 'factor', amount: 20000, factor: 1.4, payBy: 'sales', holdback: 15, sales: 60000, freq: 'daily' }), slow = work({ kind: 'factor', amount: 20000, factor: 1.4, payBy: 'sales', holdback: 15, sales: 30000, freq: 'daily' });
  assert.equal(fast.total, 28000); assert.equal(slow.total, 28000); assert.ok(slow.n > fast.n * 1.9); assert.ok(slow.apr < fast.apr); near(fast.shareOfSales, 0.15, 0.002);
});
test('only the payments known', () => { const w = work({ kind: 'known', amount: 5000, payment: 250, count: 24, freq: 'weekly' }); assert.equal(w.total, 6000); assert.ok(w.apr > 75 && w.apr < 85, String(w.apr)); });
test('paying off early saves interest on a loan and nothing on a cash advance, unless they give a discount', () => {
  const loan = { kind: 'rate', amount: 12000, rate: 18, months: 24, freq: 'monthly' }, lw = work(loan), e = payoffEarly(loan, lw, 6);
  assert.ok(e.saved > 500); near(e.apr, 18, 0.01);
  const adv = { kind: 'factor', amount: 12000, factor: 1.3, payBy: 'months', months: 12, freq: 'weekly' }, aw = work(adv), a = payoffEarly(adv, aw, 3);
  assert.equal(a.saved, 0); assert.ok(a.apr > aw.apr * 1.5); // same dollars, in a quarter of the time
  assert.ok(payoffEarly(adv, aw, 3, 10).saved > 0); assert.equal(payoffEarly(adv, aw, 12), null);
});
test('the yardstick and the comparison', () => {
  near(yardstick(10000, 12, 12).cost, 661.85, 0.05);
  const a = work({ name: 'Bank', kind: 'rate', amount: 40000, rate: 11.5, months: 60, freq: 'monthly' }), b = work({ name: 'Advance', kind: 'factor', amount: 40000, factor: 1.38, payBy: 'months', months: 6, freq: 'daily' });
  const x = compare([a, b, work({ kind: 'rate', amount: 0 })]); assert.equal(x.count, 2); assert.equal(x.lowestRate.name, 'Bank'); assert.equal(x.highestRate.name, 'Advance'); assert.equal(x.easiest.name, 'Bank');
  assert.equal(x.cheapest.name, 'Bank'); // 5 years of bank interest is still less than 6 months of the advance here
});
test('what is missing is said plainly, never a wrong number', () => {
  for (const o of [{ kind: 'rate', amount: 1000, rate: 10 }, { kind: 'factor', amount: 1000, factor: 0.9, payBy: 'payment', payment: 10 }, { kind: 'factor', amount: 1000, factor: 1.2, payBy: 'payment' }, { kind: 'known', amount: 1000 }, { kind: 'rate', amount: 1000, feeFlat: 1000, rate: 5, months: 3 }, { kind: 'rate' }]) { const w = work(o); assert.equal(w.problems.length, 1); assert.equal(w.apr, undefined); }
});
test('money paid by each month ends at the total, and random offers always solve', () => {
  const w = work({ kind: 'factor', amount: 30000, factor: 1.35, payBy: 'months', months: 8, freq: 'weekly' }), m = paidByMonth(w, 10); assert.equal(m[0], 0); assert.equal(m.at(-1), w.total); assert.ok(m.every((v, i) => !i || v >= m[i - 1]));
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { const freq = Object.keys(FREQ)[Math.floor(rnd() * 4)], o = rnd() < 0.5 ? { kind: 'rate', amount: 1000 + rnd() * 2e5, rate: rnd() * 60, months: 1 + Math.floor(rnd() * 84), freq, feePct: rnd() * 6 } : { kind: 'factor', amount: 1000 + rnd() * 2e5, factor: 1 + rnd() * 0.6, payBy: 'months', months: 1 + Math.floor(rnd() * 24), freq };
    const w = work(o); assert.equal(w.problems.length, 0); assert.ok(isFinite(w.apr) && w.apr >= -0.001, JSON.stringify(o)); let v = 0, d = 1; for (const p of w.pays) { d *= 1 + w.rate; v += p / d; } near(v, w.cash, 0.02); }
});
test('the workbook asks Excel to work the rate out again', () => {
  const sh = sheets([work({ name: 'A', kind: 'rate', amount: 10000, rate: 12, months: 12, freq: 'monthly' }), work({ name: 'B/2', kind: 'known', amount: 5000, payment: 250, count: 24, freq: 'weekly' })]);
  assert.equal(sh.length, 3); assert.match(JSON.stringify(sh[0].rows), /IRR\('1 A'!C2:C14\)\*12/); assert.match(JSON.stringify(sh[0].rows), /IRR\('2 B 2'!C2:C26\)\*52/); assert.equal(sh[1].rows.length, 14);
});
