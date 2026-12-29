// Run: node --test projects/bookkeeping-report/_tests/
const test = require('node:test');
const assert = require('node:assert');
const C = require('../app/common.js');
const B = require('../app/books-core.js');
const S = require('../app/samples.js');

test('parseCSV handles quotes, commas, CRLF and BOM', () => {
  const rows = C.parseCSV('\uFEFFDate,Description,Amount\r\n01/02/2026,"ACME, INC ""HQ""",-12.50\r\n');
  assert.deepStrictEqual(rows, [['Date', 'Description', 'Amount'], ['01/02/2026', 'ACME, INC "HQ"', '-12.50']]);
});
test('parseCSV detects semicolons and tabs', () => {
  assert.strictEqual(C.parseCSV('a;b;c\n1;2;3')[1][2], '3');
  assert.strictEqual(C.parseCSV('a\tb\n1\t2')[1][1], '2');
});
test('parseDate formats', () => {
  assert.strictEqual(C.parseDate('2026-03-04'), '2026-03-04');
  assert.strictEqual(C.parseDate('3/4/26'), '2026-03-04');
  assert.strictEqual(C.parseDate('3/4/2026', 'DMY'), '2026-04-03');
  assert.strictEqual(C.parseDate('25/12/2026'), '2026-12-25');
  assert.strictEqual(C.parseDate('Jan 5, 2026'), '2026-01-05');
  assert.strictEqual(C.parseDate('05-Jan-26'), '2026-01-05');
  assert.strictEqual(C.parseDate('20260105'), '2026-01-05');
  assert.strictEqual(C.parseDate('2/30/2026'), null);
  assert.strictEqual(C.parseDate('Total'), null);
});
test('parseAmount formats', () => {
  assert.strictEqual(C.parseAmount('$1,234.56'), 1234.56);
  assert.strictEqual(C.parseAmount('(45.00)'), -45);
  assert.strictEqual(C.parseAmount('-$3.10'), -3.1);
  assert.strictEqual(C.parseAmount('12.00-'), -12);
  assert.strictEqual(C.parseAmount('1.234,56'), 1234.56);
  assert.strictEqual(C.parseAmount(''), null);
  assert.strictEqual(C.parseAmount('abc'), null);
});
test('toCSV guards formula injection', () => {
  assert.ok(C.toCSV([['=HYPERLINK("x")']]).startsWith('"\'=HYPERLINK'));
  assert.strictEqual(C.toCSV([[-12.5]]), '-12.5\r\n');
});

test('debit/credit bank file', () => {
  const rows = C.parseCSV('Date,Description,Debit,Credit,Balance\n01/05/2026,COFFEE SHOP,4.50,,95.50\n01/06/2026,DEPOSIT,,200.00,295.50');
  const m = B.detectMapping(rows, 'bank.csv');
  const { txns } = B.normalize(rows, m, { source: 'bank.csv' });
  assert.deepStrictEqual(txns.map(t => t.amount), [-4.5, 200]);
});

test('Amex style file is flipped', () => {
  const rows = C.parseCSV('Date,Description,Card Member,Account #,Amount\n01/05/2026,ADOBE,X,-1,59.99\n01/20/2026,AUTOPAY PAYMENT RECEIVED - THANK YOU,X,-1,-59.99');
  const m = B.detectMapping(rows, 'activity.csv');
  assert.strictEqual(m.flip, true);
  const { txns } = B.normalize(rows, m, {});
  assert.deepStrictEqual(txns.map(t => t.amount), [-59.99, 59.99]);
});

test('card file sign heuristic without Card Member column', () => {
  const lines = ['Date,Description,Amount'];
  for (let i = 1; i <= 9; i++) lines.push(`01/0${i}/2026,STORE ${i},${10 + i}.00`);
  lines.push('01/15/2026,PAYMENT THANK YOU,-120.00');
  const m = B.detectMapping(C.parseCSV(lines.join('\n')));
  assert.strictEqual(m.flip, true);
});

test('QuickBooks Transaction Detail by Account export', () => {
  const csv = [
    'Sample Company', 'Transaction Detail by Account', 'January - March 2026', '',
    ',Date,Transaction Type,Num,Name,Memo/Description,Split,Amount,Balance',
    'Advertising & Marketing,,,,,,,,',
    ',01/04/2026,Expense,,Meta,Ads,Checking,120.00,120.00',
    'Total for Advertising & Marketing,,,,,,,$120.00,',
    'Sales,,,,,,,,',
    ',01/10/2026,Deposit,,Client A,Invoice 1,Checking,"1,500.00","1,500.00"',
    'Total for Sales,,,,,,,"$1,500.00",',
    'TOTAL,,,,,,,"$1,620.00",'
  ].join('\n');
  const rows = C.parseCSV(csv);
  const m = B.detectMapping(rows, 'qb.csv');
  assert.ok(m.qb);
  const { txns } = B.normalize(rows, m, {});
  assert.strictEqual(txns.length, 2);
  const rules = B.defaultRules();
  B.categorize(txns, rules);
  assert.deepStrictEqual(txns.map(t => [t.category, t.amount]), [['Advertising & marketing', -120], ['Sales', 1500]]);
});

test('headerless file is read by content', () => {
  const rows = C.parseCSV('01/02/2026,-5.00,*,,COFFEE\n01/03/2026,100.00,*,,DEPOSIT');
  const m = B.detectMapping(rows);
  const { txns } = B.normalize(rows, m, {});
  assert.deepStrictEqual(txns.map(t => [t.amount, t.desc]), [[-5, 'COFFEE'], [100, 'DEPOSIT']]);
});

test('rules: user rules beat built-ins; word-start for built-ins', () => {
  const txns = [
    { date: '2026-01-01', amount: -30, desc: 'UBER EATS ORDER', hint: '' },
    { date: '2026-01-01', amount: -30, desc: 'LAWSON SUPPLY', hint: '' },
    { date: '2026-01-01', amount: -30, desc: 'UBER TRIP', hint: '' }
  ];
  const rules = [{ id: 'u1', op: 'contains', value: 'trip', category: 'Meals', sign: 'out' }].concat(B.defaultRules());
  B.categorize(txns, rules);
  assert.deepStrictEqual(txns.map(t => t.category), ['Meals', 'Uncategorized expense', 'Meals']);
});

test('manual categories stick', () => {
  const txns = [{ date: '2026-01-01', amount: -30, desc: 'ADOBE', hint: '', category: 'Meals', manual: true }];
  B.categorize(txns, B.defaultRules());
  assert.strictEqual(txns[0].category, 'Meals');
});

test('merge drops cross-file duplicates but keeps repeats inside one file', () => {
  const mk = (d, a, s) => ({ id: d + a + s + Math.random(), key: [d, a.toFixed(2), 'x'].join('|'), date: d, amount: a, desc: 'x', source: s, account: s });
  const a = [mk('2026-01-01', -5, 'f1'), mk('2026-01-01', -5, 'f1')];
  const { txns, dupes } = B.mergeTxns(a, [mk('2026-01-01', -5, 'f2'), mk('2026-01-01', -5, 'f2'), mk('2026-01-01', -5, 'f2')]);
  assert.strictEqual(dupes, 2); assert.strictEqual(txns.length, 3);
});

test('sample year: report adds up', () => {
  const s = S.build(2026);
  let all = [];
  for (const f of s.files) {
    const rows = C.parseCSV(f.text);
    const m = B.detectMapping(rows, f.name);
    const { txns } = B.normalize(rows, m, { source: f.name, account: f.account });
    all = B.mergeTxns(all, txns).txns;
  }
  const rules = s.rules.concat(B.defaultRules());
  B.categorize(all, rules);
  const rep = B.buildReport(all, B.DEFAULT_CATEGORIES, { opening: s.opening, accounts: new Set(['Business checking']) });
  assert.strictEqual(rep.months.length, 12);
  // checking ending balance from the report must equal the bank's own running balance column
  const chkRows = C.parseCSV(s.files[0].text);
  const lastBal = Number(chkRows[chkRows.length - 1][5]);
  assert.ok(Math.abs(rep.ending - lastBal) < 0.02, rep.ending + ' vs ' + lastBal);
  // P&L identity
  const T = rep.totals;
  assert.ok(Math.abs(T.income - T.cogs - T.expense + T.other - T.net) < 0.02);
  // both accounts: card payments pair up, only Costco left uncategorized
  const rep2 = B.buildReport(all, B.DEFAULT_CATEGORIES, {});
  assert.ok(!rep2.checks.some(c => /transfer/.test(c.msg)), JSON.stringify(rep2.checks));
  const unc = all.filter(t => /^Uncategorized/.test(t.category));
  assert.ok(unc.length > 0 && unc.every(t => /COSTCO/.test(t.desc)), unc.map(t => t.desc).join());
  assert.ok(Math.abs(rep2.totals.transfers) < 0.02);
  // with the card included, cash position = checking balance minus December card charges still owed
  const rep3 = B.buildReport(all, B.DEFAULT_CATEGORIES, { opening: s.opening });
  const decCard = all.filter(t => t.account === 'Business card').reduce((a, t) => a + t.amount, 0);
  assert.ok(Math.abs(rep3.ending - (lastBal + decCard)) < 0.02);
  assert.ok(rep3.totals.net > 0 && rep3.margins.net > 0.03 && rep3.margins.net < 0.25, 'sample margin ' + rep3.margins.net);
});

test('suggestRuleText strips noise', () => {
  assert.strictEqual(B.suggestRuleText('POS DEBIT COSTCO WHSE #0112 01/14'), 'costco whse');
});

test('QuickBooks sample export gives the same profit as the bank files', () => {
  const fs = require('fs'), path = require('path');
  const read = n => fs.readFileSync(path.join(__dirname, '../app/samples', n), 'utf8');
  const s = S.build(2026);
  const rules = s.rules.concat(B.defaultRules());
  let bank = [];
  for (const f of s.files) { const rows = C.parseCSV(read(f.name)); const m = B.detectMapping(rows, f.name); bank = B.mergeTxns(bank, B.normalize(rows, m, { source: f.name, account: f.account }).txns).txns; }
  B.categorize(bank, rules);
  const rows = C.parseCSV(read('sample-quickbooks-transaction-detail.csv'));
  const m = B.detectMapping(rows, 'qb.csv');
  assert.ok(m.qb);
  const qb = B.normalize(rows, m, { source: 'qb', account: 'QuickBooks' }).txns;
  B.categorize(qb, B.defaultRules());
  const r1 = B.buildReport(bank, B.DEFAULT_CATEGORIES, {}), r2 = B.buildReport(qb, B.DEFAULT_CATEGORIES, {});
  assert.ok(Math.abs(r1.totals.net - r2.totals.net) < 0.05, r1.totals.net + ' vs ' + r2.totals.net);
  assert.ok(Math.abs(r1.totals.financing - r2.totals.financing) < 0.05, r1.totals.financing + ' vs ' + r2.totals.financing);
  assert.ok(Math.abs(r1.totals.netCash - r2.totals.netCash) < 0.05);
});
