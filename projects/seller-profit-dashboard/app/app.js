import { isXlsx, readXlsx } from './xlsx.js';
import { parseCSV, toObjects, toCSV, detectOrderFormat, guessColumns, normalizeOrders, parseCosts, analyze, FEE_PRESETS, productKey, normName, DAY, monthKey, applyEtsyExtras, applyEtsyStatement, applyShopifyPayouts, scalePrices, isCostFile, maxOf } from './core.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const STORE = 'seller-profit-dashboard:v1';

const DEFAULTS = { fees: {}, shipCostPerOrder: 5.25, packagingPerOrder: 0.80, monthlyFixed: 0, allocation: 'value', velocityDays: 30, safetyDays: 7, coverDays: 30, defaultLeadDays: 14 };
const state = {
  files: [], costs: [], settings: structuredClone(DEFAULTS), sample: false,
  expanded: new Set(), range: { mode: 'all', from: null, to: null }, sort: { key: 'profit', dir: -1 }, search: '', pending: null, lastResult: null,
};

// ---------- persistence (settings and costs only, never orders) ----------
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved) { state.costs = saved.costs || []; state.settings = { ...structuredClone(DEFAULTS), ...saved.settings }; state.hasSaved = true; }
  } catch { /* private mode or blocked storage: just don't save */ }
}
function save() {
  if (state.sample) return;
  try { localStorage.setItem(STORE, JSON.stringify({ costs: state.costs, settings: state.settings })); } catch { }
}

// ---------- formatting ----------
let CUR = 'USD';
const fmtCache = {};
const fmtFor = (d) => { const k = CUR + d; return fmtCache[k] || (fmtCache[k] = new Intl.NumberFormat(undefined, { style: 'currency', currency: CUR, minimumFractionDigits: d, maximumFractionDigits: d })); };
const fmt0 = () => fmtFor(0);
const fmt2 = () => fmtFor(2);
const m0 = (x) => fmt0().format(Math.round(x || 0));
const m2 = (x) => fmt2().format(x || 0);
const pct = (x, d = 0) => x == null || !isFinite(x) ? '–' : (x * 100).toFixed(d) + '%';
const int = (x) => Math.round(x || 0).toLocaleString();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monLabel = (k) => MON[+k.slice(5, 7) - 1] + (k.slice(5, 7) === '01' ? " '" + k.slice(2, 4) : '');
const dateLabel = (d) => d ? `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` : '';

// ---------- files ----------
// CSV text from a CSV or an Excel .xlsx file (title lines above the header row are skipped)
async function fileText(f) {
  const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  if (/\.xls$/i.test(f.name) && !isXlsx(head)) throw new Error(`${f.name} is an old-style Excel file. Open it in Excel or Sheets and save it as .xlsx or CSV.`);
  if (!isXlsx(head)) return f.text();
  const x = await readXlsx(new Uint8Array(await f.arrayBuffer()));
  let i = 0;
  while (i < x.rows.length - 1 && x.rows[i].filter(v => v !== '').length < 2) i++;
  if (x.sheetCount > 1) toast(`Read the “${x.sheet}” sheet of ${f.name}.`);
  return toCSV(x.rows.slice(i));
}
async function readFiles(fileList) {
  for (const f of fileList) {
    let text;
    try { text = await fileText(f); } catch (e) { toast(e.message.startsWith(f.name) ? e.message : `${f.name}: ${e.message}`); continue; }
    handleOrderText(f.name, text);
  }
}
function handleOrderText(name, text) {
  const { headers, records } = toObjects(parseCSV(text));
  if (!records.length) { toast(`${name} has no rows.`); return; }
  if (isCostFile(headers)) { applyCosts(records, headers, name); return; }
  const format = detectOrderFormat(headers);
  if (format === 'generic') { showMapping(name, headers, records); return; }
  addFile(name, format, records);
}
function addFile(name, format, records, map) {
  const { orders, warnings, extras, statement, payoutFees } = normalizeOrders(records, format, map);
  if (payoutFees) {
    state.files.push({ name, format, orders: [], warnings, payoutFees });
    if (!payoutFees.size) warnings.push(`${name} looks like a Shopify Payments export but has no order charges in it.`);
    syncCosts(); showApp(); return;
  }
  if (statement) {
    state.files.push({ name, format, orders: [], warnings, statement });
    if (!statement.labels && !statement.extra.length) warnings.push(`${name} looks like an Etsy statement but has no shipping labels, Etsy Ads or subscription charges in it.`);
    syncCosts(); showApp(); return;
  }
  const fileCur = records.find(r => r['Currency'])?.['Currency'];
  if ((format === 'shopify' || format === 'squarespace' || format === 'etsy') && fileCur && /^[A-Z]{3}$/.test(fileCur)) CUR = fileCur;
  if (!orders.length && !warnings.length && !extras) warnings.push(`No orders found in ${name}.`);
  const first = state.files.length === 0;
  state.files.push({ name, format, orders, warnings, extras, currency: /^[A-Z]{3}$/.test(fileCur || '') ? fileCur : null });
  if (format === 'etsy-orders' && !state.files.some(f => f.format === 'etsy')) {
    warnings.push('This is Etsy\u2019s Sold Orders file. It adds refunds and the real card fees, but has no products. Add the Sold Order Items file for the same months too.');
  }
  if (first && !state.hasSaved) {
    feeFor(platformOf(format));
  }
  syncCosts();
  showApp();
}
function allOrders() {
  const seen = new Map();
  for (const f of state.files) for (const o of f.orders) seen.set(o.platform + '|' + o.id, o);
  let list = [...seen.values()];
  for (const f of state.files) if (f.extras) list = applyEtsyExtras(list, f.extras);
  for (const f of state.files) if (f.statement) list = applyEtsyStatement(list, f.statement);
  for (const f of state.files) if (f.payoutFees) list = applyShopifyPayouts(list, f.payoutFees);
  return list;
}
function syncCosts() {
  const keys = new Set(state.costs.map(c => c.sku ? 'sku:' + c.sku.trim().toLowerCase() : 'name:' + normName(c.product)));
  const names = new Set(state.costs.map(c => 'name:' + normName(c.product)));
  for (const o of allOrders()) for (const l of o.lines) {
    const k = productKey(l);
    if (keys.has(k) || names.has('name:' + normName(l.product))) continue;
    keys.add(k); names.add('name:' + normName(l.product));
    state.costs.push({ sku: l.sku, product: l.product, unitCost: null, stock: null, leadDays: null, shipCost: null });
  }
}
function applyCosts(records, headers, name) {
  const incoming = parseCosts(records, headers);
  if (!incoming.length) { toast(`Couldn't find sku or product columns in ${name}.`); return; }
  let updated = 0;
  for (const c of incoming) {
    const hit = state.costs.find(x => (c.sku && x.sku && x.sku.toLowerCase() === c.sku.toLowerCase()) || (!c.sku && normName(x.product) === normName(c.product)));
    if (hit) { for (const k of ['unitCost', 'stock', 'leadDays', 'shipCost']) if (c[k] != null) hit[k] = c[k]; if (c.product && !hit.product) hit.product = c.product; }
    else state.costs.push(c);
    updated++;
  }
  save();
  toast(`Loaded ${updated} product cost${updated === 1 ? '' : 's'} from ${name}.`);
  if (state.files.length) { renderCostTable(); render(); }
}

// ---------- column mapping for unknown files ----------
const ROLES = [['date', 'Order date', true], ['orderId', 'Order number', false], ['product', 'Product name', false], ['sku', 'SKU', false], ['qty', 'Quantity', false], ['price', 'Unit price', false], ['lineTotal', 'Line total (instead of price)', false], ['shipping', 'Shipping charged', false], ['discount', 'Discount', false], ['tax', 'Sales tax', false], ['refund', 'Refund', false]];
function showMapping(name, headers, records) {
  state.pending = { name, headers, records };
  const guess = guessColumns(headers);
  $('#mapFields').innerHTML = ROLES.map(([role, label, req]) => `<label>${label}${req ? ' *' : ''}<select data-role="${role}"><option value="">(none)</option>${headers.map(h => `<option ${guess[role] === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>`).join('');
  $('#mapping').hidden = false;
  $('#mapping').scrollIntoView({ behavior: 'smooth' });
}
$('#applyMap').addEventListener('click', () => {
  const map = {};
  $$('#mapFields select').forEach(s => { if (s.value) map[s.dataset.role] = s.value; });
  const { name, records } = state.pending;
  const { orders, warnings } = normalizeOrders(records, 'generic', map);
  if (!orders.length) { toast(warnings[0] || 'No orders found with those columns.'); return; }
  $('#mapping').hidden = true;
  state.pending = null;
  addFile(name, 'generic', records, map);
});
$('#cancelMap').addEventListener('click', () => { $('#mapping').hidden = true; state.pending = null; });

// ---------- samples ----------
async function loadSample(kind) {
  state.sample = true; state.files = []; CUR = 'USD';
  const get = (f) => fetch('sample/' + f).then(r => r.text());
  const [orders, costs, extra, stmt] = await Promise.all([
    get(kind === 'etsy' ? 'etsy-sold-order-items-sample.csv' : 'shopify-orders-sample.csv'),
    get('product-costs-sample.csv'),
    kind === 'etsy' ? get('etsy-sold-orders-sample.csv') : Promise.resolve(null),
    kind === 'etsy' ? get('etsy-statement-sample.csv') : Promise.resolve(null),
  ]);
  const c = toObjects(parseCSV(costs));
  state.costs = parseCosts(c.records, c.headers);
  state.settings = structuredClone(DEFAULTS);
  state.settings.monthlyFixed = kind === 'etsy' ? 15 : 39;
  feeFor(kind === 'etsy' ? 'etsy' : 'shopify');
  const fmt = kind === 'etsy' ? 'etsy' : 'shopify';
  const o = toObjects(parseCSV(orders));
  state.files.push({ name: kind === 'etsy' ? 'Sample Etsy items (made up)' : 'Sample Shopify store (made up)', format: fmt, ...normalizeOrders(o.records, fmt) });
  if (extra) { const x = toObjects(parseCSV(extra)); state.files.push({ name: 'Sample Etsy orders', format: 'etsy-orders', ...normalizeOrders(x.records, 'etsy-orders') }); }
  if (stmt) { const x = toObjects(parseCSV(stmt)); state.files.push({ name: 'Sample Etsy statement', format: 'etsy-statement', ...normalizeOrders(x.records, 'etsy-statement') }); }
  showApp();
}
$('#sampleShopify').addEventListener('click', () => loadSample('shopify'));
$('#sampleEtsy').addEventListener('click', () => loadSample('etsy'));

// ---------- drop zone ----------
const drop = $('#drop');
drop.addEventListener('click', () => $('#orderFile').click());
drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#orderFile').click(); } });
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => startReal(e.dataTransfer.files));
$('#orderFile').addEventListener('change', e => { startReal(e.target.files); e.target.value = ''; });
$('#moreOrders').addEventListener('change', e => { if (state.sample) { leaveSample(); } readFiles(e.target.files); e.target.value = ''; });
$('#costFile').addEventListener('change', async e => { const f = e.target.files[0]; if (f) { try { const t = toObjects(parseCSV(await fileText(f))); applyCosts(t.records, t.headers, f.name); } catch (err) { toast(err.message); } } e.target.value = ''; });
function leaveSample() { state.sample = false; state.files = []; state.costs = []; state.settings = structuredClone(DEFAULTS); state.hasSaved = false; load(); }
function startReal(files) { if (state.sample) leaveSample(); readFiles(files); }
$('#reset').addEventListener('click', () => {
  state.files = []; if (state.sample) leaveSample(); state.sample = false;
  $('#app').hidden = true; $('#start').hidden = false; window.scrollTo({ top: 0 });
});

// ---------- settings UI ----------
let renderT;
const renderSoon = () => { clearTimeout(renderT); renderT = setTimeout(render, allOrders().length > 20000 ? 250 : 30); };
const FEE_FIELDS = {
  total: [['pct', 'Payment fee %', 0.01], ['fixed', 'Fixed fee per order', 0.01], ['extraPct', 'Extra % (outside payment provider)', 0.01]],
  etsy: [['transactionPct', 'Transaction fee %', 0.01], ['pct', 'Payment processing %', 0.01], ['fixed', 'Processing fee per order', 0.01], ['listingFee', 'Listing fee per unit sold', 0.01], ['offsiteAdsShare', 'Share of sales from Offsite Ads %', 1], ['offsiteAdsPct', 'Offsite Ads fee %', 1]],
};
const PLATFORM_NAME = { shopify: 'Shopify', squarespace: 'Squarespace', etsy: 'Etsy', other: 'other' };
const DEFAULT_PRESET = { shopify: 'shopify-basic', etsy: 'etsy-us', squarespace: 'custom', other: 'custom' };
const platformOf = (format) => format === 'etsy' || format === 'etsy-orders' ? 'etsy' : format === 'shopify' ? 'shopify' : format === 'squarespace' ? 'squarespace' : 'other';
// Each platform in the files keeps its own fee plan, so a seller on Shopify and Etsy gets both right.
function feeFor(platform) {
  const s = state.settings;
  s.fees = s.fees || {};
  if (!s.fees[platform]) {
    // settings saved by an older version had one plan for everything
    const legacy = s.fee && s.preset && (s.fee.basis === 'etsy') === (platform === 'etsy') ? { preset: s.preset, ...s.fee } : null;
    s.fees[platform] = legacy || makeFee(DEFAULT_PRESET[platform]);
  }
  return s.fees[platform];
}
function makeFee(key) { return { preset: key, offsiteAdsShare: 0, offsiteAdsPct: 15, ...structuredClone(FEE_PRESETS[key]) }; }
function platformsInFiles() {
  const set = new Set(state.files.map(f => platformOf(f.format)));
  return [...set].sort((a, b) => Object.keys(PLATFORM_NAME).indexOf(a) - Object.keys(PLATFORM_NAME).indexOf(b));
}
function renderSettings() {
  const s = state.settings;
  const ps = platformsInFiles();
  $('#feeBlocks').innerHTML = ps.map(p => {
    const f = feeFor(p);
    const fields = FEE_FIELDS[f.basis === 'etsy' ? 'etsy' : 'total'];
    return `<div class="feeblock" data-p="${p}"><label>${ps.length > 1 ? `Fee plan for ${PLATFORM_NAME[p]} orders` : 'Fee plan'}<select data-preset="${p}">${Object.entries(FEE_PRESETS).map(([k, v]) => `<option value="${k}" ${k === f.preset ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
      <div class="fields">${fields.map(([k, label, step]) => `<label>${label}<input type="number" step="${step}" min="0" data-p="${p}" data-fee="${k}" value="${f[k] ?? 0}"></label>`).join('')}</div></div>`;
  }).join('');
  $('#shipCost').value = s.shipCostPerOrder; $('#packaging').value = s.packagingPerOrder; $('#monthlyFixed').value = s.monthlyFixed;
  $('#allocation').value = s.allocation; $('#velocityDays').value = s.velocityDays; $('#safetyDays').value = s.safetyDays; $('#coverDays').value = s.coverDays; $('#defaultLead').value = s.defaultLeadDays;
}
$('#feeBlocks').addEventListener('change', e => { const p = e.target.dataset.preset; if (!p) return; state.settings.fees[p] = makeFee(e.target.value); renderSettings(); save(); render(); });
$('#feeBlocks').addEventListener('input', e => { const k = e.target.dataset.fee, p = e.target.dataset.p; if (!k || !p) return; feeFor(p)[k] = parseFloat(e.target.value) || 0; save(); renderSoon(); });
const NUMS = { shipCost: 'shipCostPerOrder', packaging: 'packagingPerOrder', monthlyFixed: 'monthlyFixed', velocityDays: 'velocityDays', safetyDays: 'safetyDays', coverDays: 'coverDays', defaultLead: 'defaultLeadDays' };
for (const [id, key] of Object.entries(NUMS)) $('#' + id).addEventListener('input', e => { const v = parseFloat(e.target.value); state.settings[key] = isFinite(v) ? v : DEFAULTS[key]; save(); renderSoon(); });
$('#allocation').addEventListener('change', e => { state.settings.allocation = e.target.value; save(); render(); });

// ---------- cost table ----------
// A quick estimate for products with no cost yet: a percent of the average price they sold at.
$('#fillGo').addEventListener('click', () => {
  const pctv = Math.min(95, Math.max(1, +$('#fillPct').value || 35)) / 100;
  const price = new Map();
  for (const o of allOrders()) for (const l of o.lines) { const k = productKey(l); const x = price.get(k) || { g: 0, q: 0 }; x.g += l.gross; x.q += l.qty; price.set(k, x); }
  let n = 0;
  for (const c of state.costs) {
    if (c.unitCost != null) continue;
    const x = price.get(c.sku ? 'sku:' + c.sku.trim().toLowerCase() : 'name:' + normName(c.product)) || price.get('name:' + normName(c.product));
    if (!x || !x.q) continue;
    c.unitCost = Math.round(x.g / x.q * pctv * 100) / 100; c.estimated = true; n++;
  }
  save(); renderCostTable(); render();
  toast(n ? `Filled ${n} cost${n > 1 ? 's' : ''} at ${Math.round(pctv * 100)}% of price. Change any of them in the table.` : 'No blank costs to fill.');
});
function renderCostTable() {
  $('#fillMissing').hidden = !state.costs.some(c => c.unitCost == null);
  const used = new Set();
  for (const o of allOrders()) for (const l of o.lines) used.add(productKey(l)), used.add('name:' + normName(l.product));
  const rows = state.costs.map((c, i) => ({ c, i, used: used.has(c.sku ? 'sku:' + c.sku.trim().toLowerCase() : 'name:' + normName(c.product)) || used.has('name:' + normName(c.product)) }))
    .sort((a, b) => ((b.c.unitCost == null) - (a.c.unitCost == null)) || (a.c.product || '').localeCompare(b.c.product || ''));
  const val = (v) => v == null ? '' : v;
  $('#costTable tbody').innerHTML = rows.map(({ c, i }) => `<tr class="${c.unitCost == null ? 'needs' : ''}"><td>${esc(c.sku)}</td><td class="name">${esc(c.product)}</td>
    <td><input type="number" step="0.01" min="0" data-i="${i}" data-k="unitCost" value="${val(c.unitCost)}" aria-label="Unit cost for ${esc(c.product)}" placeholder="needed"></td>
    <td><input type="number" step="1" data-i="${i}" data-k="stock" value="${val(c.stock)}" aria-label="Stock for ${esc(c.product)}"></td>
    <td><input type="number" step="1" min="0" data-i="${i}" data-k="leadDays" value="${val(c.leadDays)}" aria-label="Lead time for ${esc(c.product)}"></td>
    <td><input type="number" step="0.01" min="0" data-i="${i}" data-k="shipCost" value="${val(c.shipCost)}" aria-label="Shipping cost per unit for ${esc(c.product)}"></td></tr>`).join('');
}
let costTimer;
$('#costTable').addEventListener('input', e => {
  const i = e.target.dataset.i, k = e.target.dataset.k; if (i == null) return;
  const v = e.target.value.trim();
  state.costs[i][k] = v === '' ? null : parseFloat(v);
  e.target.closest('tr').classList.toggle('needs', state.costs[i].unitCost == null);
  clearTimeout(costTimer); costTimer = setTimeout(() => { save(); render(); }, 250);
});
$('#downloadCosts').addEventListener('click', () => {
  const rows = [['sku', 'product', 'unit_cost', 'stock', 'lead_time_days', 'ship_cost'], ...state.costs.map(c => [c.sku, c.product, c.unitCost ?? '', c.stock ?? '', c.leadDays ?? '', c.shipCost ?? ''])];
  download('product-costs.csv', toCSV(rows));
});

// ---------- date range ----------
$('#rangeSeg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#rangeSeg button').forEach(x => x.classList.toggle('on', x === b));
  state.range.mode = b.dataset.range;
  $('#customRange').hidden = state.range.mode !== 'custom';
  render();
});
['fromMonth', 'toMonth'].forEach(id => $('#' + id).addEventListener('change', render));
function rangeBounds(orders) {
  if (!orders.length) return {};
  const end = maxOf(orders, o => o.date.getTime());
  const mode = state.range.mode;
  if (mode === '30' || mode === '90') return { from: new Date(end - (+mode - 1) * DAY), to: new Date(end) };
  if (mode === 'custom') {
    const f = $('#fromMonth').value, t = $('#toMonth').value;
    if (!f || !t) return {};
    const [a, b] = f <= t ? [f, t] : [t, f];
    const to = new Date(Date.UTC(+b.slice(0, 4), +b.slice(5, 7), 0));
    return { from: new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, 1)), to };
  }
  return {};
}
function fillMonthSelects(orders) {
  const ks = [...new Set(orders.map(o => monthKey(o.date)))].sort();
  const opts = ks.map(k => `<option value="${k}">${MON[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}</option>`).join('');
  const f = $('#fromMonth'), t = $('#toMonth');
  const fv = f.value, tv = t.value;
  f.innerHTML = opts; t.innerHTML = opts;
  f.value = ks.includes(fv) ? fv : ks[0] || ''; t.value = ks.includes(tv) ? tv : ks[ks.length - 1] || '';
}

// ---------- main render ----------
function showApp() {
  $('#start').hidden = true; $('#app').hidden = false;
  renderSettings(); renderCostTable(); fillMonthSelects(allOrders());
  const anyMissing = state.costs.some(c => c.unitCost == null);
  $('#setupDetails').open = anyMissing && !state.sample;
  render();
}
function render() {
  const orders = allOrders();
  renderFiles();
  if (!orders.length) { $('#kpis').innerHTML = ''; return; }
  const b = rangeBounds(orders);
  const s = state.settings;
  const feeByPlatform = Object.fromEntries(platformsInFiles().map(p => [p, feeFor(p)]));
  const settings = { ...feeFor(platformsInFiles()[0] || 'shopify'), feeByPlatform, shipCostPerOrder: s.shipCostPerOrder, packagingPerOrder: s.packagingPerOrder, monthlyFixed: s.monthlyFixed, allocation: s.allocation, velocityDays: s.velocityDays, safetyDays: s.safetyDays, coverDays: s.coverDays, defaultLeadDays: s.defaultLeadDays, costs: state.costs, from: b.from, to: b.to, extraCosts: state.files.flatMap(f => f.statement ? f.statement.extra : []) };
  const r = analyze(orders, state.costs, settings);
  state.lastResult = r;
  $('#rangeLabel').textContent = r.range ? `${dateLabel(r.range.from)} to ${dateLabel(r.range.to)} · ${int(r.totals.orders)} orders` : 'No orders in this range';
  renderWarnings(r);
  // the same number of days just before, to compare against (only for the last-30 and last-90 views)
  let prev = null; state.prevUnits = null;
  if ((state.range.mode === '30' || state.range.mode === '90') && b.from) {
    const days = +state.range.mode;
    const pTo = new Date(b.from.getTime() - DAY), pFrom = new Date(b.from.getTime() - days * DAY);
    if (orders.some(o => o.date <= pTo)) { const pr = analyze(orders, state.costs, { ...settings, from: pFrom, to: pTo }); prev = pr.totals; state.prevUnits = new Map(pr.products.map(x => [x.key, x.units])); }
  }
  renderKpis(r, prev);
  renderDollar(r);
  renderMonths(r);
  renderProducts(r);
  renderReorder(r);
  renderCodes(r);
  renderWhatIf(orders, settings, r);
}
function renderWhatIf(orders, settings, base) {
  const chg = +$('#whatIf').value || 0;
  $('#whatIfVal').textContent = (chg > 0 ? '+' : '') + chg + '%';
  if (!chg) { $('#whatIfOut').textContent = 'Move the slider to see what a price change would do, if you sold the same number of units.'; return; }
  const r = analyze(scalePrices(orders, chg), state.costs, settings);
  const diff = r.totals.profit - base.totals.profit;
  $('#whatIfOut').innerHTML = `Profit would be <strong>${m0(r.totals.profit)}</strong> (${diff >= 0 ? '+' : '−'}${m0(Math.abs(diff))}), a ${pct(r.totals.margin, 1)} margin, if you sold the same number of units. ${chg < 0 ? `To earn the same profit you'd need to sell about ${Math.round(base.totals.profit > 0 && r.totals.profit > 0 ? (base.totals.profit / r.totals.profit - 1) * 100 : 0)}% more.` : `You could sell about ${Math.round(r.totals.profit > 0 ? (1 - base.totals.profit / r.totals.profit) * 100 : 0)}% fewer units and still earn today's profit.`}`;
}
$('#whatIf').addEventListener('input', () => renderSoon());
function renderFiles() {
  $('#fileList').innerHTML = state.files.map((f, i) => `<span class="chip">${esc(f.name)} · ${f.payoutFees ? `card fees for ${int(f.payoutFees.size)} orders` : f.statement ? `${int(f.statement.labels)} labels, ${int(f.statement.extra.filter(e => e.kind !== 'labels').length)} ad and plan charges` : f.extras ? int(f.extras.size) + ' orders (refunds and fees)' : int(f.orders.length) + ' orders'}${state.sample ? '' : ` <button class="x" data-rm="${i}" aria-label="Remove ${esc(f.name)}">×</button>`}</span>`).join('') + (state.sample ? '<span class="chip" style="background:var(--warn-soft)">Sample data: nothing is saved</span>' : '');
}
$('#fileList').addEventListener('click', e => {
  const i = e.target.dataset.rm; if (i == null) return;
  state.files.splice(+i, 1);
  if (!state.files.length) { $('#reset').click(); return; }
  fillMonthSelects(allOrders()); renderCostTable(); render();
});
function renderWarnings(r) {
  const w = [];
  const hasEtsyOrders = state.files.some(f => f.extras && f.extras.size);
  for (const f of state.files) w.push(...f.warnings.filter(x => !(hasEtsyOrders && x.startsWith('Etsy\u2019s item file'))));
  if (hasEtsyOrders) { const n = allOrders().filter(o => o.actualProcessing != null).length; w.push({ info: true, text: `Refunds and actual card fees were matched for ${int(n)} Etsy orders from the Sold Orders file.` }); }
  if (state.files.some(f => f.payoutFees)) {
    const shop = allOrders().filter(o => o.platform === 'shopify');
    const n = shop.filter(o => o.actualProcessing != null).length;
    w.push(n ? { info: true, text: `Shopify Payments' actual card fee was used for ${int(n)} of ${int(shop.length)} Shopify orders; the rest use the plan's rate.` } : 'None of the orders in the Shopify Payments export matched an order here. Add the orders export for the same months.');
  }
  const curs = [...new Set(state.files.map(f => f.currency).filter(Boolean))];
  if (curs.length > 1) w.push(`These files are in different currencies (${curs.join(', ')}), and the tool adds their amounts as they are, without converting. Look at each shop on its own, or convert one first.`);
  const st = state.files.filter(f => f.statement).map(f => f.statement);
  if (st.length) {
    const etsy = allOrders().filter(o => o.platform === 'etsy');
    const withLabel = etsy.filter(o => o.labelCost != null).length;
    const lab = st.reduce((a, x) => a + x.labels, 0);
    w.push({ info: true, text: `From your Etsy statement: ${int(lab)} shipping labels, ${int(withLabel)} of them matched to orders here and used as that order's real shipping cost${withLabel < etsy.length ? `; the other ${int(etsy.length - withLabel)} Etsy orders still use your estimate` : ''}. ${st.some(x => x.adsByOrder?.size) ? `Offsite Ads fees come from the statement too (${int(st.reduce((a, x) => a + (x.adsByOrder?.size || 0), 0))} orders), in place of the estimate. ` : ''}Etsy Ads, subscription charges and labels with no order count as shop costs for the dates you're looking at, shown under net profit and in the breakdown.` });
    if (lab && !withLabel && etsy.length) w.push('None of the statement\u2019s labels matched an order here. Add the Sold Order Items file for the same months.');
  }
  if (r.missingCost.length) w.push(`${r.missingCost.length} product${r.missingCost.length > 1 ? 's have' : ' has'} no unit cost yet, so ${r.missingCost.length > 1 ? 'their' : 'its'} profit is overstated: ${r.missingCost.slice(0, 4).map(m => m.product).join(', ')}${r.missingCost.length > 4 ? ', …' : ''}. Add costs under “Your fees and costs”.`);
  $('#warnings').innerHTML = w.map(x => typeof x === 'string' ? `<li>${esc(x)}</li>` : `<li class="info">${esc(x.text)}</li>`).join('');
}
function renderKpis(r, prev) {
  const t = r.totals;
  const delta = (cur, old, label) => {
    if (!prev || !old) return '';
    const ch = (cur - old) / Math.abs(old);
    return `<div class="delta ${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch * 100).toFixed(0)}% vs prior ${state.range.mode} days</div>`;
  };
  const shopCosts = (t.fixed || 0) + (t.extra || 0);
  const fixedNote = shopCosts ? `${m0(t.profitAfterFixed)} after ${m0(shopCosts)} of ${t.extra ? 'ads and other shop costs' : 'fixed costs'}` : 'before fixed costs';
  const k = [
    ['Revenue', m0(t.revenue), 'after discounts and refunds, no tax', '', delta(t.revenue, prev?.revenue)],
    ['Net profit', m0(t.profit), fixedNote, 'hero', delta(t.profit, prev?.profit)],
    ['Margin', pct(t.margin, 1), 'profit ÷ revenue', '', ''],
    ['Fees', m0(t.fees), pct(t.revenue ? t.fees / t.revenue : null, 1) + ' of revenue', '', ''],
    ['Orders', int(t.orders), int(t.units) + ' units' + (t.customers ? ` · ${pct(t.repeatOrders / t.orders, 0)} from repeat buyers` : ''), '', delta(t.orders, prev?.orders)],
    ['Avg order', m2(t.aov), 'incl. shipping charged', '', delta(t.aov, prev?.aov)],
  ];
  $('#kpis').innerHTML = k.map(([l, v, n, cls, d]) => `<div class="kpi ${cls || ''}"><div class="label">${l}</div><div class="value ${l === 'Net profit' && t.profit < 0 ? 'neg' : ''}">${v}</div><div class="note">${esc(n)}</div>${d}</div>`).join('');
}
function renderDollar(r) {
  const t = r.totals;
  const base = t.revenue;
  const parts = [
    ['Product cost', t.cogs, 'var(--c-cogs)'],
    ['Platform and payment fees', t.fees, 'var(--c-fees)'],
    ['Shipping labels', t.shipCost, 'var(--c-ship)'],
    ['Packaging', t.packaging, 'var(--c-pack)'],
  ];
  if (t.extraParts?.ads) parts.push(['Etsy Ads (from statement)', t.extraParts.ads, 'var(--c-refund)']);
  if (t.extraParts?.subscription) parts.push(['Etsy subscription', t.extraParts.subscription, 'var(--c-pack)']);
  if (t.extraParts?.labels) parts.push(['Other labels (from statement)', t.extraParts.labels, 'var(--c-ship)']);
  if (t.fixed) parts.push(['Fixed costs', t.fixed, 'var(--c-fixed)']);
  const left = base - parts.reduce((a, p) => a + p[1], 0);
  parts.push([left >= 0 ? 'Profit you keep' : 'Loss', Math.abs(left), left >= 0 ? 'var(--c-profit)' : 'var(--c-refund)']);
  const sum = parts.reduce((a, p) => a + p[1], 0) || 1;
  let x = 0;
  const W = 600, H = 34;
  const segs = parts.map(([l, v, c]) => { const w = v / sum * W; const s = `<rect x="${x}" y="0" width="${Math.max(0, w)}" height="${H}" fill="${c}" data-tip="${esc(l)}: ${m0(v)} (${pct(base ? v / base : 0)})"></rect>`; x += w; return s; }).join('');
  $('#dollarBar').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:34px;border-radius:8px;display:block" role="img" aria-label="Breakdown of revenue">${segs}</svg>
    <div class="dollar-rows">${parts.map(([l, v, c]) => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${c};margin-right:7px"></i>${l}</span><span class="pct">${base ? Math.round(v / base * 100) + '¢ per $1' : ''}</span><span class="amt">${m0(v)}</span>`).join('')}</div>
    ${t.refunds ? `<p class="fine">Refunds already taken out of revenue: ${m0(t.refunds)}.</p>` : ''}
    ${state.settings.monthlyFixed && t.orders && t.profit > 0 ? `<p class="fine">Your ${m0(state.settings.monthlyFixed)} a month of fixed costs takes about ${int(Math.ceil(state.settings.monthlyFixed / (t.profit / t.orders)))} order${Math.ceil(state.settings.monthlyFixed / (t.profit / t.orders)) === 1 ? '' : 's'} a month to cover, at ${m2(t.profit / t.orders)} profit per order.</p>` : ''}
    <p class="fine">Shipping: buyers paid ${m0(t.shippingCharged)} and labels cost ${m0(t.shipCost)}, so shipping ${t.shippingCharged >= t.shipCost ? `earned ${m0(t.shippingCharged - t.shipCost)}` : `<strong class="neg">cost you ${m0(t.shipCost - t.shippingCharged)}</strong>`}${t.orders ? ` (${m2((t.shippingCharged - t.shipCost) / t.orders)} per order)` : ''}.</p>`;
}
function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
function renderMonths(r) {
  const ms = r.months;
  if (!ms.length) { $('#monthChart').innerHTML = ''; return; }
  const W = chartWidth('#monthChart', 640), H = Math.max(220, Math.min(300, W * 0.42)), L = 52, R = 10, T = 12, B = 28;
  const maxV = niceMax(Math.max(...ms.map(m => Math.max(m.revenue, m.profit))));
  const minV = Math.min(0, ...ms.map(m => m.profit - (state.settings.monthlyFixed || 0)));
  const lo = minV < 0 ? -niceMax(-minV) : 0;
  const y = v => T + (H - T - B) * (1 - (v - lo) / (maxV - lo));
  const bw = (W - L - R) / ms.length;
  const ticks = []; for (let i = 0; i <= 4; i++) ticks.push(lo + (maxV - lo) * i / 4);
  let svg = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" ${v === 0 ? 'stroke-width="1.5"' : ''}/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmtShort(v)}</text>`).join('');
  ms.forEach((m, i) => {
    const x = L + i * bw;
    svg += `<rect x="${x + bw * 0.16}" y="${y(m.revenue)}" width="${bw * 0.68}" height="${Math.max(0, y(0) - y(m.revenue))}" rx="3" fill="color-mix(in srgb, var(--c-cogs) 35%, transparent)" data-tip="${monLabel(m.month)} ${m.month.slice(0, 4)}: revenue ${m0(m.revenue)}, profit ${m0(m.profit)}${state.settings.monthlyFixed ? `, after fixed ${m0(m.profitAfterFixed)}` : ''}, ${int(m.orders)} orders"></rect>`;
    if (ms.length <= 18 || i % Math.ceil(ms.length / 12) === 0) svg += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${monLabel(m.month)}</text>`;
  });
  const pts = ms.map((m, i) => `${L + i * bw + bw / 2},${y(m.profit)}`).join(' ');
  svg += `<polyline points="${pts}" fill="none" stroke="var(--c-profit)" stroke-width="2.5" stroke-linejoin="round"/>`;
  svg += ms.map((m, i) => `<circle cx="${L + i * bw + bw / 2}" cy="${y(m.profit)}" r="3.5" fill="var(--c-profit)" pointer-events="none"/>`).join('');
  $('#monthChart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Revenue and profit by month: ' + ms.map(m => `${monLabel(m.month)} revenue ${m0(m.revenue)}, profit ${m0(m.profit)}`).join('; '))}">${svg}</svg><div class="legend"><span><i style="background:color-mix(in srgb, var(--c-cogs) 35%, transparent)"></i>Revenue</span><span><i style="background:var(--c-profit)"></i>Profit</span></div>`;
}
function chartWidth(sel, fallback) { const w = $(sel)?.clientWidth || 0; return w > 200 ? Math.round(w) : fallback; }
let resizeT; window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (state.lastResult) render(); }, 200); });
function fmtShort(v) {
  const a = Math.abs(v), sign = v < 0 ? '-' : '';
  const sym = fmt0().formatToParts(0).find(p => p.type === 'currency')?.value || '$';
  if (a >= 1e6) return sign + sym + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
  if (a >= 1e3) return sign + sym + (a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'k';
  return sign + sym + Math.round(a);
}

// ---------- products ----------
const COLS = [
  ['product', 'Product', false], ['units', 'Units', true], ['revenue', 'Revenue', true], ['fees', 'Fees', true], ['cogs', 'Product cost', true],
  ['ship', 'Shipping + packing', true], ['profit', 'Profit', true], ['margin', 'Margin', true], ['profitPerUnit', 'Profit / unit', true], ['trend', 'Units by month', false],
];
// tiny bar chart of units sold per month for one product
function spark(p, months) {
  if (months.length < 2) return '';
  const byM = new Map(months.map(m => [m, 0]));
  for (const [t, q] of p.sales) { const k = new Date(t).toISOString().slice(0, 7); if (byM.has(k)) byM.set(k, byM.get(k) + q); }
  const vals = [...byM.values()], max = Math.max(...vals, 1);
  const W = 96, H = 22, bw = W / vals.length;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Units per month: ${vals.join(', ')}">${vals.map((v, i) => `<rect x="${(i * bw + 0.5).toFixed(1)}" y="${(H - v / max * H).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${(v / max * H).toFixed(1)}" fill="var(--c-profit)" opacity="${i === vals.length - 1 ? 1 : 0.55}"><title>${months[i]}: ${v}</title></rect>`).join('')}</svg>`;
}
function renderProducts(r) {
  const q = state.search.trim().toLowerCase();
  let rows = r.products.map(p => ({ ...p, ship: p.shipCost + p.packaging }));
  if (q) rows = rows.filter(p => (p.product + ' ' + p.sku).toLowerCase().includes(q));
  const { key, dir } = state.sort;
  rows.sort((a, b) => {
    const av = a[key], bv = b[key];
    if (key === 'product') return dir * String(av).localeCompare(String(bv));
    return dir * ((av ?? -Infinity) - (bv ?? -Infinity));
  });
  const monthsInRange = r.months.map(m => m.month);
  $('#productTable thead').innerHTML = '<tr>' + COLS.map(([k, l, num]) => k === 'trend' ? `<th>${l}</th>` : `<th class="sortable ${num ? 'num' : ''}" tabindex="0" data-sort="${k}" aria-sort="${state.sort.key === k ? (dir > 0 ? 'ascending' : 'descending') : 'none'}">${l}${state.sort.key === k ? ` <span class="arrow">${dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('') + '</tr>';
  $('#productTable tbody').innerHTML = rows.map(p => {
    const cls = p.profit < 0 ? 'neg' : (p.margin != null && p.margin < 0.15 ? 'low' : '');
    return `<tr><td class="name"><button class="expand" data-x="${esc(p.key)}" aria-expanded="${state.expanded.has(p.key)}" aria-label="Show unit economics for ${esc(p.product)}">${state.expanded.has(p.key) ? '▾' : '▸'}</button>${esc(p.product)}${!p.hasCost ? '<span class="flag missing">no cost</span>' : ''}${p.profit < 0 ? '<span class="flag loss">losing money</span>' : ''}<span class="skutag">${esc(p.sku)}</span></td>
    <td class="num">${int(p.units)}${unitTrend(p)}</td><td class="num">${m0(p.revenue)}</td><td class="num">${m0(p.fees)}</td><td class="num">${p.hasCost ? m0(p.cogs) : '–'}</td><td class="num">${m0(p.ship)}</td>
    <td class="num ${cls}">${m0(p.profit)}</td><td class="num ${cls}">${pct(p.margin)}</td><td class="num ${cls}">${m2(p.profitPerUnit)}</td><td>${spark(p, monthsInRange)}</td></tr>${state.expanded.has(p.key) ? `<tr class="detail"><td colspan="10">${unitHTML(p)}</td></tr>` : ''}`;
  }).join('') || `<tr><td colspan="10">No products match.</td></tr>`;
  const t = r.totals;
  $('#productTable tfoot').innerHTML = q ? '' : `<tr><td>All products</td><td class="num">${int(t.units)}</td><td class="num">${m0(t.revenue)}</td><td class="num">${m0(t.fees)}</td><td class="num">${m0(t.cogs)}</td><td class="num">${m0(t.shipCost + t.packaging)}</td><td class="num">${m0(t.profit)}</td><td class="num">${pct(t.margin)}</td><td class="num">${m2(t.units ? t.profit / t.units : 0)}</td><td></td></tr>`;
  renderProductBars(rows.slice().sort((a, b) => b.profit - a.profit));
}
function renderProductBars(rows) {
  const top = rows.slice(0, 12);
  const weak = rows.filter(p => (p.profit < 0 || (p.margin != null && p.margin < 0.15)) && !top.includes(p));
  const list = [...top, ...weak].slice(0, 16);
  if (!list.length) { $('#productBars').innerHTML = ''; return; }
  const W = chartWidth('#productBars', 640), rowH = 24, L = Math.min(200, W * 0.38), R = 52;
  const H = list.length * rowH + 6;
  const max = Math.max(...list.map(p => Math.abs(p.profit)), 1);
  const minP = Math.min(0, ...list.map(p => p.profit));
  const span = max + (minP < 0 ? -minP : 0);
  const zero = L + (minP < 0 ? (-minP / span) * (W - L - R) : 0);
  const sc = (W - L - R) / span;
  const svg = list.map((p, i) => {
    const y = i * rowH + 3, w = Math.abs(p.profit) * sc;
    const x = p.profit >= 0 ? zero : zero - w;
    const maxChars = Math.floor(L / 6.6);
    const name = p.product.length > maxChars ? p.product.slice(0, maxChars - 1) + '…' : p.product;
    const color = p.profit < 0 ? 'var(--bad)' : (p.margin != null && p.margin < 0.15 ? 'var(--warn)' : 'var(--c-profit)');
    return `<text x="${L - 8}" y="${y + 15}" text-anchor="end" style="fill:var(--ink2)">${esc(name)}</text><rect x="${x}" y="${y + 3}" width="${Math.max(1, w)}" height="${rowH - 8}" rx="3" fill="${color}" data-tip="${esc(p.product)}: profit ${m0(p.profit)} on ${m0(p.revenue)} revenue (${pct(p.margin)} margin), ${int(p.units)} units"></rect><text x="${p.profit >= 0 ? x + w + 6 : zero + 6}" y="${y + 15}">${pct(p.margin)}</text>`;
  }).join('') + `<line x1="${zero}" x2="${zero}" y1="0" y2="${H}" stroke="var(--line)"/>`;
  $('#productBars').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Profit by product: ' + list.map(p => `${p.product} ${m0(p.profit)}${p.margin != null ? `, ${pct(p.margin, 0)} margin` : ''}`).join('; '))}">${svg}</svg><div class="legend"><span><i style="background:var(--c-profit)"></i>Margin 15% or more</span><span><i style="background:var(--warn)"></i>Under 15%</span><span><i style="background:var(--bad)"></i>Losing money</span></div>`;
}
// What one unit earns: average price in, each cost out, and the price where profit would be zero.
// units against the same number of days before (last 30 / 90 days views only)
function unitTrend(p) {
  if (!state.prevUnits) return '';
  const before = state.prevUnits.get(p.key) || 0;
  if (!before) return p.units ? '<span class="trend">new</span>' : '';
  const ch = (p.units - before) / before;
  if (Math.abs(ch) < 0.1) return '';
  return `<span class="trend ${ch > 0 ? 'up' : 'down'}" title="${int(before)} in the ${state.range.mode} days before">${ch > 0 ? '▲' : '▼'} ${Math.abs(ch * 100).toFixed(0)}%</span>`;
}
// say so when refunds eat noticeably more of a product's sales than the shop's
function refundNote(p) {
  const t = state.lastResult?.totals; if (!t || !p.refunds) return '';
  const all = state.lastResult.products, shopRef = all.reduce((a, x) => a + x.refunds, 0), shopRev = all.reduce((a, x) => a + x.revenue, 0);
  const rate = p.refunds / (p.revenue + p.refunds), shop = shopRef / (shopRev + shopRef);
  if (rate < 0.03 || rate < shop * 1.5) return '';
  return `<p class="fine"><strong class="neg">Refunds took ${pct(rate, 0)} of this product's sales</strong>, against ${pct(shop, 1)} for the shop as a whole. Worth checking for breakage, or a listing that promises more than the item delivers.</p>`;
}
function unitHTML(p) {
  const u = p.units || 1;
  const price = (p.gross - p.discounts) / u, ship = p.shippingCharged / u, refunds = p.refunds / u;
  const fees = p.fees / u, cogs = p.cogs / u, label = p.shipCost / u, pack = p.packaging / u, profit = p.profit / u;
  const feeRate = p.revenue > 0 ? p.fees / (p.revenue + p.refunds) : 0;
  const breakeven = Math.max(0, price - profit / Math.max(0.5, 1 - feeRate));
  const row = (l, v, neg) => `<li><span>${l}</span><span class="num ${neg ? 'neg' : ''}">${neg ? '−' : ''}${m2(Math.abs(v))}</span></li>`;
  return `<div class="unit"><ul class="waterfall">${row('Average price after discounts', price)}${ship > 0.005 ? row('Shipping the buyer paid', ship) : ''}${refunds > 0.005 ? row('Refunds', refunds, true) : ''}${row('Platform and payment fees', fees, true)}${p.hasCost ? row('Product cost', cogs, true) : '<li><span>Product cost</span><span class="num">not entered</span></li>'}${row('Shipping label', label, true)}${pack > 0.005 ? row('Packaging', pack, true) : ''}<li class="total"><span>Profit per unit</span><span class="num ${profit < 0 ? 'neg' : ''}">${m2(profit)}</span></li></ul>
  ${refundNote(p)}<p class="fine">${p.hasCost ? `At these costs, a price of about <strong>${m2(breakeven)}</strong> would only break even. ` : ''}${int(p.units)} units in ${int(p.orders)} orders. Shipping and fees are this product's share of each order it was in.</p></div>`;
}
$('#productTable').addEventListener('click', e => {
  const x = e.target.closest('button.expand');
  if (x) { const k = x.dataset.x; state.expanded.has(k) ? state.expanded.delete(k) : state.expanded.add(k); renderProducts(state.lastResult); return; }
  const th = e.target.closest('th[data-sort]'); if (!th) return;
  const k = th.dataset.sort;
  state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : (k === 'product' ? 1 : -1) };
  renderProducts(state.lastResult);
});
$('#productTable').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('th[data-sort]')) { e.preventDefault(); e.target.click(); } });
$('#print').addEventListener('click', () => window.print());
$('#productSearch').addEventListener('input', e => { state.search = e.target.value; renderProducts(state.lastResult); });
$('#exportMonths').addEventListener('click', () => {
  const r = state.lastResult; if (!r) return;
  const f = (x) => (x || 0).toFixed(2);
  const rows = [['month', 'orders', 'units', 'revenue', 'refunds', 'fees', 'product_cost', 'shipping_labels', 'packaging', 'profit', 'fixed_and_shop_costs', 'profit_after_those'],
    ...r.months.map(m => [m.month, m.orders, m.units, f(m.revenue), f(m.refunds), f(m.fees), f(m.cogs), f(m.shipCost), f(m.packaging), f(m.profit), f(m.shopCosts), f(m.profitAfterFixed)])];
  download('profit-by-month.csv', toCSV(rows), 'text/csv');
});
$('#exportProducts').addEventListener('click', () => {
  const r = state.lastResult; if (!r) return;
  const rows = [['sku', 'product', 'units', 'revenue', 'platform_fees', 'product_cost', 'shipping_labels', 'packaging', 'refunds', 'profit', 'margin', 'profit_per_unit', 'has_cost'],
    ...r.products.map(p => [p.sku, p.product, p.units, p.revenue.toFixed(2), p.fees.toFixed(2), p.cogs.toFixed(2), p.shipCost.toFixed(2), p.packaging.toFixed(2), p.refunds.toFixed(2), p.profit.toFixed(2), p.margin == null ? '' : p.margin.toFixed(4), p.profitPerUnit == null ? '' : p.profitPerUnit.toFixed(2), p.hasCost ? 'yes' : 'no'])];
  download('profit-by-product.csv', toCSV(rows));
});

// ---------- discount codes ----------
function renderCodes(r) {
  const used = r.codes.filter(c => c.code !== '(no code)');
  $('#codesCard').hidden = !used.length;
  const base = r.codes.find(c => c.code === '(no code)');
  $('#codesTable tbody').innerHTML = r.codes.map(c => {
    const worse = base && c !== base && c.profitPerOrder < base.profitPerOrder;
    return `<tr><td>${c.code === '(no code)' ? '<em>No code</em>' : esc(c.code)}</td><td class="num">${int(c.orders)}</td><td class="num">${c.discount ? m0(c.discount) : '–'}</td><td class="num">${m2(c.aov)}</td><td class="num ${c.profitPerOrder < 0 ? 'neg' : worse ? 'low' : ''}">${m2(c.profitPerOrder)}</td><td class="num">${m0(c.profit)}</td></tr>`;
  }).join('');
}

// ---------- reorder ----------
const ST = { out: ['Out of stock', 'st-out'], now: ['Reorder now', 'st-now'], soon: ['Reorder soon', 'st-soon'], ok: ['OK', 'st-ok'], idle: ['No recent sales', 'st-idle'] };
function renderReorder(r) {
  const ro = r.reorder;
  const withStock = ro.rows.length;
  $('#reorderNote').textContent = withStock
    ? `Based on sales in the ${ro.velocityDays} days up to ${dateLabel(ro.asOf)}, the newest order in your files. “Order” is how many to buy so you don't run out before the next delivery and have ${state.settings.coverDays} days of stock after it arrives.`
    : 'Add stock on hand in the product table to get reorder alerts.';
  // money sitting on the shelf: stock times unit cost, and the part with no recent sales
  let tied = 0, idle = 0, idleN = 0;
  for (const x of ro.rows) {
    const c = state.costs.find(k => (k.sku ? 'sku:' + k.sku.trim().toLowerCase() : 'name:' + normName(k.product)) === x.key);
    if (!c || c.unitCost == null || !(x.stock > 0)) continue;
    tied += x.stock * c.unitCost;
    if (x.status === 'idle') { idle += x.stock * c.unitCost; idleN++; }
  }
  if (tied > 0) $('#reorderNote').textContent += ` The stock you have on hand cost about ${m0(tied)}${idleN ? `, and ${m0(idle)} of it is ${idleN} product${idleN > 1 ? 's' : ''} with no sales in that time` : ''}.`;
  $('#reorderTable tbody').innerHTML = ro.rows.map(x => `<tr><td><span class="status ${ST[x.status][1]}">${ST[x.status][0]}</span></td><td class="name">${esc(x.product)}<span class="skutag">${esc(x.sku)}</span></td>
    <td class="num">${int(x.stock)}</td><td class="num">${x.perWeek ? x.perWeek.toFixed(1) : '0'}</td><td class="num">${isFinite(x.daysLeft) ? Math.max(0, Math.floor(x.daysLeft)) : '–'}</td><td class="num">${int(x.leadDays)}</td><td class="num"><strong>${x.suggested && ['out', 'now', 'soon'].includes(x.status) ? int(x.suggested) : '–'}</strong></td></tr>`).join('');
}
$('#exportReorder').addEventListener('click', () => {
  const r = state.lastResult; if (!r) return;
  download('reorder-list.csv', toCSV([['status', 'sku', 'product', 'stock', 'units_per_week', 'days_left', 'lead_time_days', 'suggested_order'], ...r.reorder.rows.map(x => [ST[x.status][0], x.sku, x.product, x.stock, x.perWeek.toFixed(2), isFinite(x.daysLeft) ? Math.floor(x.daysLeft) : '', x.leadDays, x.suggested])]));
});

// ---------- helpers ----------
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
let toastEl;
function toast(msg) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'tip'; toastEl.setAttribute('role', 'status'); toastEl.style.cssText = 'left:50%;bottom:24px;transform:translateX(-50%);position:fixed;max-width:90vw;font-size:.9rem;padding:10px 14px'; document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toastEl._t); toastEl._t = setTimeout(() => { toastEl.hidden = true; }, 4200);
}
// tooltips for anything with data-tip
const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; document.body.appendChild(tip);
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('[data-tip]');
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.dataset.tip; tip.hidden = false;
  const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  tip.style.left = x + 'px'; tip.style.top = (e.clientY + 16) + 'px';
});
document.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { const el = e.target.closest?.('[data-tip]'); if (el) { tip.textContent = el.dataset.tip; tip.hidden = false; tip.style.left = Math.min(e.clientX, window.innerWidth - 250) + 'px'; tip.style.top = (e.clientY - 50) + 'px'; } else tip.hidden = true; } });

load();
// ?sample, ?sample=etsy, and optionally &range=30 or &range=90 to open on that view
const qs = new URLSearchParams(location.search);
const openRange = () => { const r = qs.get('range'); if (r === '30' || r === '90') document.querySelector(`#rangeSeg button[data-range="${r}"]`)?.click(); };
if (qs.get('sample') === 'etsy') loadSample('etsy').then(openRange);
else if (qs.has('sample')) loadSample('shopify').then(openRange);
