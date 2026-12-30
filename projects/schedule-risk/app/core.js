// Project schedule math: critical path, status against a baseline, and thousands of simulated runs. Pure functions, no page code.
import { day, iso } from './csv.js';
export { parseCsv, toCsv, day, iso } from './csv.js';
export const COLS = ['id', 'task', 'owner', 'low', 'likely', 'high', 'after', 'start_no_earlier', 'baseline_finish', 'actual_start', 'actual_finish', 'days_left'];
export const NEED = ['id', 'task', 'likely'];
const txt = (v) => String(v ?? '').trim();

/** Working days as whole numbers: 0 is the first working day on or after the project start. */
export function calendar(start, holidays = []) {
  const off = new Set(holidays), works = (d) => { const w = new Date(d * 864e5).getUTCDay(); return w > 0 && w < 6 && !off.has(d); }, days = [];
  let next = start; const grow = (n) => { while (days.length <= n) { if (works(next)) days.push(next); next++; } };
  return { date: (n) => { grow(n); return days[n]; }, /** first working day on or after d */ index: (d) => { let n = 0; for (grow(0); days[n] < d; n++) grow(n + 1); return n; } };
}

/** Read the task list. `after` holds links such as "A3", "A3+2" (two days later) or "A3SS" (start together). */
export function build(rows, { start, holidays = [] }) {
  const problems = [], cal = calendar(start, holidays), tasks = [], byId = new Map();
  const num = (v, what) => { const s = txt(v); if (!s) return null; const n = Number(s); if (!Number.isFinite(n) || n < 0) { problems.push(`${what}: "${v}" is not a number of days`); return null; } return n; };
  const date = (v, what) => { if (!txt(v)) return null; const d = day(v); if (d == null) problems.push(`${what}: "${v}" is not a date`); return d == null ? null : d; };
  for (const r of rows) {
    const id = txt(r.id); if (!id) continue; if (byId.has(id)) { problems.push(`Task ${id} is listed twice, so the second row is left out`); continue; }
    const likely = Math.round(num(r.likely, `Task ${id} likely`) ?? 0); let low = num(r.low, `Task ${id} low`) ?? likely, high = num(r.high, `Task ${id} high`) ?? likely;
    if (low > likely || high < likely) { problems.push(`Task ${id}: low, likely and high are out of order, so only likely is used`); low = high = likely; }
    const t = { id, name: txt(r.task), owner: txt(r.owner), low, likely, high, links: [], raw: txt(r.after), snet: date(r.start_no_earlier, `Task ${id} earliest start`), base: date(r.baseline_finish, `Task ${id} baseline`), as: date(r.actual_start, `Task ${id} actual start`), af: date(r.actual_finish, `Task ${id} actual finish`), left: num(r.days_left, `Task ${id} days left`) };
    if (t.af != null && t.as == null) { problems.push(`Task ${id} has a finish date but no start date`); t.as = t.af; }
    if (t.af != null && t.af < t.as) { problems.push(`Task ${id} finishes before it starts, so the finish date is ignored`); t.af = null; }
    tasks.push(t); byId.set(id, t);
  }
  for (const t of tasks) for (const p of t.raw.split(/[;,]/).map(txt).filter(Boolean)) {
    const lag = /\s*[+-]\s*\d+$/.exec(p), bare = lag && !byId.has(p) ? p.slice(0, lag.index) : p; // an id may itself end in "SS" or "-2", so whole ids are tried first
    const m = byId.has(bare) ? [p, bare, 'FS', bare === p ? '' : lag[0]] : /^(.+?)\s*(FS|SS|FF)?\s*([+-]\s*\d+)?$/i.exec(p), to = m && byId.get(txt(m[1]));
    if (!to) problems.push(`Task ${t.id} follows "${p}", which is not in the list`); else if (to === t) problems.push(`Task ${t.id} follows itself`); else t.links.push({ from: to, type: (m[2] || 'FS').toUpperCase(), lag: Number((m[3] || '0').replace(/\s/g, '')) });
  }
  const order = [], mark = new Map(), visit = (t, trail) => { if (mark.get(t) === 2) return; if (mark.get(t) === 1) throw new Error(`These tasks wait on each other: ${[...trail.slice(trail.indexOf(t)), t].map(x => x.id).join(' > ')}`); mark.set(t, 1); for (const l of t.links) visit(l.from, [...trail, t]); mark.set(t, 2); order.push(t); };
  for (const t of tasks) visit(t, []);
  order.forEach((t, i) => { t.k = i; });
  return { tasks, order, byId, cal, problems, start };
}

/**
 * One pass forward. Times count working days: a task that starts at 3 and lasts 2 fills days 3 and 4 and ends at 5.
 * now = null plans from scratch. Otherwise finished tasks keep their real dates and nothing unfinished happens before now.
 */
function forward(m, dur, now, ES, EF) {
  for (const t of m.order) {
    if (now != null && t.af != null) { ES[t.k] = m.cal.index(t.as); EF[t.k] = Math.max(ES[t.k], m.cal.index(t.af) + 1); continue; }
    const d = dur[t.k]; let s = t.snet == null ? 0 : m.cal.index(t.snet);
    if (now != null && t.as != null) { ES[t.k] = m.cal.index(t.as); EF[t.k] = now + d; continue; } // under way: d is what is left
    if (now != null && now > s) s = now;
    for (const l of t.links) { const v = l.type === 'FS' ? EF[l.from.k] + l.lag : l.type === 'SS' ? ES[l.from.k] + l.lag : EF[l.from.k] + l.lag - d; if (v > s) s = v; }
    ES[t.k] = s; EF[t.k] = s + d;
  }
}
/** Days still to go. A task under way uses days_left if given, or its likely length less the days already spent. */
const left = (m, t, now) => now != null && t.as != null && t.af == null ? t.left ?? Math.max(1, t.likely - (now - m.cal.index(t.as))) : t.likely;

/** Critical path. asOf (a date) schedules from the current status; leave it out for the plan. */
export function schedule(m, asOf = null) {
  const now = asOf == null ? null : m.cal.index(asOf), n = m.order.length, dur = m.order.map(t => left(m, t, now)), ES = Array(n), EF = Array(n);
  forward(m, dur, now, ES, EF);
  const end = Math.max(0, ...EF), LF = Array(n).fill(end), LS = Array(n);
  for (let i = n - 1; i >= 0; i--) {
    LS[i] = LF[i] - (EF[i] - ES[i]);
    for (const l of m.order[i].links) { const p = l.from.k, d = EF[p] - ES[p], lim = l.type === 'FS' ? LS[i] - l.lag : l.type === 'SS' ? LS[i] - l.lag + d : LF[i] - l.lag; if (lim < LF[p]) LF[p] = lim; }
  }
  return { end, now, finish: end ? m.cal.date(end - 1) : m.start, rows: m.order.map((t, i) => ({ t, es: ES[i], ef: EF[i], slack: LF[i] - EF[i], done: now != null && t.af != null, start: m.cal.date(ES[i]), finish: m.cal.date(Math.max(ES[i], EF[i] - 1)) })) };
}

export function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Triangle spread between low and high, most often near likely. */
export const triangle = (u, a, b, c) => c <= a ? a : u < (b - a) / (c - a) ? a + Math.sqrt(u * (c - a) * (b - a)) : c - Math.sqrt((1 - u) * (c - a) * (c - b));

/**
 * Run the project many times with durations drawn between low and high. Tracks how often each task sat on the path that set the finish date.
 * drag[k] is how many days the average finish improves if task k always takes its likely time.
 */
export function simulate(m, { asOf = null, runs = 5000, seed = 1 } = {}) {
  const now = asOf == null ? null : m.cal.index(asOf), n = m.order.length, r = rng(seed), ES = new Float64Array(n), EF = new Float64Array(n), dur = new Float64Array(n), ends = new Float64Array(runs), hits = new Float64Array(n), draws = m.order.map(() => new Float64Array(runs));
  const scale = m.order.map(t => { const l = left(m, t, now); return t.likely && now != null && t.as != null && t.af == null ? l / t.likely : 1; });
  for (let i = 0; i < runs; i++) {
    for (let k = 0; k < n; k++) { const t = m.order[k]; dur[k] = triangle(r(), t.low, t.likely, t.high) * scale[k]; if (now != null && t.as != null && t.af == null && !t.likely) dur[k] = left(m, t, now); draws[k][i] = dur[k]; }
    forward(m, dur, now, ES, EF);
    let end = 0; for (let k = 0; k < n; k++) if (EF[k] > end) end = EF[k];
    ends[i] = end;
    const seen = new Set(), stack = []; for (let k = 0; k < n; k++) if (EF[k] >= end - 1e-9) stack.push(k);
    while (stack.length) { // walk back along the links that held each task where it is
      const k = stack.pop(); if (seen.has(k)) continue; seen.add(k); const t = m.order[k]; if (now != null && t.as != null) continue;
      for (const l of t.links) { const p = l.from.k, v = l.type === 'FS' ? EF[p] + l.lag : l.type === 'SS' ? ES[p] + l.lag : EF[p] + l.lag - dur[k]; if (Math.abs(v - ES[k]) < 1e-9) stack.push(p); }
    }
    for (const k of seen) hits[k]++;
  }
  const sorted = [...ends].sort((a, b) => a - b), at = (q) => sorted[Math.min(runs - 1, Math.ceil(q * runs) - 1)], avg = ends.reduce((a, b) => a + b, 0) / runs;
  const few = Math.min(runs, Math.max(200, Math.round(4e8 / (n * n * 4)))), part = ends.slice(0, few).reduce((a, b) => a + b, 0) / few; // long lists use fewer runs here, to stay quick
  const drag = m.order.map((t, k) => {
    if (t.high === t.low || (now != null && t.af != null) || hits[k] < runs * .01) return 0;
    let s = 0; const fix = t.likely * scale[k];
    for (let i = 0; i < few; i++) { for (let j = 0; j < n; j++) dur[j] = draws[j][i]; dur[k] = fix; forward(m, dur, now, ES, EF); let e = 0; for (let j = 0; j < n; j++) if (EF[j] > e) e = EF[j]; s += e; }
    return part - s / few;
  });
  const dateOf = (e) => m.cal.date(Math.max(0, Math.ceil(e - 1e-9) - 1));
  return { runs, ends: sorted, avg, at, dateAt: (q) => dateOf(at(q)), chance: (d) => { let c = 0; const lim = m.cal.index(d + 1); for (const e of sorted) if (Math.ceil(e - 1e-9) <= lim) c++; return c / runs; }, critical: [...hits].map(h => h / runs), drag, dateOf };
}
