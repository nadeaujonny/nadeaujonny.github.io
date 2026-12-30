import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/core.js';
import { sampleState } from '../app/sample.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('dates in many formats', () => {
  assert.equal(C.parseDate('2026-03-07'), '2026-03-07');
  assert.equal(C.parseDate('2026-03-07 14:22:01'), '2026-03-07');
  assert.equal(C.parseDate('3/7/2026'), '2026-03-07');
  assert.equal(C.parseDate('3/7/2026', 'dmy'), '2026-07-03');
  assert.equal(C.parseDate('03/07/26'), '2026-03-07');
  assert.equal(C.parseDate('Mar 7, 2026'), '2026-03-07');
  assert.equal(C.parseDate('7 March 2026'), '2026-03-07');
  assert.equal(C.parseDate('2026-02-30'), null);
  assert.equal(C.parseDate('soon'), null);
  assert.equal(C.guessDateOrder(['01/02/2026', '25/02/2026']), 'dmy');
  assert.equal(C.guessDateOrder(['01/02/2026', '02/25/2026']), 'mdy');
});

test('durations', () => {
  close(C.parseDuration('1:30:00'), 1.5);
  close(C.parseDuration('0:45'), 0.75);
  close(C.parseDuration('1.25'), 1.25);
  close(C.parseDuration('90m'), 1.5);
  close(C.parseDuration('1h 30m'), 1.5);
  close(C.parseDuration('2 hours'), 2);
  assert.ok(Number.isNaN(C.parseDuration('lots')));
});

test('money parsing including European and negatives', () => {
  close(C.parseNumber('$1,234.56'), 1234.56);
  close(C.parseNumber('1.234,56'), 1234.56);
  close(C.parseNumber('12,50'), 12.5);
  close(C.parseNumber('(40.00)'), -40);
  close(C.parseNumber('-3.10 USD'), -3.1);
  assert.ok(Number.isNaN(C.parseNumber('n/a')));
});

test('invoice amount with discount and sales tax', () => {
  const inv = { items: [{ qty: 2, rate: 50 }, { qty: 1.5, rate: 40 }], discount: 10, salesTaxPct: 10 };
  close(C.invoiceAmount(inv), 165); // (100 + 60 - 10) * 1.1
});

test('invoice status: open, partial, overdue, paid, draft, void', () => {
  const inv = { id: 'a', items: [{ qty: 1, rate: 100 }], issueDate: '2026-01-01', dueDate: '2026-01-15', status: 'sent' };
  assert.equal(C.invoiceStatus(inv, [], '2026-01-10').status, 'open');
  assert.equal(C.invoiceStatus(inv, [{ invoiceId: 'a', amount: 40, date: '2026-01-05' }], '2026-01-10').status, 'partial');
  const late = C.invoiceStatus(inv, [{ invoiceId: 'a', amount: 40, date: '2026-01-05' }], '2026-02-01');
  assert.equal(late.status, 'overdue');
  assert.equal(late.daysLate, 17);
  close(late.balance, 60);
  const paid = C.invoiceStatus(inv, [{ invoiceId: 'a', amount: 40, date: '2026-01-05' }, { invoiceId: 'a', amount: 60, date: '2026-01-20' }], '2026-02-01');
  assert.equal(paid.status, 'paid');
  assert.equal(paid.paidDate, '2026-01-20');
  assert.equal(C.invoiceStatus({ ...inv, status: 'draft' }, [], '2026-03-01').status, 'draft');
  assert.equal(C.invoiceStatus({ ...inv, status: 'void' }, [], '2026-03-01').balance, 0);
});

test('aging buckets and days to pay', () => {
  const mk = (id, due) => ({ id, items: [{ qty: 1, rate: 100 }], issueDate: '2026-01-01', dueDate: due, status: 'sent' });
  const invs = [mk('a', '2026-03-10'), mk('b', '2026-02-20'), mk('c', '2026-01-15'), mk('d', '2025-11-01'), mk('e', '2026-01-10')];
  const pays = [{ invoiceId: 'e', amount: 100, date: '2026-01-11' }];
  const ag = C.aging(invs, pays, '2026-03-01');
  assert.deepEqual(ag.buckets, { current: 100, d30: 100, d60: 100, d90: 0, d90p: 100 });
  close(ag.total, 400);
  close(ag.overdue, 300);
  assert.equal(ag.list[0].inv.id, 'd');
  close(C.daysToPay(invs, pays, '2026-03-01'), 10);
});

test('next invoice number', () => {
  assert.equal(C.nextInvoiceNumber([]), 'INV-0001');
  assert.equal(C.nextInvoiceNumber([{ number: 'INV-0009' }, { number: '2026-14' }]), 'INV-0015');
});

test('invoice from unbilled time skips non-billable, invoiced and platform clients', () => {
  const st = C.normalizeState({
    settings: { terms: 10 },
    clients: [{ id: 'c', name: 'C', rate: 50 }, { id: 'p', name: 'P', rate: 40, noInvoices: true }],
    time: [
      { id: '1', date: '2026-01-02', clientId: 'c', hours: 2 },
      { id: '2', date: '2026-01-03', clientId: 'c', hours: 1, rate: 80 },
      { id: '3', date: '2026-01-04', clientId: 'c', hours: 1, billable: false },
      { id: '4', date: '2026-01-05', clientId: 'c', hours: 1, invoiceId: 'old' },
      { id: '5', date: '2026-01-05', clientId: 'p', hours: 3 },
    ],
  });
  assert.equal(C.unbilled(st).length, 2);
  const { invoice, entryIds } = C.invoiceFromTime(st, 'c', { id: 'x', today: '2026-01-31' });
  assert.deepEqual(entryIds, ['1', '2']);
  close(C.invoiceAmount(invoice), 180);
  assert.equal(invoice.dueDate, '2026-02-10');
  const grouped = C.invoiceFromTime(st, 'c', { id: 'y', today: '2026-01-31', group: 'rate' }).invoice;
  assert.equal(grouped.items.length, 2);
  close(C.invoiceAmount(grouped), 180);
});

test('income summary, monthly and by client', () => {
  const st = C.normalizeState({
    clients: [{ id: 'a', name: 'A', rate: 50 }, { id: 'b', name: 'B', rate: 40 }],
    time: [{ id: 't1', date: '2026-01-05', clientId: 'a', hours: 10 }, { id: 't2', date: '2026-02-05', clientId: 'b', hours: 5 }, { id: 't3', date: '2026-02-06', clientId: '', hours: 5, billable: false }],
    payments: [{ id: 'p1', date: '2026-01-20', clientId: 'a', amount: 500, fee: 0 }, { id: 'p2', date: '2026-02-20', clientId: 'b', amount: 200, fee: 50 }],
    expenses: [{ id: 'e1', date: '2026-02-01', amount: 30 }],
  });
  const r = C.periodRange('year', '2026-03-01', 2026);
  const s = C.incomeSummary(st, r);
  close(s.net, 650); close(s.profit, 620); close(s.hours, 20); close(s.effectiveRate, 32.5); close(s.billableShare, 0.75);
  const m = C.monthly(st, C.periodRange('ytd', '2026-03-01'), '2026-03-01');
  assert.deepEqual(m.map(x => x.month), ['2026-01', '2026-02', '2026-03']);
  close(m[1].net, 150);
  const bc = C.byClient(st, r);
  assert.equal(bc[0].client.id, 'a');
  close(bc[0].rate, 50);
  close(bc[1].rate, 30);
  close(bc[0].share + bc[1].share, 1);
});

test('tax set-aside flat and US-style', () => {
  close(C.taxSetAside(10000, { taxMode: 'flat', taxPct: 25 }).total, 2500);
  const us = C.taxSetAside(10000, { taxMode: 'us', incomeTaxPct: 12, stateTaxPct: 0 });
  close(us.se, 1412.96, 0.01); // 10000 * 0.9235 * 0.153
  close(us.income, (10000 - 1412.9550 / 2) * 0.12, 0.01);
  assert.equal(C.taxSetAside(-500, { taxMode: 'flat', taxPct: 25 }).total, 0);
});

test('US estimated tax windows', () => {
  const q = C.usQuarters(2026);
  assert.deepEqual(q.map(x => x.due), ['2026-04-15', '2026-06-15', '2026-09-15', '2027-01-15']);
  assert.equal(q[1].to, '2026-05-31');
});

test('time and payment CSV import (Toggl, Clockify, PayPal style)', () => {
  const toggl = C.parseCSV('User,Email,Client,Project,Description,Billable,Start date,Start time,Duration\nme,x,Rivera,Tutoring,Algebra,Yes,2026-03-02,15:00:00,01:30:00\nme,x,,Admin,Email,No,2026-03-03,09:00:00,00:20:00\nme,x,Rivera,Tutoring,Bad,Yes,someday,15:00:00,01:00:00');
  const tm = C.guessMapping(toggl[0], C.TIME_FIELDS);
  assert.equal(tm.date, 6); assert.equal(tm.hours, 8); assert.equal(tm.client, 2);
  const t = C.timeFromCSV(toggl.slice(1), tm);
  assert.equal(t.records.length, 2);
  close(t.records[0].hours, 1.5);
  assert.equal(t.records[1].billable, false);
  assert.equal(t.records[1].clientName, 'Admin');
  assert.equal(t.problems.length, 1);
  const clock = C.parseCSV('Project,Client,Description,Billable,Start Date,Duration (h),Duration (decimal),Billable Rate (USD)\nSite,Bakery,Menu,Yes,03/14/2026,02:15:00,2.25,85.00');
  const cm = C.guessMapping(clock[0], C.TIME_FIELDS);
  const c = C.timeFromCSV(clock.slice(1), cm);
  close(c.records[0].hours, 2.25); close(c.records[0].rate, 85); assert.equal(c.records[0].date, '2026-03-14');
  const pp = C.parseCSV('"Date","Time","Name","Type","Status","Currency","Gross","Fee","Net"\n"03/01/2026","10:00","Okafor","Payment","Completed","USD","150.00","-4.65","145.35"\n"03/02/2026","10:00","Bank","Withdrawal","Completed","USD","-100.00","0.00","-100.00"');
  const pm = C.guessMapping(pp[0], C.PAY_FIELDS);
  const p = C.paymentsFromCSV(pp.slice(1), pm);
  assert.equal(p.records.length, 1);
  close(p.records[0].fee, 4.65);
  assert.equal(p.records[0].clientName, 'Okafor');
  assert.equal(p.problems.length, 1);
});

test('dedupe on import', () => {
  const key = (r) => `${r.date}|${r.amount}`;
  const d = C.dedupe([{ date: '2026-01-01', amount: 5 }], [{ date: '2026-01-01', amount: 5 }, { date: '2026-01-02', amount: 5 }, { date: '2026-01-02', amount: 5 }], key);
  // The saved row is skipped once; two identical rows in the file are two real sessions.
  assert.equal(d.records.length, 2); assert.equal(d.dupes, 1);
});

test('sample data is consistent and has every kind of invoice', () => {
  const today = '2026-12-29';
  const st = C.normalizeState(sampleState(today));
  const st2 = sampleState(today);
  assert.equal(JSON.stringify(st2.payments), JSON.stringify(sampleState(today).payments), 'deterministic');
  const statuses = new Set(st.invoices.map(i => C.invoiceStatus(i, st.payments, today).status));
  for (const s of ['paid', 'overdue']) assert.ok(statuses.has(s), s);
  for (const p of st.payments) if (p.invoiceId) assert.ok(st.invoices.some(i => i.id === p.invoiceId));
  const ids = new Set([...st.time, ...st.invoices, ...st.payments, ...st.expenses].map(x => x.id));
  assert.equal(ids.size, st.time.length + st.invoices.length + st.payments.length + st.expenses.length, 'unique ids');
  const s = C.incomeSummary(st, C.periodRange('ytd', today));
  assert.ok(s.net > 20000 && s.net < 80000, String(s.net));
  assert.ok(s.effectiveRate > 30 && s.effectiveRate < 80, String(s.effectiveRate));
  assert.ok(C.unbilled(st).length > 0);
  // works for other dates too (leap day, January)
  for (const d of ['2028-02-29', '2027-01-03', '2026-07-15']) C.normalizeState(sampleState(d));
});

test('normalizeState rejects bad files', () => {
  assert.throws(() => C.normalizeState('x'));
  assert.throws(() => C.normalizeState({ clients: [{ name: 'no id' }] }));
  assert.equal(C.normalizeState({}).settings.taxPct, 25);
});

test('required hourly rate', () => {
  const r = C.requiredRate({ takeHome: 45000, taxPct: 25, expenses: 3000, weeksOff: 4, hoursPerWeek: 25, feePct: 0 });
  close(r.profitNeeded, 60000); close(r.grossNeeded, 63000); assert.equal(r.hours, 1200); close(r.rate, 52.5);
  const withFee = C.requiredRate({ takeHome: 45000, taxPct: 25, expenses: 3000, weeksOff: 4, hoursPerWeek: 25, feePct: 10 });
  close(withFee.rate, 58.33);
  assert.equal(C.requiredRate({ takeHome: 1, taxPct: 0, expenses: 0, weeksOff: 52, hoursPerWeek: 10, feePct: 0 }).rate, null);
});

test('reminder text', () => {
  const t = C.reminderText({ number: 'INV-0007', clientName: 'Lakeside Bakery', amount: 120, dueDate: 'Dec 1', daysLate: 28, businessName: 'Sam', money: (v) => '$' + v.toFixed(2) });
  assert.match(t, /^Hi Lakeside Bakery,/);
  assert.match(t, /INV-0007 for \$120\.00 was due on Dec 1 \(28 days ago\)/);
  assert.match(t, /Sam$/);
});

test('timer rounding', () => {
  close(C.timerHours(90 * 60000), 1.5);
  close(C.timerHours(61 * 60000 + 20000), 61 / 60, 0.001);
  close(C.timerHours(61 * 60000, 15), 1.25);
  close(C.timerHours(60 * 60000, 15), 1);
  close(C.timerHours(10000, 6), 0.1);
  close(C.timerHours(10000), 1 / 60, 0.001);
});

test('a running timer survives a reload', () => {
  const s = C.normalizeState({ timer: { start: 1767000000000, clientId: 'c', note: 'x' }, timerClient: 'c' });
  assert.equal(s.timer.start, 1767000000000);
  assert.equal(s.timerClient, 'c');
  assert.equal(C.normalizeState({ timer: { start: 'bad' } }).timer, undefined);
});

test('year summary', () => {
  const st = C.normalizeState({
    clients: [{ id: 'a', name: 'A' }],
    payments: [{ id: 'p1', date: '2025-12-30', clientId: 'a', amount: 100 }, { id: 'p2', date: '2026-02-01', clientId: 'a', amount: 500, fee: 20 }],
    expenses: [{ id: 'e1', date: '2026-03-01', category: 'Software', amount: 30 }, { id: 'e2', date: '2026-04-01', category: 'Software', amount: 20 }, { id: 'e3', date: '2026-04-01', amount: 5 }],
  });
  assert.deepEqual(C.yearsWithData(st), ['2026', '2025']);
  const y = C.yearSummary(st, 2026);
  close(y.gross, 500); close(y.fees, 20); close(y.expenses, 55); close(y.profit, 425);
  assert.deepEqual(y.expensesByCat, [['Software', 50], ['Other', 5]]);
  assert.equal(y.clients[0].client.id, 'a');
});

test('client statement running balance', () => {
  const st = C.normalizeState({
    clients: [{ id: 'a', name: 'A' }],
    invoices: [{ id: 'i1', number: 'INV-1', clientId: 'a', issueDate: '2026-01-01', dueDate: '2026-01-15', items: [{ qty: 1, rate: 100 }], status: 'sent' },
      { id: 'i2', number: 'INV-2', clientId: 'a', issueDate: '2026-02-01', dueDate: '2026-02-15', items: [{ qty: 1, rate: 50 }], status: 'sent' },
      { id: 'i3', number: 'INV-3', clientId: 'a', issueDate: '2026-02-02', items: [{ qty: 1, rate: 999 }], status: 'void' }],
    payments: [{ id: 'p1', date: '2026-01-10', clientId: 'a', invoiceId: 'i1', amount: 100 }, { id: 'p2', date: '2026-01-11', clientId: 'a', amount: 20 }],
  });
  const s = C.clientStatement(st, 'a', '2026-03-01');
  assert.deepEqual(s.rows.map(r => r.balance), [100, 0, 50]);
  close(s.balance, 50); close(s.overdue, 50);
});

test('year pace projection', () => {
  const st = C.normalizeState({ payments: [{ id: 'p', date: '2026-01-10', amount: 1000, fee: 0 }] });
  const p = C.yearPace(st, '2026-03-31'); // day 90 of 365
  close(p.projected, 1000 / 90 * 365, 0.01);
  assert.equal(C.yearPace(st, '2026-01-05').projected, null);
});

test('weekGrid adds hours per client per day for Monday to Sunday', () => {
  assert.equal(C.weekStart('2026-12-31'), '2026-12-28');
  assert.equal(C.weekStart('2026-12-28'), '2026-12-28');
  assert.equal(C.weekStart('2027-01-03'), '2026-12-28');
  const clients = [{ id: 'a', name: 'A', rate: 50 }, { id: 'b', name: 'B', rate: 40 }];
  const time = [
    { date: '2026-12-28', clientId: 'b', hours: 1 },
    { date: '2026-12-28', clientId: 'a', hours: 2 },
    { date: '2026-12-28', clientId: 'a', hours: 0.5, billable: false },
    { date: '2027-01-03', clientId: 'a', hours: 1 },
    { date: '2027-01-04', clientId: 'a', hours: 9 },
    { date: '2026-12-27', clientId: 'a', hours: 9 },
  ];
  const g = C.weekGrid(time, clients, '2026-12-28');
  assert.equal(g.days.length, 7);
  assert.equal(g.days[6], '2027-01-03');
  assert.deepEqual(g.rows.map(r => r.clientId), ['a', 'b']);
  assert.deepEqual(g.rows[0].hours, [2.5, 0, 0, 0, 0, 0, 1]);
  assert.equal(g.rows[0].billable, 3);
  assert.equal(g.rows[0].value, 150);
  assert.equal(g.total, 4.5);
  assert.equal(g.dayTotals[0], 3.5);
  assert.equal(C.weekGrid(time, clients, '2026-12-28', 'b').total, 1);
});

test('monthly retainers come due once per month and stop once invoiced', () => {
  const st = C.normalizeState({ settings: { terms: 14 }, clients: [
    { id: 'a', name: 'A', retainerAmount: 200, retainerLabel: 'Site care', retainerDay: 15, retainerStart: '2026-10', terms: 10 },
    { id: 'b', name: 'B', retainerAmount: 0, retainerStart: '2026-01' },
    { id: 'c', name: 'C', retainerAmount: 50, retainerStart: '2025-01', retainerDay: 1, archived: true },
  ] });
  let due = C.dueRetainers(st, '2026-12-10');
  assert.deepEqual(due.map(d => d.month), ['2026-10', '2026-11']);
  due = C.dueRetainers(st, '2026-12-15');
  assert.deepEqual(due.map(d => d.month), ['2026-10', '2026-11', '2026-12']);
  const inv = C.retainerInvoice(st, due[2], { id: 'i1', today: '2026-12-20' });
  assert.equal(inv.issueDate, '2026-12-15'); assert.equal(inv.dueDate, '2026-12-25');
  assert.equal(C.invoiceAmount(inv), 200);
  assert.equal(inv.items[0].desc, 'Site care – December 2026');
  st.invoices.push(inv);
  assert.deepEqual(C.dueRetainers(st, '2026-12-20').map(d => d.month), ['2026-10', '2026-11']);
  assert.equal(C.addMonths('2026-12', 1), '2027-01');
  assert.equal(C.addMonths('2027-01', -13), '2025-12');
  // only the last 12 months are offered
  st.clients[0].retainerStart = '2020-01';
  assert.equal(C.dueRetainers(st, '2026-12-20').length, 11);
});

test('prepaid packages draw down with billable time and are never invoiced', () => {
  const st = C.normalizeState({ clients: [{ id: 'k', name: 'Kim', rate: 70, prepaid: true }],
    time: [
      { id: 't0', date: '2026-01-02', clientId: 'k', hours: 3 },
      { id: 't1', date: '2026-01-05', clientId: 'k', hours: 1.5 },
      { id: 't2', date: '2026-01-12', clientId: 'k', hours: 1, billable: false },
      { id: 't3', date: '2026-02-02', clientId: 'k', hours: 2 },
    ],
    payments: [{ id: 'p1', date: '2026-01-05', clientId: 'k', amount: 650, packageHours: 10 }, { id: 'p2', date: '2026-02-01', clientId: 'k', amount: 325, packageHours: 5 }] });
  const b = C.packageBalance(st, 'k');
  assert.equal(b.bought, 15); assert.equal(b.used, 3.5); assert.equal(b.left, 11.5);
  assert.equal(b.ratePerHour, 65);
  assert.equal(C.unbilled(st).length, 0);
  assert.equal(C.prepaidSummary(st).length, 1);
  assert.equal(C.packageBalance(st, 'nobody').bought, 0);
});

test('Schedule C hints cover every built-in expense category', () => {
  for (const c of ['Software', 'Supplies', 'Equipment', 'Phone & internet', 'Advertising', 'Travel', 'Education', 'Fees', 'Rent or office', 'Other', 'Mileage']) assert.match(C.scheduleCLine(c), /^Line \d+/);
  assert.equal(C.scheduleCLine('Something new'), 'Line 27a, Other expenses');
});

test('invoice note text', () => {
  const money = (v) => '$' + v.toFixed(2);
  const t = C.invoiceNoteText({ number: 'INV-7', clientName: 'Sam', amount: 120, dueDate: 'Jan 5', items: 1, businessName: 'Pat Tutoring', payHow: 'Zelle', money });
  assert.match(t, /^Hi Sam,/); assert.match(t, /invoice INV-7 for \$120.00 \(1 item\), due on Jan 5/); assert.match(t, /pay by: Zelle/); assert.match(t, /Pat Tutoring$/);
  assert.doesNotMatch(C.invoiceNoteText({ number: 'X', amount: 1, dueDate: 'd', money }), /pay by/);
});

test('raise impact uses the last 12 months of own-client billable hours', () => {
  const st = C.normalizeState({ clients: [{ id: 'a', name: 'A', rate: 50 }, { id: 'p', name: 'P', rate: 40, noInvoices: true }],
    time: [{ id: '1', date: '2026-11-01', clientId: 'a', hours: 100 }, { id: '2', date: '2026-11-02', clientId: 'p', hours: 50 }, { id: '3', date: '2024-01-01', clientId: 'a', hours: 99 }, { id: '4', date: '2026-11-03', clientId: 'a', hours: 5, billable: false }] });
  const r = C.raiseImpact(st, 10, '2026-12-29');
  assert.equal(r.value, 5000); assert.equal(r.extra, 500); assert.equal(r.hours, 100);
  assert.ok(r.hoursSavedPerWeek > 0.1 && r.hoursSavedPerWeek < 0.25);
});

test('copyWeekEntries moves entries a week on and skips ones already there', () => {
  const time = [
    { id: 'a', date: '2026-03-02', clientId: 'c1', hours: 1, note: 'Algebra', billable: true, invoiceId: 'i1' },
    { id: 'b', date: '2026-03-04', clientId: 'c2', hours: 1.5, note: '', billable: false },
    { id: 'c', date: '2026-03-09', clientId: 'c1', hours: 1, note: 'algebra ' },
    { id: 'd', date: '2026-03-10', clientId: 'c1', hours: 2, note: 'Outside the week' },
  ];
  const out = C.copyWeekEntries(time, '2026-03-02', '2026-03-09');
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], { date: '2026-03-11', clientId: 'c2', hours: 1.5, rate: null, note: '', billable: false });
  assert.equal(C.copyWeekEntries(time, '2026-03-02', '2026-03-09', 'c1').length, 0);
  assert.ok(!('invoiceId' in C.copyWeekEntries(time, '2026-03-02', '2026-03-16')[0]));
});

test('sessionLog lists one client\'s sessions in date order', () => {
  const st = { time: [
    { id: 'b', date: '2026-02-10', clientId: 'c1', hours: 1, note: 'Fractions' },
    { id: 'a', date: '2026-02-03', clientId: 'c1', hours: 1.5, note: 'Decimals', billable: false },
    { id: 'c', date: '2026-02-04', clientId: 'c2', hours: 2 },
    { id: 'd', date: '2026-03-01', clientId: 'c1', hours: 1 },
  ] };
  const log = C.sessionLog(st, 'c1', '2026-02-01', '2026-02-28');
  assert.equal(log.count, 2);
  assert.equal(log.hours, 2.5);
  assert.deepEqual(log.rows.map(r => r.note), ['Decimals', 'Fractions']);
  assert.equal(log.rows[0].billable, false);
});

test('yearEarlier shifts a period back a year', () => {
  assert.deepEqual(C.yearEarlier({ from: '2028-02-01', to: '2028-02-29' }), { from: '2027-02-01', to: '2027-02-28', label: 'same dates last year' });
  assert.equal(C.yearEarlier({ from: '0000-01-01', to: '9999-12-31' }), null);
});

test('late fee is a share of the balance', () => {
  assert.equal(C.lateFee(1785, 1.5), 26.78);
  assert.equal(C.lateFee(-5, 2), 0);
  assert.equal(C.hasLateFee({ items: [{ desc: 'x', lateFee: true }] }), true);
});

test('projects: names in recent order and one invoice line per project', () => {
  const st = { clients: [{ id: 'c1', name: 'Acme', rate: 80, terms: 14 }], invoices: [], payments: [], expenses: [], settings: {}, time: [
    { id: 't1', date: '2026-03-02', clientId: 'c1', hours: 2, project: 'Website', note: 'Wireframes' },
    { id: 't2', date: '2026-03-03', clientId: 'c1', hours: 1.5, project: 'Logo' },
    { id: 't3', date: '2026-03-05', clientId: 'c1', hours: 1, project: 'website ', note: 'Review' },
    { id: 't4', date: '2026-03-06', clientId: 'c1', hours: 0.5 },
  ] };
  assert.deepEqual(C.projectNames(st.time), ['website', 'Logo']);
  const byProject = C.invoiceFromTime(st, 'c1', { id: 'i1', today: '2026-03-10', group: 'project' }).invoice.items;
  assert.deepEqual(byProject.map(i => [i.desc, i.qty, i.rate]), [['Website: 2026-03-02 to 2026-03-05', 3, 80], ['Logo: 2026-03-03', 1.5, 80], ['Other work: 2026-03-06', 0.5, 80]]);
  const perEntry = C.invoiceFromTime(st, 'c1', { id: 'i1', today: '2026-03-10' }).invoice.items;
  assert.equal(perEntry[0].desc, '2026-03-02 – Website – Wireframes');
});

test('monthly expenses come due on the same day, clamped to short months', () => {
  const ex = [
    { id: 'a', date: '2026-01-31', category: 'Software', amount: 12, note: 'Design app', monthly: true },
    { id: 'b', date: '2026-02-10', category: 'Software', amount: 30, note: 'One-off' },
  ];
  const due = C.dueMonthlyExpenses(ex, '2026-04-15');
  assert.deepEqual(due.map(d => d.date), ['2026-02-28', '2026-03-31']);
  assert.ok(due.every(d => d.amount === 12 && d.monthly));
  assert.equal(C.dueMonthlyExpenses([...ex, { id: 'c', date: '2026-03-31', category: 'software', amount: 12, note: 'Design app' }], '2026-04-15').length, 0, 'an unmarked newest copy ends the series');
});

test('dayHeat puts each day in its week column', () => {
  const h = C.dayHeat([{ date: '2026-12-21', hours: 2 }, { date: '2026-12-23', hours: 1 }, { date: '2026-12-23', hours: 0.5 }], '2026-12-24', 2);
  assert.equal(h.start, '2026-12-14');
  assert.equal(h.cols.length, 2);
  assert.equal(h.cols[1][0].hours, 2); assert.equal(h.cols[1][2].hours, 1.5);
  assert.equal(h.cols[1][4].hours, null, 'future days are empty');
  assert.equal(h.max, 2);
});

test('the offline cache lists only files that exist', async () => {
  const fs = await import('node:fs');
  const url = await import('node:url');
  const dir = url.fileURLToPath(new URL('../app/', import.meta.url));
  const sw = fs.readFileSync(dir + 'sw.js', 'utf8');
  const files = JSON.parse(sw.match(/const FILES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  for (const f of files) if (f !== './') assert.ok(fs.existsSync(dir + f.slice(2)), f);
  const man = JSON.parse(fs.readFileSync(dir + 'manifest.webmanifest', 'utf8'));
  assert.ok(man.name && man.icons.length);
});

test('an invoice can be made from chosen entries only', () => {
  const st = { clients: [{ id: 'c1', name: 'Acme', rate: 50, terms: 7 }], invoices: [], payments: [], expenses: [], settings: {}, time: [
    { id: 't1', date: '2026-03-02', clientId: 'c1', hours: 1 }, { id: 't2', date: '2026-03-03', clientId: 'c1', hours: 2 }, { id: 't3', date: '2026-03-04', clientId: 'c1', hours: 3 } ] };
  const r = C.invoiceFromTime(st, 'c1', { id: 'i1', today: '2026-03-10', ids: ['t1', 't3'] });
  assert.deepEqual(r.entryIds, ['t1', 't3']);
  assert.equal(r.invoice.items.reduce((a, i) => a + i.qty, 0), 4);
});

test('invoices can round each entry up to a billing step', () => {
  const st = { clients: [{ id: 'c', name: 'A', rate: 60 }], time: [
    { id: 't1', clientId: 'c', date: '2026-01-02', hours: 0.9, billable: true },
    { id: 't2', clientId: 'c', date: '2026-01-03', hours: 1, billable: true }], invoices: [], payments: [], expenses: [], settings: {} };
  const exact = C.invoiceFromTime(st, 'c', { id: 'i', today: '2026-01-05', number: '1', group: 'rate' });
  const r15 = C.invoiceFromTime(st, 'c', { id: 'i', today: '2026-01-05', number: '1', group: 'rate', roundTo: 15 });
  assert.equal(exact.invoice.items[0].qty, 1.9);
  assert.equal(r15.invoice.items[0].qty, 2);
  const per = C.invoiceFromTime(st, 'c', { id: 'i', today: '2026-01-05', number: '1', roundTo: 6 });
  assert.equal(per.invoice.items[0].qty, 0.9);
  assert.equal(per.invoice.items[1].qty, 1);
});

test('cash forecast uses how fast each client pays', () => {
  const st = { clients: [{ id: 'a', name: 'Fast' }, { id: 'b', name: 'New' }], time: [], expenses: [], settings: {},
    invoices: [
      { id: 'p1', clientId: 'a', number: '1', issueDate: '2026-01-01', dueDate: '2026-01-31', items: [{ qty: 1, rate: 100 }] },
      { id: 'p2', clientId: 'a', number: '2', issueDate: '2026-02-01', dueDate: '2026-03-03', items: [{ qty: 1, rate: 100 }] },
      { id: 'o1', clientId: 'a', number: '3', issueDate: '2026-03-01', dueDate: '2026-03-31', items: [{ qty: 1, rate: 300 }] },
      { id: 'o2', clientId: 'b', number: '4', issueDate: '2026-03-01', dueDate: '2026-05-15', items: [{ qty: 1, rate: 200 }] }],
    payments: [
      { id: 'y1', clientId: 'a', invoiceId: 'p1', date: '2026-01-11', amount: 100 },
      { id: 'y2', clientId: 'a', invoiceId: 'p2', date: '2026-02-11', amount: 100 }] };
  const f = C.cashForecast(st, '2026-03-05');
  const fast = f.list.find(x => x.inv.id === 'o1'), slow = f.list.find(x => x.inv.id === 'o2');
  assert.equal(fast.when, '2026-03-11'); assert.ok(fast.byHistory);
  assert.equal(slow.when, '2026-05-15'); assert.ok(!slow.byHistory);
  assert.equal(f.d30, 300); assert.equal(f.later, 200);
});

test('a tax payment counts toward one quarter only', () => {
  const st = { clients: [], time: [], invoices: [], payments: [], expenses: [], settings: { taxMode: 'flat', taxPct: 25 },
    taxPayments: [{ id: 'a', date: '2026-04-10', amount: 500 }, { id: 'b', date: '2026-06-05', amount: 300 }, { id: 'c', date: '2026-01-10', amount: 200 }] };
  const q = C.taxByQuarter(st, 2026, '2026-12-01');
  assert.deepEqual(q.map(x => x.paid), [500, 300, 0, 0]);
  const prev = C.taxByQuarter(st, 2025, '2026-12-01');
  assert.equal(prev[3].paid, 200);
});

test('review fixes: numbers, durations and dates from imports', () => {
  assert.equal(C.parseNumber('0.417'), 0.417);
  assert.equal(C.parseNumber('1.250'), 1.25);
  assert.equal(C.parseNumber('1.234.567'), 1234567);
  assert.equal(C.parseNumber('1.250,00'), 1250);
  assert.equal(C.parseDuration('1h30'), 1.5);
  assert.equal(C.parseDuration('45 mins'), 0.75);
  assert.equal(C.parseDuration('0.417'), 0.417);
  assert.equal(C.parseDate('DECEMBER 5, 2024'), '2024-12-05');
  assert.equal(C.parseDate('15th Jan 2024'), '2024-01-15');
  assert.equal(C.parseDate('12/31/99'), '1999-12-31');
  assert.equal(C.parseDate('03/15/26'), '2026-03-15');
});

test('review fixes: invoices, terms, statements, monthly bills and CSV safety', () => {
  const free = { id: 'z', clientId: 'a', number: '9', issueDate: '2026-01-01', dueDate: '2026-01-15', items: [{ qty: 1, rate: 100 }], discount: 100, status: 'sent' };
  const amt = C.invoiceAmount(free);
  assert.equal(amt, 0); assert.equal(C.invoiceStatus(free, [], '2026-03-01').status, 'paid');
  assert.equal(C.termsFor({ terms: 0 }, { terms: 14 }), 0);
  assert.equal(C.termsFor({ terms: '' }, { terms: 21 }), 21);
  assert.equal(C.termsFor({}, {}), 14);
  const st = { clients: [{ id: 'a', name: 'A' }], time: [], expenses: [], settings: {},
    invoices: [{ id: 'i1', clientId: 'a', number: '1', issueDate: '2026-01-01', dueDate: '2026-01-15', items: [{ qty: 1, rate: 100 }], status: 'sent' }],
    payments: [{ id: 'p1', invoiceId: 'i1', date: '2026-01-10', amount: 100 }] };
  const stmt = C.clientStatement(st, 'a', '2026-02-01');
  const rows = stmt.rows || stmt;
  assert.equal(rows.at(-1).balance, 0);
  const due = C.dueMonthlyExpenses([{ id: 'e', date: '2026-01-31', category: 'Software', amount: 10, note: 'Tool', monthly: true }, { id: 'f', date: '2026-02-28', category: 'Software', amount: 10, note: 'Tool', monthly: true }], '2026-04-30');
  assert.deepEqual(due.map(d => d.date), ['2026-03-31', '2026-04-30']);
  const csv = C.toCSV([["-1+cmd|' /C calc'!A0", '-12.5', '+1 555 0100']]);
  assert.match(csv, /^"?'-1\+cmd/);
  assert.match(csv, /,-12\.5,/);
});

test('review fixes: billing steps and late fees', () => {
  const st = { clients: [{ id: 'c', name: 'A', rate: 60 }], time: [{ id: 't', clientId: 'c', date: '2026-01-02', hours: 0.167, billable: true }], invoices: [], payments: [], expenses: [], settings: {} };
  const r = C.invoiceFromTime(st, 'c', { id: 'i', today: '2026-01-05', number: '1', roundTo: 10 });
  assert.equal(r.invoice.items[0].qty, 0.1667);
  const inv = { items: [{ qty: 1, rate: 1000 }, { desc: 'Late fee', qty: 1, rate: 16.5, lateFee: true }], salesTaxPct: 10 };
  assert.equal(C.invoiceAmount(inv), 1116.5);
});

test('the IRS mileage rate follows the date of the trip, including the change in July 2026', () => {
  assert.equal(C.irsMileRate('2026-06-30'), 0.725); assert.equal(C.irsMileRate('2026-07-01'), 0.76); assert.equal(C.irsMileRate('2027-01-01'), 0.765); assert.equal(C.irsMileRate('2025-12-31'), 0.70);
  assert.equal(C.irsMileRate('2028-01-01'), null); assert.equal(C.irsMileRate('2020-01-01'), null);
});

test('self-employment tax: the Social Security part stops at the year\'s limit', () => {
  const us = { taxMode: 'us', incomeTaxPct: 0, stateTaxPct: 0 };
  close(C.taxSetAside(10000, us, 2026).se, 1412.96); // under the limit nothing changes
  close(C.taxSetAside(300000, us, 2026).se, Math.round((184500 * 0.124 + 300000 * 0.9235 * 0.029) * 100) / 100);
});
