// Run: node --test tests/core.test.mjs   (Node 20 or newer, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import sample from '../app/sample.js';
const key = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url)));
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);
const m = c.load(sample);

test('normal and F tails match scipy', () => {
  for (const [z, p] of key.normal) assert.ok(Math.abs(c.cdf(z) - p) < 1e-13 && Math.abs(c.cdf(z) / p - 1) < 1e-8, `z ${z}`);
  for (const [f, a, b, p] of key.fTail) near(c.fTail(f, a, b), p, 1e-9, `F ${f}`);
});
test('gauge studies match statsmodels on a published example and 60 random ones', () => {
  key.studies.forEach(({ rows, key: k }, i) => { const g = c.gaugeStudy(rows); for (const f of Object.keys(k)) near(g[f], k[f], 1e-7, `study ${i} ${f}`); });
  const g = c.gaugeStudy(key.studies[0].rows); assert.deepEqual([g.repeat, g.reproduce, g.gauge].map(x => x.toFixed(5)), ['0.19993', '0.22684', '0.30237']); assert.equal(g.categories, 4);
});
test('capability, expected rejects and the bell-shape test match scipy and statsmodels', () => {
  for (const s of key.sets) {
    const r = c.capability(s.values, 1, s), n = c.normality(s.values), N = s.values.length;
    near(r.ppk, s.ppk, 1e-9); near(r.expectedOut, s.out, 1e-9);
    near(n.a2, s.a2 * (1 + .75 / N + 2.25 / N ** 2), 1e-9); assert.ok(Math.abs(n.p - s.p) < 1e-6, `${n.p} vs ${s.p}`);
  }
});
test('chart limits use the right constants, worked out by integration', () => {
  for (const [n, d2, d3] of key.constants) {
    const groups = Array.from({ length: 5 }, (_, i) => ({ id: i, values: Array.from({ length: n }, (_, k) => 10 + k / (n - 1)) })), ch = c.chart(groups); // every range is exactly 1
    near(ch.sigma, 1 / d2, 1e-3, `n ${n}`); near(ch.high - ch.center, 3 / d2 / Math.sqrt(n), 1e-3); near(ch.rHigh, 1 + 3 * d3 / d2, 2e-3); near(ch.rLow, Math.max(0, 1 - 3 * d3 / d2), 2e-3);
  }
});
test('individuals chart, by hand', () => { const ch = c.chart([10, 12, 11, 13].map((v, i) => ({ id: i, values: [v] }))); near(ch.center, 11.5, 1e-12); near(ch.rbar, 5 / 3, 1e-12); near(ch.high, 11.5 + 3 * (5 / 3) / 1.128, 1e-12); });
test('each rule fires where it should and nowhere else', () => {
  const at = (z, r) => c.signals(z, [r]).map(s => s.at);
  assert.deepEqual(at([0, 3.1, -3.2, 3], 'beyond'), [1, 2]);
  assert.deepEqual(at([.1, .1, .1, .1, .1, .1, .1, .1, .1, -.1], 'run'), [7, 8]);
  assert.deepEqual(at([0, 1, 2, 3, 4, 5, 5], 'trend'), [5]); assert.deepEqual(at([5, 4, 3, 2, 1], 'trend'), []);
  assert.deepEqual(at([2.1, 0, 2.1, 0, 0], 'two'), [2]); assert.deepEqual(at([2.1, 0, -2.1], 'two'), []);
  assert.deepEqual(at([1.1, 1.1, 0, 1.1, 1.1], 'four'), [4]);
});
test('a steady process rarely raises a false alarm on the default rules', () => {
  let s = 1; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const z = Array.from({ length: 40000 }, g), rate = (r) => c.signals(z, [r]).length / z.length;
  near(rate('beyond'), 0.0027, 0.001); near(rate('run'), 2 / 256, 0.002); near(rate('trend'), 2 / 720, 0.001);
});
test('the sample tells the story it was built to tell', () => {
  const r = Object.fromEntries([...m.features.keys()].map(id => [id, c.review(m, id, { baseline: 25 })]));
  assert.deepEqual(Object.values(r).map(x => x.step), ['Find what changed', 'Find what changed', 'Fix the gauge first', 'Leave it alone']);
  assert.equal(r['Flange thickness'].ch.signals[0].at, 30); // sample 31, where the new material lot starts
  assert.ok(Math.abs(r['Groove depth'].clean.sd - 0.0095) < 0.0025); // the part spread the sample was built with
  assert.equal(m.problems.length, 0);
});
test('bad rows are listed and the rest still works', () => {
  const x = c.load({ specs: [{ feature: 'A', lower: '5', upper: '4' }], measurements: [{ feature: 'A', sample: 1, value: 'abc' }, ...[1, 1, 2, 2, 3].map(s => ({ feature: 'A', sample: s, value: '1,000.5' })), { feature: 'B', sample: 1, value: 2 }] });
  assert.equal(x.problems.length, 4); assert.equal(x.features.get('A').groups.length, 2); assert.equal(x.features.get('A').groups[0].values[0], 1000.5);
  assert.throws(() => c.gaugeStudy([{ part: 1, operator: 'a', value: 1 }]), /at least 2 parts/);
  const u = key.studies[0].rows.slice(1); assert.throws(() => c.gaugeStudy(u), /same number of times/);
});
test('rejects ranked by count and by cost', () => {
  const p = c.pareto(m.defects, 'qty'), q = c.pareto(m.defects, 'cost');
  assert.equal(p[0].defect, 'Burr on edge'); assert.notEqual(q[0].defect, 'Burr on edge'); near(p.at(-1).cum, 1, 1e-12);
  assert.equal(p.reduce((a, x) => a + x.qty, 0), sample.defects.reduce((a, x) => a + x.qty, 0));
});
test('readings that never change are questioned, not praised', () => {
  const x = c.load({ specs: [{ feature: 'A', lower: 1, upper: 3 }], measurements: Array.from({ length: 20 }, (_, i) => ({ feature: 'A', sample: i >> 1, value: 2 })) }); assert.equal(c.review(x, 'A').step, 'Check the readings');
});
