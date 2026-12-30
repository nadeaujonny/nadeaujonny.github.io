/* app.js - screens for the Rental Property Tracker. Data lives in this browser only. */
(function () {
  'use strict';
  const C = window.SBCommon, R = window.RentalCore, S = window.RentalSamples;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = C.escapeHTML;
  const money = (v, o) => C.fmtMoney(v, o);
  const m0 = v => C.fmtMoney(v, { decimals: 0 });
  const fmtDate = iso => C.monthLabel(iso.slice(0, 7), true).replace(' ', ` ${+iso.slice(8)}, `); // 2027-05-31 -> May 31, 2027
  const KEY = 'rental-property-tracker:v1';
  const TODAY = C.localToday();
  const sampleYear = () => { const t = C.localToday(); return t.slice(5) >= '12-20' ? +t.slice(0, 4) : +t.slice(0, 4) - 1; };
  const COLORS = ['c-a', 'c-b', 'c-c', 'c-d', 'c-e', 'c-f'];

  let data = fresh();
  let ui = { year: null, prop: '', tab: 'dash' };
  let rep = null;
  let limit = 250;

  function fresh() { return { properties: [], leases: [], txns: [], settings: { allocation: 'rent', remember: true } }; }
  function save() {
    if (!data.settings.remember) { $('#saveState').textContent = 'Not saved on this device.'; return; }
    const ok = C.store(KEY, data);
    $('#saveState').innerHTML = ok ? 'Saved in this browser only. Use <em>Back up</em> to keep a copy.' : 'Too much data to save in this browser, so nothing is kept when you close the tab. Use Back up so you don\'t lose it.';
  }
  function restore() {
    const d = C.load(KEY);
    if (d && Array.isArray(d.properties)) { data = Object.assign(fresh(), d); data.settings = Object.assign(fresh().settings, d.settings || {}); }
  }
  const prop = id => data.properties.find(p => p.id === id);
  const unitOf = id => { for (const p of data.properties) { const u = p.units.find(x => x.id === id); if (u) return { p, u }; } return null; };
  const unitLabel = id => { const r = unitOf(id); return r ? `${r.p.name} · ${r.u.name}` : ''; };

  /* ---------------- period & report ---------------- */
  function years() {
    const ys = new Set(data.txns.map(t => +t.date.slice(0, 4)));
    for (const l of data.leases) { ys.add(+l.start.slice(0, 4)); }
    ys.add(+TODAY.slice(0, 4));
    return [...ys].filter(y => y > 1990 && y < 2200).sort((a, b) => b - a);
  }
  function compute() {
    const ys = years();
    if (!ui.year || !ys.includes(ui.year)) ui.year = data.txns.length ? Math.max(...data.txns.map(t => +t.date.slice(0, 4))) : ys[0];
    const months = C.monthsBetween(ui.year + '-01', ui.year + '-12');
    rep = R.buildReport(data, { months, allocation: data.settings.allocation, propIds: ui.prop ? new Set([ui.prop]) : null, asOf: TODAY });
    // compare with the same months of last year: all 12, or January through the latest month with entries this year
    const py = ui.year - 1, propIds = ui.prop ? new Set([ui.prop]) : null;
    const pyHas = data.txns.some(t => t.date.startsWith(py + '-') && (!propIds || propIds.has(t.propId)));
    const lastThis = data.txns.filter(t => t.date.startsWith(ui.year + '-') && (!propIds || propIds.has(t.propId))).map(t => t.date.slice(5, 7)).sort().pop() || '12';
    prevThrough = lastThis;
    prev = pyHas ? R.buildReport(data, { months: C.monthsBetween(py + '-01', py + '-' + lastThis), allocation: data.settings.allocation, propIds }) : null;
    if (prev && lastThis !== '12') { const cur = R.buildReport(data, { months: C.monthsBetween(ui.year + '-01', ui.year + '-' + lastThis), allocation: data.settings.allocation, propIds }); prevCur = cur.T; } else prevCur = null;
  }
  let prev = null, prevCur = null, prevThrough = '12';
  // "up 4% on 2025" for a KPI when last year has entries; a part year is compared with the same months
  function vsPrev(key) {
    if (!prev) return '';
    const cur = (prevCur || rep.T)[key], old = prev.T[key];
    if (old == null || Math.abs(old) < 1) return '';
    const ch = (cur - old) / Math.abs(old);
    const when = prevThrough === '12' ? String(ui.year - 1) : `Jan–${C.MONTH_NAMES[+prevThrough - 1].slice(0, 3)} ${ui.year - 1}`;
    if (Math.abs(ch) < 0.005) return ` · same as ${when}`;
    return ` · ${ch > 0 ? 'up' : 'down'} ${C.fmtPct(Math.abs(ch), 0)} on ${when}`;
  }
  function rebuild() { compute(); trackUndo(); renderAll(); save(); }
  /* ---------------- undo: the last 30 changes to properties, leases, entries and settings ---------------- */
  let undoStack = [], lastSnap = null, undoing = false;
  function trackUndo() {
    const cur = JSON.stringify(data);
    // big data sets keep fewer steps, so undo never holds more than about 60 MB of copies
    const max = Math.max(3, Math.min(30, Math.floor(60e6 / Math.max(1, cur.length))));
    if (lastSnap !== null && cur !== lastSnap && !undoing) { undoStack.push(lastSnap); while (undoStack.length > max) undoStack.shift(); }
    lastSnap = cur;
    const b = $('#btnUndo'); if (b) b.disabled = !undoStack.length;
  }
  function resetUndo() { undoStack = []; lastSnap = null; }
  function undo() {
    if (!undoStack.length) return;
    data = JSON.parse(undoStack.pop());
    if (ui.prop && !prop(ui.prop)) ui.prop = '';
    if (ui.unit && !unitOf(ui.unit)) ui.unit = '';
    undoing = true; try { rebuild(); } finally { undoing = false; }
    lastSnap = JSON.stringify(data);
    $('#btnUndo').disabled = !undoStack.length;
    toast('Undid the last change.');
  }

  /* ---------------- header ---------------- */
  function renderHeader() {
    $('#year').innerHTML = years().map(y => `<option ${y === ui.year ? 'selected' : ''}>${y}</option>`).join('');
    $('#propFilter').innerHTML = '<option value="">All properties</option>' + data.properties.map(p => `<option value="${p.id}" ${p.id === ui.prop ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    $('#btnClear').disabled = !data.properties.length;
  }

  /* ---------------- dashboard ---------------- */
  function kpi(label, value, sub, cls) { return `<div class="kpi ${cls || ''}"><div class="kpi-l">${label}</div><div class="kpi-v">${value}</div>${sub ? `<div class="kpi-s">${sub}</div>` : ''}</div>`; }
  function renderDash() {
    const empty = !data.properties.length;
    $('#welcome').hidden = !empty;
    $('#alertsCard').hidden = empty;
    if (empty) { $('#kpis').innerHTML = ''; $('#chCash').innerHTML = ''; $('#chSplit').innerHTML = ''; $('#propTable').innerHTML = ''; return; }
    const T = rep.T;
    const opEx = C.round2(T.expense - T.interest);
    $('#kpis').innerHTML =
      kpi('Income', m0(T.income), `${rep.units.length} units${vsPrev('income')}`) +
      kpi('Operating expenses', m0(opEx), T.income ? C.fmtPct(opEx / T.income, 0) + ' of income' : '') +
      kpi('NOI', m0(T.noi), (T.dscr != null ? `covers the mortgage ${T.dscr.toFixed(2)}×` : '') + vsPrev('noi')) +
      kpi('Cash flow', m0(T.cashFlow), `after ${m0(T.debtService + T.escrow - T.escrowPaid)} mortgage${T.capital ? ' and ' + m0(T.capital) + ' improvements' : ''}`, T.cashFlow >= 0 ? 'good' : 'bad') +
      kpi('Occupancy', C.fmtPct(T.occupancy), T.vacancyLoss >= 1 ? `about ${m0(T.vacancyLoss)} of rent lost to vacancy` : 'of unit-days leased') +
      kpi('Rent collected', T.collection == null ? '–' : C.fmtPct(T.collection), T.owed ? `${m0(T.owed)} unpaid` : 'nothing unpaid', T.owed ? 'warn' : '');
    // alerts
    const alerts = [];
    const fees = new Map(R.lateFeeCandidates(data, rep.months, TODAY).map(c => [c.unitId + '|' + c.month, c]));
    const feeLink = c => `<a href="#" data-latefee="${c.unitId}|${c.month}|${c.fee}">Record the ${m0(c.fee)} late fee as paid</a>`;
    for (const u of rep.units) u.status.forEach((s, i) => {
      const mk = rep.months[i];
      if ((s === 'unpaid' || s === 'partial') && mk + '-05' <= TODAY) {
        const c = fees.get(u.id + '|' + mk); if (c) fees.delete(u.id + '|' + mk);
        alerts.push({ cls: 'warn', html: `${esc(u.propName)} · ${esc(u.name)}: ${s === 'partial' ? 'partly paid' : 'no rent recorded'} for ${C.monthLabel(mk, true)} (${m0(u.expected[i] - (u.applied || u.collected)[i])} short)${c ? `, past the lease's grace period` : ''}. <a href="#" data-cell="${u.id}|${mk}">Open</a>${c ? ' · ' + feeLink(c) : ''}` });
      }
    });
    // units empty today: each empty month costs a month's rent
    for (const v of R.vacantUnits(data, TODAY, ui.prop ? new Set([ui.prop]) : null)) {
      alerts.push({ cls: v.next ? 'info' : 'warn', html: `${esc(v.propName)} · ${esc(v.unit)} is empty${v.since ? ` since ${fmtDate(v.since)} (${v.days} day${v.days === 1 ? '' : 's'})` : ''}${v.next ? `; the next lease starts ${fmtDate(v.next)}.` : `, with no lease signed yet${v.rent ? ` (about ${m0(v.rent)} of rent a month)` : ''}.`}` });
    }
    const soon = C.addDays(TODAY, 60);
    for (const l of data.leases) if (l.end && l.end >= TODAY && l.end <= soon && (!ui.prop || (unitOf(l.unitId) || {}).p?.id === ui.prop)) {
      const next = data.leases.some(x => x.unitId === l.unitId && x.start > l.end);
      if (!next) alerts.push({ cls: 'info', html: `Lease for ${esc(l.tenant || 'tenant')} (${esc(unitLabel(l.unitId))}) ends ${fmtDate(l.end)}.` });
    }
    for (const c of fees.values()) {
      const r = unitOf(c.unitId); if (!r || (ui.prop && r.p.id !== ui.prop)) continue;
      alerts.push({ cls: 'info', html: `${esc(r.p.name)} · ${esc(r.u.name)}: ${C.monthLabel(c.month, true)} rent wasn't fully recorded by ${c.deadline}, so the lease's ${m0(c.fee)} late fee may apply. ${feeLink(c)}` });
    }
    for (const msg of R.leaseProblems(data.leases, data.properties.flatMap(p => p.units))) alerts.push({ cls: 'warn', html: esc(msg) + ' <a href="#" data-go="setup">Fix</a>' });
    if (rep.T.unassignedRent) alerts.push({ cls: 'info', html: `${m0(rep.T.unassignedRent)} of rent in ${ui.year} isn't linked to a unit, so it can't count toward a unit's rent roll.` });
    if (!data.leases.length) alerts.push({ cls: 'info', html: 'Add leases on <a href="#" data-go="setup">Properties &amp; leases</a> to see expected rent, occupancy and unpaid rent.' });
    const shown = alerts.slice(0, 12);
    $('#alerts').innerHTML = shown.length ? shown.map(a => `<li class="${a.cls}">${a.html}</li>`).join('') + (alerts.length > 12 ? `<li class="muted">and ${alerts.length - 12} more on the rent roll</li>` : '') : '<li class="ok">Nothing needs attention.</li>';
    wireLinks($('#alerts'));
    $('#alerts').querySelectorAll('[data-latefee]').forEach(a => a.onclick = e => {
      e.preventDefault();
      const [unitId, mk, fee] = a.dataset.latefee.split('|'); const r = unitOf(unitId);
      if (!r || !confirm(`Record a ${money(+fee)} late fee for ${r.p.name} · ${r.u.name}, ${C.monthLabel(mk, true)}? Only record it once the tenant has paid it.`)) return;
      data.txns.push({ id: C.uid(), date: TODAY.slice(0, 7) === mk ? TODAY : mk + '-' + C.pad(Math.min(15, C.daysInMonth(mk))), propId: r.p.id, unitId, cat: 'late_fee', amount: +fee, memo: 'Late fee ' + C.monthLabel(mk, true) });
      sortTx(); rebuild(); toast('Late fee recorded.');
    });
    // charts
    const labels = rep.months.map(m => C.monthLabel(m));
    C.barChart($('#chCash'), {
      labels, stacked: true, aria: 'Monthly cash flow by property',
      bars: rep.props.map((p, i) => ({ name: p.name, values: p.cashFlow, cls: COLORS[i % COLORS.length] })),
      line: rep.props.length > 1 ? { name: 'Total', values: rep.tot.cashFlow, cls: 'c-net' } : null,
      tipTitle: i => C.monthLabel(rep.months[i], true)
    });
    const cats = {};
    for (const p of rep.props) for (const id in p.byCat) { const c = R.CAT.get(id); if (c.kind === 'expense' && !c.noncash) cats[c.name] = (cats[c.name] || 0) + p.byCat[id].reduce((s, x) => s + x, 0); }
    const split = Object.entries(cats).map(([label, value]) => ({ label, value, cls: label === 'Mortgage interest' ? 'c-cogs' : 'c-out' }));
    if (T.principal) split.push({ label: 'Mortgage principal', value: T.principal, cls: 'c-cogs' });
    if (T.capital) split.push({ label: 'Improvements', value: T.capital, cls: 'c-unc' });
    if (T.cashFlow > 0) split.push({ label: 'Left over (cash flow)', value: T.cashFlow, cls: 'c-in' });
    C.hbarChart($('#chSplit'), split.sort((a, b) => b.value - a.value).slice(0, 12));
    // property table
    const rows = rep.props.map(p => {
      const us = rep.units.filter(u => u.propId === p.id);
      const td = us.reduce((s, u) => s + u.T.totalDays, 0), occ = td ? us.reduce((s, u) => s + u.T.occDays, 0) / td : null;
      return `<tr><td class="sticky">${esc(p.name)}</td><td class="num">${p.unitCount}</td><td class="num">${m0(p.T.income)}</td><td class="num">${m0(p.T.expense - p.T.interest)}</td><td class="num b">${m0(p.T.noi)}</td><td class="num">${m0(p.T.interest + p.T.principal + p.T.escrow - p.T.escrowPaid)}</td><td class="num">${m0(p.T.capital)}</td><td class="num b ${p.T.cashFlow < 0 ? 'neg' : ''}">${m0(p.T.cashFlow)}</td><td class="num">${C.fmtPct(occ)}</td></tr>`;
    });
    const T2 = rep.T;
    const showInv = rep.props.some(p => +(prop(p.id) || {}).value > 0 || +(prop(p.id) || {}).invested > 0);
    if (showInv) rep.props.forEach((p, i) => {
      const P = prop(p.id), cap = +P.value > 0 ? C.fmtPct(p.T.noi / P.value) : '–', coc = +P.invested > 0 ? C.fmtPct(p.T.cashFlow / P.invested) : '–';
      rows[i] = rows[i].replace('</tr>', `<td class="num">${cap}</td><td class="num">${coc}</td></tr>`);
    });
    if (rep.props.length > 1) rows.push(`<tr class="grand"><td class="sticky">All properties</td><td class="num">${rep.units.length}</td><td class="num">${m0(T2.income)}</td><td class="num">${m0(T2.expense - T2.interest)}</td><td class="num">${m0(T2.noi)}</td><td class="num">${m0(T2.debtService + T2.escrow - T2.escrowPaid)}</td><td class="num">${m0(T2.capital)}</td><td class="num">${m0(T2.cashFlow)}</td><td class="num">${C.fmtPct(T2.occupancy)}</td>${showInv ? (() => { const ps = rep.props.map(p => prop(p.id)); const V = ps.reduce((a, P) => a + (+P.value || 0), 0), I = ps.reduce((a, P) => a + (+P.invested || 0), 0); const allV = ps.every(P => +P.value > 0), allI = ps.every(P => +P.invested > 0); return `<td class="num">${allV ? C.fmtPct(T2.noi / V) : '–'}</td><td class="num">${allI ? C.fmtPct(T2.cashFlow / I) : '–'}</td>`; })() : ''}</tr>`);
    $('#propTable').innerHTML = `<thead><tr><th class="sticky">Property</th><th class="num">Units</th><th class="num">Income</th><th class="num">Operating exp.</th><th class="num">NOI</th><th class="num">Mortgage</th><th class="num">Improvements</th><th class="num">Cash flow</th><th class="num">Occupancy</th>${showInv ? '<th class="num" title="NOI divided by the property value you entered">Cap rate</th><th class="num" title="Cash flow divided by the cash you put in">Cash-on-cash</th>' : ''}</tr></thead><tbody>${rows.join('')}</tbody>`;
    renderForecast();
    renderYears();
  }

  // the 12-month estimate as a sheet, when it's showing on the dashboard
  function forecastSheet() {
    if (ui.year !== +TODAY.slice(0, 4) || !data.leases.length) return [];
    const F = R.forecast(data, { asOf: TODAY, months: 12, propIds: ui.prop ? new Set([ui.prop]) : null });
    if (!F.totals.renew) return [];
    const mv = v => v == null ? '' : { v };
    const rows = [['Line'].concat(F.months.map(m => C.monthLabel(m, true)), ['Total'])];
    const add = (label, vals) => rows.push([label].concat(vals.map(mv), [vals.some(v => v == null) ? '' : { v: C.round2(vals.reduce((a, b) => a + b, 0)) }]));
    add('Rent, signed leases', F.signed);
    add('Rent if every lease renews', F.renew);
    if (F.opex != null) {
      add('Operating expenses (recent average)', F.months.map(() => F.opex));
      add('Mortgage payments (recent average)', F.months.map(() => F.debt));
      add('Cash flow, signed leases', F.cashSigned);
      add('Cash flow if leases renew', F.cashRenew);
    }
    rows.push([]);
    rows.push(['An estimate from the leases on file and the last ' + F.basisMonths + ' months of entries, made ' + TODAY + '.']);
    return [{ name: 'Next 12 months', rows, boldRows: new Set([0]), widths: [36].concat(F.months.map(() => 11), [12]) }];
  }

  /* ---------------- year by year ---------------- */
  function renderYears() {
    const propIds = ui.prop ? new Set([ui.prop]) : null;
    const ys = [...new Set(data.txns.filter(t => !propIds || propIds.has(t.propId)).map(t => +t.date.slice(0, 4)))].sort((a, b) => b - a);
    if (ys.length < 2) { $('#yearsCard').hidden = true; return; }
    $('#yearsCard').hidden = false;
    const rows = ys.slice(0, 10).map(y => {
      const r = R.buildReport(data, { months: C.monthsBetween(y + '-01', y + '-12'), allocation: data.settings.allocation, propIds, asOf: TODAY });
      const T = r.T;
      return `<tr class="${y === ui.year ? 'key' : ''}"><td class="sticky"><button type="button" class="link-btn plain b" data-year="${y}">${y}</button></td><td class="num">${m0(T.income)}</td><td class="num">${m0(T.expense - T.interest)}</td><td class="num b">${m0(T.noi)}</td><td class="num">${m0(T.debtService + T.escrow - T.escrowPaid)}</td><td class="num">${m0(T.capital)}</td><td class="num b ${T.cashFlow < 0 ? 'neg' : ''}">${m0(T.cashFlow)}</td><td class="num">${C.fmtPct(T.occupancy)}</td></tr>`;
    });
    $('#yearsTable').innerHTML = `<thead><tr><th class="sticky">Year</th><th class="num">Income</th><th class="num">Operating exp.</th><th class="num">NOI</th><th class="num">Mortgage</th><th class="num">Improvements</th><th class="num">Cash flow</th><th class="num">Occupancy</th></tr></thead><tbody>${rows.join('')}</tbody>`;
    $('#yearsTable').querySelectorAll('[data-year]').forEach(b => b.onclick = () => { ui.year = +b.dataset.year; rebuild(); window.scrollTo(0, 0); });
  }

  /* ---------------- next 12 months ---------------- */
  function renderForecast() {
    const card = $('#forecastCard');
    // the estimate always starts from today, so it only sits beside the current year
    if (ui.year !== +TODAY.slice(0, 4) || !data.leases.length) { card.hidden = true; return; }
    const F = R.forecast(data, { asOf: TODAY, months: 12, propIds: ui.prop ? new Set([ui.prop]) : null });
    if (!F.totals.renew) { card.hidden = true; return; }
    card.hidden = false;
    const T = F.totals;
    $('#fcNote').textContent = F.opex == null
      ? 'Rent from the leases on file. Add a few months of bills to see costs and cash flow too.'
      : `Rent from the leases on file; costs are the average of the last ${F.basisMonths} month${F.basisMonths === 1 ? '' : 's'} of entries (${m0(F.opex)} operating and ${m0(F.debt)} mortgage a month). An estimate, not a promise: a vacancy or one big repair changes it.`;
    const lo = T.costs == null ? null : C.round2(T.signed - T.costs), hi = T.costs == null ? null : C.round2(T.renew - T.costs);
    $('#fcKpis').innerHTML = kpi('Rent, signed leases', m0(T.signed), 'only what leases on file cover') +
      kpi('If every lease renews', m0(T.renew), T.renew > T.signed ? `${m0(T.renew - T.signed)} more at today's rents` : 'every lease runs the full year') +
      (T.costs == null ? '' : kpi('Costs at the recent pace', m0(T.costs), 'operating expenses and mortgage') +
        kpi('Cash flow', lo === hi ? m0(hi) : `${m0(lo)} to ${m0(hi)}`, 'signed leases only, to every lease renewing', lo >= 0 ? 'good' : hi < 0 ? 'bad' : ''));
    C.barChart($('#chForecast'), {
      labels: F.months.map(m => C.monthLabel(m)), stacked: true, aria: 'Estimated rent and cash flow for the next 12 months',
      bars: [{ name: 'Rent, signed leases', values: F.signed, cls: 'c-in' }, { name: 'If leases renew', values: F.renew.map((v, i) => C.round2(v - F.signed[i])), cls: 'c-bal' }],
      line: F.opex == null ? null : { name: 'Cash flow if leases renew', values: F.cashRenew, cls: 'c-net' },
      tipTitle: i => C.monthLabel(F.months[i], true)
    });
    $('#fcEnding').innerHTML = F.ending.length ? `<p class="small"><strong>Leases ending with nothing signed after:</strong></p><ul class="small">${F.ending.map(e => `<li>${esc(e.propName)} ${esc(e.unit)}${e.tenant ? ` (${esc(e.tenant)})` : ''}: ends ${fmtDate(e.end)} at ${m0(e.rent)} a month${e.next ? `; the next lease starts ${fmtDate(e.next)}` : ''}</li>`).join('')}</ul>` : '';
  }

  /* ---------------- rent roll ---------------- */
  /** The lease running in a given month (the later one in a turnover month). */
  function leaseInMonth(unitId, mk) {
    return data.leases.filter(l => l.unitId === unitId && R.leaseDaysInMonth(l, mk) > 0).sort((a, b) => a.start < b.start ? 1 : -1)[0] || null;
  }
  /** The lease a payment belongs to: one starting within 30 days after it (rent and deposit paid at signing), else the one running then. */
  function leaseForPayment(unitId, date) {
    const ls = data.leases.filter(l => l.unitId === unitId);
    const soon = ls.filter(l => l.start > date && l.start <= C.addDays(date, 30)).sort((a, b) => a.start < b.start ? -1 : 1)[0];
    const now = ls.filter(l => l.start <= date && (!l.end || l.end >= C.addDays(date, -31))).sort((a, b) => a.start < b.start ? 1 : -1)[0];
    // paid in the last 10 days of a lease that ends, with a new lease about to start: the new tenant's first payment
    if (soon && (!now || (now.end && now.end < C.addDays(date, 10)))) return soon;
    return now || soon || null;
  }
  function currentLease(unitId) {
    const ls = data.leases.filter(l => l.unitId === unitId).sort((a, b) => a.start < b.start ? 1 : -1);
    const ref = ui.year === +TODAY.slice(0, 4) ? TODAY : ui.year + '-12-31';
    return ls.find(l => R.leaseActiveOn(l, ref)) || null;
  }
  function renderRoll() {
    if (!rep || !rep.units.length) { $('#rollNotes').innerHTML = ''; $('#rollTable').innerHTML = '<tbody><tr><td class="muted">No units yet. Add a property and its units on Properties &amp; leases.</td></tr></tbody>'; $('#gridTable').innerHTML = ''; $('#turnovers').hidden = true; return; }
    $('#rollTable').innerHTML = `<thead><tr><th>Property</th><th>Unit</th><th>Tenant</th><th class="num">Rent</th><th>Lease ends</th><th class="num">Occupied</th><th class="num">Rent due</th><th class="num">Collected</th><th class="num">Unpaid</th><th class="num">Deposit (lease)</th></tr></thead><tbody>` +
      rep.units.map(u => {
        const l = currentLease(u.id);
        const held = l ? Number(l.deposit) || 0 : 0;
        return `<tr><td>${esc(u.propName)}</td><td><button type="button" class="link-btn plain b" data-unit="${u.id}">${esc(u.name)}</button></td><td>${l ? esc(l.tenant || '–') : '<span class="muted">vacant</span>'}</td><td class="num">${l ? m0(l.rent) : m0(u.rent)}${l && +u.rent > 0 && +l.rent < +u.rent * 0.97 ? `<div class="tiny muted" title="Market rent set for this unit">market ${m0(u.rent)}</div>` : ''}</td><td>${l ? (l.end || 'month to month') : ''}${l && l.end && l.end <= C.addDays(TODAY, 90) && !data.leases.some(x => x.unitId === u.id && x.start > l.end) ? ` <button class="btn small" type="button" data-renew="${l.id}">Renew</button>` : ''}</td><td class="num">${C.fmtPct(u.T.occupancy, 0)}</td><td class="num">${m0(u.T.expected)}</td><td class="num">${m0(u.T.collected)}</td><td class="num ${u.T.owed ? 'neg b' : ''}">${u.T.owed ? m0(u.T.owed) : '–'}</td><td class="num">${held ? m0(held) : '–'}</td></tr>`;
      }).join('') + '</tbody>';
    // notes under the table, outside its scroll box, so they wrap on a phone instead of running off the side
    $('#rollNotes').innerHTML = (() => {
        let gap = 0, n = 0;
        for (const u of rep.units) { const l = currentLease(u.id); if (l && +u.rent > 0 && +l.rent < +u.rent * 0.97) { gap += +u.rent - +l.rent; n++; } }
        const lines = [];
        if (n) lines.push(`${n} ${n === 1 ? 'unit is' : 'units are'} leased ${m0(gap)} a month below the market rent you set (${m0(gap * 12)} a year). Worth a look at renewal time.`);
        // deposits on the leases running now: tenants' money to give back or account for at move-out, not income
        let dep = 0, dn = 0;
        for (const u of rep.units) { const l = currentLease(u.id); if (l && +l.deposit > 0) { dep += +l.deposit; dn++; } }
        if (dep) lines.push(`Security deposits on the current leases: ${m0(dep)} for ${dn} unit${dn === 1 ? '' : 's'}. That's tenants' money to give back or account for at move-out, not income.`);
        return lines.map(t => `<p class="muted small">${t}</p>`).join('');
      })();
    // turnovers this year
    const tos = R.turnovers(data, rep.months, TODAY).filter(t => rep.units.some(u => u.id === t.unitId));
    $('#turnovers').hidden = !tos.length;
    $('#turnovers').innerHTML = tos.length ? `<h3>Turnovers in ${ui.year}</h3><ul class="plain">${tos.map(t => `<li><strong>${esc(unitLabel(t.unitId))}</strong>: ${esc(t.tenant || 'tenant')} moved out ${fmtDate(t.end)}; ${t.nextStart ? `${esc(t.next || 'next tenant')} moved in ${fmtDate(t.nextStart)}` : 'no new lease yet'}. ${t.days ? `${t.days} day${t.days === 1 ? '' : 's'} empty, about ${m0(t.rentLost)} of rent` : 'No empty days'}${t.cost ? `, plus ${m0(t.cost)} spent getting it ready (${t.items.map(x => esc(R.CAT.get(x.cat).name.toLowerCase())).filter((v, i, a) => a.indexOf(v) === i).join(', ')})` : ''}. Total cost ${m0(t.rentLost + t.cost)}.</li>`).join('')}</ul>` : '';
    const M = rep.months;
    $('#gridTable').innerHTML = `<thead><tr><th class="sticky">Unit</th>${M.map(m => `<th>${C.monthLabel(m)}</th>`).join('')}</tr></thead><tbody>` +
      rep.units.map(u => `<tr><td class="sticky"><span class="muted tiny">${esc(u.propName)}</span><br>${esc(u.name)}</td>${M.map((m, i) => {
        let s = u.status[i];
        if ((s === 'unpaid') && m + '-01' > TODAY) s = 'future';
        const t = `${C.monthLabel(m, true)}: due ${money(u.expected[i])}, paid ${money(u.collected[i])}`;
        return `<td><button type="button" class="st ${s}" data-cell="${u.id}|${m}" title="${esc(t)}" aria-label="${esc(u.name + ' ' + t)}">${s === 'vacant' ? '' : s === 'paid' ? '✓' : s === 'partial' ? '½' : s === 'future' ? '' : '!'}</button></td>`;
      }).join('')}</tr>`).join('') + '</tbody>';
    wireLinks($('#gridTable'));
    // rent due against rent collected, month by month (months not due yet show what's been paid early, if anything)
    C.barChart($('#chCollect'), {
      labels: M.map(m => C.monthLabel(m)), aria: 'Rent due and rent collected by month', height: 200,
      bars: [{ name: 'Rent due', values: M.map((m, i) => m + '-01' > TODAY ? 0 : rep.tot.expected[i]), cls: 'c-bal' }, { name: 'Collected', values: rep.tot.collected, cls: 'c-in' }],
      tipTitle: i => C.monthLabel(M[i], true)
    });
    $('#rollTable').querySelectorAll('[data-unit]').forEach(b => b.onclick = () => { ui.unit = b.dataset.unit; renderUnitDetail(); $('#unitDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    renderUnitDetail();
    $('#rollTable').querySelectorAll('[data-renew]').forEach(b => b.onclick = () => renewLease(data.leases.find(l => l.id === b.dataset.renew)));
  }
  function renderUnitDetail() {
    const box = $('#unitDetail');
    const u = rep && rep.units.find(x => x.id === ui.unit);
    if (!u) { box.hidden = true; return; }
    box.hidden = false;
    const M = rep.months;
    const line = (label, vals, cls) => `<tr class="${cls || ''}"><td class="sticky">${label}</td>${vals.map(v => `<td class="num">${Math.abs(v) < 0.005 ? '<span class="muted">–</span>' : money(v, { decimals: 0, parens: true })}</td>`).join('')}<td class="num b">${money(vals.reduce((s, x) => s + x, 0), { decimals: 0, parens: true })}</td></tr>`;
    const otherInc = M.map((_, i) => C.round2(u.income[i] - u.collected[i]));
    const share = data.settings.allocation !== 'none';
    const leases = data.leases.filter(l => l.unitId === u.id).sort((a, b) => a.start < b.start ? -1 : 1);
    box.innerHTML = `<div class="file-head"><h3>${esc(u.propName)} · ${esc(u.name)}, ${ui.year}</h3><button class="btn small" type="button" id="closeUnit">Close</button></div>
      <div class="kpis">${kpi('Occupied', C.fmtPct(u.T.occupancy, 0), `${u.T.totalDays - u.T.occDays} vacant days${u.T.vacancyLoss >= 1 ? `, about ${m0(u.T.vacancyLoss)} of rent lost` : ''}`)}${kpi('Rent collected', money(u.T.collected, { decimals: 0 }), u.T.owed ? m0(u.T.owed) + ' unpaid' : 'nothing unpaid', u.T.owed ? 'warn' : '')}${kpi('Expenses', m0(u.T.expense), share ? 'incl. its share of building costs' : 'this unit only')}${kpi('Cash flow', m0(u.T.cashFlow), share ? 'after its share of the mortgage' : '', u.T.cashFlow >= 0 ? 'good' : 'bad')}</div>
      <div class="table-wrap"><table class="pl"><thead><tr><th class="sticky"></th>${M.map(m => `<th class="num">${C.monthLabel(m)}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
        ${line('Rent due', u.expected)}${line('Rent paid', u.collected, 'tot')}${otherInc.some(v => Math.abs(v) > 0.005) ? line('Other income' + (share ? ' (incl. share)' : ''), otherInc) : ''}
        ${line('Expenses for this unit', u.direct.map(v => -v))}${share ? line('Share of building costs', u.allocated.map(v => -v)) : ''}
        ${share ? line('Share of mortgage principal, escrow and improvements', M.map((_, i) => -(u.debtAlloc[i] + u.capitalAlloc[i]))) : ''}
        ${line('Cash flow', u.cashFlow, 'grand')}
      </tbody></table></div>
      <h3 style="margin-top:12px">Leases</h3>
      <ul class="plain">${leases.map(l => `<li>${esc(l.tenant || 'Tenant')}: ${l.start} → ${l.end || 'open-ended'}, ${money(l.rent)} a month${l.deposit ? `, deposit ${money(l.deposit)}` : ''} <button class="link-btn plain" type="button" data-tl="${l.id}">Tenant ledger</button></li>`).join('') || '<li class="muted">No leases.</li>'}</ul>
      <p><button class="btn small" type="button" id="unitLedger">See this unit's entries</button></p>
      <div id="tenantLedger"></div>`;
    box.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => showTenantLedger(data.leases.find(l => l.id === b.dataset.tl), u));
    $('#closeUnit').onclick = () => { ui.unit = null; box.hidden = true; };
    $('#unitLedger').onclick = () => showLedgerFor(u.id, '');
  }
  function showTenantLedger(l, u) {
    if (!l) return;
    const tl = R.tenantLedger(data, l, TODAY);
    const name = l.tenant || 'Tenant';
    const csvRows = [['Date', 'Item', 'Charged', 'Paid', 'Balance']].concat(tl.rows.map(r => [r.date, r.text, r.charge ? r.charge.toFixed(2) : '', r.paid ? r.paid.toFixed(2) : '', r.balance.toFixed(2)]));
    $('#tenantLedger').innerHTML = `<div class="card tl-card"><div class="file-head"><h3>Tenant ledger: ${esc(name)}, ${esc(u.propName)} · ${esc(u.name)}</h3><span><button class="btn small" type="button" id="tlMove">Move-out statement</button> <button class="btn small" type="button" id="tlCsv">Download CSV</button> <button class="btn small" type="button" id="tlClose">Close</button></span></div>
      <p class="muted small">Lease ${l.start} to ${l.end || 'open-ended'} at ${money(l.rent)} a month, shown from ${tl.from} through ${tl.through}${tl.from > l.start ? ' (the first month with entries for this unit)' : ''}. Rent is charged on the 1st (or the move-in day), prorated by day for partial months.</p>
      <div class="kpis">${kpi('Charged', m0(tl.charged))}${kpi('Paid', m0(tl.paid))}${kpi(tl.balance > 0 ? 'Owes' : tl.balance < 0 ? 'Paid ahead' : 'Balance', m0(Math.abs(tl.balance)), '', tl.balance > 0.005 ? 'warn' : '')}${kpi('Deposit held', m0(tl.deposit), tl.deposit ? 'from deposit entries' : 'no deposit entries')}</div>
      <div class="table-wrap"><table class="pl"><thead><tr><th>Date</th><th>Item</th><th class="num">Charged</th><th class="num">Paid</th><th class="num">Balance</th></tr></thead><tbody>${tl.rows.map(r => `<tr><td class="nowrap">${r.date}</td><td>${esc(r.text)}</td><td class="num">${r.charge ? money(r.charge) : ''}</td><td class="num">${r.paid ? money(r.paid) : ''}</td><td class="num ${r.balance > 0.005 ? 'neg' : ''}">${money(r.balance)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nothing yet.</td></tr>'}</tbody></table></div>
      <div id="moveOutBox" class="move-out" hidden>
        <label class="grow">Deductions, one per line: what it was for and the amount
          <textarea id="moDed" rows="4" placeholder="Carpet cleaning, 180&#10;Replace broken blind, 45.50"></textarea></label>
        <div id="moStatement" class="mo-statement"></div>
        <p><button class="btn small" type="button" id="moPrint">Print statement</button> <button class="btn small" type="button" id="moRecord" hidden></button></p>
        <p class="muted small">Deposit rules (deadlines, what can be deducted, interest, receipts) vary by state and city. Check yours before sending this.</p>
      </div></div>`;
    $('#tlClose').onclick = () => { $('#tenantLedger').innerHTML = ''; };
    $('#tlMove').onclick = () => {
      const box = $('#moveOutBox'); box.hidden = !box.hidden;
      if (!box.hidden) $('#moDed').focus();
    };
    const drawMove = () => {
      const fromLease = !tl.deposit && +l.deposit > 0;
      const mo = R.moveOut(fromLease ? Object.assign({}, tl, { deposit: +l.deposit }) : tl, $('#moDed').value);
      $('#moStatement').innerHTML = `<h3>Move-out statement</h3>
        <p>${esc(name)} · ${esc(u.propName)}, ${esc(u.name)}<br>Lease ${l.start} to ${l.end || 'open-ended'} · prepared ${TODAY}</p>
        <table class="sum-table"><tbody>
          <tr><td>Security deposit held${fromLease ? ' <span class="muted small">(from the lease; no deposit entry recorded)</span>' : ''}</td><td class="num">${money(mo.deposit)}</td></tr>
          ${mo.credit ? `<tr><td>Rent paid ahead</td><td class="num">${money(mo.credit)}</td></tr>` : ''}
          ${mo.unpaid ? `<tr><td>Unpaid rent and fees (tenant ledger)</td><td class="num">(${money(mo.unpaid)})</td></tr>` : ''}
          ${mo.items.map(x => `<tr><td>${esc(x.text)}${x.bad ? ' <span class="neg small">no amount found</span>' : ''}</td><td class="num">(${money(x.amount)})</td></tr>`).join('')}
          <tr class="grand"><td>${mo.owed ? 'Tenant owes' : 'Refund to tenant'}</td><td class="num">${money(mo.owed || mo.refund)}</td></tr>
        </tbody></table>`;
      $('#moRecord').hidden = !(mo.refund > 0);
      $('#moRecord').textContent = `Record the ${money(mo.refund)} refund`;
      $('#moRecord').onclick = () => {
        if (!confirm(`Add a "Security deposit returned" entry of ${money(mo.refund)} dated ${TODAY}? Only do this once you've sent it.`)) return;
        const r2 = unitOf(u.id);
        data.txns.push({ id: C.uid(), date: TODAY, propId: r2.p.id, unitId: u.id, cat: 'deposit_out', amount: mo.refund, memo: 'Deposit returned - ' + name });
        sortTx(); rebuild(); toast('Deposit refund recorded.');
      };
    };
    $('#moDed').oninput = drawMove;
    $('#moPrint').onclick = () => {
      const t = $('#moStatement'); t.classList.add('print-target'); document.body.classList.add('print-one');
      const done = () => { document.body.classList.remove('print-one'); t.classList.remove('print-target'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); setTimeout(() => window.print(), 30); setTimeout(done, 60000);
    };
    drawMove();
    $('#tlCsv').onclick = () => C.download(`tenant-ledger-${(name + '-' + u.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, C.toCSV(csvRows), 'text/csv');
    $('#tenantLedger').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renewLease(l) {
    const start = C.addDays(l.end, 1);
    const end = C.addDays(R.addMonths(start, 12), -1);
    dialog(`Renew the lease for ${l.tenant || 'this tenant'}`, [
      { id: 'start', label: 'New start date', type: 'date', value: start },
      { id: 'end', label: 'New end date (blank for month to month)', type: 'date', value: end },
      { id: 'pct', label: 'Rent increase (%)', type: 'number', value: '3' },
      { id: 'rent', label: 'Or the new rent (overrides the %)', type: 'number', value: '' }
    ], `Current rent ${money(l.rent)}.${(() => { const r = unitOf(l.unitId); const mk = r ? +r.u.rent : 0; return mk > +l.rent ? ` The market rent you set for this unit is ${money(mk)}, ${Math.round((mk / l.rent - 1) * 1000) / 10}% more.` : ''; })()} The deposit carries over; no new deposit entry is made. Check local rent-increase limits and notice rules before you send the tenant anything.`, 'Renew').then(v => {
      if (!v || !v.start) return;
      const rent = +v.rent > 0 ? C.round2(+v.rent) : Math.round(l.rent * (1 + (+v.pct || 0) / 100));
      if (v.end && v.end < v.start) { toast('The end date is before the start date.'); return; }
      data.leases.push({ id: C.uid(), unitId: l.unitId, tenant: l.tenant, start: v.start, end: v.end || '', rent, deposit: l.deposit, dueDay: l.dueDay || 1, lateFee: l.lateFee || 0, graceDays: l.graceDays == null ? 5 : l.graceDays });
      rebuild(); toast(`Renewed at ${money(rent)} a month from ${v.start}.`);
    });
  }
  function openCell(unitId, mk) {
    const r = unitOf(unitId); if (!r) return;
    const i = rep.months.indexOf(mk);
    const u = rep.units.find(x => x.id === unitId);
    const due = u ? u.expected[i] : 0, paid = u ? u.collected[i] : 0;
    const short = C.round2(Math.max(0, due - paid));
    if (short > 0.005) {
      dialog(`${r.p.name} · ${r.u.name}, ${C.monthLabel(mk, true)}`, [
        { id: 'date', label: 'Date paid', type: 'date', value: mk + '-01' <= TODAY && TODAY.startsWith(mk) ? TODAY : mk + '-01' },
        { id: 'amount', label: 'Amount', type: 'number', value: short.toFixed(2) }
      ], `Rent due ${money(due)}, recorded so far ${money(paid)}.`, 'Record rent').then(v => {
        if (!v) return showLedgerFor(unitId, mk);
        data.txns.push({ id: C.uid(), date: v.date, propId: r.p.id, unitId, cat: 'rent', amount: Math.abs(+v.amount), memo: 'Rent' + (leaseInMonth(unitId, mk) && leaseInMonth(unitId, mk).tenant ? ' - ' + leaseInMonth(unitId, mk).tenant : '') });
        sortTx(); rebuild(); toast('Rent recorded.');
      });
    } else showLedgerFor(unitId, mk);
  }
  /** A one-page receipt for a payment a tenant made, printed on its own. */
  function printReceipt(t) {
    if (!t) return;
    const r = unitOf(t.unitId); if (!r) return;
    const go = () => {
      const lease = leaseForPayment(t.unitId, t.date);
      const box = $('#receipt');
      const no = 'R-' + t.date.replace(/-/g, '') + '-' + String(t.id).slice(-4).toUpperCase();
      box.innerHTML = `<div class="receipt print-target"><h2>Receipt</h2>
        <p class="muted">No. ${esc(no)} · ${t.date}</p>
        <table class="sum-table"><tbody>
          <tr><td>Received from</td><td>${esc(lease && lease.tenant ? lease.tenant : 'Tenant')}</td></tr>
          <tr><td>Amount</td><td><strong>${money(t.amount)}</strong></td></tr>
          <tr><td>For</td><td>${esc(R.CAT.get(t.cat).name)}${t.cat === 'rent' ? ', ' + C.monthLabel(t.date.slice(0, 7), true) : ''}${t.memo ? ` (${esc(t.memo)})` : ''}</td></tr>
          <tr><td>Property</td><td>${esc(r.p.name)} · ${esc(r.u.name)}</td></tr>
          <tr><td>Received by</td><td>${esc(data.settings.ownerName)}</td></tr>
        </tbody></table>
        <p class="sig">Signature ______________________________</p></div>`;
      box.hidden = false;
      document.body.classList.add('print-one');
      const done = () => { document.body.classList.remove('print-one'); box.hidden = true; window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); setTimeout(() => window.print(), 30); setTimeout(done, 60000);
    };
    if (data.settings.ownerName) return go();
    dialog('Your name for receipts', [{ id: 'name', label: 'Landlord or company name', value: '' }], 'Printed on every receipt as the person who received the money. Saved in this browser.', 'Print receipt').then(v => {
      if (!v || !v.name.trim()) return;
      data.settings.ownerName = v.name.trim().slice(0, 80); save(); go();
    });
  }
  function showLedgerFor(unitId, mk) {
    $('#fSearch').value = ''; $('#fCat').value = '';
    showTab('ledger');
    $('#fUnit').value = unitId; $('#fMonth').value = mk || ''; renderLedger();
  }

  /* ---------------- ledger ---------------- */
  function catOptions(sel, all) {
    const groups = { income: 'Income', expense: 'Expenses', debt: 'Loan', escrow: 'Loan', capital: 'Improvements', deposit: 'Security deposits' };
    let h = all ? `<option value="">${all}</option>` : '';
    for (const k of Object.keys(groups)) h += `<optgroup label="${groups[k]}">` + R.CATEGORIES.filter(c => c.kind === k).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('') + '</optgroup>';
    return h;
  }
  function unitOptions(propId, sel, wholeLabel) {
    const p = prop(propId); if (!p) return `<option value="">${wholeLabel || 'Whole property'}</option>`;
    return `<option value="">${wholeLabel || 'Whole property'}</option>` + p.units.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
  }
  function importUnitOptions(propId, sel) {
    const others = data.properties.filter(p => p.id !== propId && p.units.length);
    if (!others.length) return unitOptions(propId, sel);
    return unitOptions(propId, sel) + others.map(p => `<optgroup label="${esc(p.name)}">` + p.units.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(p.name)} · ${esc(u.name)}</option>`).join('') + '</optgroup>').join('');
  }
  function renderAddForm() {
    const keepProp = $('#aProp').value || ui.prop || (data.properties[0] || {}).id || '';
    $('#aProp').innerHTML = data.properties.length ? data.properties.map(p => `<option value="${p.id}" ${p.id === keepProp ? 'selected' : ''}>${esc(p.name)}</option>`).join('') : '<option value="">Add a property first</option>';
    const keepUnit = $('#aUnit').value;
    $('#aUnit').innerHTML = unitOptions($('#aProp').value, keepUnit);
    if (!$('#aCat').innerHTML) $('#aCat').innerHTML = catOptions('rent');
    if (!$('#aDate').value) $('#aDate').value = TODAY;
    $('#aEscrowWrap').hidden = R.CAT.get($('#aCat').value).kind !== 'expense';
  }
  function filteredTx() {
    const q = $('#fSearch').value.trim().toLowerCase(), cat = $('#fCat').value, unit = $('#fUnit').value, mon = $('#fMonth').value;
    const amt = C.amountQuery(q);
    return data.txns.filter(t => t.date.startsWith(String(ui.year)) && (!ui.prop || t.propId === ui.prop)
      && (!q || (amt ? amt(t.amount) : (t.memo || '').toLowerCase().includes(q) || unitLabel(t.unitId).toLowerCase().includes(q)))
      && (!cat || t.cat === cat) && (!unit || (unit.startsWith('p:') ? t.propId === unit.slice(2) && !t.unitId : t.unitId === unit)) && (!mon || t.date.startsWith(mon)));
  }
  function renderLedgerFilters() {
    const keep = { cat: $('#fCat').value, unit: $('#fUnit').value, mon: $('#fMonth').value };
    $('#fCat').innerHTML = catOptions(keep.cat, 'All categories');
    let u = '<option value="">All units</option>';
    for (const p of data.properties) { if (ui.prop && p.id !== ui.prop) continue; u += `<optgroup label="${esc(p.name)}"><option value="p:${p.id}" ${keep.unit === 'p:' + p.id ? 'selected' : ''}>Whole property</option>` + p.units.map(x => `<option value="${x.id}" ${x.id === keep.unit ? 'selected' : ''}>${esc(x.name)}</option>`).join('') + '</optgroup>'; }
    $('#fUnit').innerHTML = u;
    $('#fMonth').innerHTML = '<option value="">All months</option>' + C.monthsBetween(ui.year + '-01', ui.year + '-12').map(m => `<option value="${m}" ${m === keep.mon ? 'selected' : ''}>${C.monthLabel(m, true)}</option>`).join('');
  }
  function renderLedger() {
    const list = filteredTx().slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    const cin = list.reduce((s, t) => s + Math.max(0, R.cashOf(t)), 0), cout = list.reduce((s, t) => s + Math.min(0, R.cashOf(t)), 0);
    $('#ledgerSummary').textContent = data.properties.length ? `${list.length} entries in ${ui.year} · ${money(cin)} in · ${money(-cout)} out` : 'Add a property on Properties & leases first.';
    $('#ledgerTable').innerHTML = `<thead><tr><th>Date</th><th>Property / unit</th><th>Category</th><th class="num">Amount</th><th class="hide-sm">Note</th><th></th></tr></thead><tbody>` +
      list.slice(0, limit).map(t => {
        const c = R.CAT.get(t.cat) || { name: t.cat };
        const cash = R.cashOf(t);
        const p = prop(t.propId);
        const u = p && p.units.find(x => x.id === t.unitId);
        return `<tr><td class="nowrap">${t.date}</td><td>${esc(p ? p.name : '?')}<div class="muted tiny">${u ? esc(u.name) : 'whole property'}</div></td><td>${esc(c.name)}</td>
          <td class="num ${cash > 0 ? 'pos' : cash < 0 ? 'neg' : 'muted'}">${cash === 0 ? money(t.amount) : money(cash)}</td><td class="hide-sm small">${esc(t.memo || '')}${t.fromEscrow ? ' <span class="tag">from escrow</span>' : ''}</td>
          <td class="nowrap">${['rent', 'late_fee', 'other_income', 'deposit_in'].includes(t.cat) && t.unitId ? `<button class="btn small" type="button" data-receipt="${t.id}" title="Print a receipt for the tenant">Receipt</button> ` : ''}<button class="btn small" type="button" data-edit="${t.id}">Edit</button> <button class="btn small danger" type="button" data-del="${t.id}" aria-label="Delete">×</button></td></tr>`;
      }).join('') + '</tbody>';
    $('#btnMore').hidden = list.length <= limit;
    $('#ledgerTable').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { data.txns = data.txns.filter(t => t.id !== b.dataset.del); rebuild(); toast('Entry deleted.'); });
    $('#ledgerTable').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editTx(data.txns.find(t => t.id === b.dataset.edit)));
    $('#ledgerTable').querySelectorAll('[data-receipt]').forEach(b => b.onclick = () => printReceipt(data.txns.find(t => t.id === b.dataset.receipt)));
  }
  function editTx(t) {
    dialog('Edit entry', [
      { id: 'date', label: 'Date', type: 'date', value: t.date },
      { id: 'propId', label: 'Property', type: 'select', options: data.properties.map(p => [p.id, p.name]), value: t.propId, onchange: 'unit' },
      { id: 'unitId', label: 'Unit', type: 'select', options: [['', 'Whole property']].concat((prop(t.propId) || { units: [] }).units.map(u => [u.id, u.name])), value: t.unitId || '' },
      { id: 'cat', label: 'Category', type: 'select', html: catOptions(t.cat), value: t.cat },
      { id: 'amount', label: 'Amount', type: 'number', value: (+t.amount).toFixed(2) },
      { id: 'memo', label: 'Note', value: t.memo || '' },
      { id: 'fromEscrow', label: 'Paid by the lender from escrow (expenses only)', type: 'checkbox', value: !!t.fromEscrow }
    ]).then(v => {
      if (!v) return;
      const d = C.parseDate(v.date);
      if (!d || !(Math.abs(+v.amount) > 0)) { toast('Enter a date and an amount above zero.'); return; }
      Object.assign(t, v, { date: d, amount: Math.abs(+v.amount) });
      if (!t.fromEscrow || R.CAT.get(t.cat).kind !== 'expense') delete t.fromEscrow;
      sortTx(); rebuild();
    });
  }
  function sortTx() { data.txns.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); }

  /* ---------------- import ---------------- */
  let pending = null;
  async function importFile(file) {
    let text;
    if (/\.pdf$/i.test(file.name)) { toast(file.name + ' is a PDF. Download the CSV version of the statement from your bank.'); return; }
    if (/\.xls[xm]$/i.test(file.name)) {
      try { text = C.rowsToPlainCSV(await C.readXLSX(await C.readFileBuffer(file))); }
      catch (e) { toast("That Excel file couldn't be read. Save it as CSV and try again."); return; }
    } else if (/\.xls$/i.test(file.name)) {
      text = C.legacyXlsToCSV(await C.readFileBuffer(file));
      if (!text) { toast(file.name + ' is an older Excel file. Save it as CSV or .xlsx first, or download the CSV version from your bank.'); return; }
    } else text = await C.readFileText(file);
    if (C.statementKind(text) !== 'csv') {
      if (!data.properties.length) { toast('Add a property first, then import its bank file.'); showTab('setup'); return; }
      const st = C.readStatement(text).filter(x => x.amount);
      if (!st.length) { toast("Couldn't find any transactions in that file."); return; }
      pending = { items: st.map(x => ({ date: x.date, amount: x.amount, desc: x.desc + (x.memo ? ' ' + x.memo : ''), include: true })), propId: ui.prop || data.properties[0].id, flip: false, name: file.name };
      guessPending(); renderImport(); $('#importDlg').showModal(); return;
    }
    const rows = C.parseCSV(text);
    if (rows.length < 2) { toast("That file doesn't have any rows."); return; }
    // our own export format?
    const nh = rows[0].map(C.normHeader);
    if (nh.includes('property') && nh.includes('category') && nh.includes('amount')) {
      const clone = JSON.parse(JSON.stringify(data));
      const res = R.parseLedger(rows, clone);
      if (!res) { toast("Couldn't read that file."); return; }
      if (!confirm(`Add ${res.txns.length} entries${res.created.props ? `, ${res.created.props} new properties` : ''}${res.created.units ? ` and ${res.created.units} new units` : ''}?`)) return;
      data.properties = clone.properties; data.txns = data.txns.concat(res.txns); sortTx(); rebuild(); toast(`Added ${res.txns.length} entries.`); return;
    }
    if (!data.properties.length) { toast('Add a property first, then import its bank file.'); showTab('setup'); return; }
    // bank file: find header with date and amount columns
    let h = rows.findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /amount|debit|credit|withdraw|deposit/i.test(c)));
    if (h < 0) { toast("Couldn't find a date column and an amount column in that file."); return; }
    const head = rows[h].map(C.normHeader);
    const find = re => head.findIndex(x => re.test(x) && !/balance/.test(x));
    const cols = { date: find(/date/), desc: find(/description|payee|memo|name|details/), amt: find(/^(amount|transaction amount|amt|net amount)$/), debit: find(/debit|withdraw|money out|spent/), credit: find(/credit|deposit|money in|received/) };
    // "Debit Amount" and "Credit Amount" columns are two sides, not one signed amount
    if (cols.amt < 0 && cols.debit < 0 && cols.credit < 0) cols.amt = find(/amount/);
    if (cols.date < 0) { toast("Couldn't find a date column in that file."); return; }
    const order = C.guessDateOrder(rows.slice(h + 1).map(r => r[cols.date]));
    // decimal comma decided once for the file, so "1.500" in a euro file is 1500
    let dc = 0, dp = 0;
    for (const r of rows.slice(h + 1, h + 400)) for (const j of [cols.amt, cols.debit, cols.credit]) { if (j < 0) continue; const v = String(r[j] || '').trim(); if (/\d,\d{1,2}\s*\)?-?$/.test(v)) dc++; else if (/\d\.\d{1,2}\s*\)?-?$/.test(v)) dp++; }
    const dComma = dc > dp ? true : dp > 0 ? false : undefined;
    const amt = v => C.parseAmount(v, dComma);
    const items = [];
    for (const r of rows.slice(h + 1)) {
      const date = C.parseDate(r[cols.date], order); if (!date) continue;
      let a = cols.amt >= 0 ? amt(r[cols.amt]) : (amt(r[cols.credit]) || 0) - Math.abs(amt(r[cols.debit]) || 0);
      if (a == null || a === 0) continue;
      const desc = (cols.desc >= 0 ? r[cols.desc] : '') || '';
      items.push({ date, amount: a, desc, include: true });
    }
    if (!items.length) { toast("Couldn't find dated amounts in that file."); return; }
    pending = { items, propId: ui.prop || data.properties[0].id, flip: false, name: file.name };
    guessPending();
    renderImport();
    $('#importDlg').showModal();
  }
  function guessPending() {
    const seen = new Map(), saved = new Map();
    for (const it of pending.items) {
      const a = pending.flip ? -it.amount : it.amount;
      // choices the person already made in this dialog stay when the property or the sign box changes
      const mine = it.touched || {};
      if (!mine.cat) it.cat = R.guessCategory(it.desc, a);
      const unitOk = it.unitId && unitOf(it.unitId);
      if (!(mine.unitId && unitOk)) {
        const rentish = it.cat === 'rent' || it.cat === 'late_fee';
        it.unitId = rentish ? R.guessUnit(it.desc, Math.abs(a), it.date, data.leases.filter(l => (unitOf(l.unitId) || {}).p?.id === pending.propId)) : '';
        // one bank account for several properties: a tenant of another property is matched there, by name only
        if (rentish && !it.unitId && data.properties.length > 1) {
          const elsewhere = data.leases.filter(l => { const o = unitOf(l.unitId); return o && o.p.id !== pending.propId && l.tenant && new RegExp('\\b' + l.tenant.trim().split(/\s+/).pop().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(it.desc); });
          if (elsewhere.length) it.unitId = R.guessUnit(it.desc, Math.abs(a), it.date, elsewhere) || '';
        }
      }
      const itemProp = it.unitId && unitOf(it.unitId) ? unitOf(it.unitId).p.id : pending.propId;
      it.otherProp = itemProp !== pending.propId ? unitOf(it.unitId).p.name : '';
      const keep = mine.include ? it.include : null;
      // never put an unrelated transfer in as rent automatically: deposits that don't match a lease are left unticked
      // bank interest, refunds and reversals aren't rental income: leave them for a person to decide
      it.include = !(it.cat === 'rent' && !it.unitId) && !/transfer|xfer/i.test(it.desc) && !(a > 0 && /interest|refund|reversal|returned item|cash ?back|dividend|rebate/i.test(it.desc));
      // an entry with the same date and amount for this property is probably this one, imported or typed before
      // two real payments on one day for the same amount: only as many as are already saved count as repeats
      const key = it.date + '|' + Math.abs(a).toFixed(2);
      seen.set(key, (seen.get(key) || 0) + 1);
      if (!saved.has(key)) saved.set(key, data.txns.filter(t => (t.propId === pending.propId || t.propId === itemProp) && t.date === it.date && Math.abs(Math.abs(t.amount) - Math.abs(a)) < 0.005).length);
      it.dupe = seen.get(key) <= saved.get(key);
      if (it.dupe) it.include = false;
      // a lender payment is interest, principal and often escrow together: filing it all as interest overstates the
      // deduction, so it's left unticked for the Split a mortgage payment button
      it.mortgage = it.cat === 'mortgage_interest' && a < 0;
      if (it.mortgage) it.include = false;
      if (keep != null) it.include = keep;
    }
  }
  function renderImport() {
    const P = pending;
    const nd = P.items.filter(i => i.dupe).length;
    $('#impInfo').textContent = `${P.items.length} transactions in ${P.name}.${nd ? ` ${nd} look already recorded (same date and amount) and are left unticked.` : ''} Check the category and unit for each, untick anything that isn't for this property, then add them. Rent from a tenant of one of your other properties goes to that property, marked with its name. Money in that doesn't match a lease is left unticked. Mortgage payments are left unticked: record them with Split a mortgage payment on Income & expenses, so the principal and escrow aren't counted as interest.`;
    $('#impOpts').innerHTML = `<label>Property <select id="impProp">${data.properties.map(p => `<option value="${p.id}" ${p.id === P.propId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" id="impFlip" ${P.flip ? 'checked' : ''}> Positive amounts are money out (credit card file)</label>`;
    $('#impTable').innerHTML = `<thead><tr><th></th><th>Date</th><th>Description</th><th class="num">Amount</th><th>Category</th><th>Unit</th></tr></thead><tbody>` +
      P.items.map((it, i) => `<tr><td><input type="checkbox" data-i="${i}" data-k="include" ${it.include ? 'checked' : ''} aria-label="Include"></td><td class="nowrap">${it.date}</td><td class="desc">${esc(it.desc)}${it.dupe ? ' <span class="tag">already recorded?</span>' : ''}${it.mortgage && !it.dupe ? ' <span class="tag">split it into interest and principal</span>' : ''}${it.otherProp ? ` <span class="tag">${esc(it.otherProp)}</span>` : ''}</td><td class="num ${(P.flip ? -it.amount : it.amount) < 0 ? 'neg' : 'pos'}">${money(P.flip ? -it.amount : it.amount)}</td>
        <td><select data-i="${i}" data-k="cat" aria-label="Category for ${C.escapeHTML(it.desc)}">${catOptions(it.cat)}</select></td><td><select data-i="${i}" data-k="unitId" aria-label="Unit for ${C.escapeHTML(it.desc)}">${importUnitOptions(P.propId, it.unitId)}</select></td></tr>`).join('') + '</tbody>';
    $('#impProp').onchange = () => { P.propId = $('#impProp').value; guessPending(); renderImport(); };
    $('#impFlip').onchange = () => { P.flip = $('#impFlip').checked; guessPending(); renderImport(); };
    $('#impTable').querySelectorAll('[data-k]').forEach(el => el.onchange = () => { const it = P.items[+el.dataset.i]; it[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; (it.touched = it.touched || {})[el.dataset.k] = true; updateImpCount(); });
    updateImpCount();
  }
  function updateImpCount() { const n = pending.items.filter(i => i.include).length; $('#impOk').textContent = `Add ${n} entr${n === 1 ? 'y' : 'ies'}`; $('#impOk').disabled = !n; }

  /* ---------------- setup ---------------- */
  function renderSetup() {
    $('#alloc').value = data.settings.allocation;
    const probs = R.leaseProblems(data.leases, data.properties.flatMap(p => p.units));
    $('#leaseProblems').innerHTML = probs.map(p => `<li class="warn">${esc(p)}</li>`).join('');
    $('#propList').innerHTML = data.properties.length ? data.properties.map(p => `
      <div class="card prop-card">
        <div class="file-head"><h3>${esc(p.name)}${p.value ? ` <span class="muted small">value ${m0(p.value)}${p.loan ? `, loan ${m0(p.loan)}, equity ${m0(p.value - p.loan)} (${C.fmtPct(p.loan / p.value, 0)} loan-to-value)` : ''}</span>` : ''}</h3><div><button class="btn small" type="button" data-rename="${p.id}">Edit</button> <button class="btn small danger" type="button" data-delprop="${p.id}">Delete</button></div></div>
        <div class="table-wrap"><table><thead><tr><th>Unit</th><th class="num">Market rent</th><th>Leases</th><th></th></tr></thead><tbody>
        ${p.units.map(u => `<tr><td><button type="button" class="link-btn plain b" data-unit="${u.id}">${esc(u.name)}</button></td><td class="num">${m0(u.rent)}</td><td>${data.leases.filter(l => l.unitId === u.id).sort((a, b) => a.start < b.start ? -1 : 1).map(l => `<div class="lease"><span>${esc(l.tenant || 'Tenant')}</span> <span class="muted small">${l.start} → ${l.end || 'open-ended'} · ${m0(l.rent)}/mo${l.deposit ? ' · deposit ' + m0(l.deposit) : ''}</span> <button class="btn small" type="button" data-editlease="${l.id}">Edit</button> <button class="btn small danger" type="button" data-dellease="${l.id}" aria-label="Delete lease">×</button></div>`).join('') || '<span class="muted small">No lease (vacant)</span>'}
          <div><button class="btn small" type="button" data-addlease="${u.id}">Add lease</button></div></td>
          <td class="nowrap"><button class="btn small" type="button" data-editunit="${u.id}">Edit</button> <button class="btn small danger" type="button" data-delunit="${u.id}" aria-label="Delete unit">×</button></td></tr>`).join('')}
        </tbody></table></div>
        <p><button class="btn small" type="button" data-addunit="${p.id}">Add unit</button></p>
      </div>`).join('') : '<p class="empty">No properties yet. Add one, or press <strong>Try sample data</strong>.</p>';
    const pl = $('#propList');
    pl.querySelectorAll('[data-rename]').forEach(b => b.onclick = () => {
      const p = prop(b.dataset.rename);
      dialog('Edit property', [
        { id: 'name', label: 'Name or address', value: p.name },
        { id: 'value', label: 'Property value (optional, for cap rate)', type: 'number', value: p.value || '' },
        { id: 'invested', label: 'Cash you put in: down payment, closing costs, upfront repairs (optional, for cash-on-cash return)', type: 'number', value: p.invested || '' },
        { id: 'loan', label: 'Loan balance today (optional, for equity)', type: 'number', value: p.loan || '' }
      ], 'These stay in this browser like everything else and are only used for cap rate, cash-on-cash return and equity.').then(v => {
        if (!v || !v.name.trim()) return;
        p.name = v.name.trim(); p.value = Math.abs(+v.value) || 0; p.invested = Math.abs(+v.invested) || 0; p.loan = Math.abs(+v.loan) || 0; rebuild();
      });
    });
    pl.querySelectorAll('[data-delprop]').forEach(b => b.onclick = () => {
      const p = prop(b.dataset.delprop); const n = data.txns.filter(t => t.propId === p.id).length;
      if (!confirm(`Delete ${p.name}, its units, leases and ${n} entries?`)) return;
      const uids = new Set(p.units.map(u => u.id));
      data.properties = data.properties.filter(x => x !== p); data.leases = data.leases.filter(l => !uids.has(l.unitId)); data.txns = data.txns.filter(t => t.propId !== p.id);
      if (ui.prop === p.id) ui.prop = ''; rebuild();
    });
    pl.querySelectorAll('[data-addunit]').forEach(b => b.onclick = () => unitDialog(prop(b.dataset.addunit)));
    pl.querySelectorAll('[data-editunit]').forEach(b => b.onclick = () => { const r = unitOf(b.dataset.editunit); unitDialog(r.p, r.u); });
    pl.querySelectorAll('[data-delunit]').forEach(b => b.onclick = () => {
      const r = unitOf(b.dataset.delunit); const n = data.txns.filter(t => t.unitId === r.u.id).length;
      if (!confirm(`Delete ${r.u.name} and its leases? Its ${n} entries stay, as whole-property entries.`)) return;
      r.p.units = r.p.units.filter(u => u !== r.u); data.leases = data.leases.filter(l => l.unitId !== r.u.id);
      data.txns.forEach(t => { if (t.unitId === r.u.id) t.unitId = ''; }); rebuild();
    });
    pl.querySelectorAll('[data-addlease]').forEach(b => b.onclick = () => leaseDialog(b.dataset.addlease));
    pl.querySelectorAll('[data-editlease]').forEach(b => { const l = data.leases.find(x => x.id === b.dataset.editlease); b.onclick = () => leaseDialog(l.unitId, l); });
    pl.querySelectorAll('[data-dellease]').forEach(b => b.onclick = () => { if (!confirm('Delete this lease? Entries stay.')) return; data.leases = data.leases.filter(l => l.id !== b.dataset.dellease); rebuild(); });
  }
  function unitDialog(p, u) {
    dialog(u ? 'Edit unit' : `Add a unit to ${p.name}`, [
      { id: 'name', label: 'Unit name', value: u ? u.name : (p.units.length ? 'Unit ' + (p.units.length + 1) : 'Unit 1') },
      { id: 'rent', label: 'Market rent per month', type: 'number', value: u ? u.rent : '' }
    ], 'Market rent is used when the unit is vacant and to share property-wide costs.').then(v => {
      if (!v || !v.name.trim()) return;
      if (u) { u.name = v.name.trim(); u.rent = +v.rent || 0; } else p.units.push({ id: C.uid(), name: v.name.trim(), rent: +v.rent || 0 });
      rebuild();
    });
  }
  function leaseDialog(unitId, l) {
    const r = unitOf(unitId);
    dialog(l ? 'Edit lease' : `New lease for ${r.p.name} · ${r.u.name}`, [
      { id: 'tenant', label: 'Tenant (any label you like)', value: l ? l.tenant : '' },
      { id: 'start', label: 'Start date', type: 'date', value: l ? l.start : TODAY },
      { id: 'end', label: 'End date (leave blank if month to month)', type: 'date', value: l ? l.end : '' },
      { id: 'rent', label: 'Rent per month', type: 'number', value: l ? l.rent : r.u.rent || '' },
      { id: 'deposit', label: 'Security deposit', type: 'number', value: l ? l.deposit : '' },
      { id: 'dueDay', label: 'Rent due on day', type: 'number', value: l ? l.dueDay || 1 : 1 },
      { id: 'lateFee', label: 'Late fee in the lease (optional)', type: 'number', value: l && l.lateFee ? l.lateFee : '' },
      { id: 'graceDays', label: 'Grace days before the late fee', type: 'number', value: l && l.graceDays != null ? l.graceDays : 5 }
    ], l ? '' : 'Saving a new lease with a deposit adds a "Security deposit received" entry on the start date. Delete it if you recorded the deposit already.').then(v => {
      if (!v || !v.start) return;
      if (v.end && v.end < v.start) { toast('The end date is before the start date.'); return; }
      const rec = { tenant: v.tenant.trim(), start: v.start, end: v.end || '', rent: +v.rent || 0, deposit: +v.deposit || 0, dueDay: Math.min(28, Math.max(1, +v.dueDay || 1)), lateFee: Math.abs(+v.lateFee) || 0, graceDays: Math.min(27, Math.max(0, Math.round(+v.graceDays) || 0)) };
      if (l) Object.assign(l, rec);
      else {
        data.leases.push(Object.assign({ id: C.uid(), unitId }, rec));
        if (rec.deposit) data.txns.push({ id: C.uid(), date: rec.start, propId: r.p.id, unitId, cat: 'deposit_in', amount: rec.deposit, memo: 'Deposit' + (rec.tenant ? ' - ' + rec.tenant : '') });
        if (!r.u.rent) r.u.rent = rec.rent;
      }
      sortTx(); rebuild();
    });
  }

  /* ---------------- owner statement ---------------- */
  let st = { prop: '', from: '', to: '' };
  function renderStatement() {
    if (!data.properties.length) { $('#statement').innerHTML = '<p class="empty">Add a property first.</p>'; $('#stProp').innerHTML = ''; return; }
    if (!prop(st.prop)) st.prop = ui.prop || data.properties[0].id;
    const months = C.monthsBetween(ui.year + '-01', ui.year + '-12');
    const cur = TODAY.slice(0, 7);
    if (!months.includes(st.from)) st.from = months.includes(cur) ? cur : months[0];
    if (!months.includes(st.to) || st.to < st.from) st.to = st.from;
    $('#stProp').innerHTML = data.properties.map(p => `<option value="${p.id}" ${p.id === st.prop ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    const mo = sel => months.map(m => `<option value="${m}" ${m === sel ? 'selected' : ''}>${C.monthLabel(m, true)}</option>`).join('');
    $('#stFrom').innerHTML = mo(st.from); $('#stTo').innerHTML = mo(st.to);
    const P = prop(st.prop);
    const range = C.monthsBetween(st.from, st.to);
    const r = R.buildReport(data, { months: range, allocation: 'none', propIds: new Set([P.id]), asOf: TODAY });
    const pr = r.props[0];
    const list = data.txns.filter(t => t.propId === P.id && t.date >= st.from + '-01' && t.date <= st.to + '-31').slice().sort((a, b) => a.date < b.date ? -1 : 1);
    const uname = id => (P.units.find(u => u.id === id) || {}).name || '';
    const group = kinds => list.filter(t => kinds.includes(R.CAT.get(t.cat).kind));
    const rows = arr => arr.map(t => `<tr><td class="nowrap">${t.date}</td><td>${esc(uname(t.unitId) || 'Property')}</td><td>${esc(R.CAT.get(t.cat).name)}${t.fromEscrow ? ' <span class="tag">from escrow</span>' : ''}</td><td>${esc(t.memo || '')}</td><td class="num">${money(t.amount)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">None</td></tr>';
    const sum = arr => C.round2(arr.reduce((s, t) => s + Math.abs(+t.amount), 0));
    const inc = group(['income']), exp = group(['expense']).filter(t => !R.CAT.get(t.cat).noncash), loan = group(['debt', 'escrow']), cap = group(['capital']), dep = group(['deposit']);
    const period = C.monthLabel(st.from, true) + (st.from !== st.to ? ' to ' + C.monthLabel(st.to, true) : '');
    const T = pr.T;
    const rentRows = r.units.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(data.leases.filter(l => l.unitId === u.id && range.some(m => R.leaseDaysInMonth(l, m) > 0)).sort((a, b) => a.start < b.start ? -1 : 1).map(l => l.tenant).filter(Boolean).join(', ') || '–')}</td><td class="num">${money(u.T.expected)}</td><td class="num">${money(u.T.collected)}</td><td class="num ${u.T.owed ? 'neg' : ''}">${u.T.owed ? money(u.T.owed) : '–'}</td></tr>`).join('');
    $('#statement').innerHTML = `
      <div class="sum-head"><div><h2>${esc(P.name)}</h2><p>Property statement · ${esc(period)}</p></div><p class="muted small">Prepared ${TODAY} · cash basis</p></div>
      <div class="kpis">${kpi('Income', money(T.income))}${kpi('Operating expenses', money(T.expense - T.interest))}${kpi('Net operating income', money(T.noi))}${kpi('Cash after mortgage and improvements', money(T.cashFlow), '', T.cashFlow >= 0 ? 'good' : 'bad')}</div>
      <h3>Rent</h3>
      <table class="sum-table"><thead><tr><th>Unit</th><th>Tenant</th><th class="num">Due</th><th class="num">Paid</th><th class="num">Unpaid</th></tr></thead><tbody>${rentRows}</tbody></table>
      <h3>Income</h3><table class="sum-table st-table"><tbody>${rows(inc)}<tr class="tot"><td colspan="3">Total income</td><td></td><td class="num">${money(sum(inc))}</td></tr></tbody></table>
      <h3>Expenses</h3><table class="sum-table st-table"><tbody>${rows(exp)}<tr class="tot"><td colspan="3">Total expenses (including mortgage interest)</td><td></td><td class="num">${money(sum(exp))}</td></tr></tbody></table>
      ${loan.length ? `<h3>Mortgage principal and escrow</h3><table class="sum-table st-table"><tbody>${rows(loan)}<tr class="tot"><td colspan="3">Total</td><td></td><td class="num">${money(sum(loan))}</td></tr></tbody></table>` : ''}
      ${cap.length ? `<h3>Improvements</h3><table class="sum-table st-table"><tbody>${rows(cap)}<tr class="tot"><td colspan="3">Total</td><td></td><td class="num">${money(sum(cap))}</td></tr></tbody></table>` : ''}
      ${dep.length ? `<h3>Security deposits (held for tenants, not income)</h3><table class="sum-table st-table"><tbody>${rows(dep)}</tbody></table>` : ''}
      <table class="sum-table"><tbody>
        <tr><td>Income</td><td class="num">${money(T.income)}</td></tr>
        <tr><td>Expenses paid in cash</td><td class="num">(${money(T.expense - T.escrowPaid)})</td></tr>
        <tr><td>Mortgage principal and escrow</td><td class="num">(${money(T.principal + T.escrow)})</td></tr>
        <tr><td>Improvements</td><td class="num">(${money(T.capital)})</td></tr>
        <tr class="grand"><td>Cash left for the owner</td><td class="num">${money(T.cashFlow, { parens: true })}</td></tr>
      </tbody></table>
      <p class="muted tiny">From the owner's own records in Rental Property Tracker. Not an audited statement and not tax advice.</p>`;
  }

  /* ---------------- year-end ---------------- */
  function renderYearEnd() {
    if (!rep || !rep.props.length) { $('#yearend').innerHTML = '<p class="empty">Add a property and some entries to see the year-end summary.</p>'; return; }
    const se = R.scheduleE(rep);
    const P = rep.props;
    const head = `<tr><th>Line</th>${P.map(p => `<th class="num">${esc(p.name)}</th>`).join('')}${P.length > 1 ? '<th class="num">Total</th>' : ''}</tr>`;
    const row = (no, name, vals, total, cls) => `<tr class="${cls || ''}"><td><span class="muted">${no}</span> ${esc(name)}</td>${vals.map(v => `<td class="num">${v ? money(v, { parens: true }) : '<span class="muted">–</span>'}</td>`).join('')}${P.length > 1 ? `<td class="num">${money(total, { parens: true })}</td>` : ''}</tr>`;
    let body = '';
    se.lines.forEach((L, k) => { body += row(L.no, L.name, L.byProp, L.total, k === 0 ? 'tot' : 'ind'); });
    body += row('20', 'Total expenses', se.totalExp, se.totalExpAll, 'tot');
    body += row('21', 'Income or (loss)', se.net, se.netAll, 'grand');
    const extra = yearEndExtra(P);
    const units = rep.units.map(u => `<tr><td>${esc(u.propName)} · ${esc(u.name)}</td><td class="num">${C.fmtPct(u.T.occupancy, 0)}</td><td class="num">${money(u.T.income)}</td><td class="num">${money(u.T.expense)}</td><td class="num">${money(u.T.cashFlow, { parens: true })}</td><td class="num">${u.T.owed ? money(u.T.owed) : '–'}</td></tr>`).join('');
    const scope = ui.prop ? esc(prop(ui.prop).name) : 'All properties';
    $('#yearend').innerHTML = `
      <div class="sum-head"><div><h2>Rental income and expenses, ${ui.year}</h2><p>${scope}</p></div><p class="muted small">Grouped under IRS Schedule E line names · cash basis · ${rep.units.length} units</p></div>
      <table class="sum-table"><thead>${head}</thead><tbody>${body}</tbody></table>
      <h3>Not on those lines, but useful at tax time</h3>
      <table class="sum-table"><tbody>${extra.map(([n, v]) => `<tr class="ind"><td>${esc(n)}</td>${v.map(x => `<td class="num">${x ? money(x, { parens: true }) : '<span class="muted">–</span>'}</td>`).join('')}${P.length > 1 ? `<td class="num">${money(v.reduce((s, x) => s + x, 0), { parens: true })}</td>` : ''}</tr>`).join('')}</tbody></table>
      <h3>By unit</h3>
      <table class="sum-table"><thead><tr><th>Unit</th><th class="num">Occupied</th><th class="num">Income</th><th class="num">Expenses${data.settings.allocation !== 'none' ? ' (incl. share of property costs)' : ''}</th><th class="num">Cash flow</th><th class="num">Unpaid rent</th></tr></thead><tbody>${units}</tbody></table>
      <p class="muted tiny">Prepared from the owner's own entries in Rental Property Tracker. Depreciation is whatever you entered; nothing here is calculated for tax purposes. Fair rental days, personal use and other parts of the form aren't covered. Not tax advice; check with a tax professional.</p>`;
  }
  function yearEndRows() {
    const se = R.scheduleE(rep); const P = rep.props;
    const rows = [['Schedule E line', 'Name', ...P.map(p => p.name), 'Total']];
    se.lines.forEach(L => rows.push([L.no, L.name, ...L.byProp.map(v => v.toFixed(2)), L.total.toFixed(2)]));
    rows.push(['20', 'Total expenses', ...se.totalExp.map(v => v.toFixed(2)), se.totalExpAll.toFixed(2)]);
    rows.push(['21', 'Income or (loss)', ...se.net.map(v => v.toFixed(2)), se.netAll.toFixed(2)]);
    rows.push([]);
    // the same lines the screen lists under the Schedule E lines, so the files explain cash flow too
    for (const [name, vals] of yearEndExtra(P)) rows.push(['', name, ...vals.map(v => C.round2(v).toFixed(2)), C.round2(vals.reduce((a, b) => a + b, 0)).toFixed(2)]);
    return rows;
  }
  function yearEndExtra(P) {
    return [
      ['Mortgage principal paid', P.map(p => p.T.principal)],
      ['Capital improvements (usually depreciated, not deducted)', P.map(p => p.T.capital)],
      ['Mortgage escrow deposits', P.map(p => p.T.escrow)],
      ['Bills the lender paid from escrow (already in the lines above)', P.map(p => p.T.escrowPaid)],
      ['Security deposits received minus returned', P.map(p => p.T.deposits)],
      ['Cash flow after mortgage and improvements', P.map(p => p.T.cashFlow)]
    ];
  }

  /* ---------------- generic dialog ---------------- */
  function dialog(title, fields, note, okLabel) {
    return new Promise(resolve => {
      $('#dlgTitle').textContent = title;
      $('#dlgNote').textContent = note || '';
      $('#dlgOk').textContent = okLabel || 'Save';
      $('#dlgBody').innerHTML = fields.map(f => {
        if (f.type === 'checkbox') return `<label class="chk"><input id="df_${f.id}" type="checkbox" ${f.value ? 'checked' : ''}> ${esc(f.label)}</label>`;
        if (f.type === 'select') return `<label>${esc(f.label)} <select id="df_${f.id}">${f.html || f.options.map(([v, l]) => `<option value="${esc(v)}" ${v === f.value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
        return `<label>${esc(f.label)} <input id="df_${f.id}" type="${f.type || 'text'}" ${f.type === 'number' ? 'step="0.01" inputmode="decimal"' : ''} value="${esc(f.value == null ? '' : f.value)}"></label>`;
      }).join('');
      for (const f of fields) if (f.html && f.value) $('#df_' + f.id).value = f.value;
      const pf = fields.find(f => f.onchange === 'unit');
      if (pf) $('#df_' + pf.id).onchange = () => { $('#df_unitId').innerHTML = unitOptions($('#df_' + pf.id).value, ''); };
      const dlg = $('#dlg');
      const done = e => {
        $('#dlgForm').removeEventListener('submit', done); dlg.removeEventListener('cancel', cancel);
        if (!e.submitter || e.submitter.value !== 'ok') return resolve(null);
        const v = {}; for (const f of fields) { const el = $('#df_' + f.id); v[f.id] = f.type === 'checkbox' ? el.checked : el.value; }
        resolve(v);
      };
      const cancel = () => { $('#dlgForm').removeEventListener('submit', done); dlg.removeEventListener('cancel', cancel); resolve(null); };
      $('#dlgForm').addEventListener('submit', done);
      dlg.addEventListener('cancel', cancel);
      dlg.showModal();
      const first = $('#dlgBody input, #dlgBody select'); if (first) first.focus();
    });
  }

  /* ---------------- shell ---------------- */
  function wireLinks(root) {
    root.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); showTab(a.dataset.go); });
    root.querySelectorAll('[data-cell]').forEach(a => a.onclick = e => { e.preventDefault(); const [u, m] = a.dataset.cell.split('|'); openCell(u, m); });
  }
  function renderAll() {
    C.setCurrency(data.settings.currency);
    $('#currency').value = data.settings.currency || 'USD';
    renderHeader(); renderDash(); renderRoll(); renderAddForm(); renderLedgerFilters(); renderLedger(); renderSetup(); renderStatement(); renderYearEnd();
  }
  function showTab(name) {
    ui.tab = name;
    $$('.tabs [role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name ? 'true' : 'false'));
    $$('.panel').forEach(p => p.hidden = p.id !== 'tab-' + name);
    if (name === 'dash') renderDash();
    history.replaceState(null, '', '#' + name);
    window.scrollTo({ top: 0 });
  }
  let tt;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 4000); }

  function loadSample() {
    // the made-up year is last year, so the demo is a full year in the past; from Dec 20 it's this year
    const y = sampleYear(), s = S.build(y);
    data = fresh(); resetUndo(); data.properties = s.properties; data.leases = s.leases; data.txns = s.txns;
    ui.year = y; ui.prop = '';
    rebuild(); showTab('dash');
    toast('Loaded a made-up year for a duplex and a fourplex.');
  }

  function wire() {
    $$('.tabs [role=tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
    $('#btnUndo').onclick = undo;
    document.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      if ((e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) || document.querySelector('dialog[open]')) return;
      e.preventDefault(); undo();
    });
    $('.tabs').addEventListener('keydown', e => {
      const tabs = $$('.tabs [role=tab]'); const i = tabs.indexOf(document.activeElement);
      if (i < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); showTab(tabs[j].dataset.tab);
    });
    wireLinks($('#welcome'));
    $('#year').onchange = () => { ui.year = +$('#year').value; rebuild(); };
    $('#propFilter').onchange = () => { ui.prop = $('#propFilter').value; rebuild(); };
    $('#btnSample').onclick = () => { if (data.properties.length && !confirm('Replace your data with the sample? Back up first if you want to keep it.')) return; loadSample(); };
    $('#btnClear').onclick = () => { if (!confirm('Delete all properties, leases and entries from this browser? Back up first if you want to keep them.')) return; data = fresh(); resetUndo(); try { localStorage.removeItem(KEY); } catch (e) { } ui.prop = ''; rebuild(); showTab('dash'); };
    $('#btnBackup').onclick = () => C.download(`rental-tracker-backup-${TODAY}.json`, JSON.stringify({ app: 'rental-property-tracker', version: 1, data }, null, 1), 'application/json');
    $('#restoreFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const j = JSON.parse(await C.readFileText(f)); const d = j.data || j;
        if (!Array.isArray(d.properties) || !Array.isArray(d.txns) || !Array.isArray(d.leases)) throw new Error('bad');
        const okTx = t => t && C.parseDate(t.date) && R.CAT.has(t.cat) && isFinite(+t.amount);
        const clean = {
          properties: d.properties.filter(p => p && p.id && p.name).map(p => ({ id: String(p.id), name: String(p.name).slice(0, 120), value: Math.abs(+p.value) || 0, invested: Math.abs(+p.invested) || 0, loan: Math.abs(+p.loan) || 0, units: (p.units || []).filter(u => u && u.id).map(u => ({ id: String(u.id), name: String(u.name || 'Unit').slice(0, 60), rent: +u.rent || 0 })) })),
          leases: d.leases.filter(l => l && l.unitId && C.parseDate(l.start)).map(l => ({ id: String(l.id || C.uid()), unitId: String(l.unitId), tenant: String(l.tenant || '').slice(0, 80), start: C.parseDate(l.start), end: l.end ? C.parseDate(l.end) || '' : '', rent: Math.abs(+l.rent) || 0, deposit: Math.abs(+l.deposit) || 0, dueDay: Math.min(28, Math.max(1, Math.round(+l.dueDay) || 1)), lateFee: Math.abs(+l.lateFee) || 0, graceDays: l.graceDays == null ? 5 : Math.min(27, Math.max(0, Math.round(+l.graceDays) || 0)) })),
          txns: d.txns.filter(okTx).map(t => ({ id: String(t.id || C.uid()), date: C.parseDate(t.date), propId: String(t.propId), unitId: t.unitId ? String(t.unitId) : '', cat: t.cat, amount: Math.abs(+t.amount), memo: String(t.memo || '').slice(0, 200), ...(t.fromEscrow ? { fromEscrow: true } : {}) })),
          settings: Object.assign(fresh().settings, { allocation: ['rent', 'even', 'none'].includes((d.settings || {}).allocation) ? d.settings.allocation : 'rent', ownerName: typeof (d.settings || {}).ownerName === 'string' ? d.settings.ownerName.slice(0, 80) : '', currency: C.CURRENCIES.includes((d.settings || {}).currency) ? d.settings.currency : 'USD' })
        };
        if (data.properties.length && !confirm(`Replace what's here with the backup (${clean.properties.length} properties, ${clean.txns.length} entries)?`)) return;
        data = clean; resetUndo(); ui.prop = ''; ui.year = null; rebuild(); toast('Backup restored.');
      } catch (x) { toast("That isn't a backup file from this tool."); }
    };
    $('#aProp').onchange = () => { $('#aUnit').innerHTML = unitOptions($('#aProp').value, ''); };
    $('#aCat').onchange = () => {
      if ($('#aCat').value === 'rent' && $('#aUnit').value && !$('#aAmt').value) { const l = currentLease($('#aUnit').value); if (l) $('#aAmt').value = l.rent; }
    };
    $('#aUnit').onchange = $('#aCat').onchange;
    $('#aCat').addEventListener('change', () => { $('#aEscrowWrap').hidden = R.CAT.get($('#aCat').value).kind !== 'expense'; });
    $('#addForm').onsubmit = e => {
      e.preventDefault();
      if (!data.properties.length) { showTab('setup'); toast('Add a property first.'); return; }
      const amt = Math.abs(parseFloat($('#aAmt').value));
      if (!(amt > 0)) { toast('Enter an amount.'); return; }
      const date = $('#aDate').value;
      if (!C.parseDate(date)) { toast('Enter a date.'); return; }
      const cat = $('#aCat').value;
      const escrow = $('#aEscrow').checked && R.CAT.get(cat).kind === 'expense';
      const base = { propId: $('#aProp').value, unitId: $('#aUnit').value, cat, amount: amt, memo: $('#aMemo').value.trim() };
      if (escrow) base.fromEscrow = true;
      const dates = [date];
      if ($('#aRepeat').checked) for (let k = 1; R.addMonths(date, k).slice(0, 4) === date.slice(0, 4); k++) dates.push(R.addMonths(date, k));
      for (const d of dates) data.txns.push(Object.assign({ id: C.uid(), date: d }, base));
      if (+date.slice(0, 4) !== ui.year) ui.year = +date.slice(0, 4);
      sortTx(); $('#aAmt').value = ''; $('#aMemo').value = ''; $('#aRepeat').checked = false; $('#aEscrow').checked = false; rebuild();
      toast(dates.length > 1 ? `Added ${dates.length} monthly entries.` : 'Added.'); $('#aAmt').focus();
    };
    $('#btnSplit').onclick = () => {
      if (!data.properties.length) return;
      dialog('Split a mortgage payment', [
        { id: 'date', label: 'Date', type: 'date', value: TODAY },
        { id: 'propId', label: 'Property', type: 'select', options: data.properties.map(p => [p.id, p.name]), value: $('#aProp').value },
        { id: 'total', label: 'Total payment', type: 'number', value: '' },
        { id: 'interest', label: 'Interest part (from your statement)', type: 'number', value: '' },
        { id: 'escrow', label: 'Escrow part for taxes and insurance (if any)', type: 'number', value: '' }
      ], 'The rest is recorded as principal. Escrow goes in as a Mortgage escrow deposit, which counts in cash flow but not as an expense; when the lender pays your taxes or insurance from escrow, record that bill and tick "Paid by the lender from escrow".', 'Add').then(v => {
        if (!v) return;
        const total = +v.total, interest = +v.interest, escrow = +v.escrow || 0;
        if (!(total > 0) || !(interest >= 0) || escrow < 0 || interest + escrow > total) { toast('Check the amounts: interest and escrow can\'t be more than the payment.'); return; }
        const base = { date: v.date, propId: v.propId, unitId: '' };
        data.txns.push(Object.assign({ id: C.uid(), cat: 'mortgage_interest', amount: C.round2(interest), memo: 'Mortgage - interest part' }, base));
        data.txns.push(Object.assign({ id: C.uid(), cat: 'mortgage_principal', amount: C.round2(total - interest - escrow), memo: 'Mortgage - principal part' }, base));
        if (escrow) data.txns.push(Object.assign({ id: C.uid(), cat: 'escrow', amount: C.round2(escrow), memo: 'Mortgage - escrow' }, base));
        sortTx(); rebuild(); toast('Mortgage payment added in parts.');
      });
    };
    $('#btnSchedule').onclick = () => {
      if (!data.properties.length) return;
      const y = ui.year;
      dialog('Add a year of mortgage payments', [
        { id: 'propId', label: 'Property', type: 'select', options: data.properties.map(p => [p.id, p.name]), value: $('#aProp').value },
        { id: 'balance', label: 'Loan balance just before the first payment', type: 'number', value: '' },
        { id: 'rate', label: 'Interest rate (% per year)', type: 'number', value: '' },
        { id: 'payment', label: 'Monthly principal and interest (leave blank to work it out)', type: 'number', value: '' },
        { id: 'years', label: 'Years left on the loan (only needed if payment is blank)', type: 'number', value: '' },
        { id: 'first', label: 'First payment date', type: 'date', value: y + '-01-01' },
        { id: 'count', label: 'Number of payments', type: 'number', value: '12' },
        { id: 'escrow', label: 'Escrow per month (if any)', type: 'number', value: '' }
      ], 'Works for fixed-rate loans. Each payment becomes an interest entry and a principal entry. Lenders round a little differently, so check the year-end interest against your Form 1098 and adjust the last entry if needed.', 'Add payments').then(v => {
        if (!v) return;
        const bal = +v.balance, rate = +v.rate, count = Math.min(480, Math.round(+v.count || 0));
        let pay = +v.payment;
        if (!(bal > 0) || !(rate >= 0) || !(count > 0) || !C.parseDate(v.first)) { toast('Enter the balance, rate, first payment date and number of payments.'); return; }
        if (!(pay > 0)) { if (!(+v.years > 0)) { toast('Enter the monthly payment or the years left.'); return; } pay = R.paymentFor(bal, rate, Math.round(+v.years * 12)); }
        const res = R.amortize({ balance: bal, rate, payment: pay, first: v.first, count });
        if (res.error) { toast(res.error); return; }
        const esc2 = Math.max(0, +v.escrow || 0);
        for (const r of res.rows) {
          const base = { date: r.date, propId: v.propId, unitId: '' };
          data.txns.push(Object.assign({ id: C.uid(), cat: 'mortgage_interest', amount: r.interest, memo: 'Mortgage - interest part' }, base));
          data.txns.push(Object.assign({ id: C.uid(), cat: 'mortgage_principal', amount: r.principal, memo: `Mortgage - principal part (balance after: ${money(r.balance)})` }, base));
          if (esc2) data.txns.push(Object.assign({ id: C.uid(), cat: 'escrow', amount: C.round2(esc2), memo: 'Mortgage - escrow' }, base));
        }
        sortTx(); ui.year = +v.first.slice(0, 4); rebuild();
        const ti = res.rows.reduce((s, r) => s + r.interest, 0);
        toast(`Added ${res.rows.length} payments of ${money(pay)}: ${money(ti)} interest, balance after ${money(res.rows[res.rows.length - 1].balance)}.`);
      });
    };
    ['#fSearch', '#fCat', '#fUnit', '#fMonth'].forEach(s => $(s).addEventListener('input', () => { limit = 250; renderLedger(); }));
    $('#btnMore').onclick = () => { limit += 500; renderLedger(); };
    $('#btnRentMonth').onclick = () => {
      const mk = TODAY.slice(0, 7) <= ui.year + '-12' && TODAY.startsWith(String(ui.year)) ? TODAY.slice(0, 7) : ui.year + '-01';
      dialog("Record a month's rent", [{ id: 'month', label: 'Month', type: 'month', value: mk }], 'Adds one rent entry for every leased unit that has no rent recorded that month, at the lease amount (prorated for move-ins and move-outs). Fix any that were paid differently afterwards.', 'Record').then(v => {
        if (!v || !/^\d{4}-\d{2}$/.test(v.month)) return;
        const add = R.rentEntriesFor(data, v.month);
        if (!add.length) { toast('Every leased unit already has rent recorded for that month.'); return; }
        data.txns = data.txns.concat(add); sortTx(); ui.year = +v.month.slice(0, 4); rebuild();
        toast(`Recorded rent for ${add.length} unit${add.length > 1 ? 's' : ''}: ${money(add.reduce((s, t) => s + t.amount, 0))}.`);
      });
    };
    $('#importFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); };
    $('#importForm').addEventListener('submit', e => {
      if (!e.submitter || e.submitter.value !== 'ok' || !pending) { pending = null; return; }
      const add = pending.items.filter(i => i.include).map(i => ({ id: C.uid(), date: i.date, propId: i.unitId && unitOf(i.unitId) ? unitOf(i.unitId).p.id : pending.propId, unitId: i.unitId || '', cat: i.cat, amount: Math.abs(i.amount), memo: i.desc.slice(0, 200) }));
      data.txns = data.txns.concat(add); sortTx(); pending = null;
      if (add.length) ui.year = Math.max(...add.map(t => +t.date.slice(0, 4)));
      rebuild(); toast(`Added ${add.length} entries.`); showTab('ledger');
    });
    $('#btnExport').onclick = () => { const list = filteredTx(); C.download(`rental-entries-${ui.year}.csv`, C.toCSV(R.ledgerRows(data, list)), 'text/csv'); };
    $('#btnRollExport').onclick = () => C.download('rent-roll.csv', C.toCSV(R.rollRows(data)), 'text/csv');
    $('#btnIcs').onclick = () => {
      const cal = R.leaseCalendar(data, TODAY, 60);
      if (!cal.leases) { toast('No leases end from today on. Give a lease an end date to add it to the calendar.'); return; }
      C.download('lease-dates.ics', cal.text, 'text/calendar');
      toast(`Calendar file with ${cal.leases} lease ${cal.leases === 1 ? 'end' : 'ends'} and a renewal reminder 60 days before each. Open it to add the dates to your calendar app.`);
    };
    $('#rollFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let rows;
      if (/\.xls$/i.test(f.name)) {
        const t = C.legacyXlsToCSV(await C.readFileBuffer(f));
        if (!t) { toast(f.name + ' is an older Excel file. Save it as CSV or .xlsx first.'); return; }
        rows = C.parseCSV(t);
      } else if (/\.xls[xm]$/i.test(f.name)) {
        // a rent roll kept in Excel: read the first sheet
        try { rows = C.parseCSV(C.rowsToPlainCSV(await C.readXLSX(await C.readFileBuffer(f)))); }
        catch (x) { toast("That Excel file couldn't be read. Save it as CSV and try again."); return; }
      } else rows = C.parseCSV(await C.readFileText(f));
      if (rows.length < 2) { toast("That file doesn't have any rows."); return; }
      const clone = JSON.parse(JSON.stringify({ properties: data.properties, leases: data.leases }));
      const st = R.parseRoll(rows, clone);
      if (!st) { toast('The file needs at least a Unit column.'); return; }
      if (!confirm(`Add ${st.props} properties, ${st.units} units and ${st.leases} leases${st.skipped ? ` (${st.skipped} rows skipped as already there or incomplete${st.badDates ? `, ${st.badDates} with a lease end before its start` : ''})` : ''}?`)) return;
      data.properties = clone.properties; data.leases = clone.leases; rebuild();
      toast(`Imported ${st.units} units and ${st.leases} leases. Deposits aren't recorded as entries; add them on Income & expenses if you want them tracked.`);
    };
    $('#alloc').onchange = () => { data.settings.allocation = $('#alloc').value; rebuild(); };
    $('#currency').innerHTML = C.CURRENCIES.map(c => `<option>${c}</option>`).join('');
    $('#currency').onchange = () => { data.settings.currency = $('#currency').value; rebuild(); };
    $('#btnAddProp').onclick = () => dialog('Add a property', [{ id: 'name', label: 'Name or address', value: '' }, { id: 'units', label: 'Number of units', type: 'number', value: '1' }, { id: 'rent', label: 'Typical rent per unit', type: 'number', value: '' }]).then(v => {
      if (!v || !v.name.trim()) return;
      const n = Math.max(1, Math.min(200, Math.round(+v.units || 1)));
      const p = { id: C.uid(), name: v.name.trim(), units: [] };
      for (let i = 1; i <= n; i++) p.units.push({ id: C.uid(), name: n === 1 ? 'Main' : 'Unit ' + i, rent: +v.rent || 0 });
      data.properties.push(p); rebuild(); toast('Property added. Add a lease for each rented unit.');
    });
    $('#btnPrint').onclick = () => { showTab('yearend'); setTimeout(() => window.print(), 50); };
    $('#btnPrintSt').onclick = () => { showTab('statement'); setTimeout(() => window.print(), 50); };
    $('#stProp').onchange = () => { st.prop = $('#stProp').value; renderStatement(); };
    $('#stFrom').onchange = () => { st.from = $('#stFrom').value; if (st.to < st.from) st.to = st.from; renderStatement(); };
    $('#stTo').onchange = () => { st.to = $('#stTo').value; if (st.from > st.to) st.from = st.to; renderStatement(); };
    $('#btnExportYEX').onclick = () => {
      if (!rep || !rep.props.length) return;
      const ye = C.rowsToCells(yearEndRows());
      const bold = new Set([0]); ye.forEach((r, i) => { if (r[0] === '20' || r[0] === '21' || r[0] === '3') bold.add(i); });
      const units = [['Property', 'Unit', 'Occupied %', 'Rent due', 'Rent paid', 'Unpaid', 'Income', 'Expenses', 'Cash flow']].concat(rep.units.map(u => [u.propName, u.name, (u.T.occupancy == null ? '' : { v: Math.round(u.T.occupancy * 1000) / 10 }), { v: u.T.expected, money: true }, { v: u.T.collected, money: true }, { v: u.T.owed, money: true }, { v: u.T.income, money: true }, { v: u.T.expense, money: true }, { v: u.T.cashFlow, money: true }]));
      const entries = data.txns.filter(t => t.date.startsWith(String(ui.year)) && (!ui.prop || t.propId === ui.prop));
      const led = C.rowsToCells(R.ledgerRows(data, entries));
      // rent paid per unit per month, with what was due beside the total
      const M = rep.months;
      const roll = [['Property', 'Unit'].concat(M.map(m => C.monthLabel(m)), ['Paid', 'Due', 'Unpaid'])].concat(rep.units.map(u => [u.propName, u.name]
        .concat(M.map((m, i) => u.status[i] === 'vacant' && !u.collected[i] ? 'vacant' : { v: C.round2(u.collected[i]) }),
          [{ v: C.round2(u.collected.reduce((a, b) => a + b, 0)) }, { v: C.round2(u.T.expected) }, { v: C.round2(u.T.owed) }])));
      const bytes = C.toXLSX([
        { name: 'Year-end ' + ui.year, rows: ye, boldRows: bold, widths: [8, 38].concat(rep.props.map(() => 18), [16]) },
        { name: 'By unit', rows: units, widths: [24, 12, 11, 12, 12, 12, 12, 12, 12] },
        { name: 'Rent by month', rows: roll, widths: [24, 12].concat(M.map(() => 10), [12, 12, 12]) },
        ...forecastSheet(),
        { name: 'Entries', rows: led, widths: [11, 24, 12, 34, 12, 40, 10] }
      ]);
      C.download(`rental-year-end-${ui.year}.xlsx`, new Blob([bytes], { type: C.XLSX_TYPE }));
    };
    $('#btnExportYE').onclick = () => { if (rep && rep.props.length) C.download(`rental-year-end-${ui.year}.csv`, C.toCSV(yearEndRows()), 'text/csv'); };
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (ui.tab === 'dash') renderDash(); }, 200); });
  }

  restore();
  wire();
  compute();
  renderAll();
  save();
  const start = (location.hash || '').slice(1);
  if ((start === 'sample' || new URLSearchParams(location.search).has('sample')) && !data.properties.length) loadSample();
  else showTab(['dash', 'roll', 'ledger', 'setup', 'statement', 'yearend'].includes(start) ? start : 'dash');
})();
