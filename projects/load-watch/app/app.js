import * as c from './core.js';
import { makeSample, planted, asOf as SAMPLE_ASOF } from './sample.js';
import { readTable } from './table.js';
const $ = (s, el = document) => el.querySelector(s), view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const n0 = (x) => Math.round(x).toLocaleString('en-US'), plural = (n, w, ws = w + 's') => `${n0(n)} ${n === 1 ? w : ws}`;
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const D0 = (d) => new Date(d * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }), DL = (d) => `${DOW[c.weekday(d)]}, ${D0(d)}`;
const SENS = { 3: 'Strict', 4: 'Normal', 6: 'Relaxed' }, KIND = { missing: 'No rows', low: 'Too few rows', high: 'Too many rows', repeat: 'Repeated ids', blank: 'Blanks', size: 'Size of a number', negative: 'Negative values', new: 'New label', gone: 'Label missing' };
const S = { tab: 'home', rows: makeSample(), isSample: true, asOf: c.day(SAMPLE_ASOF), sens: 4, ignore: new Set(), sel: null, dateCol: null, keyCol: null };
let P, D, B, F;
function compute(first) {
  P = c.profile(S.rows); if (first || !P.cols.some(x => x.name === S.dateCol)) { S.dateCol = P.date; S.keyCol = P.key; }
  D = c.daily(S.rows, P, { dateCol: S.dateCol, keyCol: S.keyCol || null }); B = c.backtest(D, { sens: S.sens, ignore: S.ignore }); F = c.fresh(D, S.asOf);
  if (S.sel == null || !D.days.some(x => x.d === S.sel)) S.sel = F ? F.last : null;
}
const judged = () => B.filter(b => b.ready), bad = () => judged().filter(b => b.flags.length && !S.ignore.has(b.d));
const table = (head, rows, empty = 'Nothing here.') => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th scope="col" class="${/^#/.test(h) ? 'num' : ''}">${h.replace(/^#/, '') || '<span class="sr-only">Action</span>'}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="table-wrap"><p class="empty">${empty}</p></div>`;
const chips = (b) => b.flags.map(f => `<span class="chip warn">${KIND[f.kind]}${f.col && f.kind !== 'repeat' ? ': ' + esc(f.col) : ''}</span>`).join(' ');

function chart(from) {
  const list = B.slice(from), W = 1000, H = 230, top = Math.max(...list.map((b, k) => Math.max(D.days[from + k].rows, b.rows?.hi || 0)), 1), bw = (W - 44) / list.length, Y = (v) => 14 + (1 - v / top) * (H - 54);
  const marks = list.map((b, k) => { const x = 34 + k * bw, day = D.days[from + k], off = S.ignore.has(b.d), flagged = b.ready && b.flags.length && !off;
    return `${b.ready && b.rows ? `<rect x="${x + .5}" y="${Y(Math.min(top, b.rows.hi))}" width="${Math.max(1, bw - 1)}" height="${Math.max(1, Y(Math.max(0, b.rows.lo)) - Y(Math.min(top, b.rows.hi)))}" fill="var(--line)"/>` : ''}<rect x="${x + bw * .2}" y="${Y(day.rows)}" width="${Math.max(1.5, bw * .6)}" height="${Math.max(day.rows ? 1.5 : 0, H - 40 - Y(day.rows))}" rx="1" fill="${flagged ? 'var(--bad)' : b.ready ? 'var(--accent)' : 'var(--muted)'}" opacity="${off ? .35 : 1}"/>${flagged && !day.rows ? `<text x="${x + bw / 2}" y="${H - 44}" text-anchor="middle" fill="var(--bad)" style="font-weight:700">×</text>` : ''}<rect x="${x}" y="10" width="${bw}" height="${H - 50}" fill="transparent" data-day="${b.d}" data-tip="${DL(b.d)}: ${plural(day.rows, 'row')}${b.ready && b.rows ? `, usually about ${n0(b.rows.mid)}` : ', too early to judge'}${flagged ? '. ' + b.flags.map(f => KIND[f.kind]).join(', ') : off ? '. Set aside' : ''}" style="cursor:pointer"${b.d === S.sel ? ' stroke="var(--text)" stroke-width="1.2"' : ''}/>`; }).join('');
  const ticks = list.map((b, k) => [b, k]).filter(([b]) => c.weekday(b.d) === 1).filter((_, i, a) => i % Math.ceil(a.length / 9) === 0);
  return `<div class="panel chart"><h3 style="margin-top:0">Rows loaded each day</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rows loaded each day against the normal range for that weekday. ${bad().length} of ${judged().length} days are flagged.">${[0, .5, 1].map(t => `<text x="30" y="${Y(top * t) + 4}" text-anchor="end">${n0(top * t)}</text>`).join('')}<line class="axis" x1="34" x2="${W - 10}" y1="${H - 40}" y2="${H - 40}"/>${marks}${ticks.map(([b, k]) => `<text x="${34 + k * bw + bw / 2}" y="${H - 24}" text-anchor="middle">${D0(b.d)}</text>`).join('')}<text x="34" y="${H - 6}"><tspan fill="var(--accent)">■</tspan> rows &#160; <tspan fill="var(--bad)">■</tspan> flagged &#160; <tspan fill="var(--muted)">▮</tspan> gray band: normal for that weekday</text></svg><p class="small muted" style="margin:6px 0 0">Click a day to see it.</p></div>`;
}
function dayPanel(d) {
  const i = D.days.findIndex(x => x.d === d), x = D.days[i], b = B[i]; if (!x) return '';
  const off = S.ignore.has(d), line = (t, v) => `<tr><td>${t}</td><td>${v}</td></tr>`;
  return `<div class="panel" style="margin-top:14px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${DL(d)}</h3>${b.ready ? `<button class="btn sm" data-aside="${d}">${off ? 'Count this day again' : 'Set aside (holiday or known problem)'}</button>` : ''}</div>
    ${!b.ready ? '<p class="muted">Too early to judge. A day needs four earlier weeks of the same weekday.</p>' : off ? '<p class="muted">Set aside. It is not flagged and later days are not compared with it.</p>' : b.flags.length ? `<ul style="margin:10px 0 0 18px;padding:0">${b.flags.map(f => `<li>${esc(f.text)}</li>`).join('')}</ul>` : '<p style="margin:10px 0 0"><span class="chip good">Looks normal</span></p>'}
    ${table(['Fact', 'This day'], [line('Rows', `${n0(x.rows)}${b.rows ? ` <span class="small muted">normal is ${n0(Math.max(0, Math.ceil(b.rows.lo)))} to ${n0(Math.floor(b.rows.hi))}</span>` : ''}`), ...(D.keyCol ? [line(`Repeated ${esc(D.keyCol)}`, n0(x.repeats))] : []), ...D.numCols.map(k => line(`Typical ${esc(k)} (average of the middle 80%)`, x.count[k] ? x.mid[k].toLocaleString('en-US', { maximumFractionDigits: 2 }) : '')), ...D.watch.filter(k => x.rows && x.blank[k] / x.rows >= .005).map(k => line(`Blank ${esc(k)}`, (x.blank[k] / x.rows * 100).toFixed(1) + '%')), ...D.labCols.map(k => line(esc(k), [...x.labels[k]].sort((a, z) => z[1] - a[1]).map(([v, n]) => `${esc(v)} ${n}`).join(', ')))])}</div>`;
}
const SCREENS = {
  home() {
    if (!D.days.length) return `<h2>Latest load</h2><div class="table-wrap"><p class="empty">${S.rows.length ? 'No column of dates was found. Pick the date column on the Data tab.' : 'Load a table on the Data tab.'}</p></div>`;
    const i = D.days.findIndex(x => x.d === F.last), b = B[i], x = D.days[i], off = S.ignore.has(F.last), n = b.ready && !off ? b.flags.length : 0, late = F.behind > 1;
    return `<h2>${DL(F.last)}: ${!b.ready ? 'too early to judge' : n ? plural(n, 'thing') + ' to check' : 'looks normal'}</h2><p class="muted">${n0(S.rows.length)} rows from ${D0(D.days[0].d)} to ${D0(F.last)}, by ${esc(D.dateCol)}. Each day is compared with the same weekday over the eight weeks before it.</p>
      ${late ? `<div class="notice"><b>The newest data is ${F.behind} days old.</b> Nothing has arrived for ${Array.from({ length: F.behind - 1 }, (_, k) => DL(F.last + 1 + k)).slice(0, 3).join(' or ')}${F.behind > 4 ? ' or since' : ''}.</div>` : ''}${D.undated ? `<div class="notice">${plural(D.undated, 'row')} had no readable date in ${esc(D.dateCol)} and ${D.undated > 1 ? 'were' : 'was'} left out.</div>` : ''}
      <div class="cards"><div class="card kpi"><div class="label">Rows that day</div><div class="value">${n0(x.rows)}</div><div class="sub">${b.rows ? `usually about ${n0(b.rows.mid)}` : ''}</div></div><div class="card kpi"><div class="label">Days checked</div><div class="value">${judged().length}</div><div class="sub">of ${D.days.length} in the file</div></div><div class="card kpi"><button data-go="history" aria-label="Days flagged: ${bad().length}. Open history."><div class="label">Days flagged</div><div class="value">${bad().length}</div><div class="sub">${S.ignore.size ? `${S.ignore.size} set aside` : 'open the history'}</div></button></div><div class="card kpi"><div class="label">Sensitivity</div><div class="value">${SENS[S.sens]}</div><div class="sub">change it on History</div></div></div>
      ${b.ready && n ? `<div class="panel"><h3 style="margin-top:0">What to check</h3><ul style="margin:0 0 0 18px;padding:0">${b.flags.map(f => `<li>${esc(f.text)}</li>`).join('')}</ul></div>` : ''}${chart(Math.max(0, D.days.length - 63))}${dayPanel(S.sel)}`;
  },
  history() {
    const list = bad().slice().reverse(), found = (p) => { const b = B.find(b => c.iso(b.d) === p.date); return b?.ready && b.flags.some(f => f.kind === p.kind) && !S.ignore.has(b.d); };
    return `<h2>History</h2><p class="muted">Every day judged as if it had just arrived, using only the days before it.</p>
      <div class="row" style="margin-bottom:12px;align-items:flex-end"><label class="field">Sensitivity<select id="sens">${Object.entries(SENS).map(([k, v]) => `<option value="${k}"${+k === S.sens ? ' selected' : ''}>${v}</option>`).join('')}</select></label><span class="small muted">${plural(bad().length, 'day')} flagged out of ${judged().length} checked${S.ignore.size ? `, ${S.ignore.size} set aside` : ''}.</span></div>
      ${chart(0)}<h3>Flagged days</h3>${table(['Day', 'What', 'Detail', ''], list.map(b => `<tr><td><button class="link" data-day="${b.d}">${DL(b.d)}</button></td><td>${chips(b)}</td><td class="small">${esc(b.flags[0].text)}${b.flags.length > 1 ? ` <span class="muted">and ${b.flags.length - 1} more</span>` : ''}</td><td><button class="btn sm" style="white-space:nowrap" data-aside="${b.d}">Set aside</button></td></tr>`), 'No day is flagged.')}
      ${S.isSample ? `<h3>What was done to the sample on purpose</h3><p class="muted">The sample is made up, with these problems planted in it. This is the score.</p>${table(['Day', 'What was done', 'Result'], planted.map(p => `<tr><td>${DL(c.day(p.date))}</td><td>${esc(p.what)}</td><td>${found(p) ? (p.holiday ? '<span class="chip warn">flagged, and it is a holiday</span>' : '<span class="chip good">found</span>') : S.ignore.has(c.day(p.date)) ? '<span class="chip mute">set aside</span>' : p.subtle ? '<span class="chip mute">missed, as expected</span>' : '<span class="chip bad">missed</span>'}</td></tr>`))}<p class="small muted">A holiday is a real drop, so it is flagged until you set it aside. Flagged days that are not on this list are false alarms: ${bad().filter(b => !planted.some(p => p.date === c.iso(b.d))).length} at this setting.</p>` : ''}${dayPanel(S.sel)}`;
  },
  columns() {
    const use = (x) => x.name === D.dateCol ? 'The date each row belongs to' : x.name === D.keyCol ? 'Repeated ids' : x.kind === 'number' ? 'Blanks, typical size, negative values' : x.kind === 'label' ? 'Blanks, new labels, labels gone missing' : x.kind === 'empty' ? 'Nothing: the column is empty' : 'Blanks';
    return `<h2>Columns</h2><p class="muted">What the tool worked out about each column, and what it checks there.</p>${table(['Column', 'Holds', '#Blank', '#Different values', 'Checked for'], P.cols.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${{ date: 'Dates', number: 'Numbers', label: 'A short list of labels', text: 'Text or ids', empty: 'Nothing' }[x.kind]}</td><td class="num">${S.rows.length ? (x.blank / S.rows.length * 100).toFixed(1) : 0}%</td><td class="num">${n0(x.distinct)}</td><td class="small">${use(x)}</td></tr>`))}`;
  },
  data() {
    const opt = (list, cur, none) => `${none ? `<option value="">${none}</option>` : ''}${list.map(x => `<option${x.name === cur ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}`;
    return `<h2>Data</h2><p class="muted">${S.isSample ? 'You are looking at a made-up orders table with problems planted in it. Load a CSV or Excel file to use your own.' : 'You are looking at your own file. It stays in this browser tab.'}</p>
      <div class="row" style="margin-bottom:14px"><button class="btn primary" id="load">Load a table</button>${S.isSample ? '<button class="btn" id="savecsv">Download the sample as CSV</button>' : '<button class="btn" id="sample">Back to the sample</button>'}</div>
      <div class="panel grid-form"><label class="field">Column with the date of each row<select id="datecol">${opt(P.cols.filter(x => x.kind === 'date'), S.dateCol, P.cols.some(x => x.kind === 'date') ? '' : 'No date column found')}</select></label><label class="field">Column that should never repeat<select id="keycol">${opt(P.cols.filter(x => x.kind !== 'date' && x.kind !== 'empty'), S.keyCol, 'None')}</select></label><label class="field">Today's date<input type="date" id="asof" value="${c.iso(S.asOf)}"></label></div>
      <ul class="small muted"><li>Any table with one row per record and a date on each row: orders, tickets, payments, sensor readings.</li><li>It needs about five weeks of history before it can judge a day.</li><li>Nothing is set up by hand. The normal range for each check comes from the table's own past.</li></ul><input type="file" id="filepick" accept=".csv,.txt,.tsv,.xlsx" hidden>`;
  },
};
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3400); };
function render() { document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab)); view.innerHTML = SCREENS[S.tab](); }
const go = (tab) => { S.tab = tab; render(); scrollTo(0, 0); view.focus({ preventScroll: true }); };
$('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-day],button'); if (!t) return; const d = t.dataset;
  if (d.day) { S.sel = +d.day; const y = scrollY; render(); scrollTo(0, y); if (t.tagName === 'BUTTON') document.querySelector('.panel h3 + *, .panel .row h3')?.scrollIntoView({ block: 'center' }); }
  else if (d.go) go(d.go);
  else if (d.aside) { const k = +d.aside; S.ignore.has(k) ? S.ignore.delete(k) : S.ignore.add(k); const y = scrollY; compute(); render(); scrollTo(0, y); toast(S.ignore.has(k) ? `${DL(k)} set aside` : `${DL(k)} counted again`); }
  else if (t.id === 'savecsv') { const cols = P.cols.map(x => x.name), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + c.toCsv(cols, S.rows.map(r => cols.map(k => r[k])))], { type: 'text/csv' })); a.download = 'sample-orders.csv'; a.click(); }
  else if (t.id === 'sample') { Object.assign(S, { rows: makeSample(), isSample: true, asOf: c.day(SAMPLE_ASOF), sel: null }); S.ignore.clear(); compute(true); render(); }
  else if (t.id === 'load') { const fp = $('#filepick'); fp.value = ''; fp.onchange = async () => {
    const f = fp.files[0]; if (!f) return; let x; try { x = await readTable(f, true); } catch (err) { return toast(err.message); }
    if (!x.rows.length) return toast('That file has no rows');
    const n = new Date(); Object.assign(S, { rows: x.rows, isSample: false, asOf: Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5, sel: null }); S.ignore.clear(); compute(true); go(S.dateCol ? 'home' : 'data'); toast(S.dateCol ? `${n0(x.rows.length)} rows loaded. Dates are read from ${S.dateCol}.` : 'Loaded, but no column of dates was found'); }; fp.click(); }
});
document.addEventListener('change', e => { const t = e.target;
  if (t.id === 'sens') { S.sens = +t.value; compute(); render(); $('#sens')?.focus(); }
  else if (t.id === 'datecol' || t.id === 'keycol') { S[t.id === 'datecol' ? 'dateCol' : 'keyCol'] = t.value; S.ignore.clear(); S.sel = null; compute(); render(); $('#' + t.id)?.focus(); }
  else if (t.id === 'asof') { const v = c.day(t.value); if (v != null) { S.asOf = v; compute(); render(); $('#asof')?.focus(); } } });
let tip; document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip?.remove(); tip = null; return; } if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip); } tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 12, innerWidth - 290) + 'px'; tip.style.top = e.clientY + 14 + 'px'; });
compute(true); render();
