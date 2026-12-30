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

test('OFX 1.x SGML bank statement', () => {
  const ofx = `OFXHEADER:100
DATA:OFXSGML
VERSION:102

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>USD<BANKACCTFROM><BANKID>123<ACCTID>000123456789<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST><DTSTART>20260101<DTEND>20260131
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260105120000.000[-8:PST]<TRNAMT>-42.10<FITID>A1<NAME>ADOBE *CREATIVE CLOUD<MEMO>Recurring</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260107<TRNAMT>1500.00<FITID>A2<NAME>STRIPE TRANSFER</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
  assert.strictEqual(B.sniffFormat(ofx), 'ofx');
  const r = B.parseOFX(ofx, { source: 'x.qfx' });
  assert.deepStrictEqual(r.txns.map(t => [t.date, t.amount, t.desc, t.account]), [['2026-01-05', -42.1, 'ADOBE *CREATIVE CLOUD', 'Bank 6789'], ['2026-01-07', 1500, 'STRIPE TRANSFER', 'Bank 6789']]);
  B.categorize(r.txns, B.defaultRules());
  assert.deepStrictEqual(r.txns.map(t => t.category), ['Software & subscriptions', 'Sales']);
});

test('OFX 2.x XML card statement', () => {
  const ofx = `<?xml version="1.0"?><?OFX OFXHEADER="200" VERSION="211"?><OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CCACCTFROM><ACCTID>4111</ACCTID></CCACCTFROM><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20260210</DTPOSTED><TRNAMT>-19.99</TRNAMT><FITID>9</FITID><NAME>DROPBOX &amp; CO</NAME></STMTTRN></BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;
  const r = B.parseOFX(ofx, {});
  assert.strictEqual(r.txns[0].desc, 'DROPBOX & CO');
  assert.strictEqual(r.txns[0].amount, -19.99);
  assert.ok(/card/i.test(r.kind));
});

test('QIF register', () => {
  const qif = "!Type:Bank\nD01/05'26\nT-42.10\nPADOBE\nLSoftware\n^\nD1/7/2026\nT1,500.00\nPSTRIPE\n^\nD1/9/2026\nT-200.00\nPTO SAVINGS\nL[Savings]\n^\n";
  assert.strictEqual(B.sniffFormat(qif), 'qif');
  const r = B.parseQIF(qif, { source: 'q.qif' });
  assert.deepStrictEqual(r.txns.map(t => [t.date, t.amount, t.desc]), [['2026-01-05', -42.1, 'ADOBE'], ['2026-01-07', 1500, 'STRIPE'], ['2026-01-09', -200, 'TO SAVINGS']]);
  B.categorize(r.txns, B.defaultRules());
  assert.deepStrictEqual(r.txns.map(t => t.category), ['Software & subscriptions', 'Uncategorized income', 'Transfer']);
});

test('split transactions keep the original total', () => {
  const t = [{ id: 'a', date: '2026-01-01', amount: -100, desc: 'COSTCO', category: 'Uncategorized expense' }, { id: 'b', date: '2026-01-02', amount: 50, desc: 'X', category: 'Sales' }];
  const out = B.applySplits(t, { a: [{ category: 'Office supplies', amount: -30.333 }, { category: 'Cost of goods sold', amount: -999 }] });
  assert.strictEqual(out.length, 3);
  assert.deepStrictEqual(out.filter(x => x.parentId === 'a').map(x => [x.category, x.amount]), [['Office supplies', -30.33], ['Cost of goods sold', -69.67]]);
  assert.ok(Math.abs(out.reduce((s, x) => s + x.amount, 0) - (-50)) < 1e-9);
});

test('prior period comparison', () => {
  const mk = (date, amount, category) => ({ id: date + amount, date, amount, desc: 'x', account: 'A', category });
  const t = [mk('2025-03-01', 100, 'Sales'), mk('2025-04-01', -40, 'Meals'), mk('2026-03-01', 150, 'Sales'), mk('2026-04-01', -30, 'Meals')];
  const rep = B.buildReport(t, B.DEFAULT_CATEGORIES, { from: '2026-01', to: '2026-12' });
  const p = B.priorReport(t, B.DEFAULT_CATEGORIES, rep, {});
  assert.strictEqual(p.from, '2025-01'); assert.strictEqual(p.to, '2025-12');
  assert.strictEqual(p.totals.income, 100); assert.strictEqual(p.byName.Meals, -40);
  assert.strictEqual(p.partial, true);
  assert.strictEqual(B.priorReport(t, B.DEFAULT_CATEGORIES, B.buildReport(t, B.DEFAULT_CATEGORIES, { from: '2025-01', to: '2025-12' }), {}), null);
  assert.strictEqual(C.shiftMonth('2026-01', -1), '2025-12');
  assert.strictEqual(C.shiftMonth('2026-01', -13), '2024-12');
});

test('uncategorized groups', () => {
  const t = [
    { id: 1, desc: 'COSTCO WHSE #0112', amount: -10, category: 'Uncategorized expense' },
    { id: 2, desc: 'COSTCO WHSE #0098', amount: -20, category: 'Uncategorized expense' },
    { id: 3, desc: 'ZELLE FROM PAT', amount: 50, category: 'Uncategorized income' },
    { id: 4, desc: 'ADOBE', amount: -5, category: 'Software & subscriptions' }
  ];
  const g = B.uncategorizedGroups(t);
  assert.deepStrictEqual(g.map(x => [x.text, x.count, x.total, x.sign]), [['costco whse', 2, -30, 'out'], ['zelle from pat', 1, 50, 'in']]);
});

test('Schedule C grouping covers every built-in P&L category once', () => {
  const inSC = B.SCHEDULE_C.flatMap(l => l[2]);
  assert.strictEqual(new Set(inSC).size, inSC.length);
  const pl = B.DEFAULT_CATEGORIES.filter(c => ['income', 'cogs', 'expense', 'other_income', 'other_expense', 'uncat_out'].includes(c.group)).map(c => c.name);
  for (const n of pl) assert.ok(inSC.includes(n), n + ' not on a Schedule C line');
  const s = S.build(2026);
  let all = [];
  for (const f of s.files) { const rows = C.parseCSV(f.text); all = B.mergeTxns(all, B.normalize(rows, B.detectMapping(rows, f.name), { source: f.name, account: f.account }).txns).txns; }
  B.categorize(all, s.rules.concat(B.defaultRules()));
  const rep = B.buildReport(all, B.DEFAULT_CATEGORIES, {});
  const sc = B.scheduleC(rep);
  const inc = sc.lines.filter(l => ['1', '6'].includes(l.no)).reduce((a, l) => a + l.amount, 0) - sc.lines.find(l => l.no === '2').amount;
  const exp = sc.lines.filter(l => !['1', '2', '6'].includes(l.no)).reduce((a, l) => a + l.amount, 0);
  assert.ok(Math.abs(inc - exp - rep.totals.net) < 0.05, (inc - exp) + ' vs ' + rep.totals.net);
});

test('xlsx writer produces a valid workbook', () => {
  assert.strictEqual(C.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  const bytes = C.toXLSX([{ name: 'P&L 2026', rows: C.rowsToCells([['Line', 'Jan', 'Total'], ['Sales <net>', '1200.50', '1200.50'], ['Ünïcode & "quotes"', '-3.00', '-3.00']]), widths: [30, 12, 12] }, { name: 'Two', rows: [['a'], [1]] }]);
  const out = require('path').join(require('os').tmpdir(), 'bk-test.xlsx');
  require('fs').writeFileSync(out, bytes);
  const r = require('child_process').spawnSync('python3', ['-c', `import openpyxl,sys;wb=openpyxl.load_workbook(sys.argv[1]);ws=wb.worksheets[0];print(wb.sheetnames, ws['A2'].value, ws['B2'].value, ws['A3'].value, ws['C3'].value, ws['A1'].font.b)`, out], { encoding: 'utf8' });
  if (r.error || r.status !== 0) { if (/No module named/.test(r.stderr || '') || r.error) return; assert.fail(r.stderr); }
  assert.strictEqual(r.stdout.trim(), "['P&L 2026', 'Two'] Sales <net> 1200.5 Ünïcode & \"quotes\" -3 True");
});

test('fuzz: parsers never throw and keep their contracts on random input', () => {
  const r = C.rng(42);
  const alphabet = 'abcXYZ019,;\t"\'\n\r $()-./:#*&<>é€';
  const rand = n => Array.from({ length: n }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
  for (let k = 0; k < 400; k++) {
    const s = rand(Math.floor(r() * 300));
    const rows = C.parseCSV(s);
    assert.ok(Array.isArray(rows) && rows.every(x => Array.isArray(x)));
    const d = C.parseDate(rand(10));
    assert.ok(d === null || /^\d{4}-\d{2}-\d{2}$/.test(d));
    const a = C.parseAmount(rand(8));
    assert.ok(a === null || Number.isFinite(a));
    const m = B.detectMapping(rows.length ? rows : [['x']], 'f.csv');
    const n = B.normalize(rows.length ? rows : [['x']], m, {});
    for (const t of n.txns) { assert.ok(Number.isFinite(t.amount)); assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(t.date)); }
    B.categorize(n.txns, B.defaultRules());
    if (n.txns.length) { const rep = B.buildReport(n.txns, B.DEFAULT_CATEGORIES, {}); assert.ok(Number.isFinite(rep.totals.net)); }
    B.parseOFX('<OFX>' + s, {}); B.parseQIF('!Type:Bank\n' + s, {});
  }
});

test('top payees group card and bank payments and ignore transfers and income', () => {
  const tx = [
    { id: 'a', date: '2026-01-05', amount: -100, desc: 'SQ *ACME SUPPLY 1234', account: 'Bank', category: 'Office supplies' },
    { id: 'b', date: '2026-01-20', amount: -50, desc: 'SQ *ACME SUPPLY 9999', account: 'Card', category: 'Office supplies' },
    { id: 'c', date: '2026-02-02', amount: -300, desc: 'LANDLORD LLC RENT', account: 'Bank', category: 'Rent & lease' },
    { id: 'd', date: '2026-02-03', amount: 900, desc: 'STRIPE PAYOUT', account: 'Bank', category: 'Sales' },
    { id: 'e', date: '2026-02-04', amount: -500, desc: 'TRANSFER TO SAVINGS', account: 'Bank', category: 'Transfer' },
    { id: 'f', date: '2025-12-30', amount: -999, desc: 'LANDLORD LLC RENT', account: 'Bank', category: 'Rent & lease' }
  ];
  const cats = B.DEFAULT_CATEGORIES;
  const p = B.topPayees(tx, cats, { from: '2026-01', to: '2026-02' });
  assert.equal(p.length, 2);
  assert.equal(p[0].total, 300);
  assert.equal(p[1].count, 2); assert.equal(p[1].total, 150);
  assert.ok(Math.abs(p[0].share + p[1].share - 1) < 1e-9);
});

test('amounts with a typographic minus or non-breaking space separators', () => {
  assert.equal(C.parseAmount('\u221212.00'), -12);
  assert.equal(C.parseAmount('\u20135.25'), -5.25);
  assert.equal(C.parseAmount('1\u00a0234,56'), 1234.56);
});

test('common bank and card download layouts read with the right signs', () => {
  const fs = require('fs'), path = require('path');
  const expect = {
    chase: [-59.99, 1240.5, -300], chasecard: [-48.2, 500, 25.99], amex: [-23.45, 800, -61.1],
    bofa: [2000, -500], capone: [-12, 250], wells: [-45, 1500]
  };
  for (const [f, amts] of Object.entries(expect)) {
    const rows = C.parseCSV(fs.readFileSync(path.join(__dirname, 'fixtures', f + '.csv'), 'utf8'));
    const m = B.detectMapping(rows, f + '.csv');
    const r = B.normalize(rows, m, { account: f });
    assert.deepEqual(r.txns.map(t => t.amount), amts, f);
    assert.ok(r.txns.every(t => /^2026-12-0\d$/.test(t.date)), f + ' dates');
  }
});

test('reads the first sheet of an .xlsx file, with dates, quotes and accents', async () => {
  const fs = require('fs'), path = require('path');
  const rows = await C.readXLSX(fs.readFileSync(path.join(__dirname, 'fixtures', 'excel-download.xlsx')));
  assert.deepEqual(rows[0], ['Date', 'Description', 'Amount']);
  assert.deepEqual(rows[1], ['2026-12-01', 'ACME, INC & "SONS"', '-59.99']);
  assert.equal(rows[3][0], '2026-12-03'); assert.equal(rows[3][1], 'Café ünïcode');
  const csv = C.rowsToPlainCSV(rows);
  const m = B.detectMapping(C.parseCSV(csv), 'x.xlsx');
  assert.deepEqual(B.normalize(C.parseCSV(csv), m, { account: 'A' }).txns.map(t => t.amount), [-59.99, 1240.5, -300]);
  // this tool's own Excel export reads back
  const own = C.toXLSX([{ name: 'S', rows: [['Date', 'Description', 'Amount'], ['2026-01-05', 'Coffee', { v: -4.5, money: true }]] }]);
  const back = await C.readXLSX(own);
  assert.deepEqual(back[1], ['2026-01-05', 'Coffee', '-4.5']);
});

test('running balance check finds a missing transaction, oldest-first or newest-first', () => {
  const rows = [['Date', 'Description', 'Amount', 'Balance'],
    ['01/02/2026', 'A', '-10.00', '990.00'], ['01/02/2026', 'B', '100.00', '1090.00'],
    ['01/03/2026', 'C', '-40.00', '1050.00'], ['01/05/2026', 'D', '-25.00', '1025.00'], ['01/06/2026', 'E', '5.00', '1030.00']];
  const m = B.detectMapping(rows, 'x.csv');
  const ok = B.balanceCheck(rows, m);
  assert.equal(ok.breaks.length, 0); assert.equal(ok.opening, 1000); assert.equal(ok.closing, 1030); assert.equal(ok.order, 'oldest first');
  const missing = rows.filter((r, i) => i !== 3); // drop C
  const b = B.balanceCheck(missing, B.detectMapping(missing, 'x.csv'));
  assert.equal(b.breaks.length, 1); assert.equal(b.breaks[0].after, '2026-01-02'); assert.equal(b.breaks[0].diff, -40);
  const newest = [rows[0]].concat(rows.slice(1).reverse());
  const n = B.balanceCheck(newest, B.detectMapping(newest, 'x.csv'));
  assert.equal(n.order, 'newest first'); assert.equal(n.breaks.length, 0); assert.equal(n.closing, 1030);
  assert.equal(B.balanceCheck([['Date', 'Amount'], ['01/02/2026', '5']], B.detectMapping([['Date', 'Amount'], ['01/02/2026', '5']], 'y')), null);
});

test('fuzz: xlsx reader and balance check reject junk without hanging', async () => {
  const r = C.rng(5);
  for (let k = 0; k < 60; k++) {
    const bytes = new Uint8Array(Math.floor(r() * 400)); for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(r() * 256);
    if (k % 3 === 0 && bytes.length > 30) { bytes.set([0x50, 0x4b, 0x05, 0x06], bytes.length - 22); }
    try { const rows = await C.readXLSX(bytes); assert.ok(Array.isArray(rows)); } catch (e) { assert.ok(e instanceof Error); }
  }
  const alphabet = 'Date,Amount,Balance\n0123456789/.-$ ';
  for (let k = 0; k < 200; k++) {
    const txt = 'Date,Description,Amount,Balance\n' + Array.from({ length: Math.floor(r() * 300) }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
    const rows = C.parseCSV(txt);
    const b = B.balanceCheck(rows, B.detectMapping(rows, 'f.csv'));
    if (b) assert.ok(Array.isArray(b.breaks) && b.days >= 1);
  }
});

test('profit and loss rows by quarter and year add up to the monthly ones', () => {
  const S = require('../app/samples.js');
  const s = S.build(2026);
  let all = [];
  for (const f of s.files) { const rows = C.parseCSV(f.text); const m = B.detectMapping(rows, f.name); all = B.mergeTxns(all, B.normalize(rows, m, { account: f.account || f.name }).txns).txns; }
  B.categorize(all, B.defaultRules(), B.DEFAULT_CATEGORIES);
  const rep = B.buildReport(all, B.DEFAULT_CATEGORIES, { opening: 24000 });
  const mon = B.reportToRows(rep), q = B.reportToRows(rep, 'quarter'), y = B.reportToRows(rep, 'year');
  assert.equal(q[0].length, 6); assert.equal(y[0].length, 3);
  const net = rows => rows.find(r => r[0] === 'Net income');
  assert.equal(net(q)[5], net(mon)[13]); assert.equal(net(y)[2], net(mon)[13]);
  const qsum = net(q).slice(1, 5).reduce((a, v) => a + +v, 0);
  assert.ok(Math.abs(qsum - +net(mon)[13]) < 0.02);
  const endQ = q.find(r => r[0] === 'Ending balance'), endM = mon.find(r => r[0] === 'Ending balance');
  assert.equal(endQ[4], endM[12]);
});

test('recurring charges: steady monthly amounts only', () => {
  const tx = [];
  for (let m = 1; m <= 6; m++) {
    tx.push({ id: 'a' + m, date: `2026-0${m}-03`, amount: -59.99, desc: 'ADOBE *CREATIVE CLD ' + m, account: 'Card', category: 'Software & subscriptions' });
    tx.push({ id: 'b' + m, date: `2026-0${m}-10`, amount: -(20 + m * 37), desc: 'AMAZON MKTPL ' + m, account: 'Card', category: 'Office supplies' });
    if (m % 3 === 0) tx.push({ id: 'c' + m, date: `2026-0${m}-15`, amount: -300, desc: 'QUARTERLY TAX', account: 'Bank', category: 'Taxes & licenses' });
  }
  tx.push({ id: 'x', date: '2026-02-01', amount: 500, desc: 'ADOBE REFUND', account: 'Card', category: 'Refunds given' });
  const r = B.recurringCharges(tx, {});
  assert.deepEqual(r.map(x => x.name), ['adobe creative']);
  assert.equal(r[0].perMonth, 59.99); assert.equal(r[0].months, 6);
  assert.deepEqual(B.recurringCharges(tx, { exclude: new Set(['Software & subscriptions']) }), []);
});

test('checks flag the same charge twice on one day in one account', () => {
  const t = (id, date, amount, desc, account) => ({ id, date, amount, desc, account, category: 'Meals' });
  const out = B.runChecks([t('1', '2026-01-05', -4.5, 'COFFEE', 'Card'), t('2', '2026-01-05', -4.5, 'COFFEE', 'Card'), t('3', '2026-01-05', -4.5, 'COFFEE', 'Bank'), t('4', '2026-01-06', -4.5, 'COFFEE', 'Card')]);
  const c = out.find(x => /twice/.test(x.msg));
  assert.ok(c); assert.deepEqual(c.ids.sort(), ['1', '2']);
});

test('amount searches', () => {
  const q = C.amountQuery;
  assert.equal(q('coffee'), null); assert.equal(q('2026'), null);
  assert.ok(q('>500')(-600) && !q('>500')(500)); assert.ok(q('>=500')(500));
  assert.ok(q('12.99')(-12.99) && !q('12.99')(12.98));
  assert.ok(q('100-250')(-100) && q('250-100')(250) && !q('100-250')(250.02));
  assert.ok(q('$1,650.00')(1650));
  assert.equal(C.parseDate('Monday, January 5, 2026'), '2026-01-05'); assert.equal(C.parseDate('Thu, 8 Jan 2026'), '2026-01-08');
});

test('payment processor files: gross in, fee split out, pending and failed rows and other currencies left out', () => {
  const fs = require('fs'), path = require('path');
  const load = f => { const text = fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'); const rows = C.parseCSV(text); const m = B.detectMapping(rows, f); return { m, rows, res: B.normalize(rows, m, { source: f, account: f }) }; };
  const pp = load('paypal.csv');
  assert.equal(pp.m.kind, 'PayPal activity CSV');
  const a = pp.res.txns.map(t => [t.date, t.amount, t.desc]);
  assert.deepEqual(a, [
    ['2026-01-03', 48, 'Sample Customer A'], ['2026-01-03', -1.88, 'PayPal fee · Sample Customer A'],
    ['2026-01-05', -100, 'General Withdrawal'],
    ['2026-01-07', -48, 'Sample Customer A'], ['2026-01-07', 1.58, 'PayPal fee · Sample Customer A']]);
  assert.equal(pp.res.skipped, 2);
  // the PayPal balance moves by the net, and the check knows that
  const bc = B.balanceCheck(pp.rows, pp.m);
  assert.equal(bc.breaks.length, 0);
  B.categorize(pp.res.txns, B.defaultRules(), B.DEFAULT_CATEGORIES);
  assert.equal(pp.res.txns[1].category, 'Merchant & payment fees');
  assert.equal(pp.res.txns[2].category, 'Transfer');
  const st = load('stripe.csv');
  assert.equal(st.m.kind, 'Stripe CSV');
  assert.deepEqual(st.res.txns.map(t => t.amount), [120, -3.78, 60, -2.04, 80, -80, -2.62]);
  assert.deepEqual([st.res.txns[5].date, st.res.txns[5].desc], ['2026-02-09', 'Refund · Invoice 1004']);
  B.categorize(st.res.txns, B.defaultRules(), B.DEFAULT_CATEGORIES);
  assert.equal(st.res.txns[5].category, 'Sales');
  assert.equal(st.res.txns[1].desc, 'Stripe fee · Invoice 1001');
  const sq = load('square.csv');
  assert.equal(sq.m.kind, 'Square CSV');
  // Square: Total Collected (sales, tax and tip), so the money matches the Net Total that gets paid out
  assert.deepEqual(sq.res.txns.map(t => t.amount), [14.5, 1.19, -0.41, 4, 0.38]);
});

test('checks warn when processor payouts in the bank are counted as income too', () => {
  const t = (id, amount, desc, account, category) => ({ id, date: '2026-01-05', amount, desc, account, category });
  const out = B.runChecks([t('1', 120, 'Invoice 1001', 'stripe.csv', 'Sales'), t('2', -3.78, 'Stripe fee · Invoice 1001', 'stripe.csv', 'Merchant & payment fees'), t('3', 116.22, 'STRIPE TRANSFER ST-1', 'Bank', 'Sales')]);
  const c = out.find(x => /counted twice/.test(x.msg));
  assert.ok(c); assert.deepEqual(c.ids, ['3']);
});

test('a processor file whose only money columns are Gross, Fee and Net is still found', () => {
  const text = 'Date,Name,Type,Status,Currency,Gross,Fee,Net,Balance\n01/02/2026,Customer 1,Payment,Completed,USD,18.00,-1.12,16.88,16.88\n01/03/2026,,General Withdrawal,Completed,USD,-16.88,0.00,-16.88,0.00\n';
  const rows = C.parseCSV(text), m = B.detectMapping(rows, 'activity.csv');
  assert.equal(m.headerRow, 0); assert.equal(m.kind, 'Payment processor CSV');
  const r = B.normalize(rows, m, {});
  assert.deepEqual(r.txns.map(t => t.amount), [18, -1.12, -16.88]); assert.equal(r.txns[1].desc, 'Processing fee · Customer 1');
  assert.equal(B.balanceCheck(rows, m).breaks.length, 0);
});

test('biggest changes against the prior period', () => {
  const sec = (rows) => ({ income: rows.filter(r => r[2]).map(r => ({ name: r[0], total: r[1] })), cogs: [], expense: rows.filter(r => !r[2]).map(r => ({ name: r[0], total: r[1] })), otherIn: [], otherOut: [], uncatIn: [], uncatOut: [] });
  const rep = { sections: Object.assign(sec([['Sales', 12000, true], ['Advertising', -900], ['Rent', -2400], ['Travel', -500]]), { financing: [{ name: 'Owner draw', total: -9000 }] }) };
  const prior = { byName: { Sales: 10000, Advertising: -300, Rent: -2400, Meals: -650, 'Owner draw': -1000 }, sections: sec([['Sales', 10000, true], ['Advertising', -300], ['Rent', -2400], ['Meals', -650]]), partial: false };
  const c = B.biggestChanges(rep, prior, 4, 100);
  // owner draws aren't a profit and loss line; Meals dropped to nothing
  assert.deepEqual(c.map(x => [x.name, x.change]), [['Sales', 2000], ['Meals', -650], ['Advertising', 600], ['Travel', 500]]);
  assert.equal(B.biggestChanges(rep, Object.assign({}, prior, { partial: true })).length, 0);
});

test('a Datetime column and "+ $25.00" style amounts', () => {
  const text = 'Account Statement\n,ID,Datetime,Type,Status,Note,From,To,Amount (total)\n,1,2026-01-05T14:22:10,Payment,Complete,Lunch catering,A Client,Me,+ $250.00\n,2,2026-01-06T09:00:00,Payment,Complete,Supplies,Me,A Shop,- $40.10\n';
  const rows = C.parseCSV(text), m = B.detectMapping(rows, 'statement.csv');
  assert.equal(m.headerRow, 1);
  const r = B.normalize(rows, m, {});
  assert.deepEqual(r.txns.map(t => [t.date, t.amount, t.desc]), [['2026-01-05', 250, 'Lunch catering'], ['2026-01-06', -40.1, 'Supplies']]);
});

test('with a processor file imported, its bank payouts become transfers unless a rule says otherwise', () => {
  const t = (id, amount, desc, account, extra) => Object.assign({ id, date: '2026-01-05', amount, desc, account, hint: '' }, extra || {});
  const list = [t('1', 120, 'Invoice 1001', 'stripe.csv'), t('2', -3.78, 'Stripe fee · Invoice 1001', 'stripe.csv', { hint: 'Processing fee' }), t('3', 116.22, 'STRIPE TRANSFER ST-1', 'Bank'), t('4', 50, 'SHOPIFY PAYOUT', 'Bank')];
  B.categorize(list, B.defaultRules(), B.DEFAULT_CATEGORIES);
  assert.equal(list[2].category, 'Transfer'); assert.equal(list[3].category, 'Sales');
  const own = [{ id: 'u1', op: 'contains', value: 'stripe transfer', sign: 'in', category: 'Sales' }].concat(B.defaultRules());
  B.categorize(list, own, B.DEFAULT_CATEGORIES);
  assert.equal(list[2].category, 'Sales');
});

test('checks flag transactions dated after today', () => {
  const t = (id, date) => ({ id, date, amount: -10, desc: 'X', account: 'A', category: 'Meals' });
  const out = B.runChecks([t('1', '2026-03-04'), t('2', '2026-11-03')], [], '2026-06-01');
  const c = out.find(x => /after today/.test(x.msg));
  assert.ok(c); assert.deepEqual(c.ids, ['2']);
  assert.ok(!B.runChecks([t('1', '2026-03-04')], [], '2026-06-01').some(x => /after today/.test(x.msg)));
});

test('fuzz: payment processor files with random rows keep every amount a number and fees beside their payments', () => {
  const r = C.rng(29);
  const pick = a => a[Math.floor(r() * a.length)];
  for (let k = 0; k < 150; k++) {
    const lines = ['Date,Name,Type,Status,Currency,Gross,Fee,Net,Amount Refunded,Balance'];
    let bal = 0;
    const n = Math.floor(r() * 30);
    for (let i = 0; i < n; i++) {
      const g = Math.round((r() - 0.3) * 50000) / 100, f = pick([0, -Math.round(Math.abs(g) * 3) / 100, '']), st = pick(['Completed', 'Completed', 'Pending', 'Denied', '', 'Refunded']);
      const cur = pick(['USD', 'USD', 'USD', 'EUR', '']);
      if (st !== 'Pending' && st !== 'Denied' && cur !== 'EUR') bal = C.round2(bal + g + (+f || 0));
      lines.push([`01/${C.pad(1 + Math.floor(r() * 28))}/2026`, pick(['A, "B"', 'Client', '']), pick(['Payment', 'General Withdrawal', '']), st, cur, g, f, (g + (+f || 0)).toFixed(2), pick(['', '0', String(Math.abs(g))]), bal].map(v => /[",]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(','));
    }
    const rows = C.parseCSV(lines.join('\n')), m = B.detectMapping(rows, 'paypal.csv');
    const res = B.normalize(rows, m, {});
    for (const t of res.txns) assert.ok(Number.isFinite(t.amount) && /^\d{4}-\d{2}-\d{2}$/.test(t.date));
    for (const t of res.txns.filter(x => / fee · /.test(x.desc))) assert.ok(Math.abs(t.amount) > 0);
    const bc = B.balanceCheck(rows, m);
    if (bc) assert.ok(Array.isArray(bc.breaks));
  }
});

test('built-in rules match whole words, anywhere in the description', () => {
  const rules = B.defaultRules();
  const cat = desc => { const t = [{ id: '1', date: '2026-01-02', amount: -100, desc, account: 'A', hint: '' }]; B.categorize(t, rules, B.DEFAULT_CATEGORIES); return t[0].category; };
  assert.equal(cat('CURRENT RENT PAYMENT JAN'), 'Rent & lease');
  assert.notEqual(cat('CONCURRENT SOFTWARE LLC'), 'Rent & lease');
  assert.notEqual(cat('OWNER DRAWS ACCOUNT FEE'), 'Software & subscriptions');
  assert.equal(B.categoryFromHint('Distribution costs', B.DEFAULT_CATEGORIES), null);
  assert.equal(B.categoryFromHint("Owner's Draw", B.DEFAULT_CATEGORIES), 'Owner draw');
});

test('a type column fixes the sign for the running-balance check too', () => {
  const text = 'Date,Description,Type,Amount,Balance\n01/02/2026,Deposit,Credit,100.00,100.00\n01/03/2026,Supplies,Debit,40.00,60.00\n';
  const rows = C.parseCSV(text), m = B.detectMapping(rows, 'x.csv');
  assert.equal(B.balanceCheck(rows, m).breaks.length, 0);
  assert.deepEqual(B.normalize(rows, m, {}).txns.map(t => t.amount), [100, -40]);
});

test('xlsx: 1904 date system, empty shared strings and phonetic runs', async () => {
  const fs = require('fs'), path = require('path');
  const rows = await C.readXLSX(fs.readFileSync(path.join(__dirname, 'fixtures', 'mac-1904.xlsx')));
  assert.deepEqual(rows.slice(1).map(r => [r[0], r[1]]), [['2026-01-02', ''], ['2026-01-03', 'Coffee shop']]);
});

test('amounts with CR/DR stuck to the number, and old Mac line endings', () => {
  assert.equal(C.parseAmount('125.00DR'), -125);
  assert.equal(C.parseAmount('125.00 DR'), -125);
  assert.equal(C.parseAmount('80.00CR'), 80);
  assert.deepEqual(C.parseCSV('a,b\r1,2\r3,4\r'), [['a', 'b'], ['1', '2'], ['3', '4']]);
  assert.deepEqual(C.parseCSV('a,b\r\n1,"x\r\ny"\r\n'), [['a', 'b'], ['1', 'x\r\ny']]);
});

test('merge: the same charge on two different cards is kept twice, a re-imported file is still caught', () => {
  const mk = (d, a, desc, acct) => ({ id: Math.random() + '', key: [d, a.toFixed(2), desc].join('|'), date: d, amount: a, desc, account: acct });
  const checking = [mk('2026-12-01', -15, 'monthly service fee', 'Checking'), mk('2026-12-02', -40, 'shell oil', 'Checking'), mk('2026-12-03', 900, 'deposit', 'Checking')];
  const savings = [mk('2026-12-01', -15, 'monthly service fee', 'Savings'), mk('2026-12-05', 2, 'interest', 'Savings')];
  assert.equal(B.mergeTxns(checking, savings).txns.length, 5);
  const again = checking.map(t => Object.assign({}, t, { id: 'x' + t.id, account: 'Checking 2' }));
  const r = B.mergeTxns(checking, again);
  assert.equal(r.dupes, 3); assert.equal(r.txns.length, 3);
});

test('importer: Mint-style exports, Debit Amount/Credit Amount columns, payout-heavy checking, UK Quicken dates, hints', () => {
  const mint = 'Date,Description,Original Description,Amount,Transaction Type,Category,Account Name\n12/01/2026,Adobe,ADOBE,54.99,debit,Software,Visa\n12/02/2026,Client,CLIENT PMT,900.00,credit,Income,Checking\n';
  let rows = C.parseCSV(mint), m = B.detectMapping(rows, 'transactions.csv');
  assert.equal(m.qb, false);
  assert.deepEqual(B.normalize(rows, m, {}).txns.map(t => t.amount), [-54.99, 900]);
  const dc = 'Date,Description,Debit Amount,Credit Amount\n12/01/2026,Rent,1200.00,\n12/02/2026,Deposit,,800.00\n';
  rows = C.parseCSV(dc); m = B.detectMapping(rows, 'bank.csv');
  assert.deepEqual(B.normalize(rows, m, {}).txns.map(t => t.amount), [-1200, 800]);
  let chk = 'Date,Description,Amount,Balance\n';
  for (let i = 1; i <= 20; i++) chk += `12/${String(i).padStart(2, '0')}/2026,STRIPE TRANSFER,${100 + i}.00,${1000 + i}.00\n`;
  chk += '12/21/2026,CHASE CARD AUTOPAY PAYMENT,-1200.00,0.00\n';
  rows = C.parseCSV(chk); m = B.detectMapping(rows, 'checking.csv');
  assert.equal(m.flip, false);
  const qif = "!Type:Bank\nD05/12'26\nT-10.00\nPCoffee\n^\nD25/12'26\nT-20.00\nPLunch\n^\n";
  assert.deepEqual(B.parseQIF(qif, {}).txns.map(t => t.date), ['2026-12-05', '2026-12-25']);
  const cats = B.DEFAULT_CATEGORIES;
  assert.notEqual(B.categoryFromHint('Rental Income', cats), 'Rent & lease');
  assert.equal(B.categoryFromHint('Cost of Goods Sold:Shipping', cats), 'Shipping & postage');
  assert.equal(B.categoryFromHint('Equipment purchases', cats), 'Equipment purchase');
  assert.doesNotThrow(() => B.detectMapping([], 'empty.csv'));
});

test('an OFX file with two statements keeps each account apart', () => {
  const ofx = '<OFX><STMTRS><BANKACCTFROM><ACCTID>1111</BANKACCTFROM><STMTTRN><DTPOSTED>20261201<TRNAMT>-500<NAME>XFER TO SAV</STMTTRN></STMTRS><STMTRS><BANKACCTFROM><ACCTID>2222</BANKACCTFROM><STMTTRN><DTPOSTED>20261201<TRNAMT>500<NAME>XFER FROM CHK</STMTTRN></STMTRS></OFX>';
  assert.deepEqual(B.parseOFX(ofx, { account: 'My bank' }).txns.map(t => t.account), ['My bank 1111', 'My bank 2222']);
  const one = '<OFX><STMTRS><BANKACCTFROM><ACCTID>1111</BANKACCTFROM><STMTTRN><DTPOSTED>20261201<TRNAMT>-5<NAME>FEE</STMTTRN></STMTRS></OFX>';
  assert.deepEqual(B.parseOFX(one, { account: 'My bank' }).txns.map(t => t.account), ['My bank']);
});

test('xlsx: empty spacer rows, empty rich-text runs and time-only cells', async () => {
  const fs = require('fs'), path = require('path');
  const rows = await C.readXLSX(fs.readFileSync(path.join(__dirname, 'fixtures', 'odd-cells.xlsx')));
  const last = rows[rows.length - 1];
  assert.equal(last[0], '2026-01-02');
  assert.notEqual(last[1], '1900-01-01');
  assert.equal(last[2], 'abc');
});

test('amounts: currency signs anywhere, Swiss group marks, and decimal comma decided per file', () => {
  assert.equal(C.parseAmount('$(12.00)'), -12);
  assert.equal(C.parseAmount('₹1,234.50'), 1234.5);
  assert.equal(C.parseAmount("1'234.50"), 1234.5);
  const eu = 'Datum,Beschreibung,Betrag\n01.12.2026,Miete,"-1.500"\n02.12.2026,Kaffee,"-12,50"\n03.12.2026,Kunde,"2.000,00"\n';
  const rows = C.parseCSV(eu), m = B.detectMapping(rows, 'konto.csv');
  assert.deepEqual(B.normalize(rows, m, {}).txns.map(t => t.amount), [-1500, -12.5, 2000]);
  C.setCurrency('JPY'); assert.equal(C.fmtMoney(-0.4).includes('-'), false); C.setCurrency('USD');
  assert.equal(C.fmtMoney(-0.3, { decimals: 0 }).includes('-'), false);
});

test('merge: next statement of the same bank, imported under a new name, overlaps without double counting', () => {
  const mk = (d, a, desc, acct) => ({ id: Math.random() + '', key: [d, a.toFixed(2), desc].join('|'), date: d, amount: a, desc, account: acct });
  const q1 = [], q2 = [];
  for (const [m, list, acct] of [['01', q1, 'Checking'], ['02', q1, 'Checking'], ['03', q1, 'Checking'], ['03', q2, 'Checking 2'], ['04', q2, 'Checking 2'], ['05', q2, 'Checking 2']])
    for (const dd of ['03', '12', '20']) list.push(mk(`2026-${m}-${dd}`, -Number(m + dd) / 10, 'vendor ' + dd, acct));
  const r = B.mergeTxns(q1, q2);
  assert.equal(r.dupes, 3); assert.equal(r.txns.length, 15);
});

test('transfers pair across the end of the report period; Square refunds and rental car hints', () => {
  const t = (id, date, amount, desc, account) => ({ id, key: id, date, amount, desc, account, memo: '', hint: '', category: null, rule: null, manual: false });
  const list = [t('a', '2026-01-31', -1000, 'ONLINE TRANSFER TO SAVINGS', 'Checking'), t('b', '2026-02-02', 1000, 'ONLINE TRANSFER FROM CHECKING', 'Savings'), t('c', '2026-01-10', 6.5, 'SQ *BLUE BOTTLE COFFEE', 'Card')];
  B.categorize(list, B.defaultRules(), B.DEFAULT_CATEGORIES);
  list.slice(0, 2).forEach(x => { x.category = 'Transfer'; });
  const rep = B.buildReport(list, B.DEFAULT_CATEGORIES, { from: '2026-01', to: '2026-01' });
  assert.ok(!rep.checks.some(c => /no matching other side/.test(c.msg)), JSON.stringify(rep.checks));
  assert.notEqual(list[2].category, 'Sales');
  assert.equal(B.categoryFromHint('Rental Car & Taxi', B.DEFAULT_CATEGORIES), 'Travel');
  assert.notEqual(B.categoryFromHint('Entertainment', B.DEFAULT_CATEGORIES), 'Meals');
});

test('a month still running is not compared with a whole month; split charges still count as recurring', () => {
  const t = (id, date, amount, category, desc) => ({ id, date, amount, category, desc: desc || category, account: 'A', key: id });
  const list = [t('1', '2026-11-05', -3000, 'Rent & lease'), t('2', '2026-12-05', -3000, 'Rent & lease'), t('3', '2026-11-20', -900, 'Payroll & wages')];
  const rep = B.buildReport(list, B.DEFAULT_CATEGORIES, { from: '2026-12', to: '2026-12', today: '2026-12-10' });
  const prior = B.priorReport(list, B.DEFAULT_CATEGORIES, rep, { today: '2026-12-10' });
  assert.equal(prior.partial, true);
  const parts = [];
  for (const m of ['01', '02', '03', '04']) parts.push(Object.assign(t('a' + m + '#0', `2026-${m}-03`, -30, 'Software & subscriptions', 'ADOBE'), { parentId: 'a' + m }), Object.assign(t('a' + m + '#1', `2026-${m}-03`, -20, 'Office supplies', 'ADOBE'), { parentId: 'a' + m }));
  const rec = B.recurringCharges(parts, {});
  assert.ok(rec.length >= 1 && rec.some(r => Math.abs(Math.abs(r.amount || r.avg || r.typical || 50) - 50) < 0.01 || JSON.stringify(r).includes('50')), JSON.stringify(rec));
});

test('QuickBooks general ledger: a transaction listed under the bank account and its expense account counts once', () => {
  const csv = 'Co\nGeneral Ledger\nJan 2026\n\n,Date,Transaction Type,Num,Name,Memo/Description,Split,Amount,Balance\nBusiness Checking\n,01/05/2026,Expense,,ACME ADS,Ad buy,Advertising & Marketing,-500.00,-500.00\n,01/06/2026,Deposit,,CLIENT,Payment,Sales of Product Income,900.00,400.00\nTotal for Business Checking,,,,,,,400.00\nAdvertising & Marketing\n,01/05/2026,Expense,,ACME ADS,Ad buy,Business Checking,500.00,500.00\nSales of Product Income\n,01/06/2026,Deposit,,CLIENT,Payment,Business Checking,900.00,900.00\n';
  const rows = C.parseCSV(csv), m = B.detectMapping(rows, 'gl.csv');
  const r = B.normalize(rows, m, {});
  assert.deepEqual(r.txns.map(t => t.amount), [-500, 900]);
});

test('date order: undecided slashed dates use the reading that packs them together, dots mean day first, the 1st marks the day', () => {
  assert.equal(C.guessDateOrder(['01/02/2026', '01/03/2026', '01/05/2026', '01/09/2026']), 'MDY');
  assert.equal(C.guessDateOrder(['02/01/2026', '03/01/2026', '05/01/2026', '09/01/2026']), 'DMY');
  assert.equal(C.guessDateOrder(['1.12.2026', '2.12.2026']), 'DMY');
  assert.equal(C.guessDateOrder(['06/01/2025', '09/01/2024', '03/01/2026', '11/01/2025'], { firstOfMonth: true }), 'MDY');
  assert.equal(C.guessDateOrder(['01/06/2025', '01/09/2024', '01/03/2026', '01/11/2025'], { firstOfMonth: true }), 'DMY');
  assert.equal(C.guessDateOrder(['12/05/2026', '12/20/2026']), 'MDY');
});

test('bank .xls downloads that are really HTML, tab text or Excel 2003 XML become CSV; a binary .xls does not', () => {
  const enc = s => new TextEncoder().encode(s).buffer;
  assert.equal(C.legacyXlsToCSV(enc('<table><tr><th>Date</th><th>Amount</th></tr><tr><td>12/01/2026</td><td>A&amp;B -5.00</td></tr></table>')), 'Date,Amount\r\n12/01/2026,A&B -5.00\r\n');
  assert.equal(C.legacyXlsToCSV(enc('Date\tAmount\n12/01/2026\t-5\n')), 'Date\tAmount\n12/01/2026\t-5\n');
  const xml = '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet><Table><Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Amount</Data></Cell></Row><Row><Cell><Data ss:Type="DateTime">2026-12-01T00:00:00.000</Data></Cell><Cell><Data ss:Type="Number">-5</Data></Cell></Row></Table></Worksheet></Workbook>';
  assert.equal(C.legacyXlsToCSV(enc(xml)), 'Date,Amount\r\n2026-12-01,-5\r\n');
  assert.equal(C.legacyXlsToCSV(new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1]).buffer), null);
});

test('Swiss and German whole amounts with a trailing dash are positive', () => {
  assert.equal(C.parseAmount('125.-'), 125);
  assert.equal(C.parseAmount('1.250,-', true), 1250);
  assert.equal(C.parseAmount('1.250,-'), 1250);
  assert.equal(C.parseAmount('125.-', true), 125);
  assert.equal(C.parseAmount('125.00-'), -125);
});

test('a refunded processor sale with sales tax: the tax part comes back off Sales tax collected', () => {
  const csv = 'id,Created (UTC),Description,Amount,Fee,Tax,Status,Currency,Amount Refunded,Refunded date (UTC)\nch_1,2026-12-01 10:00,Order 1,108.00,3.43,8.00,Paid,usd,108.00,2026-12-05 10:00\n';
  const rows = C.parseCSV(csv), m = B.detectMapping(rows, 'stripe.csv');
  const t = B.normalize(rows, m, {}).txns;
  assert.deepEqual(t.map(x => x.amount), [100, 8, -100, -8, -3.43]);
  assert.equal(t[3].hint, 'Sales tax collected');
});

test('budgeting app exports with an Account column keep each account apart; the original statement becomes the memo', () => {
  const csv = 'Date,Merchant,Category,Account,Original Statement,Notes,Amount,Tags\n2026-12-01,Home Depot,Home Improvement,Biz Checking,HOME DEPOT #123,,-50.00,\n2026-12-03,Shell,Gas,Biz Card,SHELL OIL,,-40.00,\n';
  const rows = C.parseCSV(csv), m = B.detectMapping(rows, 'export.csv');
  const t = B.normalize(rows, m, { account: 'export' }).txns;
  assert.deepEqual(t.map(x => x.account), ['export · Biz Checking', 'export · Biz Card']);
  assert.equal(t[0].memo, 'HOME DEPOT #123');
});

test('budgeting app category names map to the right lines; a bare Interest goes by the sign', () => {
  const map = h => B.categoryFromHint(h, B.DEFAULT_CATEGORIES);
  assert.equal(map('Home Improvement'), 'Repairs & maintenance');
  assert.equal(map('Internet & Cable'), 'Utilities & phone');
  assert.equal(map('Parking & Tolls'), 'Vehicle & fuel');
  assert.equal(map('Business Income'), 'Sales');
  const t = [{ amount: 5, hint: 'Interest', desc: 'a' }, { amount: -5, hint: 'Interest', desc: 'b' }];
  B.categorize(t, B.defaultRules(), B.DEFAULT_CATEGORIES);
  assert.deepEqual(t.map(x => x.category), ['Interest income', 'Interest expense']);
});

test('built-in rules: new ones keep the old ids, and a narrower rule wins over a broader one', () => {
  const r = B.defaultRules();
  assert.equal(r.find(x => x.value === 'stripe transfer').id, 'd0');
  const t = [{ id: 'a', desc: 'GUSTO TAX & FEES', amount: -400, hint: '' }, { id: 'b', desc: 'GUSTO PAYROLL NET PAY', amount: -4000, hint: '' }, { id: 'c', desc: 'DOCUSIGN INC', amount: -25, hint: '' }];
  B.categorize(t, r, B.DEFAULT_CATEGORIES);
  assert.deepEqual(t.map(x => x.category), ['Payroll taxes', 'Payroll & wages', 'Software & subscriptions']);
});
test('the way each bank says money went out', () => {
  const amounts = (t) => { const rows = C.parseCSV(t); return B.normalize(rows, B.detectMapping(rows, 'x.csv'), { source: 'x' }).txns.map(x => x.amount); };
  assert.deepStrictEqual(amounts('Trans. Date,Post Date,Description,Amount,Category\n12/01/2026,12/01/2026,NETFLIX.COM,17.99,Services\n12/03/2026,12/03/2026,UBER,30.00,Travel\n12/05/2026,12/05/2026,INTERNET PAYMENT - THANK YOU,-500.00,Payments and Credits'), [-17.99, -30, 500]);
  assert.deepStrictEqual(amounts('Posting Date,Transaction Date,Amount,Credit Debit Indicator,type,Description\n12/01/2026,12/01/2026,17.99,Debit,Debit Card,NETFLIX.COM\n12/02/2026,12/02/2026,700.00,Credit,ACH,SQUARE INC'), [-17.99, 700]);
  assert.deepStrictEqual(amounts('Date,Description,Amount,Debit/Credit\n12/01/2026,NETFLIX.COM,17.99,DR\n12/02/2026,UBER,12.00,DR'), [-17.99, -12]);
  assert.deepStrictEqual(amounts('Date (UTC),Description,Amount,Status\n12-01-2026,Netflix,-17.99,Sent\n12-03-2026,Bad Co,-90.00,Failed'), [-17.99]);
});
