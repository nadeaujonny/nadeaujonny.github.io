// Run: node --test projects/rental-property-tracker/_tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const C = require('../app/common.js');
const R = require('../app/rental-core.js');
const S = require('../app/samples.js');
const months = y => C.monthsBetween(y + '-01', y + '-12');

test('lease days and proration', () => {
  const l = { unitId: 'u', start: '2026-08-15', end: '', rent: 3100 };
  assert.strictEqual(R.leaseDaysInMonth(l, '2026-08'), 17);
  assert.strictEqual(R.leaseDaysInMonth(l, '2026-07'), 0);
  assert.strictEqual(R.expectedRent([l], 'u', '2026-08'), 1700);
  assert.strictEqual(R.expectedRent([l], 'u', '2026-09'), 3100);
  const e = { unitId: 'u', start: '2025-01-01', end: '2026-02-14', rent: 2800 };
  assert.strictEqual(R.expectedRent([e], 'u', '2026-02'), 1400);
});

test('overlapping and broken leases are flagged', () => {
  const units = [{ id: 'u', name: 'Unit 1' }];
  const p = R.leaseProblems([
    { unitId: 'u', tenant: 'A', start: '2026-01-01', end: '2026-06-30', rent: 1000 },
    { unitId: 'u', tenant: 'B', start: '2026-06-01', end: '', rent: 1000 },
    { unitId: 'u', tenant: 'C', start: '2026-09-01', end: '2026-08-01', rent: 0 }
  ], units);
  assert.ok(p.some(x => /overlap/.test(x)));
  assert.ok(p.some(x => /ends before/.test(x)));
  assert.ok(p.some(x => /no rent/.test(x)));
});

test('sample year: totals, occupancy, collection and arrears', () => {
  const d = S.build(2026);
  const rep = R.buildReport(d, { months: months(2026), allocation: 'rent' });
  const T = rep.T;
  // income = all income entries
  const inc = d.txns.filter(t => R.CAT.get(t.cat).kind === 'income').reduce((s, t) => s + t.amount, 0);
  assert.ok(Math.abs(T.income - inc) < 0.02);
  // cash flow identity per property = sum of cash effects (deposits excluded from cash flow line)
  for (const p of rep.props) {
    const cash = d.txns.filter(t => t.propId === p.id && R.CAT.get(t.cat).kind !== 'deposit').reduce((s, t) => s + R.cashOf(t), 0);
    assert.ok(Math.abs(p.T.cashFlow - cash) < 0.02, p.name + ' ' + p.T.cashFlow + ' vs ' + cash);
  }
  // Unit B vacant Jul 1 - Aug 14: 45 of 365 days
  const ub = rep.units.find(u => u.id === 'u2');
  assert.strictEqual(ub.T.totalDays - ub.T.occDays, 45);
  assert.strictEqual(ub.status[6], 'vacant');
  // 31 days of July at the $2,195 market rent plus 14 of August
  assert.ok(Math.abs(ub.T.vacancyLoss - (2195 + 2195 * 14 / 31)) < 0.02, String(ub.T.vacancyLoss));
  assert.strictEqual(ub.status[7], 'paid');
  // #3: October partial, December unpaid, owes 1650 at year end
  const u5 = rep.units.find(u => u.id === 'u5');
  assert.strictEqual(u5.status[9], 'partial');
  assert.strictEqual(u5.status[11], 'unpaid');
  assert.strictEqual(u5.T.owed, 1650);
  // allocation by rent: unit cash flows add back up to the property's
  for (const p of rep.props) {
    const s = rep.units.filter(u => u.propId === p.id).reduce((a, u) => a + u.T.cashFlow, 0);
    assert.ok(Math.abs(s - p.T.cashFlow) < 0.5, p.name + ' units ' + s + ' vs ' + p.T.cashFlow);
  }
  // even allocation too
  const rep2 = R.buildReport(d, { months: months(2026), allocation: 'even' });
  for (const p of rep2.props) {
    const s = rep2.units.filter(u => u.propId === p.id).reduce((a, u) => a + u.T.cashFlow, 0);
    assert.ok(Math.abs(s - p.T.cashFlow) < 0.5);
  }
  assert.ok(T.occupancy > 0.9 && T.occupancy < 1);
  assert.ok(T.collection > 0.97 && T.collection < 1);
  // deposits held change: +2195 -1850 +1795 -1725
  assert.ok(Math.abs(T.deposits - 415) < 0.01);
});

test('Schedule E grouping adds up and NOI excludes interest and depreciation', () => {
  const d = S.build(2026);
  const rep = R.buildReport(d, { months: months(2026) });
  const se = R.scheduleE(rep);
  rep.props.forEach((p, j) => {
    assert.ok(Math.abs(se.lines[0].byProp[j] - p.T.income) < 0.02);
    assert.ok(Math.abs(se.totalExp[j] - (p.T.expense + p.T.noncash)) < 0.02);
    assert.ok(Math.abs(se.net[j] - p.T.taxable) < 0.02);
    assert.ok(Math.abs(p.T.noi - (p.T.income - p.T.expense + p.T.interest)) < 0.02);
  });
  const dep = se.lines.find(l => l.no === '18');
  assert.strictEqual(dep.total, 31300);
});

test('ledger CSV round trip', () => {
  const d = S.build(2026);
  const rows = R.ledgerRows(d, d.txns);
  const text = C.toCSV(rows);
  const fresh = { properties: [], leases: [], txns: [] };
  const res = R.parseLedger(C.parseCSV(text), fresh);
  assert.strictEqual(res.txns.length, d.txns.length);
  assert.strictEqual(res.created.props, 2);
  assert.strictEqual(res.created.units, 6);
  const sum = l => l.reduce((s, t) => s + t.amount, 0);
  assert.ok(Math.abs(sum(res.txns) - sum(d.txns)) < 0.05);
  assert.deepStrictEqual([...new Set(res.txns.map(t => t.cat))].sort(), [...new Set(d.txns.map(t => t.cat))].sort());
  assert.strictEqual(res.txns.filter(t => t.fromEscrow).length, d.txns.filter(t => t.fromEscrow).length);
});

test('bank import guesses', () => {
  assert.strictEqual(R.guessCategory('HOME DEPOT #1234', -54), 'repairs');
  assert.strictEqual(R.guessCategory('STATE FARM INS', -100), 'insurance');
  assert.strictEqual(R.guessCategory('COUNTY TAX COLLECTOR', -4000), 'taxes');
  assert.strictEqual(R.guessCategory('ZELLE FROM J SMITH', 1650), 'rent');
  assert.strictEqual(R.guessCategory('COINMACH LAUNDRY PAYOUT', 212), 'other_income');
  const d = S.build(2026);
  assert.strictEqual(R.guessUnit('ZELLE FROM M IBRAHIM', 1750, '2026-05-02', d.leases), 'u6');
  assert.strictEqual(R.guessUnit('MOBILE DEPOSIT', 1695, '2026-05-01', d.leases), 'u3');
});

test('record this month\'s rent skips units already paid', () => {
  const d = S.build(2026);
  d.txns = d.txns.filter(t => !(t.cat === 'rent' && t.date.startsWith('2026-12')));
  d.txns.push({ id: 'x', date: '2026-12-01', propId: 'p1', unitId: 'u1', cat: 'rent', amount: 2150 });
  const add = R.rentEntriesFor(d, '2026-12');
  assert.strictEqual(add.length, 5);
  assert.ok(add.every(t => t.unitId !== 'u1'));
});

test('mortgage amortization', () => {
  // $300,000 at 6% for 30 years: payment 1798.65; first month interest 1500.00, principal 298.65
  const pay = R.paymentFor(300000, 6, 360);
  assert.strictEqual(pay, 1798.65);
  const { rows } = R.amortize({ balance: 300000, rate: 6, payment: pay, first: '2026-01-31', count: 400 });
  assert.strictEqual(rows[0].interest, 1500);
  assert.strictEqual(rows[0].principal, 298.65);
  assert.strictEqual(rows[1].date, '2026-02-28');
  assert.ok(rows.length >= 359 && rows.length <= 361, String(rows.length));
  assert.ok(rows[rows.length - 1].balance === 0);
  const tooSmall = R.amortize({ balance: 300000, rate: 6, payment: 1000, first: '2026-01-01', count: 3 });
  assert.ok(tooSmall.error);
  assert.strictEqual(R.addMonths('2026-12-15', 1), '2027-01-15');
});

test('escrow: deposits are cash out, bills paid from escrow are expenses but not cash', () => {
  const d = { properties: [{ id: 'p', name: 'P', units: [{ id: 'u', name: 'U', rent: 1000 }] }], leases: [], txns: [
    { id: 1, date: '2026-01-01', propId: 'p', unitId: 'u', cat: 'rent', amount: 2000 },
    { id: 2, date: '2026-01-05', propId: 'p', unitId: '', cat: 'escrow', amount: 500 },
    { id: 3, date: '2026-04-10', propId: 'p', unitId: '', cat: 'taxes', amount: 1200, fromEscrow: true },
    { id: 4, date: '2026-04-11', propId: 'p', unitId: '', cat: 'repairs', amount: 100 }
  ] };
  const rep = R.buildReport(d, { months: C.monthsBetween('2026-01', '2026-12'), allocation: 'even' });
  const p = rep.props[0];
  assert.strictEqual(p.T.cashFlow, 2000 - 500 - 100);
  assert.strictEqual(p.T.expense, 1300);
  assert.strictEqual(p.T.noi, 700);
  assert.strictEqual(R.scheduleE(rep).lines.find(l => l.no === '16').total, 1200);
  assert.ok(Math.abs(rep.units[0].T.cashFlow - p.T.cashFlow) < 0.01);
});

test('rent roll CSV round trip and re-import skips existing leases', () => {
  const d = S.build(2026);
  const text = C.toCSV(R.rollRows(d));
  const fresh = { properties: [], leases: [], txns: [] };
  const st = R.parseRoll(C.parseCSV(text), fresh);
  assert.deepStrictEqual([st.props, st.units, st.leases], [2, 6, d.leases.length]);
  const again = R.parseRoll(C.parseCSV(text), fresh);
  assert.deepStrictEqual([again.props, again.units, again.leases, again.skipped], [0, 0, 0, d.leases.length]);
  const rep1 = R.buildReport(d, { months: C.monthsBetween('2026-01', '2026-12') });
  const rep2 = R.buildReport(fresh, { months: C.monthsBetween('2026-01', '2026-12') });
  assert.strictEqual(rep1.T.expected, rep2.T.expected);
  // a simple file from elsewhere, day-first dates
  const other = R.parseRoll(C.parseCSV('Building,Apt,Resident,Rent,Move in\nElm St,2B,K. Ito,1450,15/03/2026\n'), { properties: [], leases: [], txns: [] });
  assert.deepStrictEqual([other.props, other.units, other.leases], [1, 1, 1]);
});

test('fuzz: imports never throw on random CSV and the report stays finite', () => {
  const r = C.rng(7);
  const alphabet = 'abcXYZ019,;"\n $().-/';
  const rand = n => Array.from({ length: n }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
  for (let k = 0; k < 300; k++) {
    const head = k % 2 ? 'Property,Unit,Tenant,Lease start,Lease end,Rent,Deposit\n' : 'Date,Property,Unit,Category,Amount,Memo\n';
    const rows = C.parseCSV(head + rand(Math.floor(r() * 200)));
    const d = { properties: [], leases: [], txns: [] };
    if (k % 2) R.parseRoll(rows, d); else { const res = R.parseLedger(rows, d); if (res) d.txns = res.txns; }
    const rep = R.buildReport(d, { months: C.monthsBetween('2026-01', '2026-12') });
    assert.ok(Number.isFinite(rep.T.cashFlow) && (rep.T.occupancy === null || Number.isFinite(rep.T.occupancy)));
  }
});

test('OFX and QIF bank files read into plain dated amounts', () => {
  const C = require('../app/common.js');
  const ofx = 'OFXHEADER:100\n<OFX><BANKTRANLIST><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20270103<TRNAMT>1850.00<FITID>1<NAME>ZELLE FROM TENANT</STMTTRN><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20270105120000[-8:PST]<TRNAMT>-212.40<FITID>2<NAME>WATER &amp; POWER</STMTTRN></BANKTRANLIST></OFX>';
  assert.equal(C.statementKind(ofx), 'ofx');
  const a = C.readStatement(ofx);
  assert.deepEqual(a.map(x => [x.date, x.amount, x.desc]), [['2027-01-03', 1850, 'ZELLE FROM TENANT'], ['2027-01-05', -212.4, 'WATER & POWER']]);
  const qif = "!Type:Bank\nD1/3'27\nT1,850.00\nPZELLE FROM TENANT\n^\nD01/05/2027\nT-212.40\nPWATER\n^\n";
  assert.equal(C.statementKind(qif), 'qif');
  assert.deepEqual(C.readStatement(qif).map(x => [x.date, x.amount]), [['2027-01-03', 1850], ['2027-01-05', -212.4]]);
  assert.equal(C.statementKind('Date,Amount\n1/1/2027,5'), 'csv');
});

test('lease calendar has an end event and a renewal reminder for each future lease end', () => {
  const data = { properties: [{ id: 'p', name: 'Elm, Court; "A"', units: [{ id: 'u1', name: 'Unit 1' }, { id: 'u2', name: 'Unit 2' }] }],
    leases: [{ id: 'l1', unitId: 'u1', tenant: 'Pat Lee', start: '2026-03-01', end: '2027-02-28', rent: 1500 },
             { id: 'l2', unitId: 'u2', tenant: 'Old', start: '2025-01-01', end: '2026-06-30', rent: 1400 },
             { id: 'l3', unitId: 'u2', tenant: '', start: '2026-07-01', end: '', rent: 1450 }] };
  const cal = R.leaseCalendar(data, '2026-12-29', 60);
  assert.equal(cal.leases, 1);
  assert.match(cal.text, /^BEGIN:VCALENDAR\r\n/);
  assert.match(cal.text, /DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301/);
  assert.match(cal.text, /DTSTART;VALUE=DATE:20261230/); // 60 days before Feb 28
  assert.match(cal.text, /SUMMARY:Lease ends: Elm\\, Court\\; "A" · Unit 1 \(Pat Lee\)/);
  for (const line of cal.text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.equal((cal.text.match(/BEGIN:VEVENT/g) || []).length, 2);
});

test('tenant ledger charges prorated rent, takes payments and keeps a running balance', () => {
  const data = { properties: [{ id: 'p', name: 'P', units: [{ id: 'u', name: 'U' }] }],
    leases: [{ id: 'l', unitId: 'u', tenant: 'T', start: '2026-01-15', end: '2026-04-30', rent: 1550, deposit: 1550 }],
    txns: [
      { id: 'a', date: '2026-01-15', cat: 'deposit_in', amount: 1550, unitId: 'u' },
      { id: 'b', date: '2026-01-15', cat: 'rent', amount: 850, unitId: 'u' },
      { id: 'c', date: '2026-02-01', cat: 'rent', amount: 1550, unitId: 'u' },
      { id: 'd', date: '2026-03-08', cat: 'rent', amount: 1000, unitId: 'u' },
      { id: 'e', date: '2026-03-08', cat: 'late_fee', amount: 50, unitId: 'u' },
      { id: 'f', date: '2026-04-02', cat: 'rent', amount: 1550, unitId: 'u' }] };
  const tl = R.tenantLedger(data, data.leases[0], '2026-12-29');
  assert.equal(tl.rows.filter(r => r.kind === 'charge').length, 4);
  assert.equal(tl.rows[0].charge, 850); // 17 of 31 days of 1550
  assert.equal(tl.charged, 850 + 1550 * 3 + 50);
  assert.equal(tl.balance, 550); // March short by 550
  assert.equal(tl.deposit, 1550);
  assert.equal(tl.rows[tl.rows.length - 1].balance, 550);
  // records that start mid-lease don't invent years of unpaid rent
  const late = { properties: data.properties, leases: [{ id: 'm', unitId: 'u', start: '2023-05-01', end: '', rent: 1000 }], txns: [{ id: 'x', date: '2026-11-01', cat: 'rent', amount: 1000, unitId: 'u' }] };
  const t2 = R.tenantLedger(late, late.leases[0], '2026-12-15');
  assert.equal(t2.from, '2026-11-01'); assert.equal(t2.balance, 1000);
});

test('months after the as-of date are not due yet', () => {
  const S = require('../app/samples.js');
  const d = S.build(2026);
  const months = C.monthsBetween('2026-01', '2026-12');
  const full = R.buildReport(d, { months, allocation: 'rent' });
  const mid = R.buildReport(d, { months, allocation: 'rent', asOf: '2026-06-20' });
  assert.ok(mid.T.expected < full.T.expected * 0.6 && mid.T.expected > full.T.expected * 0.4);
  assert.ok(mid.T.owed <= full.T.owed);
  const u5 = mid.units.find(u => u.id === 'u5');
  assert.equal(u5.T.owed, 0); // October and December shortfalls are after June
  const none = R.buildReport(d, { months, allocation: 'rent', asOf: '2025-12-31' });
  assert.equal(none.T.occupancy, null); assert.equal(none.T.expected, 0);
});

test('late fee candidates follow the due day, grace days and recorded fees', () => {
  const S = require('../app/samples.js');
  const d = S.build(2026);
  const months = C.monthsBetween('2026-01', '2026-12');
  const c = R.lateFeeCandidates(d, months, '2026-12-29');
  // Santos (#3): March paid on the 12th but the fee was recorded; October partial; December unpaid
  assert.deepEqual(c.map(x => x.month), ['2026-10', '2026-12']);
  assert.ok(c.every(x => x.fee === 75));
  assert.deepEqual(R.lateFeeCandidates(d, months, '2026-12-05').map(x => x.month), ['2026-10']); // December still in grace
});

test('fuzz: ledgers, late fees, calendar and statements stay sane on random leases and entries', () => {
  const r = C.rng(11);
  const pick = a => a[Math.floor(r() * a.length)];
  const day = () => `202${5 + Math.floor(r() * 2)}-${C.pad(1 + Math.floor(r() * 12))}-${C.pad(1 + Math.floor(r() * 28))}`;
  for (let k = 0; k < 200; k++) {
    const units = [{ id: 'u1', name: 'A' }, { id: 'u2', name: 'B' }];
    const leases = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => { const s = day(); return { id: 'l' + i, unitId: pick(['u1', 'u2']), tenant: pick(['', 'X', 'Y,;"']), start: s, end: r() < 0.3 ? '' : C.addDays(s, Math.floor(r() * 500) - 50), rent: Math.round(r() * 3000), lateFee: pick([0, 50, 75]), graceDays: pick([0, 3, 5, undefined]), dueDay: pick([1, 5, 15, 28]) }; });
    const txns = Array.from({ length: Math.floor(r() * 40) }, (_, i) => ({ id: 't' + i, date: day(), propId: 'p', unitId: pick(['u1', 'u2', '']), cat: pick(['rent', 'late_fee', 'deposit_in', 'deposit_out', 'repairs']), amount: Math.round(r() * 300000) / 100 }));
    const d = { properties: [{ id: 'p', name: 'P', units }], leases, txns };
    for (const l of leases) {
      const tl = R.tenantLedger(d, l, '2026-12-29');
      assert.ok(Number.isFinite(tl.balance) && Number.isFinite(tl.deposit));
      if (tl.rows.length) assert.equal(tl.rows[tl.rows.length - 1].balance, tl.balance);
    }
    const lf = R.lateFeeCandidates(d, C.monthsBetween('2025-01', '2026-12'), '2026-12-29');
    assert.ok(lf.every(x => x.fee > 0 && x.deadline < '2026-12-29'));
    const cal = R.leaseCalendar(d, '2026-01-01', 60);
    assert.ok(cal.text.startsWith('BEGIN:VCALENDAR') && cal.text.trim().endsWith('END:VCALENDAR'));
    const rep = R.buildReport(d, { months: C.monthsBetween('2026-01', '2026-12'), asOf: '2026-07-15' });
    assert.ok(Number.isFinite(rep.T.owed) && rep.T.owed >= 0);
    const F = R.forecast(d, { asOf: '2026-12-29', months: 12 });
    assert.ok(F.months.length === 12 && [F.totals.signed, F.totals.renew].every(Number.isFinite) && F.totals.renew >= F.totals.signed - 0.01);
    assert.ok(F.totals.costs == null || Number.isFinite(F.totals.costs));
    assert.ok(R.vacantUnits(d, '2026-12-29').every(v => v.unit != null));
    const f = R.forecast(d, { asOf: '2026-03-10' });
    assert.equal(f.months.length, 12);
    // assuming renewals never lowers the rent, and every number is finite
    f.months.forEach((_, i) => { assert.ok(Number.isFinite(f.signed[i]) && f.renew[i] >= f.signed[i] - 0.01); if (f.cashRenew[i] != null) assert.ok(Number.isFinite(f.cashRenew[i])); });
  }
});

test('move-out statement nets the deposit against unpaid rent and deductions', () => {
  const led = { balance: 550, deposit: 1550 };
  const mo = R.moveOut(led, 'Carpet cleaning, 180\nBlind - $45.50\n\nKeys 1,000.00\nno number here');
  assert.deepEqual(mo.items.map(x => x.amount), [180, 45.5, 1000, 0]);
  assert.ok(mo.items[3].bad);
  assert.equal(mo.deductions, 1225.5);
  assert.equal(mo.refund, 0); assert.equal(mo.owed, 225.5);
  const ahead = R.moveOut({ balance: -100, deposit: 1000 }, 'Paint, 300');
  assert.equal(ahead.refund, 800);
});

test('turnovers: empty days, rent lost and make-ready costs between leases', () => {
  const S = require('../app/samples.js');
  const d = S.build(2026);
  const months = C.monthsBetween('2026-01', '2026-12');
  const t = R.turnovers(d, months, '2026-12-29');
  assert.deepEqual(t.map(x => [x.unitId, x.days]), [['u2', 45], ['u4', 0]]);
  assert.equal(t[0].cost, 450 + 920 + 59);
  const rep = R.buildReport(d, { months });
  const u2 = rep.units.find(u => u.id === 'u2');
  assert.ok(Math.abs(t[0].rentLost - u2.T.vacancyLoss) < 0.05); // same measure as the dashboard
});

test('forecast: signed leases vs every lease renewing, and trailing average costs', () => {
  const data = {
    properties: [{ id: 'p', name: 'P', units: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] }],
    leases: [
      { id: 'l1', unitId: 'a', tenant: 'T1', start: '2025-01-01', end: '2026-02-28', rent: 1000 },
      { id: 'l2', unitId: 'b', tenant: 'T2', start: '2025-06-01', end: '2026-01-31', rent: 2000 },
      { id: 'l3', unitId: 'b', tenant: 'T3', start: '2026-03-01', end: '2027-02-28', rent: 2100 }
    ],
    txns: [
      { id: 't1', date: '2025-10-03', propId: 'p', cat: 'repairs', amount: 300 },
      { id: 't2', date: '2025-11-03', propId: 'p', cat: 'mortgage_interest', amount: 600 },
      { id: 't3', date: '2025-11-03', propId: 'p', cat: 'mortgage_principal', amount: 400 },
      { id: 't4', date: '2025-12-05', propId: 'p', cat: 'rent', unitId: 'a', amount: 1000 },
      { id: 't5', date: '2025-12-20', propId: 'p', cat: 'insurance', amount: 900 }
    ]
  };
  const f = R.forecast(data, { asOf: '2025-12-15', months: 4 });
  assert.deepEqual(f.months, ['2026-01', '2026-02', '2026-03', '2026-04']);
  assert.deepEqual(f.signed, [3000, 1000, 2100, 2100]);
  // A renews at 1000 from March; B's lease ends Jan 31 and the next one starts Mar 1, so February is assumed at 2000
  assert.deepEqual(f.renew, [3000, 3000, 3100, 3100]);
  assert.deepEqual(f.ending.map(e => e.unit), ['B', 'A']);
  // costs: Oct and Nov only (the current month isn't averaged): repairs 300 / 2 months, mortgage 1000 / 2
  assert.equal(f.basisMonths, 2); assert.equal(f.opex, 150); assert.equal(f.debt, 500);
  assert.deepEqual(f.cashSigned, [2350, 350, 1450, 1450]);
});

test('vacant units: since when, how long, and whether a lease is signed', () => {
  const data = {
    properties: [{ id: 'p', name: 'P', units: [{ id: 'a', name: 'A', rent: 1500 }, { id: 'b', name: 'B', rent: 1600 }, { id: 'c', name: 'C' }] }],
    leases: [
      { id: 'l1', unitId: 'a', start: '2025-01-01', end: '2026-05-31', rent: 1400 },
      { id: 'l2', unitId: 'b', start: '2025-01-01', end: '2026-05-31', rent: 1500 },
      { id: 'l3', unitId: 'b', start: '2026-07-01', end: '', rent: 1600 }
    ], txns: []
  };
  const v = R.vacantUnits(data, '2026-06-10');
  assert.deepEqual(v.map(x => [x.unit, x.since, x.days, x.next]), [['A', '2026-06-01', 9, null], ['B', '2026-06-01', 9, '2026-07-01']]);
  assert.equal(R.vacantUnits(data, '2026-07-02').length, 1);
});

test('a late payment counts for its own month, not the next one too', () => {
  const lease = { id: 'l', unitId: 'u', start: '2026-01-01', end: '', rent: 1000, lateFee: 50, graceDays: 5, dueDay: 1 };
  const rent = (id, date) => ({ id, date, propId: 'p', unitId: 'u', cat: 'rent', amount: 1000 });
  const d = { properties: [{ id: 'p', name: 'P', units: [{ id: 'u', name: 'A' }] }], leases: [lease], txns: [rent('1', '2026-01-02'), rent('2', '2026-02-25')] };
  // February paid late on the 25th, March never paid: both months are late, not February alone
  assert.deepEqual(R.lateFeeCandidates(d, C.monthsBetween('2026-01', '2026-03'), '2026-04-01').map(x => x.month), ['2026-02', '2026-03']);
  // rent paid in late December for January still counts for January
  d.txns = [rent('1', '2025-12-28'), rent('2', '2026-02-01')];
  assert.deepEqual(R.lateFeeCandidates(d, C.monthsBetween('2026-01', '2026-02'), '2026-03-01').map(x => x.month), []);
});

test('rent filed under a unit of another property still counts as collected, and paid-ahead rent does not lift the rate', () => {
  const d = { properties: [{ id: 'p', name: 'P', units: [{ id: 'u', name: 'A' }] }, { id: 'q', name: 'Q', units: [{ id: 'v', name: 'B' }] }],
    leases: [{ id: 'l', unitId: 'u', start: '2026-01-01', end: '', rent: 1000 }],
    txns: [{ id: '1', date: '2026-01-02', propId: 'q', unitId: 'u', cat: 'rent', amount: 1000 }, { id: '2', date: '2026-02-01', propId: 'p', unitId: 'u', cat: 'rent', amount: 1000 }, { id: '3', date: '2026-03-01', propId: 'p', unitId: 'u', cat: 'rent', amount: 1000 }] };
  const rep = R.buildReport(d, { months: C.monthsBetween('2026-01', '2026-03'), asOf: '2026-02-15' });
  assert.equal(rep.T.collected >= 2000, true);
  const u = rep.units.find(x => x.id === 'u');
  assert.ok(u.T.collection <= 1);
});

test('unit guess matches tenant names as whole words, then rent among same-name tenants', () => {
  const L = (id, unitId, tenant, rent) => ({ id, unitId, tenant, rent, start: '2026-01-01', end: '' });
  const leases = [L('1', 'a', 'Lee', 1500), L('2', 'b', 'Kathleen Moss', 1600), L('3', 'c', 'Sam Park', 1700), L('4', 'd', 'Jo Park', 1800)];
  assert.equal(R.guessUnit('ZELLE FROM KATHLEEN MOSS', 1600, '2026-03-01', leases), 'b');
  assert.equal(R.guessUnit('ZELLE FROM LEE', 1234, '2026-03-01', leases), 'a');
  assert.equal(R.guessUnit('ZELLE FROM PARK', 1800, '2026-03-01', leases), 'd');
  assert.equal(R.guessUnit('ZELLE FROM PARK', 999, '2026-03-01', leases), '');
});

test('category guesses: short words as whole words, power bills are utilities not repairs', () => {
  const g = d => R.guessCategory(d, -100);
  assert.equal(g('SO CAL EDISON ELECTRIC BILL'), 'utilities');
  assert.equal(g('ABC ELECTRICIAN'), 'repairs');
  assert.equal(g('SHOALWATER LLC'), 'other_expense');
  assert.equal(g('HOA DUES'), 'hoa');
  assert.equal(g('FACEBOOK ADS'), 'advertising');
});

test('ledger counts rent and deposit paid at signing; turnover month gets one rent entry per tenant; neighbours stay apart', () => {
  const units = [{ id: 'u', name: 'A', rent: 2000 }, { id: 'v', name: 'B', rent: 2000 }];
  const tx = (id, date, cat, amount) => ({ id, date, propId: 'p', unitId: 'u', cat, amount });
  const lease = { id: 'l', unitId: 'u', tenant: 'New', start: '2026-03-01', end: '', rent: 2000, deposit: 2000 };
  let d = { properties: [{ id: 'p', name: 'P', units }], leases: [lease], txns: [tx('1', '2026-02-25', 'rent', 2000), tx('2', '2026-02-25', 'deposit_in', 2000)] };
  const tl = R.tenantLedger(d, lease, '2026-03-15');
  assert.equal(tl.balance, 0); assert.equal(tl.deposit, 2000);
  // turnover mid-June: two entries, each tenant's share
  const old = { id: 'o', unitId: 'u', tenant: 'Old', start: '2025-01-01', end: '2026-06-15', rent: 2000, dueDay: 1 };
  const nu = { id: 'n', unitId: 'u', tenant: 'New', start: '2026-06-16', end: '', rent: 2000, dueDay: 1 };
  d = { properties: [{ id: 'p', name: 'P', units: [units[0]] }], leases: [old, nu], txns: [] };
  const es = R.rentEntriesFor(d, '2026-06');
  assert.deepEqual(es.map(e => [e.date, e.amount, e.memo]), [['2026-06-01', 1000, 'Rent - Old'], ['2026-06-16', 1000, 'Rent - New']]);
  // the new tenant's payment before move-in doesn't pay the old tenant's last month
  const o2 = { id: 'o', unitId: 'u', start: '2025-01-01', end: '2026-06-30', rent: 2000, lateFee: 50, graceDays: 5, dueDay: 1 };
  const n2 = { id: 'n', unitId: 'u', start: '2026-07-01', end: '', rent: 2000, lateFee: 50, graceDays: 5, dueDay: 1 };
  d = { properties: [{ id: 'p', name: 'P', units: [units[0]] }], leases: [o2, n2], txns: [tx('a', '2026-05-01', 'rent', 2000), tx('b', '2026-06-28', 'rent', 2000)] };
  assert.deepEqual(R.lateFeeCandidates(d, ['2026-05', '2026-06', '2026-07'], '2026-08-01').map(x => x.month), ['2026-06']);
  // a unit vacant all year shares property costs by its market rent for the same months
  d = { properties: [{ id: 'p', name: 'P', units }], leases: [{ id: 'z', unitId: 'u', start: '2026-01-01', end: '', rent: 2000 }], txns: [] };
  const w = R.unitWeights(d.properties[0], d.leases, C.monthsBetween('2026-01', '2026-12'), 'rent');
  assert.ok(Math.abs(w.get('u') - 0.5) < 1e-9 && Math.abs(w.get('v') - 0.5) < 1e-9);
});

test('ledger CSV keeps "paid from escrow" through export and import', () => {
  const d = { properties: [{ id: 'p', name: 'Elm', units: [] }], leases: [], txns: [{ id: '1', date: '2026-04-10', propId: 'p', unitId: '', cat: 'taxes', amount: 3000, fromEscrow: true }, { id: '2', date: '2026-05-01', propId: 'p', unitId: '', cat: 'repairs', amount: 200 }] };
  const back = R.parseLedger(C.parseCSV(C.toCSV(R.ledgerRows(d, d.txns))), { properties: [], leases: [], txns: [] });
  assert.deepEqual(back.txns.map(t => !!t.fromEscrow), [true, false]);
});

test('turnovers skip same-tenant renewals and count only days so far; refunds after move-out stay with the old tenant; bad roll dates skipped', () => {
  const units = [{ id: 'u', name: 'A', rent: 0 }];
  const tx = (id, date, cat, amount) => ({ id, date, propId: 'p', unitId: 'u', cat, amount });
  let d = { properties: [{ id: 'p', name: 'P', units }], leases: [{ id: '1', unitId: 'u', tenant: 'Kim', start: '2025-07-01', end: '2026-06-30', rent: 1800 }, { id: '2', unitId: 'u', tenant: 'Kim', start: '2026-07-01', end: '', rent: 1850 }], txns: [] };
  assert.equal(R.turnovers(d, C.monthsBetween('2026-01', '2026-12'), '2026-12-29').length, 0);
  d.leases = [{ id: '1', unitId: 'u', tenant: 'Old', start: '2025-01-01', end: '2026-11-30', rent: 1800 }, { id: '2', unitId: 'u', tenant: 'New', start: '2027-02-01', end: '', rent: 1900, deposit: 1900 }];
  const to = R.turnovers(d, C.monthsBetween('2026-01', '2026-12'), '2026-12-29');
  assert.equal(to[0].days, 29);
  // vacancy loss priced at the lease rent when the unit has no market rent
  const rep = R.buildReport(d, { months: ['2026-12'], asOf: '2026-12-29' });
  assert.ok(rep.T.vacancyLoss > 1700);
  // deposit refunded two weeks after the old lease ended
  const oldL = { id: 'o', unitId: 'u', tenant: 'Old', start: '2025-07-01', end: '2026-06-30', rent: 1500 }, newL = { id: 'n', unitId: 'u', tenant: 'New', start: '2026-07-01', end: '', rent: 1500 };
  d = { properties: [{ id: 'p', name: 'P', units }], leases: [oldL, newL], txns: [tx('a', '2025-06-25', 'deposit_in', 1500), tx('b', '2026-06-28', 'deposit_in', 1500), tx('c', '2026-07-15', 'deposit_out', 1500)] };
  assert.equal(R.tenantLedger(d, oldL, '2026-12-29').deposit, 0);
  assert.equal(R.tenantLedger(d, newL, '2026-12-29').deposit, 1500);
  const st = R.parseRoll(C.parseCSV('Property,Unit,Tenant,Lease start,Lease end,Lease rent\nElm,1,Ann,2026-03-01,2025-02-28,1500\n'), { properties: [], leases: [], txns: [] });
  assert.equal(st.leases, 0); assert.equal(st.badDates, 1);
});

test('rent paid a few days early counts for the month it is for', () => {
  const lease = { id: 'l', unitId: 'u', start: '2026-01-01', end: '', rent: 2000 };
  const tx = (id, date) => ({ id, date, propId: 'p', unitId: 'u', cat: 'rent', amount: 2000 });
  const d = { properties: [{ id: 'p', name: 'P', units: [{ id: 'u', name: 'A', rent: 2000 }] }], leases: [lease], txns: [tx('1', '2025-12-29'), tx('2', '2026-02-01'), tx('3', '2026-02-27')] };
  const rep = R.buildReport(d, { months: C.monthsBetween('2026-01', '2026-03'), asOf: '2026-03-10' });
  const u = rep.units[0];
  assert.deepEqual(u.status, ['paid', 'paid', 'paid']);
  assert.equal(u.T.owed, 0);
  assert.deepEqual(u.collected, [0, 4000, 0]); // cash still shows when it arrived
});

test('rent roll from property software: property heading rows, Lease From/To, vacant rows and totals', () => {
  const csv = 'Unit,Tenant,Status,Market Rent,Rent,Deposit,Lease From,Lease To\n-> Harbor Apartments,,,,,,,\n1A,Jane Roe,Current,1600,1550,1550,01/06/2026,31/05/2027\n1B,VACANT,Vacant-Unrented,1600,,,,\nTotal Harbor Apartments,,,3200,1550,1550,,\nElm Duplex,,,,,,,\nUpper,Sam Poe,Current,1200,1200,1200,01/03/2026,28/02/2027\n';
  const d = { properties: [], leases: [], txns: [] };
  const st = R.parseRoll(C.parseCSV(csv), d);
  assert.deepEqual(d.properties.map(p => p.name + ':' + p.units.map(u => u.name).join(',')), ['Harbor Apartments:1A,1B', 'Elm Duplex:Upper']);
  assert.deepEqual(d.leases.map(l => [l.tenant, l.start, l.end, l.rent]), [['Jane Roe', '2026-06-01', '2027-05-31', 1550], ['Sam Poe', '2026-03-01', '2027-02-28', 1200]]);
  assert.equal(st.leases, 2);
  const d2 = { properties: [], leases: [], txns: [] };
  R.parseRoll(C.parseCSV('Rent Roll\nAs of 12/29/2026\n\nUnit,Tenant,Rent,Lease Start,Lease End\nOak Court - 2,Ann,900,2026-01-01,2026-12-31\n'), d2);
  assert.deepEqual(d2.properties.map(p => p.name + ':' + p.units[0].name), ['Oak Court:2']);
});

test('rent roll without a property column: a vacant unit listed with only its number stays a unit', () => {
  const csv = 'Unit,Tenant,Rent,Lease Start,Lease End\nHarbor Apartments,,,,\n1A,Jane,1500,2026-01-01,2026-12-31\n2B,,,,\nUnit 3,Bo,1400,2026-02-01,\n';
  const d = { properties: [], leases: [], txns: [] };
  R.parseRoll(C.parseCSV(csv), d);
  assert.deepEqual(d.properties.map(p => p.name + ':' + p.units.map(u => u.name).join(',')), ['Harbor Apartments:1A,2B,Unit 3']);
});

test('bank import guesses: water, internet and pest control bills, paint, and money back that is not rent', () => {
  assert.equal(R.guessCategory('CITY OF SPRINGFIELD WATER', -80), 'utilities');
  assert.equal(R.guessCategory('COMCAST', -60), 'utilities');
  assert.equal(R.guessCategory('ORKIN PEST', -90), 'repairs');
  assert.equal(R.guessCategory('SHERWIN WILLIAMS', -80), 'repairs');
  assert.equal(R.guessCategory('ESCROW REFUND', 200), 'other_income');
  assert.equal(R.guessCategory('ZELLE FROM JANE ROE', 1500), 'rent');
});
