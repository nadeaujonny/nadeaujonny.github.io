// node --test projects/1099-prep/tests/core.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { readPayments, readVendors, vendors, decide, checkTin, lookAlikes, nameKey, w9Email } from '../app/core.js'; import { parseCSV, readRows } from '../../business-tools/kit/kit.js';
const csv = (s) => parseCSV(s.trim());
const one = (o, year = 2026, asOf) => decide({ kind: 'services', type: 'person', tin: '12-3456780', w9: true, payments: [{ id: 0, amount: 2000, how: 'check' }], ...o }, year, asOf);
const pay = (amount, how = 'check', id = 0) => ({ id, amount, how });

test('the 2026 line is $2,000 and counts at exactly $2,000; 2025 is $600', () => {
  assert.equal(one({}).status, 'file'); assert.equal(one({ payments: [pay(1999.99)] }).status, 'no');
  assert.equal(one({ payments: [pay(600)] }, 2025).status, 'file'); assert.equal(one({ payments: [pay(599.99)] }, 2025).status, 'no');
  assert.equal(one({}).box, '1a'); assert.equal(one({ payments: [pay(600)] }, 2025).box, '1');
});
test('card and payment app payments are left out, by hand if needed', () => {
  const p = [pay(1500, 'check', 0), pay(900, 'card', 1), pay(700, 'app', 2)]; const d = one({ payments: p }); assert.equal(d.amount, 1500); assert.equal(d.byCard, 1600); assert.equal(d.status, 'no'); assert.match(d.why, /1099-K/);
  assert.equal(one({ payments: p, skip: { 2: false } }).amount, 2200); assert.equal(one({ payments: p, skip: { 0: true } }).amount, 0);
});
test('corporations are exempt, except attorneys and medical', () => {
  assert.equal(one({ type: 'corp' }).status, 'no'); assert.equal(one({ type: 'llccorp' }).status, 'no'); assert.equal(one({ type: 'corp', kind: 'attorney' }).status, 'file'); assert.equal(one({ type: 'corp', kind: 'medical' }).form, '1099-MISC'); assert.equal(one({ type: 'corp', kind: 'rent' }).status, 'no'); assert.equal(one({ type: 'llc' }).status, 'file');
});
test('royalties start at $10 and settlements at $600', () => { assert.equal(one({ kind: 'royalty', payments: [pay(10)] }).status, 'file'); assert.equal(one({ kind: 'settlement', payments: [pay(600)] }).status, 'file'); assert.equal(one({ kind: 'settlement', payments: [pay(600)] }).box, '10'); });
test('no tax type or tax ID means get a W-9; a bad tax ID is not good enough', () => { assert.equal(one({ type: 'unknown' }).status, 'w9'); assert.equal(one({ tin: '', w9: false }).status, 'w9'); assert.equal(one({ tin: '', w9: true }).status, 'file'); assert.equal(one({ tin: '12-34' }).status, 'w9'); });
test('close to the line is only mentioned while the year is still running', () => { const p = [pay(1840)]; assert.equal(one({ payments: p }, 2026, '2026-12-29').status, 'close'); assert.equal(one({ payments: p }, 2026, '2027-01-05').status, 'no'); });
test('foreign payees are not decided here', () => assert.equal(one({ type: 'foreign' }).status, 'ask'));
test('tax IDs', () => { assert.ok(checkTin('12-3456780').ok); assert.ok(checkTin('123456780').ok); assert.ok(!checkTin('000-12-3456').ok); assert.ok(!checkTin('123-00-4567').ok); assert.ok(!checkTin('111111111').ok); assert.match(checkTin('12-345').why, /has 5/); assert.ok(checkTin('').empty); });

test('QuickBooks Transaction List by Vendor: names on their own line, bills not counted twice', () => {
  const r = readPayments(csv(`Transaction List by Vendor,,,,,
Pier Avenue Coffee LLC,,,,,
"January - December, 2026",,,,,
,Date,Transaction type,Num,Account,Amount
Ana Ruiz,,,,,
,03/02/2026,Bill,12,Accounts Payable,1500.00
,03/09/2026,Bill Payment (Check),1041,Checking,-1500.00
,05/09/2026,Check,1050,Checking,-700.00
,06/09/2026,Expense,,Visa 7781,-90.00
Total for Ana Ruiz,,,,,"-2,290.00"
Bob's Signs (2),,,,,
,07/01/2026,Bill Payment (Credit Card),,Visa 7781,-3000.00
Total for Bob's Signs,,,,,-3000.00`));
  assert.equal(r.left.bills, 1); assert.equal(r.payments.length, 4); const v = vendors(r.payments, 2026).list; const ana = v.find(x => x.name === 'Ana Ruiz'), bob = v.find(x => /Bob/.test(x.name));
  assert.equal(bob.name, 'Bob\'s Signs'); assert.deepEqual(r.payments.map(p => p.how), ['check', 'check', 'card', 'card']); assert.equal(decide({ ...ana, type: 'person', tin: '12-3456780' }, 2026).amount, 2200); assert.equal(decide(bob, 2026).amount, 0);
});
test('a bank download: names come out of Zelle wording, deposits are ignored, bare checks have no name', () => {
  const r = readPayments(csv(`Date,Description,Amount
01/05/2026,Zelle payment to Ana Ruiz on 01/05 Ref # BACabc123,-1200.00
02/05/2026,Zelle Payment to Ana Ruiz JPM99abc,-900.00
02/06/2026,SQUARE INC DEPOSIT,4000.00
02/07/2026,CHECK 1042,-350.00
02/09/2026,CARD PURCHASE GROCER,-20.00`));
  const v = vendors(r.payments, 2026); const ana = v.list.find(x => /Ana/.test(x.name)); assert.equal(ana.payments.length, 2); assert.equal(decide(ana, 2026).amount, 2100); assert.equal(v.nameless.length, 1); assert.equal(r.payments.length, 4); assert.equal(r.payments.find(p => /GROCER/.test(p.raw)).how, 'card');
});
test('names that differ only in Inc or punctuation are one payee; near misses are only suggested', () => {
  assert.equal(nameKey('J. Smith Plumbing, LLC'), nameKey('J Smith Plumbing')); const L = (...n) => n.map(x => ({ key: nameKey(x), kind: 'services' }));
  assert.equal(lookAlikes(L('Dave Okafor Electric', 'Okafor Electric')).length, 1); assert.equal(lookAlikes(L('Marisol Vega', 'Marisol Vgea')).length, 1); assert.equal(lookAlikes(L('Ana Ruiz', 'Ana Lopez')).length, 0);
});
test('refunds from a vendor come off the total', () => { const r = readPayments(csv('Date,Vendor,Amount\n1/5/2026,Ana,1500\n2/5/2026,Ana,900\n3/1/2026,Ana,-500')); assert.equal(decide(vendors(r.payments, 2026).list[0], 2026).amount, 1900); });
test('merging two payees adds them together, and a merge loop does not hang', () => { const r = readPayments(csv('Date,Vendor,Amount\n1/5/2026,Ana Ruiz,1500\n2/5/2026,A Ruiz,900')); assert.equal(vendors(r.payments, 2026, {}, { 'a ruiz': 'ana ruiz' }).list.length, 1); assert.ok(vendors(r.payments, 2026, {}, { 'a ruiz': 'ana ruiz', 'ana ruiz': 'a ruiz' }).list.length); });
test('vendor list: types, W-9 and masked tax IDs', () => { const v = readVendors(csv('Vendor name,Tax ID,Tax classification,W-9 on file\nAna Ruiz,12-3456780,LLC taxed as S corp,Yes\nBo,XXX-XX-1234,Sole proprietor,No')); assert.equal(v['ana ruiz'].type, 'llccorp'); assert.equal(v['ana ruiz'].w9, true); assert.equal(v.bo.tin, undefined); assert.equal(v.bo.type, 'person'); assert.equal(readVendors(csv('Date,Name,Amount\n1/1/2026,A,5')), null); });
test('the W-9 email never asks for a tax ID by plain email', () => { const m = w9Email({ name: 'Ana Ruiz' }, {}, 'Pier Coffee', 2026); assert.match(m.body, /^Hi Ana,/); assert.match(m.body, /don't email it as a plain attachment/); });
test('the sample café gives the lists worked out by hand', async () => {
  const dir = new URL('../app/sample/', import.meta.url), rd = async (f) => readRows(new Uint8Array(fs.readFileSync(new URL(f, dir)))); const r = readPayments(await rd('payments-2026.csv')), k = readVendors(await rd('vendor-list.csv')), v = vendors(r.payments, 2026, k), by = (s) => v.list.filter(x => decide(x, 2026, '2026-12-29').status === s).map(x => x.name).sort();
  assert.deepEqual(by('file'), ['Harbor Realty Partners', 'Marisol Vega', 'Nguyen & Pratt Law Corp']); assert.deepEqual(by('w9'), ['Dave Okafor Electric', 'Gulf & Bay Refrigeration']); assert.deepEqual(by('close'), ['Priya Raman']); assert.equal(v.nameless.length, 2); assert.equal(decide(v.list.find(x => x.name === 'Marisol Vega'), 2026).amount, 12 * 640);
});
test('Xero names, PayPal’s own file, and Bank of America’s wording', () => {
  const x = readPayments(csv(`Date,Bank Account,Date Paid,Contact,Amount Paid\n5 Jan 2026,Business,5 Jan 2026,Jo Park Design,"3,000.00"`)); assert.deepEqual(x.payments.map(p => [p.name, p.amount]), [['Jo Park Design', 3000]]);
  const p = readPayments(csv(`Date,Name,Type,Status,Currency,Gross,Fee,Net\n01/05/2026,Ana Ruiz,General Payment,Completed,USD,-700.00,0.00,-700.00`)); assert.deepEqual(p.payments.map(p => [p.name, p.amount, p.how]), [['Ana Ruiz', 700, 'app']]);
  const b = readPayments(csv(`Date,Description,Amount\n01/05/2026,"Zelle payment to Maria Lopez for ""cleaning""; Conf# abc123",-450.00\n01/06/2026,"CITY LANDSCAPE DES:PAYMENT ID:1 INDN:X",-90.00`)); assert.deepEqual(b.payments.map(p => p.name), ['Maria Lopez', 'CITY LANDSCAPE']);
});
