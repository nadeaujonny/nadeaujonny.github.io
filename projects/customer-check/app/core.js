// Who stopped buying? Reads a list of sales and works out each customer's usual rhythm, who has broken it,
// who is buying less, and how much of the business rests on a few names. No page code in here.
import { findTable, money, date, isDayFirst, cents, norm, dayNo, addDays } from '../../business-tools/kit/kit.js';

const WANT = {
  date: [/^(date|invoice date|transaction date|txn date|order date|sale date|created at|paid at|created|day)$/, /date/],
  who: [/^(customer|client|customer name|client name|customer full name|bill to|billing name|buyer|sold to|company|company name|name|contact)$/, /customer|client/, /^email$/],
  amount: [/^(amount|total|sales|net sales|invoice total|total amount|line total|gross sales|sale amount|subtotal|invoice amount|net amount)( usd)?$/, /amount|total/],
  num: [/^(num|no|number|invoice|invoice no|invoice number|invoice #|order|order id|order number|order no|name|transaction id|ref no|#)$/],
  type: [/^(transaction type|type)$/], status: [/^(status|financial status|order status)$/],
};
const SUFFIX = /\b(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|pllc|lp|llp|the)\b/g;
export const nameKey = (s) => norm(s).replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim() || norm(s);

// -> { ok, sales: [{ date, who, amount, num }], left: { noName, notSales }, table }
export function readSales(rows, override) {
  const t = findTable(rows, WANT, ['date', 'amount']); if (!t || !t.has && !override) return { ok: false, table: t, sales: [] };
  const c = override || { ...t.cols }, body0 = rows.slice(t.row + 1);
  if (!override && c.who !== undefined) { // a shop's export calls the order number "Name"; the customer is the email or billing name
    const vals = body0.slice(0, 200).map(r => String(r[c.who] ?? '').trim()).filter(Boolean), heads = t.heads.map(norm);
    if (vals.length && vals.filter(v => /^#?[A-Za-z]{0,4}-?\d+$/.test(v)).length > vals.length * 0.8) { const alt = heads.findIndex((h, i) => i !== c.who && /^(email|billing name|customer email|buyer name|shipping name|customer)$/.test(h)); if (alt >= 0) { if (c.num === undefined) c.num = c.who; c.who = alt; } }
  }
  const body = body0, g = (r, k) => c[k] === undefined ? '' : String(r[c[k]] ?? '').trim(), df = isDayFirst(body.map(r => g(r, 'date')));
  let group = null; const sales = [], left = { noName: 0, notSales: 0 };
  for (const r of body) {
    const f = r.map(v => String(v ?? '').trim()).filter(Boolean); if (!f.length) continue;
    if (/^(grand )?total\b/i.test(f[0])) continue;
    const d = date(g(r, 'date'), df), a = money(g(r, 'amount'));
    // QuickBooks "Sales by Customer Detail" puts each customer's name on a line of its own above their sales
    if (!d) { if (f.length <= 2 && !/^\W*$/.test(f[0]) && (a === null || f.length === 1)) group = f[0].replace(/\s*\(\d+\)$/, ''); continue; }
    if (a === null || !a) continue;
    const type = norm(g(r, 'type')), status = norm(g(r, 'status'));
    if (/^(payment|receive payment|estimate|quote|sales order|purchase order|bill|bill payment|deposit|journal entry|transfer|statement charge)$/.test(type) || /void|cancel|draft|declin|fail/.test(status)) { left.notSales++; continue; }
    const who = g(r, 'who') || group || ''; if (!who) { left.noName++; continue; }
    sales.push({ date: d, who, amount: /credit memo|refund|return/.test(type) && a > 0 ? -a : a, num: g(r, 'num') });
  }
  return { ok: sales.length > 0, sales, left, table: t, cols: c, grouped: !!group };
}

const median = (a) => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = (a) => a.reduce((t, x) => t + cents(x), 0) / 100;
export const DEF = { lateRatio: 1.5, quietRatio: 3, newDays: 60, minGrace: 14, lessBy: 0.4 };

// What each customer usually does, and whether they are still doing it on the day asked about.
export function analyze(sales, asOf, opt = {}) {
  const o = { ...DEF, ...opt }, by = new Map();
  for (const s of sales) { if (s.date > asOf) continue; const k = nameKey(s.who); let c = by.get(k); if (!c) by.set(k, c = { key: k, names: new Map(), rows: [] }); c.names.set(s.who, (c.names.get(s.who) || 0) + 1); c.rows.push(s); }
  const T = dayNo(asOf), yearAgo = addDays(asOf, -365), twoAgo = addDays(asOf, -730), h1 = addDays(asOf, -182), h0 = addDays(asOf, -365);
  const list = [];
  for (const c of by.values()) {
    const name = [...c.names].sort((a, b) => b[1] - a[1])[0][0];
    // an order is one invoice, or one day when there are no invoice numbers; credits lower the spend without being an order
    const orders = new Map(); for (const r of c.rows) { if (r.amount <= 0) continue; const k = r.num ? 'n' + r.num : 'd' + r.date; const x = orders.get(k); if (x) x.amount = (cents(x.amount) + cents(r.amount)) / 100; else orders.set(k, { date: r.date, amount: r.amount }); }
    const days = [...new Set([...orders.values()].map(x => x.date))].sort(); if (!days.length) continue;
    const gaps = days.slice(1).map((d, i) => dayNo(d) - dayNo(days[i])), first = days[0], last = days[days.length - 1], since = T - dayNo(last);
    const spent = (from, to) => sum(c.rows.filter(r => r.date > from && r.date <= to).map(r => r.amount));
    const year = spent(yearAgo, asOf), prior = spent(twoAgo, yearAgo), recent = spent(h1, asOf), before = spent(h0, h1), total = sum(c.rows.map(r => r.amount));
    const gap = gaps.length >= 2 ? median(gaps) : null, ratio = gap ? since / Math.max(gap, 1) : null;
    let status;
    if (dayNo(first) > T - o.newDays) status = 'new';
    else if (gap && (ratio >= o.quietRatio && since - gap >= o.minGrace || since > 365)) status = 'quiet';
    else if (gap && ratio >= o.lateRatio && since - gap >= o.minGrace) status = 'late';
    else if (!gap) status = days.length === 1 ? (since > 180 ? 'once' : 'occasional') : 'occasional';
    else if (before >= 200 && recent < before * (1 - o.lessBy) && dayNo(first) <= T - 365) status = 'less';
    else status = 'steady';
    list.push({ key: c.key, name, orders: days.length, days, first, last, since, age: T - dayNo(first), gap: gap == null ? null : Math.round(gap), ratio, due: gap ? addDays(last, Math.round(gap)) : null, year, prior, recent, before, total, avg: sum([...orders.values()].map(x => x.amount)) / orders.size, status,
      worth: status === 'quiet' || status === 'late' ? Math.max(year, spent(addDays(last, -365), last)) : year }); // what they spent in their last active year
  }
  const yearTotal = sum(list.map(c => c.year)), ranked = list.slice().sort((a, b) => b.year - a.year), share = (n) => yearTotal > 0 ? sum(ranked.slice(0, n).map(c => c.year)) / yearTotal : 0;
  let run = 0, n80 = 0; for (const c of ranked) { if (yearTotal <= 0 || run >= yearTotal * 0.8) break; run += c.year; n80++; }
  const hadPrior = list.filter(c => c.prior > 0), kept = hadPrior.filter(c => c.year > 0);
  const pick = (s) => list.filter(c => c.status === s).sort((a, b) => b.worth - a.worth);
  // sales by month, split into customers buying for the first time and everyone else
  const months = new Map(); for (const c of list) { const fm = c.first.slice(0, 7); for (const r of by.get(c.key).rows) { if (r.date > asOf) continue; const m = r.date.slice(0, 7); let x = months.get(m); if (!x) months.set(m, x = { month: m, fresh: 0, back: 0 }); if (m === fm) x.fresh += r.amount; else x.back += r.amount; } }
  return { asOf, customers: list, quiet: pick('quiet'), late: pick('late'), less: pick('less'), fresh: pick('new'), yearTotal, priorTotal: sum(list.map(c => c.prior)), active: list.filter(c => c.year > 0).length,
    atRisk: sum([...pick('quiet'), ...pick('late')].map(c => c.worth)), top1: share(1), top5: share(5), n80, topName: ranked[0]?.name || '', retention: hadPrior.length ? kept.length / hadPrior.length : null, hadPrior: hadPrior.length, kept: kept.length,
    months: [...months.values()].sort((a, b) => a.month < b.month ? -1 : 1).map(m => ({ month: m.month, fresh: Math.round(m.fresh * 100) / 100, back: Math.round(m.back * 100) / 100 })) };
}
export const LABEL = { quiet: 'Gone quiet', late: 'Late', less: 'Buying less', new: 'New', steady: 'Steady', occasional: 'Now and then', once: 'Bought once' };
export const why = (c) => c.status === 'quiet' ? (c.gap ? `Used to order about every ${c.gap} days. Nothing for ${c.since} days.` : `Nothing for ${c.since} days.`) : c.status === 'late' ? `Orders about every ${c.gap} days. It has been ${c.since} days.` : c.status === 'less' ? `Spent ${Math.round((1 - c.recent / c.before) * 100)}% less in the last six months than in the six before.` : c.status === 'new' ? `First ordered ${c.age} days ago${c.orders > 1 ? `, ${c.orders} orders so far` : ''}.` : c.gap ? `Orders about every ${c.gap} days.` : c.orders === 1 ? 'One order so far.' : `${c.orders} orders, no steady rhythm yet.`;

export function sheets(a) {
  const h = (t, n = []) => t.map((x, i) => ({ v: x, s: n.includes(i) ? 'headNum' : 'head' }));
  const row = (c) => [c.name, LABEL[c.status], { v: c.last, s: 'date' }, { v: c.since, s: 'int' }, c.gap == null ? '' : { v: c.gap, s: 'int' }, c.due ? { v: c.due, s: 'date' } : '', { v: c.orders, s: 'int' }, c.year, c.prior, c.worth, why(c)];
  const head = h(['Customer', 'Status', 'Last order', 'Days since', 'Usual days between', 'Was due', 'Orders', 'Last 12 months', '12 months before', 'Worth a year', 'Why'], [3, 4, 6, 7, 8, 9]), W = [34, 14, 13, 11, 16, 13, 9, 15, 15, 14, 60];
  const call = [...a.quiet, ...a.late, ...a.less].sort((x, y) => y.worth - x.worth), all = a.customers.slice().sort((x, y) => y.year - x.year);
  return [{ name: 'Call first', rows: [head, ...call.map(row)], widths: W, freeze: 1, filter: `A1:K${call.length + 1}` }, { name: 'Everyone', rows: [head, ...all.map(row), ['Total', '', '', '', '', '', '', { f: `SUM(H2:H${all.length + 1})`, v: a.yearTotal, s: 'total' }, { f: `SUM(I2:I${all.length + 1})`, v: a.priorTotal, s: 'total' }]], widths: W, freeze: 1, filter: `A1:K${all.length + 1}` },
    { name: 'By month', rows: [h(['Month', 'From first-time customers', 'From returning customers', 'Total'], [1, 2, 3]), ...a.months.map((m, i) => [m.month, m.fresh, m.back, { f: `B${i + 2}+C${i + 2}`, v: m.fresh + m.back }])], widths: [12, 26, 26, 16], freeze: 1 }];
}
