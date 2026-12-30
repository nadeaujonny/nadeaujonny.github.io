// Freelance Ledger core: dates, durations, invoices, income, rates, tax set-aside, CSV.
// Pure functions only (no DOM), so they can be tested in Node.

const DAY = 86400000;

// ---------- dates ----------
export function iso(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}
export function fromIso(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function addDays(s, n) { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); }
export function daysBetween(a, b) { return Math.round((fromIso(b) - fromIso(a)) / DAY); }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Parse many date formats to YYYY-MM-DD. order: 'mdy' | 'dmy' for slash dates.
export function parseDate(s, order = 'mdy') {
  if (s == null) return null;
  const t = String(s).trim();
  if (!t) return null;
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    let a = +m[1], b = +m[2], y = +m[3];
    if (y < 100) y += y < 70 ? 2000 : 1900;
    if (order === 'dmy') [a, b] = [b, a];
    return valid(y, a, b);
  }
  m = t.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i);
  if (m && MONTHS.includes(m[1].toLowerCase())) return valid(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  m = t.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/i);
  if (m && MONTHS.includes(m[2].toLowerCase())) return valid(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  return null;
}
function valid(y, mo, d) {
  if (!(y > 1900 && y < 3000 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getMonth() !== mo - 1) return null;
  return iso(dt);
}

// Look at a column of slash dates and decide month/day order.
export function guessDateOrder(values) {
  let dmy = 0, mdy = 0;
  for (const v of values) {
    const m = String(v || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
    if (!m) continue;
    if (+m[1] > 12) dmy++;
    if (+m[2] > 12) mdy++;
  }
  return dmy > mdy ? 'dmy' : 'mdy';
}

// "1:30:00", "1:30", "1.5", "90m", "1h 30m", "1h30" -> hours
export function parseDuration(s) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  if (s == null) return NaN;
  const t = String(s).trim().toLowerCase();
  if (!t) return NaN;
  let m = t.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (m) return +m[1] + (+m[2]) / 60 + (m[3] ? +m[3] / 3600 : 0);
  // Minutes need a unit unless hours came first ("1h30"); a bare "90" is a number of hours, read below.
  m = t.match(/^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+(?:\.\d+)?)\s*(m(?:ins?|inutes?)?)?)?$/);
  if (m && (m[1] || (m[2] && m[3]))) return (+(m[1] || 0)) + (+(m[2] || 0)) / 60;
  const v = parseNumber(t);
  return v;
}

export function parseNumber(s) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  if (s == null) return NaN;
  let t = String(s).trim().replace(/[$€£¥\s]|USD|EUR|GBP|CAD|AUD/gi, '');
  if (t === '') return NaN;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (t.startsWith('-')) { neg = !neg; t = t.slice(1); }
  if (t.endsWith('-')) { neg = !neg; t = t.slice(0, -1); }
  // 1.234,56 (European) vs 1,234.56
  // A single "1.250" stays a decimal (the app itself writes hours like 0.417); dots count as thousands
  // only with two or more groups (1.234.567) or with a decimal comma after them (1.250,00).
  if (/^\d{1,3}(\.\d{3}){2,}(,\d+)?$/.test(t) || /^\d{1,3}(\.\d{3})+,\d+$/.test(t) || /^\d+,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  if (!/^\d*\.?\d+$/.test(t) && !/^\d+\.$/.test(t)) return NaN;
  const v = parseFloat(t);
  return neg ? -v : v;
}

// ---------- periods ----------
export function periodRange(kind, today, year) {
  const t = fromIso(today);
  if (kind === 'ytd') return { from: `${t.getFullYear()}-01-01`, to: today, label: `${t.getFullYear()} so far` };
  if (kind === 'year') return { from: `${year}-01-01`, to: `${year}-12-31`, label: String(year) };
  if (kind === '12m') { const f = new Date(t.getFullYear(), t.getMonth() - 11, 1); return { from: iso(f), to: today, label: 'Last 12 months' }; }
  if (kind === 'quarter') { const q = Math.floor(t.getMonth() / 3); return { from: iso(new Date(t.getFullYear(), q * 3, 1)), to: today, label: `Q${q + 1} ${t.getFullYear()}` }; }
  if (kind === 'month') return { from: iso(new Date(t.getFullYear(), t.getMonth(), 1)), to: today, label: 'This month' };
  return { from: '0000-01-01', to: '9999-12-31', label: 'All time' };
}
export const inRange = (d, r) => d >= r.from && d <= r.to;
// The same dates one year earlier (Feb 29 becomes Feb 28). Null for 'All time'.
export function yearEarlier(r) {
  if (!r || r.from <= '0000-12-31' || r.to >= '9999-01-01') return null;
  const back = (d) => { const y = +d.slice(0, 4) - 1; const md = d.slice(5) === '02-29' ? '02-28' : d.slice(5); return `${y}-${md}`; };
  return { from: back(r.from), to: back(r.to), label: 'same dates last year' };
}

export function monthsBetween(from, to) {
  const out = [];
  let d = new Date(+from.slice(0, 4), +from.slice(5, 7) - 1, 1);
  const e = new Date(+to.slice(0, 4), +to.slice(5, 7) - 1, 1);
  while (d <= e && out.length < 240) { out.push(iso(d).slice(0, 7)); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); }
  return out;
}

// ---------- invoices ----------
const num = (x) => { const v = Number(x); return Number.isFinite(v) ? v : 0; };
const r2 = (x) => Math.round(x * 100) / 100;

export function invoiceAmount(inv) {
  // A late fee is added after discount and sales tax, not taxed itself.
  const line = (it) => num(it.qty) * num(it.rate);
  const sub = (inv.items || []).filter(it => !it.lateFee).reduce((s, it) => s + line(it), 0);
  const fees = (inv.items || []).filter(it => it.lateFee).reduce((s, it) => s + line(it), 0);
  const disc = num(inv.discount);
  const taxPct = num(inv.salesTaxPct);
  const afterDisc = Math.max(0, sub - disc);
  return r2(afterDisc + afterDisc * taxPct / 100 + fees);
}

export function paidOn(invId, payments) {
  return payments.filter(p => p.invoiceId === invId).reduce((s, p) => s + num(p.amount), 0);
}

export function invoiceStatus(inv, payments, today) {
  const amount = invoiceAmount(inv);
  const paid = r2(paidOn(inv.id, payments));
  const balance = r2(amount - paid);
  let status;
  if (inv.status === 'void') status = 'void';
  else if (inv.status === 'draft') status = 'draft';
  else if (balance <= 0.005) status = 'paid';
  else if (inv.dueDate && inv.dueDate < today) status = 'overdue';
  else if (paid > 0) status = 'partial';
  else status = 'open';
  const daysLate = status === 'overdue' ? daysBetween(inv.dueDate, today) : 0;
  const lastPay = payments.filter(p => p.invoiceId === inv.id).map(p => p.date).sort().at(-1) || null;
  return { amount, paid, balance: status === 'void' ? 0 : balance, status, daysLate, paidDate: status === 'paid' ? lastPay : null };
}

export function aging(invoices, payments, today) {
  const b = { current: 0, d30: 0, d60: 0, d90: 0, d90p: 0 };
  const list = [];
  for (const inv of invoices) {
    const s = invoiceStatus(inv, payments, today);
    if (!['open', 'partial', 'overdue'].includes(s.status) || s.balance <= 0) continue;
    const late = inv.dueDate ? daysBetween(inv.dueDate, today) : 0;
    const k = late <= 0 ? 'current' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : late <= 90 ? 'd90' : 'd90p';
    b[k] += s.balance;
    list.push({ inv, ...s, late, bucket: k });
  }
  list.sort((a, c) => c.late - a.late);
  const total = Object.values(b).reduce((s, v) => s + v, 0);
  return { buckets: b, total: r2(total), overdue: r2(total - b.current), list };
}

// Average days from issue to full payment, for paid invoices.
export function daysToPay(invoices, payments, today) {
  const ds = [];
  for (const inv of invoices) {
    const s = invoiceStatus(inv, payments, today);
    if (s.status === 'paid' && s.paidDate && inv.issueDate) ds.push(daysBetween(inv.issueDate, s.paidDate));
  }
  return ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : null;
}

// When unpaid invoices are likely to come in: each client's own average days to pay (from at least
// two paid invoices) after the issue date, or the due date otherwise. Anything already past that date
// counts as expected now. Returns totals for the next 30, 31-60 and later, plus each invoice's guess.
export function cashForecast(state, today) {
  const ag = aging(state.invoices, state.payments, today);
  const per = new Map();
  for (const c of state.clients) {
    const inv = state.invoices.filter(i => i.clientId === c.id);
    const paid = inv.filter(i => invoiceStatus(i, state.payments, today).status === 'paid').length;
    if (paid >= 2) per.set(c.id, daysToPay(inv, state.payments, today));
  }
  const out = { d30: 0, d60: 0, later: 0, list: [] };
  for (const x of ag.list) {
    const avg = per.get(x.inv.clientId);
    let when = avg != null && x.inv.issueDate ? addDays(x.inv.issueDate, Math.round(avg)) : (x.inv.dueDate || today);
    if (when < today) when = today;
    const d = daysBetween(today, when);
    if (d <= 30) out.d30 += x.balance; else if (d <= 60) out.d60 += x.balance; else out.later += x.balance;
    out.list.push({ inv: x.inv, balance: x.balance, when, byHistory: avg != null });
  }
  for (const k of ['d30', 'd60', 'later']) out[k] = r2(out[k]);
  out.list.sort((a, b) => a.when.localeCompare(b.when));
  return out;
}

export function nextInvoiceNumber(invoices, prefix = 'INV-') {
  let max = 0;
  for (const i of invoices) {
    const m = String(i.number || '').match(/(\d+)\s*$/);
    if (m) max = Math.max(max, +m[1]);
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

// ---------- time ----------
export function entryRate(e, clients) {
  if (e.rate != null && e.rate !== '') return num(e.rate);
  const c = clients.find(c => c.id === e.clientId);
  return c ? num(c.rate) : 0;
}
export function entryValue(e, clients) { return e.billable === false ? 0 : r2(num(e.hours) * entryRate(e, clients)); }

export function unbilled(state, clientId) {
  const noInv = new Set(state.clients.filter(c => c.noInvoices || c.prepaid).map(c => c.id));
  return state.time.filter(e => e.billable !== false && !e.invoiceId && e.clientId && !noInv.has(e.clientId) && (!clientId || e.clientId === clientId));
}

// Build an invoice from unbilled time for one client. Returns {invoice, entryIds}.
// Payment terms in days: the client's own (0 means due on receipt), else the default, else 14.
export function termsFor(client, settings = {}) {
  const set = (v) => v != null && v !== '' && Number.isFinite(+v) && +v >= 0;
  if (set(client?.terms)) return +client.terms;
  if (set(settings.terms)) return +settings.terms;
  return 14;
}

export function invoiceFromTime(state, clientId, opts) {
  const entries = unbilled(state, clientId).filter(e => (!opts.from || e.date >= opts.from) && (!opts.to || e.date <= opts.to) && (!opts.ids || opts.ids.includes(e.id)))
    .sort((a, b) => a.date.localeCompare(b.date));
  const client = state.clients.find(c => c.id === clientId);
  // Optional billing increment: each entry rounds up to the next N minutes before it is totalled.
  const step = Math.max(0, num(opts.roundTo));
  // Hours are stored to 3 decimals (10 min = 0.167 h), so round to the nearest tenth of a minute before stepping up.
  const hrs = (e) => step > 0 ? Math.ceil(Math.round(num(e.hours) * 600) / 10 / step - 1e-9) * step / 60 : num(e.hours);
  let items;
  if (opts.group === 'project') {
    // One line per project and rate, oldest project first.
    const by = new Map();
    for (const e of entries) {
      const pj = String(e.project || '').trim(), r = entryRate(e, state.clients), k = pj.toLowerCase() + '\u0000' + r;
      if (!by.has(k)) by.set(k, { pj, rate: r, hours: 0, from: e.date, to: e.date });
      const g = by.get(k); g.hours += hrs(e); g.to = e.date;
    }
    items = [...by.values()].map(g => ({ desc: `${g.pj || 'Other work'}: ${g.from === g.to ? g.from : `${g.from} to ${g.to}`}`, qty: Math.round(g.hours * 100) / 100, rate: g.rate }));
  } else if (opts.group === 'rate') {
    const byRate = new Map();
    for (const e of entries) { const r = entryRate(e, state.clients); byRate.set(r, (byRate.get(r) || 0) + hrs(e)); }
    items = [...byRate].map(([rate, hours]) => ({ desc: `Hours ${entries[0]?.date || ''} to ${entries.at(-1)?.date || ''}`, qty: Math.round(hours * 100) / 100, rate }));
  } else {
    items = entries.map(e => ({ desc: `${e.date}${e.project ? ' – ' + String(e.project).trim() : ''}${e.note ? ' – ' + e.note : ''}`, qty: Math.round(hrs(e) * 10000) / 10000, rate: entryRate(e, state.clients) }));
  }
  const terms = termsFor(client, state.settings);
  const invoice = {
    id: opts.id, number: opts.number || nextInvoiceNumber(state.invoices), clientId,
    issueDate: opts.today, dueDate: addDays(opts.today, terms), items, status: 'sent', note: '',
  };
  return { invoice, entryIds: entries.map(e => e.id) };
}

// Project names used so far for a client (or all clients), most recent first.
export function projectNames(time, clientId = '') {
  const seen = new Map();
  for (const e of time) { const p = String(e.project || '').trim(); if (!p || (clientId && e.clientId !== clientId)) continue; if (!seen.has(p.toLowerCase()) || seen.get(p.toLowerCase()).date < e.date) seen.set(p.toLowerCase(), { name: p, date: e.date }); }
  return [...seen.values()].sort((a, b) => b.date.localeCompare(a.date)).map(x => x.name);
}

// ---------- income & rates ----------
export function incomeSummary(state, range) {
  const pay = state.payments.filter(p => inRange(p.date, range));
  const gross = pay.reduce((s, p) => s + num(p.amount), 0);
  const fees = pay.reduce((s, p) => s + num(p.fee), 0);
  const exp = state.expenses.filter(e => inRange(e.date, range)).reduce((s, e) => s + num(e.amount), 0);
  const time = state.time.filter(e => inRange(e.date, range));
  const hours = time.reduce((s, e) => s + num(e.hours), 0);
  const billableHours = time.filter(e => e.billable !== false).reduce((s, e) => s + num(e.hours), 0);
  const invoiced = state.invoices.filter(i => i.status !== 'void' && i.status !== 'draft' && inRange(i.issueDate, range)).reduce((s, i) => s + invoiceAmount(i), 0);
  const net = gross - fees;
  return {
    gross: r2(gross), fees: r2(fees), net: r2(net), expenses: r2(exp), profit: r2(net - exp),
    hours, billableHours, invoiced: r2(invoiced),
    effectiveRate: hours > 0 ? net / hours : null,
    billableShare: hours > 0 ? billableHours / hours : null,
  };
}

export function monthly(state, range, today) {
  const to = range.to > today ? today : range.to;
  let from = range.from;
  if (from === '0000-01-01') {
    const dates = [...state.payments.map(p => p.date), ...state.time.map(t => t.date), ...state.expenses.map(e => e.date)].sort();
    from = dates[0] || today;
  }
  const keys = monthsBetween(from, to);
  const rows = new Map(keys.map(k => [k, { month: k, gross: 0, fees: 0, net: 0, expenses: 0, hours: 0 }]));
  for (const p of state.payments) { const r = rows.get(p.date.slice(0, 7)); if (r && inRange(p.date, range)) { r.gross += num(p.amount); r.fees += num(p.fee); r.net += num(p.amount) - num(p.fee); } }
  for (const e of state.expenses) { const r = rows.get(e.date.slice(0, 7)); if (r && inRange(e.date, range)) r.expenses += num(e.amount); }
  for (const t of state.time) { const r = rows.get(t.date.slice(0, 7)); if (r && inRange(t.date, range)) r.hours += num(t.hours); }
  return [...rows.values()];
}

export function byClient(state, range) {
  const m = new Map(state.clients.map(c => [c.id, { client: c, gross: 0, fees: 0, net: 0, hours: 0, billable: 0, unpaid: 0 }]));
  const get = (id) => { if (!m.has(id)) m.set(id, { client: { id, name: id ? 'Unknown client' : 'Admin and other unbilled time' }, gross: 0, fees: 0, net: 0, hours: 0, billable: 0, unpaid: 0 }); return m.get(id); };
  for (const p of state.payments) if (inRange(p.date, range)) { const r = get(p.clientId || ''); r.gross += num(p.amount); r.fees += num(p.fee); r.net += num(p.amount) - num(p.fee); }
  for (const t of state.time) if (inRange(t.date, range)) { const r = get(t.clientId || ''); r.hours += num(t.hours); if (t.billable !== false) r.billable += num(t.hours); }
  const out = [...m.values()].filter(r => r.gross || r.hours).map(r => ({ ...r, rate: r.hours > 0 ? r.net / r.hours : null }));
  const total = out.reduce((s, r) => s + r.net, 0);
  for (const r of out) r.share = total > 0 ? r.net / total : 0;
  return out.sort((a, b) => b.net - a.net);
}

// ---------- tax set-aside ----------
// US estimated-tax periods for a calendar year (IRS Form 1040-ES): income received in each window, and the usual due date.
export function usQuarters(year) {
  return [
    { label: 'Jan 1 – Mar 31', from: `${year}-01-01`, to: `${year}-03-31`, due: `${year}-04-15` },
    { label: 'Apr 1 – May 31', from: `${year}-04-01`, to: `${year}-05-31`, due: `${year}-06-15` },
    { label: 'Jun 1 – Aug 31', from: `${year}-06-01`, to: `${year}-08-31`, due: `${year}-09-15` },
    { label: 'Sep 1 – Dec 31', from: `${year}-09-01`, to: `${year}-12-31`, due: `${year + 1}-01-15` },
  ];
}

// IRS standard mileage rate for business driving, by the date of the trip. 2026 changed partway through the year.
const MILE_RATES = [['2027-01-01', 0.765], ['2026-07-01', 0.76], ['2026-01-01', 0.725], ['2025-01-01', 0.70], ['2024-01-01', 0.67]];
export function irsMileRate(date) { const r = MILE_RATES.find(([from]) => String(date) >= from); return r && String(date) < '2028-01-01' ? r[1] : null; }

// The most pay that Social Security tax applies to, by year (SSA)
const SS_BASE = { 2025: 176100, 2026: 184500, 2027: 192300 };

// Rough set-aside. mode 'flat': profit × pct. mode 'us': self-employment tax (15.3% on 92.35% of profit, with the
// Social Security part stopping at the year's wage base) plus income tax at the user's chosen rate on profit less
// half the SE tax. Ignores the extra 0.9% Medicare tax on high earners, deductions, credits and state rules on purpose: it is a savings guide, not a tax calculation.
export function taxSetAside(profit, settings, year) {
  const p = Math.max(0, num(profit));
  if (settings.taxMode === 'us') {
    const base = p * 0.9235, se = Math.min(base, SS_BASE[year] ?? Infinity) * 0.124 + base * 0.029;
    const income = Math.max(0, p - se / 2) * num(settings.incomeTaxPct) / 100;
    const state = p * num(settings.stateTaxPct) / 100;
    const total = se + income + state;
    return { total: r2(total), se: r2(se), income: r2(income), state: r2(state), rate: p > 0 ? total / p : 0 };
  }
  const total = p * num(settings.taxPct) / 100;
  return { total: r2(total), rate: num(settings.taxPct) / 100 };
}

export function taxByQuarter(state, year, today) {
  // Each payment counts toward one quarter: the one whose due date is the next on or after it
  // (so a payment on Apr 10 is for the April 15 deadline, not also for the June one).
  const qs = usQuarters(year);
  return qs.map((q, k) => {
    const s = incomeSummary(state, q);
    const t = taxSetAside(s.profit, state.settings, year);
    const after = k === 0 ? usQuarters(year - 1)[3].due : qs[k - 1].due;
    const paid = (state.taxPayments || []).filter(x => x.date > after && x.date <= q.due).reduce((a, x) => a + num(x.amount), 0);
    return { ...q, profit: s.profit, setAside: t.total, paid: r2(paid), past: q.due < today, current: today >= q.from && today <= q.to };
  });
}

// ---------- CSV ----------
export function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const sample = text.slice(0, 2000);
  const delim = [',', ';', '\t'].map(d => [d, sample.split(d).length - 1]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"' && field === '') q = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(f => f.trim() !== '')) rows.push(row);
  return rows;
}

export function toCSV(rows) {
  return rows.map(r => r.map(v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}

export const TIME_FIELDS = {
  date: ['date', 'start date', 'startdate', 'day', 'spent date', 'start'],
  client: ['client', 'customer', 'client name', 'student', 'company'],
  project: ['project', 'project name', 'job'],
  hours: ['hours', 'duration (decimal)', 'duration (h)', 'time (decimal)', 'decimal duration', 'duration', 'time', 'quantity'],
  rate: ['billable rate', 'rate', 'hourly rate', 'billable rate (usd)'],
  note: ['description', 'notes', 'note', 'task', 'details', 'memo'],
  billable: ['billable', 'billable?'],
};
export const PAY_FIELDS = {
  date: ['date', 'created (utc)', 'created', 'payment date', 'paid date', 'transaction date', 'date paid'],
  client: ['client', 'customer', 'name', 'from', 'payer', 'customer description', 'customer name', 'description'],
  amount: ['gross', 'amount', 'total', 'payment', 'amount paid', 'gross amount'],
  fee: ['fee', 'fees', 'processing fee', 'platform fee', 'service fee'],
  invoice: ['invoice', 'invoice #', 'invoice number', 'reference'],
  note: ['note', 'memo', 'notes', 'subject', 'item title', 'type'],
};

export function guessMapping(header, fields) {
  const h = header.map(x => String(x).trim().toLowerCase());
  const map = {};
  const used = new Set();
  for (const [key, names] of Object.entries(fields)) {
    let idx = -1;
    for (const n of names) { idx = h.findIndex((x, i) => !used.has(i) && x === n); if (idx >= 0) break; }
    if (idx < 0) for (const n of names) { idx = h.findIndex((x, i) => !used.has(i) && x.includes(n)); if (idx >= 0) break; }
    if (idx >= 0) { map[key] = idx; used.add(idx); }
  }
  return map;
}

function truthy(v) {
  const t = String(v ?? '').trim().toLowerCase();
  if (t === '') return null;
  return ['yes', 'y', 'true', '1', 'billable'].includes(t) ? true : ['no', 'n', 'false', '0', 'non-billable', 'nonbillable'].includes(t) ? false : null;
}

// Rows -> records with clientName; caller resolves clients. Returns {records, problems}
export function timeFromCSV(rows, map) {
  const order = guessDateOrder(rows.map(r => r[map.date]));
  const records = [], problems = [];
  rows.forEach((r, k) => {
    const g = (f) => map[f] != null ? String(r[map[f]] ?? '').trim() : '';
    const date = parseDate(g('date'), order);
    const hours = parseDuration(g('hours'));
    if (!date) { problems.push(`Row ${k + 2}: date "${g('date')}" not understood`); return; }
    if (!(hours > 0)) { problems.push(`Row ${k + 2}: hours "${g('hours')}" not understood`); return; }
    const rate = parseNumber(g('rate'));
    const b = truthy(g('billable'));
    const note = [g('project'), g('note')].filter(Boolean).join(' – ');
    records.push({ date, hours: Math.round(hours * 1000) / 1000, clientName: g('client') || g('project') || '', rate: Number.isNaN(rate) ? null : rate, note, billable: b == null ? true : b });
  });
  return { records, problems };
}

export function paymentsFromCSV(rows, map) {
  const order = guessDateOrder(rows.map(r => r[map.date]));
  const records = [], problems = [];
  rows.forEach((r, k) => {
    const g = (f) => map[f] != null ? String(r[map[f]] ?? '').trim() : '';
    const date = parseDate(g('date'), order);
    const amount = parseNumber(g('amount'));
    let fee = parseNumber(g('fee'));
    if (!date) { problems.push(`Row ${k + 2}: date "${g('date')}" not understood`); return; }
    if (Number.isNaN(amount)) { problems.push(`Row ${k + 2}: amount "${g('amount')}" not understood`); return; }
    if (amount <= 0) { problems.push(`Row ${k + 2}: skipped ${amount < 0 ? 'refund or payout' : 'zero amount'}`); return; }
    if (Number.isNaN(fee)) fee = 0;
    records.push({ date, amount, fee: Math.abs(fee), clientName: g('client'), invoiceNumber: g('invoice'), note: g('note') });
  });
  return { records, problems };
}

// Skip rows that look identical to existing ones (same date, client, amount/hours, note).
// Skip rows already saved. Counted, so two identical sessions on one day in a file both come in,
// and importing the same file again adds nothing.
export function dedupe(existing, incoming, keyFn) {
  const have = new Map();
  for (const r of existing) { const k = keyFn(r); have.set(k, (have.get(k) || 0) + 1); }
  const out = [];
  let dupes = 0;
  for (const r of incoming) { const k = keyFn(r); const n = have.get(k) || 0; if (n > 0) { dupes++; have.set(k, n - 1); } else out.push(r); }
  return { records: out, dupes };
}

export function normalizeState(s) {
  if (!s || typeof s !== 'object') throw new Error('Not a Freelance Ledger file');
  const st = {
    version: 1,
    settings: { currency: 'USD', taxMode: 'flat', taxPct: 25, incomeTaxPct: 12, stateTaxPct: 0, terms: 14, period: 'ytd', businessName: '', businessDetails: '', invoicePrefix: 'INV-', weeklyGoal: 0, ...(s.settings || {}) },
    clients: Array.isArray(s.clients) ? s.clients : [],
    time: Array.isArray(s.time) ? s.time : [],
    invoices: Array.isArray(s.invoices) ? s.invoices : [],
    payments: Array.isArray(s.payments) ? s.payments : [],
    expenses: Array.isArray(s.expenses) ? s.expenses : [],
    taxPayments: Array.isArray(s.taxPayments) ? s.taxPayments : [],
  };
  if (s.timer && Number.isFinite(+s.timer.start)) st.timer = { start: +s.timer.start, clientId: s.timer.clientId || '', note: String(s.timer.note || '') };
  if (s.timerClient) st.timerClient = String(s.timerClient);
  for (const k of ['clients', 'time', 'invoices', 'payments', 'expenses', 'taxPayments']) {
    for (const x of st[k]) if (!x || !x.id) throw new Error(`A ${k} record has no id`);
  }
  for (const i of st.invoices) i.items = Array.isArray(i.items) ? i.items : [];
  return st;
}

// ---------- rate planner ----------
// Hourly rate needed to take home a yearly amount after tax set-aside, expenses and fees.
export function requiredRate({ takeHome, taxPct, expenses, weeksOff, hoursPerWeek, feePct }) {
  const t = Math.min(0.9, Math.max(0, num(taxPct) / 100));
  const f = Math.min(0.9, Math.max(0, num(feePct) / 100));
  const profitNeeded = num(takeHome) / (1 - t);
  const netNeeded = profitNeeded + Math.max(0, num(expenses));
  const grossNeeded = netNeeded / (1 - f);
  const weeks = Math.max(0, 52 - num(weeksOff));
  const hours = weeks * Math.max(0, num(hoursPerWeek));
  return { profitNeeded: r2(profitNeeded), grossNeeded: r2(grossNeeded), hours, rate: hours > 0 ? r2(grossNeeded / hours) : null };
}

// Plain reminder message for an unpaid invoice.
export function reminderText({ number, clientName, amount, dueDate, daysLate, businessName, money }) {
  const greet = clientName ? `Hi ${clientName},` : 'Hi,';
  const when = daysLate > 0 ? `was due on ${dueDate} (${daysLate} day${daysLate === 1 ? '' : 's'} ago)` : `is due on ${dueDate}`;
  return `${greet}\n\nI hope you're well. This is a friendly reminder that invoice ${number} for ${money(amount)} ${when}. ` +
    `If you've already sent it, thank you, and please ignore this note. If anything about the invoice needs a change, just let me know.\n\nThanks,\n${businessName || ''}`.trimEnd();
}

// A late fee as a share of the unpaid balance, rounded to cents. Whether one can be charged depends on the
// terms the client agreed to and local rules, so the app only ever adds one when asked.
export function lateFee(balance, pct) { return r2(Math.max(0, num(balance)) * Math.max(0, num(pct)) / 100); }
export function hasLateFee(inv) { return (inv.items || []).some(it => it.lateFee); }

// A short cover note to send with an invoice.
export function invoiceNoteText({ number, clientName, amount, dueDate, items = 0, businessName, payHow, money }) {
  const greet = clientName ? `Hi ${clientName},` : 'Hi,';
  return `${greet}\n\nAttached is invoice ${number} for ${money(amount)}${items ? ` (${items} item${items === 1 ? '' : 's'})` : ''}, due on ${dueDate}.` +
    `${payHow ? `\n\nYou can pay by: ${payHow}` : ''}\n\nThank you!\n${businessName || ''}`.trimEnd();
}

// Timer length in ms -> hours, rounded up to the nearest `step` minutes (step 1 = nearest whole minute).
export function timerHours(ms, step = 1) {
  const min = Math.max(0, ms) / 60000;
  const s = num(step) > 0 ? num(step) : 1;
  const m = s === 1 ? Math.max(1, Math.round(min)) : Math.max(s, Math.ceil(min / s - 1e-9) * s);
  return Math.round(m / 60 * 1000) / 1000;
}

// ---------- year summary ----------
export function yearsWithData(state) {
  const ys = new Set([...state.payments, ...state.expenses, ...state.time].map(x => String(x.date || '').slice(0, 4)).filter(y => /^\d{4}$/.test(y)));
  return [...ys].sort().reverse();
}
export function yearSummary(state, year) {
  const r = { from: `${year}-01-01`, to: `${year}-12-31` };
  const s = incomeSummary(state, r);
  const cats = new Map();
  for (const e of state.expenses) if (inRange(e.date, r)) cats.set(e.category || 'Other', (cats.get(e.category || 'Other') || 0) + num(e.amount));
  return { ...s, year: String(year), expensesByCat: [...cats].map(([c, v]) => [c, r2(v)]).sort((a, b) => b[1] - a[1]), clients: byClient(state, r) };
}

// ---------- client statement ----------
// Invoices (charges) and payments for one client in date order, with a running balance.
export function clientStatement(state, clientId, today) {
  const rows = [];
  for (const i of state.invoices) if (i.clientId === clientId && i.status !== 'void' && i.status !== 'draft') rows.push({ date: i.issueDate, kind: 'invoice', ref: i.number, charge: invoiceAmount(i), payment: 0 });
  for (const p of state.payments) if (p.invoiceId) {
    const inv = state.invoices.find(i => i.id === p.invoiceId);
    if (inv && inv.clientId === clientId && inv.status !== 'void' && inv.status !== 'draft') rows.push({ date: p.date, kind: 'payment', ref: inv.number, charge: 0, payment: num(p.amount) });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'invoice' ? -1 : 1));
  let bal = 0;
  for (const r of rows) { bal = r2(bal + r.charge - r.payment); r.balance = bal; }
  const ag = aging(state.invoices.filter(i => i.clientId === clientId), state.payments, today);
  return { rows, balance: bal, overdue: ag.overdue };
}

// Straight-line projection of this year's income after fees from the year so far.
export function yearPace(state, today) {
  const y = today.slice(0, 4);
  const s = incomeSummary(state, { from: `${y}-01-01`, to: today });
  const day = daysBetween(`${y}-01-01`, today) + 1;
  const len = daysBetween(`${y}-01-01`, `${+y + 1}-01-01`);
  return { soFar: s.net, projected: day >= 14 ? r2(s.net / day * len) : null, fractionOfYear: day / len };
}

// Monday of the week that holds `d` (ISO date).
export function weekStart(d) { const day = (fromIso(d).getDay() + 6) % 7; return addDays(d, -day); }

// Hours per client per day for one Monday-to-Sunday week.
export function weekGrid(time, clients, start, clientFilter = '') {
  const days = Array.from({ length: 7 }, (_, k) => addDays(start, k));
  const end = days[6];
  const byClient = new Map();
  for (const e of time) {
    if (e.date < start || e.date > end) continue;
    if (clientFilter && e.clientId !== clientFilter) continue;
    const id = e.clientId || '';
    if (!byClient.has(id)) byClient.set(id, { clientId: id, hours: Array(7).fill(0), billable: 0, value: 0 });
    const r = byClient.get(id);
    const h = +e.hours || 0;
    r.hours[daysBetween(start, e.date)] += h;
    if (e.billable !== false) { r.billable += h; r.value += entryValue(e, clients); }
  }
  const order = new Map(clients.map((c, k) => [c.id, k]));
  const rows = [...byClient.values()].map(r => ({ ...r, total: r.hours.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => (order.get(a.clientId) ?? 1e9) - (order.get(b.clientId) ?? 1e9));
  const dayTotals = days.map((_, k) => rows.reduce((a, r) => a + r.hours[k], 0));
  return { days, rows, dayTotals, total: dayTotals.reduce((a, b) => a + b, 0), billable: rows.reduce((a, r) => a + r.billable, 0), value: rows.reduce((a, r) => a + r.value, 0) };
}

// Entries to add when copying one week onto another (a tutor with the same sessions every week).
// Each copy keeps client, hours, rate, note and billable, moves to the same weekday, and is never marked invoiced.
// An entry is skipped when the target day already has one for that client with the same hours and note.
export function copyWeekEntries(time, fromStart, toStart, clientFilter = '') {
  const shift = daysBetween(fromStart, toStart);
  const fromEnd = addDays(fromStart, 6);
  const key = (e, date) => [date, e.clientId || '', num(e.hours), String(e.project || '').trim().toLowerCase(), String(e.note || '').trim().toLowerCase()].join('|');
  const have = new Set(time.map(e => key(e, e.date)));
  const out = [];
  for (const e of time) {
    if (e.date < fromStart || e.date > fromEnd) continue;
    if (clientFilter && e.clientId !== clientFilter) continue;
    const date = addDays(e.date, shift);
    const k = key(e, date);
    if (have.has(k)) continue;
    have.add(k);
    out.push({ date, clientId: e.clientId, hours: num(e.hours), rate: e.rate ?? null, ...(e.project ? { project: e.project } : {}), note: e.note || '', billable: e.billable !== false });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// Hours per day for the `weeks` weeks ending with the week of `today` (weeks start Monday), for a heat map.
export function dayHeat(time, today, weeks = 26, clientFilter = '') {
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  const hours = new Map();
  for (const e of time) if (e.date >= start && e.date <= today && (!clientFilter || e.clientId === clientFilter)) hours.set(e.date, (hours.get(e.date) || 0) + num(e.hours));
  const cols = [];
  for (let w = 0; w < weeks; w++) cols.push(Array.from({ length: 7 }, (_, d) => { const date = addDays(start, w * 7 + d); return { date, hours: date > today ? null : r2(hours.get(date) || 0) }; }));
  const vals = [...hours.values()];
  return { start, cols, max: vals.length ? Math.max(...vals) : 0 };
}

// ---------- monthly expenses ----------
// An expense marked monthly repeats on the same day each month (the 29th to 31st fall back to the month's last day).
// Returns the copies due up to today that are not logged yet, oldest first, at most 12 per series.
export function dueMonthlyExpenses(expenses, today) {
  const series = new Map();
  for (const e of expenses) {
    if (!e.date) continue;
    const k = [String(e.category || '').trim().toLowerCase(), String(e.note || '').trim().toLowerCase()].join('|');
    const sr = series.get(k) || { last: null, monthly: false, day: 0 };
    if (!sr.last || e.date > sr.last.date) sr.last = e;
    sr.day = Math.max(sr.day, +e.date.slice(8, 10));
    series.set(k, sr);
  }
  const out = [];
  for (const { last, day: seriesDay } of series.values()) {
    if (!last.monthly) continue;
    // The series' own day of the month, so a bill on the 31st goes back to the 31st after February.
    const day = +last.monthlyDay || seriesDay || +last.date.slice(8, 10);
    let ym = addMonths(last.date.slice(0, 7), 1), n = 0;
    while (n < 12) {
      const [y, m] = ym.split('-').map(Number);
      const dim = new Date(y, m, 0).getDate();
      const date = `${ym}-${String(Math.min(day, dim)).padStart(2, '0')}`;
      if (date > today) break;
      out.push({ date, category: last.category, amount: num(last.amount), note: last.note || '', monthly: true, monthlyDay: day });
      ym = addMonths(ym, 1); n++;
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- monthly retainers ----------
// A client can have a fixed monthly fee: retainerAmount, retainerLabel, retainerDay (1-28), retainerStart ('YYYY-MM').
// Months from the start (at most the last 12) whose invoice day has come and that have no retainer invoice yet.
export function dueRetainers(state, today) {
  const out = [];
  const cur = today.slice(0, 7);
  const earliest = addMonths(cur, -11);
  for (const c of state.clients) {
    if (c.archived || c.noInvoices || !(num(c.retainerAmount) > 0) || !/^\d{4}-\d{2}$/.test(c.retainerStart || '')) continue;
    const day = Math.min(28, Math.max(1, Math.round(num(c.retainerDay)) || 1));
    for (let m = c.retainerStart < earliest ? earliest : c.retainerStart; m <= cur; m = addMonths(m, 1)) {
      if (m === cur && num(today.slice(8)) < day) break;
      if (state.invoices.some(i => i.clientId === c.id && i.retainerMonth === m)) continue;
      out.push({ client: c, month: m, date: `${m}-${String(day).padStart(2, '0')}`, amount: r2(num(c.retainerAmount)) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.client.name.localeCompare(b.client.name));
}
export function addMonths(ym, n) { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; }
export function monthName(ym) { return fromIso(ym + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }

export function retainerInvoice(state, due, { id, number, today }) {
  const c = due.client;
  const issue = due.date > today ? today : due.date;
  const terms = termsFor(c, state.settings);
  return {
    id, number: number || nextInvoiceNumber(state.invoices), clientId: c.id, issueDate: issue, dueDate: addDays(issue, terms),
    items: [{ desc: `${c.retainerLabel || 'Monthly retainer'} – ${monthName(due.month)}`, qty: 1, rate: due.amount }],
    status: 'sent', note: '', retainerMonth: due.month,
  };
}

// ---------- prepaid packages ----------
// A prepaid client buys hours up front (a payment with packageHours). Billable time from the first purchase on
// draws the balance down; nothing is invoiced.
export function packageBalance(state, clientId) {
  const buys = state.payments.filter(p => p.clientId === clientId && num(p.packageHours) > 0).sort((a, b) => a.date.localeCompare(b.date));
  const bought = buys.reduce((t, p) => t + num(p.packageHours), 0);
  const since = buys[0]?.date || null;
  const used = since ? state.time.filter(e => e.clientId === clientId && e.billable !== false && !e.invoiceId && e.date >= since).reduce((t, e) => t + num(e.hours), 0) : 0;
  const paid = buys.reduce((t, p) => t + num(p.amount), 0);
  return { bought: r2(bought), used: r2(used), left: r2(bought - used), since, lastBuy: buys.at(-1) || null, ratePerHour: bought > 0 ? r2(paid / bought) : null };
}
// Sessions for one client between two dates (inclusive), oldest first, for a session log to send a parent or client.
export function sessionLog(state, clientId, from, to) {
  const rows = state.time.filter(e => e.clientId === clientId && (!from || e.date >= from) && (!to || e.date <= to))
    .slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)))
    .map(e => ({ date: e.date, hours: num(e.hours), note: e.note || '', billable: e.billable !== false }));
  return { rows, count: rows.length, hours: r2(rows.reduce((t, r) => t + r.hours, 0)) };
}
export function prepaidSummary(state) {
  return state.clients.filter(c => c.prepaid && !c.archived).map(c => ({ client: c, ...packageBalance(state, c.id) }));
}

// Where each expense category usually goes on the US Schedule C (Form 1040), as a hint for whoever
// prepares the return. Not tax advice; a preparer may put things elsewhere.
export const SCHEDULE_C = {
  'Advertising': 'Line 8, Advertising',
  'Mileage': 'Line 9, Car and truck expenses',
  'Fees': 'Line 10, Commissions and fees',
  'Equipment': 'Line 13 (depreciation) or 22, ask your preparer',
  'Software': 'Line 18, Office expense',
  'Rent or office': 'Line 20b, Rent of other business property',
  'Supplies': 'Line 22, Supplies',
  'Travel': 'Line 24a, Travel',
  'Phone & internet': 'Line 25, Utilities',
  'Education': 'Line 27a, Other expenses',
  'Other': 'Line 27a, Other expenses',
};
export const scheduleCLine = (cat) => SCHEDULE_C[cat] || 'Line 27a, Other expenses';

// What a rate rise of `pct` percent is worth at the last 12 months' billable hours (platform clients excluded,
// since the platform sets the rate): extra per year, or the hours a week you could drop for the same income.
export function raiseImpact(state, pct, today) {
  const r = periodRange('12m', today);
  const plat = new Set(state.clients.filter(c => c.noInvoices).map(c => c.id));
  const own = state.time.filter(e => inRange(e.date, r) && e.billable !== false && e.clientId && !plat.has(e.clientId));
  const value = own.reduce((t, e) => t + entryValue(e, state.clients), 0);
  const hours = own.reduce((t, e) => t + num(e.hours), 0);
  const p = Math.max(0, num(pct)) / 100;
  const weeks = Math.max(1, (daysBetween(r.from, r.to) + 1) / 7);
  return { value: r2(value), hours: r2(hours), extra: r2(value * p), hoursSavedPerWeek: Math.round(hours * (1 - 1 / (1 + p)) / weeks * 10) / 10 };
}
