// A 13-week cash forecast: what is in the bank, what is owed to you, what you owe, and what repeats.
// No page code in here, so the tests run it in Node.
import { findTable, money, date, isDayFirst, cents, total, norm, dayNo, fromDay, addDays, addMonths } from '../../business-tools/kit/kit.js';

export const WEEKS = 13;
export const monday = (iso) => fromDay(dayNo(iso) - (new Date(dayNo(iso) * 864e5).getUTCDay() + 6) % 7);
export const CADENCE = { weekly: 'Every week', biweekly: 'Every 2 weeks', semimonthly: 'Twice a month', monthly: 'Every month', quarterly: 'Every 3 months', once: 'Once' };
export const GROUPS = { payroll: 'Payroll', rent: 'Rent', loan: 'Loan payments', tax: 'Taxes', other: 'Other regular costs', income: 'Regular income' };

export function occurrences(item, from, to) {
  const out = []; if (!item.next || !item.amount) return out; let d = item.next; const anchor = +item.next.slice(8);
  const step = (i) => item.every === 'weekly' ? addDays(item.next, 7 * i) : item.every === 'biweekly' ? addDays(item.next, 14 * i) : item.every === 'monthly' ? addMonths(item.next, i, anchor) : item.every === 'quarterly' ? addMonths(item.next, 3 * i, anchor)
    : item.every === 'semimonthly' ? (i % 2 ? half(item.next, (i - 1) / 2) : addMonths(item.next, i / 2, anchor)) : i ? null : item.next;
  // go back far enough that a "next" date typed last month still lands on the right days
  let i = 0; if (item.every !== 'once') { while (step(i) && step(i) < from && i < 600) i++; }
  for (; i < 700; i++) { d = step(i); if (!d || d > to) break; if (d >= from) out.push(d); if (item.end && d > item.end) { out.pop(); break; } }
  return out;
}
function half(iso, m) { // the other pay date of a twice-a-month pair, about 15 days on
  const a = +iso.slice(8), base = addMonths(iso, m, a); if (a <= 15) { const e = addMonths(iso.slice(0, 8) + '01', m, 1); const last = +addDays(addMonths(e, 1, 1), -1).slice(8); return base.slice(0, 8) + String(Math.min(a + 15, last)).padStart(2, '0'); }
  return addMonths(iso.slice(0, 8) + String(a - 15).padStart(2, '0'), m + 1, a - 15);
}

// When an open invoice is likely to be paid.
export function expected(inv, plan, sc = {}) {
  if (inv.skip) return null; if (inv.on) return inv.on < plan.start ? plan.start : inv.on;
  const lateBy = (plan.late?.[key(inv.who)] ?? plan.lateDays ?? 0) + (sc.late || 0), late = dayNo(plan.start) - dayNo(inv.due);
  if (late > (plan.writeOff ?? 90)) return null; // very old invoices are not counted on
  const d = addDays(inv.due, lateBy), soon = addDays(plan.start, 7 + (sc.late || 0)); // already late: give it at least a week
  return d < addDays(plan.start, 1) ? soon : d;
}
export const key = (s) => norm(s);
export const payOn = (b, plan) => { const d = b.on || b.due; return d < plan.start ? plan.start : d; };

// sc: { late: extra days customers take, sales: change in new sales as a fraction, without: customer that never pays, invOn/billOn: single moves being tried }
export function forecast(plan, sc = {}) {
  const start = plan.start, end = addDays(start, WEEKS * 7 - 1), weeks = Array.from({ length: WEEKS }, (_, i) => ({ i, from: addDays(start, i * 7), to: addDays(start, i * 7 + 6), lines: {}, items: [] }));
  const put = (d, line, amt, item) => { if (!d || d > end) return false; const w = weeks[Math.max(0, Math.floor((dayNo(d) - dayNo(start)) / 7))]; w.lines[line] = ((cents(w.lines[line] || 0)) + cents(amt)) / 100; w.items.push({ date: d < start ? start : d, line, amount: amt, ...item }); return true; };
  const late = [], beyond = [];
  for (const v of plan.invoices || []) { if (sc.without && key(v.who) === key(sc.without)) continue; const d = sc.invOn?.[v.id] || expected(v, plan, sc); if (!d) { late.push(v); continue; } if (!put(d, 'invoices', v.amount, { who: v.who, ref: v.ref, id: v.id, type: 'inv' })) beyond.push(v); }
  for (const b of plan.bills || []) if (!b.skip) { const d = sc.billOn?.[b.id] || payOn(b, plan); put(d, 'bills', -b.amount, { who: b.who, ref: b.ref, id: b.id, type: 'bill' }); }
  for (const r of plan.regular || []) for (const d of occurrences(r, start, end)) put(d, r.group || 'other', (r.group === 'income' ? 1 : -1) * r.amount, { who: r.name, type: 'reg', id: r.id });
  const s = plan.sales || {}; if (s.weekly) for (let i = 0; i < WEEKS; i++) { const amt = Math.round(s.weekly * (1 + (sc.sales || 0)) * 100) / 100; put(addDays(start, i * 7 + 6 + (s.delay || 0)), 'sales', amt, { who: 'New sales', type: 'sales' }); if (s.costPct) put(addDays(start, i * 7 + 6), 'costs', -Math.round(amt * s.costPct + 1e-7) / 100, { who: 'Cost of new sales', type: 'sales' }); }
  let run = plan.cash || 0; for (const w of weeks) { w.open = run; w.in = total(Object.values(w.lines).filter(v => v > 0)); w.out = total(Object.values(w.lines).filter(v => v < 0)); w.net = (cents(w.in) + cents(w.out)) / 100; run = (cents(run) + cents(w.net)) / 100; w.close = run; }
  const low = weeks.reduce((a, w) => w.close < a.close ? w : a), first = weeks.find(w => w.close < (plan.cushion || 0)) || null;
  return { weeks, end: run, low, first, late, beyond, in: total(weeks.map(w => w.in)), out: total(weeks.map(w => w.out)) };
}

// Single moves that would keep cash at or above the cushion through every tight week: collect one invoice sooner, or pay one bill later.
export function moves(plan, sc = {}) {
  const f = forecast(plan, sc), cushion = plan.cushion || 0; if (!f.first) return { need: 0, list: [] };
  const by = f.first, tight = f.weeks.filter(w => w.close < cushion), last = tight[tight.length - 1].i, spells = tight.filter((w, i) => !i || tight[i - 1].i !== w.i - 1).length;
  const dip = (x) => x.weeks.slice(0, last + 1).reduce((a, w) => w.close < a.close ? w : a), low = dip(f), need = (cents(cushion) - cents(low.close)) / 100, list = [];
  const test = (extra) => { const g = dip(forecast(plan, { ...sc, ...extra })); return { ok: g.close >= cushion, low: g.close }; };
  for (const v of plan.invoices || []) { const d = expected(v, plan, sc); const sooner = by.from; if (d && d <= sooner) continue; const r = test({ invOn: { [v.id]: sooner } }); if (r.low > low.close) list.push({ kind: 'collect', item: v, date: sooner, was: d, ...r }); }
  for (const b of (plan.bills || []).filter(b => !b.skip)) { const d = payOn(b, plan); if (d > low.to) continue; for (const wk of [2, 4]) { const to = addDays(d, wk * 7), r = test({ billOn: { [b.id]: to } }); if (r.ok || wk === 4) { if (r.low > low.close) list.push({ kind: 'delay', item: b, date: to, was: d, weeks: wk, ...r }); break; } } }
  list.sort((a, b) => b.ok - a.ok || (a.ok ? a.item.amount - b.item.amount : b.low - a.low));
  return { need, by, low, until: f.weeks[last], recovers: last < WEEKS - 1, spells, list };
}

// ---------- reading the reports ----------
const WANT = {
  who: [/^(customer|client|vendor|supplier|payee|bill to|contact|company)( name| full name)?$/, /^name$/, /customer|vendor|supplier/],
  due: [/^(due date|date due|payment due)$/, /^due$/, /due/], date: [/^(invoice |bill |transaction |txn )?date$/],
  open: [/^(open balance|balance due|amount due|balance|remaining|unpaid|outstanding|due|amount outstanding)$/, /open balance|balance due|amount due/], amount: [/^(amount|total|invoice amount|total amount|invoice total|bill amount)$/],
  ref: [/^(num|no|number|invoice|invoice no|invoice number|invoice #|bill no|bill number|ref no|reference|#)$/], type: [/^(transaction type|type)$/], paid: [/^(paid date|date paid|payment date|paid on)$/], status: [/^status$/],
};
export function readOpen(rows) {
  const t = findTable(rows, WANT, []); if (!t || (t.cols.open === undefined && t.cols.amount === undefined) || (t.cols.due === undefined && t.cols.date === undefined)) return { ok: false, table: t };
  const c = t.cols, g = (r, k) => c[k] === undefined ? '' : String(r[c[k]] ?? '').trim(), body = rows.slice(t.row + 1), df = isDayFirst(body.map(r => g(r, 'due') || g(r, 'date')));
  const title = norm(rows.slice(0, t.row).flat().join(' ') + ' ' + t.heads.join(' ')); const out = [], paid = []; let group = null, kind = /unpaid bills|a p|accounts payable|vendor|supplier|\bbill\b/.test(title) ? 'bills' : /open invoices|a r|accounts receivable|customer|client|invoice/.test(title) ? 'invoices' : null, credits = 0;
  for (const r of body) {
    const f = r.map(v => String(v ?? '').trim()).filter(Boolean); if (!f.length || /^(grand )?total\b/i.test(f[0])) continue;
    const due = date(g(r, 'due'), df) || date(g(r, 'date'), df), amt = money(g(r, 'open')) ?? money(g(r, 'amount')); if (!due) { if (f.length <= 2 && !/^\W*$/.test(f[0]) && !/^\d[\d\s-]*(days|or more)|^current$/i.test(f[0])) group = f[0].replace(/\s*\(\d+\)$/, ''); continue; }
    const pd = date(g(r, 'paid'), df), type = norm(g(r, 'type')); if (pd) { paid.push({ who: g(r, 'who') || group || '', due, paid: pd }); continue; }
    if (/^(paid|draft|void(ed)?|deleted|cancell?ed|declined|written off)$/i.test(g(r, 'status'))) continue; if (!amt) continue; if (/bill/.test(type)) kind = 'bills'; else if (/invoice/.test(type)) kind = 'invoices';
    if (amt < 0) credits = (cents(credits) + cents(-amt)) / 100;
    out.push({ who: g(r, 'who') || group || 'No name', due, amount: amt, ref: g(r, 'ref'), issued: date(g(r, 'date'), df) });
  }
  return { ok: out.length + paid.length > 0, kind, rows: out, paid, credits, table: t };
}
// From invoices already paid: how many days late each customer usually is (the middle value, so one odd invoice doesn't move it).
export function lateness(paid) {
  const by = new Map(); for (const p of paid) { const k = key(p.who); (by.get(k) || by.set(k, []).get(k)).push(dayNo(p.paid) - dayNo(p.due)); }
  const mid = (a) => { a = a.slice().sort((x, y) => x - y); const m = a.length >> 1; return Math.round(a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2); };
  const out = {}; for (const [k, a] of by) if (a.length >= 2) out[k] = Math.max(0, mid(a)); return { by: out, all: paid.length ? Math.max(0, mid(paid.map(p => dayNo(p.paid) - dayNo(p.due)))) : null };
}
export function problems(plan) { // things worth fixing before trusting the picture
  const p = []; if (!plan.regular?.some(r => r.group === 'payroll')) p.push('No payroll is entered. If you pay anyone, including yourself, add it.');
  if (!plan.regular?.some(r => r.group === 'tax')) p.push('No taxes are entered. Sales tax, payroll tax and quarterly estimates are the usual surprise.');
  if (!plan.sales?.weekly) p.push('No new sales are entered, so this only counts money already owed to you.'); return p;
}

// ---------- Excel with working formulas ----------
export function sheets(plan, name = '') {
  const h = (a, n = []) => a.map((t, i) => ({ v: t, s: n.includes(i) ? 'headNum' : 'head' })), f = forecast(plan), inv = (plan.invoices || []).filter(v => !v.skip), bills = (plan.bills || []).filter(b => !b.skip);
  const occ = (plan.regular || []).flatMap(r => occurrences(r, plan.start, addDays(plan.start, 90)).map(d => ({ d, r }))).sort((a, b) => a.d < b.d ? -1 : 1);
  const custs = [...new Set(inv.map(v => v.who))].sort(), sales = plan.sales || {};
  const A = [[{ v: `13-week cash forecast${name ? ': ' + name : ''}`, s: 'title' }], [{ v: 'Change any yellow cell and the Forecast sheet recalculates.', s: 'note' }], [],
    ['Forecast starts (a Monday)', { v: plan.start, s: 'inputDate' }], ['Cash in the bank', { v: plan.cash || 0, s: 'input' }], ['Lowest balance you are comfortable with', { v: plan.cushion || 0, s: 'input' }], ['Extra days late, all customers', { v: 0, s: 'input' }], ['New sales per week', { v: sales.weekly || 0, s: 'input' }], ['Change in new sales', { v: 0, s: 'inputPct' }], ['Cost of new sales, share of sales', { v: (sales.costPct || 0) / 100, s: 'inputPct' }], ['Days until new sales reach the bank', { v: sales.delay || 0, s: 'input' }], ['Invoices older than this many days are not counted', { v: plan.writeOff ?? 90, s: 'input' }], [], h(['Customer', 'Usually pays this many days late'], [1]), ...custs.map(c => [c, { v: plan.late?.[key(c)] ?? plan.lateDays ?? 0, s: 'input' }])];
  const cEnd = Math.max(15, 14 + custs.length);
  const I = [h(['Customer', 'Invoice', 'Due', 'Amount', 'Set a date by hand', 'Expected in the bank'], [3]), ...inv.map((v, i) => { const r = i + 2, e = expected(v, plan); return [v.who, v.ref || '', { v: v.due, s: 'date' }, { v: v.amount, s: 'input' }, { v: v.on || '', s: 'inputDate' }, { f: `IF(E${r}<>"",MAX(E${r},Assumptions!$B$4),IF(Assumptions!$B$4-C${r}>Assumptions!$B$12,"Not counted",IF(C${r}+IFERROR(VLOOKUP(A${r},Assumptions!$A$15:$B$${cEnd},2,FALSE),0)+Assumptions!$B$7<Assumptions!$B$4+1,Assumptions!$B$4+7+Assumptions!$B$7,C${r}+IFERROR(VLOOKUP(A${r},Assumptions!$A$15:$B$${cEnd},2,FALSE),0)+Assumptions!$B$7)))`, v: e || 'Not counted', s: 'date' }]; })];
  const B = [h(['Vendor', 'Bill', 'Due', 'Amount', 'Pay on (change to delay)', 'Counted on'], [3]), ...bills.map((b, i) => [b.who, b.ref || '', { v: b.due, s: 'date' }, { v: b.amount, s: 'input' }, { v: b.on || b.due, s: 'inputDate' }, { f: `MAX(E${i + 2},Assumptions!$B$4)`, v: payOn(b, plan), s: 'date' }])];
  const R = [h(['Item', 'Type', 'Date', 'Amount'], [3]), ...occ.map(({ d, r }) => [r.name, GROUPS[r.group || 'other'], { v: d, s: 'inputDate' }, { v: (r.group === 'income' ? 1 : -1) * r.amount, s: 'input' }])];
  const col = (i) => 'BCDEFGHIJKLMN'[i], n = (rows) => Math.max(2, rows.length), F = [[{ v: `13-week cash forecast${name ? ': ' + name : ''}`, s: 'title' }], [], [{ v: 'Week starting', s: 'head' }, ...f.weeks.map((w, i) => ({ f: i ? `${col(i - 1)}3+7` : 'Assumptions!$B$4', v: w.from, s: 'date' })), { v: '13 weeks', s: 'headNum' }]];
  const line = (label, fn, val, s = 'money', tot = true) => { const r = F.length + 1; F.push([s === 'total' ? { v: label, s: 'bold' } : label, ...f.weeks.map((w, i) => ({ f: fn(col(i), i, r), v: val(w), s })), tot ? { f: `SUM(B${r}:N${r})`, v: total(f.weeks.map(val)), s: 'total' } : '']); return r; };
  const L = (k) => (w) => w.lines[k] || 0, rng = (sh, c, rows) => `${sh}!$${c}$2:$${c}$${n(rows)}`;
  const between = (sh, amt, dt, rows, c) => `SUMIFS(${rng(sh, amt, rows)},${rng(sh, dt, rows)},">="&${c}$3,${rng(sh, dt, rows)},"<"&${c}$3+7)`;
  const open = line('Cash at the start of the week', (c, i) => i ? `${col(i - 1)}@close` : 'Assumptions!$B$5', w => w.open, 'money', false);
  const r1 = line('Open invoices', c => between('Invoices', 'D', 'F', I, c), L('invoices')); line('New sales', (c, i) => `IF(${i}<INT((6+Assumptions!$B$11)/7),0,ROUND(Assumptions!$B$8*(1+Assumptions!$B$9),2))`, L('sales'));
  line('Regular income', c => `SUMIFS(${rng('Regular', 'D', R)},${rng('Regular', 'B', R)},"Regular income",${rng('Regular', 'C', R)},">="&${c}$3,${rng('Regular', 'C', R)},"<"&${c}$3+7)`, L('income'));
  const tin = line('Money in', (c, i, r) => `SUM(${c}${r1}:${c}${r - 1})`, w => w.in, 'total'); const r2 = line('Bills', c => '-' + between('Bills', 'D', 'F', B, c), L('bills')); line('Cost of new sales', () => '-ROUND(ROUND(Assumptions!$B$8*(1+Assumptions!$B$9),2)*Assumptions!$B$10,2)', L('costs'));
  for (const g of ['payroll', 'rent', 'loan', 'tax', 'other']) line(GROUPS[g], c => `SUMIFS(${rng('Regular', 'D', R)},${rng('Regular', 'B', R)},"${GROUPS[g]}",${rng('Regular', 'C', R)},">="&${c}$3,${rng('Regular', 'C', R)},"<"&${c}$3+7)`, L(g));
  const tout = line('Money out', (c, i, r) => `SUM(${c}${r2}:${c}${r - 1})`, w => w.out, 'total'), close = line('Cash at the end of the week', c => `${c}${open}+${c}${tin}+${c}${tout}`, w => w.close, 'total', false);
  for (const c of F[open - 1]) if (c?.f) c.f = c.f.replace('@close', close); // the opening line points at last week's close
  F.push([], ['Above or below your comfort level', ...f.weeks.map((w, i) => ({ f: `${col(i)}${close}-Assumptions!$B$6`, v: (cents(w.close) - cents(plan.cushion || 0)) / 100, s: 'money' }))], ['Lowest point', { f: `MIN(B${close}:N${close})`, v: f.low.close, s: 'total' }]);
  return [{ name: 'Forecast', rows: F, widths: [34, ...Array(13).fill(12.5), 14], freeze: 3, freezeCols: 1, landscape: true }, { name: 'Assumptions', rows: A, widths: [48, 18] }, { name: 'Invoices', rows: I, widths: [32, 12, 14, 13, 19, 20], freeze: 1 }, { name: 'Bills', rows: B, widths: [32, 12, 14, 13, 24, 14], freeze: 1 }, { name: 'Regular', rows: R, widths: [32, 22, 14, 13], freeze: 1 }];
}
