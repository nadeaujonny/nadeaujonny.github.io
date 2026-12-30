// Adds up orders by state and compares them with each state's economic nexus threshold. No page code in here.
import { RULES } from './rules.js'; import { findTable, money, date, isDayFirst, cents, norm, dayNo, addDays } from '../../business-tools/kit/kit.js';

const CODE = Object.fromEntries(Object.entries(RULES).flatMap(([k, v]) => [[k.toLowerCase(), k], [v.name.toLowerCase(), k]])); Object.assign(CODE, { 'washington dc': 'DC', 'washington d c': 'DC', 'd c': 'DC' });
export const stateOf = (s) => { const t = norm(s); return CODE[t] || CODE[t.replace(/^us /, '')] || null; };
const US = /^(us|usa|united states|united states of america|u s a?)?$/;

const WANT = {
  id: [/^(order id|order number|order no|order #|name|order|amazon order id|transaction id|order name)$/], date: [/^(created at|sale date|purchase date|order date|paid at|date|date time)$/, /date/],
  state: [/^(shipping province|ship state|shipping state|ship to state|ship province|recipient state|delivery state|state|province|region|shipping region|ship to region|order state|state code shipping|state name shipping|shipping state code)$/, /ship.*(state|province|region)/, /(state|province)$/], country: [/^(shipping country|ship country|ship to country|country|delivery country|recipient country|country code shipping|country name shipping|shipping country code)$/, /ship.*country/],
  total: [/^(total|order total|total amount|grand total|gross sales|total price|order amount|amount|order total amount)$/], sub: [/^(subtotal|order value|item price|item subtotal|product sales|net sales|sales|sold for|order subtotal|order subtotal amount)$/], ship: [/^(shipping|shipping price|shipping charged|shipping credits|order shipping|shipping and handling|order shipping amount)$/], tax: [/^(taxes|tax|sales tax|item tax|tax collected|order sales tax|total tax|product sales tax|ebay collected tax|order total tax amount)$/, /tax/],
  status: [/^(financial status|order status|status|item status)$/], cancelled: [/^(cancelled at|canceled at|date canceled)$/], channel: [/^(channel|sales channel|source|marketplace|platform)$/], billing: [/^billing province$/],
};
const MARKET = /etsy|amazon|ebay|walmart|tiktok|poshmark|mercari|depop|marketplace|faire|wayfair|target plus/i;
export function readOrders(rows, fileName = '') {
  const t = findTable(rows, WANT, ['date', 'state']); if (!t || !t.has || (t.cols.total === undefined && t.cols.sub === undefined)) return { ok: false, table: t };
  const c = t.cols, body = rows.slice(t.row + 1), g = (r, k) => c[k] === undefined ? '' : String(r[c[k]] ?? '').trim(), heads = t.heads.map(norm), df = isDayFirst(body.slice(0, 3000).map(r => g(r, 'date')));
  const kind = heads.includes('lineitem name') || heads.includes('financial status') ? 'Shopify' : heads.includes('order value') && heads.some(h => /etsy|ship state/.test(h)) || heads.includes('sku') && heads.includes('ship state') && heads.includes('sale date') || heads.includes('ship state') && heads.includes('sale date') ? 'Etsy' : heads.includes('amazon order id') ? 'Amazon' : heads.some(h => /^ebay/.test(h)) ? 'eBay' : MARKET.test(fileName) ? fileName.match(MARKET)[0] : 'Other';
  const orders = new Map(); let foreign = 0, noState = 0, noStateSales = 0, dropped = 0, n = 0;
  for (const r of body) {
    const id = g(r, 'id') || 'row' + n++, d = date(g(r, 'date'), df), tax = money(g(r, 'tax')) || 0; let v = null;
    if (g(r, 'sub') !== '' && c.sub !== undefined && !(c.ship === undefined && g(r, 'total') !== '')) v = (money(g(r, 'sub')) || 0) + (money(g(r, 'ship')) || 0); else if (g(r, 'total') !== '') v = (money(g(r, 'total')) || 0) - tax;
    const o = orders.get(id);
    if (o && o.v === v && (c.sub === undefined || /order|subtotal/.test(heads[c.sub]))) continue; // one row per item, each repeating the order's total
    if (o) { if (v && kind !== 'Shopify') { o.amount = (cents(o.amount) + cents(v)) / 100; o.tax = (cents(o.tax) + cents(tax)) / 100; } continue; } // more items on the same order
    if (!d || v === null) continue;
    if (g(r, 'cancelled') || /cancel|void/i.test(g(r, 'status'))) { dropped++; orders.set(id, { drop: true }); continue; }
    const country = norm(g(r, 'country')); if (!US.test(country)) { foreign++; orders.set(id, { drop: true }); continue; }
    const st = stateOf(g(r, 'state')) || stateOf(g(r, 'billing')); if (!st) { noState++; noStateSales = (cents(noStateSales) + cents(v)) / 100; orders.set(id, { drop: true }); continue; }
    const ch = g(r, 'channel'); orders.set(id, { v, id, date: d, state: st, amount: v, tax, channel: ch && !/^\d+$/.test(ch) ? ch : kind, market: ch ? MARKET.test(ch) : MARKET.test(kind) });
  }
  const list = [...orders.values()].filter(o => !o.drop); return { ok: list.length > 0, kind, orders: list, foreign, noState, noStateSales, dropped, hasTax: c.tax !== undefined, table: t };
}

// Where each period starts, and what a test needs
const y = (d) => +d.slice(0, 4);
export function windows(rule, asOf) {
  if (rule.period === 'p') return [{ from: `${y(asOf) - 1}-01-01`, to: `${y(asOf) - 1}-12-31`, label: `${y(asOf) - 1}`, binds: true }, { from: `${y(asOf)}-01-01`, to: asOf, label: `${y(asOf)}`, starts: `${y(asOf) + 1}-01-01` }];
  if (rule.period === 'ct') { const e = asOf >= `${y(asOf)}-10-01` ? y(asOf) : y(asOf) - 1; return [{ from: `${e - 1}-10-01`, to: `${e}-09-30`, label: `year to Sep 30, ${e}`, binds: true }, { from: `${e}-10-01`, to: asOf, label: `since Oct 1, ${e}`, starts: `${e + 1}-10-01` }]; }
  if (rule.period === 'cp') return [{ from: `${y(asOf) - 1}-01-01`, to: `${y(asOf) - 1}-12-31`, label: `${y(asOf) - 1}`, binds: true }, { from: `${y(asOf)}-01-01`, to: asOf, label: `${y(asOf)}`, binds: true }];
  return [{ from: addDays(asOf, -364), to: asOf, label: 'last 12 months', binds: true, rolling: true }];
}
const passes = (rule, amt, n) => rule.both ? amt >= rule.amt && n >= rule.tx : amt >= rule.amt || (rule.tx && n >= rule.tx);
export const progress = (rule, amt, n) => { const a = amt / rule.amt, b = rule.tx ? n / rule.tx : 0; return rule.both ? Math.min(a, b) : Math.max(a, b); };

// opts: home: states with an office, stock or staff; registered: states already collecting
export function check(orders, asOf, opts = {}) {
  const home = new Set(opts.home || []), reg = new Set(opts.registered || []), by = {}; for (const o of orders) if (o.date <= asOf) (by[o.state] ||= []).push(o);
  const first = orders.reduce((a, o) => o.date < a ? o.date : a, asOf);
  return Object.entries(RULES).map(([code, rule]) => {
    const list = (by[code] || []).sort((a, b) => a.date < b.date ? -1 : 1), year = list.filter(o => o.date > addDays(asOf, -365)), sales12 = sum(year), base = { code, rule, sales12, orders12: year.length, tax12: sum(year, 'tax'), own12: sum(year.filter(o => !o.market)), home: home.has(code), registered: reg.has(code) };
    if (rule.none) return { ...base, status: 'none', pct: 0, tests: [], why: 'No statewide sales tax.' };
    const count = rule.mkt ? list : list.filter(o => !o.market);
    const tests = windows(rule, asOf).map(w => { const inn = count.filter(o => o.date >= w.from && o.date <= w.to), a = sum(inn); return { ...w, amount: a, n: inn.length, pct: progress(rule, a, inn.length), pass: passes(rule, a, inn.length), covered: first <= addDays(w.from, 14) }; });
    const hit = tests.find(t => t.pass && t.binds), next = tests.find(t => t.pass && !t.binds), top = tests.reduce((a, t) => t.pct > a.pct ? t : a), crossed = hit || next ? crossDate(rule, count, hit || next) : null;
    // at the pace of the last 90 days, when would the test still running be passed?
    const run = tests[tests.length - 1], r90 = count.filter(o => o.date > addDays(asOf, -90)), pace = { a: sum(r90) / 90, n: r90.length / 90 }; let eta = null;
    if (!hit && !next && count.length > 5) { const end = rule.period === 'p' || rule.period === 'cp' ? `${y(asOf)}-12-31` : rule.period === 'ct' ? addDays(run.starts, -1) : addDays(asOf, 180); for (let d = 7; d <= 180; d += 7) { const on = addDays(asOf, d); let A = run.amount + pace.a * d, N = run.n + pace.n * d; if (run.rolling) { const gone = count.filter(o => o.date >= run.from && o.date < addDays(run.from, d)); A -= sum(gone); N -= gone.length; } else if (on > end) { const s = dayNo(on) - dayNo(end); A = pace.a * s; N = pace.n * s; } if (passes(rule, A, N)) { eta = on; break; } } }
    const status = base.home ? 'home' : hit ? 'over' : next ? 'next' : top.pct >= .75 ? 'close' : eta ? 'pace' : list.length ? 'under' : 'quiet';
    const since = crossed ? list.filter(o => o.date > crossed && !o.market) : [];
    return { ...base, status, pct: top.pct, tests, top, hit, next, crossed, eta, starts: next?.starts, sinceSales: sum(since), sinceTax: sum(since, 'tax'), uncounted: rule.mkt ? 0 : sum(year.filter(o => o.market)) };
  });
}
const sum = (l, k = 'amount') => l.reduce((s, o) => s + cents(o[k] || 0), 0) / 100;
function crossDate(rule, list, w) { let a = 0, n = 0; if (w.rolling) { let i = 0; for (const o of list) { a += cents(o.amount); n++; while (dayNo(o.date) - dayNo(list[i].date) >= 365) { a -= cents(list[i].amount); n--; i++; } if (passes(rule, a / 100, n)) return o.date; } return null; } for (const o of list) if (o.date >= w.from && o.date <= w.to) { a += cents(o.amount); n++; if (passes(rule, a / 100, n)) return o.date; } return null; }
export const RANK = { over: 0, next: 1, home: 2, close: 3, pace: 4, under: 5, quiet: 6, none: 7 };
