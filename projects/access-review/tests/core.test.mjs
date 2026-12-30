// Run: node --test tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import sample from '../app/sample.js';
const KEY = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url))), TRUTH = JSON.parse(fs.readFileSync(new URL('./truth.json', import.meta.url)));
const sorted = (a) => a.map(x => JSON.stringify(x)).sort();

test('every finding matches the Python answer key on 60 random companies', () => {
  let n = 0;
  for (const [k, { company, expect: E }] of KEY.cases.entries()) {
    const M = c.build(company, c.day(KEY.as_of)), R = c.run(M), at = `company ${k}`;
    assert.deepEqual(sorted(R.conflicts.map(x => [x.user.id, x.rule.n, !!x.oneRole])), sorted(E.conflicts), at + ' conflicts'); n += E.conflicts.length;
    assert.deepEqual(sorted(R.toxic.map(t => [t.role.id, t.rule.n, t.holders])), sorted(E.toxic), at + ' toxic roles');
    assert.deepEqual(Object.fromEntries(R.fixes.map(f => [f.user.id, f.remove.map(r => r.id)])), E.fixes, at + ' fixes');
    assert.deepEqual(R.leavers.map(u => u.id).sort(), E.leavers, at + ' leavers');
    assert.deepEqual(sorted(R.dormant.map(d => [d.user.id, d.idle])), sorted(E.dormant), at + ' dormant');
    assert.deepEqual(sorted(R.generic.map(g => [g.user.id, g.shared, g.noOwner])), sorted(E.generic), at + ' generic');
    assert.deepEqual(sorted(R.unusual.map(x => [x.user.id, x.role.id])), sorted(E.unusual), at + ' unusual');
    assert.deepEqual(R.privileged.map(p => p.user.id).sort(), E.privileged, at + ' privileged');
  }
  assert.equal(n, KEY.facts.conflicts);
});

test('every suggested fix clears every conflict, and no smaller one does', () => {
  for (const { company } of KEY.cases.slice(0, 25)) {
    const M = c.build(company, c.day(KEY.as_of)), R = c.run(M);
    for (const f of R.fixes) {
      const left = { ...company, access: company.access.filter(a => !(a.user === f.user.id && f.remove.some(r => r.id === a.role))) };
      assert.equal(c.conflicts(c.build(left, M.asOf)).filter(x => x.user.id === f.user.id).length, 0, `${f.user.id} still has a conflict`);
      for (const keep of f.remove) {                 // put any one role back and a conflict returns
        const back = { ...company, access: company.access.filter(a => !(a.user === f.user.id && f.remove.some(r => r.id === a.role && r !== keep))) };
        assert.ok(c.conflicts(c.build(back, M.asOf)).some(x => x.user.id === f.user.id), `${f.user.id}: ${keep.id} did not need to go`);
      }
    }
  }
});

test('one removal can clear several conflicts, and the tie goes to the role the department does not use', () => {
  const roles = [['Pay', 'release'], ['Vendor', 'vendor'], ['Vendor', 'bank'], ['Clerk', 'invoice'], ['Buyer', 'order'], ['Dock', 'receive']].map(([role, permission]) => ({ role, permission }));
  const rules = [['vendor', 'release'], ['bank', 'release'], ['invoice', 'release'], ['order', 'receive']].map(([permission_a, permission_b]) => ({ permission_a, permission_b }));
  const users = ['a', 'b', 'c', 'd'].map(user => ({ user, department: 'Purchasing', manager: 'M', status: 'Active' }));
  const access = [['a', 'Pay'], ['a', 'Vendor'], ['a', 'Clerk'], ['b', 'Buyer'], ['b', 'Dock'], ['c', 'Buyer'], ['d', 'Buyer']].map(([user, role]) => ({ user, role }));
  const R = c.run(c.build({ users, access, roles, rules }, 0));
  assert.equal(R.conflicts.length, 4);
  assert.deepEqual(R.fixes.map(f => [f.user.id, f.conflicts.length, f.remove.map(r => r.id)]), [['a', 3, ['Pay']], ['b', 1, ['Dock']]]);
});

test('a role that breaks a rule by itself is reported as a role problem', () => {
  const M = c.build({ users: [{ user: 'a', status: 'Active' }, { user: 'b', status: 'Active' }], access: [{ user: 'a', role: 'Super' }, { user: 'b', role: 'Super' }, { user: 'b', role: 'Other' }],
    roles: [{ role: 'Super', permission: 'order' }, { role: 'Super', permission: 'approve' }, { role: 'Other', permission: 'order' }], rules: [{ permission_a: 'order', permission_b: 'approve' }] }, 0), R = c.run(M);
  assert.deepEqual(R.toxic.map(t => [t.role.id, t.holders]), [['Super', 2]]);
  assert.ok(R.fixes.every(f => f.remove.length === 1 && f.remove[0].id === 'Super' && f.redesign[0].id === 'Super'));
});

test('messy files are reported, not guessed at', () => {
  const M = c.build({ users: [{ user: 'Ann', status: 'active', last_login: 'soon' }, { user: 'ann' }], access: [{ user: 'ANN', role: 'clerk' }, { user: 'ann', role: 'Clerk' }, { user: 'zed', role: 'Mystery' }],
    roles: [{ role: 'Clerk', permission: 'Enter' }], rules: [{ permission_a: 'enter', permission_b: 'Aprove' }, { permission_a: 'x', permission_b: 'x' }] }, c.day('2027-01-04'));
  assert.equal(M.users.length, 2); assert.equal(M.users[0].roles.length, 1, 'the same role typed twice in different capitals counts once');
  assert.equal(M.rules.length, 1); assert.equal(M.problems.length, 5);
  assert.deepEqual(c.leavers(M).map(u => u.id), ['zed']);
});

test('the made-up company: what the tests find of what was planted', () => {
  const M = c.build(sample, c.day(sample.asOf)), R = c.run(M), ids = (a) => a.map(x => (x.user || x).id);
  for (const u of [...TRUTH.twoRole, ...TRUTH.toxic]) assert.ok(R.fixes.some(f => f.user.id === u), u + ' has a conflict');
  assert.equal(R.fixes.length, TRUTH.twoRole.length + TRUTH.toxic.length, 'and nobody else does');
  assert.deepEqual(ids(R.leavers).sort(), [...TRUTH.leavers].sort()); assert.deepEqual(ids(R.dormant).sort(), [...TRUTH.dormant].sort());
  assert.ok(!ids(R.dormant).includes(TRUTH.notFlagged[0]), 'someone who started last week is not called dormant');
  assert.deepEqual(ids(R.generic).sort(), [...TRUTH.generic].sort());
  for (const x of TRUTH.unusual) assert.ok(R.unusual.some(u => `${u.user.id}|${u.role.id}` === x), x);
  const three = R.fixes[0];
  console.log('      facts:', JSON.stringify({ users: M.users.length, assignments: M.withAccess.reduce((a, u) => a + u.roles.length, 0), roles: M.roles.length, rules: M.rules.length, conflicts: R.conflicts.length, people: R.fixes.length, removals: R.fixes.reduce((a, f) => a + f.remove.length, 0),
    byRole: R.conflicts.filter(x => x.oneRole).length, toxic: [...new Set(R.toxic.map(t => t.role.id))], top: [three.user.name, three.conflicts.length, three.remove.map(r => r.id)], leavers: R.leavers.length, dormant: R.dormant.length, never: R.dormant.filter(d => d.never).length,
    generic: R.generic.length, unusual: R.unusual.length, privileged: R.privileged.length, suggested: R.suggest.size, managers: c.packets(M).length }));
});
