import { work, compare, payoffEarly, yardstick, paidByMonth, sheets, FREQ } from './core.js';
import { $, $$, esc, usd, saveXlsx, say, store, offline } from '../../business-tools/kit/kit.js';

const KEY = 'loan-check-v1', BLANK = () => ({ name: '', kind: 'rate', amount: '', feeFlat: '', feePct: '', freq: 'monthly', rate: '', months: '', factor: '', payBy: 'payment', payment: '', holdback: '', count: '' });
const SAMPLE = { sales: 52000, early: 3, disc: '', yard: 12, offers: [
  { ...BLANK(), name: 'Harbor Bank term loan', kind: 'rate', amount: 40000, feePct: 2, feeFlat: 250, rate: 11.5, months: 36, freq: 'monthly' },
  { ...BLANK(), name: 'QuickLine online loan', kind: 'known', amount: 40000, feeFlat: 1200, payment: 1024, count: 52, freq: 'weekly' },
  { ...BLANK(), name: 'Tidewater cash advance', kind: 'factor', amount: 40000, feeFlat: 995, factor: 1.38, payBy: 'sales', holdback: 18, freq: 'daily' }] };
let st = store.get(KEY, null) || { sales: '', early: '', disc: '', yard: 12, offers: [BLANK()] }, isSample = false;
const save = () => { if (!isSample) store.set(KEY, st); };
const pct = (v) => v == null ? '–' : (v >= 100 ? Math.round(v).toLocaleString('en-US') : (Math.round(v * 10) / 10).toFixed(1)) + '%';
const months = (m) => m < 1.5 ? `${Math.max(1, Math.round(m * 4.345))} weeks` : m < 24 ? `${Math.round(m)} months` : `${Math.round(m / 1.2) / 10} years`;
const worked = () => st.offers.map((o, i) => ({ ...work({ ...o, name: o.name || `Offer ${i + 1}`, sales: st.sales }), i }));

// ---------- the forms ----------
const F = (o, k, label, hint, attrs = '') => `<label>${label}<input data-k="${k}" value="${esc(o[k] ?? '')}" inputmode="decimal" autocomplete="off" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</label>`;
const S = (o, k, label, opts) => `<label>${label}<select data-k="${k}">${opts.map(([v, t]) => `<option value="${v}"${o[k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
function forms() {
  $('#offers').innerHTML = st.offers.map((o, i) => `<div class="offer" data-i="${i}" style="--c:var(--c${i})">
    <div class="hd"><input data-k="name" value="${esc(o.name)}" placeholder="Offer ${i + 1}: who is it from?" aria-label="Name of offer ${i + 1}">${st.offers.length > 1 ? `<button class="x" data-rm="${i}" aria-label="Remove offer ${i + 1}" title="Remove this offer">✕</button>` : ''}</div>
    ${S(o, 'kind', 'What they gave you', [['rate', 'An interest rate and a term'], ['factor', 'A factor rate (cash advance)'], ['known', 'Only the payments']])}
    <div class="two">${F(o, 'amount', 'Amount offered', '', 'placeholder="$"')}${S(o, 'freq', 'Paid', Object.entries(FREQ).map(([k, f]) => [k, f.each[0].toUpperCase() + f.each.slice(1)]))}</div>
    <div><div class="two">${F(o, 'feeFlat', 'Fees in dollars', '', 'placeholder="$"')}${F(o, 'feePct', 'and fees in %', '', 'placeholder="%"')}</div><small class="hint">Origination, underwriting, closing: whatever comes out before the money reaches you.</small></div>
    ${o.kind === 'rate' ? `<div class="two">${F(o, 'rate', 'Interest rate', '% a year')}${F(o, 'months', 'Term', 'Months')}</div>` : ''}
    ${o.kind === 'factor' ? `<div class="two">${F(o, 'factor', 'Factor rate', 'Like 1.35')}${S(o, 'payBy', 'They take', [['payment', 'A fixed payment'], ['sales', 'A share of sales'], ['months', 'It runs a set time']])}</div>
      ${o.payBy === 'payment' ? F(o, 'payment', 'Payment each time', '') : o.payBy === 'sales' ? F(o, 'holdback', 'Share of sales they keep', `% of each day’s sales. Uses your sales in a month, above.`) : F(o, 'months', 'How long', 'Months')}` : ''}
    ${o.kind === 'known' ? `<div class="two">${F(o, 'payment', 'Payment each time', '')}${F(o, 'count', 'How many payments', '')}</div>` : ''}
    <div class="res" id="res${i}"></div></div>`).join('');
  $('#add').hidden = st.offers.length >= 4;
}
$('#offers').addEventListener('input', e => { const el = e.target.closest('[data-k]'), card = e.target.closest('.offer'); if (!el || !card) return; const o = st.offers[+card.dataset.i]; o[el.dataset.k] = el.value; isSample = false; save(); if (el.tagName === 'SELECT' && (el.dataset.k === 'kind' || el.dataset.k === 'payBy')) { forms(); $(`.offer[data-i="${card.dataset.i}"] [data-k="${el.dataset.k}"]`)?.focus(); } results(); });
$('#offers').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; st.offers.splice(+b.dataset.rm, 1); save(); forms(); results(); });
$('#add').onclick = () => { st.offers.push(BLANK()); save(); forms(); results(); $(`.offer[data-i="${st.offers.length - 1}"] [data-k="name"]`).focus(); };
for (const k of ['sales', 'early', 'disc', 'yard']) $('#' + k).addEventListener('input', e => { st[k] = e.target.value; isSample = false; save(); results(); });
const fill = () => { for (const k of ['sales', 'early', 'disc', 'yard']) $('#' + k).value = st[k] ?? ''; };
$('#sample').onclick = () => { st = JSON.parse(JSON.stringify(SAMPLE)); isSample = true; fill(); forms(); results(); say('Sample café loaded. The lenders and numbers are made up.'); };
$('#clear').onclick = () => { st = { sales: '', early: '', disc: '', yard: 12, offers: [BLANK()] }; isSample = false; store.del(KEY); fill(); forms(); results(); };

// ---------- the answers ----------
function results() {
  const ws = worked(), ok = ws.filter(w => w.pays && w.apr !== null), cmp = compare(ws);
  ws.forEach(w => {
    const f = FREQ[w.freq];
    $('#res' + w.i).innerHTML = !w.pays ? `<span class="need">${esc(st.offers[w.i].amount === '' ? 'Put in the amount offered to start.' : w.problems[0] || '')}</span>` : `<div class="big">${pct(w.apr)} <small>a year (APR)</small></div>
      <dl><dt>Cash you get</dt><dd>${usd(w.cash)}</dd><dt>You pay back</dt><dd>${usd(w.total)}</dd><dt>So it costs</dt><dd>${usd(w.cost)}</dd><dt>Payment</dt><dd>${usd(w.payment)} ${f.each}</dd><dt>That’s about</dt><dd>${usd(w.perMonth, 0)} a month</dd><dt>For</dt><dd>${months(w.months)}</dd>${w.shareOfSales ? `<dt>Share of your sales</dt><dd>${pct(w.shareOfSales * 100)}</dd>` : ''}</dl>`;
  });
  const A = $('#answer');
  if (!ok.length) { A.innerHTML = `<h2>What does this offer really cost?</h2><p>A cash advance quotes a factor rate like 1.35, a lender quotes an interest rate, and both leave out the fees. This turns any offer into the same two numbers: what it costs in dollars, and the yearly rate that makes it comparable with any other loan.</p>`; }
  else if (ok.length === 1) { const w = ok[0], y = yardstick(w.cash, w.months, +st.yard || 12);
    A.innerHTML = `<h2>${esc(w.name)} costs ${usd(w.cost, 0)} to use ${usd(w.cash, 0)} for ${months(w.months)}. That is ${pct(w.apr)} a year.</h2><p>For every $1 you receive, you pay back ${usd(1 + w.perDollar)}. ${w.fees ? `${usd(w.fees, 0)} in fees comes out before the money reaches you. ` : ''}${w.stated != null && w.apr - w.stated > 0.5 ? `The quoted rate is ${pct(w.stated)}; the fees are what lift it. ` : ''}${w.factor ? `A factor rate of ${w.factor} sounds like ${pct((w.factor - 1) * 100)}, but it is charged on the whole amount for the whole time, and you are handing it back as you go. ` : ''}${w.cost - y.cost > 50 ? `A loan at ${+st.yard || 12}% a year for the same time would cost ${usd(y.cost, 0)}.` : ''}</p><p class="scale">For scale, a business credit card usually runs 20% to 30% a year.</p>`; }
  else { const c = cmp.cheapest, d = cmp.dearest, lo = cmp.lowestRate, hi = cmp.highestRate;
    A.innerHTML = `<h2>${esc(c.name)} costs the least: ${usd(c.cost, 0)}, which is ${usd(d.cost - c.cost, 0)} less than ${esc(d.name)}.</h2><p>Yearly rates run from ${pct(lo.apr)} (${esc(lo.name)}) to ${pct(hi.apr)} (${esc(hi.name)}). ${lo !== c ? `${esc(lo.name)} has the lowest rate, but it runs longer, so more interest adds up. ` : ''}${cmp.easiest !== c ? `${esc(cmp.easiest.name)} has the smallest payments, about ${usd(cmp.easiest.perMonth, 0)} a month. ` : ''}${hi.shareOfSales > 0.12 ? `${esc(hi.name)} would take ${pct(hi.shareOfSales * 100)} of your sales while it runs.` : ''}</p><p class="scale">For scale, a business credit card usually runs 20% to 30% a year.</p>`; }
  $('#side').hidden = !ok.length; $('#whatif').hidden = !ok.length; if (!ok.length) return;
  const best = (k, w) => ok.length > 1 && w === ok.slice().sort((a, b) => a[k] - b[k])[0] ? ' class="best"' : '';
  const row = (label, f, k, cls = '') => `<tr class="${cls}"><td>${label}</td>${ok.map(w => `<td class="n"${k ? best(k, w) : ''}>${f(w)}</td>`).join('')}</tr>`;
  $('#t').innerHTML = `<thead><tr><th></th>${ok.map(w => `<th class="n" style="border-bottom-color:var(--c${w.i})">${esc(w.name)}</th>`).join('')}</tr></thead><tbody>
    ${row('Yearly rate (APR)', w => pct(w.apr), 'apr', 'em')}${row('What it costs', w => usd(w.cost), 'cost', 'em')}${row('Cash you get', w => usd(w.cash))}${row('Fees taken out', w => w.fees ? usd(w.fees) : '–')}${row('You pay back', w => usd(w.total))}${row('For each $1 you get', w => usd(1 + w.perDollar))}
    ${row('Payment', w => `${usd(w.payment)} ${FREQ[w.freq].each}`)}${row('About, a month', w => usd(w.perMonth, 0), 'perMonth')}${row('Number of payments', w => w.n.toLocaleString('en-US'))}${row('Paid off in', w => months(w.months))}${ok.some(w => w.shareOfSales) ? row('Share of your sales', w => w.shareOfSales ? pct(w.shareOfSales * 100) : '–') : ''}</tbody>`;
  chart(ok); whatIf(ok);
}
function chart(ok) {
  const M = Math.max(1, Math.ceil(Math.max(...ok.map(w => w.months)))), lines = ok.map(w => ({ w, m: paidByMonth(w, M) })), top = Math.max(...ok.map(w => w.total));
  const W = 900, H = 250, L = 56, R = 14, T = 12, B = 26, X = (m) => L + m / M * (W - L - R), Y = (v) => T + (1 - v / top) * (H - T - B), step = top / 4, tick = M <= 12 ? 1 : M <= 24 ? 3 : M <= 60 ? 6 : 12;
  const k = (v) => v >= 1000 ? '$' + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : '$' + Math.round(v);
  $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Money paid back over time for each offer. ${ok.map(w => `${esc(w.name)} reaches ${usd(w.total, 0)} after ${months(w.months)}`).join('. ')}.">
    ${[0, 1, 2, 3, 4].map(i => `<line x1="${L}" x2="${W - R}" y1="${Y(step * i)}" y2="${Y(step * i)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(step * i) + 4}" text-anchor="end">${k(step * i)}</text>`).join('')}
    ${Array.from({ length: Math.floor(M / tick) + 1 }, (_, i) => i * tick).map(m => `<text x="${X(m)}" y="${H - 6}" text-anchor="middle">${m ? m + ' mo' : 'Start'}</text>`).join('')}
    ${lines.map(({ w, m }) => { const end = Math.min(M, Math.ceil(w.months)); return `<polyline fill="none" stroke="var(--c${w.i})" stroke-width="2.6" stroke-linejoin="round" points="${m.slice(0, end + 1).map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/><circle cx="${X(end)}" cy="${Y(w.total)}" r="4" fill="var(--c${w.i})"/><line x1="${L}" x2="${X(end)}" y1="${Y(w.cash)}" y2="${Y(w.cash)}" stroke="var(--c${w.i})" stroke-dasharray="3 4" opacity=".55"/>`; }).join('')}</svg>`;
  $('#key').innerHTML = ok.map(w => `<span><i style="background:var(--c${w.i})"></i>${esc(w.name)}</span>`).join('') + '<span>Dotted lines: the cash each one puts in your hand. Everything above a dotted line is the cost.</span>';
}
function whatIf(ok) {
  const early = parseFloat(st.early), disc = parseFloat(st.disc) || 0, yard = parseFloat(st.yard), out = [];
  if (early > 0) for (const w of ok) { const e = payoffEarly(st.offers[w.i], w, early, disc);
    if (!e) out.push(`<div class="box"><b>${esc(w.name)}</b> is already paid off by then.</div>`);
    else if (w.kind === 'known') out.push(`<div class="box"><b>${esc(w.name)}:</b> with only the payments to go on, this page can’t tell what paying early would save. Ask the lender for the payoff amount after ${early} months. If it is the full ${usd(e.lump, 0)} still to come, you save nothing and the yearly rate becomes ${pct(e.apr)}.</div>`);
    else out.push(`<div class="box ${e.saved > 0 ? 'good' : 'warn'}"><b>${esc(w.name)}:</b> paying the last ${usd(e.lump, 0)} after ${early} months ${e.saved > 0 ? `saves ${usd(e.saved, 0)}. It costs ${usd(e.cost, 0)} in all` : `saves nothing. You still pay the full ${usd(e.total, 0)}, just sooner, which makes the yearly rate ${pct(e.apr)}`}.${w.kind === 'factor' && !disc ? ' Most cash advances work this way; ask in writing whether there is a discount for paying early.' : ''}</div>`); }
  if (yard >= 0) out.push(`<div class="box"><b class="t">Against a loan at ${yard}% a year, paid monthly</b><ul class="plain">${ok.map(w => { const y = yardstick(w.cash, w.months, yard); return `<li>The ${usd(w.cash, 0)} from ${esc(w.name)} over ${months(w.months)} would cost ${usd(y.cost, 0)}${w.cost - y.cost > 1 ? `. This offer costs ${usd(w.cost - y.cost, 0)} more` : w.cost - y.cost < -1 ? `. This offer is ${usd(y.cost - w.cost, 0)} cheaper` : ''}.</li>`; }).join('')}</ul></div>`);
  $('#ifs').innerHTML = out.join('');
}
$('#xlsx').onclick = () => saveXlsx('loan-offers.xlsx', sheets(worked().filter(w => w.pays && w.apr !== null)));
$('#print').onclick = () => print();
fill(); forms(); results(); if (new URLSearchParams(location.search).has('sample')) $('#sample').click(); offline();
