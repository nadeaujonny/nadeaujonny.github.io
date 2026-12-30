// node --test projects/subscription-tracker/tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../app/core.js';

const DAY = 86400000;
const d = (y, m, day) => new Date(Date.UTC(y, m - 1, day));
const t = (date, desc, amount) => ({ date, desc, merchantRaw: desc, amount, file: 'x' });
function monthly(desc, amount, from, n, day = 5, f = (i) => amount) { const out = []; for (let i = 0; i < n; i++) { const y = from[0] + Math.floor((from[1] - 1 + i) / 12), m = ((from[1] - 1 + i) % 12) + 1; out.push(t(d(y, m, day), desc, f(i))); } return out; }

test('merchant names are cleaned of card noise', () => {
  assert.equal(C.cleanMerchant('SQ *BLUE BOTTLE COF 4821 OAKLAND CA 12/03'), 'BLUE BOTTLE COF');
  assert.equal(C.cleanMerchant('NETFLIX.COM 866-579-7172 CA'), 'NETFLIX');
  assert.equal(C.cleanMerchant('PURCHASE AUTHORIZED ON 03/12 TRADER JOE S #123 TORRANCE CA S386071553 CARD 4821'), 'TRADER JOE S');
  assert.equal(C.knownService('GOOGLE *YouTubePremium g.co/helppay#')?.name, 'YouTube Premium');
  assert.equal(C.knownService('APPLE.COM/BILL 866-712-7753 CA')?.name, 'Apple');
  assert.equal(C.knownService('DOORDASH DASHPASS SAN FRANCISCO CA')?.name, 'DashPass');
});
test('column detection for common bank layouts', () => {
  const chase = C.detectBankColumns(['Details', 'Posting Date', 'Description', 'Amount', 'Type', 'Balance', 'Check or Slip #']);
  assert.equal(chase.date, 'Posting Date'); assert.equal(chase.desc, 'Description'); assert.equal(chase.amount, 'Amount');
  const cap1 = C.detectBankColumns(['Transaction Date', 'Posted Date', 'Card No.', 'Description', 'Category', 'Debit', 'Credit']);
  assert.equal(cap1.date, 'Transaction Date'); assert.equal(cap1.debit, 'Debit'); assert.equal(cap1.credit, 'Credit');
  const apple = C.detectBankColumns(['Transaction Date', 'Clearing Date', 'Description', 'Merchant', 'Category', 'Type', 'Amount (USD)', 'Purchased By']);
  assert.equal(apple.merchant, 'Merchant'); assert.equal(apple.amount, 'Amount (USD)');
});
test('sign convention: checking (negative out) and card (positive out)', () => {
  const neg = C.readBankFile('Date,Description,Amount\n01/05/2026,NETFLIX.COM,-15.49\n01/06/2026,PAYROLL ACME,2000.00\n01/07/2026,STARBUCKS,-5.10\n', 'a');
  assert.equal(neg.polarity, 'negative'); assert.equal(neg.txns[0].amount, 15.49); assert.equal(neg.txns[1].amount, -2000);
  const pos = C.readBankFile('Date,Description,Amount\n01/05/2026,NETFLIX.COM,15.49\n01/06/2026,ONLINE PAYMENT - THANK YOU,-500.00\n01/07/2026,STARBUCKS,5.10\n', 'b');
  assert.equal(pos.polarity, 'positive'); assert.equal(pos.txns[0].amount, 15.49);
  const split = C.readBankFile('Transaction Date,Description,Debit,Credit\n2026-01-05,NETFLIX.COM,15.49,\n2026-01-06,REFUND,,4.00\n', 'c');
  assert.equal(split.txns[0].amount, 15.49); assert.equal(split.txns[1].amount, -4);
});
test('monthly subscription found, with next date and yearly cost', () => {
  const tx = monthly('NETFLIX.COM 866-579-7172 CA', 15.49, [2026, 1], 6);
  const { series } = C.findRecurring(tx);
  assert.equal(series.length, 1);
  const s = series[0];
  assert.equal(s.name, 'Netflix'); assert.equal(s.cadence.key, 'monthly'); assert.equal(s.active, true);
  assert.ok(Math.abs(s.yearly - 15.49 * 12) < 0.2);
  assert.equal(C.ymd(s.nextDate), '2026-07-05');
});
test('price increase is flagged with the extra yearly cost', () => {
  const tx = monthly('SPOTIFY USA', 11.99, [2025, 6], 12, 14, (i) => i < 8 ? 11.99 : 12.99);
  const s = C.findRecurring(tx).series[0];
  const f = s.flags.find(x => x.type === 'increase');
  assert.ok(f); assert.ok(Math.abs(f.extraYearly - 12) < 0.1);
  assert.equal(s.lastAmount, 12.99);
});
test('random shopping is not a subscription, even at a regular store', () => {
  const tx = [];
  for (let i = 0; i < 52; i++) tx.push(t(new Date(d(2026, 1, 4).getTime() + i * 7 * DAY), 'TRADER JOE S #123 TORRANCE CA', 40 + ((i * 37) % 50)));
  for (let i = 0; i < 40; i++) tx.push(t(new Date(d(2026, 1, 1).getTime() + i * 9 * DAY), 'TARGET T-1234', [12.5, 30, 12.5, 44.1, 9.99][i % 5]));
  assert.equal(C.findRecurring(tx).series.length, 0);
});
test('transfers, rent by Zelle and card payments are left out', () => {
  const tx = [...monthly('Zelle payment to Landlord', 2100, [2026, 1], 8), ...monthly('AUTOMATIC PAYMENT - THANK YOU', 500, [2026, 1], 8)];
  assert.equal(C.findRecurring(tx).series.length, 0);
});
test('two plans billed under one name are split (Apple)', () => {
  const tx = [...monthly('APPLE.COM/BILL', 2.99, [2026, 1], 10, 17), ...monthly('APPLE.COM/BILL', 6.99, [2026, 1], 10, 25)];
  const s = C.findRecurring(tx).series;
  assert.equal(s.length, 2);
  assert.deepEqual(s.map(x => x.lastAmount).sort(), [2.99, 6.99]);
});
test('a monthly fee and a yearly fee at the same gym are two charges', () => {
  const tx = [...monthly('PLANET FITNESS 844', 24.99, [2025, 1], 24, 1), t(d(2025, 6, 18), 'PLANET FITNESS ANNUAL FEE', 49), t(d(2026, 6, 18), 'PLANET FITNESS ANNUAL FEE', 49)];
  const s = C.findRecurring(tx).series;
  assert.equal(s.length, 2);
  assert.equal(s.find(x => x.lastAmount === 49).cadence.key, 'yearly');
});
test('a varying utility bill is a bill, not a subscription', () => {
  const tx = monthly('SO CAL EDISON CO BILL PAYMT', 0, [2025, 1], 14, 12, (i) => [92, 84, 71, 66, 88, 131, 178, 189, 152, 97, 74, 89][i % 12]);
  const s = C.findRecurring(tx).series;
  assert.equal(s.length, 1); assert.equal(s[0].kind, 'bill');
});
test('stopped subscriptions are marked as looking cancelled and not counted', () => {
  const tx = [...monthly('PEACOCK', 7.99, [2025, 1], 6), ...monthly('NETFLIX.COM', 15.49, [2025, 1], 14)];
  const { series } = C.findRecurring(tx);
  const p = series.find(x => x.name === 'Peacock');
  assert.equal(p.active, false);
  const S = C.summarize(series);
  assert.equal(S.subsCount, 1);
});
test('double charge, overlap and unused membership flags', () => {
  const tx = [
    ...monthly('HULU 877', 9.99, [2026, 1], 10, 22), t(d(2026, 9, 24), 'HULU 877', 9.99),
    ...monthly('NETFLIX.COM', 17.99, [2026, 1], 10, 9),
    ...monthly('DOORDASH DASHPASS', 9.99, [2026, 1], 10, 2),
    t(d(2026, 2, 10), 'DOORDASH*CHIPOTLE', 22.40), t(d(2026, 3, 10), 'DOORDASH*CHIPOTLE', 19.10),
  ];
  const { series } = C.findRecurring(tx);
  const hulu = series.find(s => s.name === 'Hulu');
  assert.ok(hulu.flags.some(f => f.type === 'double'));
  assert.ok(hulu.flags.some(f => f.type === 'overlap'));
  const dp = series.find(s => s.name === 'DashPass');
  assert.ok(dp.flags.some(f => f.type === 'unused'), 'no DoorDash orders in the last 60 days');
});
test('membership in use is not flagged unused', () => {
  const tx = [...monthly('UBER *ONE MEMBERSHIP', 9.99, [2026, 1], 6, 3), ...monthly('UBER *TRIP HELP.UBER.COM', 18, [2026, 1], 6, 20, (i) => 15 + i)];
  const s = C.findRecurring(tx).series.find(x => x.name === 'Uber One');
  assert.ok(s); assert.ok(!s.flags.some(f => f.type === 'unused'));
});
test('yearly subscription needs two charges and gets a renewal heads-up', () => {
  const tx = [t(d(2025, 2, 1), 'NORDVPN NORDSEC.COM', 99), t(d(2026, 2, 1), 'NORDVPN NORDSEC.COM', 99), ...monthly('STARBUCKS', 5, [2025, 1], 13, 15, (i) => 4 + i * 0.37)];
  const { series } = C.findRecurring(tx, { asOf: d(2027, 1, 10) });
  const n = series.find(s => s.name === 'NordVPN');
  assert.equal(n.cadence.key, 'yearly');
  assert.ok(n.flags.some(f => f.type === 'renewal'));
});
test('upcoming list and calendar file', () => {
  const tx = monthly('NETFLIX.COM', 15.49, [2026, 1], 6);
  const r = C.findRecurring(tx);
  assert.equal(C.upcoming(r.series, r.asOf, 45).length, 1);
  const up = C.upcoming(r.series, r.asOf, 70);
  assert.deepEqual(up.map(u => C.ymd(u.date)), ['2026-07-05', '2026-08-05']);
  const ics = C.toICS(up, new Date(Date.UTC(2026, 6, 1)));
  assert.match(ics, /BEGIN:VCALENDAR/); assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2); assert.match(ics, /DTSTART;VALUE=DATE:20260705/);
});
test('monthly dates keep the day of the month', () => {
  const cad = C.CADENCES.find(c => c.key === 'monthly');
  assert.equal(C.ymd(C.addCycles(d(2026, 1, 31), cad, 1)), '2026-02-28');
  assert.equal(C.ymd(C.addCycles(d(2026, 1, 31), cad, 2)), '2026-03-31');
  assert.equal(C.ymd(C.addCycles(d(2026, 12, 15), C.CADENCES.find(c => c.key === 'yearly'), 1)), '2027-12-15');
});
test('irregular repeats are offered as maybe-recurring and can be counted', () => {
  const tx = [t(d(2026, 2, 3), 'SQ *SUNSET YOGA STUDIO CA', 60), t(d(2026, 4, 19), 'SQ *SUNSET YOGA STUDIO CA', 60), t(d(2026, 9, 2), 'SQ *SUNSET YOGA STUDIO CA', 60)];
  const r = C.findRecurring(tx);
  assert.equal(r.series.length, 0);
  assert.equal(r.candidates.length, 1); assert.equal(r.candidates[0].count, 3);
  const r2 = C.findRecurring(tx, { force: new Set([r.candidates[0].key]) });
  assert.equal(r2.series.length, 1); assert.equal(r2.series[0].confidence, 'yours'); assert.equal(r2.candidates.length, 0);
});
test('sample file: finds exactly the planted recurring charges', () => {
  const r = C.readBankFile(readFileSync(new URL('../app/sample/sample-checking.csv', import.meta.url), 'utf8'), 'sample');
  const { series } = C.findRecurring(r.txns);
  const names = series.map(s => s.name.replace(/ ·.*/, '')).sort();
  const expected = ['Adobe', 'Amazon Prime', 'Apple', 'Apple', 'DashPass', 'Dropbox', 'Duolingo', 'Electric', 'GEICO', 'Google One', 'Hulu', 'Max', 'Netflix', 'New York Times', 'NordVPN', 'Paramount+', 'Peacock', 'Planet Fitness', 'Planet Fitness', 'SiriusXM', 'Spotify', 'Verizon', 'Xfinity'].sort();
  assert.deepEqual(names, expected);
  assert.deepEqual(C.findRecurring(r.txns).candidates.map(c => c.name), ['Sunset Yoga Studio']);
  const card = C.readBankFile(readFileSync(new URL('../app/sample/sample-card-positive-charges.csv', import.meta.url), 'utf8'), 'card');
  assert.equal(card.polarity, 'positive');
});

test('Bank of America style file with a summary block above the header', () => {
  const text = 'Description,,Summary Amt.\nBeginning balance as of 01/01/2026,,"1,000.00"\nTotal credits,,"2,000.00"\n\nDate,Description,Amount,Running Bal.\n01/05/2026,NETFLIX.COM,-15.49,984.51\n02/05/2026,NETFLIX.COM,-15.49,969.02\n03/05/2026,NETFLIX.COM,-15.49,953.53\n';
  const r = C.readBankFile(text, 'boa');
  assert.equal(r.txns.length, 3); assert.equal(r.txns[0].amount, 15.49);
  assert.equal(C.findRecurring(r.txns).series[0].name, 'Netflix');
});
test('Wells Fargo style file with no header row', () => {
  const text = '"01/05/2026","-15.49","*","","NETFLIX.COM 866-579-7172 CA"\n"01/09/2026","2000.00","*","","PAYROLL ACME"\n"02/05/2026","-15.49","*","","NETFLIX.COM 866-579-7172 CA"\n';
  const r = C.readBankFile(text, 'wf');
  assert.equal(r.txns.length, 3);
  assert.equal(r.txns[0].desc, 'NETFLIX.COM 866-579-7172 CA'); assert.equal(r.txns[0].amount, 15.49); assert.equal(r.txns[1].amount, -2000);
});
test('American Express style file (charges positive, extra columns)', () => {
  const text = 'Date,Description,Card Member,Account #,Amount\n01/05/2026,SPOTIFY USA,A MEMBER,-12345,11.99\n01/20/2026,AUTOPAY PAYMENT - THANK YOU,A MEMBER,-12345,-300.00\n02/05/2026,SPOTIFY USA,A MEMBER,-12345,11.99\n';
  const r = C.readBankFile(text, 'amex');
  assert.equal(r.polarity, 'positive'); assert.equal(r.txns[0].amount, 11.99); assert.equal(r.txns[1].amount, -300);
});

test('OFX / QFX bank downloads are read, with or without closing tags', () => {
  const sgml = 'OFXHEADER:100\nDATA:OFXSGML\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>\n<STMTTRN>\n<TRNTYPE>DEBIT\n<DTPOSTED>20260109120000[-8:PST]\n<TRNAMT>-15.49\n<FITID>1\n<NAME>NETFLIX.COM\n<MEMO>866-579-7172 CA\n<STMTTRN>\n<TRNTYPE>CREDIT\n<DTPOSTED>20260115\n<TRNAMT>2000.00\n<NAME>PAYROLL ACME\n<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260209<TRNAMT>-15.49<NAME>NETFLIX.COM</STMTTRN>\n<STMTTRN><DTPOSTED>20260309<TRNAMT>-15.49<NAME>NETFLIX.COM</NAME></STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>';
  const r = C.readBankFile(sgml, 'bank.qfx');
  assert.equal(r.txns.length, 4);
  assert.equal(r.txns[0].amount, 15.49); assert.equal(r.txns[0].desc, 'NETFLIX.COM 866-579-7172 CA'); assert.equal(r.txns[1].amount, -2000);
  assert.equal(C.ymd(r.txns[0].date), '2026-01-09');
  assert.equal(C.findRecurring(r.txns).series[0].name, 'Netflix');
});
test('amounts with a typographic minus are read as money out', () => {
  const r = C.readBankFile('Date,Description,Amount\n01/05/2026,NETFLIX.COM,\u221215.49\n01/06/2026,PAYROLL ACME,2000.00\n02/05/2026,NETFLIX.COM,\u221215.49\n', 'x');
  assert.equal(r.txns[0].amount, 15.49);
});

test('overlapping exports of one account are not counted twice', () => {
  const t = (d, a, desc) => ({ date: new Date(d + 'T00:00:00Z'), amount: a, desc });
  const a = { name: 'jan-jun.csv', txns: [t('2026-03-01', 15.49, 'NETFLIX'), t('2026-03-02', 4, 'COFFEE'), t('2026-03-02', 4, 'COFFEE')] };
  const b = { name: 'mar-dec.csv', txns: [t('2026-03-01', 15.49, 'Netflix '), t('2026-03-02', 4, 'COFFEE'), t('2026-03-02', 4, 'COFFEE'), t('2026-03-02', 4, 'COFFEE'), t('2026-04-01', 15.49, 'NETFLIX')] };
  const r = C.mergeFiles([a, b]);
  assert.equal(r.txns.length, 5); // 3 from a, plus a third coffee and April
  assert.deepEqual(r.skipped, [{ name: 'mar-dec.csv', count: 3 }]);
});

test('day-first dates are recognised per file', () => {
  assert.equal(C.detectDateOrder(['03/04/2026', '13/04/2026', '01/05/2026']), 'dmy');
  assert.equal(C.detectDateOrder(['03/04/2026', '04/13/2026']), 'mdy');
  assert.equal(C.detectDateOrder(['03.04.2026', '05.04.2026']), 'dmy');
  assert.equal(C.detectDateOrder(['03/04/2026', '2026-05-01']), 'mdy');
  assert.equal(C.ymd(C.parseDate('03/04/2026', 'dmy')), '2026-04-03');
  assert.equal(C.ymd(C.parseDate('03/04/2026')), '2026-03-04');
  assert.equal(C.parseDate('13/04/2026'), null);
});

test('a UK-style statement with day-first dates finds the monthly charge', () => {
  const rows = ['Date,Description,Amount'];
  for (let m = 1; m <= 8; m++) rows.push(`15/${String(m).padStart(2, '0')}/2026,NETFLIX.COM,-10.99`, `2${m % 8}/${String(m).padStart(2, '0')}/2026,TESCO STORES,-${(20 + m * 3.17).toFixed(2)}`);
  const f = C.readBankFile(rows.join('\n'), 'uk.csv');
  assert.equal(f.dateOrder, 'dmy');
  assert.equal(f.txns.length, 16);
  const r = C.findRecurring(f.txns);
  const n = r.series.find(s => /netflix/i.test(s.name));
  assert.ok(n);
  assert.equal(n.cadence.key, 'monthly');
});

test('Revolut-style export: declined and reverted payments are left out', () => {
  const rows = ['Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance'];
  for (let m = 1; m <= 6; m++) rows.push(`CARD_PAYMENT,Current,2026-0${m}-03 09:12:44,2026-0${m}-04 10:01:02,Spotify,-11.99,0.00,GBP,COMPLETED,500.00`);
  rows.push('CARD_PAYMENT,Current,2026-04-10 09:12:44,,Spotify,-11.99,0.00,GBP,DECLINED,500.00');
  rows.push('CARD_PAYMENT,Current,2026-05-11 09:12:44,2026-05-12 09:12:44,Spotify,-11.99,0.00,GBP,REVERTED,500.00');
  const f = C.readBankFile(rows.join('\n'), 'revolut.csv');
  assert.equal(f.txns.length, 6);
  assert.ok(f.warnings.some(w => /2 declined or reversed/.test(w)));
  const s = C.findRecurring(f.txns).series.find(x => /spotify/i.test(x.name));
  assert.equal(s.cadence.key, 'monthly');
  assert.ok(!s.flags || !s.flags.some(x => x.type === 'double'));
});

test('Monzo-style export with Money Out / Money In columns', () => {
  const rows = ['Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency,Local amount,Local currency,Notes and #tags,Address,Receipt,Description,Category split,Money Out,Money In'];
  for (let m = 1; m <= 6; m++) rows.push(`tx_${m},2${m}/0${m}/2026,08:00:00,Card payment,Netflix,,Entertainment,-10.99,GBP,-10.99,GBP,,,,NETFLIX.COM,,-10.99,`);
  rows.push('tx_9,25/06/2026,09:00:00,Faster payment,Employer Ltd,,Income,2000.00,GBP,2000.00,GBP,,,,SALARY,,,2000.00');
  const f = C.readBankFile(rows.join('\n'), 'monzo.csv');
  assert.equal(f.dateOrder, 'dmy');
  assert.equal(f.txns.filter(t => t.amount > 0).length, 6);
  const s = C.findRecurring(f.txns).series.find(x => /netflix/i.test(x.name));
  assert.ok(s);
});

test('an Excel .xlsx download is read: summary lines skipped, dates and amounts kept', async () => {
  const { readXlsx, isXlsx } = await import('../app/xlsx.js');
  const bytes = new Uint8Array(readFileSync(new URL('./fixtures/made-up-statement.xlsx', import.meta.url)));
  assert.ok(isXlsx(bytes));
  const x = await readXlsx(bytes);
  assert.deepEqual(x.rows[2], ['2026-01-05', 'NETFLIX.COM & co', '-15.49', 'DEBIT']);
  assert.equal(x.rows[3][1], 'Payroll <ACME>');
  const f = C.readBankFile(C.toCSV(x.rows), 'statement.xlsx');
  assert.equal(f.txns.length, 15);
  const s = C.findRecurring(f.txns).series;
  assert.equal(s.length, 1);
  assert.equal(s[0].charges.length, 8);
});

test('an intro price that ends is not called a price rise', () => {
  const t = (d, a, n) => ({ date: new Date(d + 'T00:00:00Z'), desc: n, merchantRaw: n, amount: a });
  const tx = [t('2026-01-05', 0.99, 'HULU')];
  for (let m = 2; m <= 8; m++) tx.push(t(`2026-0${m}-05`, 18.99, 'HULU'));
  for (let m = 1; m <= 9; m++) tx.push(t(`2026-0${m}-12`, m <= 6 ? 9.99 : 11.99, 'NETFLIX'));
  const r = C.findRecurring(tx);
  const hulu = r.series.find(s => s.name === 'Hulu'), nf = r.series.find(s => s.name === 'Netflix');
  assert.ok(hulu.flags.some(f => f.type === 'intro'));
  assert.ok(!hulu.flags.some(f => f.type === 'increase'));
  assert.ok(nf.flags.some(f => f.type === 'increase'));
});

test('Canadian (RBC-style) and German-style headers are recognised', () => {
  const rbc = ['Account Type,Account Number,Transaction Date,Cheque Number,Description 1,Description 2,CAD$,USD$'];
  for (let m = 1; m <= 6; m++) rbc.push(`Chequing,01234-5678,${m}/8/2026,,SPOTIFY P1234,,-10.99,`);
  const f = C.readBankFile(rbc.join('\n'), 'rbc.csv');
  assert.equal(f.cols.amount, 'CAD$'); assert.equal(f.txns.length, 6);
  assert.ok(C.findRecurring(f.txns).series.some(s => s.name === 'Spotify'));
  const de = ['Buchungstag;Verwendungszweck;Betrag'];
  for (let m = 1; m <= 6; m++) de.push(`0${m}.03.2026;NETFLIX.COM;-13,99`);
  const g = C.readBankFile(de.join('\n'), 'konto.csv');
  assert.equal(g.dateOrder, 'dmy'); assert.equal(g.txns.length, 6);
  assert.equal(g.txns[0].amount, 13.99);
});

test('one service paid twice a month is two monthly plans, not every two weeks', () => {
  const t = (y, m, d, a, n) => ({ date: new Date(Date.UTC(y, m, d)), desc: n, merchantRaw: n, amount: a });
  const tx = [];
  for (let m = 0; m < 8; m++) { tx.push(t(2026, m, 3, 15.49, 'NETFLIX.COM')); tx.push(t(2026, m, 19, 15.49, 'NETFLIX.COM')); }
  for (let k = 0; k < 14; k++) tx.push({ date: new Date(Date.UTC(2026, 0, 6) + k * 14 * 86400000), desc: 'SPARKLE CLEANING CO', merchantRaw: 'SPARKLE CLEANING CO', amount: 120 });
  const r = C.findRecurring(tx);
  const nf = r.series.filter(s => s.key === r.series.find(x => /netflix/i.test(x.name)).key);
  assert.equal(nf.length, 2);
  assert.ok(nf.every(s => s.cadence.key === 'monthly' && s.flags.some(f => f.type === 'twice') && !s.flags.some(f => f.type === 'overlap')));
  const clean = r.series.find(s => /sparkle/i.test(s.name));
  assert.equal(clean.cadence.key, 'biweekly');
  assert.ok(!clean.flags.some(f => f.type === 'twice'));
});

test('a known service charged once months ago is offered as a maybe-yearly plan', () => {
  const tx = [{ date: new Date(Date.UTC(2026, 1, 10)), desc: 'Amazon Prime*1K3E44 Amzn.com/bill WA', merchantRaw: 'Amazon Prime*1K3E44 Amzn.com/bill WA', amount: 139 }];
  for (let m = 0; m < 11; m++) tx.push({ date: new Date(Date.UTC(2026, m, 3)), desc: 'NETFLIX.COM', merchantRaw: 'NETFLIX.COM', amount: 15.49 });
  const r = C.findRecurring(tx);
  const c = r.candidates.find(x => x.name === 'Amazon Prime');
  assert.ok(c && c.yearly);
  assert.equal(C.ymd(c.renews), '2027-02-10');
  const forced = C.findRecurring(tx, { force: new Set([c.key]) }).series.find(s => s.name === 'Amazon Prime');
  assert.equal(forced.cadence.key, 'yearly');
  assert.equal(Math.round(forced.yearly), 139);
});

test('a file with charges in several currencies says so', () => {
  const rows = ['Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance',
    'CARD_PAYMENT,Current,2026-01-03 09:00:00,2026-01-03 09:00:00,Spotify,-11.99,0.00,GBP,COMPLETED,1',
    'CARD_PAYMENT,Current,2026-01-05 09:00:00,2026-01-05 09:00:00,Cafe Roma,-4.50,0.00,EUR,COMPLETED,1'];
  const f = C.readBankFile(rows.join('\n'), 'multi.csv');
  assert.ok(f.warnings.some(w => /more than one currency \(GBP, EUR\)/.test(w)));
});
test('amounts with no minus and a column that says debit or credit', () => {
  const out = (t) => C.readBankFile(t, 'x.csv').txns.map(x => x.amount);
  assert.deepEqual(out('Date,Description,Amount,Transaction Type\n12/01/2026,NETFLIX.COM,17.99,debit\n12/02/2026,SQUARE INC,700.00,credit'), [17.99, -700]);
  assert.deepEqual(out('Posting Date,Amount,Credit Debit Indicator,type,Description\n12/01/2026,17.99,Debit,Debit Card,NETFLIX.COM\n12/02/2026,700.00,Credit,ACH,SQUARE INC'), [17.99, -700]);
});
