// Finite-capacity shop scheduling by dispatch rule. Time is hours from midnight at the start of the as-of day. Pure functions, no page code.
import { day, iso } from './csv.js';
export { parseCsv, toCsv, day, iso } from './csv.js';

export const FILES = {
  jobs: { label: 'Jobs', need: ['job', 'part', 'qty', 'due'], cols: ['job', 'part', 'qty', 'due', 'release', 'customer'] },
  routings: { label: 'Routings', need: ['part', 'step', 'work_center'], cols: ['part', 'step', 'work_center', 'setup_hours', 'run_hours_each'] },
  centers: { label: 'Work centers', need: ['work_center'], cols: ['work_center', 'machines', 'hours_per_day'] },
};
export const RULES = { EDD: 'Earliest due date', CR: 'Critical ratio', SLACK: 'Least slack per step left', SPT: 'Shortest job step first', FIFO: 'First come, first served' };
export const SHIFT_START = 7, TICK = 0.25;
const txt = (v) => String(v ?? '').trim(), q4 = (h) => Math.max(TICK, Math.round(h / TICK) * TICK);

export function build(raw, asOf) {
  const problems = [], num = (v, what, d = 0) => { const s = txt(v).replace(/,/g, ''); if (!s) return d; const n = Number(s); if (!Number.isFinite(n) || n < 0) { problems.push(`${what}: "${v}" is not a number`); return d; } return n; };
  const centers = [], cix = new Map();
  for (const r of raw.centers || []) { const id = txt(r.work_center); if (!id || cix.has(id)) continue; cix.set(id, centers.length); centers.push({ id, machines: Math.max(1, Math.round(num(r.machines, `${id} machines`, 1))), hpd: Math.min(17, Math.max(1, num(r.hours_per_day, `${id} hours`, 8))) }); }
  const routes = new Map();
  for (const r of raw.routings || []) {
    const p = txt(r.part), c = txt(r.work_center); if (!p) continue;
    if (!cix.has(c)) { if (!problems.some(x => x.includes(`"${c}"`))) problems.push(`Routing for ${p} uses "${c}", which is not in the work centers file`); continue; }
    if (!routes.has(p)) routes.set(p, []); routes.get(p).push({ step: num(r.step, `${p} step`), c: cix.get(c), setup: num(r.setup_hours, `${p} setup`), run: num(r.run_hours_each, `${p} run time`) });
  }
  for (const v of routes.values()) v.sort((a, b) => a.step - b.step);
  const jobs = [], seen = new Set();
  for (const r of raw.jobs || []) {
    const id = txt(r.job), part = txt(r.part); if (!id) continue; if (seen.has(id)) { problems.push(`Job ${id} is listed twice, so the second row is left out`); continue; }
    const due = day(r.due), rel = txt(r.release) ? day(r.release) : asOf, qty = num(r.qty, `Job ${id} quantity`);
    if (due == null) { problems.push(`Job ${id}: "${r.due ?? ''}" is not a due date`); continue; } if (rel == null) { problems.push(`Job ${id}: "${r.release}" is not a release date`); continue; }
    if (!routes.has(part)) { problems.push(`Job ${id}: part ${part || '(blank)'} has no routing`); continue; } if (!qty) { problems.push(`Job ${id} has no quantity`); continue; }
    seen.add(id); jobs.push({ id, part, qty, customer: txt(r.customer), dueDay: due, due: (due - asOf + 1) * 24, release: Math.max(0, (rel - asOf) * 24), ops: routes.get(part).map(o => ({ c: o.c, hours: q4(o.setup + o.run * qty) })) });
  }
  return { jobs, centers, asOf, weekday: (new Date(asOf * 864e5).getUTCDay() + 6) % 7, problems };
}

/** A work center's clock: weekdays, from 7:00 for its hours per day. */
const clock = (m, hpd) => {
  const on = (d) => (m.weekday + d) % 7 < 5;
  const next = (t) => { for (; ;) { const d = Math.floor(t / 24), h = t - d * 24; if (on(d)) { if (h < SHIFT_START) return d * 24 + SHIFT_START; if (h < SHIFT_START + hpd) return t; } t = (d + 1) * 24; } };
  return { next, add: (t, hours) => { t = next(t); for (; ;) { const d = Math.floor(t / 24), room = d * 24 + SHIFT_START + hpd - t; if (hours <= room + 1e-9) return t + hours; hours -= room; t = next((d + 1) * 24); } } };
};
const KEY = { // smaller goes first
  EDD: (j) => j.due, SPT: (j, o) => o.hours, FIFO: (j, o, t, ready) => ready,
  CR: (j, o, t, ready, left) => (j.due - t) / left, SLACK: (j, o, t, ready, left, steps) => (j.due - t - left) / steps,
};
/**
 * Build the schedule. Whenever a machine is free and work is waiting, it takes the waiting step that the rule ranks first; it never idles to wait for a later job.
 * opt.hot: Set of job ids that jump every queue.  opt.extra: Map of work center -> { machines, hours } added to what the file says.
 */
export function run(m, { rule = 'EDD', hot = new Set(), extra = new Map() } = {}) {
  const C = m.centers.map(c => { const e = extra.get(c.id) || {}, hpd = Math.min(17, c.hpd + (e.hours || 0)), n = c.machines + (e.machines || 0); return { ...c, hpd, n, free: Array(n).fill(0), clock: clock(m, hpd), queue: [], busy: 0, wait: 0 }; });
  const J = m.jobs.map((j, i) => ({ j, i, at: 0, ready: j.release, left: j.ops.reduce((a, o) => a + o.hours, 0), hot: hot.has(j.id), ops: [], finish: null }));
  for (const x of J) if (x.j.ops.length) C[x.j.ops[0].c].queue.push(x);
  const key = KEY[rule], ops = []; let todo = J.reduce((a, x) => a + x.j.ops.length, 0);
  while (todo) {
    let best = null, when = Infinity;
    for (const c of C) { if (!c.queue.length) continue; const t = c.clock.next(Math.max(Math.min(...c.free), Math.min(...c.queue.map(x => x.ready)))); if (t < when) { when = t; best = c; } }
    const c = best; let pick = null, pk = null;
    for (const x of c.queue) { if (x.ready > when) continue; const o = x.j.ops[x.at], k = [x.hot ? 0 : 1, key(x.j, o, when, x.ready, x.left, x.j.ops.length - x.at), x.ready, x.i]; if (!pick || k[0] < pk[0] || (k[0] === pk[0] && (k[1] < pk[1] || (k[1] === pk[1] && (k[2] < pk[2] || (k[2] === pk[2] && k[3] < pk[3])))))) { pick = x; pk = k; } }
    const x = pick, o = x.j.ops[x.at], mi = c.free.indexOf(Math.min(...c.free)), end = c.clock.add(when, o.hours);
    const rec = { job: x.j, step: x.at, center: c, machine: mi, ready: x.ready, start: when, end, hours: o.hours }; ops.push(rec); x.ops.push(rec);
    c.free[mi] = end; c.busy += o.hours; c.wait += when - x.ready; c.queue.splice(c.queue.indexOf(x), 1);
    x.left -= o.hours; x.at++; x.ready = end; todo--;
    if (x.at < x.j.ops.length) C[x.j.ops[x.at].c].queue.push(x); else x.finish = end;
  }
  const jobs = J.map(x => { const late = x.finish > x.j.due ? Math.ceil((x.finish - x.j.due) / 24 - 1e-9) : 0, w = x.ops.reduce((a, r) => (r.start - r.ready > (a?.start - a?.ready || 0) ? r : a), null); return { job: x.j, ops: x.ops, finish: x.finish, finishDay: m.asOf + Math.floor((x.finish - 1e-9) / 24), late, flow: (x.finish - x.j.release) / 24, wait: x.ops.reduce((a, r) => a + r.start - r.ready, 0), worst: w && w.start - w.ready > 0 ? w : null, hot: x.hot }; });
  const end = Math.max(0, ...ops.map(o => o.end)), lateJobs = jobs.filter(j => j.late);
  const centers = C.map(c => { let open = 0; for (let d = 0; d * 24 < end; d++) if ((m.weekday + d) % 7 < 5) open += Math.max(0, Math.min(c.hpd, end - d * 24 - SHIFT_START)); return { id: c.id, machines: c.n, hpd: c.hpd, busy: c.busy, wait: c.wait, util: open ? c.busy / (open * c.n) : 0 }; });
  return { rule, ops, jobs, centers, end, kpi: { late: lateJobs.length, lateDays: lateJobs.reduce((a, j) => a + j.late, 0), worst: Math.max(0, ...jobs.map(j => j.late)), flow: jobs.length ? jobs.reduce((a, j) => a + j.flow, 0) / jobs.length : 0, done: end / 24, wait: jobs.reduce((a, j) => a + j.wait, 0) } };
}
export const compare = (m, opt = {}) => Object.keys(RULES).map(rule => ({ rule, ...run(m, { ...opt, rule }).kpi }));
/** Where one more hour a day, or one more machine, would cut the most lateness. */
export function levers(m, opt = {}) {
  const base = run(m, opt).kpi, out = [];
  for (const c of m.centers) for (const [what, add] of [['2 more hours a day', { hours: 2 }], ['1 more machine', { machines: 1 }]]) {
    if (add.hours && c.hpd + (opt.extra?.get(c.id)?.hours || 0) + 2 > 17) continue;
    const e = new Map(opt.extra || []), was = e.get(c.id) || {}; e.set(c.id, { machines: (was.machines || 0) + (add.machines || 0), hours: (was.hours || 0) + (add.hours || 0) });
    const k = run(m, { ...opt, extra: e }).kpi; out.push({ center: c.id, what, add, late: k.late, lateDays: k.lateDays, saves: base.lateDays - k.lateDays, jobs: base.late - k.late });
  }
  return out.sort((a, b) => b.saves - a.saves || b.jobs - a.jobs);
}
/** Add a job that isn't in the file yet and see when it would finish, and who it pushes late. */
export function promise(m, opt, job) {
  const before = run(m, opt), m2 = { ...m, jobs: [...m.jobs, job] }, after = run(m2, opt), mine = after.jobs.at(-1), was = new Map(before.jobs.map(j => [j.job.id, j.late]));
  return { finish: mine.finish, finishDay: mine.finishDay, late: mine.late, bumped: after.jobs.slice(0, -1).filter(j => j.late > was.get(j.job.id)).map(j => ({ job: j.job, from: was.get(j.job.id), to: j.late })), after };
}
