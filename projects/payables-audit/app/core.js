// Payables Audit engine: the tests an auditor runs on a payments ledger. Pure functions, no DOM.
import { day, iso, toCsv } from './csv.js';
export { day, iso, toCsv };
export const FILE = { label: 'Payments', cols: ['invoice', 'vendor', 'date', 'amount', 'entered_by', 'po'], need: ['invoice', 'vendor', 'date', 'amount'] };

// ---- reading the ledger ----
const num = (v) => { const s = String(v ?? '').replace(/[$,\s]/g, ''), m = /^\((.*)\)$/.exec(s), x = Number(m ? '-' + m[1] : s); return s === '' || !Number.isFinite(x) ? null : x; };
export const cleanId = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+(?=.)/, '');
// letters that get keyed as digits, and zeros dropped or added after a prefix
export const lookId = (s) => cleanId(s).replace(/^([A-Z]*?)[O0]+(?=\d)/, '$1').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/^0+(?=.)/, '');
export const cleanVendor = (s) => String(s ?? '').toUpperCase().replace(/&/g, ' AND ').replace(/[^A-Z0-9 ]/g, ' ').replace(/\b(THE|INC|INCORPORATED|LLC|LTD|CORP|CORPORATION|CO|COMPANY)\b/g, ' ').replace(/\s+/g, ' ').trim();

export function build(rows) {
  const items = [], problems = [], credits = [];
  (rows || []).forEach((r, n) => {
    const amount = num(r.amount), date = day(r.date), id = String(r.invoice ?? '').trim(), vendor = String(r.vendor ?? '').trim(), at = `Row ${n + 2}`;
    if (!id && !vendor && amount == null) return;
    if (amount == null) return problems.push(`${at}: amount "${r.amount ?? ''}" is not a number`);
    if (date == null) return problems.push(`${at}: date "${r.date ?? ''}" is not a date (use 2026-03-31 or 3/31/2026)`);
    if (!vendor) return problems.push(`${at}: no vendor`);
    const it = { i: items.length + credits.length, row: n + 2, id, key: cleanId(id), look: lookId(id), vendor, vkey: cleanVendor(vendor) || vendor.toUpperCase(), date, amount: Math.round(amount * 100) / 100, cents: Math.round(amount * 100), by: String(r.entered_by ?? '').trim(), po: String(r.po ?? '').trim() };
    if (it.cents > 0) items.push(it); else if (it.cents < 0) credits.push(it);
  });
  const blank = items.filter(x => !x.look).length; if (blank) problems.push(`${blank} row${blank > 1 ? 's have' : ' has'} no invoice number. They can only be matched by vendor, amount and date.`);
  return { items, credits, problems, total: items.reduce((a, x) => a + x.amount, 0), hasBy: items.some(x => x.by) };
}

// ---- small statistics ----
const LG = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
export function lgamma(x) { let y = x, t = x + 5.5, s = 1.000000000190015; t -= (x + .5) * Math.log(t); for (const c of LG) s += c / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
/** Chance of k or more out of n when each has chance p. */
export function binomTail(k, n, p) {
  if (k <= 0) return 1; if (k > n) return 0; if (p <= 0) return 0; if (p >= 1) return 1;
  let s = 0; for (let j = k; j <= n; j++) s += Math.exp(lgamma(n + 1) - lgamma(j + 1) - lgamma(n - j + 1) + j * Math.log(p) + (n - j) * Math.log(1 - p));
  return Math.min(1, s);
}
/** Upper tail of the chi-square distribution. */
export function chiTail(x, df) {
  const a = df / 2, z = x / 2; if (z <= 0) return 1;
  if (z < a + 1) { let ap = a, sum = 1 / a, del = sum; for (let n = 0; n < 500; n++) { del *= z / ++ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-14) break; } return 1 - sum * Math.exp(-z + a * Math.log(z) - lgamma(a)); }
  let b = z + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break; }
  return Math.exp(-z + a * Math.log(z) - lgamma(a)) * h;
}
/** Poisson confidence factor: the rate at which seeing k or fewer errors has chance 1 - conf. 3.00 at 95% for k = 0. */
export function factor(conf, k = 0) {
  const cdf = (l) => { let t = Math.exp(-l), s = t; for (let j = 1; j <= k; j++) { t *= l / j; s += t; } return s; };
  let lo = 0, hi = 50 + 10 * k; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (cdf(m) > 1 - conf) lo = m; else hi = m; } return (lo + hi) / 2;
}
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };

// ---- duplicates ----
function editOne(a, b) { // one keying slip apart, not counting a change in the last character (that is what the next invoice number looks like)
  if (a === b) return false; if (a.length < b.length) [a, b] = [b, a];
  if (a.length - b.length > 2) return false;
  if (a.length !== b.length) { if (a.startsWith(b) || a.endsWith(b)) return true; if (a.length - b.length > 1) return false; let i = 0; while (i < b.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i); }
  const d = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i);
  if (d.length === 1) return d[0] < a.length - 1 && a.length >= 4;
  return d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]];
}
export const similarId = editOne;
export function duplicates(L, { days = 14, otherVendorDays = 90 } = {}) {
  const parent = new Map(), find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const why = new Map(), RANK = { same: 3, typo: 2, vendor: 2, amount: 1 };
  const link = (a, b, kind) => { for (const x of [a, b]) if (!parent.has(x.i)) parent.set(x.i, x.i); const ra = find(a.i), rb = find(b.i), k = [why.get(ra), why.get(rb), kind].filter(Boolean).sort((x, y) => RANK[y] - RANK[x])[0]; parent.set(ra, rb); why.set(rb, k); };
  for (const g of groupBy(L.items.filter(x => x.look), x => `${x.vkey}|${x.look}|${x.cents}`).values()) for (let j = 1; j < g.length; j++) link(g[0], g[j], 'same');
  for (const g of groupBy(L.items, x => `${x.vkey}|${x.cents}`).values()) {
    if (g.length < 2) continue;
    const recurring = new Set(g.map(x => x.look).filter(Boolean)).size >= 3; g.sort((a, b) => a.date - b.date);
    for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length && g[b].date - g[a].date <= days; b++) {
      if (g[a].look && g[a].look === g[b].look) continue; const sim = !!g[a].look && !!g[b].look && editOne(g[a].look, g[b].look);
      if (sim || !recurring) link(g[a], g[b], sim ? 'typo' : 'amount');
    }
  }
  for (const g of groupBy(L.items.filter(x => x.look.length >= 4), x => `${x.look}|${x.cents}`).values()) {
    if (new Set(g.map(x => x.vkey)).size < 2) continue; g.sort((a, b) => a.date - b.date);
    for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length && g[b].date - g[a].date <= otherVendorDays; b++) if (g[a].vkey !== g[b].vkey) link(g[a], g[b], 'vendor');
  }
  const used = new Set(), out = [];
  for (const [root, items] of groupBy(L.items.filter(x => parent.has(x.i)), x => find(x.i))) {
    items.sort((a, b) => a.date - b.date || a.i - b.i);
    const kind = why.get(root), extra = items.slice(1);
    // a credit for the same vendor and amount, dated on or after the first copy, means someone already caught it
    let reversed = 0; for (const x of extra) { const c = L.credits.find(c => !used.has(c.i) && c.cents === -x.cents && c.vkey === x.vkey && c.date >= items[0].date); if (c) { used.add(c.i); reversed++; } }
    const twoRecords = kind !== 'vendor' && new Set(items.map(x => x.vendor.toUpperCase())).size > 1;
    out.push({ id: 'dup:' + items.map(x => x.i).join('-'), kind, items, twoRecords, reversed, exposure: items[0].amount * Math.max(0, extra.length - reversed) });
  }
  return out.sort((a, b) => RANK[b.kind] - RANK[a.kind] || b.exposure - a.exposure);
}

// ---- approval limit ----
/** Invoices from one vendor within a few days, each under the limit, that add up to more than it. Busy vendors produce these by chance, so each group carries its warning signs. */
const longestNumber = (id) => (String(id).match(/\d+/g) || []).sort((a, b) => b.length - a.length)[0];
export function splits(L, { limit, days = 3, skip = new Set() }) {
  const out = []; if (!(limit > 0)) return out;
  const hasPo = L.items.some(x => x.po), possible = 2 + (L.hasBy ? 1 : 0) + (hasPo ? 1 : 0);
  for (const g of groupBy(L.items.filter(x => x.amount < limit && !skip.has(x.i)), x => x.vkey).values()) {
    g.sort((a, b) => a.date - b.date || a.i - b.i);
    for (let a = 0; a < g.length;) {
      let b = a; while (b + 1 < g.length && g[b + 1].date - g[a].date <= days) b++;
      const items = g.slice(a, b + 1), sum = items.reduce((s, x) => s + x.amount, 0);
      if (items.length >= 2 && sum >= limit && Math.max(...items.map(x => x.amount)) >= limit / 2) {
        const nums = items.map(x => longestNumber(x.id)).filter(Boolean).map(Number).sort((x, y) => x - y), signs = [];
        if (items.every(x => x.date === items[0].date)) signs.push('same day');
        if (nums.length === items.length && nums.at(-1) - nums[0] <= items.length && new Set(nums).size === nums.length) signs.push('numbers in a row');
        if (L.hasBy && items[0].by && items.every(x => x.by === items[0].by)) signs.push('one person');
        if (hasPo && items.every(x => !x.po)) signs.push('no PO');
        out.push({ id: 'split:' + items.map(x => x.i).join('-'), items, sum, signs, strong: signs.length >= Math.min(3, possible) }); a = b + 1;
      } else a++;
    }
  }
  return out.sort((a, b) => b.signs.length - a.signs.length || b.sum - a.sum);
}
/** For each group (a person or a vendor), is an unusual share of its items in the set? Chance is adjusted for the number of groups looked at. */
function unusual(items, keyOf, inSet, { min = 3, alpha = .01 } = {}) {
  const groups = [...groupBy(items.filter(x => keyOf(x)), keyOf)], all = items.length, hit = items.filter(inSet).length, out = [];
  for (const [name, g] of groups) {
    const k = g.filter(inSet).length, n = g.length, rest = all - n; if (k < min || !rest) continue;
    const p = (hit - k) / rest, chance = Math.min(1, binomTail(k, n, p) * groups.length);
    if (chance < alpha) out.push({ name, k, n, share: k / n, others: p, chance, items: g.filter(inSet) });
  }
  return out.sort((a, b) => a.chance - b.chance);
}
/** Invoices just under the limit, and who has more of them than everyone else does. */
export function nearLimit(L, { limit, band = .05 }) {
  if (!(limit > 0)) return null;
  const lo = limit * (1 - band), under = (x) => x.amount >= lo && x.amount < limit, around = L.items.filter(x => x.amount >= limit / 2 && x.amount < limit * 1.5);
  const below = L.items.filter(under), above = L.items.filter(x => x.amount >= limit && x.amount < limit * (1 + band));
  return { limit, band, below, above, people: L.hasBy ? unusual(around, x => x.by, under) : [], vendors: unusual(around, x => x.vkey, under).map(v => ({ ...v, name: v.items[0].vendor })) };
}

// ---- patterns ----
const lead2 = (cents) => { let v = cents; while (v >= 100) v = Math.floor(v / 10); return v; };
export function benford(L, { min = 10 } = {}) {
  const items = L.items.filter(x => x.amount >= min), n = items.length, two = Array.from({ length: 100 }, () => []);
  for (const x of items) two[lead2(x.cents)].push(x);
  const stat = (cells) => { let chi = 0, mad = 0; const rows = cells.map(({ d, e, list }) => { const o = list.length / n, z = n ? Math.max(0, Math.abs(o - e) - 1 / (2 * n)) / Math.sqrt(e * (1 - e) / n) : 0; chi += n ? (list.length - n * e) ** 2 / (n * e) : 0; mad += Math.abs(o - e) / cells.length; return { d, count: list.length, expected: n * e, share: o, e, z: o >= e ? z : -z, list }; }); return { rows, chi, mad, p: chiTail(chi, cells.length - 1) }; };
  const first = stat(Array.from({ length: 9 }, (_, k) => ({ d: k + 1, e: Math.log10(1 + 1 / (k + 1)), list: two.slice((k + 1) * 10, (k + 2) * 10).flat() })));
  const pair = stat(Array.from({ length: 90 }, (_, k) => ({ d: k + 10, e: Math.log10(1 + 1 / (k + 10)), list: two[k + 10] })));
  // a spike: far more than expected, by a margin that 90 looks would not produce by chance
  const spikes = pair.rows.filter(r => r.z > 3.3 && r.count - r.expected >= 5).sort((a, b) => b.z - a.z).map(r => ({ ...r, excess: r.count - r.expected, vendors: [...groupBy(r.list, x => x.vkey)].map(([, g]) => ({ name: g[0].vendor, count: g.length })).sort((a, b) => b.count - a.count).slice(0, 3), people: [...groupBy(r.list.filter(x => x.by), x => x.by)].map(([name, g]) => ({ name, count: g.length })).sort((a, b) => b.count - a.count).slice(0, 3) }));
  return { n, first, pair, spikes, fit: n < 300 ? 'few' : first.mad <= .006 ? 'close' : first.mad <= .012 ? 'ok' : first.mad <= .015 ? 'loose' : 'off' };
}
export function round(L, { unit = 1000 } = {}) {
  const is = (x) => x.cents >= unit * 100 && x.cents % (unit * 100) === 0, items = L.items.filter(is);
  return { unit, items, total: items.reduce((a, x) => a + x.amount, 0), vendors: unusual(L.items.filter(x => x.amount >= unit), x => x.vkey, is).map(v => ({ ...v, name: v.items[0].vendor })) };
}
export const weekday = (d) => ((d + 4) % 7 + 7) % 7; // 0 = Sunday
export function weekend(L) {
  const is = (x) => [0, 6].includes(weekday(x.date)), items = L.items.filter(is);
  return { items, total: items.reduce((a, x) => a + x.amount, 0), people: L.hasBy ? unusual(L.items, x => x.by, is) : [] };
}
/** Amounts far above what that vendor normally bills. */
export function outliers(L, { cut = 3.5, minCount = 8 } = {}) {
  const out = [];
  for (const g of groupBy(L.items, x => x.vkey).values()) {
    if (g.length < minCount) continue;
    const lg = g.map(x => Math.log(x.amount)), med = median(lg), mad = median(lg.map(v => Math.abs(v - med))), typical = Math.exp(med);
    for (const x of g) {
      const times = x.amount / typical, z = mad > 0 ? .6745 * (Math.log(x.amount) - med) / mad : (times >= 5 ? Infinity : 0);
      if (z > cut && times >= 3) out.push({ id: 'out:' + x.i, item: x, typical, times, z, count: g.length });
    }
  }
  return out.sort((a, b) => b.item.amount - a.item.amount);
}

// ---- audit sample (monetary unit sampling) ----
export const EXPANSION = { 0.99: 1.9, 0.95: 1.6, 0.9: 1.5, 0.85: 1.4, 0.8: 1.3, 0.75: 1.25, 0.7: 1.2 };
export function plan(L, { conf = .95, tolerable, expected = 0 }) {
  const book = L.total, f = factor(conf), room = tolerable - expected * (EXPANSION[conf] ?? 1.6);
  if (!(tolerable > 0)) return { error: 'Enter the largest misstatement you could accept.' };
  if (room <= 0) return { error: 'The expected misstatement is too close to the amount you could accept. No sample is large enough.' };
  const interval = room / f, n = Math.ceil(book / interval);
  return { conf, tolerable, expected, book, factor: f, interval, n };
}
export function rng(seed) { let s = 0; for (const ch of String(seed)) s = Math.imul(s ^ ch.charCodeAt(0), 2654435761) >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Every item at or over the interval is checked. The rest are picked every `interval` dollars from a random start. */
export function select(L, P, start) {
  const key = L.items.filter(x => x.amount >= P.interval), rest = L.items.filter(x => x.amount < P.interval), picks = [];
  let cum = 0, next = start * P.interval;
  for (const x of rest) { cum += x.amount; if (cum > next) { picks.push(x); next += P.interval; } }
  return { key, picks, restTotal: cum, count: key.length + picks.length };
}
/** What the errors found mean for the whole ledger. `audited` maps an item's i to the amount it should have been. Overstatements only. */
export function evaluate(P, sel, audited) {
  const err = (x) => audited.has(x.i) ? x.amount - audited.get(x.i) : 0;
  const keyErr = sel.key.reduce((a, x) => a + Math.max(0, err(x)), 0), taints = sel.picks.map(x => Math.max(0, err(x)) / x.amount).filter(t => t > 0).sort((a, b) => b - a);
  const projected = taints.reduce((a, t) => a + t * P.interval, 0), basic = P.factor * P.interval;
  let allowance = 0, prev = P.factor; taints.forEach((t, k) => { const f = factor(P.conf, k + 1); allowance += t * P.interval * (f - prev - 1); prev = f; });
  const under = [...sel.key, ...sel.picks].reduce((a, x) => a + Math.max(0, -err(x)), 0), upper = keyErr + projected + basic + allowance;
  return { errors: taints.length + sel.key.filter(x => err(x) > 0).length, keyErr, projected, basic, allowance, likely: keyErr + projected, upper, under, ok: upper <= P.tolerable };
}

/** Everything at once, with one line per finding for the summary. */
export function run(L, { limit = 0, days = 14, splitDays = 3, unit = 1000 } = {}) {
  const dup = duplicates(L, { days }), skip = new Set(dup.filter(g => g.kind === 'same').flatMap(g => g.items.slice(1).map(x => x.i)));
  return { dup, splits: splits(L, { limit, days: splitDays, skip }), near: nearLimit(L, { limit }), benford: benford(L), round: round(L, { unit }), weekend: weekend(L), outliers: outliers(L) };
}
