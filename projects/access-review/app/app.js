import * as c from './core.js';
import sample from './sample.js';
import { readTable } from './table.js';
const $ = (s, el = document) => el.querySelector(s), view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const n0 = (x) => Math.round(x).toLocaleString('en-US'), plural = (n, w, ws = w + 's') => `${n0(n)} ${n === 1 ? w : ws}`;
const D = (d) => d == null ? '' : new Date(d * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const S = { tab: 'home', raw: sample, isSample: true, asOf: c.day(sample.asOf), decide: new Map(), accept: new Map(), manager: null };
let M, R, PK;
function compute() { M = c.build(S.raw, S.asOf); R = c.run(M); PK = c.packets(M); if (!PK.some(p => p.manager === S.manager)) S.manager = PK[0]?.manager ?? null; }
const table = (head, rows, empty = 'Nothing here.') => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th scope="col" class="${/^#/.test(h) ? 'num' : ''}">${h.replace(/^#/, '') || '<span class="sr-only">Decision</span>'}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="table-wrap"><p class="empty">${empty}</p></div>`;
const kpi = (l, v, s, tab) => `<div class="card kpi"><button data-go="${tab}" aria-label="${esc(l)}: ${esc(String(v))}. Open."><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${s}</div></button></div>`;
const key = (u, role) => u.id + '|' + role.id, P = (k) => M.perms.get(k).id;
const who = (u) => `<b>${esc(u.name)}</b>${u.name !== u.id ? ` <span class="small muted">${esc(u.id)}</span>` : ''}`;
const pickBox = (u, role) => { const k = key(u, role), v = S.decide.get(k) || ''; return `<select data-decide="${esc(k)}" aria-label="Decision for ${esc(role.id)} held by ${esc(u.name)}"><option value="">Not decided</option><option value="keep"${v === 'keep' ? ' selected' : ''}>Keep</option><option value="remove"${v === 'remove' ? ' selected' : ''}>Remove</option></select>`; };
const lines = () => M.withAccess.reduce((a, u) => a + u.roles.length, 0), decided = () => [...S.decide.values()].filter(Boolean).length;
const changes = () => M.withAccess.flatMap(u => u.roles.filter(x => S.decide.get(key(u, x.role)) === 'remove').map(x => [u.id, u.name, u.dept, u.manager, x.role.id, 'Remove', (R.suggest.get(key(u, x.role))?.why || ['reviewer decision']).join('; ')]));

const SCREENS = {
  home() {
    if (!M.withAccess.length) return '<h2>Overview</h2><div class="table-wrap"><p class="empty">Load the user, access, role and rule files on the Data tab.</p></div>';
    const perRole = R.conflicts.filter(x => x.oneRole).length, toxic = [...new Set(R.toxic.map(t => t.role))];
    const acc = R.fixes.filter(f => S.accept.get(f.user.id)).length;
    const rows = [['People who can do something no one person should', R.fixes.length, `${acc ? `${acc} accepted with a reason on file. ` : ''}${plural(R.conflicts.length, 'conflict')} with the rules. ${R.fixes.reduce((a, f) => a + f.remove.length, 0)} role removals clear all of them${toxic.length ? `, and ${perRole} come from ${plural(toxic.length, 'role')} that ${toxic.length > 1 ? 'break' : 'breaks'} a rule by ${toxic.length > 1 ? 'themselves' : 'itself'}` : ''}`, 'sod'],
      ['Left, but still have access', R.leavers.length, R.leavers.length ? `${R.leavers.reduce((a, u) => a + u.roles.length, 0)} roles to remove. ${R.leavers.filter(u => !u.known).length ? R.leavers.filter(u => !u.known).length + ' not in the user list at all' : 'All are in the user list as not active'}` : 'none', 'accounts'],
      ['Not signed in for 90 days', R.dormant.length, R.dormant.length ? `${R.dormant.filter(d => d.never).length} have never signed in` : 'none', 'accounts'], ['Shared, or nobody answers for them', R.generic.length, R.generic.length ? R.generic.slice(0, 4).map(g => esc(g.user.id)).join(', ') : 'none', 'accounts'],
      ["A role from another department", R.unusual.length, 'the only person in their department who holds it', 'odd'], ['Can change the system itself', R.privileged.length, 'hold a permission marked privileged', 'odd']];
    return `<h2>${plural(M.withAccess.length, 'account')}, ${plural(lines(), 'role assignment')}</h2><p class="muted">As of ${D(M.asOf)}. ${M.roles.length} roles, ${M.rules.length} rules about what one person should not be able to do alone.</p>
      ${M.problems.length ? `<div class="notice"><b>${plural(M.problems.length, 'note')} on the files:</b><ul>${M.problems.slice(0, 5).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      <div class="cards">${kpi('Rule conflicts', R.conflicts.length, `on ${plural(R.fixes.length, 'person', 'people')}`, 'sod')}${kpi('Left, still have access', R.leavers.length, 'accounts', 'accounts')}${kpi('Not used in 90 days', R.dormant.length, 'active accounts', 'accounts')}${kpi('Review progress', `${decided()} of ${lines()}`, 'role assignments decided', 'review')}</div>
      ${table(['Finding', '#Accounts', 'Detail', ''], rows.map(([t, n, d, tab]) => `<tr><td><b>${t}</b></td><td class="num">${n0(n)}</td><td class="small">${d}.</td><td><button class="btn sm" data-go="${tab}">Open</button></td></tr>`))}
      <div class="row" style="margin-top:12px"><button class="btn primary" id="applyall">Mark all suggested removals</button><button class="btn" id="changes">Download changes to make</button>${S.accept.size ? '<button class="btn" id="exceptions">Download accepted exceptions</button>' : ''}<button class="btn" id="copy">Copy summary</button></div>
      <p class="small muted">A suggested removal is a starting point for the manager's review, not a decision. Nothing here changes the system.</p>`;
  },
  sod() {
    const byRule = M.rules.map(rule => ({ rule, list: R.conflicts.filter(x => x.rule === rule) })).filter(x => x.list.length).sort((a, b) => b.list.length - a.list.length);
    const side = (roles) => roles.map(r => esc(r.id)).join(' or ');
    return `<h2>Rule conflicts</h2><p class="muted">A conflict is one person holding both halves of something that should take two people. Each person's suggestion is the fewest roles to remove that clears all of their conflicts.</p>
      <div class="two"><div><h3 style="margin-top:0">By rule</h3>${table(['What one person could do', '#People'], byRule.map(x => `<tr><td>${esc(x.rule.risk)}<br><span class="small muted">${esc(P(x.rule.a))} with ${esc(P(x.rule.b))}</span></td><td class="num">${x.list.length}</td></tr>`), 'No rule is broken.')}</div>
      <div><h3 style="margin-top:0">Roles that break a rule by themselves</h3>${table(['Role', 'Rule it breaks', '#Holders'], R.toxic.map(t => `<tr><td><b>${esc(t.role.id)}</b></td><td>${esc(t.rule.risk)}</td><td class="num">${t.holders}</td></tr>`), 'None. Every conflict comes from a combination of roles.')}${R.toxic.length ? '<p class="small muted">Taking the role away from each holder works. Splitting the role fixes it for good.</p>' : ''}</div></div>
      <h3>By person</h3>${R.fixes.map(f => `<div class="panel" style="margin-bottom:12px;padding:12px"><div class="row" style="justify-content:space-between;margin-bottom:6px"><div>${who(f.user)} <span class="small muted">${esc(f.user.dept)}${f.user.manager ? ', reports to ' + esc(f.user.manager) : ''}</span> <span class="chip ${S.accept.get(f.user.id) ? 'mute' : 'bad'}">${plural(f.conflicts.length, 'conflict')}${S.accept.get(f.user.id) ? ', accepted' : ''}</span></div><button class="btn sm" data-accept="${esc(f.user.id)}">${f.remove.every(r => S.decide.get(key(f.user, r)) === 'remove') ? 'Marked ✓' : 'Mark for removal'}</button></div>
        <ul style="margin:0 0 8px 18px;padding:0">${f.conflicts.map(x => `<li>${esc(x.rule.risk)}: <span class="small muted">${x.oneRole ? `both halves come with ${esc(x.oneRole.id)}` : `${esc(P(x.rule.a))} from ${side(x.A)}, ${esc(P(x.rule.b))} from ${side(x.B)}`}</span></li>`).join('')}</ul>
        <div class="small"><b>Suggested:</b> remove ${f.remove.map(r => esc(r.id)).join(' and ')}.${f.conflicts.length > 1 && f.remove.length === 1 ? ` That one change clears all ${f.conflicts.length}.` : ''} They keep ${f.user.roles.map(x => x.role).filter(r => !f.remove.includes(r)).map(r => esc(r.id)).join(', ') || 'no roles'}.${f.redesign.length ? ` <span class="chip warn">${esc(f.redesign.map(r => r.id).join(', '))} needs splitting</span>` : ''}</div>
        <label class="field" style="margin-top:8px">Or accept it, and say what other check covers the risk<input data-why="${esc(f.user.id)}" value="${esc(S.accept.get(f.user.id) || '')}" placeholder="For example: the controller reviews every payment run"></label></div>`).join('') || '<div class="table-wrap"><p class="empty">Nobody holds a conflicting pair.</p></div>'}`;
  },
  accounts() {
    const roles = (u) => u.roles.map(x => esc(x.role.id)).join(', ');
    return `<h2>Accounts</h2><h3>Left, but still have access</h3><p class="muted">Not active in the user list, or not in it at all, and still holding roles.</p>
      ${table(['Account', 'Status', 'Department', 'Roles', 'Last sign-in'], R.leavers.map(u => `<tr><td>${who(u)}</td><td><span class="chip bad">${esc(u.status)}</span></td><td>${esc(u.dept)}</td><td>${roles(u)}</td><td>${D(u.login) || '<span class="muted">none on file</span>'}</td></tr>`), 'None.')}
      <h3>Not signed in for 90 days</h3><p class="muted">Active accounts with access that nobody is using. Access granted in the last 30 days is left out.</p>
      ${table(['Account', 'Department', 'Manager', 'Roles', 'Last sign-in', '#Days'], R.dormant.map(d => `<tr><td>${who(d.user)}</td><td>${esc(d.user.dept)}</td><td>${esc(d.user.manager)}</td><td>${roles(d.user)}</td><td>${d.never ? '<span class="chip warn">never</span>' : D(d.user.login)}</td><td class="num">${d.never ? '' : d.idle}</td></tr>`), 'None.')}
      <h3>Shared, or nobody answers for them</h3><p class="muted">The name looks like a shared, test or service account, or there is no manager on file to review it.</p>
      ${table(['Account', 'Department', 'Roles', 'Why'], R.generic.map(g => `<tr><td>${who(g.user)}</td><td>${esc(g.user.dept)}</td><td>${roles(g.user)}</td><td>${g.shared ? '<span class="chip warn">looks shared</span> ' : ''}${g.noOwner ? '<span class="chip mute">no manager on file</span>' : ''}</td></tr>`), 'None.')}`;
  },
  odd() {
    return `<h2>Unusual access</h2><h3>A role from another department</h3><p class="muted">The role is held mostly by one department, and this person is the only one in theirs who has it. Often left over from a transfer or from covering for someone.</p>
      ${table(['Account', 'Their department', 'Role', 'Who else holds it', ''], R.unusual.map(x => `<tr><td>${who(x.user)}</td><td>${esc(x.user.dept)}</td><td><b>${esc(x.role.id)}</b></td><td>${x.homeCount} of ${x.holders} holders are in ${esc(x.home)}</td><td>${pickBox(x.user, x.role)}</td></tr>`), 'None.')}
      <h3>Can change the system itself</h3><p class="muted">Holds at least one permission marked privileged in the role file. These are expected to be few and reviewed by name.</p>
      ${table(['Account', 'Department', 'Status', 'Through'], R.privileged.map(p => `<tr><td>${who(p.user)}</td><td>${esc(p.user.dept)}</td><td>${p.user.active ? esc(p.user.status) : `<span class="chip bad">${esc(p.user.status)}</span>`}</td><td>${p.via.map(r => esc(r.id)).join(', ')}</td></tr>`), 'No permission is marked privileged.')}`;
  },
  review() {
    if (!PK.length) return '<h2>Manager review</h2><div class="table-wrap"><p class="empty">Load files on the Data tab.</p></div>';
    const pk = PK.find(p => p.manager === S.manager), done = (p) => p.people.reduce((a, u) => a + u.roles.filter(x => S.decide.get(key(u, x.role))).length, 0);
    return `<h2>Manager review</h2><p class="muted">Each manager confirms what their people should keep. Lines with a reason against them are marked.</p>
      <div class="steps" role="group" aria-label="Manager">${PK.map(p => `<button data-manager="${esc(p.manager)}" aria-pressed="${p.manager === S.manager}">${esc(p.manager)} <span class="small">${done(p)}/${p.lines}</span></button>`).join('')}</div>
      <div class="row" style="margin-bottom:10px"><button class="btn sm" id="keeprest">Keep every line with no mark</button><button class="btn sm" id="packet">Download this list</button><span class="small muted">${done(pk)} of ${pk.lines} decided for ${esc(pk.manager)}</span></div>
      ${table(['Person', 'Role', 'Granted', 'Marks', ''], pk.people.flatMap(u => u.roles.map((x, i) => { const sug = R.suggest.get(key(u, x.role)); return `<tr><td>${i ? '' : who(u) + (u.active ? '' : ` <span class="chip bad">${esc(u.status)}</span>`)}</td><td>${esc(x.role.id)}</td><td>${D(x.granted)}</td><td>${sug ? sug.why.map(w => `<span class="chip warn">${esc(w)}</span>`).join(' ') : ''}</td><td>${pickBox(u, x.role)}</td></tr>`; })))}`;
  },
  data() {
    return `<h2>Data</h2><p class="muted">${S.isSample ? 'You are looking at a made-up company. Load CSV or Excel files to use your own. The first one you load clears the sample.' : 'You are looking at your own files. They stay in this browser tab.'}</p>
      ${table(['File', '#Rows', 'Columns (required ones in bold)', ''], Object.entries(c.FILES).map(([k, f]) => `<tr><td><b>${f.label}</b></td><td class="num">${n0((S.raw[k] || []).length)}</td><td class="small">${f.cols.map(x => f.need.includes(x) ? `<b>${x}</b>` : x).join(', ')}</td><td><span class="row" style="flex-wrap:nowrap"><button class="btn sm" data-load="${k}">Load</button><button class="btn sm" data-save="${k}">Save</button></span></td></tr>`))}
      <ul class="small muted"><li>Users: status is Active for people who still work here. Anything else counts as left.</li><li>Roles: one row per permission in a role. Put Y under privileged for permissions that change the system itself.</li><li>Rules: one row per pair of permissions that one person should not hold together.</li></ul>
      <div class="panel grid-form" style="max-width:340px"><label class="field">Review date<input type="date" id="asof" value="${c.iso(S.asOf)}"></label></div>
      ${M.problems.length ? `<div class="notice"><b>${plural(M.problems.length, 'note')} on the files:</b><ul>${M.problems.slice(0, 40).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}${S.isSample ? '' : '<div class="row" style="margin-top:12px"><button class="btn" id="sample">Back to the sample</button></div>'}<div class="row" style="margin-top:14px"><button class="btn" id="savework">Save my work to a file</button><button class="btn" id="openwork">Open saved work</button></div><p class="small muted">Decisions and accepted exceptions are kept only in this tab. Save them to a file to carry on later.</p><input type="file" id="filepick" accept=".csv,.txt,.tsv,.xlsx" hidden><input type="file" id="workpick" accept=".json" hidden>`;
  },
};
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3400); };
function render() { document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab)); view.innerHTML = SCREENS[S.tab](); }
const save = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' })); a.download = name; a.click(); };
const go = (tab) => { S.tab = tab; render(); scrollTo(0, 0); view.focus({ preventScroll: true }); };
$('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.go) go(d.go); else if (d.manager) { S.manager = d.manager; render(); }
  else if (d.accept) { const f = R.fixes.find(f => f.user.id === d.accept); for (const r of f.remove) S.decide.set(key(f.user, r), 'remove'); render(); toast(`${f.user.name}: ${f.remove.map(r => r.id).join(', ')} marked for removal`); }
  else if (t.id === 'applyall') { let n = 0; for (const [k, v] of R.suggest) { if (S.accept.get(v.user.id) && v.why.every(w => w.startsWith('clears'))) continue; S.decide.set(k, 'remove'); n++; } render(); toast(`${n} role assignments marked for removal`); }
  else if (t.id === 'exceptions') save('access-exceptions.csv', c.toCsv(['user', 'name', 'department', 'manager', 'conflicts', 'roles', 'accepted_because'], R.fixes.filter(f => S.accept.get(f.user.id)).map(f => [f.user.id, f.user.name, f.user.dept, f.user.manager, f.conflicts.map(x => x.rule.risk).join('; '), f.user.roles.map(x => x.role.id).join('; '), S.accept.get(f.user.id)])));
  else if (t.id === 'savework') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ tool: 'access-review', version: 1, asOf: c.iso(S.asOf), isSample: S.isSample, raw: S.raw, decide: [...S.decide], accept: [...S.accept] })], { type: 'application/json' })); a.download = `access-review-${c.iso(S.asOf)}.json`; a.click(); }
  else if (t.id === 'openwork') { const fp = $('#workpick'); fp.value = ''; fp.onchange = async () => { try { const w = JSON.parse(await fp.files[0].text()); if (w.tool !== 'access-review' || !w.raw) throw 0; Object.assign(S, { raw: w.raw, isSample: !!w.isSample, asOf: c.day(w.asOf) ?? S.asOf, decide: new Map(w.decide || []), accept: new Map(w.accept || []) }); compute(); go('home'); toast('Saved work opened'); } catch { toast('That is not a file saved from Access Review'); } }; fp.click(); }
  else if (t.id === 'keeprest') { const pk = PK.find(p => p.manager === S.manager); let n = 0; for (const u of pk.people) for (const x of u.roles) { const k = key(u, x.role); if (!S.decide.get(k) && !R.suggest.has(k)) { S.decide.set(k, 'keep'); n++; } } render(); toast(`${n} lines kept`); }
  else if (t.id === 'changes') { const rows = changes(); if (!rows.length) return toast('Nothing is marked for removal yet'); save('access-changes.csv', c.toCsv(['user', 'name', 'department', 'manager', 'role', 'action', 'reason'], rows)); }
  else if (t.id === 'packet') { const pk = PK.find(p => p.manager === S.manager); save(`access-review-${S.manager.replace(/\W+/g, '-')}.csv`, c.toCsv(['user', 'name', 'status', 'role', 'granted_on', 'marks', 'decision'], pk.people.flatMap(u => u.roles.map(x => [u.id, u.name, u.status, x.role.id, c.iso(x.granted), (R.suggest.get(key(u, x.role))?.why || []).join('; '), S.decide.get(key(u, x.role)) || ''])))); }
  else if (t.id === 'copy') { const text = [`Access review as of ${D(M.asOf)}: ${n0(M.withAccess.length)} accounts, ${n0(lines())} role assignments.`, `- ${R.fixes.length} people hold a combination the rules do not allow (${R.conflicts.length} conflicts). ${R.fixes.reduce((a, f) => a + f.remove.length, 0)} role removals clear them.`, ...[...new Set(R.toxic.map(t => t.role))].map(r => `- The role ${r.id} breaks a rule by itself and has ${r.holders.length} holders. It needs splitting.`), `- ${R.leavers.length} accounts belong to people who have left.`, `- ${R.dormant.length} active accounts have not signed in for 90 days.`, `- ${R.generic.length} accounts look shared or have no manager on file.`].join('\n'); try { await navigator.clipboard.writeText(text); toast('Summary copied'); } catch { toast('Your browser blocked copying'); } }
  else if (d.save) { const f = c.FILES[d.save]; save(d.save + '.csv', c.toCsv(f.cols, (S.raw[d.save] || []).map(r => f.cols.map(k => r[k])))); }
  else if (t.id === 'sample') { Object.assign(S, { raw: sample, isSample: true, asOf: c.day(sample.asOf) }); S.decide.clear(); S.accept.clear(); compute(); render(); }
  else if (d.load) { const fp = $('#filepick'); fp.value = ''; fp.onchange = async () => {
    const f = fp.files[0]; if (!f) return; let x; try { x = await readTable(f); } catch (err) { return toast(err.message); }
    const ALT = { user_id: 'user', username: 'user', login: 'user', dept: 'department', last_logon: 'last_login', role_name: 'role', granted: 'granted_on', description: 'risk' };
    const rows = x.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => { const n = k.toLowerCase().trim().replace(/\W+/g, '_'); return [ALT[n] || n, v]; }))), miss = c.FILES[d.load].need.filter(k => !rows[0] || !(k in rows[0])); if (miss.length) return toast(`Missing column${miss.length > 1 ? 's' : ''} ${miss.join(', ')}`);
    if (S.isSample) { const n = new Date(); Object.assign(S, { raw: {}, isSample: false, asOf: Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5 }); S.decide.clear(); S.accept.clear(); }
    S.raw = { ...S.raw, [d.load]: rows }; compute(); render(); toast(`${c.FILES[d.load].label}: ${rows.length} rows loaded`); }; fp.click(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.decide) { if (t.value) S.decide.set(d.decide, t.value); else S.decide.delete(d.decide); const k = d.decide; render(); document.querySelector(`[data-decide="${CSS.escape(k)}"]`)?.focus(); }
  else if (d.why) { const v = t.value.trim(); if (v) S.accept.set(d.why, v); else S.accept.delete(d.why); const k = d.why; render(); document.querySelector(`[data-why="${CSS.escape(k)}"]`)?.focus(); }
  else if (t.id === 'asof') { const v = c.day(t.value); if (v != null) { S.asOf = v; compute(); render(); $('#asof')?.focus(); } }
});
compute(); render();
