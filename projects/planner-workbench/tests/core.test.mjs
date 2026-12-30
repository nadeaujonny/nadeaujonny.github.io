// Run: node --test tests/core.test.mjs   (Node 20 or newer, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import sample from '../app/sample.js';

const cases = JSON.parse(fs.readFileSync(new URL('./reference_cases.json', import.meta.url)));
const AS_OF = 20000;
const load = (k) => c.build({
  parts: Object.entries(k.parts).map(([part, p]) => ({ part, make_buy: p.make ? 'Make' : 'Buy', lead_days: p.lead, on_hand: p.on_hand, safety_stock: p.ss, min_qty: p.min, multiple: p.mult })),
  bom: Object.entries(k.bom).flatMap(([parent, kids]) => Object.entries(kids).map(([component, qty_per]) => ({ parent, component, qty_per }))),
  orders: k.orders.map(o => ({ order: o.id, part: o.part, qty_open: o.qty, due: c.iso(o.due) })),
  wos: k.wos.map(w => ({ wo: w.id, part: w.part, qty_open: w.qty, due: c.iso(w.due), kit_issued: w.issued ? 'Y' : 'N' })),
  pos: k.pos.map(p => ({ po: p.id, part: p.part, qty_open: p.qty, due: c.iso(p.due), promise: c.iso(p.promise) })),
});

test('planned orders and messages match the Python answer key on 400 random factories', () => {
  for (const [i, k] of cases.entries()) {
    const r = c.mrp(load(k), AS_OF);
    const planned = r.planned.map(p => [p.part, p.qty, p.need, p.release]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
    assert.deepEqual(planned, k.expect.planned, `case ${i}`);
    assert.deepEqual(Object.fromEntries(r.actions.map(a => [a.order.id, [a.type, a.to]]).sort()), Object.fromEntries(Object.entries(k.expect.moves).sort()), `case ${i}`);
  }
});
test('clear-to-build and ship dates match the Python answer key on 400 random factories', () => {
  for (const [i, k] of cases.entries()) {
    const r = c.clearToBuild(load(k), AS_OF);
    for (const w of r.wos) assert.deepEqual([w.clear, w.finish], k.expect.wo[w.wo.id], `case ${i} ${w.wo.id}`);
    for (const s of r.ships) assert.equal(s.ship, k.expect.ship[s.order.id], `case ${i} ${s.order.id}`);
  }
});

const m = c.build(sample), asOf = c.day(sample.asOf);
test('sample data loads cleanly', () => { assert.deepEqual(m.problems, []); assert.equal(m.parts.size, sample.parts.length); });
test('blocker values add up to the value of every late order', () => {
  const k = c.clearToBuild(m, asOf), late = k.ships.filter(s => s.late && s.root);
  assert.equal(k.blockers.reduce((s, b) => s + b.value, 0), late.reduce((s, x) => s + x.value, 0));
  assert.ok(late.length > 5);
});
test('leverage: each saving is what a full rerun gives, and no helpful part is left off the list', () => {
  const l = c.leverage(m, asOf), sum = (r) => r.ships.reduce((s, x) => s + x.late, 0), before = sum(c.clearToBuild(m, asOf));
  const saved = (part) => before - sum(c.clearToBuild(m, asOf, { override: Object.fromEntries(m.pos.filter(p => p.part === part).map(p => [p.id, asOf])) }));
  assert.ok(l.rows.length >= 3);
  for (const x of l.rows) assert.equal(saved(x.part), x.days);
  const listed = new Set(l.rows.map(x => x.part));
  for (const id of m.parts.keys()) if (!listed.has(id)) assert.ok(saved(id) <= 0, id);
});
test('scorecard by hand', () => {
  const x = c.build({ parts: [{ part: 'A', lead_days: 1, on_hand: 0, unit_cost: 2 }], receipts: [
    { supplier: 'S', part: 'A', qty: 10, rejected: 1, due: '2026-06-10', received: '2026-06-10' },
    { supplier: 'S', part: 'A', qty: 10, rejected: 0, due: '2026-06-10', received: '2026-06-14' },
    { supplier: 'S', part: 'A', qty: 20, rejected: 0, due: '2026-06-10', received: '2026-06-01' },
    { supplier: 'S', part: 'A', qty: 99, rejected: 9, due: '2024-06-10', received: '2024-06-10' }],
    pos: [{ po: '1', part: 'A', supplier: 'S', qty_open: 5, due: '2026-06-20', promise: '' }] });
  const s = c.scorecard(x, c.day('2026-07-01'))[0];
  assert.equal(s.lines, 3); assert.equal(s.otd, 2 / 3); assert.equal(s.avgLate, 4); assert.equal(s.rejectRate, 1 / 40);
  assert.equal(s.pastDue, 1); assert.equal(s.unconfirmed, 1); assert.equal(s.openValue, 10);
  assert.equal(c.scorecard(x, c.day('2026-07-01'), { early: 5 })[0].otd, 1 / 3);
});
test('bad rows are reported, not fatal', () => {
  const x = c.build({ parts: [{ part: 'A', lead_days: 'soon', on_hand: '1,200' }, { part: 'A', lead_days: 1 }],
    orders: [{ order: '1', part: 'Z', qty_open: 1, due: '2026-01-01' }, { order: '2', part: 'A', qty_open: 1, due: '2026-02-30' }] });
  assert.equal(x.parts.get('A').onHand, 1200); assert.equal(x.orders.length, 0); assert.equal(x.problems.length, 4);
});
test('a looping BOM is refused with the loop named', () => {
  assert.throws(() => c.build({ parts: ['A', 'B'].map(part => ({ part, lead_days: 1, on_hand: 0 })), bom: [{ parent: 'A', component: 'B', qty_per: 1 }, { parent: 'B', component: 'A', qty_per: 1 }] }), /A > B > A/);
});
test('lot sizes', () => {
  assert.equal(c.lotSize(3, { min: 10, mult: 25 }), 25); assert.equal(c.lotSize(26, { min: 10, mult: 25 }), 50); assert.equal(c.lotSize(7, { min: 0, mult: 0 }), 7);
});
test('CSV round trip with quotes, commas, tabs and formulas', () => {
  const t = c.toCsv(['Part', 'Unit cost'], [['A, "x"', 5], ['=1+1', -3]]);
  const r = c.parseCsv(t);
  assert.deepEqual(r.head, ['part', 'unit_cost']); assert.equal(r.rows[0].part, 'A, "x"'); assert.equal(r.rows[1].part, "'=1+1"); assert.equal(r.rows[1].unit_cost, '-3');
  assert.equal(c.parseCsv('po\tpart\n1\tA').rows[0].part, 'A');
});
test('chase email lists past due lines first', () => {
  const plan = c.mrp(m, asOf), list = c.chaseList(m, plan, asOf, 'Bayline Electronics');
  assert.match(list[0].ask, /^Past due/); assert.match(c.chaseEmail(m, list, 'Bayline Electronics'), /Hello Bayline Electronics team/);
});
test('two orders with the same number are both planned, and reported', () => {
  const row = (qty_open, due) => ({ wo: '9', part: 'A', qty_open, due });
  const x = c.build({ parts: [{ part: 'A', make_buy: 'M', lead_days: 2, on_hand: 0 }], wos: [row(3, '2027-01-08'), row(4, '2027-01-12')], orders: [{ order: '1', part: 'A', qty_open: 7, due: '2027-01-12' }] });
  assert.deepEqual(x.wos.map(w => w.id), ['9', '9 (2)']); assert.equal(x.problems.length, 1);
  assert.equal(c.clearToBuild(x, c.day('2027-01-04')).ships[0].late, 0); // needs both work orders
});
test('capacity: every hour lands somewhere, weekends get none, and overloads are real', () => {
  const x = c.build({ centers: [{ work_center: 'Cell', hours_per_week: 10 }], parts: [{ part: 'A', make_buy: 'M', lead_days: 14, on_hand: 0, work_center: 'Cell', hours_each: 2 }], wos: [{ wo: '1', part: 'A', qty_open: 15, due: '2027-01-18' }] });
  const a = c.day('2027-01-04'), q = c.capacity(x, c.clearToBuild(x, a), [], a).rows[0]; // 30 hours from Monday Jan 4 to Monday Jan 18
  assert.deepEqual(q.weeks.slice(0, 3).map(w => w.load), [15, 15, 0]);
  const s = c.capacity(m, c.clearToBuild(m, asOf), c.mrp(m, asOf).planned, asOf, 60), all = s.rows.reduce((t, r) => t + r.weeks.reduce((u, w) => u + w.load, 0), 0);
  const want = [...m.wos, ...c.mrp(m, asOf).planned.filter(p => p.make)].reduce((t, w) => t + w.qty * m.parts.get(w.part).hours, 0);
  assert.ok(Math.abs(all - want) < 1e-6);
  for (const o of s.over) { const r = s.rows.find(z => z.center === o.center); assert.ok(r.weeks.find(w => w.start === o.start).load > r.hours); }
});
test('supplier dates: replaced, split, partly covered and unknown', () => {
  const raw = { pos: [{ po: 1, line: 1, part: 'A', qty_open: 10, due: '2027-01-10', promise: '' }, { po: 2, line: 1, part: 'A', qty_open: 10, due: '2027-01-10', promise: '2027-01-10' }, { po: 3, line: 1, part: 'A', qty_open: 5, due: '2027-01-10', promise: '' }] };
  const r = c.applyDates(raw, [{ po: '1', line: '1', qty: '4', new_date: '2027-01-12' }, { po: '1', line: '1', qty: '6', new_date: '2027-01-20' }, { po: '2', line: '1', qty: '7', new_date: '2027-01-15' }, { po: '9', line: '1', qty: '1', new_date: '2027-01-15' }, { po: '3', line: '1', qty: '5', new_date: 'soon' }]);
  assert.deepEqual(r.raw.pos.map(p => [p.po, p.line, p.qty_open, p.promise]), [[1, 1, 4, '2027-01-12'], [1, '1.2', 6, '2027-01-20'], [2, 1, 7, '2027-01-15'], [2, '1.2', 3, '2027-01-10'], [3, 1, 5, '']]);
  assert.equal(r.applied, 2); assert.equal(r.notes.length, 3);
  const w = c.applyDates(raw, [{ po: 1, line: 1, part: 'B', new_date: '2027-02-01' }]); assert.equal(w.applied, 0); assert.match(w.notes[0], /is for A here, not B/); assert.equal(raw.pos.length, 3);
});
test('Excel files read the same as CSV', async () => {
  const { readTable } = await import('../app/table.js'), f = fs.readFileSync(new URL('./fixture.xlsx', import.meta.url));
  const t = await readTable(new File([f], 'Open POs.xlsx'));
  assert.deepEqual(t.head, ['po', 'line', 'part', 'qty_open', 'due', 'promise', 'note']);
  assert.deepEqual(t.rows[0], { po: '7001', line: '1', part: 'E-1001', qty_open: '1250.5', due: '2027-01-09', promise: '', note: 'a & "b" <c>' });
  assert.equal(t.rows[1].due, '2027-02-28'); assert.equal(t.rows.length, 2);
  await assert.rejects(readTable(new File(['x'], 'a.xls')), /Old .xls/); await assert.rejects(readTable(new File(['nope, not a workbook at all'], 'a.xlsx')), /not a readable/);
});
