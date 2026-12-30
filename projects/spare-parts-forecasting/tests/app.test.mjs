// Run: node --test tests/app.test.mjs   Checks the browser tool against the Python used in the study.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import sample from '../app/sample.js';
const key = JSON.parse(fs.readFileSync(new URL('./app_key.json', import.meta.url))), T = sample.labels.length, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
test('the replay and the lookup match the study\'s Python for three lead times', () => {
  for (const k of key) { const b = c.backtest(sample, { lead: k.lead, least: 1 }); for (const m of ['lookup', 'rule']) b[m].forEach((p, i) => { near(p.demand, k[m][i][0]); near(p.fill, k[m][i][1]); near(p.stock, k[m][i][2]); }); }
});
test('today\'s targets match', () => {
  for (const k of key) { assert.deepEqual(sample.parts.map(p => c.keyOf(p.y, T)), k.now); const m = c.learn(sample.parts.map(p => p.y), T, k.lead + 1); for (const [p, v] of Object.entries(k.targets)) k.now.forEach((q, i) => near(c.level(m.get(q) || [], +p), v[i])); }
});
test('thin evidence is widened to 30 cases or more', () => { const m = c.learn(sample.parts.map(p => p.y), T, 3); for (let k = 0; k < 42; k++) assert.ok(c.cases(m, k).v.length >= 30); });
test('no future months are used', () => {
  const cut = { ...sample, parts: sample.parts.map(p => ({ ...p, y: p.y.map((v, i) => i >= T - 1 ? 99 : v) })) }, a = c.learn(sample.parts.map(p => p.y), T - 1, 3), b = c.learn(cut.parts.map(p => p.y), T - 1, 3); assert.deepEqual([...a], [...b]);
});
test('both file layouts give the same usage, and problems are listed', () => {
  const wide = c.readUsage(c.parseCsv('Part,On Hand,2026-01,2026-02,2026-03\nA,"1,000",1,,3\nB,x,0,-2,5\nA,1,1,1,1')), long = c.readUsage(c.parseCsv('part,month,qty\nA,2026-01,1\nA,3/2026,2\nA,2026-03-15,1\nB,2026-03,5\nB,soon,1'));
  assert.deepEqual(wide.parts.map(p => p.y), [[1, 0, 3], [0, 0, 5]]); assert.equal(wide.parts[0].onHand, 1000); assert.equal(wide.problems.length, 3);
  assert.deepEqual(long.parts.map(p => p.y), [[1, 0, 3], [0, 0, 5]]); assert.deepEqual(long.labels, ['2026-01', '2026-02', '2026-03']); assert.equal(long.problems.length, 1);
  assert.throws(() => c.targets(long), /at least 15 months/);
});
test('the tool picks whichever method needed less stock, at a setting that reached the goal', () => {
  const b = c.backtest(sample), w = c.choose(b, .9); assert.equal(w.use, w.lookup < w.rule ? 'lookup' : 'rule'); assert.ok(b[w.use].find(p => p.setting === w.setting).fill >= .9);
  assert.equal(c.choose(b, 1).use, null);
});
