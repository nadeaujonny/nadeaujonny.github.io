// Run: node --test tests/core.test.mjs   (Node 20 or newer, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import sample from '../app/sample.js';
const key = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url)));
const load = (x) => c.build(x.tasks, { start: c.day(x.start), holidays: x.holidays.map(c.day) });
const row = (id, likely, after = '', o = {}) => ({ id, task: id, likely, after, ...o }), mk = (rows, o = {}) => c.build(rows, { start: c.day('2027-01-04'), ...o });

test('dates and slack match the Python answer key on 300 random projects, planned and with status', () => {
  for (const [i, x] of key.cases.entries()) {
    const m = load(x); assert.deepEqual(m.problems, [], `case ${i}`);
    for (const [name, asOf] of [['plan', null], ['status', c.day(x.asOf)]]) {
      const s = c.schedule(m, asOf), k = x[name]; assert.equal(s.end, k.end, `case ${i} ${name}`); assert.equal(c.iso(s.finish), k.finish);
      for (const r of s.rows) { assert.deepEqual([c.iso(r.start), c.iso(r.finish)], k.tasks[r.t.id], `case ${i} ${name} ${r.t.id}`); if (r.t.id in k.slack) assert.equal(Math.min(80, r.slack), k.slack[r.t.id], `slack, case ${i} ${name} ${r.t.id}`); }
    }
  }
});
test('the simulation agrees with a separate one in numpy', () => {
  for (const x of key.cases.filter(q => q.sim)) { const s = c.simulate(load(x), { runs: 20000, seed: 9 }), tol = 0.05 * x.sim.sd + 1e-9; assert.ok(Math.abs(s.avg - x.sim.mean) < tol); for (const [q, k] of [[.5, 'p50'], [.8, 'p80'], [.95, 'p95']]) assert.ok(Math.abs(s.at(q) - x.sim[k]) < 2 * tol, `${k} ${s.at(q)} ${x.sim[k]}`); }
});
test('triangle draws match scipy', () => { for (const [u, a, b, d, v] of key.triangle) assert.ok(Math.abs(c.triangle(u, a, b, d) - v) < 1e-9); });
test('with no uncertainty, every run lands on the critical path date', () => {
  const m = mk([row('A', 3), row('B', 5, 'A'), row('C', 2, 'A'), row('D', 1, 'B, C')]), s = c.simulate(m, { runs: 50 }), p = c.schedule(m);
  assert.equal(s.at(0.01), p.end); assert.equal(s.at(1), p.end); assert.deepEqual(s.critical, p.rows.map(r => r.slack ? 0 : 1)); assert.equal(s.chance(p.finish), 1); assert.equal(s.chance(p.finish - 1), 0);
});
test('two equal paths: each decides about half the time, and together they run later than either', () => {
  const o = { low: 5, high: 15 }, m = mk([row('A', 10, '', o), row('B', 10, '', o), row('Z', 1, 'A, B')]), s = c.simulate(m, { runs: 20000 });
  assert.ok(Math.abs(s.critical[0] - .5) < .02 && Math.abs(s.critical[1] - .5) < .02); assert.ok(s.avg > 11.8);
});
test('weekends and holidays', () => {
  const m = mk([row('A', 5), row('B', 1, 'A')], { holidays: [c.day('2027-01-06')] }), p = c.schedule(m).rows; assert.equal(c.iso(p[0].finish), '2027-01-11'); assert.equal(c.iso(p[1].start), '2027-01-12');
});
test('bad lists are explained, not guessed at', () => {
  assert.throws(() => mk([row('A', 1, 'C'), row('B', 1, 'A'), row('C', 1, 'B')]), /wait on each other: .* > /);
  const m = mk([row('A', 'x'), row('A', 2), row('B', 3, 'Q'), row('C', 3, '', { low: 4 }), row('D', 1, '', { actual_finish: '2027-01-05' })]); assert.equal(m.problems.length, 5);
});
test('the sample reads clean', () => { const m = load(sample); assert.deepEqual(m.problems, []); assert.equal(m.tasks.length, 35); });
test('ids that look like link codes, and links with a delay', () => {
  const m = mk([row('TFS', 3), row('TSS', 2, 'TFS'), row('X-1', 1, 'TSS+2'), row('Y', 1, 'X-1'), row('Z', 1, 'TSSSS+1')]); assert.deepEqual(m.problems, []);
  assert.deepEqual(m.tasks.map(t => t.links.map(l => l.from.id + l.type + l.lag).join()), ['', 'TFSFS0', 'TSSFS2', 'X-1FS0', 'TSSSS1']);
});
