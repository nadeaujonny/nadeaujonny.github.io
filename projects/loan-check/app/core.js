// What a loan or a cash advance really costs. Every offer is turned into the same thing: cash in hand today and a list
// of payments, and from that a yearly rate that makes a bank loan, an online loan and a cash advance comparable.
// No page code in here, so the tests run this file in Node.

export const FREQ = { monthly: { per: 12, label: 'month', each: 'monthly' }, biweekly: { per: 26, label: 'two weeks', each: 'every two weeks' }, weekly: { per: 52, label: 'week', each: 'weekly' }, daily: { per: 252, label: 'business day', each: 'every business day' } };
const c = (n) => Math.round(n * 100) / 100, num = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.-]/g, '')); return isFinite(n) ? n : 0; };

// The rate per period that makes the payments worth exactly the cash received. Payments is a list of amounts, one per period.
export function periodRate(cash, payments) {
  const total = payments.reduce((a, b) => a + b, 0); if (!(cash > 0) || !payments.length || total <= 0) return null;
  const npv = (r) => { let v = -cash, d = 1; for (const p of payments) { d *= 1 + r; v += p / d; } return v; };
  if (Math.abs(total - cash) < 0.005) return 0;
  let lo = total > cash ? 0 : -0.99, hi = total > cash ? 1 : 0;
  while (total > cash && npv(hi) > 0 && hi < 1e6) hi *= 2;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (npv(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

// offer: { name, kind: 'rate' | 'factor' | 'known', amount, feeFlat, feePct, freq,
//          rate, months,                                    (a loan with an interest rate)
//          factor, payBy: 'payment' | 'months' | 'sales', payment, holdback, sales,   (a cash advance)
//          count }                                          (payments are all that is known)
export function work(o) {
  const f = FREQ[o.freq] || FREQ.monthly, amount = num(o.amount), fees = c(num(o.feeFlat) + amount * num(o.feePct) / 100), cash = c(amount - fees);
  const out = { name: o.name || 'Offer', kind: o.kind, freq: o.freq in FREQ ? o.freq : 'monthly', amount, fees, cash, problems: [] };
  let pays = [];
  if (!(amount > 0)) { out.problems.push('Put in the amount offered.'); return out; }
  if (cash <= 0) { out.problems.push('The fees are as large as the amount offered.'); return out; }
  if (o.kind === 'rate') {
    const n = Math.round(num(o.months) / 12 * f.per), r = num(o.rate) / 100 / f.per;
    if (!(n > 0)) { out.problems.push('Put in how many months it runs.'); return out; }
    if (num(o.rate) < 0) { out.problems.push('The interest rate can’t be below zero.'); return out; }
    const pay = r ? amount * r / (1 - Math.pow(1 + r, -n)) : amount / n;
    // each payment rounded to the cent, the last one settles what is left
    let bal = amount; out.owed = [amount];
    for (let k = 1; k <= n; k++) { const int = bal * r, p = k === n ? bal + int : Math.min(c(pay), bal + int); pays.push(c(p)); bal = Math.max(0, bal + int - p); out.owed.push(c(bal)); }
    out.stated = num(o.rate);
  } else if (o.kind === 'factor') {
    const factor = num(o.factor); if (!(factor >= 1)) { out.problems.push('A factor rate is a number like 1.35: for each $1 advanced, $1.35 is paid back.'); return out; }
    const back = c(amount * factor); let pay = 0, n = 0;
    if (o.payBy === 'months') { n = Math.round(num(o.months) / 12 * f.per); if (!(n > 0)) { out.problems.push('Put in how many months it runs.'); return out; } pay = back / n; }
    else if (o.payBy === 'sales') { const perPeriod = num(o.sales) * 12 / f.per; pay = perPeriod * num(o.holdback) / 100; if (!(pay > 0)) { out.problems.push('Put in your monthly sales and the share they keep back.'); return out; } out.holdback = num(o.holdback); }
    else { pay = num(o.payment); if (!(pay > 0)) { out.problems.push('Put in the payment.'); return out; } }
    let left = back; out.owed = [back];
    while (left > 0.004 && pays.length < 6000) { const p = o.payBy === 'months' && pays.length === n - 1 ? left : Math.min(c(pay), c(left)); if (p <= 0) break; pays.push(p); left = c(left - p); out.owed.push(left); }
    out.factor = factor;
  } else {
    const n = Math.round(num(o.count)), pay = num(o.payment);
    if (!(n > 0) || !(pay > 0)) { out.problems.push('Put in the payment and how many there are.'); return out; }
    if (n > 6000) { out.problems.push('That is more payments than this can work out.'); return out; }
    pays = Array.from({ length: n }, () => c(pay)); let left = c(pay * n); out.owed = [left, ...pays.map(p => (left = c(left - p)))];
  }
  const total = c(pays.reduce((a, b) => a + b, 0)), r = periodRate(cash, pays);
  Object.assign(out, { pays, n: pays.length, payment: pays[0], lastPayment: pays[pays.length - 1], total, cost: c(total - cash), perDollar: (total - cash) / cash, months: pays.length / f.per * 12, perMonth: c(pays[0] * f.per / 12),
    rate: r, apr: r === null ? null : r * f.per * 100, ear: r === null ? null : (Math.pow(1 + r, f.per) - 1) * 100 });
  if (num(o.sales) > 0) out.shareOfSales = out.perMonth / num(o.sales);
  return out;
}

// Paying it all off after so many months. A loan stops charging interest; most cash advances still want the full amount.
export function payoffEarly(o, w, afterMonths, discountPct = 0) {
  if (!w.pays || !(afterMonths > 0)) return null; const f = FREQ[w.freq], k = Math.min(w.n, Math.round(afterMonths / 12 * f.per)); if (k >= w.n) return null;
  const made = w.pays.slice(0, k), left = w.owed[k], lump = w.kind === 'rate' ? left : c(left * (1 - discountPct / 100));
  const pays = made.slice(); if (pays.length) pays[pays.length - 1] = c(pays[pays.length - 1] + lump); else pays.push(lump);
  const total = c(made.reduce((a, b) => a + b, 0) + lump), r = periodRate(w.cash, pays);
  return { after: k, lump, total, cost: c(total - w.cash), saved: c(w.total - total), apr: r === null ? null : r * f.per * 100 };
}

// What the same cash over the same time would cost at an ordinary yearly rate, paid monthly: a yardstick.
export function yardstick(cash, months, ratePct) {
  const n = Math.max(1, Math.round(months)), r = ratePct / 100 / 12, pay = r ? cash * r / (1 - Math.pow(1 + r, -n)) : cash / n;
  return { cost: c(pay * n - cash), payment: c(pay) };
}

export function compare(list) {
  const ok = list.filter(w => w.pays && w.apr !== null); if (!ok.length) return null;
  const by = (k) => ok.slice().sort((a, b) => a[k] - b[k]);
  return { cheapest: by('cost')[0], dearest: by('cost')[ok.length - 1], lowestRate: by('apr')[0], highestRate: by('apr')[ok.length - 1], easiest: by('perMonth')[0], count: ok.length };
}

// Money already paid by each month, for the chart
export function paidByMonth(w, months) { const f = FREQ[w.freq], out = [0]; let s = 0, k = 0; for (let m = 1; m <= months; m++) { const upto = Math.min(w.n, Math.round(m / 12 * f.per)); while (k < upto) s += w.pays[k++]; out.push(c(s)); } return out; }

// A workbook that works the rate out again with Excel's own IRR, so nobody has to take this page's word for it
export function sheets(list) {
  const ok = list.filter(w => w.pays), col = (i) => String.fromCharCode(66 + i);
  const sum = [[{ v: 'What each offer costs', s: 'title' }], [{ v: 'The yearly rate is worked out by Excel from the payment list on each offer’s sheet (IRR per period, times periods in a year).', s: 'note' }], [], ['', ...ok.map(w => ({ v: w.name, s: 'head' }))]];
  const row = (label, f, s = 'money') => [label, ...ok.map((w, i) => f(w, i, col(i)))].map((x, i) => i && typeof x !== 'object' ? { v: x, s } : x);
  const sn = (w, i) => `'${names[i].replace(/'/g, "''")}'`, names = ok.map((w, i) => `${i + 1} ${w.name}`.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim());
  sum.push(row('Cash in hand', (w, i) => ({ f: `${sn(w, i)}!B2`, v: w.cash, s: 'money' })), row('Total paid back', (w, i) => ({ f: `SUM(${sn(w, i)}!B3:B${w.n + 2})`, v: w.total, s: 'money' })),
    row('What it costs', (w, i, L) => ({ f: `${L}6-${L}5`, v: w.cost, s: 'total' })), row('Payments', (w) => ({ v: w.n, s: 'int' })), row('How often', (w) => FREQ[w.freq].each, 'text'), row('Months', (w) => ({ v: Math.round(w.months * 10) / 10, s: 'money' })),
    row('Yearly rate (APR)', (w, i) => ({ f: `IRR(${sn(w, i)}!C2:C${w.n + 2})*${FREQ[w.freq].per}`, v: w.apr / 100, s: 'pct' })), row('Cost for each $1 received', (w, i, L) => ({ f: `${L}7/${L}5`, v: w.perDollar, s: 'money' })));
  return [{ name: 'Compare', rows: sum, widths: [28, ...ok.map(() => 20)] }, ...ok.map((w, i) => ({ name: names[i], freeze: 1, widths: [10, 14, 14, 16], rows: [[{ v: 'Payment', s: 'head' }, { v: 'Amount', s: 'headNum' }, { v: 'Cash flow', s: 'headNum' }, { v: 'Still owed', s: 'headNum' }], [{ v: 0, s: 'int' }, w.cash, { f: 'B2', v: w.cash }, w.owed[0]], ...w.pays.map((p, k) => [{ v: k + 1, s: 'int' }, p, { f: `-B${k + 3}`, v: -p }, w.owed[k + 1]])] }))];
}
