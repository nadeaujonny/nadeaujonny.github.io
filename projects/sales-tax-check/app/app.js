import { RULES, CHECKED, BASE, PERIOD, TILES } from './rules.js'; import { readOrders, check, RANK } from './core.js';
import { $, $$, esc, usd, niceDate, plural, total, today, dayNo, addDays, dropZone, readFile, readRows, saveXlsx, say, offline, store } from '../../business-tools/kit/kit.js';

let files = [], asOf = today(), res = [], pick = null, show = 'act', own = store.get('sales-tax-check', { home: [], registered: [] }), isSample = false, seq = 0;
const orders = () => files.flatMap(f => f.market === f.auto ? f.orders : f.orders.map(o => ({ ...o, market: f.market })));
$('#checked').textContent = niceDate(CHECKED);
async function add(list) {
  const msg = []; let bad = false; if (isSample) { files = []; isSample = false; own = store.get('sales-tax-check', { home: [], registered: [] }); }
  for (const f of list) try {
    const r = readOrders(await readRows(await readFile(f)), f.name); if (!r.ok) { bad = true; msg.push(`${f.name}: no orders found. It needs a date, a shipping state and an amount for each order.`); continue; }
    put(f.name, r);
  } catch (e) { bad = true; msg.push(`${f.name}: ${e.message}`); }
  if (msg.length) say(msg.join(' '), bad); if (files.length) draw();
}
function put(name, r) { const m = r.orders.filter(o => o.market).length > r.orders.length / 2; files.push({ id: ++seq, name, ...r, market: m, auto: m }); }
const LABEL = { over: 'Passed', next: 'Passed, starts later', close: 'Close', pace: 'On pace to pass', under: 'Under', quiet: 'No sales', none: 'No sales tax', home: 'You’re based here' };
const TAG = { over: 'bad', next: 'warn', close: 'warn', pace: 'warn', home: 'acc' };
const cls = (x) => x.registered ? 'reg' : x.status;
function draw() {
  const os = orders(), last = os.reduce((a, o) => o.date > a ? o.date : a, '0'); asOf = dayNo(today()) - dayNo(last) > 45 || last > today() ? last : today();
  res = check(os, asOf, own).sort((a, b) => RANK[a.status] - RANK[b.status] || b.pct - a.pct || b.sales12 - a.sales12); if (!pick) pick = (res.find(x => x.status === 'over' && !x.registered) || res[0]).code;
  $('#start').hidden = true; $('#out').hidden = false;
  const by = (s) => res.filter(x => x.status === s), over = by('over'), un = over.filter(x => !x.registered), nx = by('next').filter(x => !x.registered), near = [...by('close'), ...by('pace')].filter(x => !x.registered);
  $('#kpis').innerHTML = [['Passed, not registered', un.length, un.length ? un.map(x => x.code).join(', ') : 'nothing to act on', un.length ? 'bad' : 'good'], ['Starts later', nx.length, nx.length ? nx.map(x => `${x.code} from ${niceDate(x.starts)}`).slice(0, 2).join(', ') + (nx.length > 2 ? '…' : '') : 'none', nx.length ? 'warn' : ''], ['Close or on pace', near.length, near.length ? near.map(x => x.code).slice(0, 8).join(', ') : 'none', near.length ? 'warn' : ''], ['Sales, last 12 months', usd(total(res.map(x => x.sales12)), 0), `${res.reduce((a, x) => a + x.orders12, 0).toLocaleString('en-US')} US orders to ${niceDate(asOf)}`, '']].map(([l, v, s, c]) => `<div class="kpi ${c}"><span>${l}</span><b>${v}</b><small>${esc(s)}</small></div>`).join('');
  notes(os); map(); detail(); table();
  $('#files').innerHTML = files.map(f => `<div class="f"><span><b>${esc(f.name)}</b><br><span class="hint">${f.orders.length.toLocaleString('en-US')} US orders, ${niceDate(f.orders.reduce((a, o) => o.date < a ? o.date : a, '9'))} to ${niceDate(f.orders.reduce((a, o) => o.date > a ? o.date : a, '0'))}${f.dropped ? ` · ${f.dropped} cancelled left out` : ''}${f.foreign ? ` · ${f.foreign} outside the US` : ''}</span></span><label>Sold through<select data-f="${f.id}"><option value="0"${f.market ? '' : ' selected'}>My own site or store</option><option value="1"${f.market ? ' selected' : ''}>A marketplace that collects the tax</option></select></label><button class="btn link sm" data-rm="${f.id}">Remove</button></div>`).join('');
}
function notes(os) {
  const n = [], first = os.reduce((a, o) => o.date < a ? o.date : a, '9'), want = `${+asOf.slice(0, 4) - 1}-01-01`; if (first > addDays(want, 14)) n.push(['warn', `Your files start on ${niceDate(first)}. Many states look at last calendar year too, so add orders back to ${niceDate(want)} for the full answer.`]);
  const ns = files.reduce((a, f) => a + f.noState, 0); if (ns) n.push(['warn', `${plural(ns, 'order')} worth ${usd(files.reduce((a, f) => a + f.noStateSales, 0), 0)} had no state, so ${ns === 1 ? 'it isn’t' : 'they aren’t'} counted. In-person sales belong to the state where they happened.`]);
  if (!own.home.length) n.push(['', 'Click your own state on the map and tick “I have a place of business here”. An office, staff or stock in a state counts from the first sale, whatever the threshold. That includes inventory in an Amazon warehouse.']);
  $('#notes').innerHTML = n.map(([c, t]) => `<div class="box ${c}">${esc(t)}</div>`).join('');
}
function map() {
  const m = Object.fromEntries(res.map(x => [x.code, x]));
  $('#map').innerHTML = Object.entries(TILES).sort((a, b) => a[1][1] - b[1][1] || a[1][0] - b[1][0]).map(([c, [x, y]]) => { const s = m[c], p = s.status === 'none' ? '' : s.status === 'home' ? '' : Math.min(999, Math.floor(s.pct * 100)) + '%'; return `<button class="${cls(s)}" style="grid-column:${x + 1};grid-row:${y + 1}" data-s="${c}" aria-pressed="${pick === c}" aria-label="${esc(s.rule.name)}: ${s.registered ? 'registered' : LABEL[s.status]}${p ? ', ' + p + ' of the threshold' : ''}">${c}<small>${p}</small></button>`; }).join('');
  $('#key').innerHTML = [['--s-over', 'Passed'], ['--s-next', 'Passed, starts later'], ['--s-close', '75% or more'], ['--s-pace', 'On pace within 6 months'], ['--s-home', 'Based here'], ['--s-reg', 'Registered'], ['--soft', 'Under']].map(([v, l]) => `<span><i style="background:var(${v})"></i>${l}</span>`).join('');
}
const thr = (r) => `${usd(r.amt, 0)}${r.tx ? ` ${r.both ? 'and' : 'or'} ${r.tx === 101 ? 'more than 100' : r.tx} orders` : ''}`;
function detail() {
  const x = res.find(r => r.code === pick), r = x.rule; let h = `<div class="bar"><h2>${esc(r.name)}</h2><span class="tag ${x.registered ? 'good' : TAG[x.status] || ''}">${x.registered ? 'Registered' : LABEL[x.status]}</span></div>`;
  if (r.none) h += '<p>There is no statewide sales tax here, so there’s nothing to register for.</p>';
  else {
    const say2 = x.home ? 'You have a place of business here, so sales tax applies from the first sale, whatever the threshold.' : x.status === 'over' ? `Passed on <b>${niceDate(x.crossed)}</b>. ${x.registered ? '' : `Since then you’ve sold ${usd(x.sinceSales, 0)} here outside marketplaces and collected ${usd(x.sinceTax)} in tax.${x.sinceTax < x.sinceSales * .02 && x.sinceSales > 0 ? ' If those sales were taxable, that tax may be owed out of your pocket.' : ''} Register before you start collecting.`}` : x.status === 'next' ? `This year’s sales passed the line on <b>${niceDate(x.crossed)}</b>. ${esc(r.name)} looks at ${esc(PERIOD[r.period])}, so the duty starts <b>${niceDate(x.starts)}</b>.` : x.eta ? `At the pace of the last 90 days you’d pass around <b>${niceDate(x.eta)}</b>.` : x.orders12 ? 'Under the threshold at the current pace.' : 'No sales here in the last 12 months.';
    h += `<p>${say2}</p><div class="tests">${x.tests.map(t => bar(`Sales, ${t.label}`, usd(t.amount, 0), usd(r.amt, 0), t.amount / r.amt, t.covered || t.rolling) + (r.tx ? bar(`Orders, ${t.label}`, t.n, r.tx, t.n / r.tx, true) : '')).join('')}</div>
    <p class="small"><b>The rule:</b> ${thr(r)} in ${esc(PERIOD[r.period])}, counting ${esc(BASE[r.base])}. Marketplace sales ${r.mkt ? 'count toward it' : 'don’t count toward it'}${x.uncounted ? `, so ${usd(x.uncounted, 0)} of yours is left out` : ''}. ${esc(r.note || '')} ${esc(r.differ || '')}</p>${r.base === 'taxable' || r.base === 'retail' ? '<p class="small">This tool can’t tell wholesale or exempt orders apart, so your real figure may be lower.</p>' : ''}
    <label class="chk"><input type="checkbox" data-own="home" ${x.home ? 'checked' : ''}> I have a place of business, staff or stock here</label><label class="chk"><input type="checkbox" data-own="registered" ${x.registered ? 'checked' : ''}> I’m registered and collecting here</label>`;
  }
  $('#detail').innerHTML = h;
}
const bar = (l, v, m, p, full) => `<div><div class="mrow"><span>${l}${full ? '' : ' <span class="mut">(files don’t cover it all)</span>'}</span><b>${typeof v === 'number' ? v.toLocaleString('en-US') : v} of ${m}</b></div><div class="meter${p >= 1 ? ' full' : ''}"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div></div>`;
function table() {
  const F = { act: ['Needs attention', x => ['over', 'next', 'close', 'pace', 'home'].includes(x.status)], all: ['Every state', () => true] }; $('#filter').innerHTML = Object.entries(F).map(([k, [l, f]]) => `<button data-k="${k}" aria-pressed="${show === k}">${l} ${res.filter(f).length}</button>`).join('');
  $('#t tbody').innerHTML = res.filter(F[show][1]).map(x => `<tr data-s="${x.code}"><td><button class="btn link sm" style="color:var(--ink)">${esc(x.rule.name)}</button></td><td><span class="tag ${x.registered ? 'good' : TAG[x.status] || ''}">${x.registered ? 'Registered' : LABEL[x.status]}</span>${x.crossed && !x.home ? `<div class="hint">${niceDate(x.crossed)}</div>` : ''}</td><td>${x.rule.none ? '' : `<span class="meter${x.pct >= 1 ? ' full' : ''}"><i style="width:${Math.min(100, x.pct * 100)}%"></i></span>${Math.floor(x.pct * 100)}%`}</td><td class="n">${x.rule.none ? '–' : usd(x.top.amount, 0)}</td><td class="n">${x.rule.none ? '–' : x.top.n}</td><td>${x.rule.none ? '–' : thr(x.rule)}<div class="hint">${x.rule.none ? '' : esc(x.top.label)}</div></td><td class="n">${usd(x.tax12, 0)}</td></tr>`).join('');
}
const choose = (c, scroll) => { pick = c; map(); detail(); if (scroll) $('#detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
$('#map').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { choose(b.dataset.s, innerWidth < 860); $(`#map [data-s=${pick}]`).focus(); } }); $('#t').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) choose(b.dataset.s, true); });
$('#filter').addEventListener('click', e => { if (e.target.dataset.k) { show = e.target.dataset.k; table(); } });
$('#detail').addEventListener('change', e => { const k = e.target.dataset.own; if (!k) return; own[k] = e.target.checked ? [...new Set([...own[k], pick])] : own[k].filter(c => c !== pick); if (!isSample) store.set('sales-tax-check', own); draw(); $(`#detail [data-own=${k}]`)?.focus(); });
$('#files').addEventListener('change', e => { const f = files.find(f => f.id === +e.target.dataset.f); if (f) { f.market = e.target.value === '1'; if (f.market === f.auto) f.auto = f.market; draw(); } }); $('#files').addEventListener('click', e => { const id = +e.target.dataset.rm; if (!id) return; files = files.filter(f => f.id !== id); if (files.length) draw(); else reset(); });
const reset = () => { files = []; pick = null; isSample = false; own = store.get('sales-tax-check', { home: [], registered: [] }); history.replaceState(null, '', location.pathname); $('#out').hidden = true; $('#start').hidden = false; }; $('#reset').onclick = reset;
dropZone($('#drop'), $('#file'), add); $('#more').addEventListener('change', e => { add([...e.target.files]); e.target.value = ''; }); $('#moreBtn').onclick = () => $('#more').click(); document.addEventListener('drop', e => { if (!$('#out').hidden && e.dataTransfer?.files.length) add([...e.dataTransfer.files]); });
$('#print').onclick = () => print();
$('#xlsx').onclick = () => { const h = (a, n = []) => a.map((t, i) => ({ v: t, s: n.includes(i) ? 'headNum' : 'head' })); saveXlsx(`Sales tax check ${asOf}.xlsx`, [{ name: 'States', freeze: 4, landscape: true, widths: [20, 22, 14, 11, 15, 12, 30, 30, 15, 16, 16, 60], rows: [[{ v: `Sales tax thresholds as of ${niceDate(asOf)}`, s: 'title' }], [{ v: `Rules checked ${niceDate(CHECKED)}. Confirm with each state before acting. Not tax advice.`, s: 'note' }], [], h(['State', 'Result', 'Passed on', '% of threshold', 'Counted sales', 'Counted orders', 'Threshold', 'Period', 'All sales, 12 months', 'Tax collected, 12 months', 'Own-site sales since passing', 'Notes'], [3, 4, 5, 8, 9, 10]), ...res.map(x => [x.rule.name, x.registered ? 'Registered' : LABEL[x.status], { v: x.crossed || '', s: 'date' }, { v: x.pct, s: 'pct' }, x.rule.none ? '' : x.top.amount, { v: x.rule.none ? '' : x.top.n, s: 'int' }, x.rule.none ? '' : thr(x.rule), x.rule.none ? '' : PERIOD[x.rule.period], x.sales12, x.tax12, x.crossed ? x.sinceSales : '', { v: [x.starts ? `Starts ${niceDate(x.starts)}.` : '', x.rule.note, x.rule.differ].filter(Boolean).join(' '), s: 'wrap' }])] }]); };
async function sample() {
  try { const rd = async (n) => readOrders(await readRows(new Uint8Array(await (await fetch('sample/' + n)).arrayBuffer())), n), shift = dayNo(today()) - 1 - dayNo('2026-12-27'); files = []; isSample = true; own = { home: ['CA'], registered: ['CA'] };
    for (const [n, f] of [['Shopify orders (sample)', 'shopify-orders.csv'], ['Etsy sold orders (sample)', 'etsy-sold-orders.csv']]) { const r = await rd(f); r.orders.forEach(o => { o.date = addDays(o.date, shift); }); put(n, r); } pick = null; draw(); say('Sample shop loaded. Its orders are made up.'); } catch { say('The sample couldn’t be loaded. Check your connection.', true); }
}
$('#sample').onclick = sample; if (new URLSearchParams(location.search).has('sample')) sample(); offline();
