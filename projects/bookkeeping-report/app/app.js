/* app.js - screens for the Bookkeeping Report tool. All data stays in this tab (and in localStorage if allowed). */
(function () {
  'use strict';
  const C = window.SBCommon, B = window.BooksCore, S = window.BooksSamples;
  const sampleYear = () => { const t = C.localToday(); return t.slice(5) >= '12-20' ? +t.slice(0, 4) : +t.slice(0, 4) - 1; };
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = C.escapeHTML;
  const money = (v, o) => C.fmtMoney(v, o);
  const KEY = 'bookkeeping-report:v1';

  /* ---------------- State ---------------- */
  let state = freshState();
  let txns = [];
  let report = null;
  let txLimit = 200;
  const selected = new Set();

  function freshState() {
    return {
      files: [],            // {id, name, account, text, flip, dateOrder, cols (override or null)}
      rules: [],            // user rules
      disabledBuiltIns: [], // ids
      customCats: [],       // {name, group}
      overrides: {},        // txn id -> category
      splits: {},           // txn id -> [{category, amount}]
      budgets: {},          // category -> monthly amount (positive)
      formats: {},          // header signature -> {cols, flip, dateOrder} the user set, reused for next month's file
      notes: {},            // txn id -> the owner's own note (for the accountant)
      settings: { opening: '', from: '', to: '', accounts: null, bizName: '', remember: true, plCols: 'month', ownNotes: '', currency: 'USD' }
    };
  }
  function categories() { return B.DEFAULT_CATEGORIES.concat(state.customCats); }
  function allRules() {
    const off = new Set(state.disabledBuiltIns);
    return state.rules.concat(B.defaultRules().map(r => Object.assign(r, { disabled: off.has(r.id) })));
  }

  function save() {
    if (!state.settings.remember) { $('#saveState').textContent = 'Not saved on this device.'; return; }
    const ok = C.store(KEY, JSON.parse(JSON.stringify(state, (k, v) => k.startsWith('_') ? undefined : v)));
    $('#saveState').innerHTML = ok ? 'Saved in this browser only. <a href="#" id="forget">Stop saving</a>'
      : 'Too much data to save in this browser, so nothing is kept when you close the tab. Use Back up to keep a copy.';
    const f = $('#forget');
    if (f) f.onclick = e => { e.preventDefault(); state.settings.remember = false; try { localStorage.removeItem(KEY); } catch (x) { } save(); toast('Stopped saving. Data in this tab stays until you close it.'); };
  }
  function restore() {
    const s = C.load(KEY);
    if (s && s.files) { state = Object.assign(freshState(), s); state.budgets = state.budgets || {}; state.splits = state.splits || {}; state.formats = state.formats || {}; state.notes = state.notes || {}; state.settings = Object.assign(freshState().settings, s.settings || {}); }
  }

  /** Check a backup file field by field and keep only what this tool writes, with the types it expects. */
  function sanitizeBackup(j) {
    if (!j || j.app !== 'bookkeeping-report' || !j.state || !Array.isArray(j.state.files)) return null;
    const src = j.state, str = (v, n) => typeof v === 'string' ? v.slice(0, n || 200) : '';
    const out = freshState();
    const colKeys = ['date', 'desc', 'memo', 'amount', 'debit', 'credit', 'category', 'account', 'type', 'fee'];
    const cleanCols = c => { if (!c || typeof c !== 'object') return null; const o = {}; for (const k of colKeys) if (Number.isInteger(c[k]) && c[k] >= -1 && c[k] < 500) o[k] = c[k]; return o; };
    for (const f of src.files) {
      if (!f || typeof f.text !== 'string' || !f.text) continue;
      const nf = { id: str(f.id, 40) || C.uid(), name: str(f.name, 120) || 'file.csv', account: str(f.account, 60) || 'Account', text: f.text.slice(0, 20e6) };
      if (typeof f.flip === 'boolean') nf.flip = f.flip;
      if (['MDY', 'DMY', 'YMD'].includes(f.dateOrder)) nf.dateOrder = f.dateOrder;
      if (Number.isInteger(f.headerRow) && f.headerRow >= 0) nf.headerRow = f.headerRow;
      const cols = cleanCols(f.cols); if (cols) nf.cols = cols;
      out.files.push(nf);
    }
    const groups = B.GROUP_LABELS;
    if (Array.isArray(src.customCats)) for (const c of src.customCats) if (c && typeof c.name === 'string' && groups[c.group] && !B.DEFAULT_CATEGORIES.some(x => x.name === c.name)) out.customCats.push({ name: c.name.slice(0, 60), group: c.group });
    const catNames = new Set(B.DEFAULT_CATEGORIES.concat(out.customCats).map(c => c.name));
    if (Array.isArray(src.rules)) for (const r of src.rules) if (r && typeof r.value === 'string' && catNames.has(r.category))
      out.rules.push({ id: str(r.id, 40) || 'u' + C.uid(), op: ['contains', 'starts', 'equals', 'regex'].includes(r.op) ? r.op : 'contains', value: r.value.slice(0, 200), sign: ['in', 'out'].includes(r.sign) ? r.sign : 'any', category: r.category,
        ...(Number.isFinite(+r.min) && r.min !== '' && r.min != null ? { min: Math.abs(+r.min) } : {}), ...(Number.isFinite(+r.max) && r.max !== '' && r.max != null ? { max: Math.abs(+r.max) } : {}), ...(typeof r.account === 'string' && r.account ? { account: str(r.account, 60) } : {}) });
    if (Array.isArray(src.disabledBuiltIns)) out.disabledBuiltIns = src.disabledBuiltIns.filter(x => typeof x === 'string').slice(0, 1000);
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    for (const [k, v] of Object.entries(obj(src.overrides))) if (catNames.has(v)) out.overrides[str(k, 80)] = v;
    for (const [k, v] of Object.entries(obj(src.splits))) if (Array.isArray(v) && v.length >= 2 && v.every(p => p && catNames.has(p.category) && isFinite(+p.amount))) out.splits[str(k, 80)] = v.map(p => ({ category: p.category, amount: C.round2(+p.amount) }));
    for (const [k, v] of Object.entries(obj(src.notes))) if (typeof v === 'string' && v.trim()) out.notes[str(k, 80)] = v.slice(0, 300);
    for (const [k, v] of Object.entries(obj(src.budgets))) if (catNames.has(k) && +v > 0) out.budgets[k] = C.round2(+v);
    for (const [k, v] of Object.entries(obj(src.formats))) { const fv = obj(v); out.formats[str(k, 2000)] = { cols: cleanCols(fv.cols), flip: !!fv.flip, dateOrder: ['MDY', 'DMY', 'YMD'].includes(fv.dateOrder) ? fv.dateOrder : undefined }; }
    const st = obj(src.settings);
    out.settings = Object.assign(out.settings, { opening: isFinite(+st.opening) && st.opening !== '' ? String(+st.opening) : '', from: /^\d{4}-\d{2}$/.test(st.from) ? st.from : '', to: /^\d{4}-\d{2}$/.test(st.to) ? st.to : '', bizName: str(st.bizName, 80), ownNotes: str(st.ownNotes, 2000), currency: C.CURRENCIES.includes(st.currency) ? st.currency : 'USD', plCols: ['month', 'quarter', 'year'].includes(st.plCols) ? st.plCols : 'month', accounts: Array.isArray(st.accounts) ? st.accounts.filter(a => typeof a === 'string').map(a => a.slice(0, 60)) : null });
    return out;
  }

  /* ---------------- Pipeline ---------------- */
  function rebuild() {
    let all = [];
    for (const f of state.files) {
      const sig = JSON.stringify([f.account, f.cols || null, f.flip, f.dateOrder, f.headerRow, state.customCats.length]);
      if (f._cache && f._cache.sig === sig) {
        const merged = B.mergeTxns(all, f._cache.txns.map(t => Object.assign({}, t, { category: null, rule: null, manual: false })));
        f._info.dupes = merged.dupes; all = merged.txns; continue;
      }
      const fmt = B.sniffFormat(f.text);
      if (fmt !== 'csv') {
        const res = fmt === 'ofx' ? B.parseOFX(f.text, { source: f.name, account: f.account }) : B.parseQIF(f.text, { source: f.name, account: f.account });
        if (f.flip) for (const t of res.txns) t.amount = -t.amount;
        f._info = { kind: res.kind, rows: res.txns.length, txns: res.txns.length, skipped: 0, headers: null, cols: null, fmt, accounts: new Set(res.txns.map(t => t.account)).size };
        f._cache = { sig, txns: res.txns };
        const merged = B.mergeTxns(all, res.txns); f._info.dupes = merged.dupes; all = merged.txns;
        continue;
      }
      const rows = C.parseCSV(f.text);
      const det = B.detectMapping(rows, f.name);
      const mapping = Object.assign({}, det, f.cols ? { cols: Object.assign({}, det.cols, f.cols) } : {});
      if (f.flip != null) mapping.flip = f.flip; else f.flip = det.flip;
      if (f.dateOrder) mapping.dateOrder = f.dateOrder; else f.dateOrder = det.dateOrder;
      if (f.headerRow != null) mapping.headerRow = f.headerRow;
      const res = B.normalize(rows, mapping, { source: f.name, account: f.account, categories: categories() });
      f._info = { kind: det.kind, rows: rows.length, txns: res.txns.length, skipped: res.skipped - res.issues.filter(x => /^Left out/.test(x.msg)).length - (res.twice || 0), twice: res.twice || 0, dead: res.issues.filter(x => /^Left out/.test(x.msg)).length, fees: res.txns.filter(t => / fee · /.test(t.desc) && t.hint === 'Processing fee').length, headers: mapping.headerRow >= 0 ? rows[mapping.headerRow] : det.headers, cols: mapping.cols, qb: det.qb, balance: det.qb ? null : B.balanceCheck(rows, mapping) };
      f._info.accounts = new Set(res.txns.map(t => t.account)).size;
      f._cache = { sig: JSON.stringify([f.account, f.cols || null, f.flip, f.dateOrder, f.headerRow, state.customCats.length]), txns: res.txns };
      const merged = B.mergeTxns(all, res.txns);
      f._info.dupes = merged.dupes;
      all = merged.txns;
    }
    for (const t of all) if (state.overrides[t.id]) { t.category = state.overrides[t.id]; t.manual = true; }
    B.categorize(all, allRules(), categories());
    // splits, like hand-picked categories and notes, are kept even when a file setting changes the ids for a while:
    // switching the setting back brings them back
    txns = B.applySplits(all, state.splits);
    computeReport();
    trackUndo();
    renderAll();
    save();
  }
  /* ---------------- undo: categories, rules, splits, budgets and notes (not files or view settings) ---------------- */
  const UNDO_KEYS = ['rules', 'disabledBuiltIns', 'customCats', 'overrides', 'splits', 'budgets', 'notes'];
  let undoStack = [], lastLight = null, undoing = false;
  function lightState() { const o = {}; for (const k of UNDO_KEYS) o[k] = state[k]; return JSON.stringify(o); }
  function trackUndo() {
    const cur = lightState();
    if (lastLight !== null && cur !== lastLight && !undoing) { undoStack.push(lastLight); if (undoStack.length > 30) undoStack.shift(); }
    lastLight = cur;
    const b = $('#btnUndo'); if (b) b.disabled = !undoStack.length;
  }
  function resetUndo() { undoStack = []; lastLight = null; onlyIds = null; drillNote = false; }
  function undo() {
    if (!undoStack.length) return;
    const prev = JSON.parse(undoStack.pop());
    for (const k of UNDO_KEYS) state[k] = prev[k];
    undoing = true; try { rebuild(); } finally { undoing = false; }
    lastLight = lightState();
    $('#btnUndo').disabled = !undoStack.length;
    toast('Undid the last change.');
  }
  function selectedAccounts() {
    const accts = [...new Set(txns.map(t => t.account))];
    if (!state.settings.accounts) return new Set(accts);
    const s = new Set(state.settings.accounts.filter(a => accts.includes(a)));
    return s.size ? s : new Set(accts);
  }
  function computeReport() {
    if (!txns.length) { report = null; return; }
    const months = [...new Set(txns.map(t => C.monthKey(t.date)))].sort();
    let from = state.settings.from, to = state.settings.to;
    if (!from || from < months[0] || from > months[months.length - 1]) from = months.length > 12 ? C.shiftMonth(months[months.length - 1], -11) : months[0];
    if (!to || to > months[months.length - 1] || to < from) to = months[months.length - 1];
    const opts = { from, to, accounts: selectedAccounts(), opening: state.settings.opening, today: C.localToday() };
    report = B.buildReport(txns, categories(), opts);
    prior = report ? B.priorReport(txns, categories(), report, opts) : null;
    payees = report ? B.topPayees(txns, categories(), { from: report.from, to: report.to, accounts: opts.accounts }, 10) : [];
    // payroll and loan or tax payments repeat too, but they're not the charges an owner reviews for savings
    const skip = new Set(categories().filter(c => c.group === 'financing' || c.group === 'investing' || /^(Payroll|Interest expense)/.test(c.name)).map(c => c.name));
    recurring = report ? B.recurringCharges(txns, { from: report.from, to: report.to, accounts: opts.accounts, exclude: skip }) : [];
  }
  let payees = [], recurring = [];
  const titleCase = s => s.replace(/\b[a-z]/g, ch => ch.toUpperCase());
  let prior = null;
  function vsPrior(cur, prev, betterUp) {
    if (!prior || prev == null || Math.abs(prev) < 0.5) return '';
    const ch = (cur - prev) / Math.abs(prev);
    const good = betterUp ? ch >= 0 : ch <= 0;
    return `<span class="${good ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${C.fmtPct(Math.abs(ch), 0)}</span> vs prior ${prior.months.length === 12 ? 'year' : 'period'}`;
  }

  /* ---------------- Import ---------------- */
  async function addFiles(fileList) {
    let added = 0;
    for (const file of fileList) {
      if (file.size > 25 * 1024 * 1024) { toast(file.name + ' is over 25 MB; split it into smaller date ranges.'); continue; }
      if (/\.pdf$/i.test(file.name)) { toast(file.name + ' is a PDF. Turn it into a spreadsheet with the Statement Converter first; there is a link on this page.'); continue; }
      let text;
      if (/\.xls[xm]$/i.test(file.name)) {
        try { text = C.rowsToPlainCSV(await C.readXLSX(await C.readFileBuffer(file))); }
        catch (e) { toast(file.name + " couldn't be read as an Excel file. Save it as CSV and try again."); continue; }
      } else if (/\.xls$/i.test(file.name)) {
        text = C.legacyXlsToCSV(await C.readFileBuffer(file));
        if (!text) { toast(file.name + ' is an older Excel file. Save it as CSV or .xlsx first, or download the CSV version from your bank.'); continue; }
      } else text = await C.readFileText(file);
      const fmt = B.sniffFormat(text);
      if (fmt === 'csv' && !C.parseCSV(text).length) { toast(file.name + " doesn't look like a CSV."); continue; }
      const base = file.name.replace(/\.(csv|txt|tsv|ofx|qfx|qbo|qif|xlsx|xlsm|xls)$/i, '').replace(/[_\-]+/g, ' ').trim();
      const nf = { id: C.uid(), name: file.name, account: uniqueAccount(base || 'Account'), text };
      const known = state.formats[headerSig(text)];
      if (known) { if (known.cols) nf.cols = Object.assign({}, known.cols); nf.flip = known.flip; nf.dateOrder = known.dateOrder; nf.reused = true; }
      state.files.push(nf);
      added++;
    }
    if (added) { rebuild(); toast(`Added ${added} file${added > 1 ? 's' : ''}.`); if (txns.length) showTab(state.files.length === added ? 'pl' : 'import'); }
  }
  function headerSig(text) {
    if (B.sniffFormat(text) !== 'csv') return null;
    const rows = C.parseCSV(text.slice(0, 4000));
    const h = B.findHeaderRow(rows);
    return h >= 0 && rows[h] ? rows[h].map(C.normHeader).join('|') : null;
  }
  function rememberFormat(f) {
    const sig = headerSig(f.text); if (!sig) return;
    state.formats[sig] = { cols: f.cols || null, flip: f.flip, dateOrder: f.dateOrder };
  }
  function uniqueAccount(name) {
    let n = name, i = 2;
    while (state.files.some(f => f.account === n)) n = name + ' ' + i++;
    return n;
  }
  function loadSample() {
    // the made-up year is last year, so the demo is a full year in the past; from Dec 20 it's this year
    const s = S.build(sampleYear());
    state = freshState(); resetUndo();
    state.files = s.files.map(f => ({ id: C.uid(), name: f.name, account: f.account, text: f.text }));
    state.rules = s.rules.map(r => Object.assign({}, r));
    state.settings.opening = String(s.opening);
    state.settings.bizName = 'Harbor Bean Coffee Roasters (sample)';
    rebuild();
    showTab('pl');
    toast('Loaded a made-up year for a small coffee roaster: a checking account and a credit card.');
  }

  function renderFiles() {
    const box = $('#fileList');
    if (!state.files.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<h3>Imported files</h3>' + state.files.map(f => {
      const i = f._info || {};
      const colSel = (key, label) => {
        const opts = ['<option value="-1">(none)</option>'].concat((i.headers || []).map((h, k) => `<option value="${k}" ${i.cols && i.cols[key] === k ? 'selected' : ''}>${esc(h || 'Column ' + (k + 1))}</option>`));
        return `<label>${label} <select data-f="${f.id}" data-col="${key}">${opts.join('')}</select></label>`;
      };
      return `<div class="file-card" data-id="${f.id}">
        <div class="file-head">
          <div><strong>${esc(f.name)}</strong> <span class="muted small">${esc(i.kind || '')}${f.reused ? ' · using the column settings you chose for this bank last time' : ''}</span></div>
          <button class="btn small danger" data-remove="${f.id}" type="button">Remove</button>
        </div>
        <div class="file-meta">
          <label>Account name <input data-acct="${f.id}" value="${esc(f.account)}"></label>
          <span>${i.txns || 0} transactions${i.accounts > 1 ? ` in ${i.accounts} accounts` : ''}${i.dupes ? `, ${i.dupes} duplicates of another file skipped` : ''}${i.twice ? `, ${i.twice} listed under two accounts and counted once` : ''}${i.fees ? ` (${i.fees} of them fees split out of the payments)` : ''}${i.dead ? `, ${i.dead} pending, failed or other-currency payment${i.dead > 1 ? 's' : ''} left out` : ''}${i.skipped ? `, ${i.skipped} non-transaction rows ignored` : ''}</span>
        </div>
        ${i.balance ? `<p class="small ${i.balance.breaks.length ? 'warn-text' : 'ok-text'}">${i.balance.breaks.length ? `The file's running balance doesn't follow the amounts in ${i.balance.breaks.length} place${i.balance.breaks.length > 1 ? 's' : ''}, first between ${i.balance.breaks[0].after} and ${i.balance.breaks[0].before} (off by ${money(Math.abs(i.balance.breaks[0].diff))}). A transaction may be missing or listed twice there.` : `Running balance checked: it follows the amounts every day from ${i.balance.first} to ${i.balance.last}, closing at ${money(i.balance.closing)}.`}</p>` : ''}
        ${i.fmt ? `<details><summary>Signs</summary><div class="file-cols"><label>Amount sign <select data-flip="${f.id}"><option value="0" ${!f.flip ? 'selected' : ''}>as in the file (usual)</option><option value="1" ${f.flip ? 'selected' : ''}>reversed</option></select></label></div></details>` : `<details><summary>Columns, signs and dates</summary>
          <div class="file-cols">
            ${colSel('date', 'Date')}${colSel('desc', 'Description')}${colSel('memo', 'Memo')}
            ${colSel('amount', 'Amount')}${colSel('debit', 'Money out')}${colSel('credit', 'Money in')}${colSel('category', 'Category or account')}${i.cols && i.cols.fee >= 0 || (f.cols && f.cols.fee != null) ? colSel('fee', 'Fee (split out)') : ''}
            <label>Amount sign <select data-flip="${f.id}"><option value="0" ${!f.flip ? 'selected' : ''}>positive = money in</option><option value="1" ${f.flip ? 'selected' : ''}>positive = money out (most credit cards)</option></select></label>
            <label>Dates <select data-order="${f.id}"><option value="MDY" ${f.dateOrder !== 'DMY' ? 'selected' : ''}>month/day/year</option><option value="DMY" ${f.dateOrder === 'DMY' ? 'selected' : ''}>day/month/year</option></select></label>
          </div>
          <p class="muted small">If you pick an Amount column, Money out and Money in are ignored.</p>
        </details>`}
      </div>`;
    }).join('');
    box.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
      const f = state.files.find(x => x.id === b.dataset.remove);
      if (!confirm(`Remove ${f.name}?`)) return;
      state.files = state.files.filter(x => x !== f); rebuild();
    });
    box.querySelectorAll('[data-acct]').forEach(inp => inp.onchange = () => {
      const f = state.files.find(x => x.id === inp.dataset.acct);
      const old = f.account, want = inp.value.trim() || old;
      f.account = want;
      if (state.settings.accounts) state.settings.accounts = state.settings.accounts.map(a => a === old ? f.account : a);
      for (const r of state.rules) if (r.account === old) r.account = f.account; // rules limited to this account follow the new name
      rebuild();
    });
    box.querySelectorAll('[data-col]').forEach(sel => sel.onchange = () => {
      const f = state.files.find(x => x.id === sel.dataset.f);
      f.cols = Object.assign({}, f.cols || {}, { [sel.dataset.col]: Number(sel.value) });
      if (sel.dataset.col === 'amount' && Number(sel.value) >= 0) { f.cols.debit = -1; f.cols.credit = -1; }
      rememberFormat(f); rebuild();
    });
    box.querySelectorAll('[data-flip]').forEach(sel => sel.onchange = () => { const f = state.files.find(x => x.id === sel.dataset.flip); f.flip = sel.value === '1'; rememberFormat(f); rebuild(); });
    box.querySelectorAll('[data-order]').forEach(sel => sel.onchange = () => { const f = state.files.find(x => x.id === sel.dataset.order); f.dateOrder = sel.value; rememberFormat(f); rebuild(); });
  }

  /* ---------------- Transactions ---------------- */
  function catOptions(sel, withAll) {
    const groups = {};
    for (const c of categories()) (groups[c.group] = groups[c.group] || []).push(c.name);
    let h = withAll ? `<option value="">${withAll}</option>` : '';
    for (const g of Object.keys(groups)) h += `<optgroup label="${esc(B.GROUP_LABELS[g] || g)}">` + groups[g].map(n => `<option ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('') + '</optgroup>';
    return h;
  }
  let onlyIds = null; // set when a check's Show link narrows the list to its transactions
  let drillNote = false; // ...or when a figure on the P&L was clicked
  function filteredTxns() {
    const q = $('#fSearch').value.trim().toLowerCase();
    const cat = $('#fCat').value, acct = $('#fAcct').value, mon = $('#fMonth').value, unc = $('#fUncat').checked;
    const amt = C.amountQuery(q); // ">500", "12.99", "100-250"
    return txns.filter(t => (!q || (amt ? amt(t.amount) : (t.desc + ' ' + t.memo + ' ' + noteOf(t)).toLowerCase().includes(q)))
      && (!cat || t.category === cat) && (!acct || t.account === acct) && (!mon || t.date.startsWith(mon))
      && (!unc || /^Uncategorized/.test(t.category)) && (!onlyIds || onlyIds.has(t.id) || onlyIds.has(t.parentId)));
  }
  function renderTxFilters() {
    const keep = { cat: $('#fCat').value, acct: $('#fAcct').value, mon: $('#fMonth').value };
    $('#fCat').innerHTML = catOptions(keep.cat, 'All categories');
    const accts = [...new Set(txns.map(t => t.account))];
    $('#fAcct').innerHTML = '<option value="">All accounts</option>' + accts.map(a => `<option ${a === keep.acct ? 'selected' : ''}>${esc(a)}</option>`).join('');
    const months = [...new Set(txns.map(t => C.monthKey(t.date)))].sort();
    $('#fMonth').innerHTML = '<option value="">All months</option>' + months.map(m => `<option value="${m}" ${m === keep.mon ? 'selected' : ''}>${C.monthLabel(m, true)}</option>`).join('');
    $('#bulkCat').innerHTML = catOptions('');
  }
  const noteOf = t => state.notes[t.parentId || t.id] || '';
  function renderTxns() {
    const list = filteredTxns();
    const shown = list.slice(0, txLimit);
    const sum = list.reduce((s, t) => s + t.amount, 0);
    $('#txSummary').innerHTML = txns.length ? `${list.length} of ${txns.length} transactions · net ${esc(money(sum))}${onlyIds ? ` · ${drillNote ? 'only the ones behind the figure you clicked' : 'only the ones a check pointed to'} · <a href="#" id="clearOnly">show all</a>` : ''}` : 'No transactions yet. Import a file or try the sample data.';
    const co = $('#clearOnly'); if (co) co.onclick = e => { e.preventDefault(); onlyIds = null; renderTxns(); };
    const unc = txns.filter(t => /^Uncategorized/.test(t.category)).length;
    const pill = $('#pillUncat'); pill.hidden = !unc; pill.textContent = unc + ' to sort';
    const ruleName = t => t.manual ? 'set by hand' : t.rule === 'hint' ? 'from file' : t.rule ? (String(t.rule).startsWith('d') ? 'built-in rule' : 'your rule') : '';
    $('#txTable').innerHTML = `<thead><tr><th class="ck"><input type="checkbox" id="ckAll" aria-label="Select all shown"></th><th>Date</th><th>Description</th><th class="hide-sm">Account</th><th class="num">Amount</th><th>Category</th><th></th></tr></thead><tbody>` +
      shown.map(t => `<tr data-id="${t.id}" class="${/^Uncategorized/.test(t.category) ? 'unc' : ''}">
        <td class="ck"><input type="checkbox" data-sel="${t.id}" ${selected.has(t.id) ? 'checked' : ''} aria-label="Select"></td>
        <td class="nowrap">${t.date}</td>
        <td class="desc">${esc(t.desc)}${t.memo ? `<div class="muted small">${esc(t.memo)}</div>` : ''}${noteOf(t) ? `<div class="small note">Note: ${esc(noteOf(t))}</div>` : ''}</td>
        <td class="hide-sm small">${esc(t.account)}</td>
        <td class="num ${t.amount < 0 ? 'neg' : 'pos'}">${money(t.amount)}</td>
        <td>${t.parentId ? `${esc(t.category)}<div class="muted tiny">part ${t.splitPart} of ${t.splitOf}</div>` : `<select data-cat="${t.id}" aria-label="Category">${catOptions(t.category)}</select><div class="muted tiny">${ruleName(t)}</div>`}</td>
        <td class="nowrap">${t.parentId ? `<button class="btn small" data-split="${t.parentId}" type="button">Edit split</button>` : `<button class="btn small" data-mkrule="${t.id}" type="button" title="Make a rule from this transaction">Rule</button> <button class="btn small" data-split="${t.id}" type="button" title="Split across categories">Split</button>`} <button class="btn small" data-note="${t.parentId || t.id}" type="button" title="Add a note for yourself or your accountant">Note</button></td>
      </tr>`).join('') + '</tbody>';
    $('#btnMore').hidden = list.length <= txLimit;
    renderQuick();
    $('#txTable').querySelectorAll('[data-cat]').forEach(sel => sel.onchange = () => {
      state.overrides[sel.dataset.cat] = sel.value; rebuild();
      const t = txns.find(x => x.id === sel.dataset.cat);
      const similar = t && txns.filter(x => x !== t && !x.manual && B.suggestRuleText(x.desc) === B.suggestRuleText(t.desc) && x.category !== sel.value).length;
      if (similar) toast(`${similar} similar transaction${similar > 1 ? 's' : ''} still in another category. Use Rule to sort them all.`);
    });
    $('#txTable').querySelectorAll('[data-mkrule]').forEach(b => b.onclick = () => {
      const t = txns.find(x => x.id === b.dataset.mkrule);
      openRuleDialog({ op: 'contains', value: B.suggestRuleText(t.desc), sign: t.amount < 0 ? 'out' : 'in', category: /^Uncategorized/.test(t.category) ? '' : t.category });
    });
    $('#txTable').querySelectorAll('[data-split]').forEach(b => b.onclick = () => openSplit(b.dataset.split));
    $('#txTable').querySelectorAll('[data-note]').forEach(b => b.onclick = () => {
      const id = b.dataset.note, cur = state.notes[id] || '';
      const v = prompt('Note for this transaction (blank to remove):', cur);
      if (v == null) return;
      if (v.trim()) state.notes[id] = v.trim().slice(0, 300); else delete state.notes[id];
      save(); trackUndo(); renderTxns();
    });
    $('#txTable').querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? selected.add(c.dataset.sel) : selected.delete(c.dataset.sel); renderBulk(); });
    const all = $('#ckAll');
    all.onchange = () => { shown.forEach(t => all.checked ? selected.add(t.id) : selected.delete(t.id)); renderTxns(); renderBulk(); };
    renderBulk();
  }
  function renderQuick() {
    const groups = B.uncategorizedGroups(txns, 6);
    $('#quick').hidden = !groups.length;
    $('#quickList').innerHTML = groups.map((g, i) => `<div class="quick-row">
      <div><strong>${esc(g.text)}</strong> <span class="muted small">${g.count} transaction${g.count > 1 ? 's' : ''} · ${money(g.total)} · e.g. ${esc(g.example)}</span></div>
      <div class="nowrap"><select data-qcat="${i}" aria-label="Category for ${esc(g.text)}"><option value="">Choose a category</option>${catOptions('')}</select>
      <button class="btn small primary" type="button" data-qgo="${i}">Make rule</button></div></div>`).join('');
    $('#quickList').querySelectorAll('[data-qgo]').forEach(b => b.onclick = () => {
      const g = groups[+b.dataset.qgo]; const cat = $(`[data-qcat="${b.dataset.qgo}"]`).value;
      if (!cat) { toast('Choose a category first.'); return; }
      const r = { id: 'u' + C.uid(), op: 'contains', value: g.text, sign: g.sign, category: cat };
      state.rules.unshift(r); rebuild();
      toast(`Rule made: "${g.text}" → ${cat}. It sorted ${txns.filter(t => t.rule === r.id).length} transactions.`);
    });
  }
  function renderBulk() {
    const ids = [...selected].filter(id => txns.some(t => t.id === id));
    $('#bulk').hidden = !ids.length;
    $('#bulkCount').textContent = ids.length + ' selected';
  }

  function originalTxn(id) {
    const parts = txns.filter(t => t.parentId === id);
    if (parts.length) { const t = Object.assign({}, parts[0]); t.id = id; t.amount = C.round2(parts.reduce((s, p) => s + p.amount, 0)); t.category = parts[0].category; return t; }
    return txns.find(t => t.id === id);
  }
  function openSplit(id) {
    const t = originalTxn(id); if (!t) return;
    const parts = (state.splits[id] || [{ category: /^Uncategorized/.test(t.category) ? 'Office supplies' : t.category, amount: t.amount }, { category: 'Cost of goods sold', amount: 0 }]).map(p => Object.assign({}, p));
    const dlg = $('#splitDialog');
    const draw = () => {
      const used = C.round2(parts.slice(0, -1).reduce((s, p) => s + (Number(p.amount) || 0), 0));
      const last = C.round2(t.amount - used);
      $('#splitHead').textContent = `${t.date} · ${t.desc} · ${money(t.amount)}`;
      $('#splitRows').innerHTML = parts.map((p, k) => `<div class="split-row"><select data-k="${k}" data-f="category" aria-label="Category">${catOptions(p.category)}</select>
        ${k === parts.length - 1 ? `<span class="split-rest" title="The last part is whatever is left">${money(last)}</span>` : `<input type="number" step="0.01" data-k="${k}" data-f="amount" value="${(+p.amount || 0).toFixed(2)}" aria-label="Amount">`}
        ${parts.length > 2 ? `<button type="button" class="btn small danger" data-rm="${k}" aria-label="Remove part">×</button>` : ''}</div>`).join('');
      $('#splitNote').textContent = Math.sign(last) !== Math.sign(t.amount) && Math.abs(last) > 0.004 ? 'The parts add up to more than the transaction; the last part would flip sign.' : 'Enter amounts with the same sign as the transaction (negative for money out). The last part takes whatever is left.';
      dlg.querySelectorAll('[data-f]').forEach(el => el.oninput = () => { parts[+el.dataset.k][el.dataset.f] = el.dataset.f === 'amount' ? Number(el.value) : el.value; if (el.dataset.f === 'amount') { const u = C.round2(parts.slice(0, -1).reduce((s, p) => s + (Number(p.amount) || 0), 0)); dlg.querySelector('.split-rest').textContent = money(C.round2(t.amount - u)); } });
      dlg.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { parts.splice(+b.dataset.rm, 1); draw(); });
    };
    $('#splitAdd').onclick = () => { parts.splice(parts.length - 1, 0, { category: 'Office supplies', amount: 0 }); draw(); };
    $('#splitRemove').hidden = !state.splits[id];
    draw();
    dlg.showModal();
    $('#splitForm').onsubmit = e => {
      const v = e.submitter && e.submitter.value;
      if (v === 'unsplit') { delete state.splits[id]; rebuild(); toast('Split removed.'); return; }
      if (v !== 'ok') return;
      state.splits[id] = parts.map(p => ({ category: p.category, amount: C.round2(Number(p.amount) || 0) }));
      delete state.overrides[id];
      rebuild(); toast(`Split into ${parts.length} parts.`);
    };
  }

  /* ---------------- Rules ---------------- */
  function renderRules() {
    const rules = allRules();
    const counts = new Map();
    for (const t of txns) if (t.rule) counts.set(t.rule, (counts.get(t.rule) || 0) + 1);
    const opName = { contains: 'contains', starts: 'starts with', equals: 'is exactly', regex: 'matches' };
    const signName = { any: 'in or out', in: 'money in', out: 'money out' };
    $('#rulesTable').innerHTML = state.rules.length ? `<thead><tr><th>#</th><th>When the description</th><th>Money</th><th>Category</th><th class="num">Matches</th><th></th></tr></thead><tbody>` +
      state.rules.map((r, i) => `<tr>
        <td>${i + 1}</td><td>${opName[r.op] || r.op} <code>${esc(r.value)}</code>${ruleLimitText(r)}</td><td>${signName[r.sign] || 'in or out'}</td>
        <td>${esc(r.category)}</td><td class="num">${counts.get(r.id) || 0}${(() => {
          // matches that a rule higher up (or a hand-picked category) already took: a hint the rule is in the wrong place or not needed
          const won = counts.get(r.id) || 0, all = txns.filter(t => !t.parentId && B.ruleMatches(r, t)).length;
          return all > won ? `<div class="muted tiny" title="These match this rule too, but a rule above it or a category you picked came first">+${all - won} taken earlier</div>` : '';
        })()}</td>
        <td class="nowrap"><button class="btn small" data-up="${i}" ${i === 0 ? 'disabled' : ''} title="Move up" type="button">↑</button>
          <button class="btn small" data-edit="${i}" type="button">Edit</button>
          <button class="btn small danger" data-del="${i}" type="button">Delete</button></td></tr>`).join('') + '</tbody>'
      : '<tbody><tr><td class="muted">No rules of your own yet. Add one here, or press Rule next to a transaction.</td></tr></tbody>';
    $('#rulesTable').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { state.rules.splice(+b.dataset.del, 1); rebuild(); });
    $('#rulesTable').querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; const r = state.rules.splice(i, 1)[0]; state.rules.splice(i - 1, 0, r); rebuild(); });
    $('#rulesTable').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openRuleDialog(state.rules[+b.dataset.edit], +b.dataset.edit));
    const built = rules.filter(r => r.builtIn);
    $('#builtInCount').textContent = built.length;
    $('#builtInList').innerHTML = built.map(r => `<label class="chk"><input type="checkbox" data-bi="${r.id}" ${r.disabled ? '' : 'checked'}> <code>${esc(r.value)}</code> → ${esc(r.category)} <span class="muted tiny">${counts.get(r.id) || ''}</span></label>`).join('');
    $('#builtInList').querySelectorAll('[data-bi]').forEach(c => c.onchange = () => {
      const id = c.dataset.bi; state.disabledBuiltIns = state.disabledBuiltIns.filter(x => x !== id); if (!c.checked) state.disabledBuiltIns.push(id); rebuild();
    });
    $('#newCatGroup').innerHTML = Object.keys(B.GROUP_LABELS).filter(g => !g.startsWith('uncat')).map(g => `<option value="${g}">${esc(B.GROUP_LABELS[g])}</option>`).join('');
    $('#catList').innerHTML = state.customCats.length ? state.customCats.map((c, i) => `<span class="chip">${esc(c.name)} <small>${esc(B.GROUP_LABELS[c.group])}</small> <button data-delcat="${i}" aria-label="Delete ${esc(c.name)}" type="button">×</button></span>`).join('') : '<span class="muted small">No custom categories.</span>';
    $('#catList').querySelectorAll('[data-delcat]').forEach(b => b.onclick = () => {
      const c = state.customCats[+b.dataset.delcat];
      state.customCats.splice(+b.dataset.delcat, 1);
      state.rules = state.rules.filter(r => r.category !== c.name);
      for (const k in state.overrides) if (state.overrides[k] === c.name) delete state.overrides[k];
      rebuild();
    });
  }
  function ruleLimitText(r) {
    const m = v => money(v, { decimals: v % 1 ? 2 : 0 });
    const amt = r.min != null && r.max != null ? (r.min === r.max ? `, amount ${m(r.min)}` : `, amount ${m(r.min)} to ${m(r.max)}`) : r.min != null ? `, amount ${m(r.min)} or more` : r.max != null ? `, amount up to ${m(r.max)}` : '';
    return amt || r.account ? `<br><span class="muted tiny">${esc(amt.slice(2))}${amt && r.account ? ' · ' : ''}${r.account ? 'only ' + esc(r.account) : ''}</span>` : '';
  }
  let editingRule = null;
  function openRuleDialog(rule, index) {
    editingRule = index == null ? null : index;
    $('#ruleDialogTitle').textContent = index == null ? 'New rule' : 'Edit rule';
    $('#rOp').value = rule && rule.op || 'contains';
    $('#rValue').value = rule && rule.value || '';
    $('#rSign').value = rule && rule.sign || 'any';
    $('#rCat').innerHTML = catOptions(rule && rule.category || 'Office supplies');
    $('#rMin').value = rule && rule.min != null ? rule.min : '';
    $('#rMax').value = rule && rule.max != null ? rule.max : '';
    const accts = [...new Set(txns.map(t => t.account))];
    $('#rAcct').innerHTML = '<option value="">any account</option>' + accts.concat(rule && rule.account && !accts.includes(rule.account) ? [rule.account] : []).map(a => `<option ${rule && rule.account === a ? 'selected' : ''}>${esc(a)}</option>`).join('');
    $('#rMore').open = !!(rule && (rule.min != null || rule.max != null || rule.account));
    previewRule();
    $('#ruleDialog').showModal();
    $('#rValue').focus();
  }
  // the optional amount range and account of the rule dialog, left out when blank
  function ruleLimits() {
    const o = {};
    const mn = $('#rMin').value, mx = $('#rMax').value, ac = $('#rAcct').value;
    if (mn !== '' && isFinite(+mn)) o.min = Math.abs(+mn);
    if (mx !== '' && isFinite(+mx)) o.max = Math.abs(+mx);
    if (o.min != null && o.max != null && o.min > o.max) { const t = o.min; o.min = o.max; o.max = t; }
    if (ac) o.account = ac;
    return o;
  }
  function previewRule() {
    const r = Object.assign({ op: $('#rOp').value, value: $('#rValue').value, sign: $('#rSign').value }, ruleLimits());
    if (!r.value) { $('#rPreview').textContent = ''; return; }
    const m = txns.filter(t => B.ruleMatches(r, t));
    $('#rPreview').textContent = `Matches ${m.length} transaction${m.length === 1 ? '' : 's'}` + (m.length ? ', e.g. ' + m.slice(0, 3).map(t => t.desc).join('; ') : '.');
  }

  /* ---------------- P&L ---------------- */
  function renderPeriod() {
    const months = [...new Set(txns.map(t => C.monthKey(t.date)))].sort();
    const opt = (sel) => months.map(m => `<option value="${m}" ${m === sel ? 'selected' : ''}>${C.monthLabel(m, true)}</option>`).join('');
    $('#plCols').value = state.settings.plCols || 'month';
    $('#pFrom').innerHTML = opt(report ? report.from : '');
    $('#pTo').innerHTML = opt(report ? report.to : '');
    const accts = [...new Set(txns.map(t => t.account))];
    const sel = selectedAccounts();
    $('#acctBoxes').innerHTML = accts.length > 1 ? accts.map(a => `<label class="chk"><input type="checkbox" data-acc="${esc(a)}" ${sel.has(a) ? 'checked' : ''}> ${esc(a)}</label>`).join('') : '';
    $('#acctBoxes').querySelectorAll('[data-acc]').forEach(c => c.onchange = () => {
      const on = $$('#acctBoxes [data-acc]').filter(x => x.checked).map(x => x.dataset.acc);
      state.settings.accounts = on.length ? on : null; computeReport(); renderReports(); save();
    });
    if (accts.length > 1) $('#acctBoxes').insertAdjacentHTML('afterbegin', '<span class="muted small">Accounts:</span>');
  }
  function kpi(label, value, sub, cls) { return `<div class="kpi ${cls || ''}"><div class="kpi-l">${label}</div><div class="kpi-v">${value}</div>${sub ? `<div class="kpi-s">${sub}</div>` : ''}</div>`; }
  function renderPL() {
    if (!report) { $('#kpis').innerHTML = emptyMsg(); $('#plTable').innerHTML = ''; $('#chMonthly').innerHTML = ''; $('#chExpenses').innerHTML = ''; return; }
    const T = report.totals;
    const PT = prior ? prior.totals : {};
    $('#kpis').innerHTML = kpi('Income', money(T.income, { decimals: 0 }), vsPrior(T.income, PT.income, true)) +
      kpi('Gross profit', money(T.gross, { decimals: 0 }), C.fmtPct(report.margins.gross) + ' margin') +
      kpi('Operating expenses', money(T.expense, { decimals: 0 }), vsPrior(T.expense, PT.expense, false)) +
      kpi('Net income', money(T.net, { decimals: 0 }), C.fmtPct(report.margins.net) + ' margin' + (prior ? '<br>' + vsPrior(T.net, PT.net, true) : ''), T.net >= 0 ? 'good' : 'bad') +
      (report.uncategorizedCount ? kpi('To sort', report.uncategorizedCount, '<a href="#" id="goUncat">uncategorized</a>', 'warn') : '');
    const g = $('#goUncat'); if (g) g.onclick = e => { e.preventDefault(); $('#fUncat').checked = true; showTab('txns'); };
    const labels = report.months.map(m => C.monthLabel(m, report.months.length > 12 || report.from.slice(0, 4) !== report.to.slice(0, 4)));
    C.barChart($('#chMonthly'), {
      labels, aria: 'Monthly income, expenses and net income',
      bars: [{ name: 'Income', values: report.lines.totalIncome, cls: 'c-in' }, { name: 'Costs and expenses', values: report.months.map((_, i) => report.lines.totalCogs[i] + report.lines.totalExpense[i] - Math.min(0, report.lines.otherNet[i])), cls: 'c-out' }],
      line: { name: 'Net income', values: report.lines.netIncome, cls: 'c-net' },
      tipTitle: i => C.monthLabel(report.months[i], true)
    });
    const S = report.sections;
    const exp = S.cogs.concat(S.expense, S.otherOut, S.uncatOut).map(r => ({ label: r.name, value: -r.total, cls: r.group === 'cogs' ? 'c-cogs' : r.group.startsWith('uncat') ? 'c-unc' : 'c-out' }))
      .filter(x => Math.abs(x.value) >= 0.5).sort((a, b) => b.value - a.value);
    C.hbarChart($('#chExpenses'), exp.slice(0, 12));
    // the five biggest cost lines stacked by month, the rest together, so a creeping cost shows up
    const costRows = S.cogs.concat(S.expense, S.uncatOut).filter(r => r.total < 0).sort((a, b) => a.total - b.total);
    $('#costsCard').hidden = report.months.length < 2 || !costRows.length;
    if (!$('#costsCard').hidden) {
      const top = costRows.slice(0, 5), rest = costRows.slice(5);
      const COL = ['c-a', 'c-b', 'c-c', 'c-d', 'c-e', 'c-f'];
      const bars = top.map((r, i) => ({ name: r.name, values: r.values.map(v => -v), cls: COL[i] }));
      if (rest.length) bars.push({ name: `Everything else (${rest.length})`, values: report.months.map((_, i) => -rest.reduce((a, r) => a + r.values[i], 0)), cls: COL[5] });
      C.barChart($('#chCosts'), { labels, stacked: true, bars, aria: 'The biggest cost lines stacked month by month', tipTitle: i => C.monthLabel(report.months[i], true) });
    }
    // table
    const M = report.months;
    const PR = prior;
    const BU = state.budgets || {};
    const hasBudget = Object.keys(BU).some(k => +BU[k] > 0);
    const nM = M.length;
    // a small line of the monthly amounts beside each line, when there are enough months to show a shape
    const SP = nM >= 3;
    const budCells = (name, tot, isIncome) => {
      if (!hasBudget) return '';
      const b = +BU[name] > 0 ? C.round2(+BU[name] * nM) : null;
      if (b == null) return '<td class="num muted">–</td><td class="num muted">–</td>';
      const diff = C.round2(tot - b); const good = isIncome ? diff >= 0 : diff <= 0;
      return `<td class="num">${money(b, { decimals: 0 })}</td><td class="num ${good ? 'pos' : 'neg'}">${diff >= 0 ? '+' : ''}${money(diff, { decimals: 0 })}</td>`;
    };
    // columns: one per month, or months added up by quarter or year
    const by = state.settings.plCols || 'month';
    const G = B.columnGroups(M, by).map(g => Object.assign(g, { m: by === 'month' ? M[g.idx[0]] : '' }));
    const agg = vals => G.map(g => C.round2(g.idx.reduce((a, i) => a + vals[i], 0)));
    const head = `<thead><tr><th class="sticky">Line</th>${G.map(g => `<th class="num" ${g.idx.length > 1 ? `title="${C.monthLabel(M[g.idx[0]], true)} to ${C.monthLabel(M[g.idx[g.idx.length - 1]], true)}"` : ''}>${g.label}</th>`).join('')}<th class="num">Total</th><th class="num">% of income</th>${SP ? '<th class="spk">Trend</th>' : ''}${PR ? `<th class="num" title="${C.monthLabel(PR.from, true)} to ${C.monthLabel(PR.to, true)}">Prior ${PR.months.length === 12 ? 'year' : 'period'}${PR.partial ? '*' : ''}</th><th class="num">Change</th>` : ''}${hasBudget ? '<th class="num">Budget</th><th class="num">Difference</th>' : ''}</tr></thead>`;
    const inc = T.income || 0;
    const spark = vals => {
      if (!SP) return '';
      const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), span = hi - lo || 1, w = 64, h = 18;
      const pts = vals.map((v, i) => `${(i * w / (vals.length - 1)).toFixed(1)},${(h - 1 - (v - lo) / span * (h - 2)).toFixed(1)}`).join(' ');
      const zy = (h - 1 - (0 - lo) / span * (h - 2)).toFixed(1);
      return `<td class="spk" aria-hidden="true"><svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${lo < 0 ? `<line x1="0" x2="${w}" y1="${zy}" y2="${zy}" class="zero"/>` : ''}<polyline points="${pts}"/></svg></td>`;
    };
    const prCells = (cur, prev) => PR ? `<td class="num muted">${prev != null ? money(prev, { decimals: 0, parens: true }) : '–'}</td><td class="num muted">${prev != null && Math.abs(prev) >= 0.5 ? (cur >= prev ? '+' : '') + C.fmtPct((cur - prev) / Math.abs(prev), 0) : '–'}</td>` : '';
    const pct = v => inc ? C.fmtPct(v / inc) : '–';
    let body = '';
    const sec = (title) => { body += `<tr class="sec"><td class="sticky" colspan="${G.length + 3 + (SP ? 1 : 0) + (PR ? 2 : 0) + (hasBudget ? 2 : 0)}">${title}</td></tr>`; };
    const row = (r, flip) => {
      const vals = agg(flip ? r.values.map(v => -v) : r.values); const tot = flip ? -r.total : r.total;
      body += `<tr><td class="sticky ind">${esc(r.name)}</td>${vals.map((v, i) => `<td class="num cell" data-c="${esc(r.name)}" data-m="${G[i].m}" data-ms="${G[i].idx.map(k => M[k]).join(',')}">${v ? money(v, { decimals: 0, parens: true }) : '<span class="muted">–</span>'}</td>`).join('')}<td class="num cell b" data-c="${esc(r.name)}" data-ms="${M.join(',')}">${money(tot, { decimals: 0, parens: true })}</td><td class="num muted">${pct(tot)}</td>${spark(flip ? r.values.map(v => -v) : r.values)}${prCells(tot, PR ? (PR.byName[r.name] != null ? (flip ? -PR.byName[r.name] : PR.byName[r.name]) : 0) : null)}${budCells(r.name, r.group === 'other_expense' ? -tot : tot, !flip && ['income', 'other_income', 'uncat_in'].includes(r.group))}</tr>`;
    };
    const total = (label, vals, cls, pkey) => { const t = vals.reduce((s, x) => s + x, 0); body += `<tr class="${cls || 'tot'}"><td class="sticky">${label}</td>${agg(vals).map(v => `<td class="num">${money(v, { decimals: 0, parens: true })}</td>`).join('')}<td class="num">${money(t, { decimals: 0, parens: true })}</td><td class="num">${pct(t)}</td>${spark(vals)}${prCells(t, PR && pkey ? PR.totals[pkey] : null)}${hasBudget ? '<td></td><td></td>' : ''}</tr>`; };
    const L = report.lines;
    sec('Income'); S.income.concat(S.uncatIn).forEach(r => row(r)); total('Total income', L.totalIncome, null, 'income');
    if (S.cogs.length) { sec('Cost of sales'); S.cogs.forEach(r => row(r, true)); total('Total cost of sales', L.totalCogs, null, 'cogs'); total('Gross profit', L.grossProfit, 'key', 'gross'); }
    sec('Operating expenses'); S.expense.concat(S.uncatOut).forEach(r => row(r, true)); total('Total operating expenses', L.totalExpense, null, 'expense');
    total('Operating income', L.operatingIncome, 'key', 'operating');
    if (S.otherIn.length || S.otherOut.length) { sec('Other income and expenses'); S.otherIn.concat(S.otherOut).forEach(r => row(r)); total('Net other income', L.otherNet, null, 'other'); }
    total('Net income', L.netIncome, 'grand', 'net');
    $('#plTable').innerHTML = head + '<tbody>' + body + '</tbody>';
    wireCells($('#plTable'));
  }
  function wireCells(table) {
    table.querySelectorAll('.cell').forEach(td => {
      td.tabIndex = 0; td.setAttribute('role', 'button');
      td.onclick = () => drill(td.dataset.c, td.dataset.m, td.dataset.ms);
      td.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drill(td.dataset.c, td.dataset.m, td.dataset.ms); } };
    });
  }
  function renderBudgets() {
    if (!report) { $('#budgetCard').hidden = true; return; }
    $('#budgetCard').hidden = false;
    const S = report.sections;
    const lines = S.income.concat(S.cogs, S.expense, S.otherIn, S.otherOut);
    const n = report.months.length;
    $('#budgetList').innerHTML = lines.map(r => `<label><span>${esc(r.name)}</span><input type="number" min="0" step="1" inputmode="decimal" data-bud="${esc(r.name)}" value="${state.budgets[r.name] || ''}" placeholder="${Math.round(Math.abs(r.total) / n)}"></label>`).join('');
    $('#budgetList').querySelectorAll('[data-bud]').forEach(inp => inp.onchange = () => {
      const v = Math.abs(parseFloat(inp.value)); if (v > 0) state.budgets[inp.dataset.bud] = Math.round(v * 100) / 100; else delete state.budgets[inp.dataset.bud];
      save(); trackUndo(); renderPL();
    });
  }
  function drill(cat, month, months) {
    onlyIds = null; drillNote = false;
    $('#fSearch').value = ''; $('#fUncat').checked = false;
    renderTxFilters();
    $('#fCat').value = cat; $('#fMonth').value = month || ''; $('#fAcct').value = '';
    // a quarter, year or Total cell, or a report with some accounts unticked: list exactly what the clicked figure adds up
    const ms = months ? new Set(months.split(',').filter(Boolean)) : null, accts = selectedAccounts();
    if (cat && ms && (ms.size > 1 || accts)) {
      $('#fMonth').value = '';
      onlyIds = new Set(txns.filter(t => t.category === cat && ms.has(C.monthKey(t.date)) && (!accts || accts.has(t.account))).map(t => t.id));
      drillNote = true;
    }
    txLimit = 200; showTab('txns');
  }
  function emptyMsg() { return '<p class="empty">Import a file or press <strong>Try sample data</strong> to see a report.</p>'; }

  /* ---------------- Cash ---------------- */
  function renderCash() {
    $('#opening').value = state.settings.opening;
    if (!report) { $('#cashKpis').innerHTML = emptyMsg(); $('#cashTable').innerHTML = ''; $('#chCash').innerHTML = ''; $('#checks').innerHTML = ''; $('#acctCard').hidden = true; return; }
    const T = report.totals, L = report.lines, S = report.sections, M = report.months;
    $('#cashKpis').innerHTML = kpi('Opening balance', money(report.opening, { decimals: 0 })) + kpi('Net change in cash', money(T.netCash, { decimals: 0 }), '', T.netCash >= 0 ? 'good' : 'bad') +
      kpi('Ending balance', money(report.ending, { decimals: 0 })) + kpi('Lowest month-end', money(Math.min(...L.ending), { decimals: 0 }), C.monthLabel(M[L.ending.indexOf(Math.min(...L.ending))], true)) +
      (() => {
        // how many months of the period's average costs the ending balance would cover
        const avgOut = (T.cogs + T.expense - Math.min(0, T.other || 0)) / M.length;
        if (!(avgOut > 0) || report.ending <= 0) return '';
        const mo = report.ending / avgOut;
        return kpi('Cash on hand', mo >= 24 ? '24+ months' : (mo < 1 ? 'under 1 month' : mo.toFixed(1) + ' months'), `of costs at the period's average of ${money(avgOut, { decimals: 0 })} a month`, mo < 2 ? 'warn' : '');
      })();
    C.barChart($('#chCash'), {
      labels: M.map(m => C.monthLabel(m)), aria: 'Monthly change in cash and ending balance',
      bars: [{ name: 'Net change in cash', values: L.netCash, cls: 'c-net' }],
      line: { name: 'Ending balance', values: L.ending, cls: 'c-bal' },
      tipTitle: i => C.monthLabel(M[i], true)
    });
    const head = `<thead><tr><th class="sticky">Line</th>${M.map(m => `<th class="num">${C.monthLabel(m, true)}</th>`).join('')}<th class="num">Total</th></tr></thead>`;
    let body = '';
    const line = (label, vals, cls, name) => { const t = vals.reduce((s, x) => s + x, 0); body += `<tr class="${cls || ''}"><td class="sticky ${cls ? '' : 'ind'}">${esc(label)}</td>${vals.map((v, i) => `<td class="num ${name ? 'cell' : ''}" ${name ? `data-c="${esc(name)}" data-m="${M[i]}"` : ''}>${v ? money(v, { decimals: 0, parens: true }) : '<span class="muted">–</span>'}</td>`).join('')}<td class="num">${money(t, { decimals: 0, parens: true })}</td></tr>`; };
    const sec = t => { body += `<tr class="sec"><td class="sticky" colspan="${M.length + 2}">${t}</td></tr>`; };
    sec('Operating');
    line('Cash in from income', L.totalIncome.map((v, i) => v + Math.max(0, L.otherNet[i])));
    line('Cash out for costs and expenses', M.map((_, i) => -(L.totalCogs[i] + L.totalExpense[i]) + Math.min(0, L.otherNet[i])));
    line('Net operating cash (= net income)', L.netIncome, 'tot');
    if (S.investing.length) { sec('Investing'); S.investing.forEach(r => line(r.name, r.values, '', r.name)); line('Net investing', L.investingNet, 'tot'); }
    if (S.financing.length) { sec('Financing'); S.financing.forEach(r => line(r.name, r.values, '', r.name)); line('Net financing', L.financingNet, 'tot'); }
    if (S.transfers.some(r => Math.abs(r.total) > 0.005 || r.values.some(v => Math.abs(v) > 0.005))) { sec('Transfers'); S.transfers.forEach(r => line(r.name + ' (unpaired)', r.values, '', r.name)); }
    line('Net change in cash', L.netCash, 'key');
    body += `<tr class="grand"><td class="sticky">Ending balance</td>${L.ending.map(v => `<td class="num">${money(v, { decimals: 0, parens: true })}</td>`).join('')}<td class="num">${money(report.ending, { decimals: 0, parens: true })}</td></tr>`;
    $('#cashTable').innerHTML = head + '<tbody>' + body + '</tbody>';
    wireCells($('#cashTable'));
    const checks = report.checks.slice();
    for (const f of state.files) {
      const b = f._info && f._info.balance;
      if (!b) continue;
      if (b.breaks.length) checks.unshift({ level: 'warn', msg: `${f.account}: the bank's running balance jumps ${b.breaks.length === 1 ? 'once' : b.breaks.length + ' times'}, first between ${b.breaks[0].after} and ${b.breaks[0].before} (off by ${money(Math.abs(b.breaks[0].diff))}). A transaction may be missing or doubled.` });
      else checks.push({ level: 'ok', msg: `${f.account}: every day's amounts match the bank's own running balance (${b.first} to ${b.last}).` });
    }
    const balFiles = state.files.filter(f => f._info && f._info.balance && !f._info.balance.breaks.length);
    if (!state.settings.opening && balFiles.length === 1 && selectedAccounts().size === 1 && selectedAccounts().has(balFiles[0].account) && balFiles[0]._info.balance.first.slice(0, 7) === report.from) {
      const ob = balFiles[0]._info.balance.opening;
      checks.unshift({ level: 'info', msg: `The bank file says the balance before its first transaction was ${money(ob)}.`, use: ob });
    } else if (!state.settings.opening) checks.unshift({ level: 'info', msg: 'Enter the opening balance above so the ending balance can be checked against your bank statement.' });
    checks.push({ level: 'info', msg: 'Ending balance should match your statement for the last month. If it doesn\'t, a file may be missing a date range or a transaction.' });
    $('#checks').innerHTML = checks.map((c, i) => `<li class="${c.level}">${esc(c.msg)}${c.ids ? ` <a href="#" data-chk="${i}">Show</a>` : ''}${c.use != null ? ` <a href="#" data-useob="${c.use}">Use it as the opening balance</a>` : ''}</li>`).join('');
    // per account: money in, money out, net, and the bank's own closing balance when the file has one
    const inP = txns.filter(t => !t.parentId || t.splitPart === 1).filter(t => { const k = C.monthKey(t.date); return k >= report.from && k <= report.to; });
    const accts = [...selectedAccounts()];
    $('#acctCard').hidden = accts.length < 1;
    $('#acctTable').innerHTML = `<thead><tr><th class="sticky">Account</th><th class="num">Transactions</th><th class="num">Money in</th><th class="num">Money out</th><th class="num">Net</th><th class="num">Bank balance at the end</th></tr></thead><tbody>` + accts.map(a => {
      const list = inP.filter(t => t.account === a);
      const amt = t => t.parentId ? txns.filter(x => x.parentId === t.parentId).reduce((s2, x) => s2 + x.amount, 0) : t.amount;
      const vin = list.reduce((s2, t) => s2 + Math.max(0, amt(t)), 0), vout = list.reduce((s2, t) => s2 + Math.min(0, amt(t)), 0);
      const f = state.files.find(x => x.account === a), b = f && f._info && f._info.balance;
      const bal = b && b.last.slice(0, 7) <= report.to ? `${money(b.closing)} <span class="muted tiny">on ${b.last}</span>` : '<span class="muted">–</span>';
      return `<tr><td class="sticky">${esc(a)}</td><td class="num">${list.length}</td><td class="num">${money(vin, { decimals: 0 })}</td><td class="num">${money(-vout, { decimals: 0 })}</td><td class="num b">${money(vin + vout, { decimals: 0, parens: true })}</td><td class="num">${bal}</td></tr>`;
    }).join('') + '</tbody>';
    $('#checks').querySelectorAll('[data-useob]').forEach(a => a.onclick = e => { e.preventDefault(); state.settings.opening = String(+a.dataset.useob); save(); computeReport(); renderReports(); });
    $('#checks').querySelectorAll('[data-chk]').forEach(a => a.onclick = e => {
      e.preventDefault();
      const ids = new Set(checks[+a.dataset.chk].ids);
      if (checks[+a.dataset.chk].kind === 'uncat') { $('#fUncat').checked = true; drill('', ''); $('#fUncat').checked = true; renderTxns(); }
      else { drill('', ''); onlyIds = ids; renderTxns(); }
    });
  }

  /* ---------------- Summary (printable) ---------------- */
  function renderSummary() {
    $('#bizName').value = state.settings.bizName || '';
    $('#ownNotes').value = state.settings.ownNotes || '';
    if (!report) { $('#summary').innerHTML = emptyMsg(); return; }
    const T = report.totals, S = report.sections, L = report.lines, M = report.months;
    const name = state.settings.bizName || 'Your business';
    const period = C.monthLabel(report.from, true) + (report.from !== report.to ? ' to ' + C.monthLabel(report.to, true) : '');
    // quarters
    const qs = []; const qIdx = {};
    M.forEach((m, i) => { const [y, mo] = m.split('-').map(Number); const q = `Q${Math.ceil(mo / 3)} ${y}`; if (!(q in qIdx)) { qIdx[q] = qs.length; qs.push({ label: q, idx: [] }); } qs[qIdx[q]].idx.push(i); });
    const useQ = qs.length > 1 && qs.length <= 8;
    const cols = useQ ? qs : [];
    const agg = vals => cols.map(q => q.idx.reduce((s, i) => s + vals[i], 0));
    const inc = T.income || 0;
    const pct = v => inc ? C.fmtPct(v / inc) : '';
    const row = (label, vals, tot, cls) => `<tr class="${cls || ''}"><td>${esc(label)}</td>${agg(vals).map(v => `<td class="num">${money(v, { decimals: 0, parens: true })}</td>`).join('')}<td class="num">${money(tot, { decimals: 0, parens: true })}</td><td class="num muted">${pct(tot)}</td></tr>`;
    let pl = `<table class="sum-table"><thead><tr><th></th>${cols.map(q => `<th class="num">${q.label}</th>`).join('')}<th class="num">Total</th><th class="num">%</th></tr></thead><tbody>`;
    const secRows = (list, flip) => list.forEach(r => { pl += row('  ' + r.name, flip ? r.values.map(v => -v) : r.values, flip ? -r.total : r.total, 'ind'); });
    pl += `<tr class="sec"><td colspan="${cols.length + 3}">Income</td></tr>`; secRows(S.income.concat(S.uncatIn)); pl += row('Total income', L.totalIncome, T.income, 'tot');
    if (S.cogs.length) { pl += `<tr class="sec"><td colspan="${cols.length + 3}">Cost of sales</td></tr>`; secRows(S.cogs, true); pl += row('Gross profit', L.grossProfit, T.gross, 'tot'); }
    pl += `<tr class="sec"><td colspan="${cols.length + 3}">Operating expenses</td></tr>`; secRows(S.expense.concat(S.uncatOut), true); pl += row('Total operating expenses', L.totalExpense, T.expense, 'tot');
    if (S.otherIn.length || S.otherOut.length) { pl += row('Other income and expenses, net', L.otherNet, T.other, 'ind'); }
    pl += row('Net income', L.netIncome, T.net, 'grand') + '</tbody></table>';
    const best = M.reduce((b, m, i) => L.netIncome[i] > L.netIncome[b] ? i : b, 0);
    const worst = M.reduce((b, m, i) => L.netIncome[i] < L.netIncome[b] ? i : b, 0);
    const topExp = S.expense.concat(S.cogs).sort((a, b) => a.total - b.total).slice(0, 3);
    const notes = [];
    notes.push(`Net income was ${money(T.net, { decimals: 0 })} on ${money(T.income, { decimals: 0 })} of income, a ${C.fmtPct(report.margins.net)} net margin.`);
    if (M.length > 1) notes.push(`Best month: ${C.monthLabel(M[best], true)} (${money(L.netIncome[best], { decimals: 0 })}). Weakest: ${C.monthLabel(M[worst], true)} (${money(L.netIncome[worst], { decimals: 0 })}).`);
    if (topExp.length) notes.push('Largest costs: ' + topExp.map(r => `${r.name} ${money(-r.total, { decimals: 0 })}`).join(', ') + '.');
    notes.push(`Cash went from ${money(report.opening, { decimals: 0 })} to ${money(report.ending, { decimals: 0 })} (${T.netCash >= 0 ? 'up' : 'down'} ${money(Math.abs(T.netCash), { decimals: 0 })}), after ${money(-T.financing, { decimals: 0 })} of net owner, loan and tax payments${T.investing ? ` and ${money(-T.investing, { decimals: 0 })} of equipment` : ''}.`);
    const moved = B.biggestChanges(report, prior, 3, Math.max(100, Math.abs(T.income) * 0.01));
    if (moved.length) notes.push(`Biggest changes from the ${prior.months.length === 12 ? 'year' : 'period'} before: ` + moved.map(c => `${c.name} ${c.change > 0 ? 'up' : 'down'} ${money(Math.abs(c.change), { decimals: 0 })}${c.before ? ` (${c.change > 0 ? '+' : ''}${Math.round(c.change / c.before * 100)}%)` : ' (new)'}`).join(', ') + '.');
    // sales tax is money held for the state, so the summary shows what came in against what went out
    const stc = (S.financing.find(r => r.name === 'Sales tax collected') || {}).total || 0, stp = -((S.financing.find(r => r.name === 'Sales tax paid') || {}).total || 0);
    if (Math.abs(stc) >= 0.005) notes.push(`Sales tax collected from customers: ${money(stc, { decimals: 0 })}; sales tax paid to the state: ${money(stp, { decimals: 0 })}. Neither counts as income or expense.`);
    else if (Math.abs(stp) >= 0.005) notes.push(`Sales tax paid to the state: ${money(stp, { decimals: 0 })}, kept out of expenses. The sales tax customers paid you is still inside Sales unless a PayPal, Stripe or Square file splits it out.`);
    if (report.uncategorizedCount) notes.push(`${report.uncategorizedCount} transactions are still uncategorized.`);
    $('#summary').innerHTML = `
      <div class="sum-head"><div><h2>${esc(name)}</h2><p>Profit and loss and cash summary · ${esc(period)}</p></div><p class="muted small">Cash basis · ${report.count} transactions from ${[...selectedAccounts()].map(esc).join(', ')}</p></div>
      <div class="kpis">${kpi('Income', money(T.income, { decimals: 0 }))}${kpi('Gross margin', C.fmtPct(report.margins.gross))}${kpi('Net income', money(T.net, { decimals: 0 }), C.fmtPct(report.margins.net) + ' margin')}${kpi('Ending cash', money(report.ending, { decimals: 0 }))}</div>
      <div class="card sum-chart"><div id="sumChart"></div></div>
      <h3>Profit and loss</h3>${pl}
      <h3>Notes</h3><ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <div id="ownNotesOut">${ownNotesHtml()}</div>
      ${payees.length ? `<h3>Who you paid most</h3><table class="sum-table"><thead><tr><th>Payee</th><th>Usual category</th><th class="num">Payments</th><th class="num">Total</th><th class="num">% of costs</th></tr></thead><tbody>${payees.map(p => `<tr><td title="${esc(p.example)}"><a href="#" class="plain-link" data-find="${esc(p.name)}">${esc(titleCase(p.name))}</a></td><td>${esc(p.category)}</td><td class="num">${p.count}</td><td class="num">${money(p.total, { decimals: 0 })}</td><td class="num muted">${C.fmtPct(p.share)}</td></tr>`).join('')}</tbody></table><p class="muted tiny">Grouped by the first words of each description, so one vendor's card and bank payments land together.</p>` : ''}
      ${recurring.length ? `<h3>Recurring monthly charges</h3><p class="small">${recurring.length} charge${recurring.length === 1 ? '' : 's'} came back most months at a steady amount, about ${money(recurring.reduce((a, r) => a + r.perMonth, 0), { decimals: 0 })} a month together. Worth a look for anything no longer used.</p><table class="sum-table"><thead><tr><th>Charge</th><th>Category</th><th class="num">Months</th><th class="num">Usual amount</th></tr></thead><tbody>${recurring.slice(0, 12).map(r => `<tr><td><a href="#" class="plain-link" data-find="${esc(r.name)}">${esc(titleCase(r.name))}</a></td><td>${esc(r.category)}</td><td class="num">${r.months}</td><td class="num">${money(r.perMonth)}</td></tr>`).join('')}</tbody></table>${recurring.length > 12 ? `<p class="muted tiny">and ${recurring.length - 12} more in the Excel export.</p>` : ''}` : ''}
      ${scheduleCHtml()}
      <p class="muted tiny">Prepared with Bookkeeping Report from the owner's bank and card exports, on a cash basis. Not reviewed by an accountant and not tax advice.</p>`;
    $('#summary').querySelectorAll('[data-find]').forEach(a => a.onclick = e => {
      // open the payee's transactions
      e.preventDefault(); drill('', ''); $('#fSearch').value = a.dataset.find; renderTxns(); showTab('txns');
    });
    C.barChart($('#sumChart'), {
      labels: M.map(m => C.monthLabel(m)), height: 200, aria: 'Monthly income and net income',
      bars: [{ name: 'Income', values: L.totalIncome, cls: 'c-in' }],
      line: { name: 'Net income', values: L.netIncome, cls: 'c-net' }, tipTitle: i => C.monthLabel(M[i], true)
    });
  }

  function ownNotesHtml() {
    const t = (state.settings.ownNotes || '').trim();
    return t ? `<h3>Owner's notes</h3>${t.split(/\n+/).map(l => `<p class="own-note">${esc(l)}</p>`).join('')}` : '';
  }
  function scheduleCHtml() {
    const sc = B.scheduleC(report);
    const rows = sc.lines.filter(l => Math.abs(l.amount) >= 0.005).map(l => `<tr class="ind"><td><span class="muted">${l.no}</span> ${esc(l.name)}</td><td class="muted small">${esc(l.cats.join(', '))}</td><td class="num">${money(l.amount, { parens: true })}</td></tr>`).join('');
    const um = sc.unmapped.filter(u => Math.abs(u.amount) >= 0.005);
    return `<details class="sc"><summary><strong>Totals by Schedule C line</strong> <span class="muted small">(for sole proprietors; a grouping to hand your tax preparer)</span></summary>
      <table class="sum-table"><thead><tr><th>Line</th><th>From categories</th><th class="num">Amount</th></tr></thead><tbody>${rows}</tbody></table>
      ${um.length ? `<p class="small">Your own categories aren't assigned a line: ${um.map(u => esc(u.name) + ' ' + money(u.amount)).join(', ')}.</p>` : ''}
      ${sc.uncatIn ? `<p class="small">${money(sc.uncatIn)} of uncategorized money in isn't on any line. Sort it first.</p>` : ''}
      <p class="muted tiny">Owner draws, loan principal, transfers and equipment purchases are left out; equipment is usually depreciated. Meals are shown in full even though usually only part is deductible. Not tax advice.</p></details>`;
  }

  /* ---------------- Shell ---------------- */
  function renderAll() {
    C.setCurrency(state.settings.currency);
    $('#currency').value = state.settings.currency || 'USD';
    renderFiles(); renderTxFilters(); renderTxns(); renderRules(); renderReports();
    $('#btnClear').disabled = !state.files.length;
  }
  function renderReports() { renderPeriod(); renderPL(); renderBudgets(); renderCash(); renderSummary(); }
  let current = 'import';
  function showTab(name) {
    current = name;
    $$('.tabs [role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name ? 'true' : 'false'));
    $$('.panel').forEach(p => p.hidden = p.id !== 'tab-' + name);
    if (name === 'txns') renderTxns();
    if (['pl', 'cash', 'summary'].includes(name)) renderReports(); // charts need visible width
    history.replaceState(null, '', '#' + name);
    window.scrollTo({ top: 0 });
  }
  let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 4200); }

  function wire() {
    $$('.tabs [role=tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
    $('#btnUndo').onclick = undo;
    $('#currency').innerHTML = C.CURRENCIES.map(c => `<option>${c}</option>`).join('');
    $('#currency').onchange = () => { state.settings.currency = $('#currency').value; rebuild(); };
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
    $('#btnSample').onclick = () => { if (state.files.length && !confirm('Replace your files with the sample data?')) return; loadSample(); };
    $('#btnClear').onclick = () => { if (!confirm('Remove all files, rules and settings from this browser?')) return; state = freshState(); resetUndo(); try { localStorage.removeItem(KEY); } catch (e) { } rebuild(); showTab('import'); };
    const drop = $('#drop');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
    document.addEventListener('dragover', e => e.preventDefault());
    document.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length && current !== 'import') addFiles(e.dataTransfer.files); });
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#fileInput').click(); } });
    $('#fileInput').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
    ['#fSearch', '#fCat', '#fAcct', '#fMonth', '#fUncat'].forEach(s => $(s).addEventListener('input', () => { txLimit = 200; renderTxns(); }));
    $('#btnMore').onclick = () => { txLimit += 500; renderTxns(); };
    $('#bulkApply').onclick = () => { let n = 0; for (const id of selected) if (!id.includes('#')) { state.overrides[id] = $('#bulkCat').value; n++; } selected.clear(); rebuild(); toast(`Set ${n} transactions to ${$('#bulkCat').value}.`); };
    $('#bulkClear').onclick = () => { for (const id of selected) delete state.overrides[id]; selected.clear(); rebuild(); };
    // the three-column file QuickBooks Online and Xero take for a bank account upload: one account at a time,
    // split transactions put back together as the bank shows them
    $('#btnExportBank').onclick = () => {
      const list = filteredTxns();
      const accts = [...new Set(list.map(t => t.account))];
      if (!list.length) { toast('No transactions shown.'); return; }
      if (accts.length > 1) { toast('Pick one account in the filter first: bank uploads go in one account at a time.'); $('#fAcct').focus(); return; }
      // the filter picks which bank transactions go in; each one's amount adds up all of its split parts, shown or not
      const keys = new Set(list.map(t => t.parentId || t.id));
      const whole = new Map();
      for (const t of txns) {
        const k = t.parentId || t.id;
        if (!keys.has(k) || t.account !== accts[0]) continue;
        if (whole.has(k)) whole.get(k).amount = C.round2(whole.get(k).amount + t.amount);
        else whole.set(k, { date: t.date, desc: t.desc, amount: t.amount });
      }
      const rows = [...whole.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
        .map(t => [`${t.date.slice(5, 7)}/${t.date.slice(8, 10)}/${t.date.slice(0, 4)}`, t.desc, t.amount.toFixed(2)]);
      C.download(`${accts[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}-bank-upload.csv`, C.toCSV([['Date', 'Description', 'Amount']].concat(rows)), 'text/csv');
      toast(`${rows.length} transactions in the three-column bank upload format.`);
    };
    $('#btnExportTx').onclick = () => {
      const list = filteredTxns();
      C.download('transactions-categorized.csv', C.toCSV([['Date', 'Description', 'Memo', 'Account', 'Amount', 'Category', 'Group', 'Source file', 'Note']].concat(list.map(t => [t.date, t.desc, t.memo, t.account, t.amount.toFixed(2), t.category, B.GROUP_LABELS[B.groupOf(t.category, categories())] || '', t.source, noteOf(t)]))), 'text/csv');
    };
    $('#btnBudgetAvg').onclick = () => {
      if (!report) return; const n = report.months.length; const S = report.sections;
      for (const r of S.income.concat(S.cogs, S.expense, S.otherIn, S.otherOut)) if (!(state.budgets[r.name] > 0) && Math.abs(r.total) >= 1) state.budgets[r.name] = Math.round(Math.abs(r.total) / n);
      save(); trackUndo(); renderPL(); renderBudgets(); toast('Budget filled with monthly averages. Change any line you like.');
    };
    $('#btnBudgetClear').onclick = () => { state.budgets = {}; save(); trackUndo(); renderPL(); renderBudgets(); };
    $('#btnExportXL').onclick = () => {
      if (!report) return;
      const plRows = C.rowsToCells(B.reportToRows(report, state.settings.plCols));
      const bold = new Set(); plRows.forEach((r, i) => { const l = String(r[0] && r[0].v != null ? r[0].v : r[0] || ''); if (/^(Total|Gross profit|Operating income|Net |Ending|Income$|Cost of sales$|Operating expenses$|Cash flow$|Investing$|Financing$|Other income)/.test(l)) bold.add(i); });
      const inRange = txns.filter(t => { const k = C.monthKey(t.date); return k >= report.from && k <= report.to && selectedAccounts().has(t.account); });
      const tx = [['Date', 'Description', 'Memo', 'Account', 'Amount', 'Category', 'Group', 'Note']].concat(inRange.map(t => [t.date, t.desc, t.memo, t.account, { v: t.amount, money: true }, t.category, B.GROUP_LABELS[B.groupOf(t.category, categories())] || '', noteOf(t)]));
      const sc = B.scheduleC(report);
      const scRows = [['Schedule C line', 'Name', 'Amount', 'From categories']].concat(sc.lines.map(l => [l.no, l.name, { v: l.amount, money: true }, l.cats.join(', ')]));
      // cash flow by month, the same lines as the Cash flow tab
      const L = report.lines, S = report.sections, M = report.months;
      const cfRows = [['Line'].concat(M.map(m => C.monthLabel(m, true)), ['Total'])], cfBold = new Set([0]);
      const cf = (label, vals, b) => { if (b) cfBold.add(cfRows.length); cfRows.push([label].concat(vals.map(v => ({ v: C.round2(v), money: true })), [{ v: C.round2(vals.reduce((a, x) => a + x, 0)), money: true }])); };
      const cfSec = label => { cfBold.add(cfRows.length); cfRows.push([label]); };
      cfRows.push(['Opening balance', { v: C.round2(report.opening), money: true }]);
      cfSec('Operating');
      cf('Cash in from income', L.totalIncome.map((v, i) => v + Math.max(0, L.otherNet[i])));
      cf('Cash out for costs and expenses', M.map((_, i) => -(L.totalCogs[i] + L.totalExpense[i]) + Math.min(0, L.otherNet[i])));
      cf('Net operating cash (= net income)', L.netIncome, true);
      if (S.investing.length) { cfSec('Investing'); S.investing.forEach(r => cf(r.name, r.values)); cf('Net investing', L.investingNet, true); }
      if (S.financing.length) { cfSec('Financing'); S.financing.forEach(r => cf(r.name, r.values)); cf('Net financing', L.financingNet, true); }
      // same as the Cash flow tab: transfers that didn't find their other half still moved this account's cash
      const unpaired = S.transfers.filter(r => r.values.some(v => Math.abs(v) > 0.005));
      if (unpaired.length) { cfSec('Transfers'); unpaired.forEach(r => cf(r.name + ' (unpaired)', r.values)); }
      cf('Net change in cash', L.netCash, true);
      cfBold.add(cfRows.length); cfRows.push(['Ending balance'].concat(L.ending.map(v => ({ v: C.round2(v), money: true }))));
      const bytes = C.toXLSX([
        { name: 'Profit and loss', rows: plRows, boldRows: bold, widths: [34].concat(plRows[0].slice(1).map(() => 12)) },
        { name: 'Cash flow', rows: cfRows, boldRows: cfBold, widths: [34].concat(M.map(() => 12), [13]) },
        { name: 'Transactions', rows: tx, widths: [11, 40, 24, 20, 12, 26, 20, 40] },
        { name: 'Schedule C lines', rows: scRows, widths: [8, 40, 14, 60] },
        { name: 'Recurring charges', rows: [['Charge', 'Category', 'Months', 'Usual amount', 'Last seen']].concat(recurring.map(r => [titleCase(r.name), r.category, r.months, { v: r.perMonth, money: true }, r.last])), widths: [30, 26, 10, 14, 12] },
        { name: 'Top payees', rows: [['Payee', 'Usual category', 'Payments', 'Total', 'Share of costs']].concat(payees.map(p => [titleCase(p.name), p.category, p.count, { v: p.total, money: true }, C.round2(p.share * 100) + '%'])), widths: [30, 26, 10, 14, 14] }
      ]);
      C.download(`bookkeeping-report-${report.from}-to-${report.to}.xlsx`, new Blob([bytes], { type: C.XLSX_TYPE }));
    };
    $('#btnExportPL').onclick = () => { if (report) C.download(`profit-and-loss-${report.from}-to-${report.to}.csv`, C.toCSV(B.reportToRows(report, state.settings.plCols)), 'text/csv'); };
    $('#plCols').onchange = () => { state.settings.plCols = $('#plCols').value; renderPL(); save(); };
    $('#pFrom').onchange = () => { state.settings.from = $('#pFrom').value; if (state.settings.to && state.settings.to < state.settings.from) state.settings.to = state.settings.from; computeReport(); renderReports(); save(); };
    $('#pTo').onchange = () => { state.settings.to = $('#pTo').value; if (state.settings.from && state.settings.from > state.settings.to) state.settings.from = state.settings.to; computeReport(); renderReports(); save(); };
    $('#opening').onchange = () => { state.settings.opening = $('#opening').value; computeReport(); renderReports(); save(); };
    $('#ownNotes').oninput = () => { state.settings.ownNotes = $('#ownNotes').value.slice(0, 2000); save(); const o = $('#ownNotesOut'); if (o) o.innerHTML = ownNotesHtml(); };
    $('#bizName').oninput = () => { state.settings.bizName = $('#bizName').value; save(); const h = $('#summary h2'); if (h) h.textContent = state.settings.bizName || 'Your business'; };
    $('#btnPrint').onclick = () => { showTab('summary'); setTimeout(() => window.print(), 50); };
    $('#btnAddRule').onclick = () => openRuleDialog(null);
    ['#rOp', '#rValue', '#rSign', '#rMin', '#rMax', '#rAcct'].forEach(s => $(s).addEventListener('input', previewRule));
    $('#ruleForm').addEventListener('submit', e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      const r = { id: editingRule != null ? state.rules[editingRule].id : 'u' + C.uid(), op: $('#rOp').value, value: $('#rValue').value.trim(), sign: $('#rSign').value, category: $('#rCat').value };
      Object.assign(r, ruleLimits());
      if (!r.value) { e.preventDefault(); return; }
      if (r.op === 'regex') { try { new RegExp(r.value); } catch (x) { e.preventDefault(); toast('That pattern is not a valid regular expression.'); return; } }
      if (editingRule != null) state.rules[editingRule] = r; else state.rules.unshift(r);
      // a new rule should beat older hand-picks only where the user hasn't set them on purpose: keep overrides
      rebuild();
      const n = txns.filter(t => t.rule === r.id).length;
      toast(`Rule saved. It sorted ${n} transaction${n === 1 ? '' : 's'}.`);
    });
    $('#btnBackup').onclick = () => {
      if (!state.files.length) { toast('Nothing to back up yet.'); return; }
      const d = C.localToday();
      C.download(`bookkeeping-backup-${d}.json`, JSON.stringify({ app: 'bookkeeping-report', version: 1, saved: d, state: JSON.parse(JSON.stringify(state, (k, v) => k.startsWith('_') ? undefined : v)) }), 'application/json');
      toast('Backup saved. It holds your bank files, so keep it somewhere private.');
    };
    $('#restoreFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let s;
      try { const j = JSON.parse(await C.readFileText(f)); s = sanitizeBackup(j); } catch (x) { s = null; }
      if (!s) { toast("That file isn't a backup from this tool."); return; }
      if (state.files.length && !confirm(`Replace what's here with the backup (${s.files.length} file${s.files.length === 1 ? '' : 's'})?`)) return;
      s.settings.remember = state.settings.remember; // "Stop saving" stays as the person set it
      state = s; resetUndo(); selected.clear(); rebuild(); renderAll(); showTab(state.files.length ? 'pl' : 'import');
      toast(`Restored ${s.files.length} file${s.files.length === 1 ? '' : 's'} and ${s.rules.length} rule${s.rules.length === 1 ? '' : 's'}.`);
    };
    $('#btnExportRules').onclick = () => C.download('bookkeeping-rules.json', JSON.stringify({ rules: state.rules, customCats: state.customCats, disabledBuiltIns: state.disabledBuiltIns }, null, 2), 'application/json');
    $('#rulesFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const j = JSON.parse(await C.readFileText(f));
        const ok = r => r && typeof r.value === 'string' && typeof r.category === 'string';
        if (Array.isArray(j.customCats)) for (const c of j.customCats) if (c && c.name && B.GROUP_LABELS[c.group] && !categories().some(x => x.name === c.name)) state.customCats.push({ name: String(c.name).slice(0, 60), group: c.group });
        const names = new Set(categories().map(c => c.name));
        const rules = (j.rules || []).filter(r => ok(r) && names.has(r.category)).map(r => ({ id: 'u' + C.uid(), op: ['contains', 'starts', 'equals', 'regex'].includes(r.op) ? r.op : 'contains', value: r.value.slice(0, 200), sign: ['in', 'out'].includes(r.sign) ? r.sign : 'any', category: r.category,
          ...(Number.isFinite(+r.min) && r.min !== '' && r.min != null ? { min: Math.abs(+r.min) } : {}), ...(Number.isFinite(+r.max) && r.max !== '' && r.max != null ? { max: Math.abs(+r.max) } : {}), ...(typeof r.account === 'string' && r.account ? { account: r.account.slice(0, 60) } : {}) }));
        state.rules = rules.concat(state.rules);
        if (Array.isArray(j.disabledBuiltIns)) state.disabledBuiltIns = j.disabledBuiltIns.filter(x => typeof x === 'string');
        rebuild(); toast(`Loaded ${rules.length} rules.`);
      } catch (x) { toast("That file isn't a rules file from this tool."); }
    };
    $('#btnAddCat').onclick = () => {
      const name = $('#newCatName').value.trim();
      if (!name) return;
      if (categories().some(c => c.name.toLowerCase() === name.toLowerCase())) { toast('That category already exists.'); return; }
      state.customCats.push({ name: name.slice(0, 60), group: $('#newCatGroup').value }); $('#newCatName').value = ''; rebuild();
    };
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (['pl', 'cash', 'summary'].includes(current)) renderReports(); }, 200); });
  }

  restore();
  wire();
  rebuild();
  const start = (location.hash || '').slice(1);
  // Statements read by the Statement Converter arrive here through this tab's own session storage
  let handed = null; try { if (start === 'converted') { handed = JSON.parse(sessionStorage.getItem('converted-statements')); sessionStorage.removeItem('converted-statements'); history.replaceState(null, '', location.pathname); } } catch (e) { handed = null; }
  if (Array.isArray(handed) && handed.length) addFiles(handed.map(f => new File([String(f.text)], String(f.name).replace(/[\\/]/g, ' ') + '.csv', { type: 'text/csv' })));
  else if ((start === 'sample' || new URLSearchParams(location.search).has('sample')) && !state.files.length) loadSample();
  else showTab(['import', 'txns', 'rules', 'pl', 'cash', 'summary'].includes(start) ? start : (txns.length ? 'pl' : 'import'));
})();
