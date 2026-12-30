import { YEARS, KINDS, TYPES, METHODS, readPayments, readVendors, vendors, decide, counts, checkTin, lookAlikes, w9Email, nameKey } from './core.js';
import { $, $$, esc, usd, niceDate, plural, total, today, dayNo, dropZone, readFile, readRows, download, saveXlsx, toCSV, say, copyText, askColumns, offline, store } from '../../business-tools/kit/kit.js';

let pays = [], known = {}, merges = {}, year = 2026, show = 'all', open = new Set(), list = [], nameless = [], files = [], dismissed = new Set();
const FIELDS = [{ key: 'date', label: 'Payment date', need: true }, { key: 'payee', label: 'Paid to', need: true }, { key: 'amount', label: 'Amount', need: true }, { key: 'method', label: 'Payment method' }, { key: 'account', label: 'Paid from account' }, { key: 'category', label: 'Category' }, { key: 'num', label: 'Check number' }];

async function add(fs) {
  const msgs = [];
  for (const f of fs) {
    try {
      const rows = f.rows || await readRows(await readFile(f)); if (!rows.length) { msgs.push(`${f.name} is empty.`); continue; }
      let r = readPayments(rows); const vend = r.ok ? null : readVendors(rows);
      if (vend) { for (const [k, v] of Object.entries(vend)) known[k] = { ...v, ...(known[k] || {}) }; msgs.push(`${plural(Object.keys(vend).length, 'vendor')} read from ${f.name}.`); files.push(f.name); continue; }
      if (!r.ok) {
        const headRow = r.table?.row ?? rows.findIndex(x => x.filter(Boolean).length > 2); if (headRow < 0) { msgs.push(`${f.name} doesn’t look like a list of payments.`); continue; }
        const c = await askColumns({ rows, headRow, cols: r.table?.cols || {}, fields: FIELDS, note: `The columns in ${f.name} weren’t clear.` }); if (!c) continue;
        rows.splice(0, headRow); r = readPayments(rows.map((x, i) => i ? x : x.map((h, j) => { const k = Object.keys(c).find(k => c[k] === j); return k ? { date: 'date', payee: 'payee', amount: 'amount', method: 'payment method', account: 'account', category: 'category', num: 'num' }[k] : ''; })));
        if (!r.ok) { msgs.push(`No payments could be read from ${f.name}.`); continue; }
      }
      const b = pays.length; pays.push(...r.payments.map((p, i) => ({ ...p, id: b + i }))); files.push(f.name);
      if (r.left.bills) msgs.push(`${plural(r.left.bills, 'bill')} left out, because the payment that settled each one is already on its own row.`);
      if (!r.payments.some(p => p.how !== 'unknown')) msgs.push('This file doesn’t say how each payment was made. Card and PayPal payments don’t count toward a 1099, so untick any that were.');
    } catch (e) { msgs.push(`${f.name}: ${e.message}`); }
  }
  if (msgs.length) say(msgs.join(' '), msgs.some(m => /doesn’t look|couldn’t|empty|old-style|PDF|No payments/.test(m)));
  if (pays.length) { const ys = yearsIn(); if (!ys.includes(year)) year = ys.at(-1); $('#start').hidden = true; $('#out').hidden = false; draw(); }
}
const yearsIn = () => [...new Set(pays.map(p => +p.date.slice(0, 4)))].filter(y => YEARS[y]).sort();
const LISTS = { all: 'Everyone', file: 'Ready to file', w9: 'Needs a W-9', watch: 'Watch', no: 'No form' };
const bucket = (s) => s === 'close' || s === 'ask' ? 'watch' : s;

function draw() {
  const got = vendors(pays, year, known, merges); nameless = got.nameless;
  list = got.list.map(v => ({ ...v, d: decide(v, year, today()) })).sort((a, b) => ['w9', 'file', 'watch', 'no'].indexOf(bucket(a.d.status)) - ['w9', 'file', 'watch', 'no'].indexOf(bucket(b.d.status)) || b.d.paid - a.d.paid);
  const n = (s) => list.filter(v => bucket(v.d.status) === s), R = YEARS[year], days = Math.round(dayNo(R.due) - dayNo(today()));
  const ys = yearsIn(); $('#years').innerHTML = ys.map(y => `<button data-y="${y}" aria-pressed="${y === year}">${y}</button>`).join('');
  $('#due').innerHTML = days >= 0 ? `Forms go out by <b>${niceDate(R.due)}</b>, ${days === 0 ? 'today' : plural(days, 'day') + ' away'}.` : `Forms were due ${niceDate(R.due)}.`;
  const count = n('file').length + n('w9').length;
  $('#kpis').innerHTML = [['Ready to file', n('file').length, usd(total(n('file').map(v => v.d.amount))) + ' to report', 'good'], ['Needs a W-9 first', n('w9').length, n('w9').length ? usd(total(n('w9').map(v => v.d.amount))) + ' paid to them' : 'nobody to chase', n('w9').length ? 'bad' : ''], ['Close to the line', n('watch').length, `threshold is ${usd(R.services, 0)}`, n('watch').length ? 'warn' : ''], ['No form needed', n('no').length, 'with the reason for each', '']].map(([l, v, s, c]) => `<div class="kpi ${c}"><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('');
  notes(count);
  $('#filter').innerHTML = Object.entries(LISTS).filter(([k]) => k === 'all' || n(k).length).map(([k, l]) => `<button data-f="${k}" aria-pressed="${show === k}">${l} ${k === 'all' ? list.length : n(k).length}</button>`).join('');
  table();
}
function notes(count) {
  const out = [];
  if (nameless.length) out.push(`<div class="box warn"><b class="t">${plural(nameless.length, 'payment has', 'payments have')} no name, ${usd(total(nameless.map(p => p.amount)))} in all.</b>Look up who each one went to; it can push someone over the line.<div class="nameless">${nameless.slice(0, 8).map(p => `<span>${niceDate(p.date, false)}${p.num ? ', check ' + esc(p.num) : ''}</span><input data-name="${p.id}" placeholder="Paid to" aria-label="Who the payment of ${usd(p.amount)} went to" list="names"><span class="n">${usd(p.amount)}</span>`).join('')}</div>${nameless.length > 8 ? `<div class="hint">and ${nameless.length - 8} more once these are named</div>` : ''}<datalist id="names">${list.map(v => `<option value="${esc(v.name)}">`).join('')}</datalist></div>`);
  for (const [a, b] of lookAlikes(list).filter(p => !dismissed.has(p.join('|'))).slice(0, 4)) { const x = list.find(v => v.key === a), y = list.find(v => v.key === b); out.push(`<div class="box"><div class="bar"><span><b>${esc(x.name)}</b> (${usd(x.d.paid)}) and <b>${esc(y.name)}</b> (${usd(y.d.paid)}) may be the same payee.</span><span class="sp"></span><button class="btn sm" data-merge="${esc(b)}|${esc(a)}">Combine</button><button class="btn sm link" data-dismiss="${esc(a)}|${esc(b)}">They’re different</button></div></div>`); }
  if (count >= 10) out.push(`<div class="box">With ${count} or more forms you have to file them electronically. The IRS e-file rule starts at 10 forms of all kinds together, W-2s included.</div>`);
  $('#notes').innerHTML = out.join('');
}
function table() {
  const q = $('#q').value.trim().toLowerCase(), rows = list.filter(v => (show === 'all' || bucket(v.d.status) === show) && (!q || v.name.toLowerCase().includes(q)));
  const R = { file: ['good', (d) => `File ${d.form}, box ${d.box}`], w9: ['bad', () => 'Get a W-9'], close: ['warn', () => 'Close'], ask: ['warn', () => 'Ask your preparer'], no: ['', () => 'No form'] };
  $('#t tbody').innerHTML = rows.map(v => {
    const d = v.d, t = checkTin(v.tin), [c, l] = R[d.status], o = open.has(v.key), corpHint = d.status === 'no' && v.typeFrom === 'name';
    return `<tr data-k="${esc(v.key)}"><td class="nm"><button class="x" aria-expanded="${o}">${esc(v.name)}</button>${v.names.size > 1 ? `<div class="hint">also ${esc([...v.names.keys()].filter(n => n !== v.name).join(', '))}</div>` : ''}</td><td class="n" data-l="Paid">${usd(d.paid)}</td><td class="n" data-l="Counts">${v.kind === 'none' ? '<span class="mut">–</span>' : usd(d.amount)}</td>
<td><select data-s="kind" class="${v.kindFrom === 'you' ? '' : 'guess'}" aria-label="What the payments to ${esc(v.name)} were for">${Object.entries(KINDS).map(([k, x]) => `<option value="${k}"${k === v.kind ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></td>
<td>${v.kind === 'none' ? '<span class="mut">–</span>' : `<select data-s="type" class="${v.typeFrom === 'you' ? '' : 'guess'}" aria-label="How ${esc(v.name)} is taxed">${Object.entries(TYPES).map(([k, x]) => `<option value="${k}"${k === v.type ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`}</td>
<td>${v.kind === 'none' ? '<span class="mut">–</span>' : `<input class="tin${v.tin && !t.ok ? ' bad-in' : ''}" value="${esc(mask(v.tin))}" placeholder="${v.w9 ? 'On W-9' : 'From the W-9'}" aria-label="Tax ID for ${esc(v.name)}" autocomplete="off">${v.tin && !t.ok ? `<div class="small neg">${esc(t.why)}</div>` : ''}`}</td>
<td class="res"><span class="tag ${c}">${l(d)}</span>${d.status === 'w9' ? ` <button class="btn sm link" data-mail>Write the email</button>` : ''}<small>${esc(d.why)}${v.kind === 'rent' && d.status !== 'no' ? ' If this is a property manager rather than the owner, no form is needed from you.' : ''}</small></td></tr>${o ? detail(v) : ''}`;
  }).join('') || '<tr><td colspan="7" class="mut">Nobody here.</td></tr>';
}
const mask = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length === 9 ? '•••••' + d.slice(-4) : t || ''; };
const detail = (v) => `<tr class="more" data-k="${esc(v.key)}"><td colspan="7"><div class="tw"><table><thead><tr><th>Counts</th><th>Date</th><th>How it was paid</th><th>Category</th><th class="n">Amount</th></tr></thead><tbody>${v.payments.slice().sort((a, b) => a.date < b.date ? -1 : 1).map(p => `<tr><td><input type="checkbox" data-p="${p.id}" ${counts(v, p) ? 'checked' : ''} aria-label="Count the payment on ${niceDate(p.date)}"></td><td class="d">${niceDate(p.date)}</td><td>${METHODS[p.how]}${p.num ? ' ' + esc(p.num) : ''}</td><td>${esc(p.category || '')}</td><td class="n">${usd(p.amount)}</td></tr>`).join('')}</tbody></table></div><div class="bar"><span class="hint">Untick a payment that was for goods, or tick a payment app payment sent as friends and family.</span><span class="sp"></span>${v.w9 || !v.tin ? `<label class="chk"><input type="checkbox" data-w9 ${v.w9 ? 'checked' : ''}> I have their W-9 on file</label>` : ''}</div></td></tr>`;
const own = (k) => (known[k] ||= {});
// choices are kept in this browser without tax IDs
const save = () => { if (files.includes(SAMPLE)) return; store.set('1099-prep', { merges, known: Object.fromEntries(Object.entries(known).map(([k, { tin, skip, ...r }]) => [k, r]).filter(([, r]) => Object.keys(r).length)) }); };
const SAMPLE = 'payments-2026.csv (sample)';

$('#t').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-k]'); if (!tr) return; const k = tr.dataset.k;
  if (e.target.closest('.x')) { open.has(k) ? open.delete(k) : open.add(k); table(); $(`tr[data-k="${CSS.escape(k)}"] .x`)?.focus(); }
  if (e.target.closest('[data-mail]')) mail(list.find(v => v.key === k));
});
$('#t').addEventListener('change', e => {
  const tr = e.target.closest('tr[data-k]'); if (!tr) return; const k = tr.dataset.k, i = e.target;
  if (i.dataset.s) own(k)[i.dataset.s] = i.value;
  if (i.classList.contains('tin')) { const v = i.value.trim(); if (/•/.test(v)) return; own(k).tin = v; }
  if (i.dataset.p) { const o = own(k); o.skip = { ...(o.skip || {}), [i.dataset.p]: !i.checked }; }
  if (i.dataset.w9 !== undefined) own(k).w9 = i.checked;
  save(); draw();
});
$('#t').addEventListener('focusin', e => { if (e.target.classList.contains('tin')) { const v = list.find(v => v.key === e.target.closest('tr').dataset.k); if (v?.tin) e.target.value = v.tin; } });
$('#t').addEventListener('focusout', e => { if (e.target.classList.contains('tin')) { const v = list.find(v => v.key === e.target.closest('tr')?.dataset.k); if (v?.tin && e.target.value === v.tin) e.target.value = mask(v.tin); } });
$('#notes').addEventListener('click', e => { const m = e.target.dataset.merge, d = e.target.dataset.dismiss; if (m) { const [from, to] = m.split('|'); merges[from] = to; known[to] = { ...(known[from] || {}), ...(known[to] || {}) }; save(); draw(); say('Combined'); } if (d) { dismissed.add(d); draw(); } });
$('#notes').addEventListener('change', e => { const id = e.target.dataset.name; if (id === undefined || !e.target.value.trim()) return; const p = pays.find(p => p.id === +id), v = e.target.value.trim(); p.name = v; const old = list.find(x => nameKey(x.name) === nameKey(v)); draw(); say(old ? `Added to ${old.name}` : `${v} added`); });
$('#filter').addEventListener('click', e => { if (e.target.dataset.f) { show = e.target.dataset.f; draw(); } }); $('#years').addEventListener('click', e => { if (e.target.dataset.y) { year = +e.target.dataset.y; show = 'all'; draw(); } }); $('#q').addEventListener('input', table);
$('#reset').onclick = () => { pays = []; known = {}; merges = {}; files = []; open.clear(); dismissed.clear(); show = 'all'; store.del('1099-prep'); $('#out').hidden = true; $('#start').hidden = false; };
dropZone($('#drop'), $('#file'), fs => { restore(); add(fs); }); $('#more').addEventListener('change', e => { add([...e.target.files]); e.target.value = ''; }); $('#moreBtn').onclick = () => $('#more').click();
document.addEventListener('drop', e => { if (!$('#out').hidden && e.dataTransfer?.files.length) add([...e.dataTransfer.files]); });
const restore = () => { const s = store.get('1099-prep', null); if (s) { known = { ...s.known }; merges = { ...s.merges }; } };

let mailV; function mail(v) { mailV = v; const m = w9Email(v, v.d, $('#biz').value, year); $('#mailTo').innerHTML = v.email ? `To ${esc(v.email)} · ${esc(m.subject)}` : esc(m.subject); $('#mailBody').value = m.body; if (!$('#mail').open) $('#mail').showModal(); }
$('#biz').addEventListener('input', () => mail(mailV)); $('#mailX').onclick = () => $('#mail').close(); $('#mailC').onclick = () => { copyText($('#mailBody').value, 'Message copied'); $('#mail').close(); };

const tinOut = (v) => { const d = String(v.tin || '').replace(/\D/g, ''); return !d ? '' : $('#full').checked ? v.tin : 'ends ' + d.slice(-4); };
$('#csv').onclick = () => { const f = list.filter(v => v.d.status === 'file'); if (!f.length) return say('Nobody is ready to file yet.', true); download(`1099 filing list ${year}.csv`, toCSV([['Form', 'Box', 'Amount', 'Recipient', 'Tax ID', 'How taxed', 'Address', 'Email'], ...f.map(v => [v.d.form, v.d.box, v.d.amount, v.name, tinOut(v), TYPES[v.type], v.address, v.email])])); };
$('#xlsx').onclick = () => {
  const h = (a, n = []) => a.map((t, i) => ({ v: t, s: n.includes(i) ? 'headNum' : 'head' })), by = (s) => list.filter(v => bucket(v.d.status) === s);
  const file = [[{ v: `1099s to file for ${year}`, s: 'title' }], [{ v: `Due ${niceDate(YEARS[year].due)}. Check every line with your tax preparer before filing.`, s: 'note' }], [], h(['Form', 'Box', 'Amount', 'Recipient', 'Tax ID', 'How taxed', 'Address', 'Email'], [2]), ...by('file').map(v => [v.d.form, v.d.box, v.d.amount, v.name, tinOut(v), TYPES[v.type], v.address, v.email])];
  if (by('file').length) file.push(['Total', '', { f: `SUM(C5:C${file.length})`, v: total(by('file').map(v => v.d.amount)), s: 'total' }]);
  saveXlsx(`1099 prep ${year}.xlsx`, [
    { name: 'To file', rows: file, widths: [11, 6, 14, 32, 14, 26, 44, 28], freeze: 4, landscape: true },
    { name: 'W-9 needed', rows: [h(['Name', 'Paid', 'What is missing', 'Email', 'Asked on', 'Received'], [1]), ...by('w9').map(v => [v.name, v.d.amount, v.d.why.split('Missing: ')[1] || '', v.email, '', ''])], widths: [32, 13, 40, 28, 13, 13], freeze: 1 },
    { name: 'No form', rows: [h(['Name', 'Paid', 'Counts toward a 1099', 'Reason'], [1, 2]), ...[...by('watch'), ...by('no')].map(v => [v.name, v.d.paid, v.d.amount, { v: v.d.why, s: 'wrap' }])], widths: [32, 13, 15, 90], freeze: 1 },
    { name: 'Payments', rows: [h(['Name', 'Date', 'Amount', 'How paid', 'Check no.', 'Category', 'Counts'], [2]), ...list.flatMap(v => v.payments.map(p => [v.name, { v: p.date, s: 'date' }, p.amount, METHODS[p.how], p.num, p.category, v.kind !== 'none' && counts(v, p) ? 'Yes' : 'No'])), ...nameless.map(p => ['No name', { v: p.date, s: 'date' }, p.amount, METHODS[p.how], p.num, p.category, '?'])], widths: [32, 13, 13, 24, 10, 28, 8], freeze: 1, filter: `A1:G${1 + pays.filter(p => p.date.startsWith(String(year))).length}` },
  ]);
};
$('#print').onclick = () => print();
async function sample() { try { const get = async (n) => readRows(new Uint8Array(await (await fetch('sample/' + n)).arrayBuffer())); await add([{ name: SAMPLE, rows: await get('payments-2026.csv') }, { name: 'vendor-list.csv', rows: await get('vendor-list.csv') }]); say('Sample café loaded. Every name and tax ID is made up.'); } catch { say('The sample couldn’t be loaded. Check your connection.', true); } }
$('#sample').onclick = sample; if (new URLSearchParams(location.search).has('sample')) sample(); offline();
