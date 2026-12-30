import * as c from './core.js';
import sample from './sample.js';
import { readTable } from './table.js';

const $ = (s, el = document) => el.querySelector(s), view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const n0 = (x) => Math.round(x).toLocaleString('en-US'), usd = (x) => '$' + n0(x), n2 = (x) => x == null || !Number.isFinite(x) ? 'n/a' : x.toFixed(2);
const pct = (x) => x < 0.0001 ? 'under 0.01%' : (100 * x).toFixed(x < 0.01 ? 2 : 1) + '%';
const S = { raw: sample, isSample: true, tab: 'overview', id: null, gauge: null, baseline: 25, goal: 1.33, extra: false };
let M, R;
const STEP = { 'Fix the gauge first': 'bad', 'Find what changed': 'warn', 'Reduce the spread': 'bad', 'Re-center': 'warn', 'Leave it alone': 'good', 'Add limits': 'mute', 'Check the readings': 'warn' };

function compute() {
  M = c.load(S.raw);
  const opt = { baseline: S.baseline, goal: S.goal, rules: S.extra ? Object.keys(c.RULES) : undefined };
  R = new Map([...M.features.keys()].map(id => [id, c.review(M, id, opt)]));
  const ok = [...R].filter(([, r]) => !r.why).map(([id]) => id);
  if (!ok.includes(S.id)) S.id = ok[0] ?? null;
  if (!M.gauges.has(S.gauge)) S.gauge = [...M.gauges.keys()][0] ?? null;
}
const table = (head, rows, empty = 'Nothing here.') => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th scope="col" class="${/^#/.test(h) ? 'num' : ''}">${h.replace(/^#/, '') || '<span class="sr-only">Action</span>'}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="table-wrap"><p class="empty">${empty}</p></div>`;
const pick = () => `<div class="steps" role="group" aria-label="Which feature">${[...R].filter(([, r]) => !r.why).map(([id]) => `<button data-id="${esc(id)}" aria-pressed="${id === S.id}">${esc(id)}</button>`).join('')}</div>`;
const none = (what) => `<div class="table-wrap"><p class="empty">${what}</p></div>`;
const chip = (r) => `<span class="chip ${STEP[r.step]}">${r.step}</span>`;
const stat = (l, v) => `<div class="s"><div class="l">${l}</div><div class="v">${v}</div></div>`;
const u = (f) => f.unit ? ' ' + esc(f.unit) : '';

/** Runs of neighboring signal points, so ten points in a drift read as one event. */
function events(r) {
  const out = [];
  for (const s of [...r.ch.signals].sort((a, b) => a.at - b.at)) { const e = out.at(-1); if (e && s.at - e.to <= 3) { e.to = s.at; e.rules.add(s.rule); } else out.push({ from: s.at, to: s.at, rules: new Set([s.rule]), where: 'average' }); }
  for (const s of r.ch.rangeSignals) out.push({ from: s.at, to: s.at, rules: new Set(['beyond']), where: 'range' });
  return out.sort((a, b) => a.from - b.from);
}
const notesNear = (r, e) => r.f.groups.slice(Math.max(0, e.from - 6), e.to + 1).filter(g => g.note).map(g => `sample ${esc(g.id)}: ${esc(g.note)}`);

function spark(r) {
  const p = r.ch.points, all = [...p, r.ch.low, r.ch.high], lo = Math.min(...all), hi = Math.max(...all), X = (i) => 3 + i / (p.length - 1) * 134, Y = (v) => 29 - (v - lo) / (hi - lo || 1) * 26, bad = new Set(r.ch.signals.filter(s => s.rule === 'beyond').map(s => s.at));
  return `<svg width="140" height="32" viewBox="0 0 140 32" aria-hidden="true"><rect x="0" width="140" y="${Y(r.ch.high)}" height="${Y(r.ch.low) - Y(r.ch.high)}" fill="var(--panel2)"/><polyline points="${p.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="1.5"/>${[...bad].map(i => `<circle cx="${X(i)}" cy="${Y(p[i])}" r="2.2" fill="var(--bad)"/>`).join('')}</svg>`;
}
function lineChart(r, kind) {
  const ch = r.ch, pts = kind === 'x' ? ch.points : ch.ranges, hi = kind === 'x' ? ch.high : ch.rHigh, lo = kind === 'x' ? ch.low : ch.rLow, mid = kind === 'x' ? ch.center : ch.rbar;
  const sig = new Map(); for (const s of kind === 'x' ? ch.signals : ch.rangeSignals) { if (!sig.has(s.at)) sig.set(s.at, []); sig.get(s.at).push(c.RULES[s.rule]); }
  const seen = pts.filter(v => v != null), top = Math.max(hi, ...seen), bot = Math.min(lo, ...seen), pad = (top - bot) * .08, W = 1100, H = kind === 'x' ? 300 : 170, L = 66, Rt = 74, X = (i) => L + i / (pts.length - 1) * (W - L - Rt), Y = (v) => 12 + (top + pad - v) / (top - bot + 2 * pad) * (H - 38), f = (v) => c.fmt(v, ch.sigma);
  const lab = kind === 'x' ? (ch.single ? 'Reading' : 'Sample average') : (ch.single ? 'Change from the reading before' : 'Sample range'), every = Math.ceil(pts.length / 15);
  return `<div class="panel chart" style="margin-bottom:12px"><div class="legend" style="margin-bottom:4px"><b style="color:var(--text)">${lab}${u(r.f)}</b></div><div class="scrollx"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${lab} for ${esc(r.f.id)}: ${pts.length} samples, ${sig.size} with a signal">
    ${ch.base < pts.length ? `<rect x="${L}" y="12" width="${X(ch.base - 1) - L}" height="${H - 38}" fill="var(--panel2)" opacity=".7"/>${kind === 'x' ? `<text x="${L + 6}" y="26">These ${ch.base} samples set the limits</text>` : ''}` : ''}
    ${[[hi, 'Upper'], [mid, 'Average'], [lo, 'Lower']].map(([v, t], i) => `<line x1="${L}" x2="${W - Rt}" y1="${Y(v)}" y2="${Y(v)}" class="${i === 1 ? 'axis' : 'thr'}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${f(v)}</text><text x="${W - Rt + 6}" y="${Y(v) + 4}">${t}</text>`).join('')}
    <polyline points="${pts.map((v, i) => v == null ? '' : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2"/>
    ${pts.map((v, i) => v == null ? '' : `<circle cx="${X(i)}" cy="${Y(v)}" r="${sig.has(i) ? 5 : 3.5}" fill="${sig.has(i) ? 'var(--bad)' : 'var(--accent)'}" stroke="var(--panel)" stroke-width="1.5"/><rect x="${X(i) - 10}" y="0" width="20" height="${H - 24}" fill="transparent" data-tip="Sample ${esc(r.f.groups[i].id)}${r.f.groups[i].date ? ', ' + esc(r.f.groups[i].date) : ''}: ${f(v)}${sig.has(i) ? '. ' + sig.get(i).join(', ') : ''}${r.f.groups[i].note ? '. Note: ' + esc(r.f.groups[i].note) : ''}"/>`).join('')}
    ${kind === 'x' ? r.f.groups.map((g, i) => g.note ? `<path d="M${X(i) - 5} ${H - 24}h10l-5 -8z" fill="var(--text)"/>` : '').join('') : ''}
    ${r.f.groups.map((g, i) => i % every ? '' : `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${esc(g.id)}</text>`).join('')}</svg></div></div>`;
}
function histogram(r) {
  const { f, values: v, cap } = r, lim = [f.lower, f.upper].filter(x => x != null), lo = Math.min(...v, ...lim), hi = Math.max(...v, ...lim), pad = (hi - lo) * .06, a = lo - pad, b = hi + pad, k = 36, w = (b - a) / k, bins = Array(k).fill(0);
  for (const x of v) bins[Math.min(k - 1, Math.floor((x - a) / w))]++;
  const curve = (s) => Array.from({ length: 121 }, (_, i) => { const x = a + i / 120 * (b - a); return [x, v.length * w * Math.exp(-(((x - cap.mean) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI))]; });
  const c1 = curve(cap.sd), c2 = r.clean && r.clean.share > .1 ? curve(r.clean.sd) : null, top = Math.max(...bins, ...c1.map(p => p[1]), ...(c2 || []).map(p => p[1])) * 1.12, W = 720, H = 300, X = (x) => 14 + (x - a) / (b - a) * (W - 28), Y = (y) => H - 28 - y / top * (H - 58), line = (p) => 'M' + p.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('L'), F = (x) => c.fmt(x, r.ch.sigma * 3);
  return `<div class="panel chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spread of ${v.length} readings of ${esc(f.id)} against its limits">
    ${bins.map((n, i) => n ? `<rect x="${X(a + i * w) + 1}" y="${Y(n)}" width="${(W - 28) / k - 2}" height="${H - 28 - Y(n)}" rx="2" fill="var(--accent)" opacity=".45" data-tip="${F(a + i * w)} to ${F(a + (i + 1) * w)}: ${n} reading${n > 1 ? 's' : ''}"/>` : '').join('')}
    <path d="${line(c1)}" fill="none" stroke="var(--accent)" stroke-width="2"/>${c2 ? `<path d="${line(c2)}" fill="none" stroke="var(--good)" stroke-width="2" stroke-dasharray="6 4"/>` : ''}
    ${[[f.lower, 'Lower limit'], [f.upper, 'Upper limit']].filter(x => x[0] != null).map(([x, t], i) => `<line x1="${X(x)}" x2="${X(x)}" y1="20" y2="${H - 28}" stroke="var(--bad)" stroke-width="2"/><text class="lbl" x="${X(x)}" y="13" text-anchor="${X(x) > W / 2 ? 'end' : 'start'}">${t} ${x}</text>`).join('')}
    <line class="axis" x1="14" x2="${W - 14}" y1="${H - 28}" y2="${H - 28}"/><text x="${X(cap.mean)}" y="${H - 10}" text-anchor="middle">average ${F(cap.mean)}</text></svg>
    <div class="legend"><span><i style="background:var(--accent)"></i>As measured</span>${c2 ? '<span><i style="background:var(--good)"></i>With the gauge\'s scatter taken out (dashed)</span>' : ''}</div></div>`;
}
function partChart(g) {
  const vals = g.cells.flatMap(([, o]) => o.flat()), lo = Math.min(...vals), hi = Math.max(...vals), W = 1100, H = 280, X = (i, k) => 60 + (i + .5) / g.cells.length * (W - 80) + (k - (g.ops.length - 1) / 2) * 20, Y = (v) => 14 + (hi - v) / (hi - lo) * (H - 50), col = ['var(--accent)', 'var(--warn)', 'var(--good)', 'var(--bad)', 'var(--muted)'], F = (v) => c.fmt(v, g.total);
  return `<div class="panel chart"><div class="legend" style="margin-bottom:4px">${g.ops.map((o, i) => `<span><i style="background:${col[i % 5]}"></i>${esc(o)}</span>`).join('')}</div><div class="scrollx"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Every reading in the gauge study, by part and operator">
    ${[hi, (hi + lo) / 2, lo].map(v => `<line class="axis" x1="54" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}"/><text x="48" y="${Y(v) + 4}" text-anchor="end">${F(v)}</text>`).join('')}
    ${g.cells.map(([p, os], i) => `${os.map((v, k) => `<line x1="${X(i, k)}" x2="${X(i, k)}" y1="${Y(Math.max(...v))}" y2="${Y(Math.min(...v))}" stroke="${col[k % 5]}" stroke-width="2"/>${v.map(x => `<circle cx="${X(i, k)}" cy="${Y(x)}" r="4" fill="${col[k % 5]}" stroke="var(--panel)" stroke-width="1" data-tip="Part ${esc(p)}, ${esc(g.ops[k])}: ${F(x)}"/>`).join('')}`).join('')}<text x="${X(i, (g.ops.length - 1) / 2)}" y="${H - 10}" text-anchor="middle">Part ${esc(p)}</text>`).join('')}</svg></div></div>`;
}
function paretoChart(key, title, money) {
  const p = c.pareto(M.defects, key).slice(0, 10), top = p[0][key] || 1;
  return `<div class="panel"><h3 style="margin-top:0">${title}</h3>${p.map(x => `<div class="hb" data-tip="${esc(x.defect)}: ${n0(x.qty)} pieces, ${usd(x.cost)}. Running total ${Math.round(x.cum * 100)}%"><span class="n">${esc(x.defect)}</span><span class="t"><i style="width:${(x[key] / top * 100).toFixed(1)}%"></i></span><span class="v">${money ? usd(x[key]) : n0(x[key])}</span></div>`).join('')}</div>`;
}

const SCREENS = {
  overview() {
    const rs = [...R.values()], ok = rs.filter(r => !r.why), count = (s) => ok.filter(r => s.includes(r.step)).length, q = M.defects.length ? c.pareto(M.defects, 'qty')[0] : null, k = q ? c.pareto(M.defects, 'cost')[0] : null;
    const kpi = (tab, l, v, s) => `<div class="card kpi"><button data-go="${tab}"><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${s}</div></button></div>`;
    return `<h2>What each feature needs</h2><p class="muted">Three questions, in this order: can the gauge be trusted, is the process steady, does it fit the limits. The first "no" is the thing to work on.</p>
      ${M.problems.length ? `<div class="notice"><b>${M.problems.length} row${M.problems.length > 1 ? 's need' : ' needs'} a look:</b><ul>${M.problems.slice(0, 8).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      <div class="cards">${kpi('overview', 'Features measured', ok.length, `${n0(ok.reduce((a, r) => a + r.values.length, 0))} readings`)}${kpi('chart', 'Not steady', ok.filter(r => !r.steady).length, 'something changed')}${kpi('gauge', 'Gauge not good enough', count(['Fix the gauge first']), 'uses over 30% of the tolerance')}${q ? kpi('rejects', 'Costliest reject', usd(k.cost), `${esc(k.defect)}. Most common: ${esc(q.defect)}`) : ''}</div>
      ${table(['Feature', 'Do this first', 'Why', 'Samples', '#Ppk', '#Gauge uses', ''], rs.map(r => r.why ? `<tr><td><b>${esc(r.f.id)}</b></td><td colspan="6" class="muted">${esc(r.why)}</td></tr>` : `<tr><td><b>${esc(r.f.id)}</b><br><span class="small muted">${esc(r.f.part)}</span></td><td>${chip(r)}</td><td class="wrapcell small">${esc(r.text)}</td><td>${spark(r)}</td><td class="num">${n2(r.cap.ppk)}</td><td class="num">${r.pct == null ? '<span class="muted small">no study</span>' : Math.round(r.pct) + '%'}</td><td><button class="btn sm" data-open="${esc(r.f.id)}">Open</button></td></tr>`), 'Load a features file and a measurements file on the Data tab.')}
      <div class="row" style="margin-top:12px"><button class="btn" id="copy">Copy as text</button></div>`;
  },
  chart() {
    const r = R.get(S.id); if (!r) return `<h2>Control chart</h2>${none('No measurements loaded.')}`;
    const ev = events(r), f = (v) => c.fmt(v, r.ch.sigma);
    return `<h2>Control chart</h2>${pick()}<div class="row" style="margin-bottom:12px">${chip(r)}<span class="small">${esc(r.text)}</span></div>
      ${lineChart(r, 'x')}${lineChart(r, 'r')}
      ${table(['Signal', 'Samples', 'What it shows', 'Notes logged just before or during'], ev.map(e => `<tr><td><b>${e.where === 'range' ? 'Spread inside a sample' : 'Average moved'}</b></td><td>${esc(r.f.groups[e.from].id)}${e.to > e.from ? ' to ' + esc(r.f.groups[e.to].id) : ''}</td><td class="small">${[...e.rules].map(x => c.RULES[x]).join('. ')}</td><td class="small">${notesNear(r, e).join('<br>') || '<span class="muted">none</span>'}</td></tr>`), 'No signals. The ups and downs here are ordinary, and adjusting for them would add spread.')}
      <div class="row" style="margin-top:14px"><label class="field">Samples that set the limits<input type="number" id="baseline" min="0" value="${S.baseline}" style="width:110px"></label><label class="row small" style="margin-top:18px"><input type="checkbox" id="extra" ${S.extra ? 'checked' : ''}> Add the two sensitive rules (more false alarms)</label></div>
      <p class="small muted">Use 0 to set the limits from every sample. Limits come from the spread inside samples, average range ${f(r.ch.rbar)}. They say what this process normally does. They are not the drawing limits.</p>`;
  },
  fit() {
    const r = R.get(S.id); if (!r) return `<h2>Fit to limits</h2>${none('No measurements loaded.')}`;
    const { f, cap, clean, norm } = r, F = (v) => c.fmt(v, r.ch.sigma);
    if (!cap.sd) return `<h2>Fit to limits</h2>${pick()}${none('Every reading is the same, so there is no spread to measure.')}`;
    if (cap.ppk == null) return `<h2>Fit to limits</h2>${pick()}${none('This feature has no limits. Add them to the features file.')}`;
    return `<h2>Fit to limits</h2>${pick()}
      ${!r.steady ? '<div class="notice"><b>This process is not steady,</b> so these numbers mix the time before and after a change. Find the change first.</div>' : ''}
      ${clean && clean.share > .1 ? `<div class="notice"><b>${Math.round(clean.share * 100)}% of the spread here is the gauge, not the part.</b> As measured, Ppk is ${n2(cap.ppk)}. With the gauge's scatter taken out, it is about <b>${n2(clean.ppk)}</b>${clean.ppk >= S.goal && cap.ppk < S.goal ? ', which meets the goal. Fix the gauge before spending money on the machine' : ''}.</div>` : ''}
      <div class="fitgrid">${histogram(r)}<div><div class="summary" style="margin-top:0">${stat('Ppk, all spread seen', n2(cap.ppk))}${stat('Likely range', `${n2(cap.ppkLow)} to ${n2(cap.ppkHigh)}`)}${stat('Pp, if centered', n2(cap.pp))}${stat('Cpk, short term', n2(cap.cpk))}${stat('Outside limits', `${cap.seenOut} of ${cap.n}`)}${stat('Expected outside', pct(cap.expectedOut))}</div>
        <p class="small">Average ${F(cap.mean)}${u(f)}, spread (one sigma) ${c.fmt(cap.sd, cap.sd / 10)}${u(f)}. ${cap.pp && cap.ppk < cap.pp * .93 ? 'Ppk is lower than Pp because the average is off center.' : 'The average is close to center.'}</p>
        <p class="small ${norm && norm.p < .05 ? '' : 'muted'}">${!norm ? '' : norm.p < .05 ? `<b>The readings do not follow a bell shape</b> (p ${norm.p < .001 ? 'under 0.001' : norm.p.toFixed(3)}), so the expected share outside is a rough guess.` : `The readings are consistent with a bell shape (p ${norm.p.toFixed(2)}), which these numbers assume.`}</p>
        <label class="field" style="max-width:170px">Ppk goal<input type="number" id="goal" step="0.01" min="0" value="${S.goal}"></label></div></div>`;
  },
  gauge() {
    if (!S.gauge) return `<h2>Gauge study</h2>${none('No gauge study loaded. It needs the same parts measured by several people, more than once each.')}`;
    const users = [...M.features.values()].filter(f => f.gauge === S.gauge), f = users.find(x => x.lower != null && x.upper != null), tol = f ? f.upper - f.lower : null; let g;
    const head = `<h2>Gauge study</h2><div class="steps" role="group" aria-label="Which gauge">${[...M.gauges.keys()].map(k => `<button data-gauge="${esc(k)}" aria-pressed="${k === S.gauge}">${esc(k)}</button>`).join('')}</div>`;
    try { g = c.gaugeStudy(M.gauges.get(S.gauge), tol); } catch (e) { return head + none(esc(e.message)); }
    const p = g.pctTol ?? g.pctStudy, v = c.gaugeVerdict(p), a = g.repeat ** 2, b = g.reproduce ** 2, t = g.total ** 2, F = (x) => x.toPrecision(3), who = [...g.opMeans].sort((x, y) => y[1] - x[1]);
    return `${head}<div class="notice ${v === 'Good' ? 'ok' : ''}"><b>${v}.</b> ${g.pctTol != null ? `The gauge's own scatter covers ${Math.round(g.pctTol)}% of the tolerance on ${esc(f.id)}.` : `The gauge makes up ${Math.round(g.pctStudy)}% of the spread in this study.`} Under 10% is good, over 30% is not good enough. ${v === 'Good' ? '' : b > a * .5 && who.length > 1 ? `People differ: ${esc(who[0][0])} reads ${c.fmt(who[0][1] - who.at(-1)[1], g.gauge)}${f ? u(f) : ''} higher than ${esc(who.at(-1)[0])} on the same parts. Start with how each person uses it.` : 'The same person gets different readings on the same part. Look at the gauge and the fixture.'}</div>
      <div class="summary">${stat('Of the tolerance', g.pctTol == null ? 'n/a' : Math.round(g.pctTol) + '%')}${stat('Of the study spread', Math.round(g.pctStudy) + '%')}${stat('Part groups it can tell apart', g.categories === Infinity ? 'many' : g.categories)}${stat('Parts, people, repeats', `${g.parts} × ${g.operators} × ${g.trials}`)}</div>
      ${partChart(g)}<h3>Where the spread comes from</h3>
      <div class="bar" role="img" aria-label="Share of variance: same person repeating ${Math.round(100 * a / t)}%, people differing ${Math.round(100 * b / t)}%, real part differences ${Math.round(100 * g.part ** 2 / t)}%"><span style="width:${100 * a / t}%;background:var(--bad)"></span><span style="width:${100 * b / t}%;background:var(--warn)"></span><span style="width:${100 * g.part ** 2 / t}%;background:var(--accent)"></span></div>
      <div class="legend"><span><i style="background:var(--bad)"></i>Same person, same part, again: ${Math.round(100 * a / t)}%</span><span><i style="background:var(--warn)"></i>Person to person: ${Math.round(100 * b / t)}%</span><span><i style="background:var(--accent)"></i>Real part differences: ${Math.round(100 * g.part ** 2 / t)}%</span></div>
      <p class="small muted">One sigma: repeat ${F(g.repeat)}, people ${F(g.reproduce)}, gauge together ${F(g.gauge)}, parts ${F(g.part)}. Worked out by analysis of variance${g.interactionKept ? ', with the part-by-person effect kept' : ''}.</p>`;
  },
  rejects() {
    if (!M.defects.length) return `<h2>Rejects</h2>${none('No reject log loaded.')}`;
    const q = c.pareto(M.defects, 'qty'), k = c.pareto(M.defects, 'cost'), rank = k.findIndex(x => x.defect === q[0].defect) + 1, two = k.slice(0, 2);
    return `<h2>Rejects</h2><p class="muted">The same log ranked two ways. ${rank > 1 ? `The most common reject, ${esc(q[0].defect).toLowerCase()}, is number ${rank} by cost. ` : ''}${two.length > 1 ? `${esc(two[0].defect)} and ${esc(two[1].defect).toLowerCase()} are ${Math.round(two[1].cum * 100)}% of the money.` : ''}</p><div class="two">${paretoChart('qty', 'By pieces', false)}${paretoChart('cost', 'By cost', true)}</div>
      <h3>All reasons</h3>${table(['Reason', '#Log lines', '#Pieces', '#Cost', '#Share of cost'], k.map(x => `<tr><td>${esc(x.defect)}</td><td class="num">${x.lines}</td><td class="num">${n0(x.qty)}</td><td class="num">${usd(x.cost)}</td><td class="num">${pct(x.share)}</td></tr>`))}`;
  },
  data() {
    return `<h2>Data</h2><p class="muted">${S.isSample ? 'You are looking at a made-up machine shop. Load a CSV or Excel file below to use your own readings. The first one you load clears the sample.' : 'You are looking at your own files. They stay in this browser tab and are gone when you close it.'}</p>
      ${table(['File', '#Rows', 'Columns (required ones in bold)', ''], Object.entries(c.FILES).map(([k, f]) => `<tr><td><b>${f.label}</b></td><td class="num">${n0((S.raw[k] || []).length)}</td><td class="small">${f.cols.map(x => f.need.includes(x) ? `<b>${x}</b>` : x).join(', ')}</td><td><span class="row" style="flex-wrap:nowrap"><button class="btn sm" data-load="${k}">Load</button><button class="btn sm" data-save="${k}">Download</button></span></td></tr>`))}
      <p class="small muted">Measurements take one reading per row. Rows with the same feature and sample number form one sample.</p>
      ${S.isSample ? '' : '<div class="row"><button class="btn" id="sample">Back to the sample</button></div>'}<input type="file" id="filepick" accept=".csv,.txt,.tsv,.xlsx" hidden>`;
  },
};
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); };
function render() { document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab)); view.innerHTML = SCREENS[S.tab](); }
const go = (t) => { S.tab = t; render(); scrollTo(0, 0); }, redo = () => { compute(); render(); };
$('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
view.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.go) go(d.go);
  else if (d.id) { S.id = d.id; render(); }
  else if (d.gauge) { S.gauge = d.gauge; render(); }
  else if (d.open) { S.id = d.open; const r = R.get(d.open); if (r.step === 'Fix the gauge first') S.gauge = r.f.gauge; go(r.step === 'Fix the gauge first' ? 'gauge' : r.steady ? 'fit' : 'chart'); }
  else if (d.save) { const f = c.FILES[d.save], a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + c.toCsv(f.cols, (S.raw[d.save] || []).map(r => f.cols.map(k => r[k])))], { type: 'text/csv' })); a.download = d.save + '.csv'; a.click(); }
  else if (d.load) { const fp = $('#filepick'); fp.value = ''; fp.onchange = async () => {
    const f = fp.files[0]; if (!f) return; let x; try { x = await readTable(f); } catch (err) { return toast(err.message); }
    const need = c.FILES[d.load].need.filter(k => !x.head.map(h => h.toLowerCase()).includes(k)); if (need.length) return toast(`Missing column${need.length > 1 ? 's' : ''} ${need.join(', ')}`);
    const rows = x.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase().trim().replace(/\W+/g, '_'), v])));
    if (S.isSample) { S.raw = {}; S.isSample = false; }
    S.raw = { ...S.raw, [d.load]: rows }; redo(); toast(`${c.FILES[d.load].label}: ${rows.length} rows loaded`); }; fp.click(); }
  else if (t.id === 'sample') { S.raw = sample; S.isSample = true; redo(); }
  else if (t.id === 'copy') { const text = [...R.values()].filter(r => !r.why).map(r => `${r.f.id}${r.f.part ? ` (${r.f.part})` : ''}: ${r.step}. ${r.text}`).join('\n'); try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Your browser blocked copying'); } }
});
view.addEventListener('change', e => { const t = e.target; if (t.id === 'baseline') { S.baseline = Math.max(0, Math.round(+t.value) || 0); redo(); } else if (t.id === 'goal') { S.goal = +t.value || 1.33; redo(); } else if (t.id === 'extra') { S.extra = t.checked; redo(); } });
let tip; document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip?.remove(); tip = null; return; } if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip); } tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 12, innerWidth - 290) + 'px'; tip.style.top = e.clientY + 14 + 'px'; });
compute(); render();
