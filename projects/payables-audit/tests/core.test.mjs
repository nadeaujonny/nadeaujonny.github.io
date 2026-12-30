// Run: node --test tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import { parseCsv } from '../app/csv.js';
import sample from '../app/sample.js';
const KEY = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url))), TRUTH = JSON.parse(fs.readFileSync(new URL('./truth.json', import.meta.url)));
const close = (a, b, what) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) || (Math.abs(a - b) < 1e-9), `${what}: ${a} vs ${b}`);
const rowsOf = (list) => list.map(x => x.row - 2).sort((a, b) => a - b), sig = (x) => JSON.stringify(x);
const ledger = (rows) => c.build(rows.map(([invoice, vendor, date, amount, entered_by, po]) => ({ invoice, vendor, date, amount, entered_by, po })));
const byRows = (a, b) => sig(a.rows) < sig(b.rows) ? -1 : 1;

test('every finding matches the Python answer key on 40 random ledgers', () => {
  let groups = 0;
  for (const [n, k] of KEY.ledgers.entries()) {
    const L = ledger(k.rows), R = c.run(L, { limit: k.limit }), E = k.expect, at = `ledger ${n}`;
    assert.deepEqual(R.dup.map(g => ({ rows: rowsOf(g.items), kind: g.kind, reversed: g.reversed, two: g.twoRecords, exposure: Math.round(g.exposure * 100) / 100 })).sort(byRows), [...E.dup].sort(byRows), at + ' duplicates'); groups += E.dup.length;
    assert.deepEqual(R.splits.map(g => ({ rows: rowsOf(g.items), sum: Math.round(g.sum * 100) / 100, signs: g.signs, strong: g.strong })).sort(byRows), [...E.splits].sort(byRows), at + ' splits');
    assert.equal(R.near.below.length, E.below, at); assert.equal(R.near.above.length, E.above, at);
    for (const [mine, theirs, what] of [[R.near.people, E.near_people, 'near people'], [R.near.vendors.map(v => ({ ...v, name: c.cleanVendor(v.name) })), E.near_vendors, 'near vendors'], [R.round.vendors.map(v => ({ ...v, name: c.cleanVendor(v.name) })), E.round.vendors, 'round'], [R.weekend.people, E.weekend.people, 'weekend']]) {
      assert.deepEqual(mine.map(p => [p.name, p.k, p.n]).sort(), theirs.map(p => [p.name, p.k, p.n]).sort(), `${at} ${what}`);
      for (const p of mine) { const q = theirs.find(t => t.name === p.name); assert.ok(Math.abs(p.chance - q.chance) <= 1e-5 * q.chance + 1e-300, `${at} ${what} chance ${p.chance} vs ${q.chance}`); }
    }
    assert.equal(R.round.items.length, E.round.count, at); assert.equal(R.weekend.items.length, E.weekend.count, at);
    const B = R.benford; assert.equal(B.n, E.benford.n);
    for (const part of ['first', 'pair']) { close(B[part].chi, E.benford[part].chi, at + ' chi'); close(B[part].mad, E.benford[part].mad, at + ' mad'); assert.ok(Math.abs(B[part].p - E.benford[part].p) <= 1e-6 * E.benford[part].p + 1e-12, `${at} p ${B[part].p} vs ${E.benford[part].p}`); assert.deepEqual(B[part].rows.map(r => r.count), E.benford[part].counts); B[part].rows.forEach((r, i) => assert.ok(Math.abs(r.z - E.benford[part].z[i]) < 1e-5, at + ' z')); }
    assert.deepEqual(B.spikes.map(s => s.d).sort((a, b) => a - b), E.benford.spikes, at + ' spikes');
    assert.deepEqual(R.outliers.map(o => o.item.row - 2).sort((a, b) => a - b), E.outliers, at + ' outliers');
    const P = c.plan(L, { conf: k.conf, tolerable: k.tolerable, expected: k.expected }), S = c.select(L, P, k.start), byRow = new Map(L.items.map(x => [x.row - 2, x.i]));
    const V = c.evaluate(P, S, new Map(Object.entries(k.audited).filter(([r]) => byRow.has(+r)).map(([r, a]) => [byRow.get(+r), a]))), X = E.sample;
    assert.equal(P.n, X.n, at + ' sample size'); close(P.interval, X.interval, at + ' interval'); assert.deepEqual(rowsOf(S.key), X.key, at + ' key items'); assert.deepEqual(rowsOf(S.picks), X.picks, at + ' picks');
    for (const f of ['projected', 'basic', 'allowance', 'upper']) close(V[f], X[f], `${at} ${f}`); close(V.keyErr, X.key_err, at + ' key errors');
  }
  assert.equal(groups, KEY.facts.dup_groups);
});

test('small statistics agree with known values', () => {
  close(c.factor(.95), 2.995732, 'factor'); close(c.factor(.95, 1), 4.743865, 'factor 1'); close(c.factor(.9, 2), 5.322320, 'factor 2');
  close(c.chiTail(11.0705, 5), 0.05, 'chi'); close(c.chiTail(124.342, 100), 0.05, 'chi 100'); close(c.binomTail(3, 10, .1), 0.0701908, 'binom'); assert.equal(c.binomTail(0, 5, .2), 1);
});

test('invoice numbers and vendor names are compared the way a person would', () => {
  for (const [a, b] of [['INV-000123', 'inv 123'], ['INV-0123', 'INV-O123'], ['1NV123', 'INV123'], ['000123', '123']]) assert.equal(c.lookId(a), c.lookId(b), `${a} / ${b}`);
  assert.equal(c.cleanVendor('The Acme Supply Co., Inc.'), c.cleanVendor('ACME SUPPLY'));
  assert.equal(c.cleanVendor('Birch & Lane'), c.cleanVendor('Birch and Lane LLC'));
  for (const [a, b, want] of [['INV1001', 'INV1002', false], ['INV1001', 'INV1010', true], ['4417', '4471', true], ['1001', '1001A', true], ['1001', '1001R2', true], ['20031', '2031', true], ['INV4417', 'INV9417', true], ['12', '13', false], ['1001', '1001', false], ['1001', '5001234', false]]) assert.equal(c.similarId(a, b), want, `${a} / ${b}`);
});

test('a monthly charge is not a duplicate, but a retyped copy of one is', () => {
  const rent = ['2026-01-02', '2026-02-02', '2026-03-02', '2026-03-09'].map((date, i) => ({ invoice: `R-${200 + i}`, vendor: 'Landlord', date, amount: 8400 }));
  assert.equal(c.duplicates(c.build(rent)).length, 0, 'four rent invoices with different numbers, one only a week after another');
  const g = c.duplicates(c.build([...rent, { invoice: 'R-2001', vendor: 'Landlord', date: '2026-01-08', amount: 8400 }]));
  assert.equal(g.length, 1); assert.equal(g[0].kind, 'typo'); assert.equal(g[0].exposure, 8400);
  const pair = [{ invoice: 'A-77', vendor: 'Shop', date: '2026-01-02', amount: 615.2 }, { invoice: 'B-12', vendor: 'Shop', date: '2026-01-09', amount: 615.2 }];
  const two = c.duplicates(c.build(pair)); assert.equal(two.length, 1); assert.equal(two[0].kind, 'amount');
  assert.equal(c.duplicates(c.build([...pair, { invoice: 'C-40', vendor: 'Shop', date: '2026-03-09', amount: 615.2 }])).length, 0, 'a third time at the same price makes it a repeating charge');
  assert.equal(c.duplicates(c.build([pair[0], { ...pair[1], date: '2026-02-20' }])).length, 0, 'seven weeks apart is outside the window');
});

test('a credit for the same amount clears a duplicate, once', () => {
  const rows = [{ invoice: '501', vendor: 'Shop', date: '2026-01-02', amount: 300 }, { invoice: '501', vendor: 'Shop', date: '2026-01-20', amount: 300 }, { invoice: '501', vendor: 'Shop', date: '2026-02-03', amount: 300 }, { invoice: 'CM-501', vendor: 'Shop Inc', date: '2026-02-10', amount: '(300.00)' }];
  const [g] = c.duplicates(c.build(rows)); assert.equal(g.reversed, 1); assert.equal(g.exposure, 300);
});

test('bad rows are reported, not guessed at', () => {
  const L = c.build([{ invoice: '1', vendor: 'A', date: '2026-02-30', amount: 5 }, { invoice: '2', vendor: 'A', date: '2026-02-03', amount: 'n/a' }, { invoice: '3', vendor: '', date: '2026-02-03', amount: 5 }, { invoice: '', vendor: 'A', date: '3/4/2026', amount: '$1,250.50' }, {}]);
  assert.equal(L.items.length, 1); assert.equal(L.items[0].amount, 1250.5); assert.equal(L.problems.length, 4);
});

test('the made-up year: what the tests find of what was planted', () => {
  const L = c.build(parseCsv(sample.csv).rows), R = c.run(L, { limit: sample.limit }), row = (x) => x.row - 2;
  const inDup = new Map(R.dup.flatMap(g => g.items.map(x => [row(x), g]))), found = (k) => TRUTH[k].filter(i => inDup.has(i)).length;
  assert.deepEqual([found('same'), found('keyed'), found('twoVendors'), found('reversed'), found('hard')], [24, 24, 10, 4, 0], 'every planted double payment except the three with a new number weeks later');
  const planted = new Set(['same', 'keyed', 'twoVendors', 'reversed', 'hard'].flatMap(k => TRUTH[k]));
  assert.equal(R.dup.filter(g => !g.items.some(x => planted.has(row(x)))).length, 0, 'no group that was not planted');
  assert.equal(R.dup.filter(g => g.reversed).length, 2);
  const strong = R.splits.filter(g => g.strong);
  assert.equal(TRUTH.splits.filter(g => strong.some(z => g.every(i => z.items.some(x => row(x) === i)))).length, 8, 'all eight split purchases are in the short list');
  assert.deepEqual(R.near.people.map(p => p.name), ['R. Okafor']); assert.deepEqual(R.weekend.people.map(p => p.name), ['T. Brandt']);
  assert.ok(R.round.vendors.some(v => v.name === 'Summit Consulting Group'));
  console.log('      facts:', JSON.stringify({ rows: L.items.length, total: Math.round(L.total), dupGroups: R.dup.length, dupExposure: Math.round(R.dup.reduce((a, g) => a + g.exposure, 0)), splitGroups: R.splits.length, strongSplits: strong.length, below: R.near.below.length, above: R.near.above.length, okafor: [R.near.people[0].k, R.near.people[0].n], others: +R.near.people[0].others.toFixed(3), roundVendors: R.round.vendors.map(v => [v.name, v.k, v.n]), weekend: [R.weekend.items.length, R.weekend.people[0].k, R.weekend.people[0].n], outliers: R.outliers.length, slipsFound: TRUTH.slips.filter(i => R.outliers.some(o => row(o.item) === i)).length, slips: TRUTH.slips.length, benford: [R.benford.fit, +R.benford.first.mad.toFixed(4), R.benford.spikes.map(s => [s.d, s.count, Math.round(s.expected), s.vendors[0].name, s.vendors[0].count])] }));
});
