// node --test projects/statement-converter/tests/
// Pages are built from words at positions, the same shape the PDF reader hands over. All names and amounts are made up.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ocrItems, readStatement, prove, chainStatements, toOFX, parseMoney, dateAt, toLines } from '../app/core.js';

// each row: [[x, text], ...]; "r" on x means the text ends there (numbers line up on the right)
const page = (rows, y0 = 60) => ({ width: 612, height: 792, items: rows.flatMap((r, i) => (r || []).map(([x, str]) => { const w = str.length * 4.6, right = typeof x === 'string'; return { str, x: right ? +x - w : x, y: y0 + i * 13, w, h: 9 }; })) });
const amounts = (r, k = 0) => r.accounts[k].txns.map(t => t.amount);
const status = (r, k = 0) => prove(r.accounts[k], r.unused).status;
const H = [[40, 'DATE'], [95, 'DESCRIPTION'], ['480', 'AMOUNT'], ['560', 'BALANCE']];
const period = [[300, 'January 1, 2026 through January 31, 2026']];

test('amount and running balance columns', () => {
  const r = readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$1,000.00']], [[40, 'Ending Balance'], ['330', '$1,100.00']], [], H, [[95, 'Beginning Balance'], ['560', '1,000.00']], [[40, '01/05'], [95, 'Deposit from Acme'], ['480', '250.00'], ['560', '1,250.00']], [[40, '01/09'], [95, 'City Water Bill'], ['480', '-150.00'], ['560', '1,100.00']]])]);
  assert.deepEqual(amounts(r), [250, -150]); assert.equal(status(r), 'proved'); assert.equal(r.accounts[0].txns[0].date, '2026-01-05');
});
test('separate withdrawal and deposit columns with a balance only at the end of each day', () => {
  const r = readStatement([page([period, [[40, 'Beginning balance on 1/1'], ['330', '$500.00']], [[40, 'Ending balance on 1/31'], ['330', '$640.00']], [], [['400', 'Deposits/'], ['480', 'Withdrawals/'], ['560', 'Ending daily']], [[40, 'Date'], [95, 'Description'], ['400', 'Additions'], ['480', 'Subtractions'], ['560', 'balance']], [[40, '1/4'], [95, 'Card sale batch'], ['400', '300.00']], [[40, '1/4'], [95, 'Coffee beans'], ['480', '100.00'], ['560', '700.00']], [[40, '1/8'], [95, 'Phone bill'], ['480', '60.00'], ['560', '640.00']]])]);
  assert.deepEqual(amounts(r), [300, -100, -60]); assert.equal(status(r), 'proved');
});
test('sections decide the sign when amounts have none, and totals are not transactions', () => {
  const h = [[40, 'Date'], [95, 'Description'], ['560', 'Amount']];
  const r = readStatement([page([period, [[40, 'Beginning balance on January 1, 2026'], ['330', '$200.00']], [[40, 'Deposits and other additions'], ['330', '500.00']], [[40, 'Withdrawals and other subtractions'], ['330', '-120.00']], [[40, 'Ending balance on January 31, 2026'], ['330', '$580.00']], [], [[40, 'Deposits and other additions']], h, [[40, '01/03/26'], [95, 'Client payment'], ['560', '500.00']], [[40, 'Total deposits and other additions'], ['560', '$500.00']], [], [[40, 'Withdrawals and other subtractions']], h, [[40, '01/07/26'], [95, 'Insurance'], ['560', '80.00']], [[40, '01/08/26'], [95, 'Paper towels'], ['560', '40.00']], [[40, 'Total withdrawals'], ['560', '$120.00']]])]);
  assert.deepEqual(amounts(r), [500, -80, -40]); assert.equal(status(r), 'proved');
});
test('a card: charges add to what is owed, payments take away', () => {
  const r = readStatement([page([[[300, 'Opening/Closing Date 12/16/25 - 01/15/26']], [[40, 'Payment Due Date 02/10/26']], [[40, 'Previous Balance'], ['330', '$300.00']], [[40, 'New Balance'], ['330', '$155.50']], [[40, 'Credit Limit'], ['330', '$5,000.00']], [], [[40, 'Date'], [95, 'Description'], ['560', 'Amount']], [[40, 'PAYMENTS AND CREDITS']], [[40, '12/20'], [95, 'PAYMENT THANK YOU'], ['560', '-300.00']], [[40, 'PURCHASES']], [[40, '12/28'], [95, 'OFFICE SUPPLY CO'], ['560', '100.00']], [[40, '01/03'], [95, 'GAS STATION'], ['560', '55.50']]])]);
  assert.equal(r.card, true); assert.deepEqual(amounts(r), [300, -100, -55.5]); assert.equal(status(r), 'proved');
  assert.deepEqual(r.accounts[0].txns.map(t => t.date), ['2025-12-20', '2025-12-28', '2026-01-03']); // the year turns over inside the statement
});
test('checks listed three across, with a list of daily balances that must not be counted', () => {
  const r = readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$1,000.00']], [[40, 'Ending Balance'], ['330', '$625.00']], [], [[40, 'CHECKS PAID']], [[40, '1041'], [80, '01/05'], ['170', '100.00'], [210, '1042'], [250, '01/06'], ['340', '75.00'], [380, '1044*'], [430, '01/09'], ['520', '200.00']], [], [[40, 'DAILY ENDING BALANCE']], [[40, 'DATE'], ['170', 'BALANCE'], [210, 'DATE'], ['340', 'BALANCE']], [[40, '01/05'], ['170', '900.00'], [210, '01/06'], ['340', '825.00']], [[40, '01/09'], ['170', '625.00']]])]);
  assert.deepEqual(amounts(r), [-100, -75, -200]); assert.deepEqual(r.accounts[0].txns.map(t => t.check), ['1041', '1042', '1044']); assert.equal(status(r), 'proved');
});
test('long descriptions wrap onto the next line; a date inside them is not a new transaction', () => {
  const r = readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$100.00']], [[40, 'Ending Balance'], ['330', '$80.00']], [], H, [[40, '01/05'], [95, 'Card Purchase Bookshop On'], ['480', '-20.00'], ['560', '80.00']], [[95, '04 Jan Card 9294']]])]);
  assert.equal(r.accounts[0].txns.length, 1); assert.match(r.accounts[0].txns[0].desc, /Bookshop On 04 Jan Card 9294/);
});
test('the date printed once for several payments, amount on the last line of each', () => {
  const h = [[40, 'Date'], [110, 'Description'], ['400', 'Paid In'], ['480', 'Withdrawn'], ['560', 'Balance']];
  const r = readStatement([page([[[300, '1 March 2026 to 31 March 2026']], h, [[40, '1 MAR 2026'], [110, 'BROUGHT FORWARD'], ['560', '500.00']], [[40, '3 MAR'], [110, 'Card Transaction 1000']], [[110, 'GROCER LONDON GB'], ['480', '20.00'], ['560', '480.00']], [[110, 'Card Transaction 1000']], [[110, 'BAKER LONDON GB'], ['480', '5.00'], ['560', '475.00']], [[40, '9 MAR'], [110, 'Automated Credit']], [[110, 'CLIENT LTD'], ['400', '100.00'], ['560', '575.00']]])]);
  assert.deepEqual(r.accounts[0].txns.map(t => [t.date, t.amount]), [['2026-03-03', -20], ['2026-03-03', -5], ['2026-03-09', 100]]); assert.match(r.accounts[0].txns[1].desc, /^Card Transaction 1000 BAKER/);
});
test('newest first is recognised', () => {
  const r = readStatement([page([period, [[40, 'Beginning balance'], ['330', '$100.00']], [[40, 'Ending balance'], ['330', '$130.00']], [], H, [[40, '01/20'], [95, 'Refund'], ['480', '50.00'], ['560', '130.00']], [[40, '01/10'], [95, 'Lunch'], ['480', '-20.00'], ['560', '80.00']]])]);
  assert.equal(status(r), 'proved'); assert.equal(prove(r.accounts[0]).reverse, true);
});
test('two accounts in one PDF are kept apart', () => {
  const r = readStatement([page([period, [[40, 'Everyday Checking - 1111']], H, [[40, '01/01'], [95, 'Beginning Balance'], ['560', '100.00']], [[40, '01/05'], [95, 'Paycheck'], ['480', '50.00'], ['560', '150.00']], [[40, '01/31'], [95, 'Ending Balance'], ['560', '150.00']], [], [[40, 'Savings - 2222']], H, [[40, '01/01'], [95, 'Beginning Balance'], ['560', '900.00']], [[40, '01/31'], [95, 'Interest'], ['480', '1.00'], ['560', '901.00']], [[40, '01/31'], [95, 'Ending Balance'], ['560', '901.00']]])]);
  assert.equal(r.accounts.length, 2); assert.deepEqual([status(r, 0), status(r, 1)], ['proved', 'proved']); assert.deepEqual(amounts(r, 1), [1]);
});
const simple = (close, rows) => readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$1,000.00']], [[40, 'Ending Balance'], ['330', close]], [], [[40, 'DATE'], [95, 'DESCRIPTION'], ['480', 'AMOUNT']], ...rows])]);
test('one cent out is caught', () => { const r = simple('$1,100.01', [[[40, '01/05'], [95, 'Sale'], ['480', '100.00']]]); assert.equal(status(r), 'off'); assert.equal(prove(r.accounts[0]).diff, 0.01); });
test('a sign the wrong way round is caught and pointed at', () => { const r = simple('$1,100.00', [[[40, '01/05'], [95, 'Sale'], ['480', '-250.00']], [[40, '01/06'], [95, 'Rent'], ['480', '-150.00']]]); const p = prove(r.accounts[0]); assert.equal(p.diff, 500); assert.equal(p.hints[0].kind, 'flip'); assert.deepEqual(p.hints[0].ids, [0]); });
test('a printed running balance that is wrong is caught even when the totals agree', () => {
  const r = readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$100.00']], [[40, 'Ending Balance'], ['330', '$70.00']], [], H, [[40, '01/05'], [95, 'A'], ['480', '-10.00'], ['560', '190.00']], [[40, '01/06'], [95, 'B'], ['480', '-20.00'], ['560', '70.00']]])]);
  const p = prove(r.accounts[0]); assert.equal(p.diff, 0); assert.equal(p.status, 'rows');
});
test('a scan has no text and says so', () => assert.equal(readStatement([{ width: 612, height: 792, items: [] }]).reason, 'scan'));
test('months that do not follow on, are missing, or are loaded twice', () => {
  const a = (name, open, close, from, to) => ({ name, period: { from, to }, acct: { opening: open, closing: close, txns: [{ date: from, amount: close - open }] } });
  assert.deepEqual(chainStatements([a('Mar', 110, 120, '2026-03-01', '2026-03-31'), a('Jan', 100, 110, '2026-01-01', '2026-01-31')]).notes.map(n => n.kind), ['missing']);
  assert.deepEqual(chainStatements([a('Jan', 100, 110, '2026-01-01', '2026-01-31'), a('Feb', 115, 120, '2026-02-01', '2026-02-28')]).notes.map(n => n.off), [5]);
  assert.deepEqual(chainStatements([a('Jan', 100, 110, '2026-01-01', '2026-01-31'), a('Jan (1)', 100, 110, '2026-01-01', '2026-01-31')]).notes.map(n => n.kind), ['double']);
});
test('money and dates', () => {
  assert.equal(parseMoney('(45.00)').sign, -1); assert.equal(parseMoney('6.22-').sign, -1); assert.equal(parseMoney('$1,234.56').v, 1234.56); assert.equal(parseMoney('10.00CR').sign, 1); assert.equal(parseMoney('1042'), null); assert.equal(parseMoney('45%'), null);
  const d = (s) => { const r = dateAt(s.split(' ').map(t => ({ t })), 0); return r && [r.y, r.m ?? r.n1, r.d ?? r.n2]; };
  assert.deepEqual(d('Jan 5, 2026'), [2026, 1, 5]); assert.deepEqual(d('02Jul24'), [2024, 7, 2]); assert.deepEqual(d('5 March 2026'), [2026, 3, 5]); assert.deepEqual(d('2026-01-05'), [2026, 1, 5]); assert.equal(d('99/99'), null); assert.equal(d('hello'), null);
});
test('letters placed one by one are joined into words', () => { const l = toLines({ width: 600, height: 700, items: [...'Rent'].map((c, i) => ({ str: c, x: 40 + i * 5, y: 50, w: 5, h: 9 })) }); assert.equal(l[0].text, 'Rent'); });
test('OFX: repeated payments get different ids, and text is escaped', () => {
  const o = toOFX([{ date: '2026-01-05', amount: -5, desc: 'A & B' }, { date: '2026-01-05', amount: -5, desc: 'A & B' }], { account: '4417', closing: 90 });
  const ids = [...o.matchAll(/<FITID>(\d+)/g)].map(m => m[1]); assert.equal(new Set(ids).size, 2); assert.match(o, /A &amp; B/); assert.match(o, /<BALAMT>90.00/);
});
test('random pages never crash the reader', () => {
  let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; const bits = ['01/05', '$', '-', '1,000.00', 'Balance', 'Date', 'Amount', '(5.00)', 'Checks', 'Jan', '31', 'Total', '1042', '...', 'Deposits', '|'];
  for (let n = 0; n < 300; n++) { const r = readStatement([{ width: 612, height: 792, items: Array.from({ length: 60 }, () => ({ str: bits[Math.floor(rnd() * bits.length)], x: rnd() * 600, y: rnd() * 780, w: rnd() * 60, h: 9 })) }]); for (const a of r.accounts) { prove(a, r.unused); for (const t of a.txns) assert.ok(Number.isFinite(t.amount)); } }
});
test('opening and closing balances in a row of boxes, figures underneath', () => {
  const h = [[40, 'Date'], [95, 'Description'], ['560', 'Amount']];
  const r = readStatement([page([period, [[40, 'Beginning'], [150, 'Deposits &'], [260, 'Withdrawals &'], [400, 'Closing']], [[44, 'Balance'], [160, 'Credits'], [272, 'Debits'], [404, 'Balance']], [['80', '100.00'], ['190', '50.00'], ['300', '20.00'], ['440', '130.00']], [], [[40, 'Deposits']], h, [[40, '01/05'], [95, 'Sale'], ['560', '50.00']], [], [[40, 'Withdrawals']], h, [[40, '01/06'], [95, 'Tape'], ['560', '20.00']]])]);
  assert.deepEqual(amounts(r), [50, -20]); assert.equal(status(r), 'proved'); assert.equal(r.accounts[0].opening, 100);
});
test('two lists side by side are both read', () => {
  const r = readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$0.00']], [[40, 'Ending Balance'], ['330', '$60.00']], [], [[40, 'DEPOSITS']], [[40, 'DATE'], [95, 'TRANSACTION'], ['270', 'AMOUNT'], [310, 'DATE'], [365, 'TRANSACTION'], ['560', 'AMOUNT']], [[40, '01/05'], [95, 'TELLER DEPOSIT'], ['270', '10.00'], [310, '01/09'], [365, 'TELLER DEPOSIT'], ['560', '20.00']], [[40, '01/06'], [95, 'TELLER DEPOSIT'], ['270', '30.00']]])]);
  assert.deepEqual(amounts(r).sort(), [10, 20, 30]); assert.equal(status(r), 'proved');
});
test('a box of totals to the right of the list does not interrupt it', () => {
  const r = readStatement([page([period, [[40, 'Date'], [95, 'Description'], ['330', 'Amount'], ['400', 'Balance']], [[40, '01/03'], [95, 'Beginning Balance'], ['400', '100.00']], [[40, '01/05'], [95, 'Sale'], ['330', '50.00'], ['400', '150.00'], [450, 'Total overdraft fees']], [[40, '01/06'], [95, 'Monthly Fee'], ['330', '-5.00'], ['400', '145.00'], [450, 'Year to date'], ['600', '35.00']], [[40, '01/31'], [95, 'Ending Balance'], ['400', '145.00']]])]);
  assert.deepEqual(amounts(r), [50, -5]); assert.equal(status(r), 'proved');
});
test('payments that were reversed are left out, even under their own headings', () => {
  const h = [[40, 'Date'], [95, 'Description'], ['480', 'Money out'], ['560', 'Money in']];
  const r = readStatement([page([period, [[40, 'Opening balance'], ['330', '$100.00']], [[40, 'Closing balance'], ['330', '$80.00']], [], h, [[40, '01/05'], [95, 'Lunch'], ['480', '20.00']], [], [[40, 'Reverted from January 1, 2026 to January 31, 2026']], h, [[40, '01/07'], [95, 'Insurer'], ['480', '711.87']]])]);
  assert.deepEqual(amounts(r), [-20]); assert.equal(status(r), 'proved');
});
test('a balance printed one character at a time, and two dated balances with no period', () => {
  const chars = (s, x) => [...s].map((c, i) => [x + i * 7, c]);
  const a = readStatement([page([period, [[40, 'Beginning Balance'], ...chars('$3.22-', 280)], [[40, 'Ending Balance'], ['330', '$46.78']], [], [[40, 'Date'], [95, 'Description'], ['560', 'Amount']], [[40, '01/05'], [95, 'Deposit'], ['560', '50.00']]])]);
  assert.equal(a.accounts[0].opening, -3.22); assert.equal(status(a), 'proved');
  const b = readStatement([page([[[40, 'Balance on Apr 13, 2026'], ['330', '$1.00']], [[40, 'Balance on May 13, 2026'], ['330', '$51.00']], [], [[40, 'Date'], [95, 'Description'], ['560', 'Amount']], [[40, '04/20'], [95, 'Deposit'], ['560', '50.00']]])]);
  assert.deepEqual([b.accounts[0].opening, b.accounts[0].closing], [1, 51]); assert.equal(status(b), 'proved');
});
test('a date-like phrase inside a description does not move the row to another day', () => {
  const h = [[40, 'Date'], [110, 'Description'], ['400', 'Paid In'], ['480', 'Withdrawn'], ['560', 'Balance']];
  const r = readStatement([page([[[300, '1 August 2026 to 31 August 2026']], h, [[40, '1 AUG 2026'], [110, 'BROUGHT FORWARD'], ['560', '500.00']], [[40, '30 AUG'], [110, 'CR CONE M & T']], [[110, '1st sept hut hire'], ['400', '20.00'], ['560', '520.00']], [[40, '31 AUG'], [110, 'OnLine Transaction VIA MOBILE']], [[110, 'PYMT FP 04/08/26 10 6237'], ['480', '100.00'], ['560', '420.00']]])]);
  assert.deepEqual(r.accounts[0].txns.map(t => [t.date, t.amount]), [['2026-08-30', 20], ['2026-08-31', -100]]);
});
test('columns headed only IN and OUT', () => {
  const r = readStatement([page([[[300, '01/11/2026 - 30/11/2026']], [[40, 'DATE'], [95, 'TYPE'], [190, 'TRANSACTION'], ['440', 'IN'], ['500', 'OUT'], ['570', 'BALANCE']], [[95, 'OPENING BALANCE'], ['570', '£100.00']], [[40, '01/11/2026'], [95, 'FASTER PAYMENT'], [190, 'A Friend'], ['440', '£20.00']], [[40, '01/11/2026'], [95, 'ONLINE PAYMENT'], [190, 'Shop'], ['500', '£10.00']], [[40, '01/11/2026'], [95, 'ONLINE PAYMENT'], [190, 'Cafe'], ['500', '£10.00'], ['570', '£100.00']]])]);
  assert.deepEqual(amounts(r), [20, -10, -10]);
});
test('a second account that happens to open at the same balance is kept apart', () => {
  const h = [[40, 'Date'], [95, 'Description'], ['560', 'Amount']];
  const r = readStatement([page([period, [[40, 'Beginning Balance'], ['330', '$0.00']], [[40, 'Ending Balance'], ['330', '$50.00']], [], h, [[40, '01/05'], [95, 'Deposit'], ['560', '50.00']]]), page([[[40, 'SECURITY DEPOSIT ACCOUNT ACTIVITY']], [[40, 'Jan 15'], [95, 'Beginning Balance'], ['560', '$0.00']], [[40, 'Jan 15'], [95, 'ACH TRANSFER IN'], ['560', '+$200.00']], [[40, 'Jan 31'], [95, 'Ending Balance'], ['560', '$200.00']]])]);
  assert.equal(r.accounts.length, 2); assert.deepEqual([amounts(r, 0), amounts(r, 1)], [[50], [200]]); assert.deepEqual([status(r, 0), status(r, 1)], ['proved', 'proved']);
});
test('a scan: recognised words go through the same reading and the same proof', () => {
  // Tesseract's TSV: level, page, block, paragraph, line, word, left, top, width, height, confidence, text. Pixels, 3 to a point here.
  const tsv = (lines) => ['level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext', ...lines.flatMap((ws, i) => [`4\t1\t1\t1\t${i}\t0\t100\t${200 + i * 45}\t1500\t30\t-1\t`, ...ws.map(([x, t, conf = 95], k) => `5\t1\t1\t1\t${i}\t${k}\t${x}\t${203 + i * 45}\t${t.length * 15}\t${/[a-z]/.test(t) ? 22 : 27}\t${conf}\t${t}`)])].join('\n');
  const items = ocrItems(tsv([[[900, 'January'], [1050, '1,'], [1100, '2026'], [1200, 'through'], [1340, 'January'], [1490, '31,'], [1550, '2026']], [[120, 'Beginning'], [280, 'Balance'], [900, '$1,000.00']], [[120, 'Ending'], [240, 'Balance'], [900, '$1,1O0.00']], [[120, 'DATE'], [300, 'DESCRIPTION'], [1350, 'AMOUNT']], [[120, '01/05'], [300, 'Deposit'], [430, 'from'], [520, 'Acme'], [1350, '250.00']], [[120, '01/09'], [300, 'City'], [380, 'Water'], [1350, '-150.00'], [1500, '~', 5]]]), 3);
  assert.ok(items.every(i => i.conf >= 20)); // the speck the reader wasn't sure of is dropped
  const r = readStatement([{ width: 612, height: 792, items }]);
  assert.deepEqual(amounts(r), [250, -150]); assert.equal(r.accounts[0].closing, 1100); assert.equal(status(r), 'proved'); // a letter O among digits is read as a zero
});

