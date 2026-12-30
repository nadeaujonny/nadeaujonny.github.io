import * as c from './core.js';
import sample from './sample.js';
import { readTable } from './table.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), dlg = $('#dlg');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const n0 = (x) => Math.round(x).toLocaleString('en-US');
const usd = (x) => '$' + n0(x);
const pct = (x) => x == null ? 'n/a' : Math.round(x * 100) + '%';
const dt = (d) => d == null ? '' : new Date(d * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }) + (new Date(d * 864e5).getUTCFullYear() !== new Date(S.asOf * 864e5).getUTCFullYear() ? ` ${new Date(d * 864e5).getUTCFullYear()}` : '');
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

const S = { raw: sample, isSample: true, asOf: c.day(sample.asOf), tab: 'today', override: {}, moved: {}, q: '', filter: '', sort: {}, notes: '', opt: { tolerance: 7, slip: 7 } };
let M, plan, base, now, score, lev, cap;

function compute() {
  M = c.build(S.raw);
  plan = c.mrp(M, S.asOf, S.opt);
  base = c.clearToBuild(M, S.asOf, S.opt);
  now = Object.keys(S.override).length ? c.clearToBuild(M, S.asOf, { ...S.opt, override: S.override }) : base;
  lev = null; // worked out when the Today screen needs it
  cap = c.capacity(M, now, plan.planned, S.asOf);
  score = c.scorecard(M, S.asOf);
}
const late = (r) => { const l = r.ships.filter(s => s.late); return { n: l.length, value: l.reduce((a, s) => a + s.value, 0), days: l.reduce((a, s) => a + s.late, 0) }; };
const partBtn = (id) => `<button class="link" data-part="${esc(id)}">${esc(id)}</button>`;
const desc = (id) => esc(M.parts.get(id)?.desc);
const srcName = (s) => !s ? '' : s.kind === 'NONE' ? 'No order placed' : `${s.kind} ${esc(s.id)}`;

/** Sortable table. cols: [label, cell(row) -> html, sort value(row), 'num'?] */
function table(key, cols, rows, empty = 'Nothing here.') {
  if (!rows.length) return `<div class="table-wrap"><p class="empty">${empty}</p></div>`;
  const s = S.sort[key];
  if (s) { const f = cols[s.i][2]; rows = [...rows].sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * s.dir; }); }
  return `<div class="table-wrap"><table><thead><tr>${cols.map((h, i) => `<th scope="col" class="${h[3] || ''}"${s?.i === i ? ` aria-sort="${s.dir > 0 ? 'ascending' : 'descending'}"` : ''}>${!h[0] ? '<span class="sr-only">Action</span>' : h[2] ? `<button class="link" style="color:inherit;text-decoration:none" data-sort="${key}:${i}">${h[0]}${s?.i === i ? (s.dir > 0 ? ' ▲' : ' ▼') : ''}</button>` : h[0]}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${cols.map(h => `<td class="${h[3] || ''}">${h[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const search = (ph) => `<input type="search" id="q" value="${esc(S.q)}" placeholder="${ph}" aria-label="${ph}">`;
const hit = (...f) => !S.q || f.join(' ').toLowerCase().includes(S.q.toLowerCase());
const lateChip = (d) => d ? `<span class="chip bad">${days(d)} late</span>` : '<span class="chip good">On time</span>';

function whatIfBar() {
  const k = Object.entries(S.override);
  if (!k.length) return '';
  const a = late(base), b = late(now);
  return `<div class="notice" role="status"><b>What-if is on:</b> ${Object.entries(S.moved).map(([id, d]) => `${esc(id)} lands by ${dt(d)}`).join(', ')}. Late customer orders go from ${a.n} (${usd(a.value)}, ${n0(a.days)} days in total) to <b>${b.n} (${usd(b.value)}, ${n0(b.days)} days)</b>. <button class="btn sm" id="clear-if">Turn off</button></div>`;
}

const SCREENS = {
  today() {
    lev ??= c.leverage(M, S.asOf, { ...S.opt, override: S.override });
    const l = late(now), past = M.pos.filter(p => (p.promise ?? p.due) < S.asOf), place = plan.planned.filter(p => !p.make && p.release <= S.asOf + 7);
    const ours = now.blockers.filter(b => b.src.kind !== 'PO');
    const ready = now.wos.filter(w => w.ready).length, exp = plan.actions.filter(a => a.type === 'Expedite');
    const kpi = (tab, label, v, sub) => `<div class="card kpi"><button data-go="${tab}"><div class="label">${label}</div><div class="value">${v}</div><div class="sub">${sub}</div></button></div>`;
    return `<h2>${new Date(S.asOf * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2>
      <div class="cards">
        ${kpi('ship', 'Customer orders at risk', l.n, `${usd(l.value)} of ${usd(now.ships.reduce((a, s) => a + s.value, 0))} open`)}
        ${kpi('build', 'Work orders clear to build', `${ready} / ${now.wos.length}`, 'all material here by start date')}
        ${kpi('move', 'Orders to expedite', exp.length, 'needed before they land')}
        ${kpi('suppliers', 'PO lines past due', past.length, `of ${M.pos.length} open lines`)}
        ${kpi('buy', 'Buys to place this week', place.length, usd(place.reduce((a, p) => a + p.qty * M.parts.get(p.part).cost, 0)))}
      </div>
      <h3>Parts worth chasing first</h3>
      <p class="muted small">For each part that is holding a work order, the whole plan is rerun as if its open purchase lines landed today. That shows what a phone call could be worth, not just how late the line is.</p>
      ${table('block', [
        ['Part', b => `${partBtn(b.part)}<br><span class="small muted">${desc(b.part)}</span>`, b => b.part],
        ['Supplier', b => `${esc(b.lines[0].supplier)}<br><span class="small muted">PO ${b.lines.slice(0, 3).map(p => esc(p.id)).join(', ')}${b.lines.length > 3 ? ` and ${b.lines.length - 3} more` : ''}</span>`, b => b.lines[0].supplier],
        ['Revenue back on time', b => `<b>${usd(b.freed)}</b>`, b => b.freed, 'num'],
        ['Late days saved', b => n0(b.days), b => b.days, 'num'],
        ['Orders helped', b => b.helped.map(o => `${esc(o.id)} <span class="small muted">${days(o.days)} sooner${o.now ? '' : ', on time'}</span>`).join('<br>')],
        ['What if it lands by', b => `<input type="date" data-if="${esc(b.part)}" value="${c.iso(Math.min(...b.lines.map(p => S.override[p.id] ?? c.expected(p, S.asOf, S.opt.slip))))}" aria-label="Try another arrival date for ${esc(b.part)}">`],
      ], lev.rows, 'No single part would get a customer order out sooner.')}
      ${ours.length ? `<h3>Late because of our own schedule</h3><p class="muted small">No supplier can fix these: the work order is due after the customer needs it, or nothing was ordered.</p>
      ${table('ours', [['Cause', b => b.src.kind === 'NONE' ? '<b>Never ordered</b>' : `<b>WO ${esc(b.src.id)}</b> due ${dt(b.src.due)}`, b => b.src.id], ['Part', b => `${partBtn(b.src.part)} <span class="small muted">${desc(b.src.part)}</span>`, b => b.src.part],
        ['Revenue late', b => usd(b.value), b => b.value, 'num'], ['Customer orders', b => b.orders.map(o => `${esc(o.order.id)} <span class="small muted">${days(o.late)}</span>`).join(', ')]], ours)}` : ''}`;
  },
  buy() {
    const rows = plan.planned.filter(p => (S.filter === 'make' ? p.make : S.filter === 'all' ? true : !p.make) && hit(p.part, M.parts.get(p.part).desc, M.parts.get(p.part).supplier));
    return `<h2>Orders to place</h2><p class="muted">New orders the plan needs after using every open one, sized by minimum and multiple. A release date in the past means the normal lead time no longer fits.</p>
      <div class="row" style="margin-bottom:10px">${search('Search part or supplier')}<select id="filter" aria-label="Order type"><option value="">Purchased parts</option><option value="make"${S.filter === 'make' ? ' selected' : ''}>Work orders</option><option value="all"${S.filter === 'all' ? ' selected' : ''}>Both</option></select><span class="spacer"></span><button class="btn" data-csv="buy">Download CSV</button></div>
      ${table('buy', [
        ['Release by', p => `${dt(p.release)}${p.release < S.asOf ? ` <span class="chip bad">${days(S.asOf - p.release)} behind</span>` : p.release <= S.asOf + 7 ? ' <span class="chip warn">this week</span>' : ''}`, p => p.release],
        ['Part', p => `${partBtn(p.part)} <span class="small muted">${desc(p.part)}</span>`, p => p.part, 'wrapcell'],
        ['Supplier', p => p.make ? 'Make' : esc(M.parts.get(p.part).supplier), p => M.parts.get(p.part).supplier],
        ['Qty', p => n0(p.qty), p => p.qty, 'num'], ['Value', p => usd(p.qty * M.parts.get(p.part).cost), p => p.qty * M.parts.get(p.part).cost, 'num'],
        ['Needed', p => dt(p.need), p => p.need], ['For', p => esc(p.why) + (p.stockout ? '' : ' <span class="chip mute">safety stock</span>')],
      ], S.sort.buy ? rows : [...rows].sort((a, b) => a.release - b.release))}`;
  },
  move() {
    const tone = { 'Expedite': 'bad', 'Watch': 'warn', 'Push out': 'info', 'Cancel or hold': 'mute' }, rank = { 'Expedite': 0, 'Watch': 1, 'Push out': 2, 'Cancel or hold': 3 };
    const rows = plan.actions.filter(a => (!S.filter || a.type === S.filter) && hit(a.part, M.parts.get(a.part).desc, a.order.id, a.order.supplier));
    return `<h2>Orders to move</h2><p class="muted">Open purchase and work orders whose dates no longer match the need. Expedite: the part runs out first. Watch: it only dips into safety stock.</p>
      <div class="row" style="margin-bottom:10px">${search('Search part, order or supplier')}<select id="filter" aria-label="Message type"><option value="">All messages (${plan.actions.length})</option>${Object.keys(tone).map(t => `<option${S.filter === t ? ' selected' : ''} value="${t}">${t} (${plan.actions.filter(a => a.type === t).length})</option>`).join('')}</select><span class="spacer"></span><button class="btn" data-csv="move">Download CSV</button></div>
      ${table('move', [
        ['Message', a => `<span class="chip ${tone[a.type]}">${a.type}</span>`, a => rank[a.type]],
        ['Order', a => `${a.order.kind} ${esc(a.order.id)}<br><span class="small muted">${esc(a.order.supplier || 'Our shop')}</span>`, a => a.order.id],
        ['Part', a => `${partBtn(a.part)} <span class="small muted">${desc(a.part)}</span>`, a => a.part, 'wrapcell'], ['Qty', a => n0(a.order.qty), a => a.order.qty, 'num'],
        ['Lands', a => dt(a.from), a => a.from], ['Needed', a => a.to == null ? 'Not needed' : dt(a.to), a => a.to ?? 1e9], ['Gap', a => a.days ? days(a.days) : '', a => a.days, 'num'], ['First need', a => esc(a.why)],
      ], S.sort.move ? rows : [...rows].sort((a, b) => rank[a.type] - rank[b.type] || a.to - b.to))}`;
  },
  build() {
    const rows = now.wos.filter(w => (S.filter === 'held' ? !w.ready : S.filter === 'ready' ? w.ready : true) && hit(w.wo.id, w.wo.part, M.parts.get(w.wo.part).desc, ...w.holds.map(h => h.part)));
    return `<h2>Clear to build</h2><p class="muted">Stock and incoming orders are handed out to work orders by start date. A work order is clear when everything on its list is here by the day it should start.</p>
      <div class="row" style="margin-bottom:10px">${search('Search work order or part')}<select id="filter" aria-label="Status"><option value="">All work orders</option><option value="held"${S.filter === 'held' ? ' selected' : ''}>Held for material</option><option value="ready"${S.filter === 'ready' ? ' selected' : ''}>Clear to build</option></select><span class="spacer"></span><button class="btn" data-csv="build">Download CSV</button></div>
      ${table('build', [
        ['Work order', w => `WO ${esc(w.wo.id)}`, w => w.wo.id], ['Builds', w => `${partBtn(w.wo.part)} × ${n0(w.wo.qty)}<br><span class="small muted">${desc(w.wo.part)}</span>`, w => w.wo.part],
        ['Start', w => dt(w.start), w => w.start], ['Status', w => w.wo.issued ? '<span class="chip info">Kit issued</span>' : w.ready ? '<span class="chip good">Clear</span>' : `<span class="chip bad">Clear ${dt(w.clear)}</span>`, w => w.ready ? 0 : w.clear],
        ['Waiting on', w => w.holds.map(h => `${partBtn(h.part)} <span class="small muted">short ${n0(h.short)}, ${srcName(h.src)}, ${dt(h.date)}</span>`).join('<br>'), null, 'wrapcell'],
        ['Due', w => dt(w.wo.due), w => w.wo.due], ['Finish', w => `${dt(w.finish)} ${w.late ? lateChip(w.late) : ''}`, w => w.finish],
      ], rows)}`;
  },
  load() {
    if (!cap.rows.length) return `<h2>Capacity</h2><div class="table-wrap"><p class="empty">Load a work centers file on the Data tab, and add work_center and hours_each to your parts, to see weekly load.</p></div>`;
    const wk = cap.rows[0].weeks.map(w => w.start), first = cap.over[0];
    return `<h2>Capacity</h2><p class="muted">Hours of work in each week against the hours each work center has. Material can be ready and the week can still be full. Click a week to see its jobs.</p>
      ${first ? `<div class="notice"><b>${cap.over.length} overloaded week${cap.over.length === 1 ? '' : 's'}.</b> First: ${esc(first.center)}, week of ${dt(first.start)}, ${n0(first.by)} hours over.</div>` : '<div class="notice">Every week fits in the hours available.</div>'}
      <div class="table-wrap"><table class="cap"><thead><tr><th scope="col">Work center</th>${wk.map(w => `<th scope="col" class="num">${dt(w)}</th>`).join('')}</tr></thead><tbody>${cap.rows.map(r => `<tr><td><b>${esc(r.center)}</b><br><span class="small muted">${n0(r.hours)} hours a week</span></td>${r.weeks.map((w, i) => { const p = r.hours ? w.load / r.hours : w.load ? 9 : 0; return `<td class="num"><button class="capcell ${w.load - r.hours >= 0.5 ? 'over' : ''}" data-cap="${esc(r.center)}|${i}" ${w.jobs.length ? '' : 'disabled'} aria-label="${esc(r.center)}, week of ${dt(w.start)}: ${n0(w.load)} of ${n0(r.hours)} hours"><b>${n0(w.load)}</b><span class="bar"><i style="width:${Math.min(100, p * 100 * (w.load ? w.open / w.load : 0)).toFixed(0)}%"></i><i class="pl" style="width:${Math.min(100, p * 100 * (w.load ? w.planned / w.load : 0)).toFixed(0)}%"></i></span><span class="small">${Math.round(p * 100)}%</span></button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="small muted">Solid: open work orders, on the dates they can really run. Light: planned orders not released yet. Red: more work than hours. Hours are spread evenly over the weekdays from start to finish.</p>`;
  },
  ship() {
    const rows = now.ships.filter(s => (S.filter === 'late' ? s.late : true) && hit(s.order.id, s.order.customer, s.order.part));
    return `<h2>Customer orders</h2><p class="muted">The earliest each order can ship with the dates on file today.</p>
      <div class="row" style="margin-bottom:10px">${search('Search order, customer or part')}<select id="filter" aria-label="Status"><option value="">All orders</option><option value="late"${S.filter === 'late' ? ' selected' : ''}>Late only</option></select><span class="spacer"></span><button class="btn" data-csv="ship">Download CSV</button></div>
      ${table('ship', [
        ['Order', s => esc(s.order.id), s => s.order.id], ['Customer', s => esc(s.order.customer), s => s.order.customer], ['Part', s => `${partBtn(s.order.part)} × ${n0(s.order.qty)}`, s => s.order.part],
        ['Value', s => usd(s.value), s => s.value, 'num'], ['Due', s => dt(s.order.due), s => s.order.due], ['Can ship', s => dt(s.ship), s => s.ship], ['Status', s => lateChip(s.late), s => s.late],
        ['Root cause', s => s.root ? `${srcName(s.root)} <span class="small muted">${esc(s.root.part)}</span>` : ''],
      ], rows)}`;
  },
  parts() {
    const rows = [...M.parts.values()].filter(p => hit(p.id, p.desc, p.supplier));
    return `<h2>Parts</h2><p class="muted">Pick a part to see its projected balance and everything that uses it.</p><div class="row" style="margin-bottom:10px">${search('Search part, description or supplier')}</div>
      ${table('parts', [['Part', p => partBtn(p.id), p => p.id], ['Description', p => esc(p.desc), p => p.desc], ['Source', p => p.make ? 'Make' : esc(p.supplier), p => p.supplier], ['Lead time', p => days(p.lead), p => p.lead, 'num'],
        ['On hand', p => n0(p.onHand), p => p.onHand, 'num'], ['Safety', p => n0(p.safety), p => p.safety, 'num'], ['On order', p => n0(plan.detail.get(p.id).open.reduce((a, o) => a + o.s.qty, 0)), p => plan.detail.get(p.id).open.reduce((a, o) => a + o.s.qty, 0), 'num'],
        ['Demand', p => n0(plan.detail.get(p.id).gross.reduce((a, g) => a + g.qty, 0)), p => plan.detail.get(p.id).gross.reduce((a, g) => a + g.qty, 0), 'num']], rows)}`;
  },
  suppliers() {
    return `<h2>Suppliers</h2><p class="muted">Last 12 months of receipts. On time means received on or before the due date. Pick a supplier's chase list to get an email asking for dates.</p>
      ${table('sup', [['Supplier', s => esc(s.supplier), s => s.supplier], ['Receipts', s => n0(s.lines), s => s.lines, 'num'],
        ['On time', s => `<span class="chip ${s.otd == null ? 'mute' : s.otd >= .9 ? 'good' : s.otd >= .75 ? 'warn' : 'bad'}">${pct(s.otd)}</span>`, s => s.otd ?? -1, 'num'], ['Days late when late', s => s.avgLate ? s.avgLate.toFixed(1) : '', s => s.avgLate, 'num'],
        ['Rejected', s => s.rejectRate == null ? 'n/a' : (s.rejectRate * 100).toFixed(1) + '%', s => s.rejectRate ?? -1, 'num'], ['Open lines', s => n0(s.openLines), s => s.openLines, 'num'], ['Open value', s => usd(s.openValue), s => s.openValue, 'num'],
        ['Past due', s => s.pastDue || '', s => s.pastDue, 'num'], ['No date confirmed', s => s.unconfirmed || '', s => s.unconfirmed, 'num'],
        ['', s => { const k = c.chaseList(M, plan, S.asOf, s.supplier).length; return k ? `<button class="btn sm" data-chase="${esc(s.supplier)}">Chase ${k}</button>` : ''; }]],
        S.sort.sup ? score : [...score].sort((a, b) => (a.otd ?? 2) - (b.otd ?? 2)))}`;
  },
  data() {
    return `<h2>Data</h2>${M.problems.length ? `<div class="notice"><b>${M.problems.length} ${M.problems.length === 1 ? 'row needs' : 'rows need'} a look:</b><ul>${M.problems.slice(0, 30).map(p => `<li>${esc(p)}</li>`).join('')}</ul>${M.problems.length > 30 ? 'Only the first 30 are shown.' : ''}</div>` : ''}
      <p class="muted">${S.isSample ? 'You are looking at the sample company. Load a CSV or Excel file below to replace that file with yours. Start with Parts and Bill of materials.' : 'Using your files. Reloading the page brings the sample back, because nothing is stored. Save everything to one file to keep it.'}</p>
      <div class="table-wrap"><table><thead><tr><th>File</th><th class="num">Rows</th><th>Columns (required ones in bold)</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead><tbody>
      ${Object.entries(c.FILES).map(([k, f]) => `<tr><td><b>${f.label}</b></td><td class="num">${n0((S.raw[k] || []).length)}</td><td class="small wrapcell">${f.cols.map(x => f.need.includes(x) ? `<b>${x}</b>` : x).join(', ')}</td><td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-load="${k}">Load</button><button class="btn sm" data-save="${k}">Download</button></div></td></tr>`).join('')}
      </tbody></table></div>
      <h3>Supplier date updates</h3><p class="muted small">Load a file of new dates (po, line, qty, new_date) and every screen replans. The <a href="../../ack-reader/app/">Acknowledgment Reader</a> writes this file from supplier emails.</p>
      <div class="row"><button class="btn" id="load-dates">Load date updates</button>${S.isSample ? '<button class="btn" id="try-dates">Try sample supplier replies</button>' : ''}</div>${S.notes ? `<div class="notice" style="margin-top:10px" role="status">${S.notes}</div>` : ''}
      <h3>Settings</h3><div class="grid-form panel" style="max-width:640px">
        <label class="field">Plan as of<input type="date" id="asof" value="${c.iso(S.asOf)}"></label>
        <label class="field">Ignore push-outs under (days)<input type="number" min="0" max="90" id="tolerance" value="${S.opt.tolerance}"></label>
        <label class="field">Past-due PO with no new date: assume (days)<input type="number" min="0" max="180" id="slip" value="${S.opt.slip}"></label></div>
      <div class="row" style="margin-top:12px"><button class="btn" id="save-all">Save everything to one file</button><button class="btn" id="open-all">Open a saved file</button><button class="btn" id="blank">Start with empty files</button>${S.isSample ? '' : '<button class="btn" id="sample">Back to the sample company</button>'}</div>
      <input type="file" id="filepick" accept=".csv,.txt,.tsv,.xlsx" hidden><input type="file" id="jsonpick" accept=".json" hidden>`;
  },
};

/** Projected stock for one part: solid with today's dates, dashed if nothing else arrives. */
function balanceChart(p) {
  const d = plan.detail.get(p.id), ev = [];
  for (const g of d.gross) ev.push({ date: g.date, q: -g.qty, t: `${n0(g.qty)} needed: ${g.src}` });
  for (const o of d.open) ev.push({ date: o.date, q: o.s.qty, t: `${n0(o.s.qty)} arrives: ${o.s.kind} ${o.s.id}` });
  if (!ev.length) return '<p class="muted">No demand and nothing on order.</p>';
  ev.sort((a, b) => a.date - b.date || b.q - a.q);
  const pts = [{ date: S.asOf, bal: p.onHand, t: `On hand ${n0(p.onHand)}` }];
  for (const e of ev) pts.push({ date: e.date, bal: pts.at(-1).bal + e.q, t: e.t });
  const x1 = Math.max(pts.at(-1).date, S.asOf + 14), lo = Math.min(0, ...pts.map(q => q.bal)), hi = Math.max(1, p.safety, ...pts.map(q => q.bal));
  const W = 560, H = 210, L = 44, B = 24, X = (v) => L + (v - S.asOf) / (x1 - S.asOf) * (W - L - 12), Y = (v) => 10 + (hi - v) / (hi - lo) * (H - B - 14);
  let path = `M${X(S.asOf)},${Y(p.onHand)}`;
  for (let i = 1; i < pts.length; i++) path += `H${X(pts[i].date).toFixed(1)}V${Y(pts[i].bal).toFixed(1)}`;
  path += `H${X(x1)}`;
  const ticks = [lo, 0, hi].filter((v, i, a) => a.indexOf(v) === i);
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Projected balance for ${esc(p.id)}, from ${n0(p.onHand)} today to ${n0(pts.at(-1).bal)}">
    ${ticks.map(v => `<line class="axis" x1="${L}" x2="${W - 12}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${n0(v)}</text>`).join('')}
    ${p.safety ? `<line class="thr" x1="${L}" x2="${W - 12}" y1="${Y(p.safety)}" y2="${Y(p.safety)}"/><text x="${W - 12}" y="${Y(p.safety) - 4}" text-anchor="end">safety ${n0(p.safety)}</text>` : ''}
    <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2"/>
    ${pts.map(q => `<circle cx="${X(q.date)}" cy="${Y(q.bal)}" r="${q.bal < 0 ? 4 : 3}" fill="${q.bal < 0 ? 'var(--bad)' : 'var(--accent)'}"/><circle cx="${X(q.date)}" cy="${Y(q.bal)}" r="10" fill="transparent" data-tip="${dt(q.date)}: ${esc(q.t)}. Balance ${n0(q.bal)}"/>`).join('')}
    <text x="${L}" y="${H - 6}">${dt(S.asOf)}</text><text x="${W - 12}" y="${H - 6}" text-anchor="end">${dt(x1)}</text></svg></div>
    <p class="small muted">Balance if orders land on their current dates and no new orders are placed. Red points are shortages.</p>`;
}
function openDialog(title, body, foot = '') {
  dlg.innerHTML = `<div class="dh"><h3 id="dlg-title">${title}</h3><button class="btn icon" data-close aria-label="Close">✕</button></div><div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
  if (!dlg.open) dlg.showModal();
}
function partDialog(id) {
  const p = M.parts.get(id), d = plan.detail.get(id), msg = plan.actions.filter(a => a.part === id), pl = plan.planned.filter(x => x.part === id);
  const usedIn = [...M.bom].filter(([, k]) => k.some(x => x.part === id)).map(([k]) => k);
  const list = (rows, f) => rows.length ? `<ul class="small">${rows.slice(0, 12).map(r => `<li>${f(r)}</li>`).join('')}${rows.length > 12 ? `<li>and ${rows.length - 12} more</li>` : ''}</ul>` : '<p class="small muted">None</p>';
  openDialog(`${esc(id)} ${esc(p.desc)}`, `<div class="summary">${[['On hand', n0(p.onHand)], ['Safety stock', n0(p.safety)], ['Lead time', days(p.lead)], ['Order size', `min ${n0(p.min || 1)}${p.mult ? `, by ${n0(p.mult)}` : ''}`], ['Source', p.make ? 'Make' : esc(p.supplier)]].map(([l, v]) => `<div class="s"><div class="l">${l}</div><div class="v" style="font-size:15px">${v}</div></div>`).join('')}</div>
    ${balanceChart(p)}
    <div class="two"><div><h3>Open orders</h3>${list(d.open, o => `${o.s.kind} ${esc(o.s.id)}: ${n0(o.s.qty)} on ${dt(o.date)}${o.s.kind === 'PO' && o.s.promise == null ? ' (not confirmed)' : ''}`)}<h3>Messages</h3>${list(msg, a => `<b>${a.type}</b> ${a.order.kind} ${esc(a.order.id)}${a.to != null ? ` to ${dt(a.to)}` : ''}`)}</div>
    <div><h3>New orders needed</h3>${list(pl, x => `${n0(x.qty)} by ${dt(x.need)}, release ${dt(x.release)}`)}<h3>${p.make ? 'Made from' : 'Used in'}</h3>${p.make ? list(M.bom.get(id) || [], k => `${partBtn(k.part)} × ${k.qty} <span class="muted">${desc(k.part)}</span>`) : list(usedIn, k => `${partBtn(k)} <span class="muted">${desc(k)}</span>`)}</div></div>`);
}
function capDialog(key) {
  const [center, i] = key.split('|'), r = cap.rows.find(x => x.center === center), w = r.weeks[i], room = r.weeks.map(x => r.hours - x.load);
  const jobs = [...w.jobs].sort((x, y) => y.due - x.due), over = w.load - r.hours, open = room.map((h, k) => [h, k]).filter(([h, k]) => h > 0 && k !== +i).sort((x, y) => Math.abs(x[1] - i) - Math.abs(y[1] - i))[0];
  openDialog(`${esc(center)}, week of ${dt(w.start)}`, `<p>${n0(w.load)} hours of work, ${n0(r.hours)} available.${over > 0 ? ` <b>${n0(over)} hours over.</b>${open ? ` The nearest week with room is ${dt(r.weeks[open[1]].start)}, with ${n0(open[0])} hours free.` : ''} Jobs due latest are listed first, because they are the easiest to move.` : ''}</p>
    <div class="table-wrap"><table><thead><tr><th>Job</th><th>Part</th><th class="num">Hours this week</th><th>Due</th></tr></thead><tbody>${jobs.map(j => `<tr><td>${esc(j.id)}</td><td>${partBtn(j.part)} <span class="small muted">${desc(j.part)}</span></td><td class="num">${j.hours.toFixed(1)}</td><td>${dt(j.due)}</td></tr>`).join('')}</tbody></table></div>`);
}
function chaseDialog(name) {
  const list = c.chaseList(M, plan, S.asOf, name);
  openDialog(`Chase list: ${esc(name)}`, `<p class="muted small">${list.length} line${list.length === 1 ? '' : 's'}: past due first, then lines needed sooner, then lines with no confirmed date.</p><pre class="mail" id="mail">${esc(c.chaseEmail(M, list, name))}</pre>`, '<button class="btn primary" id="copy-mail">Copy email</button>');
}
const EXPORT = {
  buy: () => [['part', 'description', 'supplier', 'qty', 'value', 'release_by', 'needed', 'for'], plan.planned.map(p => { const x = M.parts.get(p.part); return [p.part, x.desc, p.make ? 'Make' : x.supplier, p.qty, (p.qty * x.cost).toFixed(2), c.iso(p.release), c.iso(p.need), p.why]; })],
  move: () => [['message', 'order', 'supplier', 'part', 'qty', 'lands', 'needed', 'gap_days', 'first_need'], plan.actions.map(a => [a.type, a.order.id, a.order.supplier || '', a.part, a.order.qty, c.iso(a.from), c.iso(a.to), a.days, a.why])],
  build: () => [['work_order', 'part', 'qty', 'start', 'clear', 'due', 'finish', 'days_late', 'waiting_on'], now.wos.map(w => [w.wo.id, w.wo.part, w.wo.qty, c.iso(w.start), c.iso(w.clear), c.iso(w.wo.due), c.iso(w.finish), w.late, w.holds.map(h => `${h.part} (${h.src ? h.src.id : ''})`).join('; ')])],
  ship: () => [['order', 'customer', 'part', 'qty', 'value', 'due', 'can_ship', 'days_late', 'root_cause'], now.ships.map(s => [s.order.id, s.order.customer, s.order.part, s.order.qty, s.value, c.iso(s.order.due), c.iso(s.ship), s.late, s.root ? `${s.root.id} ${s.root.part}` : ''])],
};
function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); };

function render() {
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab));
  view.innerHTML = whatIfBar() + SCREENS[S.tab]();
}
function go(tab) { S.tab = tab; S.q = ''; S.filter = ''; render(); scrollTo(0, 0); }
function update(fn) { // apply a change, and undo it if the data no longer works
  const keep = { raw: S.raw, asOf: S.asOf, isSample: S.isSample, override: S.override, moved: S.moved, opt: S.opt };
  try { fn(); compute(); render(); return true; } catch (e) { Object.assign(S, keep); compute(); render(); toast(e.message); return false; }
}
document.querySelector('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.go) go(d.go);
  else if (d.part) partDialog(d.part);
  else if (d.chase) chaseDialog(d.chase);
  else if (d.cap) capDialog(d.cap);
  else if ('close' in d) dlg.close();
  else if (d.sort) { const [k, i] = d.sort.split(':'); S.sort[k] = S.sort[k]?.i === +i ? { i: +i, dir: -S.sort[k].dir } : { i: +i, dir: 1 }; render(); $(`[data-sort="${d.sort}"]`)?.focus(); }
  else if (d.csv) { const [h, r] = EXPORT[d.csv](); download(`${{ buy: 'orders-to-place', move: 'orders-to-move', build: 'clear-to-build', ship: 'customer-orders' }[d.csv]}.csv`, c.toCsv(h, r)); }
  else if (d.save) { const f = c.FILES[d.save]; download(`${d.save}.csv`, c.toCsv(f.cols, (S.raw[d.save] || []).map(r => f.cols.map(k => r[k])))); }
  else if (d.load) pick(d.load);
  else if (t.id === 'clear-if') update(() => { S.override = {}; S.moved = {}; });
  else if (t.id === 'sample') update(() => { S.raw = sample; S.isSample = true; S.asOf = c.day(sample.asOf); S.override = {}; S.moved = {}; S.notes = ''; });
  else if (t.id === 'blank') update(() => { S.raw = Object.fromEntries(Object.keys(c.FILES).map(k => [k, []])); S.isSample = false; S.notes = ''; S.override = {}; S.moved = {}; const n = new Date(); S.asOf = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5; });
  else if (t.id === 'copy-mail') { try { await navigator.clipboard.writeText($('#mail').textContent); toast('Email copied'); } catch { getSelection().selectAllChildren($('#mail')); toast('Press Ctrl+C to copy the selected text'); } }
});
const chosen = (id, fn) => { const fp = $(id); fp.value = ''; fp.onchange = async () => { const f = fp.files[0]; if (!f) return; try { await fn(f); } catch (e) { toast(e.message); } }; fp.click(); };
const missing = (label, need, head) => { const m = need.filter(x => !head.includes(x)); if (m.length) throw new Error(`${label}: missing column${m.length > 1 ? 's' : ''} ${m.join(', ')}`); };
function pick(k) {
  chosen('#filepick', async f => {
    const { head, rows } = await readTable(f); missing(c.FILES[k].label, c.FILES[k].need, head);
    if (update(() => { S.raw = { ...S.raw, [k]: rows }; S.isSample = false; S.override = {}; S.moved = {}; S.notes = ''; })) toast(`${c.FILES[k].label}: ${rows.length} rows loaded`);
  });
}
function newDates({ head, rows }) {
  missing('Date updates', ['po', 'new_date'], head);
  const was = late(base), r = c.applyDates(S.raw, rows);
  if (!update(() => { S.raw = r.raw; S.override = {}; S.moved = {}; })) return;
  const is = late(base);
  S.notes = `<b>${r.applied} PO line${r.applied === 1 ? '' : 's'} updated.</b> Late customer orders went from ${was.n} (${usd(was.value)}, ${n0(was.days)} days) to ${is.n} (${usd(is.value)}, ${n0(is.days)} days).${r.notes.length ? `<ul>${r.notes.slice(0, 12).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
  render();
}
document.addEventListener('click', async e => {
  const id = e.target.closest('button')?.id;
  if (id === 'load-dates') chosen('#filepick', async f => newDates(await readTable(f)));
  else if (id === 'try-dates') newDates(c.parseCsv(await (await fetch('sample-updates.csv')).text()));
  else if (id === 'save-all') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'planner-workbench', asOf: c.iso(S.asOf), opt: S.opt, raw: S.raw })], { type: 'application/json' })); a.download = `plan-${c.iso(S.asOf)}.json`; a.click(); }
  else if (id === 'open-all') chosen('#jsonpick', async f => {
    let j; try { j = JSON.parse(await f.text()); } catch { j = null; }
    if (j?.app !== 'planner-workbench' || !j.raw || c.day(j.asOf) == null) throw new Error('That is not a file saved from Planner Workbench');
    if (update(() => { S.raw = Object.fromEntries(Object.keys(c.FILES).map(k => [k, Array.isArray(j.raw[k]) ? j.raw[k] : []])); S.asOf = c.day(j.asOf); for (const k of ['tolerance', 'slip']) if (Number.isFinite(j.opt?.[k])) S.opt = { ...S.opt, [k]: j.opt[k] }; S.isSample = false; S.override = {}; S.moved = {}; S.notes = ''; })) toast('Saved plan opened');
  });
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.if) { const d = c.day(t.value); if (d != null) update(() => { const part = t.dataset.if; S.moved = { ...S.moved, [part]: d }; for (const p of c.laterLines(M, part, d, S.asOf, S.opt)) S.override = { ...S.override, [p.id]: d }; }); }
  else if (t.id === 'filter') { S.filter = t.value; render(); $('#filter')?.focus(); }
  else if (t.id === 'asof') { const d = c.day(t.value); if (d != null) update(() => { S.asOf = d; S.override = {}; S.moved = {}; }); }
  else if (t.id === 'tolerance' || t.id === 'slip') update(() => { S.opt = { ...S.opt, [t.id]: Math.max(0, Math.round(+t.value) || 0) }; });
});
document.addEventListener('input', e => { if (e.target.id !== 'q') return; S.q = e.target.value; const at = e.target.selectionStart; render(); const q = $('#q'); q.focus(); q.setSelectionRange(at, at); });
let tip; document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('[data-tip]');
  if (!t) { tip?.remove(); tip = null; return; }
  if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; (dlg.open ? dlg : document.body).append(tip); }
  tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 12, innerWidth - 290) + 'px'; tip.style.top = e.clientY + 14 + 'px';
});
compute(); render();
