// Quality math: control charts, capability, gauge studies and Pareto. Pure functions, no page code.
export { parseCsv, toCsv, day, iso } from './csv.js';

export const FILES = {
  specs: { label: 'Features and limits', need: ['feature'], cols: ['feature', 'part', 'lower', 'upper', 'target', 'unit', 'gauge'] },
  measurements: { label: 'Measurements', need: ['feature', 'sample', 'value'], cols: ['feature', 'sample', 'date', 'value', 'note'] },
  gauge: { label: 'Gauge studies', need: ['gauge', 'part', 'operator', 'value'], cols: ['gauge', 'part', 'operator', 'trial', 'value'] },
  defects: { label: 'Reject log', need: ['defect'], cols: ['date', 'part', 'defect', 'qty', 'unit_cost'] },
};
// Control chart constants for samples of 2 to 10 (d2, d3). A2, D3 and D4 follow from them.
const D2 = [0, 0, 1.128, 1.693, 2.059, 2.326, 2.534, 2.704, 2.847, 2.970, 3.078], D3 = [0, 0, 0.853, 0.888, 0.880, 0.864, 0.848, 0.833, 0.820, 0.808, 0.797];
export const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const range = (a) => Math.max(...a) - Math.min(...a);
export function cdf(z) { // standard normal, by series near zero and continued fraction in the tails
  const x = Math.abs(z), p = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  let up;
  if (x < 3) { let t = x, s = x; for (let k = 1; k < 60; k++) { t *= x * x / (2 * k + 1); s += t; } up = 0.5 - p * s; }
  else { let f = 0; for (let k = 60; k > 0; k--) f = k / (x + f); up = p / (x + f); }
  return z > 0 ? 1 - up : up;
}

/** Signals on a chart. z is distance from the center line in sigmas. Returns [{ at, rule }], where `at` is the point that completes the pattern. */
export const RULES = { beyond: 'Point outside the limits', run: '8 in a row on one side', trend: '6 in a row rising or falling', two: '2 of 3 beyond 2 sigma', four: '4 of 5 beyond 1 sigma' };
export function signals(z, on = ['beyond', 'run', 'trend']) {
  const out = [], hit = (rule, at) => on.includes(rule) && out.push({ at, rule });
  z.forEach((v, i) => {
    const last = (n) => i + 1 >= n ? z.slice(i + 1 - n, i + 1) : null, all = (n, f) => { const w = last(n); return w && w.every(f); };
    if (Math.abs(v) > 3) hit('beyond', i);
    if (all(8, x => x > 0) || all(8, x => x < 0)) hit('run', i);
    const t = last(6); if (t && (t.every((x, k) => !k || x > t[k - 1]) || t.every((x, k) => !k || x < t[k - 1]))) hit('trend', i);
    for (const s of [1, -1]) { const near = (n, k, lim) => { const w = last(n); return v * s > lim && w && w.filter(x => x * s > lim).length >= k; }; if (near(3, 2, 2)) hit('two', i); if (near(5, 4, 1)) hit('four', i); }
  });
  return out;
}

/**
 * Xbar-R chart for samples of 2 to 10, or an individuals chart for single readings.
 * groups: [{ id, values }]. baseline: how many of the first samples set the limits (0 = all).
 */
export function chart(groups, { baseline = 0, rules } = {}) {
  const n = groups[0].values.length, base = baseline > 1 ? groups.slice(0, baseline) : groups;
  if (groups.some(g => g.values.length !== n)) throw new Error('Every sample of one feature must have the same number of readings');
  if (n > 10) throw new Error('Samples of more than 10 readings need a different chart');
  const single = n === 1, points = groups.map(g => mean(g.values)), center = mean(base.map(g => mean(g.values)));
  const ranges = single ? points.map((p, i) => i ? Math.abs(p - points[i - 1]) : null) : groups.map(g => range(g.values));
  const rbar = mean(ranges.slice(0, base.length).filter(r => r != null)), k = single ? 2 : n, sigma = rbar / D2[k], se = sigma / Math.sqrt(n);
  const rHigh = rbar * (1 + 3 * D3[k] / D2[k]), rLow = Math.max(0, rbar * (1 - 3 * D3[k] / D2[k]));
  return { n, single, points, ranges, center, sigma, rbar, high: center + 3 * se, low: center - 3 * se, rHigh, rLow, base: base.length,
    signals: signals(points.map(p => se ? (p - center) / se : 0), rules), rangeSignals: ranges.flatMap((r, i) => r != null && (r > rHigh || r < rLow) ? [{ at: i, rule: 'beyond' }] : []) };
}

/** How well the spread fits inside the limits. Cp and Cpk use the spread within samples, Pp and Ppk use all the spread seen. */
export function capability(values, sigma, { lower = null, upper = null }) {
  const m = mean(values), s = sd(values), N = values.length;
  const pair = (q) => { const lo = lower == null ? Infinity : (m - lower) / (3 * q), hi = upper == null ? Infinity : (upper - m) / (3 * q), k = Math.min(lo, hi); return [lower != null && upper != null ? (upper - lower) / (6 * q) : null, k === Infinity ? null : k]; };
  const [cp, cpk] = pair(sigma), [pp, ppk] = pair(s), half = ppk == null ? null : 1.96 * Math.sqrt(1 / (9 * N) + ppk * ppk / (2 * (N - 1)));
  const out = (lower == null ? 0 : cdf((lower - m) / s)) + (upper == null ? 0 : 1 - cdf((upper - m) / s));
  return { mean: m, sd: s, n: N, cp, cpk, pp, ppk, ppkLow: ppk == null ? null : ppk - half, ppkHigh: ppk == null ? null : ppk + half, expectedOut: out, seenOut: values.filter(v => (lower != null && v < lower) || (upper != null && v > upper)).length };
}
/** Anderson-Darling test for a bell shape. A small p says the capability numbers that assume one should not be trusted. */
export function normality(values) {
  const x = [...values].sort((a, b) => a - b), n = x.length, m = mean(x), s = sd(x);
  if (n < 8 || !s) return null;
  let a = 0; for (let i = 0; i < n; i++) a += (2 * i + 1) * (Math.log(cdf((x[i] - m) / s)) + Math.log(cdf(-(x[n - 1 - i] - m) / s)));
  const A = (-n - a / n) * (1 + 0.75 / n + 2.25 / n ** 2);
  const p = A >= 0.6 ? Math.exp(1.2937 - 5.709 * A + 0.0186 * A * A) : A > 0.34 ? Math.exp(0.9177 - 4.279 * A - 1.38 * A * A) : A > 0.2 ? 1 - Math.exp(-8.318 + 42.796 * A - 59.938 * A * A) : 1 - Math.exp(-13.436 + 101.14 * A - 223.73 * A * A);
  return { a2: A, p: Math.min(1, p) };
}

// F distribution upper tail, through the incomplete beta function
function lgamma(z) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = z, s = 1.000000000190015; const t = z + 5.5; for (const c of g) s += c / ++y; return -(t - (z + 0.5) * Math.log(t)) + Math.log(2.5066282746310005 * s / z); }
function betai(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  if (x > (a + 1) / (a + b + 2)) return 1 - betai(b, a, 1 - x);
  let c = 1, d = 1 / (1 - (a + b) * x / (a + 1) || 1e-300), h = d;
  for (let m = 1; m < 300; m++) { let q = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m)); d = 1 / (1 + q * d || 1e-300); c = 1 + q / c || 1e-300; h *= d * c; q = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1)); d = 1 / (1 + q * d || 1e-300); c = 1 + q / c || 1e-300; const e = d * c; h *= e; if (Math.abs(e - 1) < 1e-14) break; }
  return Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)) * h / a;
}
export const fTail = (f, d1, d2) => f <= 0 ? 1 : betai(d2 / 2, d1 / 2, d2 / (d2 + d1 * f));

/**
 * Crossed gauge study by analysis of variance: every operator measures every part the same number of times.
 * Splits the spread into the gauge repeating itself, operators differing, and real part differences.
 */
export function gaugeStudy(rows, tolerance = null) {
  const parts = [...new Set(rows.map(r => r.part))], ops = [...new Set(rows.map(r => r.operator))], cell = new Map();
  for (const r of rows) { const k = r.part + '\u0001' + r.operator; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(r.value); }
  const p = parts.length, o = ops.length, t = rows.length / (p * o);
  if (p < 2 || o < 2 || t < 2) throw new Error('A gauge study needs at least 2 parts, 2 operators and 2 readings of each');
  if (cell.size !== p * o || [...cell.values()].some(v => v.length !== t)) throw new Error('Every operator must measure every part the same number of times');
  const all = mean(rows.map(r => r.value)), by = (f, v) => mean(rows.filter(r => r[f] === v).map(r => r.value));
  const ssP = o * t * parts.reduce((a, x) => a + (by('part', x) - all) ** 2, 0), ssO = p * t * ops.reduce((a, x) => a + (by('operator', x) - all) ** 2, 0);
  const ssC = t * [...cell.values()].reduce((a, v) => a + (mean(v) - all) ** 2, 0), ssE = [...cell.values()].reduce((a, v) => { const m = mean(v); return a + v.reduce((q, x) => q + (x - m) ** 2, 0); }, 0), ssI = Math.max(0, ssC - ssP - ssO);
  const dI = (p - 1) * (o - 1), dE = p * o * (t - 1), msP = ssP / (p - 1), msO = ssO / (o - 1), msI = ssI / dI, msE = ssE / dE;
  const pI = msE ? fTail(msI / msE, dI, dE) : 0, keep = pI <= 0.25; // the usual rule: pool the interaction when it is not close to significant
  const e = keep ? msE : (ssI + ssE) / (dI + dE), i = keep ? msI : e;
  const vE = e, vI = keep ? Math.max(0, (msI - msE) / t) : 0, vO = Math.max(0, (msO - i) / (p * t)) + vI, vP = Math.max(0, (msP - i) / (o * t)), vG = vE + vO, vT = vG + vP, s = Math.sqrt;
  return { parts: p, operators: o, trials: t, interactionP: pI, interactionKept: keep, repeat: s(vE), reproduce: s(vO), gauge: s(vG), part: s(vP), total: s(vT),
    pctStudy: 100 * s(vG / vT), pctTol: tolerance ? 100 * 6 * s(vG) / tolerance : null, pctVar: 100 * vG / vT, categories: vG ? Math.max(1, Math.floor(1.41 * s(vP / vG))) : Infinity,
    opMeans: ops.map(x => [x, by('operator', x)]), cells: parts.map(x => [x, ops.map(y => cell.get(x + '\u0001' + y))]), ops };
}
export const gaugeVerdict = (pct) => pct < 10 ? 'Good' : pct <= 30 ? 'Usable' : 'Not good enough';

/** Take the gauge's own scatter out of the spread seen, and work capability out again. */
export function withoutGauge(cap, gaugeSigma, spec) {
  if (gaugeSigma >= cap.sd) return null;
  const s = Math.sqrt(cap.sd ** 2 - gaugeSigma ** 2), k = Math.min(spec.lower == null ? Infinity : (cap.mean - spec.lower) / (3 * s), spec.upper == null ? Infinity : (spec.upper - cap.mean) / (3 * s));
  return { sd: s, ppk: k, share: gaugeSigma ** 2 / cap.sd ** 2 };
}
export function pareto(rows, weight) {
  const by = new Map(); for (const r of rows) { const x = by.get(r.defect) || { defect: r.defect, qty: 0, cost: 0, lines: 0 }; x.qty += r.qty; x.cost += r.qty * r.cost; x.lines++; by.set(r.defect, x); }
  const list = [...by.values()].sort((a, b) => b[weight] - a[weight] || (a.defect < b.defect ? -1 : 1)), total = list.reduce((a, x) => a + x[weight], 0);
  let run = 0; return list.map(x => ({ ...x, share: x[weight] / total, cum: (run += x[weight]) / total }));
}

/** Clean the four files. Rows that can't be used are listed, never dropped quietly. */
export function load(raw) {
  const problems = [], num = (v, what, need) => { const s = String(v ?? '').replace(/,/g, '').trim(); if (s === '') { if (need) problems.push(`${what}: no value`); return null; } const n = Number(s); if (!Number.isFinite(n)) { problems.push(`${what}: "${v}" is not a number`); return null; } return n; }, txt = (v) => String(v ?? '').trim();
  const features = new Map();
  for (const r of raw.specs || []) { const id = txt(r.feature); if (!id) continue; const lower = num(r.lower, `${id} lower limit`), upper = num(r.upper, `${id} upper limit`); if (lower != null && upper != null && lower >= upper) problems.push(`${id}: the lower limit is not below the upper limit`); features.set(id, { id, part: txt(r.part), lower, upper, target: num(r.target, `${id} target`), unit: txt(r.unit), gauge: txt(r.gauge), groups: [] }); }
  (raw.measurements || []).forEach((r, i) => {
    const id = txt(r.feature), v = num(r.value, `Measurements row ${i + 2}`, true); if (v == null) return;
    if (!features.has(id)) { if (!problems.some(p => p.startsWith(`${id || '(blank)'}:`))) problems.push(`${id || '(blank)'}: measured, but not in the features file, so it has no limits`); features.set(id, { id, part: '', lower: null, upper: null, target: null, unit: '', gauge: '', groups: [] }); }
    const f = features.get(id), s = txt(r.sample); let g = f.at?.get(s); if (!g) { f.at ??= new Map(); g = { id: s, date: txt(r.date), note: '', values: [] }; f.at.set(s, g); f.groups.push(g); }
    g.values.push(v); if (txt(r.note)) g.note = txt(r.note);
  });
  for (const f of features.values()) if (f.groups.length) { // short samples can't share limits with full ones
    const count = new Map(); for (const g of f.groups) count.set(g.values.length, (count.get(g.values.length) || 0) + 1);
    const n = [...count].sort((a, b) => b[1] - a[1])[0][0], odd = f.groups.filter(g => g.values.length !== n);
    if (odd.length) { problems.push(`${f.id}: sample${odd.length > 1 ? 's' : ''} ${odd.map(g => g.id).slice(0, 8).join(', ')} left out, because most samples have ${n} readings and ${odd.length > 1 ? 'these do' : 'this does'} not`); f.groups = f.groups.filter(g => g.values.length === n); }
  }
  const gauges = new Map(); (raw.gauge || []).forEach((r, i) => { const v = num(r.value, `Gauge study row ${i + 2}`, true); if (v == null) return; const id = txt(r.gauge); if (!gauges.has(id)) gauges.set(id, []); gauges.get(id).push({ part: txt(r.part), operator: txt(r.operator), value: v }); });
  const defects = (raw.defects || []).map((r, i) => ({ defect: txt(r.defect) || '(blank)', part: txt(r.part), date: txt(r.date), qty: num(r.qty, `Reject log row ${i + 2} quantity`) ?? 1, cost: num(r.unit_cost, `Reject log row ${i + 2} cost`) ?? 0 }));
  return { features, gauges, defects, problems };
}

/** One feature, start to finish: is the gauge good enough, is the process steady, does it fit the limits, and so what to do first. */
export function review(m, id, opt = {}) {
  const f = m.features.get(id), tol = f.lower != null && f.upper != null ? f.upper - f.lower : null; if (f.groups.length < 2) return { f, why: 'Needs at least 2 samples' };
  let g = null, gErr = null; if (m.gauges.has(f.gauge)) try { g = gaugeStudy(m.gauges.get(f.gauge), tol); } catch (e) { gErr = e.message; }
  let ch; try { ch = chart(f.groups, opt); } catch (e) { return { f, why: e.message }; }
  const values = f.groups.flatMap(x => x.values), cap = capability(values, ch.sigma, f), norm = normality(values), pct = g ? g.pctTol ?? g.pctStudy : null, goal = opt.goal ?? 1.33;
  const steady = !ch.signals.length && !ch.rangeSignals.length, clean = g ? withoutGauge(cap, g.gauge, f) : null;
  let step, text;
  const first = [...ch.signals, ...ch.rangeSignals].sort((a, b) => a.at - b.at)[0];
  if (pct > 30) { step = 'Fix the gauge first'; text = `The gauge uses ${Math.round(pct)}% of the tolerance by itself, so the readings can't be trusted to judge the process.`; }
  else if (!steady) { step = 'Find what changed'; text = `The process is not steady. The first signal is at sample ${f.groups[first.at].id}. Capability numbers mean little until that is explained.`; }
  else if (!cap.sd) { step = 'Check the readings'; text = 'Every reading is the same. The gauge may be too coarse to show real differences.'; }
  else if (f.lower == null && f.upper == null) { step = 'Add limits'; text = 'The process is steady, but there are no limits to compare it with.'; }
  else if (cap.ppk >= goal) { step = 'Leave it alone'; text = `Steady, and it fits the limits with room to spare (Ppk ${cap.ppk.toFixed(2)}).`; }
  else if (cap.pp != null && cap.pp >= goal) { step = 'Re-center'; text = `The spread fits, but the average sits off the middle by ${fmt(Math.abs(cap.mean - (f.lower + f.upper) / 2), ch.sigma)}. Moving it fixes most of the problem.`; }
  else { step = 'Reduce the spread'; text = 'Steady, but too wide for the limits. Adjusting the machine will not fix this. The process itself has to change.'; }
  return { f, g, gErr, ch, cap, norm, pct, steady, clean, step, text, tol, values };
}
/** Round to what the spread justifies. */
export const fmt = (v, s) => v == null ? '' : v.toFixed(Math.min(6, Math.max(0, 1 - Math.floor(Math.log10(s || 1)))));
