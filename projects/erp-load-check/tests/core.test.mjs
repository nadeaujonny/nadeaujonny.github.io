// Run: node --test tests/core.test.mjs   (Node 20 or newer, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import sample from '../app/sample.js';
const key = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url)));
const job = (o = {}) => ({ files: sample, maps: Object.fromEntries(c.ORDER.map(k => [k, c.autoMap(sample[k].head, k)])), values: {}, fixes: {}, merge: {}, drop: new Set(), ...o });
const F = (k, f) => c.TEMPLATES[k].fields.find(x => x.name === f);

test('every planted defect is found, and nothing else is flagged', () => {
  const r = c.run(job());
  const found = c.ORDER.flatMap(k => r[k].errors.flatMap(x => x.errs.map(e => `${k} row ${x.i} ${e.field}: ${e.kind}`))).sort();
  assert.deepEqual(found, key.errors.map(e => `${e.file} row ${e.row} ${e.field}: ${e.kind}`).sort());
});
test('every planted duplicate vendor is suggested, and no other pair', () => {
  const r = c.run(job()), pairs = c.findDuplicates([...r.vendors.rows].map(x => x.row)).map(d => [d.a, d.b].sort().join());
  assert.deepEqual(pairs.sort(), key.duplicates.map(d => [...d].sort().join()).sort());
});
test('column names are matched on their own', () => {
  const m = job().maps;
  for (const k of c.ORDER) for (const f of c.TEMPLATES[k].fields) assert.ok(m[k][f.name], `${k}.${f.name}`);
});
test('merging a vendor moves its items and orders to the one kept', () => {
  const before = c.run(job()), after = c.run(job({ merge: { V170: 'V104', V171: 'V170' } })); // a chain: V171 > V170 > V104
  const using = (r, id) => r.items.rows.filter(x => x.row.vendor_id === id).length + r.pos.rows.filter(x => x.row.vendor_id === id).length;
  assert.equal(using(after, 'V170') + using(after, 'V171'), 0);
  assert.equal(using(after, 'V104'), using(before, 'V104') + using(before, 'V170') + using(before, 'V171'));
  assert.equal(after.vendors.count.merged, 2);
});
test('fixing a cause releases the rows that wait on it', () => {
  const r = c.run(job({ values: { vendors: { terms: { 'NET 90': 'NET60' } } } }));
  assert.ok(!r.vendors.errors.some(x => x.errs.some(e => e.field === 'terms')));
  assert.ok(!r.items.errors.some(x => x.i === 188) && !r.pos.errors.some(x => x.i === 52));
});
test('row counts and totals always reconcile', () => {
  for (const j of [job(), job({ merge: { V170: 'V104' }, drop: new Set(['items|101', 'pos|19', 'boms|3']) })]) {
    const r = c.run(j);
    for (const k of c.ORDER) {
      const n = r[k].count; assert.equal(n.legacy, n.load + n.held + n.merged + n.dropped, k);
      if (r[k].total) assert.ok(Math.abs(r[k].total.diff) < 1e-6, k);
    }
  }
  const r = c.run(job({ fixes: { 'items|83|on_hand': '14' } })); // typing over -14 with 14 must show up as a difference
  const cost = c.parseNumber(sample.items.rows[83].UNIT_COST);
  assert.ok(Math.abs(r.items.total.diff - 28 * cost) < 1e-6);
});
test('numbers as old systems print them', () => {
  for (const [s, n] of [['$1,234.50', 1234.5], ['(5.00)', -5], ['12-', -12], ['-3', -3], ['.5', .5], ['1,23', null], ['12 ea', null], ['', null], ['1.2.3', null]]) assert.equal(c.parseNumber(s), n, s);
});
test('dates in five formats, and impossible ones refused', () => {
  for (const s of ['2/3/2027', '2027-02-03', '3-FEB-27', '20270203', '46421', '03 Feb 2027', '2027-02-03T00:00:00']) assert.equal(c.iso(c.parseDate(s)), '2027-02-03', s);
  for (const s of ['2/30/2027', 'ASAP', '13/1/2027', '3-FOO-27']) assert.equal(c.parseDate(s), null, s);
});
test('cleaning single values', () => {
  assert.equal(c.clean('1970', F('vendors', 'zip')).value, '01970');
  assert.equal(c.clean(' each ', F('items', 'uom')).value, 'EA');
  assert.equal(c.clean('BX', F('items', 'uom'), { uom: { BX: 'KT' } }).value, 'KT');
  assert.match(c.clean('n/a', F('items', 'item_id')).error, /blank/);
  assert.equal(c.clean('5.0', F('items', 'std_cost')).changed, false);
  assert.equal(c.clean('5', F('items', 'std_cost')).changed, false);
});

test('a newer extract keeps mapping, translations and merges, and drops what no longer applies', () => {
  const j = job({ values: { vendors: { terms: { 'NET 90': 'NET60' } } }, merge: { V170: 'V104', V171: 'V104' }, fixes: { 'vendors|3|name': 'x', 'items|3|uom': 'EA' }, drop: new Set(['vendors|2', 'items|2']) });
  j.maps.vendors = { ...j.maps.vendors, phone: undefined };
  const id = j.maps.vendors.vendor_id, rows = sample.vendors.rows.filter(r => r[id].trim().toUpperCase() !== 'V171'), n = c.reload(j, 'vendors', { head: sample.vendors.head, rows });
  assert.deepEqual(n.merge, { V170: 'V104' }); assert.deepEqual(n.fixes, { 'items|3|uom': 'EA' }); assert.deepEqual([...n.drop], ['items|2']);
  assert.equal(n.maps.vendors.phone, undefined); assert.equal(n.maps.vendors.vendor_id, id); assert.equal(n.values.vendors.terms['NET 90'], 'NET60');
  const r = c.run(n); assert.equal(r.vendors.count.legacy, rows.length);
});
