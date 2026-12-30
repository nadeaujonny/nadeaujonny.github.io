import { readSales, analyze, sheets, why, LABEL } from './core.js';
import { $, $$, esc, usd, niceDate, plural, today, dayNo, addDays, dropZone, readFile, readRows, saveXlsx, say, copyText, askColumns, offline, handedOver } from '../../business-tools/kit/kit.js';

let sales = [], A = null, asOf = null, show = 'call', forced = null;
const FIELDS = [{ key: 'date', label: 'Date of the sale', need: true }, { key: 'who', label: 'Customer', need: true }, { key: 'amount', label: 'Amount', need: true }, { key: 'num', label: 'Invoice or order number' }];
const TAG = { quiet: 'bad', late: 'warn', less: 'warn', new: 'acc', steady: 'good', occasional: '', once: '' };
const pct = (v) => (v * 100 >= 10 ? Math.round(v * 100) : Math.round(v * 1000) / 10) + '%';

async function add(fs) {
  const msgs = [];
  for (const f of fs) {
    try {
      const rows = f.rows || await readRows(await readFile(f)); if (!rows.length) { msgs.push(`${f.name} is empty.`); continue; }
      let r = readSales(rows);
      if (!r.ok || r.table?.cols.who === undefined && !r.grouped) {
        const headRow = r.table?.row ?? rows.findIndex(x => x.filter(Boolean).length > 2); if (headRow < 0) { msgs.push(`${f.name} doesn’t look like a list of sales.`); continue; }
        const c = await askColumns({ rows, headRow, cols: r.table?.cols || {}, fields: FIELDS, note: `The columns in ${f.name} weren’t clear.` }); if (!c) continue;
        r = readSales(rows.slice(headRow), c); if (!r.ok) { msgs.push(`No sales could be read from ${f.name}.`); continue; }
      }
      sales.push(...r.sales);
      if (r.left.notSales) msgs.push(`${plural(r.left.notSales, 'row')} left out: payments, estimates and voided invoices aren’t sales.`);
      if (r.left.noName) msgs.push(`${plural(r.left.noName, 'sale')} had no customer name and couldn’t be counted.`);
    } catch (e) { msgs.push(`${f.name}: ${e.message}`); }
  }
  if (msgs.length) say(msgs.join(' '), msgs.some(m => /doesn’t look|couldn’t be read|empty|old-style|PDF|No sales/.test(m)));
  if (sales.length) { const last = sales.reduce((m, s) => s.date > m ? s.date : m, ''), t = today(); asOf = forced || (dayNo(t) - dayNo(last) <= 45 && last <= t ? t : last); $('#start').hidden = true; $('#out').hidden = false; draw(); }
}
function draw() {
  A = analyze(sales, asOf); const call = [...A.quiet, ...A.late].sort((a, b) => b.worth - a.worth), top3 = call.slice(0, 3).reduce((t, c) => t + c.worth, 0);
  const span = dayNo(asOf) - dayNo(sales.reduce((m, s) => s.date < m ? s.date : m, '9999')), el = $('#answer');
  el.className = 'card ' + (call.length ? 'bad' : 'good');
  el.innerHTML = (call.length ? `<h2>${plural(call.length, 'regular customer')} ${call.length === 1 ? 'has' : 'have'} gone quiet or ${call.length === 1 ? 'is' : 'are'} overdue. Together they were worth ${usd(A.atRisk, 0)} a year.</h2><p>${call.length > 3 ? `The top three account for ${pct(top3 / A.atRisk)} of that, so start there. ` : ''}${A.less.length ? `${plural(A.less.length, 'more customer')} ${A.less.length === 1 ? 'is' : 'are'} still ordering on time but spending much less. ` : ''}A call this week costs nothing; finding out in six months costs the account.</p>` : `<h2>Every regular customer is ordering on schedule.</h2><p>${A.less.length ? `${plural(A.less.length, 'customer')} ${A.less.length === 1 ? 'is' : 'are'} spending much less than before, though.` : 'Nobody is overdue and nobody has cut back sharply.'}</p>`) +
    `<div class="asof noprint"><label for="asof">Counting days up to</label><input type="date" id="asof" value="${asOf}">${span < 300 ? `<span>This file covers ${Math.round(span / 30)} months. A year or more gives a truer rhythm, and “last year” comparisons need two.</span>` : ''}</div>`;
  $('#asof').onchange = (e) => { if (e.target.value) { asOf = forced = e.target.value; draw(); } };
  $('#kpis').innerHTML = [['Customers this year', A.active.toLocaleString('en-US'), `${usd(A.yearTotal, 0)} in sales`], ['Gone quiet or late', call.length, `${usd(A.atRisk, 0)} a year at risk`, call.length ? 'bad' : 'good'], ['Buying less', A.less.length, 'on time, but down 40% or more', A.less.length ? 'warn' : ''], ['New', A.fresh.length, 'first order in the last 60 days'],
    ['Biggest customer', pct(A.top1), A.topName, A.top1 > 0.25 ? 'warn' : ''], ['Came back from last year', A.retention == null ? '–' : pct(A.retention), A.retention == null ? 'needs two years of sales' : `${A.kept} of ${A.hadPrior} customers`]].map(([l, v, s, c]) => `<div class="kpi ${c || ''}"><span>${l}</span><b>${v}</b><small>${esc(s)}</small></div>`).join('');
  const T = { call: ['Call first', call.length], less: ['Buying less', A.less.length], new: ['New', A.fresh.length], all: ['Everyone', A.customers.length] };
  if (!T[show][1] && show !== 'all') show = call.length ? 'call' : 'all';
  $('#tabs').innerHTML = Object.entries(T).map(([k, [l, n]]) => `<button data-tab="${k}" aria-pressed="${show === k}">${l} ${n}</button>`).join('');
  table(); chart(); conc();
}
function timeline(c) { // the last 18 months of orders as dots, with a red tick where the next one was due
  const W = 190, from = dayNo(asOf) - 548, X = (d) => 4 + (dayNo(d) - from) / 548 * (W - 8), late = c.due && c.due < asOf && (c.status === 'quiet' || c.status === 'late');
  return `<svg class="line" viewBox="0 0 ${W} 22" role="img" aria-label="${c.orders} orders, the last on ${niceDate(c.last)}"><line class="base" x1="2" x2="${W - 2}" y1="11" y2="11"/>${c.days.filter(d => dayNo(d) >= from).map(d => `<circle cx="${X(d).toFixed(1)}" cy="11" r="2.6"/>`).join('')}${late && dayNo(c.due) >= from ? `<line class="due" x1="${X(c.due).toFixed(1)}" x2="${X(c.due).toFixed(1)}" y1="3" y2="19"/>` : ''}<line class="now" x1="${W - 4}" x2="${W - 4}" y1="1" y2="21"/></svg>`;
}
function table() {
  const q = $('#q').value.trim().toLowerCase(), list = (show === 'call' ? [...A.quiet, ...A.late].sort((a, b) => b.worth - a.worth) : show === 'less' ? A.less : show === 'new' ? A.fresh : A.customers.slice().sort((a, b) => b.year - a.year)).filter(c => !q || c.name.toLowerCase().includes(q));
  $('#tip').textContent = show === 'call' ? 'Biggest accounts first. Each dot is an order over the last 18 months; the red mark is when the next one was due.' : show === 'less' ? 'Still ordering on their usual rhythm, but spending 40% or more below the six months before.' : show === 'new' ? 'First order in the last 60 days. A second order is what turns them into customers.' : 'Everyone in the file, biggest first.';
  $('#t').innerHTML = `<thead><tr><th>Customer</th><th></th><th>Last 18 months</th><th>Last order</th><th class="n">${show === 'call' ? 'Worth a year' : 'Last 12 months'}</th><th>${show === 'all' ? 'Rhythm' : 'What happened'}</th><th class="noprint"><span class="vh">Note</span></th></tr></thead><tbody>` + (list.map(c => `<tr><td class="who">${esc(c.name)}</td><td><span class="tag ${TAG[c.status]}">${LABEL[c.status]}</span></td><td>${timeline(c)}</td><td class="d">${niceDate(c.last)}<div class="small mut">${c.since === 0 ? 'today' : c.since === 1 ? 'yesterday' : c.since + ' days ago'}</div></td><td class="n">${usd(show === 'call' ? c.worth : c.year, 0)}${show === 'less' ? `<div class="small mut">was ${usd(c.before * 2, 0)} a year</div>` : ''}</td><td class="why">${esc(why(c))}</td><td class="noprint">${c.status === 'quiet' || c.status === 'late' || c.status === 'less' ? `<button class="btn link copy" data-note="${esc(c.key)}">Copy a note</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7">Nobody here.</td></tr>') + '</tbody>';
}
const note = (c) => c.status === 'less' ? `Hi,\n\nThank you for sticking with us. I noticed your recent orders have been smaller than they used to be, and I wanted to ask whether something changed on your side or on ours. If there is anything we could be doing better, I would like to hear it.\n\nThanks,\n` : `Hi,\n\nIt has been a while since your last order on ${niceDate(c.last)}, and I wanted to check in. Is there anything you need, or anything we could have done better? If you have moved on, no hard feelings, but I would be glad to know why.\n\nThanks,\n`;
function chart() {
  const ms = A.months.slice(-18), top = Math.max(1, ...ms.map(m => m.fresh + m.back)), W = 640, H = 220, L = 50, R = 8, T = 10, B = 26, bw = (W - L - R) / ms.length, Y = (v) => T + (1 - v / top) * (H - T - B), k = (v) => v >= 1000 ? '$' + Math.round(v / 1000) + 'k' : '$' + Math.round(v);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sales by month for the last ${ms.length} months, split into first-time and returning customers">${[0, 0.5, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${Y(top * f)}" y2="${Y(top * f)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(top * f) + 4}" text-anchor="end">${k(top * f)}</text>`).join('')}
    ${ms.map((m, i) => { const x = L + i * bw + bw * 0.14, w = bw * 0.72, yb = Y(Math.max(0, m.back)), yf = Y(Math.max(0, m.back) + Math.max(0, m.fresh)); return `<rect x="${x.toFixed(1)}" y="${yb.toFixed(1)}" width="${w.toFixed(1)}" height="${(H - B - yb).toFixed(1)}" fill="var(--c-back)"><title>${MON[+m.month.slice(5) - 1]} ${m.month.slice(0, 4)}: ${usd(m.back, 0)} from returning customers, ${usd(m.fresh, 0)} from first-time customers</title></rect><rect x="${x.toFixed(1)}" y="${yf.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(0, yb - yf).toFixed(1)}" fill="var(--c-new)"/>${i % 3 === 0 || i === ms.length - 1 ? `<text x="${(x + w / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${MON[+m.month.slice(5) - 1]}${m.month.slice(5) === '01' || i === 0 ? ' ’' + m.month.slice(2, 4) : ''}</text>` : ''}`; }).join('')}</svg>`;
  $('#key').innerHTML = '<span><i style="background:var(--c-back)"></i>Returning customers</span><span><i style="background:var(--c-new)"></i>First-time customers</span>';
}
function conc() {
  const a = A.top1, b = A.top5 - A.top1, c = Math.max(0, 1 - A.top5);
  $('#conc').innerHTML = `<div class="bar3" role="img" aria-label="Biggest customer ${pct(a)}, next four ${pct(b)}, everyone else ${pct(c)}"><span style="width:${a * 100}%;background:var(--accent)"></span><span style="width:${b * 100}%;background:color-mix(in srgb,var(--accent) 55%,var(--card))"></span><span style="width:${c * 100}%;background:var(--soft)"></span></div>
    <ul><li><i style="background:var(--accent)"></i>${esc(A.topName)}<b>${pct(a)}</b></li><li><i style="background:color-mix(in srgb,var(--accent) 55%,var(--card))"></i>The next four<b>${pct(b)}</b></li><li><i style="background:var(--soft);border:1px solid var(--line)"></i>Everyone else<b>${pct(c)}</b></li></ul>
    <p>${plural(A.n80, 'customer')} out of ${A.active} bring in 80% of the last 12 months’ sales. ${a > 0.25 ? `Losing ${esc(A.topName)} alone would take a quarter or more of the business with it.` : a > 0.1 ? 'No single customer is more than a quarter of sales, which is a healthy spread.' : 'Sales are spread widely, so no one customer leaving would hurt much.'}</p>`;
}
$('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { show = b.dataset.tab; draw(); } };
$('#q').oninput = table;
$('#t').onclick = (e) => { const b = e.target.closest('[data-note]'); if (b) { const c = A.customers.find(c => c.key === b.dataset.note); copyText(note(c), 'A short note is on your clipboard. Add their name and yours.'); } };
$('#xlsx').onclick = () => saveXlsx('customer-check.xlsx', sheets(A));
$('#print').onclick = () => print();
$('#reset').onclick = () => { sales = []; A = null; forced = null; show = 'call'; $('#q').value = ''; $('#out').hidden = true; $('#start').hidden = false; };
dropZone($('#drop'), $('#file'), add);
async function sample() { try { const rows = await readRows(new Uint8Array(await (await fetch('sample/sales-by-customer.csv')).arrayBuffer())); sales = []; forced = '2026-12-29'; await add([{ name: 'sales-by-customer.csv', rows }]); say('Sample roaster loaded. Every customer is made up.'); } catch { say('The sample couldn’t be loaded. Check your connection.', true); } }
$('#sample').onclick = sample; if (new URLSearchParams(location.search).has('sample')) sample(); offline();
