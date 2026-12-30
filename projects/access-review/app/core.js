// Access Review engine: who can do what, which combinations break the rules, and the smallest change that fixes each one. Pure functions, no DOM.
import { day, iso, toCsv } from './csv.js';
export { day, iso, toCsv };
export const FILES = {
  users: { label: 'Users', cols: ['user', 'name', 'department', 'manager', 'status', 'last_login'], need: ['user'] },
  access: { label: 'Who has which role', cols: ['user', 'role', 'granted_on'], need: ['user', 'role'] },
  roles: { label: 'What each role can do', cols: ['role', 'permission', 'privileged'], need: ['role', 'permission'] },
  rules: { label: 'Combinations nobody should hold', cols: ['permission_a', 'permission_b', 'risk'], need: ['permission_a', 'permission_b'] },
};
const txt = (v) => String(v ?? '').trim(), keyOf = (v) => txt(v).toLowerCase();
const yes = (v) => /^(y|yes|true|1|x)$/i.test(txt(v));
const groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
export const GENERIC = /(^|[^a-z])(admin|administrator|test|temp|shared|generic|service|svc|training|kiosk|scanner)([^a-z]|$)/i;

export function build(raw, asOf) {
  const problems = [], users = new Map(), roles = new Map(), perms = new Map();
  for (const [n, r] of (raw.users || []).entries()) {
    const id = txt(r.user); if (!id) continue;
    if (users.has(keyOf(id))) { problems.push(`Users row ${n + 2}: ${id} is listed twice. The first row is used.`); continue; }
    const login = txt(r.last_login) ? day(r.last_login) : null; if (txt(r.last_login) && login == null) problems.push(`Users row ${n + 2}: last_login "${r.last_login}" is not a date.`);
    const status = txt(r.status) || 'Active';
    users.set(keyOf(id), { id, name: txt(r.name) || id, dept: txt(r.department), manager: txt(r.manager), status, active: /^(active|a|enabled|current)$/i.test(status), login, roles: [], known: true });
  }
  for (const [n, r] of (raw.roles || []).entries()) {
    const role = txt(r.role), p = txt(r.permission); if (!role || !p) continue;
    if (!roles.has(keyOf(role))) roles.set(keyOf(role), { id: role, perms: new Set(), holders: [] });
    if (!perms.has(keyOf(p))) perms.set(keyOf(p), { id: p, privileged: false });
    roles.get(keyOf(role)).perms.add(keyOf(p)); if (yes(r.privileged)) perms.get(keyOf(p)).privileged = true;
  }
  const seen = new Set(), missingRole = new Set(), strangers = [];
  for (const [n, r] of (raw.access || []).entries()) {
    const u = txt(r.user), role = txt(r.role); if (!u || !role) continue;
    const k = keyOf(u) + '|' + keyOf(role); if (seen.has(k)) continue; seen.add(k);
    if (!users.has(keyOf(u))) { users.set(keyOf(u), { id: u, name: u, dept: '', manager: '', status: 'Not in the user list', active: false, login: null, roles: [], known: false }); strangers.push(u); }
    if (!roles.has(keyOf(role))) { roles.set(keyOf(role), { id: role, perms: new Set(), holders: [] }); missingRole.add(role); }
    const user = users.get(keyOf(u)), ro = roles.get(keyOf(role)), granted = txt(r.granted_on) ? day(r.granted_on) : null;
    user.roles.push({ role: ro, granted }); ro.holders.push(user);
  }
  if (strangers.length) problems.push(`${strangers.length} account${strangers.length > 1 ? 's have' : ' has'} access but ${strangers.length > 1 ? 'are' : 'is'} not in the user list: ${strangers.slice(0, 6).join(', ')}${strangers.length > 6 ? '…' : ''}.`);
  if (missingRole.size) problems.push(`${missingRole.size} role${missingRole.size > 1 ? 's are' : ' is'} assigned but not defined, so what ${missingRole.size > 1 ? 'they allow' : 'it allows'} is unknown: ${[...missingRole].slice(0, 6).join(', ')}${missingRole.size > 6 ? '…' : ''}.`);
  const rules = [];
  for (const [n, r] of (raw.rules || []).entries()) {
    const a = keyOf(r.permission_a), b = keyOf(r.permission_b); if (!a || !b || a === b) continue;
    for (const [k, v] of [[a, r.permission_a], [b, r.permission_b]]) if (!perms.has(k)) { perms.set(k, { id: txt(v), privileged: false }); problems.push(`Rules row ${n + 2}: no role grants "${txt(v)}", so this rule can never fire. Check the spelling.`); }
    rules.push({ n: rules.length, a, b, risk: txt(r.risk) || `${perms.get(a).id} with ${perms.get(b).id}` });
  }
  return { users: [...users.values()], roles: [...roles.values()], perms, rules, problems, asOf, withAccess: [...users.values()].filter(u => u.roles.length) };
}
const grants = (user, p) => user.roles.filter(x => x.role.perms.has(p)).map(x => x.role);

/** Every person who holds both sides of a rule, with the roles that give them each side. */
export function conflicts(M) {
  const out = [];
  for (const u of M.withAccess) for (const rule of M.rules) {
    const A = grants(u, rule.a), B = grants(u, rule.b); if (!A.length || !B.length) continue;
    out.push({ id: `c:${u.id}|${rule.n}`, user: u, rule, A, B, oneRole: A.find(r => B.includes(r)) || null });
  }
  return out;
}
/** Roles that break a rule by themselves. Nobody holding one can be fixed by taking a different role away. */
export function toxicRoles(M) {
  const out = [];
  for (const role of M.roles) for (const rule of M.rules) if (role.perms.has(rule.a) && role.perms.has(rule.b)) out.push({ role, rule, holders: role.holders.length });
  return out.sort((a, b) => b.holders - a.holders || (a.role.id < b.role.id ? -1 : 1));
}
/** For each person with conflicts: the fewest roles to remove so that no rule is broken. Ties go to the roles their own department uses least, then to the ones granted most recently. */
export function fixes(M, C = conflicts(M)) {
  const byDept = groupBy(M.withAccess, u => u.dept), out = [];
  for (const [user, list] of groupBy(C, c => c.user)) {
    const roles = user.roles.map(x => x.role), peers = (byDept.get(user.dept) || []).filter(p => p !== user);
    const common = new Map(roles.map(r => [r, peers.length ? peers.filter(p => p.roles.some(x => x.role === r)).length / peers.length : 0]));
    const when = new Map(user.roles.map(x => [x.role, x.granted]));
    const clears = (gone) => list.every(c => c.A.every(r => gone.has(r)) || c.B.every(r => gone.has(r)));
    let best = null;
    for (let size = 1; size <= roles.length && !best; size++) {
      const idx = Array.from({ length: size }, (_, i) => i);
      for (;;) {
        const set = idx.map(i => roles[i]);
        if (clears(new Set(set))) {
          const score = set.reduce((a, r) => a + common.get(r), 0), newest = set.reduce((a, r) => a + (when.get(r) ?? 0), 0), name = set.map(r => r.id).sort().join('|');
          const better = !best || score < best.score - 1e-12 || (Math.abs(score - best.score) <= 1e-12 && (newest > best.newest || (newest === best.newest && name < best.name)));
          if (better) best = { set, score, newest, name };
        }
        let i = size - 1; while (i >= 0 && idx[i] === roles.length - size + i) i--; if (i < 0) break; idx[i]++; for (let j = i + 1; j < size; j++) idx[j] = idx[j - 1] + 1;
      }
    }
    out.push({ user, conflicts: list, remove: best.set.slice().sort((a, b) => a.id < b.id ? -1 : 1), redesign: list.filter(c => c.oneRole).map(c => c.oneRole).filter((r, i, a) => a.indexOf(r) === i) });
  }
  return out.sort((a, b) => b.conflicts.length - a.conflicts.length || (a.user.id < b.user.id ? -1 : 1));
}
/** People who have left or are not in the user list but still hold roles. */
export const leavers = (M) => M.withAccess.filter(u => !u.active).sort((a, b) => b.roles.length - a.roles.length || (a.id < b.id ? -1 : 1));
/** Active people with access who have not signed in for a while, or never have. Access granted in the last `grace` days is left alone. */
export function dormant(M, { days = 90, grace = 30 } = {}) {
  const out = [];
  for (const u of M.withAccess) {
    if (!u.active) continue;
    const first = Math.min(...u.roles.map(x => x.granted ?? -Infinity)), fresh = first > M.asOf - grace;
    if (u.login == null) { if (!fresh) out.push({ user: u, never: true, idle: null }); }
    else if (M.asOf - u.login > days) out.push({ user: u, never: false, idle: M.asOf - u.login });
  }
  return out.sort((a, b) => (b.idle ?? 1e9) - (a.idle ?? 1e9) || (a.user.id < b.user.id ? -1 : 1));
}
/** Accounts that look shared or have nobody answering for them. */
export const generic = (M) => M.withAccess.filter(u => u.active && (GENERIC.test(u.id) || GENERIC.test(u.name) || !u.manager)).map(u => ({ user: u, shared: GENERIC.test(u.id) || GENERIC.test(u.name), noOwner: !u.manager }));
/** A role that belongs to another department: the person is the only one in theirs who has it. */
export function unusual(M, { minHolders = 5, share = .6 } = {}) {
  const out = [];
  for (const role of M.roles) {
    const H = role.holders.filter(u => u.active && u.dept); if (H.length < minHolders) continue;
    const by = groupBy(H, u => u.dept), [home, homeList] = [...by].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0];
    if (homeList.length / H.length < share) continue;
    for (const [dept, list] of by) if (dept !== home && list.length === 1) out.push({ id: `u:${list[0].id}|${role.id}`, user: list[0], role, home, homeCount: homeList.length, holders: H.length });
  }
  return out.sort((a, b) => b.homeCount / b.holders - a.homeCount / a.holders || (a.user.id < b.user.id ? -1 : 1));
}
/** People holding any permission marked privileged, and through which roles. */
export function privileged(M) {
  const out = [];
  for (const u of M.withAccess) { const via = u.roles.map(x => x.role).filter(r => [...r.perms].some(p => M.perms.get(p).privileged)); if (via.length) out.push({ user: u, via }); }
  return out.sort((a, b) => b.via.length - a.via.length || (a.user.id < b.user.id ? -1 : 1));
}
/** Everything at once, plus a suggested action for every role assignment that has a reason against it. */
export function run(M, opt = {}) {
  const C = conflicts(M), F = fixes(M, C), L = leavers(M), Dm = dormant(M, opt), G = generic(M), U = unusual(M), P = privileged(M), T = toxicRoles(M);
  const suggest = new Map(), add = (u, role, why) => { const k = u.id + '|' + role.id; if (!suggest.has(k)) suggest.set(k, { user: u, role, why: [] }); suggest.get(k).why.push(why); };
  for (const u of L) for (const x of u.roles) add(u, x.role, u.known ? `status is ${u.status}` : 'not in the user list');
  for (const f of F) for (const r of f.remove) add(f.user, r, `clears ${f.conflicts.length} rule ${f.conflicts.length > 1 ? 'conflicts' : 'conflict'}`);
  for (const x of U) add(x.user, x.role, `only person in ${x.user.dept} with a ${x.home} role`);
  return { conflicts: C, fixes: F, leavers: L, dormant: Dm, generic: G, unusual: U, privileged: P, toxic: T, suggest };
}
/** The review packet: each manager's people and their roles. */
export function packets(M) {
  return [...groupBy(M.withAccess, u => u.manager || '(no manager on file)')].map(([manager, people]) => ({ manager, people: people.sort((a, b) => a.name < b.name ? -1 : 1), lines: people.reduce((a, u) => a + u.roles.length, 0) })).sort((a, b) => a.manager < b.manager ? -1 : 1);
}
