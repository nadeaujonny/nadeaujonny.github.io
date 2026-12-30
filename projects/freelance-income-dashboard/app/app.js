import * as C from './core.js';
import { sampleState } from './sample.js';

const KEY = 'freelanceledger.v1';
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const dlg = $('#dlg');
// Escape closes a dialog without setting returnValue, so clear the last one before each open;
// otherwise Escape could repeat the previous action (a delete, an import).
{ const open = dlg.showModal; dlg.showModal = function () { this.returnValue = ''; return open.call(this); }; }
const TABS = ['dashboard', 'time', 'invoices', 'payments', 'expenses', 'clients', 'taxes', 'data'];
const EXP_CATS = ['Software', 'Supplies', 'Equipment', 'Phone & internet', 'Advertising', 'Travel', 'Education', 'Fees', 'Rent or office', 'Other'];
const COLORS = ['#2563eb', '#9333ea', '#c2410c', '#0891b2', '#15803d', '#db2777', '#ca8a04', '#4b5563'];

const todayIso = () => C.iso(new Date());
let state = load();
const ui = { tab: 'dashboard', clientFilter: '', timeLimit: 60, payLimit: 60, expLimit: 60 };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const st = C.normalizeState(JSON.parse(raw));
      // Sample data saved before retainers existed: give the sample client its retainer.
      const sample = new Map(sampleState().clients.map(c => [c.id, c]));
      for (const c of st.clients) {
        const s0 = sample.get(c.id);
        if (s0?.retainerAmount && s0.name === c.name && c.retainerAmount === undefined) Object.assign(c, { retainerAmount: s0.retainerAmount, retainerLabel: s0.retainerLabel, retainerDay: s0.retainerDay, retainerStart: s0.retainerStart });
      }
      return st;
    }
  }
  catch (e) { console.warn('Could not read saved data', e); }
  return C.normalizeState(sampleState());
}
let saveTimer;
// Undo: every save keeps the version before it (up to 30), so an accidental delete or import can be taken back.
let lastSaved = JSON.stringify(state);
const undoStack = [];
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 150);
}
function flush() {
  clearTimeout(saveTimer);
  const now = JSON.stringify(state);
  if (now === lastSaved) return;
  undoStack.push(lastSaved);
  if (undoStack.length > 30) undoStack.shift();
  lastSaved = now;
  try { localStorage.setItem(KEY, now); } catch { toast('Could not save in this browser (storage full or blocked).'); }
  updateUndo();
}
function undo() {
  flush();
  const prev = undoStack.pop();
  if (!prev) { toast('Nothing to undo'); return; }
  state = C.normalizeState(JSON.parse(prev));
  lastSaved = prev;
  try { localStorage.setItem(KEY, prev); } catch {}
  updateUndo();
  render();
  toast('Undone');
}
function updateUndo() { const b = document.getElementById('undo-btn'); if (b) b.disabled = !undoStack.length; }
// Enter in a dialog field means the dialog's main button (Save, Add...), never the first button in the form.
dlg.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), select')) return;
  const primary = e.target.closest('[data-enter-scope]')?.querySelector('[data-enter-default]') || dlg.querySelector('.df .btn.primary');
  if (!primary) return;
  e.preventDefault();
  primary.click();
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea, select, dialog')) { e.preventDefault(); undo(); }
});
function commit() { save(); render(); }
window.addEventListener('pagehide', flush);

const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function money(v, digits = 2) {
  if (v == null || !Number.isFinite(v)) return '–';
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: state.settings.currency || 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v); }
  catch { return v.toFixed(digits); }
}
const pct = (v, d = 0) => v == null || !Number.isFinite(v) ? '–' : (v * 100).toFixed(d) + '%';
const hrs = (v) => Number.isFinite(v) ? (Math.round(v * 100) / 100).toLocaleString() : '–';
const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const n2 = (v) => v === '' || v == null || !Number.isFinite(+v) ? '' : String(Math.round(+v * 1000) / 1000);
const fmtDate = (s) => { if (!s) return ''; const d = C.fromIso(s); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
const monthLabel = (k) => C.fromIso(k + '-01').toLocaleDateString(undefined, { month: 'short' });
const clientName = (id) => state.clients.find(c => c.id === id)?.name || (id ? 'Unknown client' : 'No client');
const clientColor = (id) => { const c = state.clients.find(c => c.id === id); if (c?.color && /^#[0-9a-f]{3,8}$/i.test(c.color)) return c.color; const k = state.clients.findIndex(c => c.id === id); return COLORS[(k < 0 ? 7 : k) % COLORS.length]; };
const range = () => { const p = state.settings.period || 'ytd'; const t = todayIso(); return p === 'lastyear' ? C.periodRange('year', t, +t.slice(0, 4) - 1) : C.periodRange(p, t); };

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }

// ---------- routing & render ----------
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
// Arrow keys move between tabs (WAI-ARIA tabs pattern).
document.querySelector('nav.tabs [role="tablist"]').addEventListener('keydown', (e) => {
  const tabs = [...document.querySelectorAll('nav.tabs button')];
  const i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  let j = null;
  if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = tabs.length - 1;
  if (j == null) return;
  e.preventDefault();
  tabs[j].focus();
  go(tabs[j].dataset.tab);
  tabs[j].focus();
});
function go(tab) {
  ui.tab = tab; history.replaceState(null, '', '#' + tab); render(); view.focus({ preventScroll: true }); window.scrollTo({ top: 0 });
  document.querySelector('nav.tabs [aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); // keep the open tab visible on phones
}
function fromHash() { const t = location.hash.slice(1); if (TABS.includes(t)) ui.tab = t; }
window.addEventListener('hashchange', () => { fromHash(); render(); });
view.addEventListener('input', (e) => { if (e.target.dataset.act === 'tsearch') { ui.timeSearch = e.target.value; render(); } if (e.target.dataset.act === 'isearch') { ui.invSearch = e.target.value; render(); } });
const later = (f) => setTimeout(f, 0);

function render() {
  const a = document.activeElement;
  const key = a && a.dataset ? a.dataset.k : null;
  const caret = a && typeof a.selectionStart === 'number' && /^(text|search)$/.test(a.type) ? a.selectionStart : null;
  document.querySelectorAll('nav.tabs button').forEach(b => { const on = b.dataset.tab === ui.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  view.innerHTML = { dashboard: renderDashboard, time: renderTime, invoices: renderInvoices, payments: renderPayments, expenses: renderExpenses, clients: renderClients, taxes: renderTaxes, data: renderData }[ui.tab]();
  if (key) { const el = view.querySelector(`[data-k="${CSS.escape(key)}"]`); el?.focus({ preventScroll: true }); if (el && caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch {} }
}

function periodSelect() {
  const p = state.settings.period || 'ytd';
  const opts = [['month', 'This month'], ['quarter', 'This quarter'], ['ytd', 'This year so far'], ['12m', 'Last 12 months'], ['lastyear', 'Last year'], ['all', 'All time']];
  return `<select data-set="period" data-k="period" aria-label="Period">${opts.map(([v, l]) => `<option value="${v}" ${v === p ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
}
function clientOptions(sel, { blank = 'No client', all = false } = {}) {
  return `${all ? `<option value="">All clients</option>` : `<option value="">${blank}</option>`}${state.clients.filter(c => !c.archived || c.id === sel).sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}`;
}
function statusChip(s) {
  const label = { paid: 'Paid', open: 'Open', partial: 'Part paid', overdue: 'Overdue', draft: 'Draft', void: 'Void' }[s.status];
  return `<span class="chip ${s.status}">${label}${s.status === 'overdue' ? ` · ${s.daysLate}d` : ''}</span>`;
}

// ---------- Dashboard ----------
function renderDashboard() {
  const r = range(), t = todayIso();
  const s = C.incomeSummary(state, r);
  const ag = C.aging(state.invoices, state.payments, t);
  const ub = C.unbilled(state);
  const ubValue = ub.reduce((a, e) => a + C.entryValue(e, state.clients), 0);
  const ubHours = ub.reduce((a, e) => a + (+e.hours || 0), 0);
  const tax = C.taxSetAside(s.profit, state.settings, +todayIso().slice(0, 4));
  const m = C.monthly(state, r, t);
  const bc = C.byClient(state, r);
  const dtp = C.daysToPay(state.invoices.filter(i => C.inRange(i.issueDate, r)), state.payments, t);
  if (!state.clients.length && !state.time.length && !state.payments.length) {
    return `<div class="empty"><h2>Welcome to Freelance Ledger</h2><p>Add a client, then log time or a payment. Or try it with sample data first.</p>
      <button class="btn primary" data-act="new-client">Add your first client</button> <button class="btn" data-act="load-sample">Load sample data</button></div>`;
  }
  return `
  <div class="row"><h2>Dashboard</h2><span class="spacer"></span>${periodSelect()}</div>
  <div class="cards">
    <div class="card kpi"><div class="label">Income received</div><div class="value">${money(s.net, 0)}</div><div class="sub">${s.fees ? `${money(s.gross, 0)} before ${money(s.fees, 0)} fees` : `${r.label}`}</div>${yoyLine(s.net, r)}</div>
    <div class="card kpi"><div class="label">Hours worked</div><div class="value">${hrs(s.hours)}</div><div class="sub">${s.billableShare != null ? `${pct(s.billableShare)} billable` : 'No time logged'}</div></div>
    <div class="card kpi" title="Money received after fees, divided by every hour you logged, billable or not"><div class="label">Real hourly rate</div><div class="value">${money(s.effectiveRate)}</div><div class="sub">after fees, over all hours</div></div>
    <div class="card kpi"><div class="label">Unpaid invoices</div><div class="value">${money(ag.total, 0)}</div><div class="sub">${ag.overdue > 0 ? `<span style="color:var(--bad)">${money(ag.overdue, 0)} overdue</span>` : 'Nothing overdue'}</div></div>
    <div class="card kpi"><div class="label">Not invoiced yet</div><div class="value">${money(ubValue, 0)}</div><div class="sub">${hrs(ubHours)} billable hours</div></div>
    <div class="card kpi" title="A rough amount to save for taxes. Not tax advice."><div class="label">Set aside for tax</div><div class="value">${money(tax.total, 0)}</div><div class="sub">${pct(tax.rate)} of ${money(s.profit, 0)} profit</div></div>
  </div>
  ${paceLine()}
  <div class="two">
    <div class="stack">
    <div class="panel chart"><div class="row"><h3 style="margin:0">Income by month</h3><span class="spacer"></span><span class="legend"><span><i style="background:var(--accent)"></i>Income after fees</span><span><i style="background:var(--muted);height:3px;vertical-align:3px"></i>Hours</span></span></div>${monthChart(m)}</div>
    <div class="panel"><div class="row"><h3 style="margin:0">Waiting to be paid</h3><span class="spacer"></span>${dtp != null ? `<span class="muted small">Clients take ${Math.round(dtp)} days to pay on average</span>` : ''}</div>
      <div class="aging">${[['current', 'Not due'], ['d30', '1–30 late'], ['d60', '31–60'], ['d90', '61–90'], ['d90p', '90+']].map(([k, l]) => `<div class="${k !== 'current' && ag.buckets[k] > 0 ? 'hot' : ''}">${l}<b>${money(ag.buckets[k], 0)}</b></div>`).join('')}</div>
      ${ag.list.length ? (() => { const f = C.cashForecast(state, t); return `<p class="small" id="cash-forecast" style="margin:8px 0">Likely to come in: <b>${money(f.d30, 0)}</b> in the next 30 days${f.d60 ? `, ${money(f.d60, 0)} in 31 to 60 days` : ''}${f.later ? `, ${money(f.later, 0)} later` : ''}. <span class="muted">A guess from how fast each client has paid you before, or the due date for clients with less history.</span></p>`; })() : ''}
      ${ag.list.length ? `<div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Client</th><th>Due</th><th class="num">Balance</th><th><span class="sr-only">Actions</span></th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
        ${ag.list.slice(0, 8).map(x => `<tr><td style="white-space:nowrap">${esc(x.inv.number)}</td><td>${esc(clientName(x.inv.clientId))}</td><td style="white-space:nowrap">${fmtDate(x.inv.dueDate)}</td><td class="num">${money(x.balance)}</td><td>${statusChip(x)}</td><td><div class="row" style="flex-wrap:nowrap;gap:4px"><button class="btn sm" data-pay-inv="${esc(x.inv.id)}" title="Record a payment on this invoice">Paid</button>${x.status === 'overdue' ? `<button class="btn sm" data-remind="${esc(x.inv.id)}">Reminder</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Every invoice is paid.</p>'}
    </div>
    ${(x => x.trim() ? `<div class="panel next-up">${x}</div>` : '')(`
      ${prepaidPanel()}
      ${(() => { const due = C.dueRetainers(state, t); return ub.length || due.length ? `<h3>Ready to invoice</h3>${due.map(d => `<div class="row" style="margin:6px 0"><span style="flex:1">${esc(d.client.name)} <span class="muted small">retainer · ${esc(C.monthName(d.month))}</span></span><b>${money(d.amount)}</b><button class="btn sm" data-retainer="${esc(d.client.id)}|${esc(d.month)}">Create invoice</button></div>`).join('')}` : ''; })()}
      ${ub.length ? `${unbilledByClient().map(x => `<div class="row" style="margin:6px 0"><span style="flex:1">${esc(clientName(x.clientId))} <span class="muted small">${hrs(x.hours)} h</span>${x.oldest && C.daysBetween(x.oldest, t) > 30 ? ` <span class="chip warn" title="The oldest entry not invoiced yet is from ${esc(fmtDate(x.oldest))}">oldest ${C.daysBetween(x.oldest, t)} days ago</span>` : ''}</span><b>${money(x.value)}</b>${(() => { const me = lastMonthEnd(t); return x.oldest <= me && x.newest > me ? `<button class="btn sm" data-invoice-client="${esc(x.clientId)}" data-to="${me}" title="Leave this month's time for next month's invoice">Through ${esc(C.monthName(me.slice(0, 7)))}</button>` : ''; })()}<button class="btn sm" data-invoice-client="${esc(x.clientId)}">Create invoice</button></div>`).join('')}` : ''}
    `)}
    </div>
    <div class="stack">
    <div class="panel"><h3 style="margin-top:0">By client</h3>
      ${bc.length ? bc.filter(x => x.net > 0).slice(0, 7).map(x => `<div class="hbar"><span title="${esc(x.client.name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.client.name)}</span>
        <div class="track"><div class="fill" style="width:${Math.max(2, x.share * 100)}%;background:${clientColor(x.client.id)}"></div></div><span class="small" style="font-variant-numeric:tabular-nums">${money(x.net, 0)}</span></div>`).join('') : '<p class="muted">No income in this period.</p>'}
      ${bc.length ? `<div style="overflow-x:auto"><table class="small" style="margin-top:10px"><thead><tr><th>Client</th><th class="num">Hours</th><th class="num">Real rate</th><th class="num">Share</th></tr></thead><tbody>
        ${bc.map(x => `<tr><td>${esc(x.client.name)}</td><td class="num">${hrs(x.hours)}</td><td class="num">${x.rate != null ? money(x.rate) : '–'}</td><td class="num">${pct(x.share)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${bc.length && bc[0].share >= 0.5 ? `<div class="notice small">${esc(bc[0].client.name)} is ${pct(bc[0].share)} of your income in this period. Losing one client that big would hurt.</div>` : ''}
    </div>
    <div class="panel"><h3 style="margin-top:0">Hours per week</h3>${weekChart()}
    </div>
    </div>
  </div>`;
}

// Income compared with the same dates a year earlier, shown only when records cover those dates and there was income then.
function yoyLine(net, r) {
  const prev = C.yearEarlier(r); if (!prev) return '';
  // Only compare when records go back to the start of last year's dates; a part-covered year would mislead.
  const first = [...state.payments.map(x => x.date), ...state.time.map(x => x.date)].filter(Boolean).sort()[0];
  if (!first || first > C.addDays(prev.from, 7)) return '';
  const p = C.incomeSummary(state, prev).net;
  if (!(p > 0)) return '';
  const ch = (net - p) / p;
  return `<div class="sub" title="${esc(fmtDate(prev.from))} to ${esc(fmtDate(prev.to))}: ${money(p, 0)}"><span style="color:var(${ch >= 0 ? '--good' : '--bad'})">${ch >= 0 ? '▲' : '▼'} ${pct(Math.abs(ch))}</span> vs same dates last year</div>`;
}

function prepaidPanel() {
  const ps = C.prepaidSummary(state).filter(p => p.bought > 0);
  if (!ps.length) return '';
  return `<h3>Prepaid hours left</h3>${ps.map(p => `<div class="row" style="margin:6px 0"><span style="flex:1">${esc(p.client.name)} <span class="muted small">${hrs(p.used)} of ${hrs(p.bought)} h used</span></span>
    ${p.left <= 0 ? `<span class="chip bad">over by ${hrs(-p.left)} h</span>` : `<span class="chip ${p.left <= 2 ? 'warn' : 'good'}">${hrs(p.left)} h left</span>`}${p.left <= 2 ? `<button class="btn sm" data-renew="${esc(p.client.id)}">Renewal note</button>` : ''}</div>`).join('')}`;
}
function renewDialog(clientId) {
  const c = state.clients.find(x => x.id === clientId); if (!c) return;
  const b = C.packageBalance(state, clientId);
  const size = +b.lastBuy?.packageHours || 10, price = +b.lastBuy?.amount || size * (+c.rate || 0);
  const text = `Hi ${c.name},\n\n${b.left > 0 ? `Just a heads-up: there ${b.left === 1 ? 'is' : 'are'} ${hrs(b.left)} hour${b.left === 1 ? '' : 's'} left on your current package.` : `Your current package is used up${b.left < 0 ? `, and we've gone ${hrs(-b.left)} hour${b.left === -1 ? '' : 's'} past it` : ''}.`} When you're ready, the next ${hrs(size)}-hour package is ${money(price)}.\n\nThank you!${state.settings.businessName ? `\n${state.settings.businessName}` : ''}`;
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Renewal note for ${esc(c.name)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">A note you can copy into your own email or text app. Nothing is sent from here.</p><textarea id="rem-text" rows="8" style="width:100%">${esc(text)}</textarea></div>
    <div class="df"><button class="btn" value="cancel">Close</button><button class="btn primary" type="button" id="rem-copy">Copy text</button></div></form>`;
  $('#rem-copy', dlg).addEventListener('click', async () => {
    const v = $('#rem-text', dlg).value;
    try { await navigator.clipboard.writeText(v); toast('Copied'); } catch { $('#rem-text', dlg).select(); toast('Press Ctrl+C or Cmd+C to copy'); }
  });
  dlg.onclose = null;
  dlg.showModal();
}

function paceLine() {
  const t = todayIso();
  const p = C.yearPace(state, t);
  if (p.projected == null) return '';
  const plan = { ...planDefaults(), ...(state.settings.plan || {}) };
  const goal = state.settings.plan ? C.requiredRate(plan) : null;
  const target = goal ? goal.grossNeeded * (1 - (+plan.feePct || 0) / 100) : null; // income after fees the plan needs
  const ratio = target ? p.projected / target : null;
  return `<div class="panel row" style="margin-bottom:16px"><span>At this pace you'll receive about <b>${money(p.projected, 0)}</b> after fees in ${t.slice(0, 4)}.</span>
    ${target ? `<span class="muted small">Your plan on the Clients tab needs ${money(target, 0)}.</span><span class="chip ${ratio >= 1 ? 'good' : ratio >= 0.9 ? 'warn' : 'bad'}">${pct(ratio)} of plan</span>` : `<span class="muted small">Set a yearly goal under "What should I charge?" on the Clients tab to compare.</span>`}</div>`;
}

function lastMonthEnd(t) { return C.addDays(t.slice(0, 8) + '01', -1); }
function unbilledByClient() {
  const m = new Map();
  for (const e of C.unbilled(state)) {
    const x = m.get(e.clientId) || { clientId: e.clientId, hours: 0, value: 0, n: 0, oldest: e.date };
    x.hours += +e.hours || 0; x.value += C.entryValue(e, state.clients); x.n++;
    if (e.date && e.date < x.oldest) x.oldest = e.date;
    if (e.date && !(e.date <= (x.newest || ''))) x.newest = e.date;
    m.set(e.clientId, x);
  }
  return [...m.values()].sort((a, b) => b.value - a.value);
}

function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => m <= x + 1e-9) * p; }

function monthChart(rows) {
  if (!rows.length) return '<p class="muted">No data yet.</p>';
  const W = 640, H = 260, L = 56, R = 40, T = 14, B = 30;
  const maxNet = niceMax(Math.max(...rows.map(r => r.net), 1));
  const maxH = niceMax(Math.max(...rows.map(r => r.hours), 1));
  const bw = (W - L - R) / rows.length;
  const X = (i) => L + i * bw;
  const Y = (v) => T + (1 - v / maxNet) * (H - T - B);
  const YH = (v) => T + (1 - v / maxH) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const every = Math.ceil(rows.length / 12);
  const line = rows.map((r, i) => `${i ? 'L' : 'M'}${X(i) + bw / 2},${YH(r.hours)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Income and hours by month">
    ${ticks.map(f => `<line class="axis" x1="${L}" x2="${W - R}" y1="${Y(maxNet * f)}" y2="${Y(maxNet * f)}"/><text x="${L - 6}" y="${Y(maxNet * f) + 4}" text-anchor="end">${money(maxNet * f, 0)}</text><text x="${W - R + 6}" y="${YH(maxH * f) + 4}">${Math.round(maxH * f)}h</text>`).join('')}
    ${rows.map((r, i) => `<rect x="${X(i) + bw * 0.15}" y="${Y(Math.max(0, r.net))}" width="${bw * 0.7}" height="${Math.max(0, H - B - Y(Math.max(0, r.net)))}" rx="3" fill="var(--accent)" fill-opacity=".85"><title>${monthLabel(r.month)} ${r.month.slice(0, 4)}: ${money(r.net)} after fees, ${hrs(r.hours)} hours${r.expenses ? `, ${money(r.expenses)} expenses` : ''}</title></rect>
      ${i % every === 0 ? `<text x="${X(i) + bw / 2}" y="${H - B + 16}" text-anchor="middle">${monthLabel(r.month)}</text>` : ''}`).join('')}
    <path d="${line}" fill="none" stroke="var(--muted)" stroke-width="2"/>
    ${rows.map((r, i) => `<circle cx="${X(i) + bw / 2}" cy="${YH(r.hours)}" r="2.5" fill="var(--muted)"/>`).join('')}
  </svg>`;
}

function weekChart() {
  const t = C.fromIso(todayIso());
  const monday = new Date(t); monday.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const weeks = [];
  for (let k = 9; k >= 0; k--) { const s = new Date(monday); s.setDate(monday.getDate() - 7 * k); const e = new Date(s); e.setDate(s.getDate() + 6); weeks.push({ from: C.iso(s), to: C.iso(e), h: 0, b: 0 }); }
  for (const e of state.time) for (const w of weeks) if (e.date >= w.from && e.date <= w.to) { w.h += +e.hours || 0; if (e.billable !== false) w.b += +e.hours || 0; }
  const goal = +state.settings.weeklyGoal || 0;
  const W = 420, H = 156, L = 30, R = 8, T = 16, B = 24;
  const max = niceMax(Math.max(goal, ...weeks.map(w => w.h), 1));
  const bw = (W - L - R) / weeks.length;
  const Y = (v) => T + (1 - v / max) * (H - T - B);
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hours per week, last 10 weeks">
    ${[0, 0.5, 1].map(f => `<line class="axis" x1="${L}" x2="${W - R}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="${L - 4}" y="${Y(max * f) + 4}" text-anchor="end">${Math.round(max * f)}</text>`).join('')}
    ${weeks.map((w, i) => `<rect x="${L + i * bw + bw * 0.15}" y="${Y(w.h)}" width="${bw * 0.7}" height="${H - B - Y(w.h)}" rx="2" fill="var(--muted)" fill-opacity=".35"><title>Week of ${fmtDate(w.from)}: ${hrs(w.h)} h, ${hrs(w.b)} billable</title></rect>
      <rect x="${L + i * bw + bw * 0.15}" y="${Y(w.b)}" width="${bw * 0.7}" height="${H - B - Y(w.b)}" rx="2" fill="var(--accent)"/>
      ${i % 3 === 0 || i === weeks.length - 1 ? `<text x="${L + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${fmtDate(w.from)}</text>` : ''}`).join('')}
    ${goal ? `<line class="thr" x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}"/><text x="${W - R}" y="${Y(goal) - 4}" text-anchor="end">goal ${goal}h</text>` : ''}
  </svg></div><div class="legend"><span><i style="background:var(--accent)"></i>Billable</span><span><i style="background:var(--muted);opacity:.35"></i>Not billable</span></div>`;
}

// ---------- Time ----------
function renderTime() {
  const r = range();
  const tq = (ui.timeSearch || '').trim().toLowerCase();
  const list = state.time.filter(e => C.inRange(e.date, r) && (!ui.clientFilter || e.clientId === ui.clientFilter) && (!tq || [e.note, e.project, clientName(e.clientId)].some(x => String(x || '').toLowerCase().includes(tq)))).sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((a, e) => a + (+e.hours || 0), 0);
  const value = list.reduce((a, e) => a + C.entryValue(e, state.clients), 0);
  const inv = new Map(state.invoices.map(i => [i.id, i]));
  const last = state.time.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  return `
  <div class="row"><h2>Time</h2><span class="spacer"></span><input type="search" data-act="tsearch" data-k="tsearch" value="${esc(ui.timeSearch || '')}" placeholder="Search notes, projects" aria-label="Search time entries" style="width:170px">${periodSelect()}<select data-act="client-filter" aria-label="Client">${clientOptions(ui.clientFilter, { all: true })}</select>
    <button class="btn" data-act="import-time">Import CSV</button><button class="btn" data-act="paste-time" title="Paste rows copied from a spreadsheet">Paste</button></div>
  ${timerPanel()}
  <form class="panel quick" data-form="time" autocomplete="off" style="grid-template-columns:140px minmax(130px,1.2fr) 90px minmax(90px,1fr) minmax(150px,2fr) 84px auto auto">
    <label class="field">Date<input type="date" name="date" value="${todayIso()}" required data-k="q-date"></label>
    <label class="field">Client<select name="clientId" data-k="q-client">${clientOptions(last?.clientId || state.clients[0]?.id || '')}</select></label>
    <label class="field">Hours<input type="text" name="hours" placeholder="1:30 or 1.5" required inputmode="decimal" data-k="q-hours"></label>
    <label class="field">Project<input type="text" name="project" placeholder="optional" list="proj-list" data-k="q-proj"></label>
    <datalist id="proj-list">${C.projectNames(state.time).slice(0, 30).map(p => `<option value="${esc(p)}"></option>`).join('')}</datalist>
    <label class="field">What you did<input type="text" name="note" placeholder="Session, task…" data-k="q-note"></label>
    <label class="field">Rate<input type="number" name="rate" step="0.01" min="0" placeholder="client's" data-k="q-rate"></label>
    <label class="check"><input type="checkbox" name="billable" checked> Billable</label>
    <button class="btn primary" type="submit">Add</button>
  </form>
  <div class="row" style="margin:4px 0 8px"><div class="seg" role="group" aria-label="Time view"><button class="btn sm ${ui.timeView !== 'week' ? 'primary' : ''}" data-act="time-view" data-v="list" aria-pressed="${ui.timeView !== 'week'}">List</button><button class="btn sm ${ui.timeView === 'week' ? 'primary' : ''}" data-act="time-view" data-v="week" aria-pressed="${ui.timeView === 'week'}">Week</button></div></div>
  ${ui.timeView === 'week' ? weekView() : `${heatMap()}${pickBar()}<p class="muted small">${list.length} entr${list.length === 1 ? 'y' : 'ies'} · ${hrs(total)} hours · ${money(value)} billable value</p>
  <div class="table-wrap"><table>
    <thead><tr><th>Date</th><th>Client</th><th>Note</th><th class="num">Hours</th><th class="num">Rate</th><th class="num">Value</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${list.slice(0, ui.timeLimit).map(e => {
      const i = e.invoiceId ? inv.get(e.invoiceId) : null;
      const plat = state.clients.find(c => c.id === e.clientId)?.noInvoices;
      const pre = state.clients.find(c => c.id === e.clientId)?.prepaid;
      const st = e.billable === false ? '<span class="chip draft">Not billable</span>' : i ? `<span class="chip paid">${esc(i.number)}</span>` : plat ? '<span class="chip draft">Paid by platform</span>' : pre ? '<span class="chip draft">Prepaid</span>' : '<span class="chip open">Not invoiced</span>';
      return `<tr><td style="white-space:nowrap">${fmtDate(e.date)}</td><td>${esc(clientName(e.clientId))}</td><td>${e.project ? `<span class="chip">${esc(e.project)}</span> ` : ''}${esc(e.note || '')}</td><td class="num">${hrs(+e.hours)}</td><td class="num">${e.billable === false ? '' : money(C.entryRate(e, state.clients))}</td><td class="num">${e.billable === false ? '' : money(C.entryValue(e, state.clients))}</td><td>${st}</td>
        <td class="row" style="flex-wrap:nowrap">${!i && !plat && !pre && e.billable !== false && e.clientId ? `<input type="checkbox" data-pick="${esc(e.id)}" ${ui.pick?.has(e.id) ? 'checked' : ''} aria-label="Select this entry to invoice">` : ''}<button class="btn sm" data-edit-time="${esc(e.id)}">Edit</button></td></tr>`;
    }).join('') || '<tr><td colspan="8" class="empty">No time in this period.</td></tr>'}</tbody>
  </table></div>
  ${list.length > ui.timeLimit ? `<p><button class="btn" data-act="more-time">Show ${Math.min(100, list.length - ui.timeLimit)} more</button></p>` : ''}`}`;
}

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function weekTable(g) {
  const cell = (h) => h ? hrs(h) : '<span class="muted">·</span>';
  return `<div class="table-wrap"><table class="week">
    <thead><tr><th>Client</th>${g.days.map((d, k) => `<th class="num">${DOW[k]}<div class="small muted">${esc(fmtDate(d).replace(/,? \d{4}$/, ''))}</div></th>`).join('')}<th class="num">Total</th><th class="num">Billable value</th></tr></thead>
    <tbody>${g.rows.map(r => `<tr><td><span class="dot" style="background:${clientColor(r.clientId)}"></span>${esc(r.clientId ? clientName(r.clientId) : 'No client')}</td>${r.hours.map(h => `<td class="num">${cell(h)}</td>`).join('')}<td class="num"><b>${hrs(r.total)}</b></td><td class="num">${money(r.value)}</td></tr>`).join('') || `<tr><td colspan="10" class="empty">No time this week.</td></tr>`}</tbody>
    ${g.rows.length ? `<tfoot><tr class="tot"><td>Total</td>${g.dayTotals.map(h => `<td class="num">${cell(h)}</td>`).join('')}<td class="num">${hrs(g.total)}</td><td class="num">${money(g.value)}</td></tr></tfoot>` : ''}
  </table></div>`;
}
// Time entries ticked in the list, to invoice just those.
function pickBar() {
  const picked = state.time.filter(e => ui.pick?.has(e.id) && !e.invoiceId);
  if (!picked.length) return '';
  const clients = [...new Set(picked.map(e => e.clientId))];
  const hours = picked.reduce((a, e) => a + (+e.hours || 0), 0), value = picked.reduce((a, e) => a + C.entryValue(e, state.clients), 0);
  return `<div class="panel row small" style="margin-bottom:10px;border-color:var(--accent)"><b>${pl(picked.length, 'entry', 'entries')} selected</b><span>${hrs(hours)} h · ${money(value)}</span><span class="spacer"></span>
    ${clients.length === 1 ? `<button class="btn sm primary" data-act="pick-invoice">Invoice ${esc(clientName(clients[0]))}</button>` : '<span class="muted">Pick entries for one client to invoice them together.</span>'}<button class="btn sm" data-act="pick-clear">Clear</button></div>`;
}
function heatMap() {
  const h = C.dayHeat(state.time, todayIso(), 26, ui.clientFilter);
  if (!(h.max > 0)) return '';
  const S = 12, G = 3, L = 26, T = 14, W = L + h.cols.length * (S + G), H = T + 7 * (S + G);
  const lvl = (v) => v == null ? -1 : v <= 0 ? 0 : Math.min(4, Math.ceil(v / h.max * 4));
  const op = [0.08, 0.3, 0.5, 0.75, 1];
  const months = h.cols.map((c, w) => (w === 0 || c[0].date.slice(5, 7) !== h.cols[w - 1][0].date.slice(5, 7)) ? `<text x="${L + w * (S + G)}" y="10" class="hm-l">${esc(C.monthName(c[0].date.slice(0, 7)).slice(0, 3))}</text>` : '').join('');
  return `<div class="panel" style="margin-bottom:10px;overflow-x:auto"><div class="row small"><b>Hours by day</b><span class="muted">last 26 weeks</span></div>
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Hours logged each day over the last 26 weeks, busiest day ${hrs(h.max)} hours">
      <style>.hm-l{font-size:9px;fill:var(--muted)}</style>${months}
      ${['Mon', '', 'Wed', '', 'Fri', '', ''].map((d, k) => d ? `<text x="0" y="${T + k * (S + G) + 9}" class="hm-l">${d}</text>` : '').join('')}
      ${h.cols.map((c, w) => c.map((d, k) => d.hours == null ? '' : `<rect x="${L + w * (S + G)}" y="${T + k * (S + G)}" width="${S}" height="${S}" rx="2" fill="var(--accent)" fill-opacity="${op[lvl(d.hours)]}"><title>${esc(fmtDate(d.date))}: ${hrs(d.hours)} h</title></rect>`).join('')).join('')}
    </svg></div>`;
}
function weekView() {
  const start = ui.week || C.weekStart(todayIso());
  const g = C.weekGrid(state.time, state.clients, start, ui.clientFilter);
  const goal = +state.settings.weeklyGoal || 0;
  return `<div class="row" style="margin-bottom:8px"><button class="btn sm" data-act="week-step" data-n="-7" aria-label="Previous week">‹</button>
    <b>Week of ${esc(fmtDate(start))}</b><button class="btn sm" data-act="week-step" data-n="7" aria-label="Next week">›</button>
    ${start !== C.weekStart(todayIso()) ? '<button class="btn sm" data-act="week-today">This week</button>' : ''}<span class="spacer"></span>
    <span class="muted small">${hrs(g.total)} hours${goal ? ` of ${hrs(goal)} goal` : ''} · ${hrs(g.billable)} billable</span>
    <button class="btn sm" data-act="week-copy" title="Add last week's entries to this week">Copy last week</button>    <button class="btn sm" data-act="week-print">Print timesheet</button><button class="btn sm" data-act="week-csv">CSV</button></div>
  ${weekTable(g)}`;
}
function printWeek() {
  const start = ui.week || C.weekStart(todayIso());
  const g = C.weekGrid(state.time, state.clients, start, ui.clientFilter);
  const entries = state.time.filter(e => e.date >= g.days[0] && e.date <= g.days[6] && (!ui.clientFilter || e.clientId === ui.clientFilter)).sort((a, b) => a.date.localeCompare(b.date));
  $('#print-area').innerHTML = `<div class="inv-doc"><h1>Timesheet</h1><p>${esc(state.settings.businessName || '')}${ui.clientFilter ? ' · ' + esc(clientName(ui.clientFilter)) : ''}<br>${esc(fmtDate(g.days[0]))} to ${esc(fmtDate(g.days[6]))}</p>
    ${weekTable(g)}
    <h3 style="margin-top:20px">Entries</h3><table><thead><tr><th>Date</th><th>Client</th><th>Note</th><th class="num">Hours</th></tr></thead><tbody>
    ${entries.map(e => `<tr><td>${esc(fmtDate(e.date))}</td><td>${esc(clientName(e.clientId))}</td><td>${esc(e.note || '')}${e.billable === false ? ' (not billable)' : ''}</td><td class="num">${hrs(+e.hours)}</td></tr>`).join('') || '<tr><td colspan="4">No entries.</td></tr>'}</tbody></table></div>`;
  document.body.classList.add('printing-invoice');
  const done = () => { document.body.classList.remove('printing-invoice'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
}

function fmtElapsed(ms) { const t = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60; return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; }
function timerPanel() {
  const tm = state.timer;
  if (tm) {
    return `<div class="panel row" style="margin-bottom:12px;border-color:var(--accent)"><span class="chip open">Timer running</span>
      <b style="font-size:22px;font-variant-numeric:tabular-nums" id="timer-clock">${fmtElapsed(Date.now() - tm.start)}</b>
      <span>${esc(clientName(tm.clientId))}${tm.note ? ' · ' + esc(tm.note) : ''}</span><span class="spacer"></span>
      <button class="btn primary" data-act="timer-stop">Stop and save</button><button class="btn danger" data-act="timer-cancel">Discard</button></div>`;
  }
  return `<form class="panel row" data-form="timer" style="margin-bottom:12px" autocomplete="off"><b>Timer</b>
    <select name="clientId" aria-label="Client for timer">${clientOptions(state.timerClient || state.clients[0]?.id || '')}</select>
    <input type="text" name="note" placeholder="What are you working on?" aria-label="Timer note" style="flex:1;min-width:160px">
    <button class="btn primary" type="submit">Start</button>
    <label class="small muted">Round up to <select data-set="timerRound" aria-label="Round timer to">${[1, 5, 6, 10, 15, 30].map(v => `<option value="${v}" ${(+state.settings.timerRound || 1) === v ? 'selected' : ''}>${v === 1 ? 'the minute' : v + ' min'}</option>`).join('')}</select></label></form>`;
}
setInterval(() => { const el = document.getElementById('timer-clock'); if (el && state.timer) el.textContent = fmtElapsed(Date.now() - state.timer.start); }, 1000);

function timeDialog(id) {
  const e = state.time.find(x => x.id === id); if (!e) return;
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Edit time</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><div class="grid-form">
      <label class="field">Date<input type="date" name="date" value="${esc(e.date)}" required></label>
      <label class="field">Client<select name="clientId">${clientOptions(e.clientId)}</select></label>
      <label class="field">Hours<input type="text" name="hours" value="${n2(e.hours)}" required></label>
      <label class="field">Rate (blank = client's)<input type="number" step="0.01" min="0" name="rate" value="${n2(e.rate)}"></label>
      <label class="field">Project<input type="text" name="project" value="${esc(e.project || '')}" list="proj-list-e"></label><datalist id="proj-list-e">${C.projectNames(state.time).slice(0, 30).map(p => `<option value="${esc(p)}"></option>`).join('')}</datalist>
      <label class="field" style="grid-column:1/-1">Note<input type="text" name="note" value="${esc(e.note || '')}"></label>
      <label class="check"><input type="checkbox" name="billable" ${e.billable === false ? '' : 'checked'}> Billable</label>
    </div>${e.invoiceId ? `<p class="muted small">This entry is on invoice ${esc(state.invoices.find(i => i.id === e.invoiceId)?.number || '')}. Changing it does not change the invoice.</p>` : ''}</div>
    <div class="df"><button class="btn danger" value="delete" formnovalidate>Delete</button><button class="btn" value="copy" formnovalidate title="Log the same session again today">Copy to today</button><span class="spacer"></span><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div></form>`;
  dlg.onclose = () => {
    if (dlg.returnValue === 'delete') { state.time = state.time.filter(x => x.id !== id); commit(); toast('Entry deleted'); return; }
    if (dlg.returnValue === 'copy') { const { id: _i, invoiceId: _v, ...rest } = e; state.time.push({ ...rest, id: uid('t'), date: todayIso() }); commit(); toast('Copied to today'); return; }
    if (dlg.returnValue !== 'save') return;
    const f = new FormData(dlg.querySelector('form'));
    const h = C.parseDuration(f.get('hours'));
    if (!(h > 0)) { toast('Hours not understood, nothing changed'); return; }
    const rate = String(f.get('rate')).trim();
    Object.assign(e, { date: f.get('date'), clientId: f.get('clientId'), hours: Math.round(h * 1000) / 1000, rate: rate === '' ? null : +rate, project: String(f.get('project') || '').trim(), note: String(f.get('note')).trim(), billable: f.get('billable') === 'on' }); if (!e.project) delete e.project;
    commit(); toast('Saved');
  };
  dlg.showModal();
}

// ---------- Invoices ----------
function renderInvoices() {
  const t = todayIso();
  const r = range();
  const list = state.invoices.filter(i => (C.inRange(i.issueDate, r) || ['open', 'partial', 'overdue', 'draft'].includes(C.invoiceStatus(i, state.payments, t).status)) && (!ui.clientFilter || i.clientId === ui.clientFilter) && (!(ui.invSearch || '').trim() || [i.number, clientName(i.clientId), ...(i.items || []).map(it => it.desc)].some(x => String(x || '').toLowerCase().includes(ui.invSearch.trim().toLowerCase()))))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || String(b.number).localeCompare(String(a.number)));
  const ub = unbilledByClient();
  return `
  <div class="row"><h2>Invoices</h2><span class="spacer"></span><input type="search" data-act="isearch" data-k="isearch" value="${esc(ui.invSearch || '')}" placeholder="Search invoices" aria-label="Search invoices" style="width:150px">${periodSelect()}<select data-act="client-filter" aria-label="Client">${clientOptions(ui.clientFilter, { all: true })}</select>
    <button class="btn primary" data-act="new-invoice">+ New invoice</button></div>
  ${retainerPanel(t)}
  ${ub.length ? `<div class="panel" style="margin-bottom:14px"><h3 style="margin-top:0">Time not invoiced yet</h3>${ub.map(x => `<div class="row" style="margin:6px 0"><span style="flex:1">${esc(clientName(x.clientId))} <span class="muted small">${x.n} entr${x.n === 1 ? "y" : "ies"} · ${hrs(x.hours)} h</span></span><b>${money(x.value)}</b>${(() => { const me = lastMonthEnd(t); return x.oldest <= me && x.newest > me ? `<button class="btn sm" data-invoice-client="${esc(x.clientId)}" data-to="${me}" title="Leave this month's time for next month's invoice">Through ${esc(C.monthName(me.slice(0, 7)))}</button>` : ''; })()}<button class="btn sm" data-invoice-client="${esc(x.clientId)}">Create invoice</button></div>`).join('')}</div>` : ''}
  <div class="table-wrap"><table>
    <thead><tr><th>Number</th><th>Client</th><th>Issued</th><th>Due</th><th class="num">Amount</th><th class="num">Balance</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${list.slice(0, ui.invLimit || 25).map(i => { const s = C.invoiceStatus(i, state.payments, t); return `<tr>
      <td><b>${esc(i.number)}</b></td><td>${esc(clientName(i.clientId))}</td><td>${fmtDate(i.issueDate)}</td><td>${fmtDate(i.dueDate)}</td>
      <td class="num">${money(s.amount)}</td><td class="num">${s.balance > 0 ? money(s.balance) : '<span class="muted">–</span>'}</td><td>${statusChip(s)}</td>
      <td class="row" style="flex-wrap:nowrap;gap:4px"><button class="btn sm" data-edit-inv="${esc(i.id)}">Edit</button><button class="btn sm" data-print-inv="${esc(i.id)}">Print</button><button class="btn sm" data-note-inv="${esc(i.id)}" title="A cover note to copy into your email">Note</button>${s.balance > 0 && !['draft', 'void'].includes(s.status) ? `<button class="btn sm" data-pay-inv="${esc(i.id)}">Paid…</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">No invoices in this period.</td></tr>'}</tbody>
  </table></div>
  ${list.length > (ui.invLimit || 25) ? `<p><button class="btn" data-act="more-inv">Show ${Math.min(100, list.length - (ui.invLimit || 25))} more</button></p>` : ''}
  <p class="muted small">Open and overdue invoices always show, whatever the period. Print opens your browser's print dialog, where you can also save as PDF.</p>`;
}

function retainerPanel(t) {
  const due = C.dueRetainers(state, t).filter(d => !ui.clientFilter || d.client.id === ui.clientFilter);
  if (!due.length) return '';
  return `<div class="panel" style="margin-bottom:14px"><div class="row"><h3 style="margin:0">Retainers to invoice</h3><span class="spacer"></span>${due.length > 1 ? `<button class="btn sm" data-act="retainer-all">Create all ${due.length}</button>` : ''}</div>
    ${due.map(d => `<div class="row" style="margin:6px 0"><span style="flex:1">${esc(d.client.name)} <span class="muted small">${esc(d.client.retainerLabel || 'Monthly retainer')} · ${esc(C.monthName(d.month))}</span></span><b>${money(d.amount)}</b><button class="btn sm" data-retainer="${esc(d.client.id)}|${esc(d.month)}">Create invoice</button></div>`).join('')}</div>`;
}
function createRetainers(list) {
  const t = todayIso();
  for (const d of list) state.invoices.push(C.retainerInvoice(state, d, { id: uid('i'), today: t, number: C.nextInvoiceNumber(state.invoices, state.settings.invoicePrefix || 'INV-') }));
  commit();
  toast(list.length === 1 ? `Invoice ${state.invoices.at(-1).number} created` : `${pl(list.length, 'invoice')} created`);
}

function invoiceDialog(inv, isNew, entryIds = []) {
  const t = todayIso();
  const draw = () => {
    const amount = C.invoiceAmount(inv);
    dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>${isNew ? 'New invoice' : 'Invoice ' + esc(inv.number)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><div class="grid-form">
      <label class="field">Number<input type="text" name="number" value="${esc(inv.number)}" required></label>
      <label class="field">Client<select name="clientId" data-iv="clientId">${clientOptions(inv.clientId, { blank: 'Choose…' })}</select></label>
      <label class="field">Issued<input type="date" name="issueDate" data-iv="issueDate" value="${esc(inv.issueDate)}" required></label>
      <label class="field">Due<input type="date" name="dueDate" data-iv="dueDate" value="${esc(inv.dueDate)}"></label>
      <label class="field">Status<select name="status" data-iv="status">${[['sent', 'Sent'], ['draft', 'Draft'], ['void', 'Void']].map(([v, l]) => `<option value="${v}" ${(inv.status || 'sent') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <h3>Items</h3>
    <table><thead><tr><th>Description</th><th class="num">Qty / hours</th><th class="num">Rate</th><th class="num">Amount</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${inv.items.map((it, k) => `<tr><td><input type="text" data-it="${k}" data-f="desc" value="${esc(it.desc)}" aria-label="Description"></td>
        <td class="num"><input class="w-qty" type="number" step="any" data-it="${k}" data-f="qty" value="${n2(it.qty)}" aria-label="Quantity"></td>
        <td class="num"><input class="w-qty" type="number" step="0.01" data-it="${k}" data-f="rate" value="${n2(it.rate)}" aria-label="Rate"></td>
        <td class="num">${money((+it.qty || 0) * (+it.rate || 0))}</td><td><button class="btn icon sm" type="button" data-del-item="${k}" aria-label="Remove item">✕</button></td></tr>`).join('')}
    </tbody></table>
    <div class="row" style="margin-top:8px"><button class="btn sm" type="button" data-add-item>+ Item</button><span class="spacer"></span>
      <label class="small muted">Discount <input class="w-qty" type="number" step="0.01" min="0" data-iv="discount" value="${n2(inv.discount)}"></label>
      <label class="small muted">Sales tax % <input class="w-qty" style="width:64px" type="number" step="0.01" min="0" data-iv="salesTaxPct" value="${n2(inv.salesTaxPct)}"></label>
      <b>Total ${money(amount)}</b></div>
    <label class="field" style="margin-top:10px">Note on invoice (payment details, thanks)<textarea rows="2" data-iv="note">${esc(inv.note || '')}</textarea></label>
    ${entryIds.length ? `<p class="muted small">${entryIds.length} time entr${entryIds.length === 1 ? 'y' : 'ies'} will be marked as invoiced.</p>` : ''}
    </div>
    <div class="df">${!isNew ? '<button class="btn danger" value="delete" formnovalidate>Delete</button><button class="btn" value="duplicate" formnovalidate title="Copy this invoice with a new number and today\'s date, for monthly retainers">Duplicate</button><span class="spacer"></span>' : ''}<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save invoice</button></div></form>`;
  };
  draw();
  dlg.oninput = dlg.onchange = (ev) => {
    const el = ev.target;
    if (el.dataset.it != null) { const it = inv.items[+el.dataset.it]; it[el.dataset.f] = el.dataset.f === 'desc' ? el.value : (+el.value || 0); if (ev.type === 'change') redraw(el); return; }
    if (el.dataset.iv) {
      const k = el.dataset.iv;
      inv[k] = ['discount', 'salesTaxPct'].includes(k) ? (+el.value || 0) : el.value;
      if (k === 'clientId' && isNew) { const c = state.clients.find(c => c.id === el.value); if (c && inv.issueDate) inv.dueDate = C.addDays(inv.issueDate, C.termsFor(c, state.settings)); }
      if (ev.type === 'change' && k !== 'note') redraw(el);
    }
    if (el.name === 'number') inv.number = el.value;
  };
  const redraw = (el) => { const sel = el.dataset.it != null ? `[data-it="${el.dataset.it}"][data-f="${el.dataset.f}"]` : el.dataset.iv ? `[data-iv="${el.dataset.iv}"]` : null; later(() => { const focusSel = document.activeElement && dlg.contains(document.activeElement) ? selectorFor(document.activeElement) : null; draw(); if (focusSel) dlg.querySelector(focusSel)?.focus(); void sel; }); };
  dlg.onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.addItem != null) { const c = state.clients.find(c => c.id === inv.clientId); inv.items.push({ desc: '', qty: 1, rate: c ? +c.rate || 0 : 0 }); draw(); dlg.querySelector(`[data-it="${inv.items.length - 1}"][data-f="desc"]`)?.focus(); }
    if (b.dataset.delItem != null) { inv.items.splice(+b.dataset.delItem, 1); draw(); }
  };
  dlg.onclose = () => {
    dlg.oninput = dlg.onchange = dlg.onclick = null;
    const act = dlg.returnValue;
    if (act === 'delete') {
      const paid = state.payments.filter(p => p.invoiceId === inv.id);
      if (!window.confirm(`Delete invoice ${inv.number}?${paid.length ? ` Its ${paid.length} payment(s) stay as unlinked income.` : ''} Its time entries go back to "not invoiced".`)) return;
      state.invoices = state.invoices.filter(i => i.id !== inv.id);
      for (const p of paid) delete p.invoiceId;
      for (const e of state.time) if (e.invoiceId === inv.id) delete e.invoiceId;
      commit(); toast('Invoice deleted'); return;
    }
    if (act === 'duplicate') {
      const orig = state.invoices.find(i => i.id === inv.id) || inv;
      const c = state.clients.find(c => c.id === orig.clientId);
      const copy = { ...JSON.parse(JSON.stringify(orig)), id: uid('i'), number: C.nextInvoiceNumber(state.invoices, state.settings.invoicePrefix || 'INV-'), issueDate: t, dueDate: C.addDays(t, C.termsFor(c, state.settings)), status: 'sent' };
      // A copy starts clean: no late fee from the original, and it is not that month's retainer invoice.
      copy.items = (copy.items || []).filter(it => !it.lateFee);
      delete copy.retainerMonth;
      later(() => invoiceDialog(copy, true));
      return;
    }
    if (act !== 'save') return;
    const f = new FormData(dlg.querySelector('form'));
    inv.number = String(f.get('number')).trim() || C.nextInvoiceNumber(state.invoices, state.settings.invoicePrefix);
    const prevClient = inv.clientId;
    inv.clientId = f.get('clientId'); inv.issueDate = f.get('issueDate') || t; inv.dueDate = f.get('dueDate') || ''; inv.status = f.get('status');
    if (state.invoices.some(i => i.id !== inv.id && i.number === inv.number)) toast(`Note: another invoice is also numbered ${inv.number}`);
    // Time is marked as invoiced only on a real invoice for the client it was logged for.
    const linkTime = inv.status !== 'void' && (entryIds || []).length && state.time.filter(e => entryIds.includes(e.id)).every(e => e.clientId === inv.clientId);
    if (isNew) { state.invoices.push(inv); if (linkTime) for (const e of state.time) if (entryIds.includes(e.id)) e.invoiceId = inv.id; }
    else {
      const k = state.invoices.findIndex(i => i.id === inv.id); state.invoices[k] = inv;
      // Moving an invoice to another client moves its payments and time with it.
      if (prevClient && prevClient !== inv.clientId) { for (const p of state.payments) if (p.invoiceId === inv.id) p.clientId = inv.clientId; for (const e of state.time) if (e.invoiceId === inv.id) e.clientId = inv.clientId; }
    }
    commit(); toast(isNew ? `Invoice ${inv.number} saved` : 'Saved');
  };
  dlg.showModal();
}
function selectorFor(el) {
  if (el.dataset.it != null) return `[data-it="${el.dataset.it}"][data-f="${el.dataset.f}"]`;
  if (el.dataset.iv) return `[data-iv="${el.dataset.iv}"]`;
  if (el.name) return `[name="${el.name}"]`;
  return null;
}

function newInvoice(clientId, ids, to) {
  const t = todayIso();
  const prefix = state.settings.invoicePrefix || 'INV-';
  if (clientId) {
    const { invoice, entryIds } = C.invoiceFromTime(state, clientId, { id: uid('i'), today: t, number: C.nextInvoiceNumber(state.invoices, prefix), group: state.settings.invoiceGroup || 'entry', roundTo: +state.settings.invoiceRound || 0, ids, to });
    invoiceDialog(invoice, true, entryIds);
    return;
  }
  const c = state.clients[0];
  invoiceDialog({ id: uid('i'), number: C.nextInvoiceNumber(state.invoices, prefix), clientId: '', issueDate: t, dueDate: C.addDays(t, C.termsFor(null, state.settings)), status: 'sent', items: [{ desc: '', qty: 1, rate: 0 }], note: '' }, true);
  void c;
}

function printInvoice(id) {
  const inv = state.invoices.find(i => i.id === id); if (!inv) return;
  const s = C.invoiceStatus(inv, state.payments, todayIso());
  const client = state.clients.find(c => c.id === inv.clientId);
  const sub = inv.items.filter(it => !it.lateFee).reduce((a, it) => a + (+it.qty || 0) * (+it.rate || 0), 0);
  const area = $('#print-area');
  area.innerHTML = `<div class="inv-doc">
    <div class="row" style="align-items:flex-start"><div style="flex:1"><h1>Invoice</h1><div>${esc(inv.number)}</div></div>
      <div style="text-align:right"><b>${esc(state.settings.businessName || '')}</b><div style="white-space:pre-line">${esc(state.settings.businessDetails || '')}</div></div></div>
    <div class="row" style="margin:24px 0;align-items:flex-start"><div style="flex:1"><div class="muted small">Bill to</div><b>${esc(client?.name || '')}</b><div style="white-space:pre-line">${esc(client?.details || '')}</div></div>
      <div><div><span class="muted small">Issued</span> ${esc(fmtDate(inv.issueDate))}</div><div><span class="muted small">Due</span> ${esc(fmtDate(inv.dueDate))}</div></div></div>
    <table><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>
      ${inv.items.filter(it => !it.lateFee).map(it => `<tr><td>${esc(it.desc)}</td><td class="num">${n2(it.qty)}</td><td class="num">${money(+it.rate)}</td><td class="num">${money((+it.qty || 0) * (+it.rate || 0))}</td></tr>`).join('')}</tbody>
      <tfoot>${+inv.discount || +inv.salesTaxPct ? `<tr><td colspan="3">Subtotal</td><td class="num">${money(sub)}</td></tr>` : ''}
        ${+inv.discount ? `<tr><td colspan="3">Discount</td><td class="num">−${money(+inv.discount)}</td></tr>` : ''}
        ${+inv.salesTaxPct ? `<tr><td colspan="3">Sales tax (${n2(inv.salesTaxPct)}%)</td><td class="num">${money(Math.max(0, sub - (+inv.discount || 0)) * inv.salesTaxPct / 100)}</td></tr>` : ''}
        ${inv.items.filter(it => it.lateFee).map(it => `<tr><td colspan="3">${esc(it.desc)}</td><td class="num">${money((+it.qty || 0) * (+it.rate || 0))}</td></tr>`).join('')}
        <tr class="tot"><td colspan="3">Total</td><td class="num">${money(s.amount)}</td></tr>
        ${s.paid > 0 ? `<tr><td colspan="3">Paid</td><td class="num">${money(s.paid)}</td></tr><tr class="tot"><td colspan="3">Balance due</td><td class="num">${money(s.balance)}</td></tr>` : ''}</tfoot></table>
    ${inv.note ? `<p style="margin-top:20px;white-space:pre-line">${esc(inv.note)}</p>` : ''}
  </div>`;
  document.body.classList.add('printing-invoice');
  const done = () => { document.body.classList.remove('printing-invoice'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1500);
}

function invoiceNoteDialog(id) {
  const inv = state.invoices.find(i => i.id === id); if (!inv) return;
  const s = C.invoiceStatus(inv, state.payments, todayIso());
  const text = C.invoiceNoteText({ number: inv.number, clientName: clientName(inv.clientId), amount: s.balance > 0 ? s.balance : s.amount, dueDate: fmtDate(inv.dueDate), items: inv.items.length, businessName: state.settings.businessName, payHow: state.settings.payHow, money });
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Note for ${esc(inv.number)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">Print the invoice to PDF, then paste this into your own email with it attached. Nothing is sent from here.${state.settings.payHow ? '' : ' Add how clients can pay under Settings &amp; data and it appears here.'}</p><textarea id="rem-text" rows="8" style="width:100%">${esc(text)}</textarea></div>
    <div class="df"><button class="btn" value="cancel">Close</button><button class="btn primary" type="button" id="rem-copy">Copy text</button></div></form>`;
  $('#rem-copy', dlg).addEventListener('click', async () => {
    const v = $('#rem-text', dlg).value;
    try { await navigator.clipboard.writeText(v); toast('Copied'); } catch { $('#rem-text', dlg).select(); toast('Press Ctrl+C or Cmd+C to copy'); }
  });
  dlg.onclose = null;
  dlg.showModal();
}

function reminderDialog(id) {
  const inv = state.invoices.find(i => i.id === id); if (!inv) return;
  const s = C.invoiceStatus(inv, state.payments, todayIso());
  const text = C.reminderText({ number: inv.number, clientName: clientName(inv.clientId), amount: s.balance, dueDate: fmtDate(inv.dueDate), daysLate: s.daysLate, businessName: state.settings.businessName, money });
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Reminder for ${esc(inv.number)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">A polite note you can copy into your own email or text app. Nothing is sent from here.</p><textarea id="rem-text" rows="9" style="width:100%" aria-label="Reminder text">${esc(text)}</textarea>
      ${s.daysLate > 0 ? (C.hasLateFee(inv) ? '<p class="small muted" style="margin-top:8px">A late fee is already on this invoice.</p>' : `<div class="row small" style="margin-top:8px">Late fee <input type="number" min="0" step="any" id="fee-pct" value="${n2(state.settings.lateFeePct ?? 1.5)}" style="width:64px" aria-label="Late fee percent of the balance">% of the balance = <b id="fee-amt">${money(C.lateFee(s.balance, state.settings.lateFeePct ?? 1.5))}</b><button class="btn sm" type="button" id="fee-add">Add to invoice</button></div>
      <p class="muted small">Only add one if your terms with this client allow it. Some places cap late fees.</p>`) : ''}</div>
    <div class="df"><button class="btn" value="cancel">Close</button><button class="btn primary" type="button" id="rem-copy">Copy text</button></div></form>`;
  $('#rem-copy', dlg).addEventListener('click', async () => {
    const v = $('#rem-text', dlg).value;
    try { await navigator.clipboard.writeText(v); toast('Copied'); } catch { $('#rem-text', dlg).select(); toast('Press Ctrl+C or Cmd+C to copy'); }
  });
  $('#fee-pct', dlg)?.addEventListener('input', () => { $('#fee-amt', dlg).textContent = money(C.lateFee(s.balance, $('#fee-pct', dlg).value)); });
  $('#fee-add', dlg)?.addEventListener('click', () => {
    const pctv = Math.max(0, +$('#fee-pct', dlg).value || 0), fee = C.lateFee(s.balance, pctv);
    if (!(fee > 0)) { toast('Enter a late fee above zero'); return; }
    state.settings.lateFeePct = pctv;
    inv.items.push({ desc: `Late fee (${n2(pctv)}% of ${money(s.balance)} unpaid after ${fmtDate(inv.dueDate)})`, qty: 1, rate: fee, lateFee: true });
    save(); dlg.close(); render(); toast(`Added a ${money(fee)} late fee to ${inv.number}`);
    reminderDialog(id);
  });
  dlg.onclose = null;
  dlg.showModal();
}

function printStatement(clientId) {
  const c = state.clients.find(x => x.id === clientId); if (!c) return;
  const st = C.clientStatement(state, clientId, todayIso());
  const area = $('#print-area');
  area.innerHTML = `<div class="inv-doc">
    <div class="row" style="align-items:flex-start"><div style="flex:1"><h1>Statement</h1><div>${esc(fmtDate(todayIso()))}</div></div>
      <div style="text-align:right"><b>${esc(state.settings.businessName || '')}</b><div style="white-space:pre-line">${esc(state.settings.businessDetails || '')}</div></div></div>
    <div style="margin:20px 0"><div class="muted small">For</div><b>${esc(c.name)}</b><div style="white-space:pre-line">${esc(c.details || '')}</div></div>
    <table><thead><tr><th>Date</th><th>Item</th><th class="num">Charged</th><th class="num">Paid</th><th class="num">Balance</th></tr></thead><tbody>
      ${st.rows.map(r => `<tr><td>${esc(fmtDate(r.date))}</td><td>${r.kind === 'invoice' ? 'Invoice' : 'Payment for'} ${esc(r.ref)}</td><td class="num">${r.charge ? money(r.charge) : ''}</td><td class="num">${r.payment ? money(r.payment) : ''}</td><td class="num">${money(r.balance)}</td></tr>`).join('') || '<tr><td colspan="5">No invoices yet.</td></tr>'}
    </tbody><tfoot><tr class="tot"><td colspan="4">Balance due${st.overdue > 0 ? ` (${money(st.overdue)} past due)` : ''}</td><td class="num">${money(st.balance)}</td></tr></tfoot></table>
  </div>`;
  document.body.classList.add('printing-invoice');
  const done = () => { document.body.classList.remove('printing-invoice'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'client';
function sessionsDialog(clientId) {
  const c = state.clients.find(x => x.id === clientId); if (!c) return;
  const t = todayIso();
  const lastMonth = C.addMonths(t.slice(0, 7), -1);
  const from0 = lastMonth + '-01', to0 = C.addDays(t.slice(0, 7) + '-01', -1);
  const body = () => {
    const from = dlg.querySelector('[name=from]').value, to = dlg.querySelector('[name=to]').value;
    const log = C.sessionLog(state, clientId, from, to);
    dlg.querySelector('#sess-prev').textContent = `${pl(log.count, 'session')}, ${hrs(log.hours)} hours`;
  };
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Sessions for ${esc(c.name)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">A dated list of sessions with your notes, to send a parent or client. Amounts are left off.</p>
      <div class="grid-form"><label class="field">From<input type="date" name="from" value="${from0}"></label><label class="field">To<input type="date" name="to" value="${to0}"></label></div>
      <label class="row small" style="margin-top:8px"><input type="checkbox" name="notes" checked> Include notes</label>
      <p id="sess-prev" class="small" style="margin-top:8px"></p></div>
    <div class="df"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn" value="csv">Download CSV</button><button class="btn primary" value="print">Print</button></div></form>`;
  dlg.querySelectorAll('input[type=date]').forEach(i => i.addEventListener('change', body));
  body();
  dlg.onclose = () => {
    const v = dlg.returnValue; if (v !== 'print' && v !== 'csv') return;
    const from = dlg.querySelector('[name=from]').value, to = dlg.querySelector('[name=to]').value, notes = dlg.querySelector('[name=notes]').checked;
    const log = C.sessionLog(state, clientId, from, to);
    if (v === 'csv') {
      const rows = [['Date', 'Hours', ...(notes ? ['Notes'] : [])], ...log.rows.map(r => [r.date, r.hours, ...(notes ? [r.note] : [])])];
      download(`sessions-${slug(c.name)}-${from || 'start'}-to-${to || 'now'}.csv`, C.toCSV(rows), 'text/csv'); return;
    }
    const bal = c.prepaid ? C.packageBalance(state, clientId) : null;
    $('#print-area').innerHTML = `<div class="inv-doc">
      <div class="row" style="align-items:flex-start"><div style="flex:1"><h1>Sessions</h1><div>${esc(c.name)}</div><div class="muted">${from ? esc(fmtDate(from)) : 'Start'} to ${to ? esc(fmtDate(to)) : esc(fmtDate(t))}</div></div>
        <div style="text-align:right"><b>${esc(state.settings.businessName || '')}</b><div style="white-space:pre-line">${esc(state.settings.businessDetails || '')}</div></div></div>
      <table style="margin-top:20px"><thead><tr><th>Date</th>${notes ? '<th>Notes</th>' : ''}<th class="num">Hours</th></tr></thead><tbody>
        ${log.rows.map(r => `<tr><td>${esc(fmtDate(r.date))}</td>${notes ? `<td>${esc(r.note)}</td>` : ''}<td class="num">${hrs(r.hours)}</td></tr>`).join('') || `<tr><td colspan="${notes ? 3 : 2}">No sessions in these dates.</td></tr>`}
      </tbody><tfoot><tr class="tot"><td${notes ? ' colspan="2"' : ''}>${pl(log.count, 'session')}</td><td class="num">${hrs(log.hours)}</td></tr></tfoot></table>
      ${bal && bal.bought ? `<p style="margin-top:14px">Prepaid hours left: <b>${hrs(bal.left)}</b> of ${hrs(bal.bought)} bought.</p>` : ''}</div>`;
    document.body.classList.add('printing-invoice');
    const done = () => { document.body.classList.remove('printing-invoice'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
  };
  dlg.showModal();
}

// ---------- Payments ----------
function renderPayments() {
  const r = range();
  const t = todayIso();
  const list = state.payments.filter(p => C.inRange(p.date, r) && (!ui.clientFilter || p.clientId === ui.clientFilter)).sort((a, b) => b.date.localeCompare(a.date));
  const gross = list.reduce((a, p) => a + (+p.amount || 0), 0), fees = list.reduce((a, p) => a + (+p.fee || 0), 0);
  const open = state.invoices.filter(i => ['open', 'partial', 'overdue'].includes(C.invoiceStatus(i, state.payments, t).status));
  const inv = new Map(state.invoices.map(i => [i.id, i]));
  return `
  <div class="row"><h2>Payments received</h2><span class="spacer"></span>${periodSelect()}<select data-act="client-filter" aria-label="Client">${clientOptions(ui.clientFilter, { all: true })}</select>
    <button class="btn" data-act="import-pay">Import CSV</button><button class="btn" data-act="paste-pay" title="Paste rows copied from a spreadsheet">Paste</button></div>
  <form class="panel quick" data-form="pay" autocomplete="off" style="grid-template-columns:140px minmax(150px,1.2fr) minmax(150px,1.2fr) 110px 90px 90px minmax(100px,1fr) auto">
    <label class="field">Date<input type="date" name="date" value="${t}" required></label>
    <label class="field">Client<select name="clientId" data-k="p-client">${clientOptions(ui.payClient || state.clients[0]?.id || '')}</select></label>
    <label class="field">For invoice<select name="invoiceId"><option value="">Not linked</option>${open.filter(i => !ui.payClient || i.clientId === ui.payClient).map(i => `<option value="${esc(i.id)}">${esc(i.number)} · ${money(C.invoiceStatus(i, state.payments, t).balance)}</option>`).join('')}</select></label>
    <label class="field">Amount<input type="number" name="amount" step="0.01" min="0.01" required></label>
    <label class="field">Fee<input type="number" name="fee" step="0.01" min="0" placeholder="0"></label>
    <label class="field" title="For a prepaid package: how many hours this payment buys">Hours bought<input type="number" name="packageHours" step="0.25" min="0" placeholder="–"></label>
    <label class="field">Method / note<input type="text" name="method" placeholder="Zelle, check…"></label>
    <button class="btn primary" type="submit">Add</button>
  </form>
  <p class="muted small">${pl(list.length, 'payment')} · ${money(gross)} received${fees ? ` · ${money(fees)} fees · ${money(gross - fees)} after fees` : ''}</p>
  <div class="table-wrap"><table><thead><tr><th>Date</th><th>Client</th><th>Invoice</th><th class="num">Amount</th><th class="num">Fee</th><th class="num">After fees</th><th>Method</th><th><span class="sr-only">Actions</span></th></tr></thead>
  <tbody>${list.slice(0, ui.payLimit).map(p => `<tr><td style="white-space:nowrap">${fmtDate(p.date)}</td><td>${esc(clientName(p.clientId))}</td><td>${p.invoiceId ? esc(inv.get(p.invoiceId)?.number || '') : '<span class="muted">–</span>'}</td>
    <td class="num">${money(+p.amount)}</td><td class="num">${+p.fee ? money(+p.fee) : ''}</td><td class="num">${money((+p.amount || 0) - (+p.fee || 0))}</td><td>${p.packageHours ? `<span class="chip paid">${hrs(+p.packageHours)} h package</span> ` : ''}${esc([p.method, p.note].filter(Boolean).join(' · '))}</td>
    <td><button class="btn sm" data-edit-pay="${esc(p.id)}">Edit</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">No payments in this period.</td></tr>'}</tbody></table></div>
  ${list.length > ui.payLimit ? `<p><button class="btn" data-act="more-pay">Show more</button></p>` : ''}
  <p class="muted small">Use the fee column for what a platform or card processor kept. Your real hourly rate is worked out after fees.</p>`;
}

function payDialog(invId) {
  const inv = state.invoices.find(i => i.id === invId); if (!inv) return;
  const s = C.invoiceStatus(inv, state.payments, todayIso());
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Payment for ${esc(inv.number)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="small">${esc(clientName(inv.clientId))} · balance ${money(s.balance)}</p><div class="grid-form">
      <label class="field">Date<input type="date" name="date" value="${todayIso()}" required></label>
      <label class="field">Amount<input type="number" name="amount" step="0.01" min="0.01" value="${s.balance.toFixed(2)}" required></label>
      <label class="field">Fee kept by processor<input type="number" name="fee" step="0.01" min="0" value=""></label>
      <label class="field">Method<input type="text" name="method" placeholder="Zelle, check, card…"></label></div></div>
    <div class="df"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Record payment</button></div></form>`;
  dlg.onclose = () => {
    if (dlg.returnValue !== 'save') return;
    const f = new FormData(dlg.querySelector('form'));
    const amount = C.parseNumber(f.get('amount'));
    if (!(amount > 0)) { toast('Amount not understood'); return; }
    state.payments.push({ id: uid('p'), date: f.get('date'), clientId: inv.clientId, invoiceId: inv.id, amount, fee: +f.get('fee') || 0, method: String(f.get('method')).trim(), note: '' });
    commit(); toast(amount + 0.005 >= s.balance ? `${inv.number} is paid` : 'Part payment recorded');
  };
  dlg.showModal();
}

function editPayDialog(id) {
  const p = state.payments.find(x => x.id === id); if (!p) return;
  const t = todayIso();
  const invs = state.invoices.filter(i => i.id === p.invoiceId || (i.clientId === p.clientId && ['open', 'partial', 'overdue'].includes(C.invoiceStatus(i, state.payments, t).status)));
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Edit payment</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><div class="grid-form">
      <label class="field">Date<input type="date" name="date" value="${esc(p.date)}" required></label>
      <label class="field">Client<select name="clientId">${clientOptions(p.clientId)}</select></label>
      <label class="field">For invoice<select name="invoiceId"><option value="">Not linked</option>${invs.map(i => `<option value="${esc(i.id)}" ${i.id === p.invoiceId ? 'selected' : ''}>${esc(i.number)}</option>`).join('')}</select></label>
      <label class="field">Amount<input type="number" name="amount" step="0.01" min="0.01" value="${n2(p.amount)}" required></label>
      <label class="field">Fee<input type="number" name="fee" step="0.01" min="0" value="${n2(p.fee)}"></label>
      <label class="field">Method<input type="text" name="method" value="${esc(p.method || '')}"></label>
      <label class="field">Hours bought (prepaid)<input type="number" name="packageHours" step="0.25" min="0" value="${n2(p.packageHours)}"></label>
      <label class="field" style="grid-column:1/-1">Note<input type="text" name="note" value="${esc(p.note || '')}"></label>
    </div></div>
    <div class="df"><button class="btn danger" value="delete" formnovalidate>Delete</button><span class="spacer"></span><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div></form>`;
  dlg.onclose = () => {
    if (dlg.returnValue === 'delete') { state.payments = state.payments.filter(x => x.id !== id); commit(); toast('Payment deleted'); return; }
    if (dlg.returnValue !== 'save') return;
    const f = new FormData(dlg.querySelector('form'));
    const amount = C.parseNumber(f.get('amount'));
    if (!(amount > 0)) { toast('Amount not understood, nothing changed'); return; }
    const invoiceId = f.get('invoiceId') || undefined;
    const inv = state.invoices.find(i => i.id === invoiceId);
    Object.assign(p, { date: f.get('date'), clientId: inv ? inv.clientId : f.get('clientId'), invoiceId, amount, fee: +f.get('fee') || 0, method: String(f.get('method')).trim(), note: String(f.get('note')).trim() });
    if (+f.get('packageHours') > 0) p.packageHours = +f.get('packageHours'); else delete p.packageHours;
    commit(); toast('Saved');
  };
  dlg.showModal();
}

// ---------- Expenses ----------
function renderExpenses() {
  const r = range();
  const list = state.expenses.filter(e => C.inRange(e.date, r)).sort((a, b) => b.date.localeCompare(a.date));
  const byCat = new Map();
  for (const e of list) byCat.set(e.category || 'Other', (byCat.get(e.category || 'Other') || 0) + (+e.amount || 0));
  const total = list.reduce((a, e) => a + (+e.amount || 0), 0);
  const cats = [...new Set([...EXP_CATS, ...state.expenses.map(e => e.category).filter(Boolean)])];
  return `
  <div class="row"><h2>Expenses</h2><span class="spacer"></span>${periodSelect()}<button class="btn" data-act="import-exp">Import CSV</button><button class="btn" data-act="paste-exp" title="Paste rows copied from a spreadsheet">Paste</button></div>
  <form class="panel quick" data-form="exp" autocomplete="off" style="grid-template-columns:140px minmax(140px,1fr) 110px minmax(160px,2fr) auto auto">
    <label class="field">Date<input type="date" name="date" value="${todayIso()}" required></label>
    <label class="field">Category<input type="text" name="category" list="expcats" value="Software" required></label>
    <label class="field">Amount<input type="number" name="amount" step="0.01" min="0.01" required></label>
    <label class="field">Note<input type="text" name="note"></label>
    <label class="check" title="Repeats on the same day every month, like a software subscription"><input type="checkbox" name="monthly"> Monthly</label>
    <button class="btn primary" type="submit">Add</button>
    <datalist id="expcats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  </form>
  ${(() => { const due = C.dueMonthlyExpenses(state.expenses, todayIso()); return due.length ? `<div class="panel" style="margin-top:10px"><div class="row"><h3 style="margin:0">Monthly expenses to log</h3><span class="spacer"></span><button class="btn sm primary" data-act="exp-due-all">Add all ${due.length}</button></div>
    ${due.slice(0, 8).map(d => `<div class="row small" style="margin:6px 0"><span style="flex:1">${esc(fmtDate(d.date))} · ${esc(d.category)}${d.note ? ' · ' + esc(d.note) : ''}</span><b>${money(d.amount)}</b></div>`).join('')}${due.length > 8 ? `<p class="muted small">…and ${due.length - 8} more</p>` : ''}
    <p class="muted small">From expenses you marked monthly. Check the amount still matches your statement; edit any that changed.</p></div>` : ''; })()}
  <form class="panel row" data-form="miles" autocomplete="off" style="margin-top:10px">
    <b>Log miles</b>
    <input type="date" name="date" value="${todayIso()}" required aria-label="Date of trip">
    <input type="number" name="miles" step="0.1" min="0.1" placeholder="Miles" required style="width:90px" aria-label="Miles">
    <input type="text" name="note" placeholder="Trip, e.g. tutoring at client's home" style="flex:1;min-width:160px" aria-label="Trip purpose">
    <label class="small muted">at <input type="number" name="rate" step="0.001" min="0" value="${n2(state.settings.ownMileRate ? state.settings.mileRate : C.irsMileRate(todayIso()) ?? state.settings.mileRate)}" placeholder="rate" style="width:80px" aria-label="Rate per mile"> per mile</label>
    <button class="btn" type="submit">Add trip</button>
    <span class="muted small" style="flex-basis:100%">${(state.settings.currency || "USD") === "USD" ? "The rate follows the date of the trip: the IRS business rate was 72.5¢ a mile through June 30, 2026, 76¢ from July 1, and is 76.5¢ from January 1, 2027. Type your own to use that instead; clear it to go back." : "Use the rate your tax authority allows for the year. Freelance Ledger remembers the last rate you used."}</span>
  </form>
  <div class="two" style="margin-top:14px">
    <div class="table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="num">Amount</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${list.slice(0, ui.expLimit).map(e => `<tr><td style="white-space:nowrap">${fmtDate(e.date)}</td><td>${esc(e.category)}</td><td>${e.monthly ? '<span class="chip">monthly</span> ' : ''}${esc(e.note || '')}</td><td class="num">${money(+e.amount)}</td><td class="row" style="flex-wrap:nowrap;gap:4px">${e.monthly ? `<button class="btn sm" data-monthly-off="${esc(e.id)}" title="Stop offering this expense every month">Stop monthly</button>` : ''}<button class="btn sm" data-del-exp="${esc(e.id)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No expenses in this period.</td></tr>'}
    </tbody></table>${list.length > ui.expLimit ? `<p style="padding:0 10px"><button class="btn" data-act="more-exp">Show more</button></p>` : ''}</div>
    <div class="panel"><h3 style="margin-top:0">By category</h3>${[...byCat].sort((a, b) => b[1] - a[1]).map(([c, v], k) => `<div class="hbar"><span>${esc(c)}</span><div class="track"><div class="fill" style="width:${total ? v / total * 100 : 0}%;background:${COLORS[k % COLORS.length]}"></div></div><span class="small">${money(v, 0)}</span></div>`).join('') || '<p class="muted">None yet.</p>'}
      <p class="small"><b>Total ${money(total)}</b></p></div>
  </div>`;
}

// ---------- Clients ----------
function renderClients() {
  const t = todayIso();
  const all = C.periodRange('all', t);
  const stats = new Map(C.byClient(state, all).map(x => [x.client.id, x]));
  const ag = C.aging(state.invoices, state.payments, t);
  const owed = new Map();
  for (const x of ag.list) owed.set(x.inv.clientId, (owed.get(x.inv.clientId) || 0) + x.balance);
  const lastWork = new Map();
  for (const e of state.time) if (!lastWork.has(e.clientId) || lastWork.get(e.clientId) < e.date) lastWork.set(e.clientId, e.date);
  return `
  <div class="row"><h2>Clients</h2><span class="spacer"></span><button class="btn" data-act="import-cli">Import CSV</button><button class="btn" data-act="paste-cli" title="Paste rows copied from a spreadsheet">Paste</button><button class="btn primary" data-act="new-client">+ Client</button></div>
  <div class="table-wrap"><table><thead><tr><th>Client</th><th class="num">Rate</th><th class="num">Terms</th><th class="num">Earned (all time)</th><th class="num">Hours</th><th class="num">Real rate</th><th class="num">Owed</th><th>Last work</th><th><span class="sr-only">Actions</span></th></tr></thead>
  <tbody>${state.clients.slice().sort((a, b) => (a.archived ? 1 : 0) - (b.archived ? 1 : 0) || a.name.localeCompare(b.name)).map(c => { const x = stats.get(c.id); return `<tr ${c.archived ? 'style="opacity:.55"' : ''}>
    <td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${clientColor(c.id)};margin-right:6px"></span><b>${esc(c.name)}</b>${c.noInvoices ? ' <span class="chip draft">platform</span>' : ''}${c.prepaid ? ' <span class="chip draft">prepaid</span>' : ''}${+c.retainerAmount > 0 ? ` <span class="chip draft">${money(+c.retainerAmount, 0)} a month</span>` : ''}${c.archived ? ' <span class="chip draft">archived</span>' : ''}<div class="muted small">${esc(c.note || '')}</div></td>
    <td class="num">${money(+c.rate)}</td><td class="num">${c.noInvoices || c.prepaid ? '–' : C.termsFor(c, state.settings) + ' days'}</td>
    <td class="num">${x ? money(x.net, 0) : '–'}</td><td class="num">${x ? hrs(x.hours) : '–'}</td><td class="num">${x?.rate != null ? money(x.rate) : '–'}</td>
    <td class="num">${owed.get(c.id) ? `<b>${money(owed.get(c.id))}</b>` : ''}${(() => { const inv = state.invoices.filter(i => i.clientId === c.id); const paid = inv.filter(i => C.invoiceStatus(i, state.payments, t).status === 'paid').length; const d = paid >= 2 ? C.daysToPay(inv, state.payments, t) : null; return d != null ? `<div class="muted small" title="Average days from invoice to payment, over ${paid} paid invoices">pays in ${Math.round(d)} days</div>` : ''; })()}</td><td>${lastWork.get(c.id) ? fmtDate(lastWork.get(c.id)) + (!c.archived && C.daysBetween(lastWork.get(c.id), t) > 45 ? `<div class="muted small">${C.daysBetween(lastWork.get(c.id), t)} days ago</div>` : '') : ''}</td>
    <td class="row" style="flex-wrap:nowrap;gap:4px"><button class="btn sm" data-edit-client="${esc(c.id)}">Edit</button><button class="btn sm" data-sessions="${esc(c.id)}" title="Print or download a log of sessions for this client">Sessions</button>${c.noInvoices || c.prepaid ? '' : `<button class="btn sm" data-statement="${esc(c.id)}">Statement</button>`}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">No clients yet.</td></tr>'}</tbody></table></div>
  <p class="muted small">Real rate is money received after fees divided by hours logged for that client. When it is far below the rate you charge, look for unbilled time, long calls or slow payers.</p>
  ${ratePlanner()}`;
}

function planDefaults() {
  const t = todayIso();
  const r12 = C.periodRange('12m', t);
  const s = C.incomeSummary(state, r12);
  const weeks = Math.max(1, C.daysBetween(r12.from, t) / 7);
  const taxPct = state.settings.taxMode === 'us' ? Math.round(C.taxSetAside(Math.max(s.profit, 1), state.settings).rate * 100) : +state.settings.taxPct || 25;
  return {
    takeHome: Math.round(Math.max(s.profit * (1 - taxPct / 100), 0) / 1000) * 1000 || 40000,
    taxPct, expenses: Math.round(s.expenses), weeksOff: 4,
    hoursPerWeek: Math.round(s.billableHours / weeks) || 20,
    feePct: s.gross > 0 ? Math.round(s.fees / s.gross * 1000) / 10 : 0,
  };
}
function ratePlanner() {
  const p = { ...planDefaults(), ...(state.settings.plan || {}) };
  const res = C.requiredRate(p);
  const t = todayIso();
  const s = C.incomeSummary(state, C.periodRange('12m', t));
  const billed = s.billableHours > 0 ? s.invoiced / Math.max(1, state.time.filter(e => C.inRange(e.date, C.periodRange('12m', t)) && e.billable !== false && !state.clients.find(c => c.id === e.clientId)?.noInvoices).reduce((a, e) => a + (+e.hours || 0), 0)) : null;
  const f = (k, label, step, title = '') => `<label class="field" title="${esc(title)}">${label}<input type="number" min="0" step="${step}" data-plan="${k}" data-k="plan-${k}" value="${n2(p[k])}"></label>`;
  return `<h3>What should I charge?</h3>
  <div class="panel"><p class="small muted" style="margin-top:0">Work back from the money you want to keep. Starting values come from your last 12 months; change any of them.</p>
  <div class="grid-form">
    ${f('takeHome', 'Take home per year, after tax', 500)}
    ${f('taxPct', 'Tax set-aside %', 1)}
    ${f('expenses', 'Business expenses per year', 100)}
    ${f('feePct', 'Platform and card fees %', 0.5, 'Share of what clients pay that a platform or card processor keeps')}
    ${f('weeksOff', 'Weeks off per year', 1)}
    ${f('hoursPerWeek', 'Billable hours per week', 1, 'Hours you can actually bill, not hours worked')}
  </div>
  <div class="summary"><div class="s"><div class="l">Rate you need</div><div class="v">${money(res.rate)}<span class="muted small"> /hour</span></div></div>
    <div class="s"><div class="l">Clients pay you per year</div><div class="v">${money(res.grossNeeded, 0)}</div></div>
    <div class="s"><div class="l">Billable hours per year</div><div class="v">${hrs(res.hours)}</div></div>
    ${billed ? `<div class="s"><div class="l">You billed lately</div><div class="v">${money(billed)}<span class="muted small"> /hour</span></div></div>` : ''}</div>
  ${state.settings.plan ? '<button class="btn sm" data-act="plan-reset">Reset to my numbers</button>' : ''}
  ${(() => { const pr = +(state.settings.raisePct ?? 10); const ri = C.raiseImpact(state, pr, t); return ri.hours > 0 ? `<p class="small" style="margin-bottom:0">Raising your own clients' rates by <input type="number" min="0" max="100" step="1" data-set="raisePct" data-k="s-raise" value="${n2(pr)}" style="width:60px" aria-label="Rate rise percent">% would bring in about <b>${money(ri.extra, 0)}</b> more a year at your last 12 months of hours, or let you work about <b>${hrs(ri.hoursSavedPerWeek)}</b> fewer hours a week for the same money.${state.clients.some(c => c.noInvoices) ? ' Platform work is left out, since the platform sets that rate.' : ''}</p>` : ''; })()}</div>`;
}

function clientDialog(id) {
  const isNew = !id;
  const c = isNew ? { id: uid('c'), name: '', rate: state.clients[0]?.rate || 50, terms: '', note: '', details: '', noInvoices: false, color: COLORS[state.clients.length % COLORS.length] } : state.clients.find(x => x.id === id);
  if (!c) return;
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>${isNew ? 'New client' : 'Edit ' + esc(c.name)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><div class="grid-form">
      <label class="field" style="grid-column:1/-1">Name<input type="text" name="name" value="${esc(c.name)}" required></label>
      <label class="field">Hourly rate<input type="number" name="rate" step="0.01" min="0" value="${n2(c.rate)}"></label>
      ${!isNew && C.unbilled(state).some(e => e.clientId === c.id && (e.rate == null || e.rate === '')) ? `<label class="check" style="grid-column:1/-1"><input type="checkbox" name="rateUnbilled"> If the rate changes, use the new rate for time not invoiced yet too</label>` : ''}
      <label class="field">Pays within (days)<input type="number" name="terms" step="1" min="0" value="${n2(c.terms)}"></label>
      <label class="field">Color<input type="color" name="color" value="${esc(/^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '#2563eb')}" style="height:36px;padding:2px"></label>
      <label class="field" style="grid-column:1/-1">Short note<input type="text" name="note" value="${esc(c.note || '')}" placeholder="e.g. SAT prep, website project"></label>
      <label class="field" style="grid-column:1/-1">Billing details for invoices<textarea name="details" rows="2">${esc(c.details || '')}</textarea></label>
      <fieldset style="grid-column:1/-1;border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin:0"><legend class="small muted" style="font-weight:600">Monthly retainer (optional)</legend>
        <div class="grid-form">
          <label class="field">Amount per month<input type="number" name="retainerAmount" step="0.01" min="0" value="${n2(c.retainerAmount)}" placeholder="none"></label>
          <label class="field">What it covers<input type="text" name="retainerLabel" value="${esc(c.retainerLabel || '')}" placeholder="Monthly retainer"></label>
          <label class="field">Invoice on day<input type="number" name="retainerDay" step="1" min="1" max="28" value="${n2(c.retainerDay || 1)}"></label>
          <label class="field">Starting<input type="month" name="retainerStart" value="${esc(/^\d{4}-\d{2}$/.test(c.retainerStart || '') ? c.retainerStart : todayIso().slice(0, 7))}"></label>
        </div><p class="muted small" style="margin:6px 0 0">Each month the Invoices tab offers a one-click invoice for this amount. Nothing is sent anywhere.</p></fieldset>
      <label class="check" style="grid-column:1/-1"><input type="checkbox" name="prepaid" ${c.prepaid ? 'checked' : ''}> Pays for packages of hours up front (record each package as a payment with the hours it buys)</label>
      <label class="check" style="grid-column:1/-1"><input type="checkbox" name="noInvoices" ${c.noInvoices ? 'checked' : ''}> A platform pays me for this client's work (no invoices)</label>
      ${!isNew ? `<label class="check"><input type="checkbox" name="archived" ${c.archived ? 'checked' : ''}> Archived</label>` : ''}
    </div></div>
    <div class="df">${!isNew ? '<button class="btn danger" value="delete" formnovalidate>Delete</button><span class="spacer"></span>' : ''}<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div></form>`;
  dlg.onclose = () => {
    if (dlg.returnValue === 'delete') {
      const used = state.time.some(e => e.clientId === c.id) || state.invoices.some(i => i.clientId === c.id) || state.payments.some(p => p.clientId === c.id);
      if (used) { toast('This client has records. Archive it instead, so your history stays correct.'); return; }
      state.clients = state.clients.filter(x => x.id !== c.id); commit(); toast('Client deleted'); return;
    }
    if (dlg.returnValue !== 'save') return;
    const f = new FormData(dlg.querySelector('form'));
    // A new rate applies from now on: time already logged keeps the rate it was logged at.
    const oldRate = +c.rate || 0, newRate = +f.get('rate') || 0;
    let kept = 0;
    const unbilledToo = f.get('rateUnbilled') === 'on';
    const open = new Set(C.unbilled(state).map(e => e.id));
    if (!isNew && oldRate > 0 && newRate !== oldRate) for (const e of state.time) if (e.clientId === c.id && (e.rate == null || e.rate === '') && !(unbilledToo && open.has(e.id))) { e.rate = oldRate; kept++; }
    Object.assign(c, { name: String(f.get('name')).trim() || 'Unnamed client', rate: +f.get('rate') || 0, terms: String(f.get('terms')).trim() === '' ? '' : Math.max(0, Math.round(+f.get('terms') || 0)), color: f.get('color'), note: String(f.get('note')).trim(), details: String(f.get('details')).trim(), noInvoices: f.get('noInvoices') === 'on', prepaid: f.get('prepaid') === 'on', archived: f.get('archived') === 'on',
      retainerAmount: Math.max(0, +f.get('retainerAmount') || 0), retainerLabel: String(f.get('retainerLabel')).trim(), retainerDay: Math.min(28, Math.max(1, Math.round(+f.get('retainerDay') || 1))), retainerStart: /^\d{4}-\d{2}$/.test(String(f.get('retainerStart'))) ? String(f.get('retainerStart')) : todayIso().slice(0, 7) });
    if (isNew) state.clients.push(c);
    commit(); toast(isNew ? 'Client added' : kept ? `Saved. ${pl(kept, 'entry', 'entries')} already logged ${kept === 1 ? 'keeps' : 'keep'} the old rate.` : 'Saved');
  };
  dlg.showModal();
}

// ---------- Taxes ----------
function renderTaxes() {
  const t = todayIso(), y = +t.slice(0, 4);
  const s = state.settings;
  const yr = C.periodRange('ytd', t);
  const sum = C.incomeSummary(state, yr);
  const tax = C.taxSetAside(sum.profit, s, y);
  const qs = C.taxByQuarter(state, y, t);
  const savedYtd = (state.taxPayments || []).filter(p => p.date >= `${y}-01-01`).reduce((a, p) => a + (+p.amount || 0), 0);
  return `
  <h2>Tax set-aside</h2>
  <div class="notice"><b>A savings guide, not tax advice.</b> This only estimates how much of your income to put aside so a tax bill doesn't surprise you. Real tax depends on your country, state, deductions, credits and other income. Check with a tax professional or your tax authority.</div>
  <div class="panel"><div class="grid-form">
    <label class="field">How to estimate<select data-set="taxMode" data-k="t-mode"><option value="flat" ${s.taxMode !== 'us' ? 'selected' : ''}>A flat share of profit</option><option value="us" ${s.taxMode === 'us' ? 'selected' : ''}>US self-employed (rough)</option></select></label>
    ${s.taxMode === 'us' ? `
    <label class="field" title="Your guess at your federal income tax bracket">Federal income tax rate %<input type="number" min="0" max="60" step="1" data-set="incomeTaxPct" data-k="t-inc" value="${n2(s.incomeTaxPct)}"></label>
    <label class="field">State or local tax %<input type="number" min="0" max="20" step="0.5" data-set="stateTaxPct" data-k="t-state" value="${n2(s.stateTaxPct)}"></label>` : `
    <label class="field">Share to set aside %<input type="number" min="0" max="70" step="1" data-set="taxPct" data-k="t-pct" value="${n2(s.taxPct)}"></label>`}
  </div>
  ${s.taxMode === 'us' ? `<p class="muted small">Adds self-employment tax (15.3% on 92.35% of profit, less once you pass the year’s Social Security limit) to income tax at your chosen rate on profit less half of that, plus the state rate. It leaves out the standard deduction, the qualified business income deduction and credits, so for most people it errs on the high side.</p>` : `<p class="muted small">Many freelancers put aside 25 to 30% of profit. Pick what has worked for you.</p>`}
  </div>
  <div class="cards" style="margin-top:14px">
    <div class="card kpi"><div class="label">${y} profit so far</div><div class="value">${money(sum.profit, 0)}</div><div class="sub">${money(sum.net, 0)} income after fees − ${money(sum.expenses, 0)} expenses</div></div>
    <div class="card kpi"><div class="label">Set aside so far</div><div class="value">${money(tax.total, 0)}</div><div class="sub">${tax.se != null ? `${money(tax.se, 0)} self-employment + ${money(tax.income + tax.state, 0)} income` : `${pct(tax.rate)} of profit`}</div></div>
    <div class="card kpi"><div class="label">Saved or paid</div><div class="value">${money(savedYtd, 0)}</div><div class="sub">${tax.total - savedYtd > 0 ? `${money(tax.total - savedYtd, 0)} still to put aside` : 'You are covered'}</div></div>
  </div>
  <h3>By estimated-payment period (US calendar)</h3><p class="muted small">A payment you record counts toward the next due date on or after it.</p>
  <div class="table-wrap"><table><thead><tr><th>Income received</th><th class="num">Profit</th><th class="num">Set aside</th><th>Usually due</th><th class="num">Saved or paid</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${qs.map(q => `<tr${q.current ? ' style="font-weight:600"' : ''}><td>${q.label}</td><td class="num">${money(q.profit, 0)}</td><td class="num">${money(q.setAside, 0)}</td><td>${fmtDate(q.due)}</td><td class="num">${q.paid ? money(q.paid, 0) : ''}</td><td>${q.current ? '<span class="chip open">now</span>' : q.past ? '<span class="chip draft">past</span>' : ''}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="muted small">The windows and due dates follow the IRS Form 1040-ES schedule; a due date that falls on a weekend or holiday moves to the next business day. Outside the US, use the flat share and your own country's dates.</p>
  ${yearSummarySection()}
  <h3>Money saved or paid toward tax</h3>
  <form class="panel quick" data-form="taxpay" style="grid-template-columns:140px 120px minmax(160px,2fr) auto">
    <label class="field">Date<input type="date" name="date" value="${t}" required></label>
    <label class="field">Amount<input type="number" name="amount" step="0.01" min="0.01" required></label>
    <label class="field">Note<input type="text" name="note" placeholder="Moved to tax savings, Q2 payment…"></label>
    <button class="btn primary" type="submit">Add</button>
  </form>
  ${state.taxPayments.length ? `<div class="table-wrap" style="margin-top:10px"><table><tbody>${state.taxPayments.slice().sort((a, b) => b.date.localeCompare(a.date)).map(p => `<tr><td style="white-space:nowrap">${fmtDate(p.date)}</td><td>${esc(p.note || '')}</td><td class="num">${money(+p.amount)}</td><td><button class="btn sm" data-del-tax="${esc(p.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
}

function yearSummaryHTML(y) {
  const ys = C.yearSummary(state, y);
  const us = state.settings.taxMode === 'us';
  return `<table><tbody>
    <tr><td>Money received from clients</td><td class="num">${money(ys.gross)}</td></tr>
    <tr><td>Platform and card fees</td><td class="num">−${money(ys.fees)}</td></tr>
    <tr><td><b>Income after fees</b></td><td class="num"><b>${money(ys.net)}</b></td></tr>
    ${ys.expensesByCat.map(([c, v]) => `<tr><td style="padding-left:22px">${esc(c)}${us ? `<div class="muted small">Usually Schedule C ${esc(C.scheduleCLine(c))}</div>` : ''}</td><td class="num">−${money(v)}</td></tr>`).join('')}
    <tr><td>Total expenses</td><td class="num">−${money(ys.expenses)}</td></tr>
    <tr><td><b>Profit</b></td><td class="num"><b>${money(ys.profit)}</b></td></tr>
    <tr><td>Hours logged</td><td class="num">${hrs(ys.hours)}</td></tr>
  </tbody></table>${us ? '<p class="muted small">Schedule C lines are a common placement, offered as a starting point for your preparer. They are not tax advice.</p>' : ''}
  <h3>Income by client</h3><table><tbody>${ys.clients.filter(c => c.gross > 0).map(c => `<tr><td>${esc(c.client.name)}</td><td class="num">${money(c.gross)}</td><td class="num">${c.fees ? '−' + money(c.fees) + ' fees' : ''}</td></tr>`).join('') || '<tr><td class="muted">No income</td></tr>'}</tbody></table>`;
}
function yearSummarySection() {
  const years = C.yearsWithData(state);
  if (!years.length) return '';
  const y = ui.summaryYear && years.includes(ui.summaryYear) ? ui.summaryYear : years[0];
  return `<h3>Year summary</h3>
  <div class="panel"><div class="row"><select data-act="summary-year" aria-label="Year">${years.map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <span class="muted small">Totals to hand to whoever does your taxes. Cash basis: income counts when it was received.</span><span class="spacer"></span>
    <button class="btn sm" data-act="summary-print">Print</button><button class="btn sm" data-act="summary-csv">CSV</button></div>
    <div style="max-width:560px;margin-top:10px">${yearSummaryHTML(y)}</div></div>`;
}

// ---------- Settings & data ----------
function renderData() {
  const s = state.settings;
  const cur = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'NZD', 'MXN', 'INR', 'JPY'];
  return `
  <h2>Settings &amp; data</h2>
  <div class="panel"><div class="grid-form">
    <label class="field">Currency<select data-set="currency" data-k="s-cur">${cur.map(c => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="field">Default payment terms (days)<input type="number" min="0" step="1" data-set="terms" data-k="s-terms" value="${n2(s.terms)}"></label>
    <label class="field">Invoice number prefix<input type="text" data-set="invoicePrefix" data-k="s-prefix" value="${esc(s.invoicePrefix)}"></label>
    <label class="field">Invoices from time list<select data-set="invoiceGroup" data-k="s-group"><option value="entry" ${!['rate', 'project'].includes(s.invoiceGroup) ? 'selected' : ''}>one line per entry</option><option value="rate" ${s.invoiceGroup === 'rate' ? 'selected' : ''}>one line per rate</option><option value="project" ${s.invoiceGroup === 'project' ? 'selected' : ''}>one line per project</option></select></label>
    <label class="field">Bill each entry in steps of<select data-set="invoiceRound" data-k="s-iround">${[0, 6, 10, 15, 30, 60].map(v => `<option value="${v}" ${(+s.invoiceRound || 0) === v ? 'selected' : ''}>${v ? v + ' minutes, rounded up' : 'exact time'}</option>`).join('')}</select></label>
    <label class="field">Weekly hours goal<input type="number" min="0" step="1" data-set="weeklyGoal" data-k="s-goal" value="${n2(s.weeklyGoal)}"></label>
    <label class="field" style="grid-column:1/-1">Your name or business (on invoices)<input type="text" data-set="businessName" data-k="s-bn" value="${esc(s.businessName)}"></label>
    <label class="field" style="grid-column:1/-1">Contact and payment details (on invoices)<textarea rows="2" data-set="businessDetails" data-k="s-bd">${esc(s.businessDetails)}</textarea></label>
    <label class="field" style="grid-column:1/-1">How clients can pay (for invoice notes)<input type="text" data-set="payHow" data-k="s-payhow" value="${esc(s.payHow || '')}" placeholder="Zelle or Venmo to your number, or a check"></label>
  </div></div>
  <h3>Your data</h3>
  <div class="panel">
    <p class="small">Everything is stored in this browser on this device. Nothing is uploaded. To move to another computer, download a backup and open it there. ${(() => { const kb = (localStorage.getItem(KEY) || '').length / 1024; return `<span class="muted">Saved data uses about ${kb < 1024 ? Math.max(1, Math.round(kb)) + ' KB' : (kb / 1024).toFixed(1) + ' MB'} of the roughly 5 MB a browser allows.${kb > 3500 ? ' That is getting close, so download a backup and clear out old records.' : ''}</span>`; })()}</p>
    <div class="row">
      <button class="btn primary" data-act="backup">Download backup (.json)</button>
      <button class="btn" data-act="restore">Open a backup…</button>
      <button class="btn" data-act="exp-time">Time (CSV)</button>
      <button class="btn" data-act="exp-pay">Payments (CSV)</button>
      <button class="btn" data-act="exp-inv">Invoices (CSV)</button>
      <button class="btn" data-act="exp-cli">Clients (CSV)</button>
      <button class="btn" data-act="exp-exp">Expenses (CSV)</button>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="load-sample">Load sample data</button><button class="btn danger" data-act="clear">Start empty</button></div>
  </div>
  <h3>Importing</h3>
  <p class="small muted">Time imports read exports from Toggl Track, Clockify and Harvest, or any CSV with a date, hours (decimal or 1:30:00) and client. Payment imports read PayPal and Stripe activity exports or any CSV with a date and amount; refunds, payouts and rows that look already imported are skipped. You can check how columns are matched before anything is saved.</p>`;
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportCSV(kind) {
  const t = todayIso(), inv = new Map(state.invoices.map(i => [i.id, i]));
  let rows;
  if (kind === 'time') rows = [['Date', 'Client', 'Project', 'Hours', 'Rate', 'Value', 'Billable', 'Invoice', 'Note'], ...state.time.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, clientName(e.clientId), e.project || '', e.hours, C.entryRate(e, state.clients), C.entryValue(e, state.clients), e.billable === false ? 'No' : 'Yes', inv.get(e.invoiceId)?.number || '', e.note || ''])];
  if (kind === 'pay') rows = [['Date', 'Client', 'Invoice', 'Amount', 'Fee', 'After fees', 'Method', 'Note'], ...state.payments.slice().sort((a, b) => a.date.localeCompare(b.date)).map(p => [p.date, clientName(p.clientId), inv.get(p.invoiceId)?.number || '', p.amount, p.fee || 0, ((+p.amount || 0) - (+p.fee || 0)).toFixed(2), p.method || '', p.note || ''])];
  if (kind === 'inv') rows = [['Number', 'Client', 'Issued', 'Due', 'Amount', 'Paid', 'Balance', 'Status'], ...state.invoices.map(i => { const s = C.invoiceStatus(i, state.payments, t); return [i.number, clientName(i.clientId), i.issueDate, i.dueDate, s.amount, s.paid, s.balance, s.status]; })];
  if (kind === 'cli') {
    const stats = new Map(C.byClient(state, C.periodRange('all', t)).map(x => [x.client.id, x]));
    const owed = new Map(); for (const x of C.aging(state.invoices, state.payments, t).list) owed.set(x.inv.clientId, (owed.get(x.inv.clientId) || 0) + x.balance);
    rows = [['Client', 'Rate', 'Terms (days)', 'Hours', 'Received', 'Fees', 'After fees', 'Per hour', 'Owed', 'Archived'], ...state.clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => { const x = stats.get(c.id) || { hours: 0, gross: 0, fees: 0, net: 0, rate: null }; return [c.name, c.rate || 0, c.terms || 0, Math.round(x.hours * 100) / 100, Math.round(x.gross * 100) / 100, Math.round(x.fees * 100) / 100, Math.round(x.net * 100) / 100, x.rate == null ? '' : Math.round(x.rate * 100) / 100, Math.round((owed.get(c.id) || 0) * 100) / 100, c.archived ? 'yes' : '']; })];
  }
  if (kind === 'exp') rows = [['Date', 'Category', 'Amount', 'Note'], ...state.expenses.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, e.category, e.amount, e.note || ''])];
  download(`${{ time: 'time', pay: 'payments', inv: 'invoices', exp: 'expenses', cli: 'clients' }[kind]}-${t}.csv`, C.toCSV(rows), 'text/csv');
}

function pickFile(accept) {
  return new Promise((resolve) => { const f = $('#filepick'); f.accept = accept; f.value = ''; f.onchange = () => resolve(f.files[0] || null); f.click(); });
}
// Paste rows copied from a spreadsheet instead of choosing a file. Tabs, commas and semicolons all work.
function pasteDialog(title, then) {
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>${esc(title)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">Copy the rows from your spreadsheet, header row included, and paste them here.</p><textarea id="paste-text" rows="10" style="width:100%;font-family:ui-monospace,monospace;font-size:12px" aria-label="Pasted rows"></textarea></div>
    <div class="df"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="go">Continue</button></div></form>`;
  dlg.onclose = () => { if (dlg.returnValue !== 'go') return; const t = dlg.querySelector('#paste-text').value; if (!t.trim()) { toast('Nothing was pasted'); return; } setTimeout(() => then(t), 0); };
  dlg.showModal();
  setTimeout(() => dlg.querySelector('#paste-text')?.focus(), 0);
}

async function restore() {
  const file = await pickFile('.json,application/json'); if (!file) return;
  try { state = C.normalizeState(JSON.parse(await file.text())); commit(); toast('Backup opened'); }
  catch { toast('That file is not a Freelance Ledger backup.'); }
}

function findOrMakeClient(name) {
  const n = String(name || '').trim();
  if (!n) return '';
  const c = state.clients.find(c => c.name.trim().toLowerCase() === n.toLowerCase());
  if (c) return c.id;
  const nc = { id: uid('c'), name: n, rate: 0, terms: '', note: 'Added by import', color: COLORS[state.clients.length % COLORS.length] };
  state.clients.push(nc);
  return nc.id;
}

const CLI_FIELDS = { name: ['name', 'client', 'student', 'customer', 'company'], rate: ['rate', 'hourly rate', 'rate per hour', 'price'], terms: ['terms', 'payment terms', 'days', 'net'], details: ['email', 'address', 'billing', 'contact', 'details'], note: ['note', 'notes', 'comment'] };
const EXP_FIELDS = { date: ['date', 'transaction date', 'posted date'], amount: ['amount', 'debit', 'total', 'cost'], category: ['category', 'type'], note: ['description', 'note', 'memo', 'merchant', 'payee', 'name'] };

async function importCSV(kind, text) {
  let src = 'Pasted rows'; if (text == null) { const file = await pickFile('.csv,text/csv,.txt'); if (!file) return; src = file.name; text = await file.text(); }
  const rows = C.parseCSV(text);
  if (rows.length < 2) { toast('That file has no rows.'); return; }
  const header = rows[0];
  const FIELDS = kind === 'time' ? C.TIME_FIELDS : kind === 'pay' ? C.PAY_FIELDS : kind === 'cli' ? CLI_FIELDS : EXP_FIELDS;
  const labels = kind === 'time' ? [['date', 'Date *'], ['hours', 'Hours or duration *'], ['client', 'Client'], ['project', 'Project'], ['note', 'Description'], ['rate', 'Rate'], ['billable', 'Billable']]
    : kind === 'pay' ? [['date', 'Date *'], ['amount', 'Amount (gross) *'], ['fee', 'Fee'], ['client', 'Client or payer'], ['invoice', 'Invoice number'], ['note', 'Note']]
    : kind === 'cli' ? [['name', 'Name *'], ['rate', 'Hourly rate'], ['terms', 'Payment terms (days)'], ['details', 'Email or billing details'], ['note', 'Note']]
      : [['date', 'Date *'], ['amount', 'Amount *'], ['category', 'Category'], ['note', 'Note']];
  let map = C.guessMapping(header, FIELDS);
  const parse = () => {
    if (kind === 'time') return C.timeFromCSV(rows.slice(1), map);
    if (kind === 'pay') return C.paymentsFromCSV(rows.slice(1), map);
    if (kind === 'cli') {
      const records = [], problems = [];
      rows.slice(1).forEach((r, k) => {
        const g = (f) => map[f] != null ? String(r[map[f]] ?? '').trim() : '';
        const name = g('name'); if (!name) { if (r.some(x => String(x).trim())) problems.push(`Row ${k + 2}: no name`); return; }
        const rate = C.parseNumber(g('rate')), terms = g('terms') === '' ? NaN : C.parseNumber(g('terms'));
        records.push({ name, rate: rate > 0 ? rate : 0, terms: terms >= 0 ? Math.round(terms) : null, details: g('details'), note: g('note') });
      });
      return { records, problems };
    }
    const order = C.guessDateOrder(rows.slice(1).map(r => r[map.date]));
    const records = [], problems = [];
    // Spending is whichever sign most rows have; rows with the other sign are refunds or deposits.
    const signs = rows.slice(1).map(r => C.parseNumber(map.amount != null ? r[map.amount] : '')).filter(v => v);
    const spendNeg = signs.filter(v => v < 0).length > signs.filter(v => v > 0).length;
    rows.slice(1).forEach((r, k) => {
      const g = (f) => map[f] != null ? String(r[map[f]] ?? '').trim() : '';
      const raw = C.parseNumber(g('amount'));
      const date = C.parseDate(g('date'), order); const amount = Math.abs(raw);
      if (!date || !(amount > 0)) { problems.push(`Row ${k + 2}: date or amount not understood`); return; }
      if ((raw < 0) !== spendNeg) { problems.push(`Row ${k + 2}: looks like a refund or deposit, left out`); return; }
      records.push({ date, amount, category: g('category') || 'Other', note: g('note') });
    });
    return { records, problems };
  };
  const keyOf = { time: (r) => `${r.date}|${r.clientName ?? clientName(r.clientId)}|${(+r.hours).toFixed(3)}|${r.note || ''}`.toLowerCase(),
    pay: (r) => { const inv = r.invoiceNumber ? state.invoices.find(i => i.number === r.invoiceNumber) : null; return `${r.date}|${(+r.amount).toFixed(2)}|${inv ? clientName(inv.clientId) : (r.clientName ?? clientName(r.clientId))}`.toLowerCase(); },
    exp: (r) => `${r.date}|${(+r.amount).toFixed(2)}|${r.note || ''}`.toLowerCase(),
    cli: (r) => String(r.name || '').trim().toLowerCase() }[kind];
  const existing = kind === 'time' ? state.time : kind === 'pay' ? state.payments : kind === 'cli' ? state.clients : state.expenses;
  const preview = () => {
    const { records, problems } = parse();
    const d = C.dedupe(existing, records, keyOf);
    const newClients = kind === 'exp' || kind === 'cli' ? [] : [...new Set(d.records.filter(r => !(r.invoiceNumber && state.invoices.some(i => i.number === r.invoiceNumber))).map(r => r.clientName).filter(n => n && !state.clients.some(c => c.name.trim().toLowerCase() === n.trim().toLowerCase())))];
    return `<p class="small">${d.records.length} new ${d.records.length === 1 ? 'row' : 'rows'} to add${d.dupes ? `, ${pl(d.dupes, 'duplicate')} skipped` : ''}.${newClients.length ? ` New clients: ${newClients.slice(0, 5).map(esc).join(', ')}${newClients.length > 5 ? '…' : ''}.` : ''}</p>
      ${problems.length ? `<div class="notice small">${problems.slice(0, 5).map(esc).join('<br>')}${problems.length > 5 ? `<br>…and ${problems.length - 5} more` : ''}</div>` : ''}
      <div class="table-wrap"><table class="small"><tbody>${d.records.slice(0, 6).map(r => kind === 'cli' ? `<tr><td>${esc(r.name)}</td><td class="num">${r.rate ? money(r.rate) + '/h' : ''}</td><td>${r.terms ? esc(r.terms + ' days') : ''}</td><td>${esc(r.details || '')}</td></tr>` : `<tr><td>${esc(r.date)}</td><td>${esc(r.clientName ?? r.category ?? '')}</td><td class="num">${kind === 'time' ? hrs(r.hours) + ' h' : money(r.amount)}</td><td>${esc(r.note || '')}</td></tr>`).join('')}</tbody></table></div>`;
  };
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Import ${kind === 'time' ? 'time' : kind === 'pay' ? 'payments' : kind === 'cli' ? 'clients' : 'expenses'}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">${esc(src)} · ${rows.length - 1} rows. Check which column holds what.</p>
    <div class="grid-form">${labels.map(([k, l]) => `<label class="field">${l}<select data-map="${k}"><option value="">(none)</option>${header.map((h, ix) => `<option value="${ix}" ${map[k] === ix ? 'selected' : ''}>${esc(h || 'Column ' + (ix + 1))}</option>`).join('')}</select></label>`).join('')}</div>
    <div id="imp-prev" style="margin-top:12px">${preview()}</div></div>
    <div class="df"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="import">Import</button></div></form>`;
  dlg.onchange = (e) => { const s = e.target; if (!s.dataset.map) return; map = { ...map }; if (s.value === '') delete map[s.dataset.map]; else map[s.dataset.map] = +s.value; $('#imp-prev', dlg).innerHTML = preview(); };
  dlg.onclose = () => {
    dlg.onchange = null;
    if (dlg.returnValue !== 'import') return;
    const { records } = parse();
    const d = C.dedupe(existing, records, keyOf);
    for (const r of d.records) {
      if (kind === 'time') state.time.push({ id: uid('t'), date: r.date, clientId: findOrMakeClient(r.clientName), hours: r.hours, rate: r.rate, note: r.note, billable: r.billable });
      else if (kind === 'pay') {
        const inv = r.invoiceNumber ? state.invoices.find(i => i.number === r.invoiceNumber) : null;
        // A payment that names an invoice belongs to that invoice's client; only make a client from the payer's name otherwise.
        const clientId = inv ? inv.clientId : findOrMakeClient(r.clientName);
        state.payments.push({ id: uid('p'), date: r.date, clientId, invoiceId: inv ? inv.id : undefined, amount: r.amount, fee: r.fee, method: 'Imported', note: r.note });
      } else if (kind === 'cli') state.clients.push({ id: uid('c'), name: r.name, rate: r.rate, terms: r.terms ?? '', details: r.details, note: r.note, color: COLORS[state.clients.length % COLORS.length] });
      else state.expenses.push({ id: uid('e'), ...r });
    }
    commit(); toast(`Imported ${pl(d.records.length, 'row')}${d.dupes ? `, skipped ${pl(d.dupes, 'duplicate')}` : ''}`);
  };
  dlg.showModal();
}

// ---------- events ----------
view.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.editTime) return timeDialog(b.dataset.editTime);
  if (b.dataset.editInv) { const inv = state.invoices.find(i => i.id === b.dataset.editInv); if (inv) invoiceDialog(JSON.parse(JSON.stringify(inv)), false); return; }
  if (b.dataset.printInv) return printInvoice(b.dataset.printInv);
  if (b.dataset.payInv) return payDialog(b.dataset.payInv);
  if (b.dataset.remind) return reminderDialog(b.dataset.remind);
  if (b.dataset.noteInv) return invoiceNoteDialog(b.dataset.noteInv);
  if (b.dataset.invoiceClient != null) return newInvoice(b.dataset.invoiceClient, undefined, b.dataset.to || undefined);
  if (b.dataset.editClient) return clientDialog(b.dataset.editClient);
  if (b.dataset.monthlyOff) { const k = (x) => [String(x.category || '').trim().toLowerCase(), String(x.note || '').trim().toLowerCase()].join('|'); const e0 = state.expenses.find(x => x.id === b.dataset.monthlyOff); if (e0) { for (const x of state.expenses) if (k(x) === k(e0)) delete x.monthly; commit(); toast('No longer repeats monthly'); } return; }
  if (b.dataset.statement) return printStatement(b.dataset.statement);
  if (b.dataset.sessions) return sessionsDialog(b.dataset.sessions);
  if (b.dataset.editPay) return editPayDialog(b.dataset.editPay);
  if (b.dataset.delPay) { state.payments = state.payments.filter(p => p.id !== b.dataset.delPay); commit(); toast('Payment deleted'); return; }
  if (b.dataset.delExp) { state.expenses = state.expenses.filter(p => p.id !== b.dataset.delExp); commit(); toast('Expense deleted'); return; }
  if (b.dataset.retainer) { const [cid, m] = b.dataset.retainer.split('|'); const d = C.dueRetainers(state, todayIso()).find(x => x.client.id === cid && x.month === m); if (d) createRetainers([d]); return; }
  if (b.dataset.renew) { renewDialog(b.dataset.renew); return; }
  if (b.dataset.delTax) { state.taxPayments = state.taxPayments.filter(p => p.id !== b.dataset.delTax); commit(); return; }
  switch (b.dataset.act) {
    case 'new-client': clientDialog(null); break;
    case 'retainer-all': createRetainers(C.dueRetainers(state, todayIso()).filter(d => !ui.clientFilter || d.client.id === ui.clientFilter)); break;
    case 'plan-reset': delete state.settings.plan; commit(); break;
    case 'summary-print': {
      const y = ui.summaryYear || C.yearsWithData(state)[0];
      const area = $('#print-area');
      area.innerHTML = `<div class="inv-doc"><h1>${esc(y)} income summary</h1><p>${esc(state.settings.businessName || '')}</p>${yearSummaryHTML(y)}<p class="small" style="margin-top:20px">Cash basis. Prepared with Freelance Ledger; not tax advice.</p></div>`;
      document.body.classList.add('printing-invoice');
      const done = () => { document.body.classList.remove('printing-invoice'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500); break;
    }
    case 'summary-csv': {
      const y = ui.summaryYear || C.yearsWithData(state)[0];
      const ys = C.yearSummary(state, y);
      const us = state.settings.taxMode === 'us';
      const rows = [['Item', 'Amount', ...(us ? ['Usually on Schedule C (not tax advice)'] : [])], ['Money received from clients', ys.gross, ...(us ? ['Line 1, Gross receipts'] : [])], ['Platform and card fees', -ys.fees, ...(us ? ['Line 10, Commissions and fees'] : [])], ['Income after fees', ys.net],
        ...ys.expensesByCat.map(([c, v]) => [`Expense: ${c}`, -v, ...(us ? [C.scheduleCLine(c)] : [])]), ['Total expenses', -ys.expenses], ['Profit', ys.profit], ['Hours logged', ys.hours],
        [], ['Client', 'Received'], ...ys.clients.filter(c => c.gross > 0).map(c => [c.client.name, c.gross])];
      download(`income-summary-${y}.csv`, C.toCSV(rows), 'text/csv'); break;
    }
    case 'timer-stop': {
      const tm = state.timer; if (!tm) break;
      const h = C.timerHours(Date.now() - tm.start, +state.settings.timerRound || 1);
      const d = new Date(tm.start);
      state.time.push({ id: uid('t'), date: C.iso(d), clientId: tm.clientId, hours: h, rate: null, note: tm.note, billable: true });
      delete state.timer; commit(); toast(`Saved ${hrs(h)} h`); break;
    }
    case 'timer-cancel': if (window.confirm('Discard this timer without saving the time?')) { delete state.timer; commit(); } break;
    case 'new-invoice': newInvoice(null); break;
    case 'import-time': importCSV('time'); break;
    case 'paste-time': pasteDialog('Paste time entries', (t) => importCSV('time', t)); break;
    case 'paste-pay': pasteDialog('Paste payments', (t) => importCSV('pay', t)); break;
    case 'paste-exp': pasteDialog('Paste expenses', (t) => importCSV('exp', t)); break;
    case 'import-pay': importCSV('pay'); break;
    case 'import-exp': importCSV('exp'); break;
    case 'import-cli': importCSV('cli'); break;
    case 'paste-cli': pasteDialog('Paste clients', (t) => importCSV('cli', t)); break;
    case 'more-time': ui.timeLimit += 100; render(); break;
    case 'more-inv': ui.invLimit = (ui.invLimit || 25) + 100; render(); break;
    case 'time-view': ui.timeView = b.dataset.v; render(); break;
    case 'week-step': ui.week = C.addDays(ui.week || C.weekStart(todayIso()), +b.dataset.n); render(); break;
    case 'week-today': ui.week = null; render(); break;
    case 'pick-clear': ui.pick = new Set(); render(); break;
    case 'pick-invoice': { const ids = state.time.filter(e => ui.pick?.has(e.id) && !e.invoiceId).map(e => e.id); const cid = state.time.find(e => e.id === ids[0])?.clientId; if (!cid) break; ui.pick = new Set(); render(); newInvoice(cid, ids); break; }
    case 'exp-due-all': { const due = C.dueMonthlyExpenses(state.expenses, todayIso()); for (const d of due) state.expenses.push({ id: uid('e'), ...d }); commit(); toast(`Added ${pl(due.length, 'expense')}`); break; }
    case 'week-copy': {
      const to = ui.week || C.weekStart(todayIso());
      const add = C.copyWeekEntries(state.time, C.addDays(to, -7), to, ui.clientFilter);
      if (!add.length) { toast('Nothing new to copy from last week'); break; }
      for (const e of add) state.time.push({ id: uid('t'), ...e });
      commit(); toast(`Copied ${pl(add.length, 'entry', 'entries')} from last week. Undo puts it back.`); break;
    }
    case 'week-print': printWeek(); break;
    case 'week-csv': {
      const start = ui.week || C.weekStart(todayIso());
      const g = C.weekGrid(state.time, state.clients, start, ui.clientFilter);
      const rows = [['Client', ...g.days, 'Total', 'Billable value'], ...g.rows.map(r => [r.clientId ? clientName(r.clientId) : 'No client', ...r.hours.map(h => Math.round(h * 100) / 100), Math.round(r.total * 100) / 100, r.value]), ['Total', ...g.dayTotals.map(h => Math.round(h * 100) / 100), Math.round(g.total * 100) / 100, g.value]];
      download(`timesheet-${start}.csv`, C.toCSV(rows), 'text/csv'); break;
    }
    case 'more-pay': ui.payLimit += 100; render(); break;
    case 'more-exp': ui.expLimit += 100; render(); break;
    case 'backup': download(`freelance-ledger-backup-${todayIso()}.json`, JSON.stringify(state, null, 1), 'application/json'); break;
    case 'restore': restore(); break;
    case 'exp-time': exportCSV('time'); break;
    case 'exp-pay': exportCSV('pay'); break;
    case 'exp-inv': exportCSV('inv'); break;
    case 'exp-cli': exportCSV('cli'); break;
    case 'exp-exp': exportCSV('exp'); break;
    case 'load-sample':
      if ((state.time.length || state.payments.length || state.clients.length || state.invoices.length || state.expenses.length || (state.taxPayments || []).length) && !window.confirm('Replace everything here with the sample data? Download a backup first if you want to keep it.')) return;
      state = C.normalizeState(sampleState()); commit(); toast('Sample data loaded'); break;
    case 'clear':
      if (!window.confirm('Delete all clients, time, invoices, payments and expenses in this browser? This cannot be undone unless you have a backup.')) return;
      state = C.normalizeState({ settings: { ...state.settings, businessName: '', businessDetails: '' } }); commit(); toast('Started empty'); break;
  }
});

view.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  const f = new FormData(form);
  const kind = form.dataset.form;
  if (kind === 'time') {
    const h = C.parseDuration(f.get('hours'));
    if (!(h > 0)) { toast('Hours not understood. Try 1.5 or 1:30.'); return; }
    const rate = String(f.get('rate') || '').trim();
    const project = String(f.get('project') || '').trim();
    state.time.push({ id: uid('t'), date: f.get('date'), clientId: f.get('clientId'), hours: Math.round(h * 1000) / 1000, rate: rate === '' ? null : +rate, ...(project ? { project } : {}), note: String(f.get('note')).trim(), billable: f.get('billable') === 'on' });
    commit(); toast(`Added ${hrs(h)} h`);
    later(() => view.querySelector('[data-k="q-hours"]')?.focus());
  } else if (kind === 'timer') {
    state.timer = { start: Date.now(), clientId: f.get('clientId'), note: String(f.get('note')).trim() };
    state.timerClient = f.get('clientId');
    commit(); toast('Timer started. It keeps running if you close the page.');
  } else if (kind === 'pay') {
    const amount = C.parseNumber(f.get('amount'));
    if (!(amount > 0)) { toast('Amount not understood'); return; }
    const invId = f.get('invoiceId');
    const inv = state.invoices.find(i => i.id === invId);
    state.payments.push({ id: uid('p'), date: f.get('date'), clientId: inv ? inv.clientId : f.get('clientId'), invoiceId: invId || undefined, amount, fee: +f.get('fee') || 0, method: String(f.get('method')).trim(), note: '', ...(+f.get('packageHours') > 0 ? { packageHours: +f.get('packageHours') } : {}) });
    commit(); toast(+f.get('packageHours') > 0 ? `Package of ${hrs(+f.get('packageHours'))} hours added` : 'Payment added');
  } else if (kind === 'exp') {
    const amount = C.parseNumber(f.get('amount'));
    if (!(amount > 0)) { toast('Amount not understood'); return; }
    state.expenses.push({ id: uid('e'), date: f.get('date'), category: String(f.get('category')).trim() || 'Other', amount, note: String(f.get('note')).trim(), ...(f.get('monthly') === 'on' ? { monthly: true } : {}) });
    commit(); toast('Expense added');
  } else if (kind === 'miles') {
    const miles = C.parseNumber(f.get('miles')), rate = C.parseNumber(f.get('rate'));
    if (!(miles > 0)) { toast('Miles not understood'); return; }
    const irs = C.irsMileRate(f.get('date')), use = rate > 0 ? rate : irs;
    if (!(use > 0)) { toast('Enter the rate per mile you use for this year'); return; }
    state.settings.ownMileRate = rate > 0 && rate !== irs; state.settings.mileRate = use;
    state.expenses.push({ id: uid('e'), date: f.get('date'), category: 'Mileage', amount: Math.round(miles * use * 100) / 100, miles, note: `${n2(miles)} mi${String(f.get('note')).trim() ? ' – ' + String(f.get('note')).trim() : ''}` });
    commit(); toast(`Added ${n2(miles)} miles`);
  } else if (kind === 'taxpay') {
    const amount = C.parseNumber(f.get('amount'));
    if (!(amount > 0)) { toast('Amount not understood'); return; }
    state.taxPayments.push({ id: uid('x'), date: f.get('date'), amount, note: String(f.get('note')).trim() });
    commit(); toast('Added');
  }
});

view.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.pick) { ui.pick = ui.pick || new Set(); if (t.checked) ui.pick.add(t.dataset.pick); else ui.pick.delete(t.dataset.pick); render(); return; }
  if (t.dataset.act === 'client-filter') { ui.clientFilter = t.value; render(); return; }
  if (t.dataset.act === 'summary-year') { ui.summaryYear = t.value; render(); return; }
  if (t.dataset.k === 'p-client') { ui.payClient = t.value; later(render); return; }
  if (t.dataset.plan) { state.settings.plan = { ...(state.settings.plan || {}), [t.dataset.plan]: Math.max(0, +t.value || 0) }; save(); later(render); return; }
  if (t.dataset.set) {
    const k = t.dataset.set;
    const numeric = ['taxPct', 'incomeTaxPct', 'stateTaxPct', 'terms', 'weeklyGoal', 'timerRound', 'raisePct', 'invoiceRound'];
    state.settings[k] = numeric.includes(k) ? Math.max(0, +t.value || 0) : t.value;
    save(); later(render);
  }
});

fromHash();
render();
document.getElementById('undo-btn')?.addEventListener('click', undo);
updateUndo();

// Offline support: only on a real https site, never in tests or when opened from a file.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// Press / to jump to the search box on the current tab, as on many sites.
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable], dialog'))) return;
  const box = document.querySelector('#view input[type=search], main input[type=search]');
  if (box) { e.preventDefault(); box.focus(); box.select(); }
});

// The mileage rate follows the date of the trip unless you've typed your own
document.addEventListener('change', (e) => {
  const form = e.target.closest?.('form[data-form="miles"]');
  if (!form || e.target.name !== 'date' || state.settings.ownMileRate || (state.settings.currency || 'USD') !== 'USD') return;
  const r = C.irsMileRate(e.target.value); if (r) form.elements.rate.value = r;
});
