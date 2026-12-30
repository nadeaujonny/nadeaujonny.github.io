import { isXlsx, readXlsx } from './xlsx.js';
import { setMoneyFormat, parseCSV, toObjects, toCSV, readBankFile, findRecurring, summarize, monthlyTrend, upcoming, toICS, CATEGORIES, shortDate, DAY, detectBankColumns, mergeFiles } from './core.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const STORE = 'subscription-tracker:v1';
const state = { showAllLooks: false, showAllUp: false, expanded: new Set(), files: [], decisions: {}, sample: false, result: null, search: '', sort: { key: 'yearly', dir: -1 }, pending: null };

try { state.decisions = JSON.parse(localStorage.getItem(STORE) || '{}').decisions || {}; } catch { }
const saveDecisions = () => { if (state.sample) return; try { localStorage.setItem(STORE, JSON.stringify({ decisions: state.decisions, currency: CUR })); } catch { } };

let CUR = 'USD';
try { CUR = JSON.parse(localStorage.getItem(STORE) || '{}').currency || 'USD'; } catch { }
let money, money0;
function setCurrency(c) { CUR = c; money = new Intl.NumberFormat(undefined, { style: 'currency', currency: c }); money0 = new Intl.NumberFormat(undefined, { style: 'currency', currency: c, maximumFractionDigits: 0 }); setMoneyFormat((x) => money.format(x)); }
setCurrency(CUR);
const m2 = (x) => money.format(x || 0), m0 = (x) => money0.format(Math.round(x || 0));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BADGE = { increase: 'Price up', intro: 'Intro ended', twice: 'Paying twice', unused: 'Unused?', double: 'Charged twice', overlap: 'Overlap', new: 'New', renewal: 'Renews soon' };

// ---------- loading ----------
async function addFiles(list) {
  for (const f of list) {
    const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    if (isXlsx(head) || /\.xlsx$/i.test(f.name)) {
      try {
        const x = await readXlsx(new Uint8Array(await f.arrayBuffer()));
        if (!x.rows.length) { toast(`${f.name} has no rows the tool could read.`); continue; }
        if (x.sheetCount > 1) toast(`Read the “${x.sheet}” sheet of ${f.name}.`);
        addText(f.name, toCSV(x.rows));
      } catch (e) { toast(`${f.name}: ${e.message}`); }
      continue;
    }
    if (/\.pdf$/i.test(f.name)) { toast(`${f.name} is a PDF. The Statement Converter can turn it into a CSV: see “How do I get a CSV” below.`); continue; }
    if (/\.xls$/i.test(f.name)) { toast(`${f.name} is an old-style Excel file. Open it in Excel or Sheets and save it as .xlsx or CSV.`); continue; }
    addText(f.name, await f.text());
  }
}
function addText(name, text, override) {
  if (state.files.some(f => f.text === text)) { toast(`${name} is already loaded.`); return; }
  const r = readBankFile(text, name, override);
  if (r.needsMapping) { showMapping(name, text, r); return; }
  if (!r.txns.length) { toast(`No transactions found in ${name}.`); return; }
  state.files.push({ name, text, ...r, override: override || {} });
  show();
}
function showMapping(name, text, r) {
  state.pending = { name, text };
  $('#mapIntro').textContent = `The tool couldn't tell which columns in ${name} hold the date, the description and the amount. Pick them here.`;
  const opts = (sel) => '<option value="">(none)</option>' + r.headers.map(h => `<option ${sel === h ? 'selected' : ''}>${esc(h)}</option>`).join('');
  $('#mapFields').innerHTML = [['date', 'Date *'], ['desc', 'Description *'], ['amount', 'Amount (one column)'], ['debit', 'Money out (if split)'], ['credit', 'Money in (if split)']]
    .map(([k, l]) => `<label>${l}<select data-col="${k}">${opts(r.cols[k])}</select></label>`).join('') +
    `<label>In the amount column, money going out is<select data-pol><option value="negative">Negative, like -12.99</option><option value="positive">Positive, like 12.99</option></select></label>`;
  $('#mapping').hidden = false; $('#start').hidden = true;
}
$('#applyMap').addEventListener('click', () => {
  const cols = {}; $$('#mapFields select[data-col]').forEach(s => { cols[s.dataset.col] = s.value || null; });
  const polarity = $('#mapFields select[data-pol]').value;
  const { name, text } = state.pending;
  $('#mapping').hidden = true; state.pending = null;
  addText(name, text, { cols, polarity });
  if (!state.files.length) $('#start').hidden = false;
});
$('#cancelMap').addEventListener('click', () => { $('#mapping').hidden = true; state.pending = null; if (!state.files.length) $('#start').hidden = false; });

async function loadSample() {
  state.sample = true; state.files = [];
  const text = await fetch('sample/sample-checking.csv').then(r => r.text());
  addText('Sample checking account (made up)', text);
}
$('#sample').addEventListener('click', loadSample);
const drop = $('#drop');
drop.addEventListener('click', () => $('#bankFile').click());
drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#bankFile').click(); } });
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
const real = (files) => { if (state.sample) { state.sample = false; state.files = []; try { state.decisions = JSON.parse(localStorage.getItem(STORE) || '{}').decisions || {}; } catch { state.decisions = {}; } } addFiles(files); };
drop.addEventListener('drop', e => real(e.dataTransfer.files));
$('#bankFile').addEventListener('change', e => { real(e.target.files); e.target.value = ''; });
$('#moreFiles').addEventListener('change', e => { real(e.target.files); e.target.value = ''; });
$('#reset').addEventListener('click', () => { state.files = []; if (state.sample) { state.sample = false; state.decisions = {}; try { state.decisions = JSON.parse(localStorage.getItem(STORE) || '{}').decisions || {}; } catch { } } $('#app').hidden = true; $('#start').hidden = false; window.scrollTo({ top: 0 }); });

$('#fileList').addEventListener('change', e => {
  if (e.target.id === 'currency') { setCurrency(e.target.value); saveDecisions(); show(); return; }
  const i = e.target.dataset.pol; if (i == null) return;
  const f = state.files[+i];
  const r = readBankFile(f.text, f.name, { ...f.override, polarity: e.target.value });
  state.files[+i] = { ...f, ...r, override: { ...f.override, polarity: e.target.value } };
  show();
});
$('#fileList').addEventListener('click', e => {
  const i = e.target.dataset.rm; if (i == null) return;
  state.files.splice(+i, 1);
  if (!state.files.length) { $('#reset').click(); return; }
  show();
});

// ---------- render ----------
function show() {
  $('#start').hidden = true; $('#app').hidden = false;
  const merged = mergeFiles(state.files);
  const txns = merged.txns;
  state.skipped = merged.skipped;
  const catOf = (s) => state.decisions['cat:' + s.id];
  const force = new Set(Object.keys(state.decisions).filter(k => k.startsWith('force:') && state.decisions[k]).map(k => k.slice(6)));
  state.result = findRecurring(txns, { force });
  for (const s of state.result.series) if (catOf(s) && CATEGORIES[catOf(s)]) s.category = catOf(s);
  for (const s of state.result.series) { const nm = state.decisions['name:' + s.id]; if (nm) { s.bankName = s.name; s.name = nm; } }
  render();
}
function decisionOf(s) { return state.decisions[s.id] || ''; }
function render() {
  const r = state.result; if (!r) return;
  const series = r.series.filter(s => decisionOf(s) !== 'hide');
  renderFiles(r);
  const S = summarize(series, state.decisions);
  const spanDays = r.asOf && r.from ? Math.round((r.asOf - r.from) / DAY) : 0;
  const warn = state.files.flatMap(f => f.warnings);
  for (const k of state.skipped || []) warn.push(`Skipped ${k.count} rows in ${k.name} that were already in another file (the dates overlap), so nothing is counted twice.`);
  if (!r.series.length && state.files.some(f => f.cols.amount && !f.cols.debit)) warn.push('Nothing repeating was found. If your bank writes money going out as a positive number, switch “money out is” above.');
  if (spanDays && spanDays < 330) warn.push(`Your file covers ${spanDays} days. Yearly charges only show up once they've charged twice, so a file of 13 months or more finds more.`);
  $('#warnings').innerHTML = warn.map(w => `<li>${esc(w)}</li>`).join('');
  const k = [
    ['Subscriptions', m0(S.subsYearly) + '/yr', `${S.subsCount} active · ${m0(S.subsMonthly)} a month`, 'hero'],
    ['Recurring bills', m0(S.billsYearly) + '/yr', `${S.billsCount} bills · ${m0(S.billsMonthly)} a month`],
    ['Worth a look', String(S.flaggedCount), 'flagged below'],
    ['Price rises', m0(S.increasesYearly) + '/yr', 'extra you pay since prices went up'],
    ['If you cancel', m0(S.cancelYearly) + '/yr', S.cancelCount ? `${S.cancelCount} marked to cancel` : 'mark charges below'],
    ['File covers', spanDays ? `${Math.round(spanDays / 30.44)} months` : '–', r.from ? `${shortDate(r.from)} to ${shortDate(r.asOf)}` : ''],
  ];
  $('#kpis').innerHTML = k.map(([l, v, n, c]) => `<div class="kpi ${c || ''}"><div class="label">${l}</div><div class="value">${v}</div><div class="note">${esc(n)}</div></div>`).join('');
  const hidden = r.series.filter(s => decisionOf(s) === 'hide').length;
  $('#unhide').hidden = !hidden; $('#unhide').textContent = `Bring back ${hidden} hidden`;
  renderLooks(series);
  renderTable(series);
  renderUpcoming(series, r.asOf);
  renderTrend(series);
  renderCats(series);
  renderBills(series);
  renderEnded(S.ended);
  renderMaybe(r);
  $('#saveBanner').innerHTML = S.cancelCount ? `Cancelling the ${S.cancelCount} you marked would save about ${m0(S.cancelYearly)} a year (${m0(S.cancelYearly / 12)} a month). <button class="btn small" id="cancelList">Download cancel list</button>` : '';
}
function renderFiles(r) {
  $('#fileList').innerHTML = state.files.map((f, i) => `<span class="chip">${esc(f.name)} · ${f.txns.length} rows
    ${f.cols.amount && !f.cols.debit ? `<label class="polarity">money out is <select data-pol="${i}" aria-label="Sign of money going out in ${esc(f.name)}"><option value="negative" ${f.polarity === 'negative' ? 'selected' : ''}>negative</option><option value="positive" ${f.polarity === 'positive' ? 'selected' : ''}>positive</option></select></label>` : ''}
    ${state.sample ? '' : `<button class="x" data-rm="${i}" aria-label="Remove ${esc(f.name)}">×</button>`}</span>`).join('') +
    `<label class="polarity">currency <select id="currency" aria-label="Currency">${['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'NZD', 'INR', 'JPY', 'MXN', 'SGD', 'CHF', 'SEK', 'NOK', 'DKK', 'ZAR', 'BRL'].map(c => `<option ${c === CUR ? 'selected' : ''}>${c}</option>`).join('')}</select></label>` + (state.sample ? '<span class="chip" style="background:var(--warn-soft)">Sample data: nothing is saved</span>' : '');
}
const decideHTML = (s, withHide = false) => `<span class="decide" role="group" aria-label="Decision for ${esc(s.name)}">${[['keep', 'Keep'], ['cancel', 'Cancel'], ...(withHide ? [['hide', 'Not a subscription']] : [])].map(([d, l]) => `<button data-id="${esc(s.id)}" data-d="${d}" class="${decisionOf(s) === d ? 'on' : ''}" aria-pressed="${decisionOf(s) === d}">${l}</button>`).join('')}</span>`;
function renderLooks(series) {
  const rank = { double: 0, twice: 0, unused: 1, increase: 2, intro: 3, new: 3, overlap: 4, renewal: 5 };
  const list = series.filter(s => s.active && s.flags.some(f => f.type in rank))
    .sort((a, b) => Math.min(...a.flags.map(f => rank[f.type] ?? 9)) - Math.min(...b.flags.map(f => rank[f.type] ?? 9)) || b.yearly - a.yearly);
  const shown = state.showAllLooks ? list : list.slice(0, 6);
  $('#looks').innerHTML = shown.map(s => `<div class="look"><div class="head"><strong>${esc(s.name)}</strong><span class="cost">${m2(s.lastAmount)} <span class="fine">${esc(s.cadence.label.toLowerCase())}</span></span></div>
    <ul>${s.flags.filter(f => f.type in rank).map(f => `<li>${esc(f.text)}</li>`).join('')}</ul>
    ${s.tip ? `<p class="tip">${esc(s.tip)}</p>` : ''}
    <div class="row between wrap gap"><span class="fine">${m0(s.yearly)} a year</span>${decideHTML(s)}</div></div>`).join('') + (list.length > 6 ? `<button class="btn small ghost" id="moreLooks">${state.showAllLooks ? 'Show fewer' : `Show all ${list.length}`}</button>` : '') || '<p class="fine">Nothing stands out. No price rises, double charges or overlaps found.</p>';
}
const COLS = [['name', 'Subscription', false], ['cadence', 'How often', false], ['last', 'Last charge', true], ['next', 'Next expected', true], ['monthly', 'Per month', true], ['yearly', 'Per year', true], ['flags', '', false], ['decide', 'Your call', false]];
function renderTable(series) {
  const q = state.search.trim().toLowerCase();
  let rows = series.filter(s => s.active && s.kind === 'subscription');
  if (q) rows = rows.filter(s => (s.name + ' ' + s.sample + ' ' + CATEGORIES[s.category]).toLowerCase().includes(q));
  const { key, dir } = state.sort;
  const val = (s) => key === 'name' ? s.name.toLowerCase() : key === 'cadence' ? s.cadence.days : key === 'last' ? s.last.getTime() : key === 'next' ? s.nextDate.getTime() : s[key];
  rows.sort((a, b) => { const x = val(a), y = val(b); return dir * (typeof x === 'string' ? x.localeCompare(y) : x - y); });
  $('#subsTable thead').innerHTML = '<tr>' + COLS.map(([k, l, num]) => ['flags', 'decide'].includes(k) ? `<th>${l}</th>` : `<th class="sortable ${num ? 'num' : ''}" tabindex="0" data-sort="${k}">${l}${key === k ? ` <span class="arrow">${dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('') + '</tr>';
  $('#subsTable tbody').innerHTML = rows.map(s => `<tr class="${decisionOf(s) === 'cancel' ? 'cancelled' : ''}">
    <td class="name"><button class="expand" data-x="${esc(s.id)}" aria-expanded="${state.expanded.has(s.id)}" aria-label="Show charges for ${esc(s.name)}">${state.expanded.has(s.id) ? '▾' : '▸'}</button>${esc(s.name)}<span class="cat"><select class="catsel" data-cat="${esc(s.id)}" aria-label="Category for ${esc(s.name)}">${Object.entries(CATEGORIES).filter(([k]) => !['phone', 'utilities', 'insurance'].includes(k)).map(([k, v]) => `<option value="${k}" ${k === s.category ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>${s.confidence === 'medium' ? ' · likely' : ''} · “${esc(s.sample.slice(0, 40))}”</span></td>
    <td>${esc(s.cadence.label)}</td><td class="num">${m2(s.lastAmount)}<span class="cat">${shortDate(s.last)}</span></td><td class="num">${shortDate(s.nextDate)}</td>
    <td class="num">${m2(s.monthly)}</td><td class="num"><strong>${m2(s.yearly)}</strong></td>
    <td><span class="badges">${[...new Set(s.flags.map(f => f.type))].filter(t => BADGE[t]).map(t => `<span class="badge b-${t}">${BADGE[t]}</span>`).join('')}</span></td>
    <td>${decideHTML(s, true)}</td></tr>${state.expanded.has(s.id) ? `<tr class="detail"><td colspan="8">${historyHTML(s)}</td></tr>` : ''}`).join('') || '<tr><td colspan="8">No subscriptions found.</td></tr>';
  const tot = rows.reduce((a, s) => [a[0] + s.monthly, a[1] + s.yearly], [0, 0]);
  $('#subsTable tfoot').innerHTML = rows.length ? `<tr><td>${rows.length} subscriptions</td><td></td><td></td><td></td><td class="num">${m2(tot[0])}</td><td class="num">${m2(tot[1])}</td><td></td><td></td></tr>` : '';
}
$('#subsTable').addEventListener('click', e => {
  const x = e.target.closest('button.expand');
  if (x) { const id = x.dataset.x; state.expanded.has(id) ? state.expanded.delete(id) : state.expanded.add(id); render(); return; }
  const th = e.target.closest('th[data-sort]'); if (!th) return;
  const k = th.dataset.sort;
  state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : (k === 'name' || k === 'next' ? 1 : -1) };
  render();
});
$('#unhide').addEventListener('click', () => { for (const k of Object.keys(state.decisions)) if (state.decisions[k] === 'hide') delete state.decisions[k]; saveDecisions(); render(); });
$('#subsTable').addEventListener('change', e => {
  const rn = e.target.dataset.rn;
  if (rn) { const v = e.target.value.trim(); if (v) state.decisions['name:' + rn] = v; else delete state.decisions['name:' + rn]; saveDecisions(); show(); return; }
  const id = e.target.dataset.cat; if (!id) return; state.decisions['cat:' + id] = e.target.value; saveDecisions(); show(); });
$('#subsTable').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('th[data-sort]')) { e.preventDefault(); e.target.click(); } });
$('#print').addEventListener('click', () => window.print());
$('#search').addEventListener('input', e => { state.search = e.target.value; render(); });
document.addEventListener('click', e => {
  if (e.target.id === 'cancelList') {
    const list = state.result.series.filter(s => s.active && decisionOf(s) === 'cancel').sort((a, b) => a.nextDate - b.nextDate);
    download('cancel-list.csv', toCSV([['name', 'cancel_before', 'amount', 'how_often', 'saves_per_year', 'bank_description'], ...list.map(s => [s.name, s.nextDate.toISOString().slice(0, 10), s.lastAmount.toFixed(2), s.cadence.label, s.yearly.toFixed(2), s.sample])]), 'text/csv');
    return;
  }
  if (e.target.id === 'moreLooks') { state.showAllLooks = !state.showAllLooks; render(); return; }
  if (e.target.id === 'moreUp') { state.showAllUp = !state.showAllUp; render(); return; }
  const b = e.target.closest('.decide button'); if (!b) return;
  const id = b.dataset.id, d = b.dataset.d;
  state.decisions[id] = state.decisions[id] === d ? '' : d;
  if (!state.decisions[id]) delete state.decisions[id];
  saveDecisions(); render();
  if (d === 'hide' && state.decisions[id]) toast('Left out of the totals. Use “Bring back hidden” to undo.');
});

// Every charge in the file for one subscription: a dot per charge (height = amount) and the list.
function historyHTML(s) {
  const ch = s.charges;
  const W = 560, H = 80, P = 10, L = 56;
  const t0 = ch[0].date.getTime(), t1 = Math.max(ch[ch.length - 1].date.getTime(), t0 + DAY);
  const hi0 = Math.max(...ch.map(c => c.amount)), lo0 = Math.min(...ch.map(c => c.amount));
  const pad = Math.max((hi0 - lo0) * 0.3, hi0 * 0.08, 0.5);
  const amax = hi0 + pad, amin = Math.max(0, lo0 - pad);
  const x = (t) => L + (W - L - P) * (t - t0) / (t1 - t0), y = (a) => H - P - (H - 2 * P) * (a - amin) / ((amax - amin) || 1);
  const labels = [...new Set([lo0, hi0])].map(v => `<text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" class="axis">${m2(v)}</text><line x1="${L}" x2="${W - P}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-dasharray="3 3"/>`).join('');
  const dots = ch.map(c => `<circle cx="${x(c.date.getTime()).toFixed(1)}" cy="${y(c.amount).toFixed(1)}" r="4" fill="${c.doubleCharged || c.dupes > 1 ? 'var(--warn)' : 'var(--accent)'}" data-tip="${shortDate(c.date)}: ${m2(c.amount)}${c.doubleCharged || c.dupes > 1 ? ' (charged twice)' : ''}"/>`).join('');
  const line = `<polyline points="${ch.map(c => x(c.date.getTime()).toFixed(1) + ',' + y(c.amount).toFixed(1)).join(' ')}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`;
  const list = ch.slice().reverse().slice(0, 24).map(c => `<li><span>${shortDate(c.date)}</span><span class="num">${m2(c.amount)}${c.doubleCharged ? ` ×${1 + c.doubleCharged.length}` : c.dupes > 1 ? ` ×${c.dupes}` : ''}</span><span class="fine">${esc((c.desc || '').slice(0, 60))}</span></li>`).join('');
  return `<div class="history"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Charges over time for ${esc(s.name)}" style="max-width:${W}px">${labels}${line}${dots}</svg>
    <label class="rename fine">Call it <input data-rn="${esc(s.id)}" value="${esc(s.name)}" maxlength="40" aria-label="Your name for ${esc(s.name)}"></label>${s.bankName ? ` <span class="fine">(the tool called it ${esc(s.bankName)})</span>` : ''}
    <p class="fine">${ch.length} charges from ${shortDate(ch[0].date)} to ${shortDate(ch[ch.length - 1].date)}, ${m2(s.paidInFile)} in total. ${s.tip ? esc(s.tip) : ''}</p>
    <ul class="charges">${list}</ul>${ch.length > 24 ? `<p class="fine">Showing the newest 24.</p>` : ''}</div>`;
}
function renderUpcoming(series, asOf) {
  const items = upcoming(series.filter(s => decisionOf(s) !== 'cancel'), asOf, 45);
  $('#upNote').textContent = `Expected in the 45 days after ${shortDate(asOf)}, the last day in your file. Dates are worked out from past charges, so they can be a day or two off.`;
  const shownUp = state.showAllUp ? items : items.slice(0, 10);
  $('#upcoming').innerHTML = shownUp.map(it => `<li><span class="when">${MON[it.date.getUTCMonth()]} ${it.date.getUTCDate()}</span><span>${esc(it.s.name)}${it.s.cadence.days >= 300 ? ' <span class="badge b-renewal">yearly</span>' : ''}</span><span class="amt">${it.s.kind === 'bill' ? '~' : ''}${m2(it.amount)}</span></li>`).join('') + (items.length > 10 ? `<li><button class="btn small ghost" id="moreUp">${state.showAllUp ? 'Show fewer' : `Show all ${items.length}, ${m0(items.reduce((a, i) => a + i.amount, 0))} in total`}</button></li>` : '') || '<li>Nothing expected.</li>';
  state.upcomingItems = items;
}
$('#ics').addEventListener('click', () => {
  if (!state.upcomingItems?.length) { toast('Nothing to add.'); return; }
  download('upcoming-charges.ics', toICS(state.upcomingItems), 'text/calendar');
});
function chartWidth(sel, fallback) { const w = $(sel)?.clientWidth || 0; return w > 200 ? Math.round(w) : fallback; }
let resizeT; window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (state.result) render(); }, 200); });
function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
function renderTrend(series) {
  const ms = monthlyTrend(series.filter(s => decisionOf(s) !== 'hide'));
  if (!ms.length) { $('#trend').innerHTML = ''; return; }
  const W = chartWidth('#trend', 600), H = 210, L = 46, R = 8, T = 10, B = 26;
  const max = niceMax(Math.max(...ms.map(m => m.subs + m.bills)));
  const y = v => T + (H - T - B) * (1 - v / max);
  const bw = (W - L - R) / ms.length;
  let svg = [0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(max * f) + 4}" text-anchor="end">${m0(max * f)}</text>`).join('');
  ms.forEach((m, i) => {
    const x = L + i * bw + bw * 0.15, w = bw * 0.7;
    const tip = `${MON[+m.month.slice(5) - 1]} ${m.month.slice(0, 4)}: subscriptions ${m2(m.subs)}, bills ${m2(m.bills)}`;
    svg += `<rect x="${x}" y="${y(m.subs)}" width="${w}" height="${y(0) - y(m.subs)}" fill="var(--accent)" rx="2" data-tip="${tip}"/><rect x="${x}" y="${y(m.subs + m.bills)}" width="${w}" height="${y(m.subs) - y(m.subs + m.bills)}" fill="color-mix(in srgb, var(--c-cogs) 45%, transparent)" rx="2" data-tip="${tip}"/>`;
    if (ms.length <= 14 || i % Math.ceil(ms.length / 12) === 0) svg += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${MON[+m.month.slice(5) - 1]}${m.month.slice(5) === '01' ? " '" + m.month.slice(2, 4) : ''}</text>`;
  });
  $('#trend').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Recurring charges by month: ' + ms.map(m => `${MON[+m.month.slice(5) - 1]} ${m.month.slice(0, 4)} subscriptions ${m0(m.subs)}, bills ${m0(m.bills)}`).join('; '))}">${svg}</svg><div class="legend"><span><i style="background:var(--accent)"></i>Subscriptions</span><span><i style="background:color-mix(in srgb, var(--c-cogs) 45%, transparent)"></i>Bills</span></div>`;
}
function renderCats(series) {
  const by = new Map();
  for (const s of series) if (s.active && s.kind === 'subscription' && decisionOf(s) !== 'cancel') by.set(s.category, (by.get(s.category) || 0) + s.yearly);
  const list = [...by.entries()].sort((a, b) => b[1] - a[1]);
  if (!list.length) { $('#cats').innerHTML = ''; return; }
  const W = chartWidth('#cats', 600), rowH = 24, L = Math.min(170, W * 0.42), R = 64, H = list.length * rowH + 4;
  const max = list[0][1];
  $('#cats').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Yearly subscription cost by category: ' + list.map(([c, v]) => `${CATEGORIES[c] || c} ${m0(v)}`).join('; '))}">${list.map(([c, v], i) => `<text x="${L - 8}" y="${i * rowH + 17}" text-anchor="end" style="fill:var(--ink2)">${esc(CATEGORIES[c])}</text><rect x="${L}" y="${i * rowH + 5}" width="${Math.max(2, v / max * (W - L - R))}" height="${rowH - 9}" rx="3" fill="var(--accent)" data-tip="${esc(CATEGORIES[c])}: ${m0(v)} a year"/><text x="${L + v / max * (W - L - R) + 6}" y="${i * rowH + 17}">${m0(v)}</text>`).join('')}</svg>`;
}
function renderBills(series) {
  const bills = series.filter(s => s.active && s.kind === 'bill');
  $('#billsHint').textContent = bills.length ? `${bills.length} found, about ${m0(bills.reduce((a, s) => a + s.yearly, 0))} a year` : 'none found';
  $('#billsTable tbody').innerHTML = bills.map(s => { const a = s.charges.map(c => c.amount); return `<tr><td class="name">${esc(s.name)}<span class="cat">“${esc(s.sample.slice(0, 40))}”</span></td><td>${esc(s.cadence.label)}</td><td class="num">${m2(s.lastAmount)}<span class="cat">${shortDate(s.last)}</span></td><td class="num">${m2(s.typical)}</td><td class="num">${m2(s.yearly)}</td><td class="num">${m2(Math.min(...a))} – ${m2(Math.max(...a))}</td></tr>`; }).join('');
}
function renderMaybe(r) {
  const forced = r.series.filter(s => s.confidence === 'yours');
  const c = r.candidates || [];
  $('#maybeCard').hidden = !c.length && !forced.length;
  $('#maybeHint').textContent = `${c.length} to check${forced.length ? `, ${forced.length} counted by you` : ''}`;
  $('#maybeTable tbody').innerHTML = forced.map(s => `<tr><td class="name">${esc(s.name)}<span class="cat">counted by you</span></td><td class="num">${m2(s.lastAmount)}</td><td class="num">${s.charges.length}</td><td class="num">${shortDate(s.last)}</td><td><button class="btn small" data-force="${esc(s.key)}">Don't count</button></td></tr>`).join('') +
    c.map(x => `<tr><td class="name">${esc(x.name)}<span class="cat">${x.yearly ? `maybe a yearly plan, would renew around ${shortDate(x.renews)} · ` : ''}“${esc(x.sample.slice(0, 40))}”</span></td><td class="num">${m2(x.amount)}</td><td class="num">${x.count}</td><td class="num">${shortDate(x.last)}</td><td><button class="btn small" data-force="${esc(x.key)}">Count it</button></td></tr>`).join('');
}
$('#maybeTable').addEventListener('click', e => {
  const k = e.target.dataset.force; if (!k) return;
  const id = 'force:' + k;
  if (state.decisions[id]) delete state.decisions[id]; else state.decisions[id] = 'yes';
  saveDecisions(); show();
});
function renderEnded(ended) {
  $('#endedCard').hidden = !ended.length;
  $('#endedHint').textContent = `${ended.length} that stopped charging`;
  $('#endedTable tbody').innerHTML = ended.map(s => `<tr><td class="name">${esc(s.name)}</td><td>${esc(s.cadence.label)}</td><td class="num">${m2(s.lastAmount)}<span class="cat">${shortDate(s.last)}</span></td><td class="num">${m2(s.paidInFile)}</td></tr>`).join('');
}
$('#exportCsv').addEventListener('click', () => {
  const r = state.result; if (!r) return;
  const rows = [['name', 'kind', 'category', 'how_often', 'last_charge_date', 'last_amount', 'next_expected', 'per_month', 'per_year', 'active', 'flags', 'your_call', 'bank_description'],
    ...r.series.map(s => [s.name, s.kind, CATEGORIES[s.category], s.cadence.label, s.last.toISOString().slice(0, 10), s.lastAmount.toFixed(2), s.nextDate.toISOString().slice(0, 10), s.monthly.toFixed(2), s.yearly.toFixed(2), s.active ? 'yes' : 'no', s.flags.map(f => f.text).join(' | '), decisionOf(s), s.sample])];
  download('recurring-charges.csv', toCSV(rows), 'text/csv');
});

// ---------- helpers ----------
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
let toastEl;
function toast(msg) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'tip'; toastEl.setAttribute('role', 'status'); toastEl.style.cssText = 'left:50%;bottom:24px;transform:translateX(-50%);position:fixed;max-width:90vw;font-size:.9rem;padding:10px 14px'; document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toastEl._t); toastEl._t = setTimeout(() => { toastEl.hidden = true; }, 4200);
}
const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; document.body.appendChild(tip);
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('[data-tip]');
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.dataset.tip; tip.hidden = false;
  tip.style.left = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
});
if (new URLSearchParams(location.search).has('sample')) loadSample();
// Statements read by the Statement Converter arrive through this browser tab only
if (location.hash === '#converted') {
  let got = null; try { got = JSON.parse(sessionStorage.getItem('converted-statements')); sessionStorage.removeItem('converted-statements'); } catch { }
  history.replaceState(null, '', location.pathname);
  if (Array.isArray(got)) for (const f of got) addText(String(f.name), String(f.text), { polarity: 'negative' });
}
