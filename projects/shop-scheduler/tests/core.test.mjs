// Run: node --test tests/core.test.mjs   (Node 20 or newer, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
const key = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url))), AS_OF = c.day('2027-01-04');
const mk = (jobs, routings, centers) => c.build({ jobs, routings, centers }, AS_OF);

test('every job step starts and ends when the step-by-step Python says, for five rules on 120 shops', () => {
  let n = 0; key.forEach((x, i) => { const m = c.build(x, AS_OF); assert.deepEqual(m.problems, []);
    for (const rule of Object.keys(c.RULES)) { const r = c.run(m, { rule, hot: new Set(x.hot) }); for (const j of r.jobs) { assert.deepEqual(j.ops.map(o => [o.start, o.end]), x.want[rule][j.job.id], `shop ${i} ${rule} ${j.job.id}`); n += j.ops.length; } } });
  assert.ok(n > 20000);
});
test('no machine does two things at once, no step starts before the one before it ends, nothing runs off shift', () => {
  for (const x of key.slice(0, 40)) { const m = c.build(x, AS_OF), r = c.run(m, { rule: 'CR' }), by = new Map();
    for (const o of r.ops) { const k = o.center.id + '#' + o.machine; if (!by.has(k)) by.set(k, []); by.get(k).push(o); assert.ok(o.start >= o.ready - 1e-9); const h = o.start % 24, d = Math.floor(o.start / 24) % 7; assert.ok(d < 5 && h >= 7 && h < 7 + o.center.hpd); }
    for (const v of by.values()) { v.sort((a, b) => a.start - b.start); for (let i = 1; i < v.length; i++) assert.ok(v[i].start >= v[i - 1].end - 1e-9); }
    for (const j of r.jobs) for (let i = 1; i < j.ops.length; i++) assert.ok(j.ops[i].start >= j.ops[i - 1].end - 1e-9); }
});
const one = [{ work_center: 'Mill', machines: 1, hours_per_day: 8 }];
test('by hand: an 8-hour shop, a 12-hour job, a weekend', () => {
  const m = mk([{ job: 'A', part: 'P', qty: 12, due: '2027-01-05' }, { job: 'B', part: 'P', qty: 32, due: '2027-01-12' }], [{ part: 'P', step: 1, work_center: 'Mill', run_hours_each: 1 }], one), r = c.run(m);
  assert.deepEqual(r.jobs[0].ops.map(o => [o.start, o.end]), [[7, 24 + 11]]);            // Monday 7:00 to Tuesday 11:00
  assert.deepEqual(r.jobs[1].ops.map(o => [o.start, o.end]), [[24 + 11, 7 * 24 + 11]]);  // 32 hours: Tue 4, Wed 8, Thu 8, Fri 8, Mon 4
  assert.deepEqual(r.jobs.map(j => [j.late, c.iso(j.finishDay)]), [[0, '2027-01-05'], [0, '2027-01-11']]);
});
test('rules order a queue the way their names say', () => {
  const jobs = [{ job: 'long-early', part: 'L', qty: 1, due: '2027-01-06' }, { job: 'short-late', part: 'S', qty: 1, due: '2027-01-20' }], rt = [{ part: 'L', step: 1, work_center: 'Mill', setup_hours: 6 }, { part: 'S', step: 1, work_center: 'Mill', setup_hours: 1 }];
  const first = (rule) => c.run(mk(jobs, rt, one), { rule }).ops[0].job.id;
  assert.equal(first('EDD'), 'long-early'); assert.equal(first('SPT'), 'short-late'); assert.equal(first('FIFO'), 'long-early'); assert.equal(first('CR'), 'long-early');
  assert.equal(c.run(mk(jobs, rt, one), { rule: 'EDD', hot: new Set(['short-late']) }).ops[0].job.id, 'short-late');
});
test('more hours or machines never hurt a single-step shop, and levers report what they buy', () => {
  const x = key.find(k => k.jobs.length > 15), m = c.build(x, AS_OF), l = c.levers(m, { rule: 'EDD' }); assert.ok(l.length >= m.centers.length); for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].saves >= l[i].saves);
  const base = c.run(m, { rule: 'EDD' }).kpi; for (const v of l) assert.equal(v.saves, base.lateDays - v.lateDays);
});
test('a new order gets a finish date and names who it pushes late', () => {
  const m = mk([{ job: 'A', part: 'P', qty: 8, due: '2027-01-04' }], [{ part: 'P', step: 1, work_center: 'Mill', run_hours_each: 1 }], one), p = c.promise(m, { rule: 'EDD', hot: new Set(['NEW']) }, { id: 'NEW', part: 'P', qty: 4, due: 24, dueDay: AS_OF, release: 0, ops: [{ c: 0, hours: 4 }] });
  assert.equal(p.finish, 11); assert.deepEqual(p.bumped.map(b => [b.job.id, b.from, b.to]), [['A', 0, 1]]);
});
test('bad rows are listed', () => { const m = mk([{ job: 'A', part: 'Z', qty: 1, due: '2027-01-05' }, { job: 'B', part: 'P', qty: 1, due: 'soon' }, { job: 'C', part: 'P', qty: 0, due: '2027-01-05' }], [{ part: 'P', step: 1, work_center: 'Nope' }, { part: 'P', step: 2, work_center: 'Mill', setup_hours: 1 }], one); assert.equal(m.problems.length, 4); assert.equal(m.jobs.length, 0); });
