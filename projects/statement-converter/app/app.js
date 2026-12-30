import { readStatement, prove, chainStatements, toOFX, cents } from './core.js';
import { $, $$, esc, usd, niceDate, plural, date as readDate, money, total, dropZone, readFile, download, saveXlsx, toCSV, say, offline } from '../../business-tools/kit/kit.js';

let files = [];   // { id, name, pdf, pages, result }
let accts = [];   // { id, file, acct, period, name }
let sel = null, seq = 0, pdfjs = null, viewAt = null, drawing = 0;

async function lib() {
  if (pdfjs) return pdfjs;
  pdfjs = await import('../../business-tools/vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../business-tools/vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return pdfjs;
}
async function openPdf(bytes, name) {
  const L = await lib(); const task = L.getDocument({ data: bytes, verbosity: 0 });
  task.onPassword = (give, why) => { const p = prompt(`${name} is locked with a password.${why === 2 ? ' That one didn’t work.' : ''} It is only used here to open the file.`); if (p === null) task.destroy(); else give(p); };
  return task.promise;
}
async function textOf(pdf) {
  const L = pdfjs, pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i), v = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
    pages.push({ width: v.width, height: v.height, items: tc.items.filter(t => t.str).map(t => { const m = L.Util.transform(v.transform, t.transform); return { str: t.str, x: m[4], y: m[5], w: t.width, h: t.height || Math.hypot(m[2], m[3]) }; }) });
  }
  return pages;
}

async function add(list) {
  const busy = $('#busy'); busy.hidden = false; const bad = [];
  // photos dropped together are the pages of one paper statement, in name order
  const isPhoto = (f) => /^image\//.test(f.type || '') || /\.(jpe?g|png|webp)$/i.test(f.name), photos = [...list].filter(isPhoto).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  list = [...list].filter(f => !isPhoto(f)); if (photos.length) list.push({ name: photos[0].name, type: 'image/x', more: photos.slice(1) });
  if (photos.length) list[list.length - 1].first = photos[0];
  for (let i = 0; i < list.length; i++) {
    const f = list[i]; busy.textContent = `Reading ${f.name} (${i + 1} of ${list.length})…`;
    try {
      const bytes = f.data || await readFile(f.first || f);
      const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50, isPic = bytes[0] === 0xff && bytes[1] === 0xd8 || bytes[0] === 0x89 && bytes[1] === 0x50 || /^image\//.test(f.type || '');
      if (!isPdf && !isPic) { bad.push(`${f.name} isn’t a PDF or a picture.`); continue; }
      let pdf = null, pages, r, scan = false, count, paint;
      if (isPdf) {
        pdf = await openPdf(bytes, f.name); pages = await textOf(pdf); r = readStatement(pages); count = pdf.numPages;
        paint = async (n, width) => { const p = await pdf.getPage(n + 1), w1 = p.getViewport({ scale: 1 }).width, v = p.getViewport({ scale: Math.min(width.max || 9, width.px / w1) }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v, canvas: c }).promise.catch(() => {}); return c; };
      } else {
        const imgs = [await createImageBitmap(new Blob([bytes]))]; for (const m of f.more || []) imgs.push(await createImageBitmap(new Blob([m.data || await readFile(m)]))); count = imgs.length;
        paint = async (n, width) => { const img = imgs[n], k = Math.min(3, width.px / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; };
      }
      if (!isPdf || r.reason === 'scan') { // no text inside: read the picture of each page
        scan = true;
        const { readPicture } = await import('./ocr.js'), n = Math.min(count, 60);
        // A scan can be misread at one size and read right at another, and the balance check tells which: stop at the first size that adds up.
        let best = null;
        for (const [k, px] of (n <= 12 ? [2400, 1800, 3000] : [2400]).entries()) {
          const got = [];
          for (let i = 0; i < n; i++) {
            busy.textContent = `${f.name} is a scan, so the words are being read off the picture: page ${i + 1} of ${n}${k ? `, try ${k + 1} of 3 because the first reading didn’t add up` : ''}…${files.some(x => x.scan) || i || k ? '' : ' The first one takes a little longer.'}`;
            got.push(await readPicture(await paint(i, { px })));
          }
          const res = readStatement(got), ps = res.accounts.map(a => prove(a, res.unused));
          const score = res.reason === 'scan' ? -1 : ps.filter(x => x.status === 'proved').length * 1e9 + ps.filter(x => x.diff != null).length * 1e6 - Math.min(9e5, ps.reduce((t, x) => t + Math.abs(x.diff || 0), 0)) + res.accounts.reduce((t, a) => t + a.txns.length, 0) / 1e3;
          if (!best || score > best.score) best = { score, pages: got, r: res };
          if (ps.length && ps.every(x => x.status === 'proved')) break;
        }
        pages = best.pages; r = best.r;
        if (r.reason === 'scan') { bad.push(`No words could be read in ${f.name}. If it is a photo, try a sharper, straighter one.`); continue; }
      }
      const file = { id: ++seq, name: f.name, pdf, count, paint, pages, result: r, scan }; files.push(file);
      const got = r.accounts.filter(a => a.txns.length || a.opening != null);
      if (!got.length || !r.ok) { bad.push(`No transactions were found in ${f.name}. If it is a statement, its layout is one this tool can’t read yet.`); if (!got.length) continue; }
      got.forEach((acct, k) => accts.push({ id: ++seq, file, acct, unused: r.unused, period: acct.period, name: f.name.replace(/\.(pdf|jpe?g|png|webp|heic)$/i, '') + (got.length > 1 ? ` · account ${k + 1}` : '') }));
    } catch (e) { console.error(e); bad.push(`${f.name} couldn’t be opened${/password/i.test(e?.name + e?.message) ? ' without its password' : ''}.`); }
  }
  busy.hidden = !bad.length; if (bad.length) { busy.className = 'box warn'; busy.innerHTML = bad.map(b => `<div>${esc(b)}</div>`).join(''); } else busy.className = 'box';
  accts.sort((a, b) => (first(a) || '') < (first(b) || '') ? -1 : 1);
  if (accts.length) { $('#start').hidden = true; $('#out').hidden = false; picker(); draw(); const t = accts[0].acct.txns[0]; if (!sel && t) pickRow(accts[0], t, false); }
}
const first = (a) => a.period?.from || a.acct.txns[0]?.date;
const ORDER = { off: 0, rows: 1, nobalance: 2, empty: 3, proved: 4 };
const STATUS = { proved: ['good', 'Balances to the cent'], off: ['bad', 'Doesn’t balance'], rows: ['warn', 'One balance looks off'], nobalance: ['warn', 'No balance to check'], empty: ['', 'No transactions'] };

function draw() { cards(); table(); }
function cards() {
  const ps = accts.map(a => (a.p = prove(a.acct, a.unused)));
  const all = accts.flatMap(a => a.acct.txns), ok = ps.filter(p => p.status === 'proved').length;
  $('#kpis').innerHTML = [
    ['Statements that balance', `${ok} of ${accts.length}`, ok === accts.length ? 'every one adds up' : 'see the notes below', ok === accts.length ? 'good' : 'bad'],
    ['Transactions', all.length.toLocaleString('en-US'), span(all)], ['Money in', usd(total(ps.map(p => p.moneyIn))), 'deposits, payments, refunds'], ['Money out', usd(-total(ps.map(p => p.moneyOut))), 'withdrawals and charges'],
  ].map(([l, v, s, c]) => `<div class="kpi ${c || ''}"><span>${l}</span><b>${v}</b><small>${esc(s)}</small></div>`).join('');
  $('#cards').innerHTML = accts.map(card).join('');
  const ch = chainStatements(accts.filter(a => accts.length > 1).map(a => ({ ...a })));
  const groups = new Map(); // only compare statements that look like the same account
  for (const a of accts) { const k = accountKey(a); (groups.get(k) || groups.set(k, []).get(k)).push(a); }
  const notes = [...groups.values()].filter(g => g.length > 1).flatMap(g => chainStatements(g).notes);
  $('#chain').innerHTML = accts.length < 2 ? '' : notes.length ? `<div class="box warn"><b class="t">Between statements</b>${notes.map(n => `<div>${esc(n.kind === 'double' ? `${n.a} and ${n.b} look like the same statement loaded twice.` : n.kind === 'missing' ? `Nothing covers ${niceDate(n.from)} to ${niceDate(n.to)}. A statement may be missing.` : `${n.a} closed at ${usd(n.closed)} but ${n.b} opens at ${usd(n.opened)}.`)}</div>`).join('')}</div>` : [...groups.values()].some(g => g.length > 1) ? '<div class="box good">Each statement opens where the one before it closed, with no month missing.</div>' : '';
}
const accountKey = (a) => (a.file.result.text.match(/(?:account|acct|card)[^\n]{0,30}?(?:number|no\.?|#|ending(?: in)?)[:\s]*([\dxX*•. -]{4,24}\d)/i)?.[1] || '').replace(/\D/g, '').slice(-4) + (a.acct.card ? 'card' : '');
const span = (t) => { const d = t.map(x => x.date).filter(Boolean).sort(); return d.length ? `${niceDate(d[0])} to ${niceDate(d[d.length - 1])}` : ''; };
function card(a) {
  const { acct, p } = a, [c, label] = STATUS[p.status], owe = acct.card;
  const show = (v) => owe && v != null ? usd(-v) : usd(v);
  const bal = (k, l) => { const v = acct[k], found = acct[k + 'Found'] || acct[k] != null && !acct['typed_' + k]; return `<span><small>${l}</small>${v != null && found ? show(v) : `<input inputmode="decimal" data-bal="${k}" data-a="${a.id}" value="${v == null ? '' : owe ? -v : v}" placeholder="Type it in" aria-label="${l} for ${esc(a.name)}">`}</span>`; };
  let why = '';
  if (p.status === 'off') why = `<div class="why box bad"><b class="t">${usd(Math.abs(p.diff))} ${(owe ? -p.diff : p.diff) > 0 ? 'more' : 'less'} is needed to reach the closing balance.</b><ul>${p.breaks.slice(0, 3).map(b => `<li>The running balance stops matching at <button class="btn link" data-go="${a.id}:${acct.txns[b.i].id}">${esc(niceDate(acct.txns[b.i].date))}, ${esc(acct.txns[b.i].desc.slice(0, 40))}</button> (off by ${usd(Math.abs(b.off))}).</li>`).join('')}${p.hints.map((h, i) => `<li>${esc(h.text)}${h.kind === 'add' ? `: “${esc(h.line.text.slice(0, 90))}” <button class="btn link" data-fix="${a.id}:${i}">Add it</button>` : h.kind === 'flip' ? `: ${h.ids.map(id => { const t = acct.txns.find(t => t.id === id); return `${esc(t.desc.slice(0, 34))} <button class="btn link" data-flip="${a.id}:${id}">Flip it</button>`; }).join(', ')}` : `: ${h.ids.map(id => { const t = acct.txns.find(t => t.id === id); return `<button class="btn link" data-go="${a.id}:${id}">${esc(t.desc.slice(0, 40))}</button>`; }).join(', ')}`}</li>`).join('')}${!p.breaks.length && !p.hints.length ? '<li>Look for a line on the statement that isn’t in the table, or an amount that was read wrong. Click rows to compare them with the page.</li>' : ''}</ul></div>`;
  else if (p.status === 'rows') why = `<div class="why box warn">The totals balance, but the bank’s running balance doesn’t match at ${p.breaks.slice(0, 2).map(b => `<button class="btn link" data-go="${a.id}:${acct.txns[b.i].id}">${esc(niceDate(acct.txns[b.i].date))}</button>`).join(' and ')}. Two mistakes could be cancelling out, so look at those rows.</div>`;
  else if (p.status === 'nobalance') why = '<div class="why box warn">The opening or closing balance wasn’t found on the page. Type it in from the statement and the check will run.</div>';
  return `<div class="stmt"><div class="who"><b>${esc(a.name)}</b><span class="hint">${owe ? 'Card' : 'Bank account'} · ${plural(acct.txns.length, 'transaction')}${acct.txns.length ? ' · ' + esc(span(acct.txns)) : ''}</span></div>
  <div class="eq">${bal('opening', owe ? 'Owed before' : 'Opening')}<i>+</i><span><small>${owe ? 'Charges' : 'Money in'}</small>${usd(owe ? -p.moneyOut : p.moneyIn)}</span><i>−</i><span><small>${owe ? 'Payments and credits' : 'Money out'}</small>${usd(owe ? p.moneyIn : -p.moneyOut)}</span><i>=</i><span><small>Adds up to</small>${acct.opening == null ? '–' : show((cents(acct.opening) + cents(p.total)) / 100)}</span><i>vs</i>${bal('closing', owe ? 'New balance' : 'Closing')}</div>
  <div class="st"><span class="tag ${c}">${label}</span></div>${why}${a.file.scan ? `<div class="why hint">Read from a scan. ${p.status === 'proved' ? 'The amounts add up to the closing balance, so the digits were read right; glance over the dates and names.' : 'A scan can turn a 1 into a 4 or lose a faint line, and that is usually why it doesn’t add up. Click a row to compare it with the picture, then fix it in the table.'}</div>` : ''}</div>`;
}
function picker() { $('#pick').innerHTML = '<option value="">All statements</option>' + accts.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join(''); }
const flagged = (a, t) => t.sign === 'guess' || a.p?.breaks.some(b => a.acct.txns[b.i] === t) || t.desc === 'No description' || !t.date;
function shown() {
  const id = $('#pick').value, q = $('#q').value.trim().toLowerCase(), only = $('#only').checked;
  return accts.filter(a => !id || a.id === +id).map(a => ({ a, rows: a.acct.txns.filter(t => (!q || (t.desc + ' ' + t.amount.toFixed(2) + ' ' + niceDate(t.date)).toLowerCase().includes(q)) && (!only || flagged(a, t))) })).filter(g => g.rows.length);
}
function table() {
  const g = shown(), many = g.length > 1;
  $('#t tbody').innerHTML = g.map(({ a, rows }) => (many ? `<tr class="head"><td colspan="5">${esc(a.name)}</td></tr>` : '') + rows.map(t => `<tr data-a="${a.id}" data-t="${t.id}" class="${flagged(a, t) ? 'flag' : ''}${sel && sel.a === a.id && sel.t === t.id ? ' sel' : ''}"><td><input class="dt" value="${esc(t.date ? niceDate(t.date) : '')}" aria-label="Date"></td><td><input class="ds" value="${esc(t.desc)}" aria-label="Description" title="${esc(t.desc)}"></td><td><input class="amt ${t.amount > 0 ? 'pos' : ''}" value="${t.amount.toFixed(2)}" inputmode="decimal" aria-label="Amount"></td><td class="n b">${t.balance == null ? '' : usd(t.balance)}</td><td><div class="act"><button data-do="flip" title="Switch between money in and money out" aria-label="Switch between money in and money out">±</button><button data-do="del" title="Remove this row" aria-label="Remove this row">✕</button></div></td></tr>`).join('')).join('') || '<tr class="head"><td colspan="5">Nothing matches.</td></tr>';
}
const find = (aid, tid) => { const a = accts.find(a => a.id === +aid); return [a, a?.acct.txns.find(t => t.id === +tid)]; };

// ---------- the page picture ----------
async function showPage(a, n, t) {
  const me = ++drawing; viewAt = { a, n };
  $('#vname').textContent = `${a.file.name}, page ${n + 1} of ${a.file.count}`;
  $('#prev').disabled = n < 1; $('#next').disabled = n >= a.file.count - 1;
  const c = await a.file.paint(n, { px: 1100, max: a.file.scan ? 9 : 2 });
  if (me !== drawing) return;
  const cv = $('#cv'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
  const hl = $('#hl'); if (!t || t.y == null) { hl.style.display = 'none'; return; }
  const H = a.file.pages[n].height, top = (t.y - t.h * 1.1) / H * 100, bot = (Math.max(t.y, t.lastY || t.y) + t.h * 0.45) / H * 100;
  hl.style.display = 'block'; hl.style.top = top + '%'; hl.style.height = (bot - top) + '%';
  const w = $('#canvasWrap'); w.scrollTop = Math.max(0, w.scrollHeight * top / 100 - w.clientHeight / 2.5);
}
function pickRow(a, t, scroll) {
  sel = { a: a.id, t: t.id }; $$('#t tr.sel').forEach(r => r.classList.remove('sel'));
  const tr = $(`#t tr[data-a="${a.id}"][data-t="${t.id}"]`); tr?.classList.add('sel'); if (scroll) tr?.scrollIntoView({ block: 'center' });
  if (t.page != null) showPage(a, t.page, t);
}

// ---------- events ----------
$('#t').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-t]'); if (!tr) return; const [a, t] = find(tr.dataset.a, tr.dataset.t), act = e.target.closest('[data-do]')?.dataset.do;
  if (act === 'flip') { t.amount = -t.amount; t.sign = 'you'; draw(); }
  else if (act === 'del') { a.acct.txns = a.acct.txns.filter(x => x !== t); draw(); undo(`Removed ${t.desc.slice(0, 30)}`, () => { a.acct.txns.push(t); a.acct.txns.sort((x, y) => x.id - y.id); draw(); }); }
  else if (!sel || sel.a !== a.id || sel.t !== t.id) pickRow(a, t);
});
$('#t').addEventListener('focusin', e => { const tr = e.target.closest('tr[data-t]'); if (tr && e.target.matches('input')) { const [a, t] = find(tr.dataset.a, tr.dataset.t); if (!sel || sel.a !== a.id || sel.t !== t.id) pickRow(a, t); } });
$('#t').addEventListener('change', e => {
  const tr = e.target.closest('tr[data-t]'); if (!tr) return; const [, t] = find(tr.dataset.a, tr.dataset.t), i = e.target;
  if (i.classList.contains('ds')) t.desc = i.value.trim() || 'No description';
  if (i.classList.contains('dt')) { const d = readDate(i.value); if (!d) { i.classList.add('err'); say('That date couldn’t be read. Try Jan 5, 2026 or 1/5/2026.', true); return; } t.date = d; }
  if (i.classList.contains('amt')) { const n = money(i.value); if (n == null) { i.classList.add('err'); say('That amount couldn’t be read.', true); return; } t.amount = n; t.sign = 'you'; }
  cards(); i.classList.remove('err'); if (i.classList.contains('amt')) { i.value = t.amount.toFixed(2); i.classList.toggle('pos', t.amount > 0); }
});
let undoT; function undo(text, back) { say(text); const s = $('#say'), b = document.createElement('button'); b.className = 'btn link'; b.style.cssText = 'color:inherit;text-decoration:underline;pointer-events:auto;margin-left:8px'; b.textContent = 'Undo'; b.onclick = () => { back(); say('Put back'); }; s.append(b); s.style.pointerEvents = 'auto'; clearTimeout(undoT); undoT = setTimeout(() => { s.style.pointerEvents = ''; }, 3200); }
$('#cards').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const [aid, x] = (b.dataset.go || b.dataset.flip || b.dataset.fix || '').split(':'); if (!aid) return; const [a, t] = find(aid, x);
  if (b.dataset.go) { $('#pick').value = aid; $('#q').value = ''; $('#only').checked = false; table(); pickRow(a, t, true); }
  if (b.dataset.flip) { t.amount = -t.amount; t.sign = 'you'; draw(); pickRow(a, t, true); }
  if (b.dataset.fix) { const h = a.p.hints[+x], u = h.line; const n = { id: Math.max(0, ...a.acct.txns.map(t => t.id)) + 1, date: u.date || a.period?.to || a.acct.txns.at(-1)?.date, desc: u.text.replace(/[-$(]*[\d,]+\.\d\d\)?-?/g, '').trim() || 'Added line', amount: h.amount, page: u.page, y: u.y, h: 9, balance: null, sign: 'you' }; a.acct.txns.push(n); a.unused = a.unused.filter(z => z !== u); draw(); pickRow(a, n, true); }
});
$('#cards').addEventListener('change', e => { const i = e.target.closest('[data-bal]'); if (!i) return; const a = accts.find(a => a.id === +i.dataset.a), n = money(i.value); a.acct['typed_' + i.dataset.bal] = true; a.acct[i.dataset.bal] = n == null ? null : a.acct.card ? -n : n; draw(); });
for (const id of ['#pick', '#q', '#only']) $(id).addEventListener('input', table);
$('#prev').onclick = () => viewAt && showPage(viewAt.a, viewAt.n - 1); $('#next').onclick = () => viewAt && showPage(viewAt.a, viewAt.n + 1);
$('#reset').onclick = () => { files.forEach(f => f.pdf?.destroy?.()); files = []; accts = []; sel = null; $('#out').hidden = true; $('#start').hidden = false; $('#busy').hidden = true; $('#q').value = ''; };
dropZone($('#drop'), $('#file'), add);
$('#more').addEventListener('change', e => { add([...e.target.files]); e.target.value = ''; }); $('#moreBtn').onclick = () => $('#more').click();
document.addEventListener('drop', e => { if (!$('#out').hidden && e.dataTransfer?.files.length) add([...e.dataTransfer.files]); });

// ---------- files out ----------
const out = () => { const id = $('#pick').value; return accts.filter(a => !id || a.id === +id); };
const fname = () => { const o = out(); return o.length === 1 ? o[0].name.replace(/[^\w .()-]/g, '') : 'statements'; };
$('#xlsx').onclick = () => {
  const o = out(), h = (t, n) => ({ v: t, s: n ? 'headNum' : 'head' }), tx = [['Date', 'Description', 'Amount', 'Money in', 'Money out', 'Check no.', 'Balance on statement', 'Statement', 'Page'].map((t, i) => h(t, [2, 3, 4, 6].includes(i)))];
  const where = new Map();
  for (const a of o) { const from = tx.length + 1; for (const t of a.acct.txns) tx.push([{ v: t.date || '', s: 'date' }, t.desc, t.amount, t.amount > 0 ? t.amount : '', t.amount < 0 ? -t.amount : '', t.check || '', t.balance ?? '', a.name, { v: t.page + 1, s: 'int' }]); where.set(a, [from, tx.length]); }
  const pr = [[{ v: 'Does each statement balance?', s: 'title' }], [{ v: 'Opening balance plus every transaction, compared with the closing balance the bank printed. Card balances are shown as negative because they are owed.', s: 'note' }], [], ['Statement', 'Opening', 'Transactions total', 'Should close at', 'Printed closing', 'Difference', 'Result'].map((t, i) => h(t, i > 0 && i < 6))];
  o.forEach(a => { const r = pr.length + 1, [f, t] = where.get(a), p = a.p; pr.push([a.name, { v: a.acct.opening ?? '', s: 'money' }, { f: a.acct.txns.length ? `SUM(Transactions!C${f}:C${t})` : '0', v: p.total, s: 'money' }, { f: `B${r}+C${r}`, v: ((a.acct.opening ?? 0) * 100 + p.total * 100) / 100, s: 'money' }, { v: a.acct.closing ?? '', s: 'money' }, { f: `ROUND(E${r}-D${r},2)`, v: p.diff ?? 0, s: 'money' }, a.acct.opening == null || a.acct.closing == null ? 'No balance to check' : { f: `IF(F${r}=0,"Balances","Off")`, v: p.diff ? 'Off' : 'Balances', s: p.diff ? 'bad' : 'good' }]); });
  saveXlsx(fname() + '.xlsx', [{ name: 'Transactions', rows: tx, widths: [13, 58, 13, 13, 13, 10, 14, 30, 6], freeze: 1, filter: `A1:I${tx.length}` }, { name: 'Balance check', rows: pr, widths: [38, 15, 17, 16, 15, 12, 19] }]);
};
$('#csv').onclick = () => download(fname() + '.csv', toCSV([['Date', 'Description', 'Amount', 'Check number', 'Balance', 'Statement'], ...out().flatMap(a => a.acct.txns.map(t => [t.date, t.desc, t.amount, t.check || '', t.balance ?? '', a.name]))]));
$('#qbo').onclick = () => { const o = out(); if (new Set(o.map(accountKey)).size > 1) say('These look like different accounts. Pick one statement so each account gets its own file.', true); else download(fname() + ' for QuickBooks.csv', toCSV([['Date', 'Description', 'Amount'], ...o.flatMap(a => a.acct.txns.map(t => { const [y, m, d] = (t.date || '').split('-'); return [`${m}/${d}/${y}`, t.desc.replace(/["']/g, ''), t.amount]; }))])); };
$('#ofx').onclick = () => { const o = out(); if (new Set(o.map(accountKey)).size > 1) return say('These look like different accounts. Pick one statement first, because an OFX file holds one account.', true); const l = o.at(-1); download(fname() + '.ofx', toOFX(o.flatMap(a => a.acct.txns).filter(t => t.date), { card: l.acct.card, account: accountKey(l).replace(/\D/g, '') || '0000', closing: l.acct.closing || 0, asOf: l.period?.to }), 'application/x-ofx'); };

// one file per account, passed inside this browser tab only
const pass = (to) => {
  const by = new Map(); for (const a of out()) { const k = accountKey(a) || a.name; (by.get(k) || by.set(k, []).get(k)).push(a); }
  const fs = [...by.values()].map(l => ({ name: l.length > 1 ? `${l[0].acct.card ? 'Card' : 'Bank'} ${accountKey(l[0]).replace(/\D/g, '')}` : l[0].name, text: toCSV([['Date', 'Description', 'Amount'], ...l.flatMap(a => a.acct.txns.map(t => [t.date, t.desc, t.amount]))]) }));
  try { sessionStorage.setItem('converted-statements', JSON.stringify(fs)); location.href = `../../${to}/app/#converted`; } catch { say('That’s too much to pass along at once. Save the CSV and load it there instead.', true); }
};
$('#books').onclick = () => pass('bookkeeping-report'); $('#subs').onclick = () => pass('subscription-tracker');
$('#match').onclick = () => { if (new Set(out().map(accountKey)).size > 1) say('These look like different accounts. Pick one statement first, so it can be matched with one list.', true); else pass('list-match'); };
async function sample() {
  const names = ['Harbor Bank checking Oct 2026.pdf', 'Harbor Bank checking Nov 2026.pdf', 'Business card Nov 2026.pdf'];
  try { const got = await Promise.all(names.map(async n => { const r = await fetch('sample/' + encodeURIComponent(n)); if (!r.ok) throw 0; return { name: n, data: new Uint8Array(await r.arrayBuffer()) }; })); await add(got); } catch { say('The sample couldn’t be loaded. Check your connection.', true); }
}
$('#sample').onclick = sample;
$('#sampleScan').onclick = async () => { const n = 'Paper statement, scanned.pdf'; try { const r = await fetch('sample/' + encodeURIComponent(n)); if (!r.ok) throw 0; await add([{ name: n, data: new Uint8Array(await r.arrayBuffer()) }]); } catch { say('The sample couldn’t be loaded. Check your connection.', true); } };
if (new URLSearchParams(location.search).get('sample') === 'scan') $('#sampleScan').click();
if (new URLSearchParams(location.search).get('sample') === '') sample();
offline();
window.__conv = { get accts() { return accts; }, get files() { return files; } };
