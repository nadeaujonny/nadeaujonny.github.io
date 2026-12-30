// Data migration engine: map legacy columns to a load template, clean values, validate, match duplicates, reconcile.
// No browser code here.
export { parseCsv, toCsv, day, iso } from './csv.js';
import { day, iso } from './csv.js';

const F = (name, type, o = {}) => ({ name, type, aliases: [], ...o });
export const TEMPLATES = {
  vendors: { label: 'Vendors', key: ['vendor_id'], fields: [
    F('vendor_id', 'text', { req: 1, max: 10, upper: 1, aliases: ['vend_no', 'supplier', 'supplier_id', 'vendor'] }), F('name', 'text', { req: 1, max: 40, aliases: ['vendor_name', 'supplier_name', 'vend_name', 'company'] }),
    F('address', 'text', { max: 40, aliases: ['addr1', 'street', 'address_1'] }), F('city', 'text', { max: 25 }), F('state', 'code', { upper: 1, allowed: 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' ') }),
    F('zip', 'zip', { aliases: ['postal', 'zip_code', 'postal_code'] }), F('email', 'email', { max: 60, aliases: ['e_mail', 'contact_email'] }), F('terms', 'code', { req: 1, upper: 1, allowed: ['NET30', 'NET45', 'NET60', '2-10-N30', 'COD', 'PREPAID'], aliases: ['pay_terms', 'payment_terms'] }), F('active', 'code', { req: 1, upper: 1, allowed: ['Y', 'N'], aliases: ['status', 'active_flag'] })] },
  items: { label: 'Items', key: ['item_id'], fields: [
    F('item_id', 'text', { req: 1, max: 20, upper: 1, aliases: ['part_no', 'part_number', 'part', 'item_no', 'item'] }), F('description', 'text', { req: 1, max: 40, aliases: ['desc', 'part_desc', 'item_desc'] }), F('uom', 'code', { req: 1, upper: 1, allowed: ['EA', 'FT', 'LB', 'RL', 'KT', 'GL'], aliases: ['unit', 'um', 'u_m', 'unit_of_measure'] }),
    F('make_buy', 'code', { req: 1, upper: 1, allowed: ['M', 'B'], aliases: ['source', 'mb', 'm_b', 'type'] }), F('vendor_id', 'text', { upper: 1, ref: 'vendors', aliases: ['vend_no', 'supplier', 'primary_vendor', 'pref_vendor'] }), F('lead_days', 'int', { min: 0, max: 730, aliases: ['lead_time', 'lt_days', 'lt'] }),
    F('std_cost', 'number', { req: 1, min: 0, aliases: ['cost', 'unit_cost', 'standard_cost'] }), F('on_hand', 'number', { req: 1, min: 0, aliases: ['qty_oh', 'qoh', 'on_hand_qty', 'stock'] })],
    total: ['On-hand value', r => r.std_cost * r.on_hand] },
  boms: { label: 'Bills of material', key: ['parent_id', 'component_id'], fields: [
    F('parent_id', 'text', { req: 1, upper: 1, ref: 'items', aliases: ['parent', 'assembly', 'assy', 'parent_part'] }), F('component_id', 'text', { req: 1, upper: 1, ref: 'items', aliases: ['component', 'child', 'comp', 'comp_part'] }), F('qty_per', 'number', { req: 1, min: 0, above: 1, aliases: ['qty', 'quantity', 'usage'] })],
    total: ['Total quantity per', r => r.qty_per] },
  pos: { label: 'Open purchase orders', key: ['po_number', 'line'], fields: [
    F('po_number', 'text', { req: 1, max: 12, upper: 1, aliases: ['po', 'po_no', 'order_no'] }), F('line', 'int', { req: 1, min: 1, aliases: ['line_no', 'ln', 'po_line'] }), F('vendor_id', 'text', { req: 1, upper: 1, ref: 'vendors', aliases: ['vend_no', 'supplier', 'vendor'] }), F('item_id', 'text', { req: 1, upper: 1, ref: 'items', aliases: ['part_no', 'part', 'item'] }),
    F('qty_open', 'number', { req: 1, min: 0, above: 1, aliases: ['open_qty', 'qty', 'balance'] }), F('unit_price', 'number', { req: 1, min: 0, aliases: ['price', 'cost'] }), F('due_date', 'date', { req: 1, aliases: ['due', 'need_date', 'req_date'] })],
    total: ['Open PO value', r => r.qty_open * r.unit_price] },
};
export const ORDER = ['vendors', 'items', 'boms', 'pos'];
const SYN = { // everyday legacy spellings; anything else becomes a question for the user
  uom: { EACH: 'EA', PC: 'EA', PCS: 'EA', FEET: 'FT', FOOT: 'FT', LBS: 'LB', ROLL: 'RL', KIT: 'KT', GAL: 'GL' }, make_buy: { MAKE: 'M', BUY: 'B', MFG: 'M', PURCH: 'B', P: 'B' },
  active: { YES: 'Y', NO: 'N', ACTIVE: 'Y', INACTIVE: 'N', A: 'Y', I: 'N', '1': 'Y', '0': 'N' }, terms: { 'NET 30': 'NET30', N30: 'NET30', '30 DAYS': 'NET30', 'NET 45': 'NET45', N45: 'NET45', 'NET 60': 'NET60', N60: 'NET60', '2% 10 NET 30': '2-10-N30', '2/10 N30': '2-10-N30', 'C.O.D.': 'COD', 'PRE-PAID': 'PREPAID' },
};
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Match legacy column names to template fields: exact name, then known aliases. Each column is used once. */
export function autoMap(head, key) {
  const map = {}, used = new Set();
  for (const pass of [f => [f.name], f => f.aliases]) for (const f of TEMPLATES[key].fields) {
    if (map[f.name]) continue;
    const h = head.find(x => !used.has(x) && pass(f).includes(slug(x)));
    if (h) { map[f.name] = h; used.add(h); }
  }
  return map;
}

export function parseNumber(s) {
  let t = String(s).trim(), neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (/^[^-].*-$/.test(t)) { neg = true; t = t.slice(0, -1); } // trailing minus, as old systems print it
  t = t.replace(/[$\s]/g, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return (neg ? -1 : 1) * Number(t);
}
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function parseDate(s) {
  const t = String(s).trim();
  let m = /^(\d{1,2})[- ]([a-z]{3})[a-z]*[- ,]+(\d{2,4})$/i.exec(t);
  if (m && MON[m[2].toLowerCase()]) return day(`${m[3].length === 2 ? '20' + m[3] : m[3]}-${MON[m[2].toLowerCase()]}-${m[1]}`);
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(t))) return day(`${m[1]}-${m[2]}-${m[3]}`);
  if (/^\d{5}(\.\d+)?$/.test(t)) return Math.floor(+t) - 25569; // Excel serial number
  if (/^\d{4}-\d{1,2}-\d{1,2}([T ].*)?$/.test(t) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(t)) return day(t);
  return null;
}

/** Clean one value for one field. Returns the load value, a note when it was changed, and an error when it can't load. */
export function clean(raw, f, valueMap = {}) {
  const before = String(raw ?? '');
  let v = before.replace(/[\u00a0\t\r\n]+/g, ' ').trim().replace(/ {2,}/g, ' ');
  if (/^(null|n\/a|none|#n\/a|\.|-)$/i.test(v)) v = '';
  const out = (value, error) => ({ value, error: error || null, changed: !error && String(value) !== before });
  if (v === '') return out('', f.req ? 'Required, but blank' : null);
  if (f.upper) v = v.toUpperCase();
  if (f.type === 'code') {
    const mapped = valueMap[f.name]?.[v];
    if (mapped === '' && !f.req) return out('');
    if (mapped) v = mapped; else if (!f.allowed.includes(v)) v = SYN[f.name]?.[v] ?? v;
    return f.allowed.includes(v) ? out(v) : out(v, `"${v}" is not an allowed ${f.name}`);
  }
  if (f.type === 'number' || f.type === 'int') {
    const n = parseNumber(v);
    if (n == null) return out(v, `"${v}" is not a number`);
    if (f.type === 'int' && !Number.isInteger(n)) return out(v, `${n} should be a whole number`);
    if (f.min != null && n < f.min) return out(n, `${n} is below ${f.min}`);
    if (f.above && n === 0) return out(n, 'Zero is not allowed');
    if (f.max != null && n > f.max) return out(n, `${n} is above ${f.max}`);
    return { value: n, error: null, changed: v !== before || String(n) !== v.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') };
  }
  if (f.type === 'date') { const d = parseDate(v); return d == null ? out(v, `"${v}" is not a date`) : out(iso(d)); }
  if (f.type === 'zip') {
    if (/^\d{4}$/.test(v)) return out('0' + v); // Excel drops the leading zero
    return /^\d{5}(-\d{4})?$/.test(v) ? out(v) : out(v, `"${v}" is not a ZIP code`);
  }
  if (f.type === 'email') { v = v.toLowerCase(); return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(v) ? out(v) : out(v, `"${v}" is not an email address`); }
  if (f.max && v.length > f.max) return out(v, `${v.length} characters, the limit is ${f.max}`);
  return out(v);
}

// ---- duplicate vendors ----
const normName = (s) => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, '').replace(/\b(inc|incorporated|llc|ltd|co|corp|corporation|company|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
const normAddr = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\bstreet\b/g, 'st').replace(/\bavenue\b/g, 'ave').replace(/\bboulevard\b/g, 'blvd').replace(/\broad\b/g, 'rd').replace(/\bdrive\b/g, 'dr').replace(/\s+/g, ' ').trim();
const pairsOf = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
/** Dice score on letter pairs, 0 to 1. The letter pairs can be passed in when many names are compared. */
export function similarity(a, b, pa = pairsOf(a), pb = pairsOf(b)) {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  let same = 0;
  for (const [g, n] of pa) { const k = pb.get(g); if (k) same += Math.min(n, k); }
  return 2 * same / (a.length + b.length - 2);
}
/** Pairs that look like the same vendor, with the reason. Nothing is merged until a person says so. */
export function findDuplicates(rows) {
  const v = rows.map(r => ({ r, n: normName(r.name), a: normAddr(r.address) })).filter(x => x.n), out = [];
  for (const x of v) { x.p = pairsOf(x.n); x.len = Math.max(1, x.n.length - 1); }
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
    const x = v[i], y = v[j], addr = x.a && x.a === y.a && x.r.zip === y.r.zip, mail = x.r.email && x.r.email === y.r.email, need = addr || mail ? .55 : .9;
    if (2 * Math.min(x.len, y.len) / (x.len + y.len) < need) continue; // too different in length to reach the score
    const s = similarity(x.n, y.n, x.p, y.p);
    if (s < need) continue;
    const why = [s === 1 ? 'same name' : s >= .8 ? 'similar name' : '', addr ? 'same address' : '', mail ? 'same email' : ''].filter(Boolean);
    out.push({ a: x.r.vendor_id, b: y.r.vendor_id, score: s, why: why.join(', ') });
  }
  return out.sort((x, y) => y.score - x.score);
}

/**
 * Run the whole migration.
 * job.files[key] = { head, rows }, job.maps[key] = { field: column }, job.values[key][field][LEGACY] = 'NEW',
 * job.fixes['key|rowIndex|field'] = typed value, job.merge[oldVendor] = keptVendor, job.drop = Set of 'key|rowIndex' left behind on purpose
 */
export function run(job) {
  const res = {};
  const kept = (id) => { let n = 0; while (job.merge?.[id] && n++ < 50) id = job.merge[id]; return id; };
  for (const key of ORDER) {
    const file = job.files[key], t = TEMPLATES[key], map = job.maps[key] || {};
    const r = res[key] = { rows: [], errors: [], changes: 0, changeBy: {}, merged: [], dropped: [], unmapped: [] };
    if (!file) { r.missing = true; continue; }
    r.unmapped = t.fields.filter(f => f.req && !map[f.name]).map(f => f.name);
    file.rows.forEach((src, i) => {
      if (job.drop?.has(`${key}|${i}`)) { r.dropped.push(i); return; }
      const row = {}, errs = [];
      for (const f of t.fields) {
        const typed = job.fixes?.[`${key}|${i}|${f.name}`];
        const c = clean(typed ?? (map[f.name] ? src[map[f.name]] : ''), f, job.values?.[key]);
        row[f.name] = c.value;
        if (c.error) errs.push({ field: f.name, msg: c.error, kind: c.error.startsWith('Required') ? 'Missing value' : f.type === 'code' ? 'Unknown code' : /limit/.test(c.error) ? 'Too long' : 'Bad value' });
        else if (c.changed || typed != null) { r.changes++; r.changeBy[f.name] = (r.changeBy[f.name] || 0) + 1; }
      }
      if (key === 'vendors' && job.merge?.[row.vendor_id]) { r.merged.push(i); return; }
      for (const f of t.fields) if (f.ref === 'vendors' && row[f.name]) { const k = kept(row[f.name]); if (k !== row[f.name]) { row[f.name] = k; r.repointed = (r.repointed || 0) + 1; } }
      r.rows.push({ i, row, errs });
    });
    // unique keys: every copy after the first is an error
    const seen = new Map();
    for (const x of r.rows) {
      const k = t.key.map(f => x.row[f]).join(' / ');
      if (t.key.some(f => x.row[f] === '')) continue;
      if (seen.has(k)) x.errs.push({ field: t.key[t.key.length - 1], msg: `${k} is already on row ${seen.get(k) + 2}`, kind: 'Duplicate key' }); else seen.set(k, x.i);
    }
    // references must exist in the legacy file, and must load themselves
    for (const f of t.fields) if (f.ref && !res[f.ref].missing) {
      const good = new Set(), all = new Set(), id = TEMPLATES[f.ref].key[0];
      for (const x of res[f.ref].rows) { all.add(x.row[id]); if (!x.errs.length) good.add(x.row[id]); }
      for (const x of r.rows) {
        const v = x.row[f.name];
        if (!v || good.has(v)) continue;
        x.errs.push(all.has(v) ? { field: f.name, msg: `${v} is held back in ${TEMPLATES[f.ref].label}`, kind: 'Waits on another row' } : { field: f.name, msg: `${v} is not in ${TEMPLATES[f.ref].label}`, kind: 'Missing reference' });
      }
    }
    if (key === 'items') for (const x of r.rows) if (x.row.make_buy === 'B' && x.row.vendor_id === '') x.errs.push({ field: 'vendor_id', msg: 'A purchased item needs a vendor', kind: 'Missing value' });
    if (key === 'boms') {
      const kids = new Map(); for (const x of r.rows) { if (!kids.has(x.row.parent_id)) kids.set(x.row.parent_id, []); kids.get(x.row.parent_id).push(x); }
      const reaches = (from, to, seen = new Set()) => from === to || (!seen.has(from) && (seen.add(from), (kids.get(from) || []).some(x => reaches(x.row.component_id, to, seen))));
      for (const x of r.rows) if (x.row.parent_id && x.row.component_id && reaches(x.row.component_id, x.row.parent_id)) x.errs.push({ field: 'component_id', msg: `${x.row.component_id} contains ${x.row.parent_id}, so the BOM loops`, kind: 'BOM loop' });
    }
    r.good = r.rows.filter(x => !x.errs.length);
    r.errors = r.rows.filter(x => x.errs.length);
    // control total: legacy side is read straight from the file, before any cleaning
    if (t.total) {
      const val = (src, f) => map[f] ? parseNumber(src[map[f]] ?? '') ?? 0 : 0;
      const legacyRow = (src) => t.total[1](Object.fromEntries(t.fields.filter(f => f.type === 'number').map(f => [f.name, val(src, f.name)])));
      const sum = (a) => a.reduce((s, x) => s + x, 0), at = (i) => legacyRow(file.rows[i]);
      r.total = { label: t.total[0], legacy: sum(file.rows.map(legacyRow)), load: sum(r.good.map(x => t.total[1](x.row))), held: sum(r.errors.map(x => at(x.i))), dropped: sum(r.dropped.map(at)) };
      r.total.expected = r.total.legacy - r.total.held - r.total.dropped;
      r.total.diff = r.total.load - r.total.expected; // zero unless someone typed over a quantity or price
    }
    r.count = { legacy: file.rows.length, load: r.good.length, held: r.errors.length, merged: r.merged.length, dropped: r.dropped.length };
  }
  return res;
}
/** Legacy codes with no home in the new system, with counts, so one answer fixes every row. */
export function unknownCodes(res) {
  const m = new Map();
  for (const key of ORDER) for (const x of res[key].errors || []) for (const e of x.errs) if (e.kind === 'Unknown code') {
    const k = `${key}|${e.field}|${x.row[e.field]}`; m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m].map(([k, n]) => { const [key, field, value] = k.split('|'); return { key, field, value, n }; }).sort((a, b) => b.n - a.n);
}

/** Put a newer extract of one file into a job. Column mapping, code translations and vendor merges carry over where they still apply; fixes typed on single rows do not. */
export function reload(job, k, file) {
  const old = Object.fromEntries(Object.entries(job.maps[k] || {}).filter(([, h]) => h === undefined || file.head.includes(h))); // undefined: the user chose not to map it
  const maps = { ...job.maps, [k]: { ...autoMap(file.head, k), ...old } };
  const ids = k === 'vendors' ? new Set(file.rows.map(r => String(r[maps.vendors.vendor_id] ?? '').replace(/\s+/g, ' ').trim().toUpperCase())) : null;
  return { ...job, maps, files: { ...job.files, [k]: file }, fixes: Object.fromEntries(Object.entries(job.fixes).filter(([q]) => !q.startsWith(k + '|'))),
    drop: new Set([...job.drop].filter(x => !x.startsWith(k + '|'))), merge: ids ? Object.fromEntries(Object.entries(job.merge).filter(([a, b]) => ids.has(a) && ids.has(b))) : job.merge };
}
