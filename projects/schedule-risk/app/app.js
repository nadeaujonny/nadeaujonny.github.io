import * as c from './core.js';
import sample from './sample.js';
import { readTable } from './table.js';

const $ = (s, el = document) => el.querySelector(s), view = $('#view'), dlg = $('#dlg');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const D = (d, o = { month: 'short', day: 'numeric' }) => new Date(d * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', ...o }), long = (d) => D(d, { month: 'long', day: 'numeric', year: 'numeric' });
const days = (n) => `${n} working day${Math.abs(n) === 1 ? '' : 's'}`, RUNS = 5000;
const chance = (p) => p === 0 ? `less than 1 in ${RUNS.toLocaleString('en-US')}` : p < .01 ? 'under 1%' : p > .99 && p < 1 ? 'over 99%' : Math.round(p * 100) + '%';
const fresh = () => ({ name: sample.name, start: c.day(sample.start), asOf: c.day(sample.asOf), holidays: sample.holidays.map(c.day), tasks: sample.tasks });
const S = { tab: 'finish', p: fresh(), isSample: true, promise: null, sure: .8 };
let M, F, sim, base, L;

function compute() {
  const p = S.p; M = c.build(p.tasks, { start: p.start, holidays: p.holidays });
  F = c.schedule(M, p.asOf); sim = c.simulate(M, { asOf: p.asOf, runs: RUNS });
  const b = M.tasks.map(t => t.base).filter(x => x != null); base = b.length ? Math.max(...b) : null;
  L = F.rows.map((r, i) => ({ ...r, crit: sim.critical[i], drag: sim.drag[i], late: r.t.base == null ? null : M.cal.index(r.finish) - M.cal.index(r.t.base) }));
}
const table = (head, rows, empty = 'Nothing here.') => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th scope="col" class="${/^#/.test(h) ? 'num' : ''}">${h.replace(/^#/, '') || '<span class="sr-only">Action</span>'}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="table-wrap"><p class="empty">${empty}</p></div>`;
const btn = (t) => `<button class="link" data-task="${esc(t.id)}">${esc(t.name || t.id)}</button>`;
const state = (r) => r.done ? '<span class="chip good">Done</span>' : r.t.as != null ? '<span class="chip info">Under way</span>' : '<span class="chip mute">Not started</span>';
const lateTxt = (n) => n == null ? '' : n > 0 ? `<span style="color:var(--bad);font-weight:600">${n} late</span>` : n < 0 ? `${-n} early` : 'on plan';
const goalDate = () => S.promise ?? base ?? F.finish;

function finishChart() {
  const by = new Map(); for (const e of sim.ends) { const d = sim.dateOf(e); by.set(d, (by.get(d) || 0) + 1); }
  const g = goalDate(), p8 = sim.dateAt(S.sure), marks = [[g, S.promise == null && base != null ? 'Plan' : 'Your date', 'var(--bad)'], [F.finish, 'If all goes as expected', 'var(--muted)'], [p8, `${Math.round(S.sure * 100)}% sure`, 'var(--good)']];
  const lo = Math.min(...by.keys(), g, F.finish), hi = Math.max(...by.keys(), g), a = M.cal.index(lo), n = M.cal.index(hi) - a + 1, W = 1100, H = 300, step = (W - 40) / n, X = (d) => 20 + (M.cal.index(d) - a + .5) * step, top = Math.max(...by.values()), Y = (v) => H - 30 - v / top * (H - 110);
  const placed = marks.sort((x, y) => x[0] - y[0]).map((m, i) => ({ d: m[0], t: m[1], c: m[2], y: 18 + 20 * i })); // one row per label, so close dates never overlap
  return `<div class="panel chart"><div class="scrollx"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Finish dates from ${RUNS} simulated runs, from ${D(sim.dateAt(0.001))} to ${D(sim.dateAt(1))}">
    ${[...by].map(([d, k]) => `<rect x="${X(d) - step / 2 + 1}" width="${Math.max(1, step - 2)}" y="${Y(k)}" height="${H - 30 - Y(k)}" rx="2" fill="${d <= g ? 'var(--bad)' : d <= p8 ? 'var(--accent)' : 'var(--accent)'}" opacity="${d <= p8 ? 1 : .4}" data-tip="${D(d)}: ${(100 * k / RUNS).toFixed(1)}% of runs. ${Math.round(100 * sim.chance(d))}% finish by then"/>`).join('')}
    <line class="axis" x1="20" x2="${W - 20}" y1="${H - 30}" y2="${H - 30}"/>
    ${placed.map(m => `<line x1="${X(m.d)}" x2="${X(m.d)}" y1="${m.y - 8}" y2="${H - 30}" stroke="${m.c}" stroke-width="2" stroke-dasharray="${m.t === 'If all goes as expected' ? '4 4' : '0'}"/><text class="lbl" x="${X(m.d) + (X(m.d) > W * .75 ? -6 : 6)}" y="${m.y}" text-anchor="${X(m.d) > W * .75 ? 'end' : 'start'}" style="font-weight:600">${m.t}: ${D(m.d)}</text>`).join('')}
    ${Array.from({ length: n }, (_, i) => M.cal.date(a + i)).filter((d, i, z) => i === 0 || new Date(d * 864e5).getUTCDay() < new Date(z[i - 1] * 864e5).getUTCDay()).filter((_, i, z) => i % Math.ceil(z.length / 14) === 0).map(d => `<text x="${X(d)}" y="${H - 10}" text-anchor="middle">${D(d)}</text>`).join('')}</svg></div>
    <p class="small muted" style="margin:4px 0 0">${RUNS.toLocaleString('en-US')} runs of the rest of the project. In each run every open task gets its own length, somewhere between its low and high.</p></div>`;
}
function gantt() {
  const b0 = M.start, dates = L.flatMap(r => [r.start, r.finish, r.t.base ?? r.finish]), d1 = Math.max(...dates) + 4, W = 1140, left = 270, X = (d) => left + (d - b0) / (d1 - b0) * (W - left - 10), rh = 24, H = 34 + L.length * rh, sorted = [...L].sort((x, y) => x.start - y.start || x.finish - y.finish), months = [];
  for (let d = b0; d <= d1; d++) if (d === b0 || new Date(d * 864e5).getUTCDate() === 1) months.push(d);
  return `<div class="panel chart"><div class="legend" style="margin-bottom:6px"><span><i style="background:var(--muted)"></i>Done</span><span><i style="background:var(--accent)"></i>To do</span><span><i style="background:var(--bad)"></i>To do, decides the date in over half the runs</span><span><i style="border:1.5px solid var(--text);background:none"></i>Planned finish</span></div><div class="scrollx"><svg viewBox="0 0 ${W} ${H}" style="min-width:900px" role="img" aria-label="Timeline of ${L.length} tasks">
    ${months.map(d => `<line class="axis" x1="${X(d)}" x2="${X(d)}" y1="18" y2="${H}"/><text x="${X(d) + 4}" y="14">${D(d, { month: 'short', year: '2-digit' })}</text>`).join('')}
    ${sorted.map((r, i) => { const y = 26 + i * rh, x = X(r.start), w = Math.max(3, X(r.finish + 1) - x), col = r.done ? 'var(--muted)' : r.crit > .5 ? 'var(--bad)' : 'var(--accent)', cut = !r.done && r.t.as != null ? Math.max(0, X(S.p.asOf) - x) : 0; return `<g data-task="${esc(r.t.id)}" style="cursor:pointer" data-tip="${esc(r.t.name)}: ${D(r.start)} to ${D(r.finish)}${r.done ? ', done' : `, ${r.slack ? days(r.slack) + ' of slack' : 'no slack'}`}"><rect x="0" y="${y - 3}" width="${W}" height="${rh}" fill="transparent"/><text class="lbl" x="${left - 8}" y="${y + 12}" text-anchor="end">${esc(r.t.name.length > 40 ? r.t.name.slice(0, 38) + '…' : r.t.name)}</text><rect x="${x}" y="${y + 2}" width="${w}" height="13" rx="3" fill="${col}" ${r.done ? 'opacity=".55"' : ''}/>${cut ? `<rect x="${x}" y="${y + 2}" width="${Math.min(cut, w)}" height="13" rx="3" fill="var(--panel)" opacity=".45"/>` : ''}${r.t.base != null ? `<path d="M${X(r.t.base + 1)} ${y + 3}l5 5.5l-5 5.5l-5 -5.5z" fill="var(--panel)" stroke="var(--text)" stroke-width="1.3"/>` : ''}</g>`; }).join('')}
    <line x1="${X(S.p.asOf)}" x2="${X(S.p.asOf)}" y1="18" y2="${H}" stroke="var(--warn)" stroke-width="2"/><text class="lbl" x="${X(S.p.asOf) + 5}" y="${H - 6}">Today</text></svg></div></div>`;
}
function reportText() {
  const p8 = sim.dateAt(S.sure), open = L.filter(r => !r.done), done = L.filter(r => r.done), lastWeek = done.filter(r => r.t.af >= S.p.asOf - 14), top = [...open].sort((a, b) => b.drag - a.drag).filter(r => r.drag >= .3).slice(0, 3), slip = open.filter(r => r.late > 0 && r.t.as != null).sort((a, b) => b.late - a.late).slice(0, 5), soon = open.filter(r => r.t.as == null && r.start <= S.p.asOf + 14).sort((a, b) => a.start - b.start), line = (r, x) => `- ${r.t.name}${r.t.owner ? ` (${r.t.owner})` : ''}: ${x}`;
  return [`${S.p.name || 'Project'} status, ${long(S.p.asOf)}`, '',
    open.length ? `Finish date: ${base != null ? `planned for ${D(base)}. ` : ''}If every remaining task takes its expected time, we finish ${D(F.finish)}. Allowing for the usual delays, ${D(p8)} is the date we can be ${Math.round(S.sure * 100)}% sure of.${base != null ? ` The chance of making the planned date is ${chance(sim.chance(base))}.` : ''}` : 'All tasks are done.',
    '', `Progress: ${done.length} of ${L.length} tasks done, ${open.filter(r => r.t.as != null).length} under way.`,
    ...(lastWeek.length ? ['', 'Finished in the last two weeks:', ...lastWeek.map(r => line(r, `done ${D(r.t.af)}`))] : []),
    ...(slip.length ? ['', 'Running late:', ...slip.map(r => line(r, `now expected ${D(r.finish)}, ${days(r.late)} behind plan`))] : []),
    ...(top.length ? ['', 'Where help would matter most:', ...top.map(r => line(r, `${r.t.as != null ? 'keeping it from slipping further' : `holding it to ${r.t.likely} days`} would bring the average finish in by about ${r.drag.toFixed(1)} days`))] : []),
    ...(soon.length ? ['', 'Starting in the next two weeks:', ...soon.map(r => line(r, `starts ${D(r.start)}`))] : [])].join('\n');
}
const SCREENS = {
  finish() {
    if (!L.length) return '<h2>Finish date</h2><div class="table-wrap"><p class="empty">Load a task list on the Data tab.</p></div>';
    const g = goalDate(), p8 = sim.dateAt(S.sure), pg = sim.chance(g), top = [...L].sort((a, b) => b.drag - a.drag)[0], gap = M.cal.index(p8) - M.cal.index(g);
    const kpi = (tab, l, v, s) => `<div class="card kpi"><button data-go="${tab}"><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${s}</div></button></div>`;
    return `<h2>${esc(S.p.name || 'Project')}: when will it finish?</h2><p class="muted">Status as of ${long(S.p.asOf)}. A plan built from expected times is usually too early, because delays add up and early finishes get lost where paths meet.</p>
      ${M.problems.length ? `<div class="notice"><b>${M.problems.length} thing${M.problems.length > 1 ? 's' : ''} to fix in the list:</b><ul>${M.problems.slice(0, 8).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      <div class="cards">${kpi('finish', `Chance of ${D(g)}`, pg === 0 ? '0%' : chance(pg), pg === 0 ? chance(0) + ' runs' : S.promise == null && base != null ? 'the planned finish' : 'the date you typed')}${kpi('plan', 'If all goes as expected', D(F.finish), base != null ? `${lateTxt(M.cal.index(F.finish) - M.cal.index(base)).replace(/<[^>]*>/g, '')} against plan` : 'critical path date')}${kpi('finish', `${Math.round(S.sure * 100)}% sure by`, D(p8), gap > 0 ? `${days(gap)} after ${D(g)}` : `on or before ${D(g)}`)}${kpi('drivers', 'Biggest lever', top.drag ? `${top.drag.toFixed(1)} days` : 'none', top.drag ? esc(top.t.name) : 'no uncertainty in the list')}</div>
      ${finishChart()}
      <div class="row" style="margin-top:14px"><label class="field">Test a date<input type="date" id="promise" value="${c.iso(g)}"></label><label class="field">How sure<select id="sure">${[.5, .7, .8, .9, .95].map(q => `<option value="${q}"${q === S.sure ? ' selected' : ''}>${q * 100}%</option>`).join('')}</select></label></div>`;
  },
  drivers() {
    const rows = L.filter(r => !r.done && (r.crit > .005 || r.slack === 0)).sort((a, b) => b.drag - a.drag || b.crit - a.crit), near = rows.filter(r => r.slack > 0 && r.crit > .1);
    return `<h2>What drives the date</h2><p class="muted">"Decides the date" is how often a task sat on the path that set the finish. "Days to gain" is how much earlier the average finish gets if that task is held to its expected time.</p>
      ${near.length ? `<div class="notice"><b>Not on the critical path, but watch ${near.length > 1 ? 'them' : 'it'}:</b> ${near.map(r => `${esc(r.t.name)} (${Math.round(r.crit * 100)}%)`).join(', ')}. A normal schedule shows slack here, yet these set the finish date in many of the runs.</div>` : ''}
      ${table(['Task', 'Owner', 'State', 'Decides the date', '#Days to gain', '#Slack', '#Low / expected / high'], rows.map(r => `<tr><td>${btn(r.t)}</td><td class="small">${esc(r.t.owner)}</td><td>${state(r)}</td><td style="min-width:150px"><span class="hbar"><i style="width:${r.crit * 100}%"></i></span> <span class="small">${chance(r.crit)}</span></td><td class="num"><b>${r.drag < .05 ? '0' : r.drag.toFixed(1)}</b></td><td class="num">${r.slack}</td><td class="num small">${r.t.low} / ${r.t.likely} / ${r.t.high}</td></tr>`), 'Everything is done.')}`;
  },
  plan() { return `<h2>Timeline</h2><p class="muted">Finished work on its real dates, the rest on expected times from today. Click a task to change it.</p>${gantt()}`; },
  next() {
    const end = S.p.asOf + 14, rows = L.filter(r => !r.done && r.start < end).sort((a, b) => a.start - b.start), who = [...new Set(rows.map(r => r.t.owner || 'No owner'))].sort();
    return `<h2>Next two weeks</h2><p class="muted">${D(S.p.asOf)} to ${D(end - 1)}, by owner. Ready for a weekly meeting.</p>${who.length ? `<div class="two">${who.map(w => `<div class="panel"><h3 style="margin-top:0">${esc(w)}</h3>${rows.filter(r => (r.t.owner || 'No owner') === w).map(r => `<div style="margin:8px 0">${btn(r.t)} ${state(r)}<br><span class="small">${r.t.as == null ? `Starts ${D(r.start)}, ` : ''}due ${D(r.finish)}${r.late > 0 ? ` (${lateTxt(r.late)})` : ''}. ${r.slack ? `${days(r.slack)} of slack` : 'No slack'}.</span>${r.t.as == null && r.t.links.some(l => l.from.af == null) ? `<br><span class="small muted">Waiting on ${r.t.links.filter(l => l.from.af == null).map(l => esc(l.from.name)).join(', ')}</span>` : ''}</div>`).join('')}</div>`).join('')}</div>` : '<div class="table-wrap"><p class="empty">Nothing is due to run.</p></div>'}`;
  },
  report() { return `<h2>Status report</h2><p class="muted">Written from the task list. Copy it, then change what needs a human touch.</p><pre class="mail" style="max-height:none" id="rep">${esc(reportText())}</pre><div class="row" style="margin-top:12px"><button class="btn primary" id="copy">Copy report</button></div>`; },
  data() {
    const h = S.p.holidays;
    return `<h2>Data</h2><p class="muted">${S.isSample ? 'You are looking at a made-up project. Load your own task list as CSV or Excel to replace it.' : 'You are looking at your own list. It stays in this browser tab, so download it to keep your changes.'}</p>
      <div class="row" style="margin-bottom:14px"><button class="btn primary" id="load">Load task list</button><button class="btn" id="save">Download task list</button>${S.isSample ? '' : '<button class="btn" id="sample">Back to the sample</button>'}</div>
      <div class="panel grid-form"><label class="field">Project name<input type="text" id="p-name" value="${esc(S.p.name)}"></label><label class="field">Project start<input type="date" id="p-start" value="${c.iso(S.p.start)}"></label><label class="field">Status date<input type="date" id="p-asOf" value="${c.iso(S.p.asOf)}"></label><label class="field">Days off, separated by commas<input type="text" id="p-hol" value="${h.map(c.iso).join(', ')}"></label></div>
      <h3>Columns</h3><p class="small">${c.COLS.map(x => c.NEED.includes(x) ? `<b>${x}</b>` : x).join(', ')}. The bold ones are required. Lengths are working days.</p><p class="small muted">In <b>after</b>, list the tasks this one waits for: "B2, E1". Add "+3" to wait three more days, "SS" to start together, or "FF" to finish together, such as "B5SS+2".</p>
      ${table(['ID', 'Task', 'Owner', '#Low / expected / high', 'After', 'State', 'Start', 'Finish', 'Against plan'], L.slice().sort((a, b) => M.tasks.indexOf(a.t) - M.tasks.indexOf(b.t)).map(r => `<tr><td>${esc(r.t.id)}</td><td>${btn(r.t)}</td><td class="small">${esc(r.t.owner)}</td><td class="num small">${r.t.low} / ${r.t.likely} / ${r.t.high}</td><td class="small">${esc(r.t.raw)}</td><td>${state(r)}</td><td>${D(r.start)}</td><td>${D(r.finish)}</td><td class="small">${lateTxt(r.late)}</td></tr>`))}
      <input type="file" id="filepick" accept=".csv,.txt,.tsv,.xlsx" hidden>`;
  },
};
function taskDialog(id) {
  const r = L.find(x => x.t.id === id), t = r.t, next = L.filter(x => x.t.links.some(l => l.from === t)), f = (k, l, type, v) => `<label class="field">${l}<input type="${type}" data-f="${k}" min="0" value="${v ?? ''}"></label>`;
  dlg.innerHTML = `<div class="dh"><h3 id="dlg-title">${esc(t.name || t.id)}</h3><button class="btn icon" data-close aria-label="Close">✕</button></div><div class="db"><p>${state(r)} ${D(r.start)} to ${D(r.finish)}. ${r.done ? '' : `${r.slack ? days(r.slack) + ' of slack' : 'No slack'}. Decides the finish date in ${chance(r.crit)} of runs.`}</p>
    <div class="grid-form">${f('low', 'Low, days', 'number', t.low)}${f('likely', 'Expected, days', 'number', t.likely)}${f('high', 'High, days', 'number', t.high)}${f('actual_start', 'Started', 'date', c.iso(t.as))}${f('days_left', 'Days left', 'number', t.left)}${f('actual_finish', 'Finished', 'date', c.iso(t.af))}</div>
    <p class="small muted">Waits for: ${t.links.map(l => esc(l.from.name) + (l.type !== 'FS' ? ` (${l.type})` : '') + (l.lag ? ` +${l.lag}` : '')).join(', ') || 'nothing'}<br>Holds up: ${next.map(x => esc(x.t.name)).join(', ') || 'nothing'}</p></div><div class="df"><button class="btn" data-close>Cancel</button><button class="btn primary" data-apply="${esc(id)}">Rerun with these</button></div>`;
  dlg.showModal();
}
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3800); };
function render() { document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab)); view.innerHTML = SCREENS[S.tab](); }
const go = (t) => { S.tab = t; render(); scrollTo(0, 0); };
/** Try a change. If the list no longer makes sense, say why and put it back. */
function change(p, extra = {}) { const was = { p: S.p, isSample: S.isSample, promise: S.promise }; Object.assign(S, { p: { ...S.p, ...p } }, extra); try { compute(); render(); return true; } catch (e) { Object.assign(S, was); compute(); render(); toast(e.message); return false; } }
$('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
document.addEventListener('click', async e => {
  const g = e.target.closest('[data-task]'); if (g) return taskDialog(g.dataset.task);
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.go) go(t.dataset.go);
  else if ('close' in t.dataset) dlg.close();
  else if (t.dataset.apply) {
    const v = Object.fromEntries([...dlg.querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value])), was = sim.dateAt(S.sure); dlg.close();
    if (change({ tasks: S.p.tasks.map(r => String(r.id).trim() === t.dataset.apply ? { ...r, ...v } : r) }, { isSample: false })) { const now = sim.dateAt(S.sure); toast(now === was ? `The ${Math.round(S.sure * 100)}% date stays at ${D(now)}` : `The ${Math.round(S.sure * 100)}% date moves from ${D(was)} to ${D(now)}`); }
  }
  else if (t.id === 'copy') { try { await navigator.clipboard.writeText($('#rep').textContent); toast('Report copied'); } catch { getSelection().selectAllChildren($('#rep')); toast('Press Ctrl+C to copy the selected text'); } }
  else if (t.id === 'sample') change(fresh(), { isSample: true, promise: null });
  else if (t.id === 'save') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + c.toCsv(c.COLS, S.p.tasks.map(r => c.COLS.map(k => r[k])))], { type: 'text/csv' })); a.download = 'tasks.csv'; a.click(); }
  else if (t.id === 'load') { const fp = $('#filepick'); fp.value = ''; fp.onchange = async () => {
    const f = fp.files[0]; if (!f) return; let x; try { x = await readTable(f); } catch (err) { return toast(err.message); }
    const rows = x.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase().trim().replace(/\W+/g, '_'), v]))), miss = c.NEED.filter(k => !rows[0] || !(k in rows[0])); if (miss.length) return toast(`Missing column${miss.length > 1 ? 's' : ''} ${miss.join(', ')}`);
    const starts = rows.map(r => c.day(r.actual_start)).filter(d => d != null), n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5, same = S.isSample && rows.length === sample.tasks.length;
    if (change({ tasks: rows, ...(same ? {} : { name: f.name.replace(/\.\w+$/, ''), start: starts.length ? Math.min(...starts) : today, asOf: today, holidays: [] }) }, { isSample: false, promise: null })) toast(`${rows.length} tasks loaded. Check the start and status dates`); }; fp.click(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = c.day(t.value);
  if (t.id === 'promise' && d != null) { S.promise = d; render(); } else if (t.id === 'sure') { S.sure = +t.value; render(); }
  else if (t.id === 'p-name') { S.p.name = t.value; } else if ((t.id === 'p-start' || t.id === 'p-asOf') && d != null) change({ [t.id.slice(2)]: d });
  else if (t.id === 'p-hol') { const x = t.value.split(',').map(s => s.trim()).filter(Boolean), bad = x.filter(s => c.day(s) == null); if (bad.length) toast(`Not a date: ${bad[0]}`); else change({ holidays: x.map(c.day) }); }
});
let tip; document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip?.remove(); tip = null; return; } if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip); } tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 12, innerWidth - 290) + 'px'; tip.style.top = e.clientY + 14 + 'px'; });
compute(); render();
