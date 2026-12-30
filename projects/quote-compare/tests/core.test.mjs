// Run: node --test tests/core.test.mjs   (Node 20 or newer, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
const key = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url))), AS_OF = c.day('2026-01-04');
const near = (a, b, what) => assert.ok(a == null ? b == null : b != null && Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

test('awards match a mixed-integer solver on 250 random RFQs, for every supplier limit, with and without late quotes', () => {
  key.forEach((x, i) => { const m = c.build(x, AS_OF); assert.deepEqual(m.problems, []); for (const late of ['avoid', 'allow']) { const w = x.want[late]; w.totals.forEach((t, k) => { const r = c.solve(m, { late, maxSuppliers: k + 1 }); near(r.feasible ? r.total : null, t, `case ${i} ${late} k=${k + 1}`); assert.equal(r.none.length, w.none); }); } });
});
test('the award adds up line by line', () => {
  for (const x of key.slice(0, 60)) { const m = c.build(x, AS_OF), r = c.solve(m); if (!r.feasible) continue; near(r.goods + r.duty + r.nre + r.freight, r.total, 'parts'); near(r.suppliers.reduce((a, u) => a + u.total, 0), r.total, 'suppliers'); assert.equal(r.lines.length + r.none.length, m.parts.length); }
});
const q = (o) => ({ breaks: [{ qty: 0, price: 1 }], moq: 0, mult: 0, lead: 0, nre: 0, ...o });
test('landed cost by hand: minimum, pack size, duty, one-time charge', () => {
  const r = c.landed(q({ breaks: [{ qty: 1, price: 2 }], moq: 100, mult: 30, nre: 50 }), 95, .1); assert.equal(r.buy, 120); assert.equal(r.extra, 25); near(r.total, 120 * 2 * 1.1 + 50, 'total');
});
test('buys up to the next price break only when that is cheaper in total', () => {
  const b = [{ qty: 1, price: 1 }, { qty: 1000, price: .8 }]; assert.deepEqual([c.landed(q({ breaks: b }), 900).buy, c.landed(q({ breaks: b }), 900).bumped], [1000, true]); assert.equal(c.landed(q({ breaks: b }), 700).buy, 700);
});
test('freight can make one supplier better than the lowest price on every line', () => {
  const m = c.build({ demand: [{ part: 'A', qty: 10 }, { part: 'B', qty: 10 }], suppliers: [{ supplier: 'X', freight: 100 }, { supplier: 'Y', freight: 100 }], quotes: [{ supplier: 'X', part: 'A', unit_price: 1 }, { supplier: 'Y', part: 'A', unit_price: 2 }, { supplier: 'X', part: 'B', unit_price: 5 }, { supplier: 'Y', part: 'B', unit_price: 4 }] }, AS_OF);
  const r = c.solve(m), n = c.lowestPrice(m); assert.equal(r.total, 160); assert.equal(r.suppliers.length, 1); assert.equal(n.total, 250); assert.equal(n.suppliers, 2);
});
test('late quotes are passed over only when an on-time quote exists', () => {
  const m = c.build({ demand: [{ part: 'A', qty: 1, need_by: '2026-01-14' }, { part: 'B', qty: 1, need_by: '2026-01-14' }], quotes: [{ supplier: 'X', part: 'A', unit_price: 1, lead_days: 30 }, { supplier: 'Y', part: 'A', unit_price: 3, lead_days: 5 }, { supplier: 'X', part: 'B', unit_price: 1, lead_days: 30 }] }, AS_OF);
  const r = c.solve(m); assert.deepEqual(r.lines.map(l => [l.supplier.id, l.c.late, l.forcedLate]), [['Y', 0, false], ['X', 20, true]]); assert.equal(c.solve(m, { late: 'allow' }).total, 2);
});
test('locks and exclusions are honored, and their cost is visible', () => {
  const x = key.find(k => k.want.allow.totals[k.suppliers.length - 1] != null && k.suppliers.length > 3), m = c.build(x, AS_OF), free = c.solve(m, { late: 'allow' }), l = free.lines[0], other = l.row.cells.findIndex((cell, i) => cell && !cell.out && i !== l.j);
  if (other < 0) return; const r = c.solve(m, { late: 'allow', lock: new Map([[l.p.id, m.suppliers[other].id]]) }); assert.equal(r.lines[0].supplier, m.suppliers[other]); assert.ok(r.total >= free.total - 1e-9);
  const ex = c.solve(m, { late: 'allow', excluded: new Set([l.supplier.id]) }); assert.ok(!ex.feasible || ex.lines.every(z => z.supplier !== l.supplier));
});
test('price to win ties the award exactly', () => {
  let n = 0; for (const x of key.slice(0, 80)) { const m = c.build(x, AS_OF), r = c.solve(m, { late: 'allow' }); if (!r.feasible) continue;
    for (const l of r.lines) l.row.cells.forEach((cell, i) => { const w = c.priceToWin(m, r, l, i); if (!w || !cell || cell.out) return; const s = m.suppliers[i]; near(cell.buy * w.price * (1 + s.duty) + cell.nre + (r.suppliers.some(u => u.s === s) ? 0 : s.freight), l.c.total, 'tie'); n++; }); }
  assert.ok(n > 200);
});
test('bad rows are listed', () => { const m = c.build({ demand: [{ part: 'A', qty: 'x' }, { part: 'B', qty: 5, need_by: 'soon' }, { part: 'B', qty: 5 }], quotes: [{ supplier: 'X', part: 'Z', unit_price: 1 }, { supplier: 'X', part: 'B', unit_price: 0 }] }, AS_OF); assert.equal(m.problems.length, 6); });
