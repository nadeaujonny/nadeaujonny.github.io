import * as c from './core.js';
import sample from './sample.js';
import { readTable } from './table.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const n0 = (x) => Math.round(x).toLocaleString('en-US');
const n2 = (x) => x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const L = (k) => c.TEMPLATES[k].label;
const plural = (n, w, ws = w + 's') => `${n0(n)} ${n === 1 ? w : ws}`;
const autoMaps = (files) => Object.fromEntries(c.ORDER.map(k => [k, files[k] ? c.autoMap(files[k].head, k) : {}]));

const S = { tab: 'summary', obj: 'vendors', kind: '', page: 0, isSample: true, dismissed: new Set(), job: null };
const freshJob = (files) => ({ files, maps: autoMaps(files), values: {}, fixes: {}, merge: {}, drop: new Set() });
S.job = freshJob(sample);
let R, dupes, codes, allPairs = [], pairSig = null;
function compute() {
  R = c.run(S.job);
  const v = R.vendors.missing ? [] : R.vendors.rows.map(x => x.row);
  const sig = v.map(r => [r.vendor_id, r.name, r.address, r.zip, r.email].join('|')).join('\n'); // compare names again only when a vendor changed
  if (sig !== pairSig) { pairSig = sig; allPairs = c.findDuplicates(v); }
  dupes = allPairs.filter(d => !S.dismissed.has(`${d.a}|${d.b}`));
  codes = c.unknownCodes(R);
}
const pills = (label = (k) => L(k)) => `<div class="steps" role="group" aria-label="Which file">${c.ORDER.map(k => `<button data-obj="${k}" aria-pressed="${S.obj === k}">${label(k)}</button>`).join('')}</div>`;
const tableHtml = (head, rows, empty = 'Nothing here.', cls = '') => rows.length ? `<div class="table-wrap"><table class="${cls}"><thead><tr>${head.map(h => `<th scope="col" class="${/^#/.test(h) ? 'num' : ''}">${h.replace(/^#/, '') || '<span class="sr-only">Action</span>'}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="table-wrap"><p class="empty">${empty}</p></div>`;
const PAGE = 50;
const pager = (n) => n <= PAGE ? '' : `<div class="row" style="margin-top:10px"><button class="btn sm" data-page="-1" ${S.page ? '' : 'disabled'}>Previous</button><span class="small muted">${S.page * PAGE + 1} to ${Math.min(n, (S.page + 1) * PAGE)} of ${n0(n)}</span><button class="btn sm" data-page="1" ${(S.page + 1) * PAGE < n ? '' : 'disabled'}>Next</button></div>`;

const SCREENS = {
  summary() {
    const have = c.ORDER.filter(k => !R[k].missing), t = (f) => have.reduce((a, k) => a + R[k].count[f], 0);
    const kinds = {}; for (const k of have) for (const x of R[k].errors) for (const e of x.errs) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
    const kpi = (tab, l, v, sub) => `<div class="card kpi"><button data-go="${tab}"><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${sub}</div></button></div>`;
    return `<h2>Is this data ready to load?</h2>
      <div class="cards">${kpi('export', 'Ready to load', n0(t('load')), `of ${n0(t('legacy'))} legacy rows`)}${kpi('errors', 'Held rows', n0(t('held')), 'would fail or load wrong')}${kpi('codes', 'Codes to map', codes.length, codes.length ? 'one answer fixes every row' : 'every code has a home')}${kpi('dupes', 'Possible duplicate vendors', dupes.length, 'waiting for a decision')}${kpi('clean', 'Values cleaned', n0(have.reduce((a, k) => a + R[k].changes, 0)), 'formats, case, spacing, codes')}</div>
      ${tableHtml(['File', '#Legacy rows', '#Ready', '#Held', '#Merged', '#Left behind', 'Status'], c.ORDER.map(k => R[k].missing ? `<tr><td><b>${L(k)}</b></td><td colspan="6" class="muted">No file loaded</td></tr>` : `<tr><td><b>${L(k)}</b></td>${['legacy', 'load', 'held', 'merged', 'dropped'].map(f => `<td class="num">${n0(R[k].count[f])}</td>`).join('')}<td>${R[k].unmapped.length ? `<span class="chip bad">${plural(R[k].unmapped.length, 'required column')} not mapped</span>` : R[k].count.held ? `<span class="chip warn">${plural(R[k].count.held, 'row')} to fix</span>` : '<span class="chip good">Ready</span>'}</td></tr>`))}
      <h3>Why rows are held</h3>${tableHtml(['Reason', '#Count', ''], Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${k}</td><td class="num">${n}</td><td><button class="btn sm" data-kind="${esc(k)}">Show</button></td></tr>`), 'No rows are held.', 'slim')}
      <h3>Order that saves the most work</h3><p class="muted">Map the codes first, then settle duplicate vendors, then fix the rows left over. Rows that only wait on another row clear by themselves.</p>`;
  },
  map() {
    const k = S.obj, f = S.job.files[k], m = S.job.maps[k];
    return `<h2>Files and mapping</h2>${pills()}<div class="row" style="margin-bottom:12px"><button class="btn primary" id="load">Load ${L(k).toLowerCase()} file</button>${S.isSample ? '<span class="muted small">Sample data is loaded. Loading your first file clears it.</span>' : '<button class="btn" id="sample">Back to the sample</button>'}<button class="btn" id="save-job">Save my work</button><button class="btn" id="open-job">Open saved work</button><input type="file" id="jobpick" accept=".json" hidden></div><p class="small muted">CSV or Excel. Loading a newer extract of a file keeps your mapping, code translations and vendor merges, so a second trial load starts where the first one ended.</p>
      ${!f ? '<div class="table-wrap"><p class="empty">No file loaded for this one yet.</p></div>' : tableHtml(['New system field', 'Legacy column', 'Rule', 'First values'], c.TEMPLATES[k].fields.map(t => `<tr><td><b>${t.name}</b>${t.req ? ' <span class="chip info">required</span>' : ''}</td>
        <td><select data-map="${t.name}" aria-label="Legacy column for ${t.name}"><option value="">Not mapped</option>${f.head.map(h => `<option${m[t.name] === h ? ' selected' : ''}>${esc(h)}</option>`).join('')}</select></td>
        <td class="small muted">${[t.type === 'code' ? (t.allowed.length > 12 ? 'state code' : 'one of ' + t.allowed.join(', ')) : { text: 'text', int: 'whole number', number: 'number', date: 'date', zip: 'ZIP code', email: 'email' }[t.type], t.max && t.type === 'text' ? `up to ${t.max} characters` : '', t.ref ? `must exist in ${L(t.ref).toLowerCase()}` : ''].filter(Boolean).join(', ')}</td>
        <td class="small">${m[t.name] ? f.rows.slice(0, 3).map(r => esc(r[m[t.name]]) || '<i>blank</i>').join(' · ') : ''}</td></tr>`))}
      ${f && f.head.some(h => !Object.values(m).includes(h)) ? `<p class="small muted">Legacy columns that will not be loaded: ${f.head.filter(h => !Object.values(m).includes(h)).map(esc).join(', ')}</p>` : ''}<input type="file" id="filepick" accept=".csv,.txt,.tsv,.xlsx" hidden>`;
  },
  codes() {
    const set = Object.entries(S.job.values).flatMap(([k, fs]) => Object.entries(fs).flatMap(([f, vs]) => Object.entries(vs).filter(([, to]) => to).map(([v, to]) => ({ key: k, field: f, value: v, to }))));
    const row = (x) => { const f = c.TEMPLATES[x.key].fields.find(t => t.name === x.field); return `<tr><td>${L(x.key)}</td><td>${x.field}</td><td><b>${esc(x.value)}</b></td><td class="num">${x.n ?? ''}</td><td><select data-code="${esc(JSON.stringify([x.key, x.field, x.value]))}" aria-label="New code for ${esc(x.value)}"><option value="">Choose a code</option>${f.allowed.map(a => `<option${a === x.to ? ' selected' : ''}>${a}</option>`).join('')}</select></td></tr>`; };
    return `<h2>Codes with no match in the new system</h2><p class="muted">Common spellings such as EACH, Net 30 and ACTIVE are matched already. These need someone who knows the business to decide.</p>${tableHtml(['File', 'Field', 'Legacy code', '#Rows', 'New code'], codes.map(row), 'Every legacy code has a match.')}${set.length ? `<h3>Decided</h3>${tableHtml(['File', 'Field', 'Legacy code', '#', 'New code'], set.map(row))}` : ''}`;
  },
  dupes() {
    const by = new Map((R.vendors.rows || []).map(x => [x.row.vendor_id, x.row])), uses = (id) => ['items', 'pos'].reduce((a, k) => a + (R[k].rows || []).filter(x => x.row.vendor_id === id).length, 0);
    const card = (id) => { const v = by.get(id); return `<b>${esc(id)}</b> ${esc(v.name)}<br><span class="small muted">${esc([v.address, v.city, v.state, v.zip].filter(Boolean).join(', '))}<br>${esc(v.email) || 'no email'} · used on ${plural(uses(id), 'row')}</span>`; };
    const done = Object.entries(S.job.merge);
    return `<h2>Possible duplicate vendors</h2><p class="muted">Compared on name, address and email. Keeping one moves the other's items and open orders to it. Nothing merges until you choose.</p>
      ${tableHtml(['First', 'Second', 'Why', 'Decision'], dupes.slice(0, 100).map(d => `<tr><td class="wrapcell">${card(d.a)}</td><td class="wrapcell">${card(d.b)}</td><td>${esc(d.why)}<br><span class="small muted">name match ${Math.round(d.score * 100)}%</span></td><td><div class="row"><button class="btn sm" data-keep="${esc(d.a)}" data-lose="${esc(d.b)}">Keep ${esc(d.a)}</button><button class="btn sm" data-keep="${esc(d.b)}" data-lose="${esc(d.a)}">Keep ${esc(d.b)}</button><button class="btn sm" data-apart="${esc(`${d.a}|${d.b}`)}">Different vendors</button></div></td></tr>`), 'No open questions.')}${dupes.length > 100 ? `<p class="small muted">Showing the 100 closest matches of ${n0(dupes.length)}.</p>` : ''}
      ${done.length ? `<h3>Merged</h3>${tableHtml(['Old vendor', 'Now', ''], done.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td><button class="btn sm" data-unmerge="${esc(a)}">Undo</button></td></tr>`), '', 'slim')}` : ''}`;
  },
  errors() {
    const k = S.obj, r = R[k], f = c.TEMPLATES[k].fields;
    const list = r.missing ? [] : r.errors.filter(x => !S.kind || x.errs.some(e => e.kind === S.kind));
    const kinds = [...new Set(c.ORDER.flatMap(q => R[q].missing ? [] : R[q].errors.flatMap(x => x.errs.map(e => e.kind))))].sort();
    return `<h2>Held rows</h2><p class="muted">Type the right value and the row is checked again at once. Row numbers match the legacy file, with the header as row 1.</p>${pills(q => `${L(q)} (${R[q].missing ? 0 : R[q].errors.length})`)}
      <div class="row" style="margin-bottom:10px"><select id="kind" aria-label="Reason"><option value="">All reasons</option>${kinds.map(q => `<option${S.kind === q ? ' selected' : ''}>${esc(q)}</option>`).join('')}</select><span class="spacer"></span>${list.length ? '<button class="btn" id="err-csv">Download held rows</button>' : ''}</div>
      ${tableHtml(['#Row', c.TEMPLATES[k].key.join(' / '), 'Problem', 'Value to load', ''], list.slice(S.page * PAGE, (S.page + 1) * PAGE).flatMap(x => x.errs.map((e, j) => {
        const t = f.find(q => q.name === e.field), wait = e.kind === 'Waits on another row';
        return `<tr><td class="num">${j ? '' : x.i + 2}</td><td>${j ? '' : esc(c.TEMPLATES[k].key.map(q => x.row[q]).join(' / '))}</td><td><b>${e.field}</b>: ${esc(e.msg)}<br><span class="small muted">${e.kind}</span></td>
        <td>${wait ? '<span class="small muted">Clears when that row does</span>' : t.type === 'code' ? `<select data-fix="${k}|${x.i}|${e.field}" aria-label="New ${e.field} for row ${x.i + 2}"><option value="">Choose</option>${t.allowed.map(a => `<option>${a}</option>`).join('')}</select>` : `<input class="fix" type="text" data-fix="${k}|${x.i}|${e.field}" value="${esc(x.row[e.field])}" aria-label="New ${e.field} for row ${x.i + 2}">`}</td>
        <td>${j ? '' : `<button class="btn sm" data-drop="${k}|${x.i}">Leave behind</button>`}</td></tr>`;
      })), r.missing ? 'No file loaded for this one.' : S.kind ? 'No rows here for that reason. Try another file above.' : 'Nothing held. Every row can load.')}${pager(list.length)}
      ${[...S.job.drop].some(d => d.startsWith(k + '|')) ? `<p class="small muted" style="margin-top:10px">${plural([...S.job.drop].filter(d => d.startsWith(k + '|')).length, 'row')} left behind on purpose. <button class="link" id="undrop">Bring back</button></p>` : ''}`;
  },
  clean() {
    const k = S.obj, r = R[k], m = S.job.maps[k], f = S.job.files[k];
    const rows = r.missing ? [] : Object.entries(r.changeBy).sort((a, b) => b[1] - a[1]).map(([name, n]) => {
      const ex = new Map(); for (const x of r.rows) { const from = m[name] ? String(f.rows[x.i][m[name]] ?? '') : '', to = String(x.row[name]); if (from !== to && !x.errs.some(e => e.field === name)) ex.set(from + '\u0001' + to, [from, to]); if (ex.size > 3) break; }
      return `<tr><td><b>${name}</b></td><td class="num">${n0(n)}</td><td class="small">${[...ex.values()].slice(0, 4).map(([a, b]) => `<code>${esc(a).replace(/^ | $/g, '␣') || 'blank'}</code> → <code>${esc(b) || 'blank'}</code>`).join('<br>')}</td></tr>`;
    });
    return `<h2>What was cleaned</h2><p class="muted">Every automatic change, so nobody is surprised after go-live.</p>${pills()}${tableHtml(['Field', '#Values changed', 'Examples'], rows, 'No values were changed.')}`;
  },
  export() {
    const have = c.ORDER.filter(k => !R[k].missing);
    return `<h2>Reconcile and export</h2><p class="muted">Every legacy row has to be accounted for: loaded, held, merged or left behind on purpose. Money and quantity totals have to agree with the old system too.</p>
      <h3>Row counts</h3>${tableHtml(['File', '#Legacy', '#Load', '#Held', '#Merged', '#Left behind', 'Check'], have.map(k => { const n = R[k].count, ok = n.legacy === n.load + n.held + n.merged + n.dropped; return `<tr><td><b>${L(k)}</b></td>${['legacy', 'load', 'held', 'merged', 'dropped'].map(f => `<td class="num">${n0(n[f])}</td>`).join('')}<td><span class="chip ${ok ? 'good' : 'bad'}">${ok ? 'Adds up' : 'Does not add up'}</span></td></tr>`; }))}
      <h3>Control totals</h3>${tableHtml(['Total', '#Legacy file', '#Held rows', '#Left behind', '#Should load', '#Load file', '#Difference'], have.filter(k => R[k].total).map(k => { const t = R[k].total, ok = Math.abs(t.diff) < .005; return `<tr><td><b>${t.label}</b></td><td class="num">${n2(t.legacy)}</td><td class="num">${n2(t.held)}</td><td class="num">${n2(t.dropped)}</td><td class="num">${n2(t.expected)}</td><td class="num">${n2(t.load)}</td><td class="num"><span class="chip ${ok ? 'good' : 'warn'}">${ok ? '0.00' : n2(t.diff)}</span></td></tr>`; }))}
      <p class="small muted">A difference means someone typed a new quantity or price for a row. The change log lists each one.</p>
      <div class="row">${have.map(k => `<button class="btn" data-out="${k}">${L(k)} load file</button>`).join('')}<button class="btn" id="log-csv">Change log</button></div>`;
  },
};
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); };
function render() { document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab)); view.innerHTML = SCREENS[S.tab](); }
const redo = () => { compute(); render(); };
function go(tab) { S.tab = tab; S.page = 0; render(); scrollTo(0, 0); }
document.querySelector('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.kind = ''; go(b.dataset.tab); } });
view.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset, j = S.job;
  if (d.go) { S.kind = ''; if (d.go === 'errors') S.obj = c.ORDER.find(k => R[k].errors.length) || S.obj; go(d.go); }
  else if (d.obj) { S.obj = d.obj; S.page = 0; render(); }
  else if (d.kind) { S.kind = d.kind; S.obj = c.ORDER.find(k => R[k].errors.some(x => x.errs.some(q => q.kind === d.kind))); go('errors'); }
  else if (d.page) { S.page += +d.page; render(); }
  else if (d.keep) { j.merge = { ...j.merge, [d.lose]: d.keep }; redo(); toast(`${d.lose} merged into ${d.keep}`); }
  else if (d.apart) { S.dismissed.add(d.apart); redo(); }
  else if (d.unmerge) { delete j.merge[d.unmerge]; redo(); }
  else if (d.drop) { j.drop.add(d.drop); redo(); }
  else if (t.id === 'undrop') { j.drop = new Set([...j.drop].filter(x => !x.startsWith(S.obj + '|'))); redo(); }
  else if (t.id === 'sample') { S.job = freshJob(sample); S.isSample = true; S.dismissed.clear(); redo(); }
  else if (d.out) { const f = c.TEMPLATES[d.out].fields.map(x => x.name); download(`load_${d.out}.csv`, c.toCsv(f, R[d.out].good.map(x => f.map(n => x.row[n])))); }
  else if (t.id === 'err-csv') { const f = S.job.files[S.obj].head; download(`held_${S.obj}.csv`, c.toCsv(['legacy_row', 'problems', ...f], R[S.obj].errors.map(x => [x.i + 2, x.errs.map(q => `${q.field}: ${q.msg}`).join('; '), ...f.map(h => S.job.files[S.obj].rows[x.i][h])]))); }
  else if (t.id === 'log-csv') {
    const out = []; for (const k of c.ORDER) if (!R[k].missing) for (const x of R[k].good) for (const f of c.TEMPLATES[k].fields) { const h = S.job.maps[k][f.name], a = h ? String(S.job.files[k].rows[x.i][h] ?? '') : '', b = String(x.row[f.name]); if (a !== b) out.push([L(k), x.i + 2, f.name, a, b, S.job.fixes[`${k}|${x.i}|${f.name}`] != null ? 'typed' : 'automatic']); }
    download('change_log.csv', c.toCsv(['file', 'legacy_row', 'field', 'legacy_value', 'load_value', 'how'], out));
  } else if (t.id === 'save-job') { const blob = new Blob([JSON.stringify({ app: 'erp-load-check', job: { ...j, drop: [...j.drop] }, dismissed: [...S.dismissed] })], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'migration-work.json'; a.click();
  } else if (t.id === 'open-job') {
    const fp = $('#jobpick'); fp.onchange = async () => {
      const file = fp.files[0]; if (!file) return;
      let x; try { x = JSON.parse(await file.text()); } catch { x = null; }
      const o = x?.app === 'erp-load-check' ? x.job : null; if (!o?.files || !o.maps) return toast('That is not a file saved from ERP Load Check');
      const was = [S.job, S.isSample, S.dismissed];
      try { S.job = { ...freshJob({}), ...o, drop: new Set(o.drop) }; S.isSample = false; S.dismissed = new Set(x.dismissed); redo(); toast('Saved work opened'); } catch { [S.job, S.isSample, S.dismissed] = was; redo(); toast('That file is damaged and was not opened'); }
    }; fp.value = ''; fp.click();
  } else if (t.id === 'load') {
    const fp = $('#filepick'), k = S.obj; fp.onchange = async () => {
      const file = fp.files[0]; if (!file) return; let p; try { p = await readTable(file, true); } catch (e) { return toast(e.message); }
      if (!p.rows.length) return toast('That file has no rows under its header');
      if (S.isSample) { S.job = freshJob({}); S.isSample = false; S.dismissed.clear(); }
      S.job = c.reload(S.job, k, p);
      redo(); toast(`${plural(p.rows.length, 'row')} loaded, ${Object.keys(S.job.maps[k]).length} of ${c.TEMPLATES[k].fields.length} fields matched`);
    }; fp.value = ''; fp.click();
  }
});
view.addEventListener('change', e => {
  const t = e.target, d = t.dataset, j = S.job;
  if (d.map) { j.maps[S.obj] = { ...j.maps[S.obj], [d.map]: t.value || undefined }; redo(); }
  else if (d.code) { const [k, f, v] = JSON.parse(d.code); j.values[k] ??= {}; j.values[k][f] = { ...j.values[k][f], [v]: t.value || undefined }; redo(); }
  else if (d.fix) { const n = R[S.obj].errors.length; j.fixes[d.fix] = t.value; redo(); toast(R[S.obj].errors.length < n ? 'Row released' : 'Still held'); }
  else if (t.id === 'kind') { S.kind = t.value; S.page = 0; render(); }
});
compute(); render();
