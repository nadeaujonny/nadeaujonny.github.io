// Works out which of the people a business paid need a Form 1099, from an export of its payments.
// No page code in here, so the tests run it in Node.
import { findTable, money, date, isDayFirst, cents, total, norm } from '../../business-tools/kit/kit.js';

// From the IRS Instructions for Forms 1099-MISC and 1099-NEC (2025 and 2026 revisions). Amounts are "this much or more".
export const YEARS = {
  2025: { services: 600, rent: 600, medical: 600, other: 600, attorney: 600, settlement: 600, royalty: 10, due: '2026-02-02', miscPaper: '2026-03-02', miscEfile: '2026-03-31' },
  2026: { services: 2000, rent: 2000, medical: 2000, other: 2000, attorney: 2000, settlement: 600, royalty: 10, due: '2027-02-01', miscPaper: '2027-03-01', miscEfile: '2027-03-31' },
};
export const KINDS = {
  services: { label: 'Work or services', form: '1099-NEC', box: (y) => y >= 2026 ? '1a' : '1' },
  attorney: { label: 'Attorney’s fees', form: '1099-NEC', box: (y) => y >= 2026 ? '1a' : '1', corpsToo: true },
  settlement: { label: 'Settlement paid through an attorney', form: '1099-MISC', box: () => '10', corpsToo: true },
  rent: { label: 'Rent', form: '1099-MISC', box: () => '1' },
  medical: { label: 'Medical or health care', form: '1099-MISC', box: () => '6', corpsToo: true },
  royalty: { label: 'Royalties', form: '1099-MISC', box: () => '2' },
  other: { label: 'Prizes and other income', form: '1099-MISC', box: () => '3' },
  none: { label: 'Goods, bills or not a contractor' },
};
export const TYPES = {
  unknown: 'Don’t know yet', person: 'Person or sole proprietor', llc: 'LLC, single owner', partner: 'Partnership or LLC taxed as one', corp: 'Corporation (C or S)', llccorp: 'LLC taxed as a corporation', exempt: 'Nonprofit or government', foreign: 'Not a US person (W-8)',
};
export const METHODS = { check: 'Check', ach: 'Bank transfer', cash: 'Cash', card: 'Card', app: 'PayPal, Venmo or similar', unknown: 'Not stated' };
const COUNTS = { check: true, ach: true, cash: true, unknown: true, card: false, app: false };

// ---------- reading ----------
const WANT = {
  date: [/^(payment |transaction |trans |check |posting |post )?date( paid)?$/, /\bdate\b/],
  payee: [/^(payee|vendor|supplier|contractor|paid to|pay to)( name| display name)?$/, /^(payee|vendor|supplier|contractor)/, /^(name|contact|contact name)$/, /^(description|details|memo description|transaction details|narrative)$/, /description/],
  amount: [/^(amount|total|payment amount|amount paid|paid amount|net amount|gross)( usd| paid)?$/, /^(debit|withdrawals?|money out|paid out|payments?)$/, /amount/],
  method: [/^(payment method|method|pay method|payment type|paid by|how paid)$/, /^(transaction type|trans type|type)$/, /method/],
  account: [/^(account|account name|paid from|from account|bank account|payment account)$/],
  category: [/^(category|expense account|split|split account|expense category|item split account|purpose|gl account)$/, /category/],
  memo: [/^(memo|notes?|memo description|description|reference)$/],
  num: [/^(num|no|check no|check number|check #|ref no|number|check or slip #)$/],
  credit: [/^(credit|deposits?|money in|paid in)$/],
};
export function readPayments(rows, override) {
  const t = findTable(rows, WANT, ['amount', 'date']); if (!t || !t.has && !override) return { ok: false, table: t, payments: [] };
  const c = override || t.cols, body = rows.slice(t.row + 1), get = (r, k) => c[k] === undefined ? '' : String(r[c[k]] ?? '').trim();
  const df = isDayFirst(body.map(r => get(r, 'date')));
  let group = null, grouped = false; const out = [], left = { bills: 0, noDate: 0 };
  // QuickBooks "Transaction List by Vendor" puts the vendor on a line of its own above its payments
  for (const r of body) {
    const filled = r.map((v, i) => [String(v ?? '').trim(), i]).filter(x => x[0]);
    if (!filled.length) continue;
    const d = date(get(r, 'date'), df), a = money(get(r, 'amount')), firstCell = filled[0][0];
    if (/^(grand )?total\b/i.test(firstCell)) { continue; }
    if (!d) { if (filled.length <= 2 && !/^\W*$/.test(firstCell) && (a === null || filled.length === 1)) { group = firstCell.replace(/\s*\(\d+\)$/, ''); grouped = true; } else if (a !== null) left.noDate++; continue; }
    const cr = c.credit !== undefined ? money(get(r, 'credit')) : null;
    const amt = a === null ? (cr === null ? null : -Math.abs(cr)) : a; if (amt === null || !amt) continue;
    const method = get(r, 'method'), acct = get(r, 'account'), typ = norm(method);
    // a bill is not a payment; the bill payment that settles it is on its own row
    if (/^(bill|vendor credit|purchase order|estimate|journal entry|expense claim|invoice)$/.test(typ)) { left.bills++; continue; }
    const payeeCol = get(r, 'payee');
    out.push({ date: d, payee: grouped && group && (!payeeCol || c.payee === undefined || norm(rows[t.row][c.payee]).match(/memo|desc/)) ? group : payeeCol, raw: payeeCol, amount: amt, method, account: acct, category: get(r, 'category'), memo: get(r, 'memo'), num: get(r, 'num') });
  }
  // money going out is negative in a bank file and positive in a payments report; whichever is more common is "paid"
  const neg = out.filter(p => p.amount < 0).length, flip = neg > out.length / 2;
  const heads = rows[t.row].map(norm), paypal = ['gross', 'fee', 'net'].every(h => heads.includes(h)); // PayPal's own activity file
  const isBank = c.payee !== undefined && /desc|detail|narrative/.test(norm(rows[t.row][c.payee]));
  let payments = out.map(p => ({ ...p, amount: flip ? -p.amount : p.amount }));
  if (isBank && flip) payments = payments.filter(p => p.amount > 0); // deposits in a bank file are sales, not refunds from vendors
  payments = payments.map((p, i) => ({ id: i, ...p, how: paypal ? 'app' : howPaid(p), name: payeeName(p) }));
  return { ok: payments.length > 0, table: t, cols: c, payments, left, grouped, isBank };
}
export function howPaid(p) {
  const m = norm(p.method), a = norm(p.account), d = norm([p.raw, p.memo].join(' '));
  if (/credit card|debit card|\bcard\b|visa|mastercard|amex|american express|discover/.test(m)) return 'card';
  if (/paypal|venmo|cash app|square|stripe/.test(m)) return 'app';
  if (/check|cheque/.test(m)) return /credit card|visa|mastercard|amex|\bcard\b/.test(a) ? 'card' : 'check';
  if (/ach|zelle|wire|transfer|direct deposit|eft|bill pay/.test(m)) return 'ach';
  if (/^cash$/.test(m)) return 'cash';
  if (/credit card|visa|mastercard|amex|american express|\bcard\b/.test(a)) return 'card';
  if (/paypal|venmo/.test(a)) return 'app';
  if (/^(check|chk|cheque)\b/.test(d)) return 'check';
  if (/\b(paypal|venmo|cash app)\b/.test(d)) return 'app';
  if (/\b(zelle|ach|wire|online transfer|bill pay(ment)?)\b/.test(d)) return 'ach';
  if (/\b(card purchase|debit card|pos purchase|purchase authorized)\b/.test(d)) return 'card';
  return p.num && /^\d{3,6}$/.test(p.num) ? 'check' : 'unknown';
}
export function payeeName(p) {
  let s = (p.payee || '').replace(/\s+/g, ' ').trim();
  if (!/zelle|venmo|paypal|\bach\b|wire|online|transfer|check|bill pay|payment to|\bDES:/i.test(s)) return s;
  if (/^(check|chk|cheque)\s*#?\s*\d*$/i.test(s)) return '';
  s = s.replace(/\s+DES:.*$/, '').replace(/;?\s*Conf# ?\w+$/i, '').replace(/\s+for\s+".*$/i, '').trim(); // Bank of America's wording
  return s.replace(/^(online |recurring |external |outgoing |domestic )*(zelle|venmo|paypal|ach|wire|transfer|bill pay(ment)?)?( (payment|transfer|debit|withdrawal|inst xfer|credit|out))*( to| \*)?\s*:?\s*/i, '').replace(/^\*/, '').replace(/\s+(on \d{1,2}\/\d{1,2}.*|ref ?#.*|conf(irmation)?#? ?.*|ppd id.*|web id.*|transaction ?#.*|jpm\w+|bac\w{8,})$/i, '').replace(/\s+\d{6,}\w*$/, '').trim() || s;
}

// ---------- vendors ----------
const SUFFIX = /\b(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|pllc|pc|p c|lp|llp|dba .*|the|and)\b/g;
export const nameKey = (s) => norm(s).replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim() || norm(s);
const NOT_CONTRACTOR = /\b(edison|electric|water|gas co|socalgas|pg e|utilit|verizon|at t|t mobile|spectrum|comcast|cox comm|amazon|amzn|costco|walmart|home depot|lowe s|lowes|target|staples|office depot|sysco|us foods|restaurant depot|webstaurant|uline|grainger|fedex|ups|usps|shell|chevron|exxon|arco|google|microsoft|adobe|apple|intuit|quickbooks|gusto|adp|paychex|payroll|irs|eftps|franchise tax|edd|department of|dept of|city of|county of|state of|insurance|state farm|geico|allstate|progressive|blue shield|kaiser|bank|credit card|loan|sba|visa|mastercard|american express|square inc|stripe|shopify|facebook|meta|yelp|mailchimp|zoom|dropbox|godaddy|squarespace|airlines|hotel|uber|lyft|starbucks)\b/;
const GOODS_CAT = /\b(utilit|suppl|inventory|cost of goods|materials|software|subscription|insurance|tax|payroll|wage|bank|fee|interest|loan|fuel|gas|travel|meals|postage|shipping|phone|internet|equipment|transfer|credit card|owner|draw|merchandise|food purchases|dues|license)/;
export function guessKind(name, cats) {
  const n = norm(name), c = norm(cats.join(' '));
  if (/\b(law|attorney|attorneys|legal|esq|lawyer)\b/.test(n) || /\b(legal|attorney)\b/.test(c)) return 'attorney';
  if (/\brent\b|\blease\b/.test(c) && !/equipment/.test(c) || /\b(realty|properties|property management|landlord)\b/.test(n) || /\brent\b/.test(n)) return 'rent';
  if (/\b(contract|contractor|subcontract|labor|professional|consult|repair|maintenance|cleaning|janitor|design|marketing|advertis|1099|outside service|freelance|bookkeep|accounting|photograph|landscap|music|entertain)/.test(c)) return 'services';
  if (/\b(medical|dental|health care|doctor)\b/.test(c)) return 'medical';
  if (/royalt/.test(c)) return 'royalty';
  if (NOT_CONTRACTOR.test(n) || GOODS_CAT.test(c)) return 'none';
  return 'services';
}
export function guessType(name) {
  if (/\b(inc|incorporated|corp|corporation)\b\.?$/i.test(name.trim().replace(/[.,]+$/, ''))) return 'corp';
  if (/\b(foundation|church|city of|county of|university|school district)\b/i.test(name)) return 'exempt';
  return 'unknown';
}
export function vendors(payments, year, known = {}, merges = {}) {
  const map = new Map(), nameless = [];
  for (const p of payments) {
    if (!p.date.startsWith(String(year))) continue;
    if (!p.name) { nameless.push(p); continue; }
    let k = nameKey(p.name); const seen = new Set(); while (merges[k] && !seen.has(k)) { seen.add(k); k = merges[k]; }
    const v = map.get(k) || { key: k, names: new Map(), payments: [] }; v.names.set(p.name, (v.names.get(p.name) || 0) + 1); v.payments.push(p); map.set(k, v);
  }
  const list = [...map.values()].map(v => {
    const name = [...v.names].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0], own = known[v.key] || {};
    const cats = [...new Set(v.payments.map(p => p.category).filter(Boolean))];
    return { ...v, name: own.name || name, cats, kind: own.kind || guessKind(name, cats), kindFrom: own.kind ? 'you' : 'guess', type: own.type || guessType(name), typeFrom: own.type ? 'you' : guessType(name) === 'unknown' ? '' : 'name', tin: own.tin || '', w9: !!own.w9, email: own.email || '', address: own.address || '', skip: own.skip || {}, note: own.note || '' };
  });
  return { list, nameless };
}
export const counts = (v, p) => v.skip?.[p.id] === undefined ? COUNTS[p.how] : !v.skip[p.id];

export function checkTin(s) {
  const d = String(s || '').replace(/\D/g, ''); if (!String(s || '').trim()) return { ok: false, empty: true };
  if (d.length !== 9) return { ok: false, why: `A tax ID has 9 digits; this has ${d.length}.` };
  if (/^(\d)\1{8}$/.test(d) || d === '123456789') return { ok: false, why: 'That looks like a placeholder, not a real tax ID.' };
  const ein = /^\d\d-?\d{7}$/.test(String(s).trim()) && /^\d\d-/.test(String(s).trim());
  if (!ein && /^\d{3}-\d\d-\d{4}$/.test(String(s).trim()) && (/^(000|666)/.test(d) || d.slice(3, 5) === '00' || d.slice(5) === '0000')) return { ok: false, why: 'No Social Security number starts or ends that way. Check it against the W-9.' };
  return { ok: true, digits: d, ein };
}

// ---------- the decision ----------
// Returns { status, form, box, amount, why }. status: file, w9, close, no
export function decide(v, year, asOf = null) {
  const R = YEARS[year], K = KINDS[v.kind], paid = total(v.payments.map(p => p.amount)), amount = total(v.payments.filter(p => counts(v, p)).map(p => p.amount)), byCard = (cents(paid) - cents(amount)) / 100;
  const base = { paid, amount, byCard, form: K.form || null, box: K.box ? K.box(year) : null, limit: R[v.kind] ?? null };
  const no = (why) => ({ ...base, status: 'no', why });
  if (v.kind === 'none') return no('Goods, utilities, insurance and the like don’t go on a 1099.');
  if (v.type === 'exempt') return no('Payments to nonprofits and government bodies are exempt.');
  if (v.type === 'foreign') return { ...base, status: 'ask', why: 'Someone who isn’t a US person gives you a Form W-8, not a W-9, and the reporting is different (Form 1042-S). Ask your tax preparer.' };
  if ((v.type === 'corp' || v.type === 'llccorp') && !K.corpsToo) return no(v.typeFrom === 'name' ? 'The name says it is a corporation, and those are exempt. The W-9 settles it.' : 'Corporations are exempt for this kind of payment.');
  if (amount < base.limit) {
    if (byCard > 0 && paid >= base.limit) return no(`Only ${fmt(amount)} counts. The other ${fmt(byCard)} went by card or payment app, which the processor reports on a 1099-K.`);
    if (asOf && asOf.startsWith(String(year)) && amount >= base.limit * 0.8) return { ...base, status: 'close', why: `${fmt(base.limit - amount)} more this year would reach ${fmt(base.limit)}.` };
    return no(`Under the ${fmt(base.limit)} threshold for ${year}.`);
  }
  const tin = checkTin(v.tin), missing = [];
  if (v.type === 'unknown') missing.push('how they are taxed'); if (!tin.ok && !(tin.empty && v.w9)) missing.push(tin.empty ? 'their tax ID' : 'a valid tax ID');
  if (missing.length) return { ...base, status: 'w9', why: `Paid ${fmt(amount)}, so a ${K.form} is due unless the W-9 shows they are exempt. Missing: ${missing.join(' and ')}.` };
  return { ...base, status: 'file', why: `${fmt(amount)} is at or over the ${fmt(base.limit)} threshold.${byCard > 0 ? ` Another ${fmt(byCard)} paid by card or app is left off.` : ''}` };
}
const fmt = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

// Names that may be the same person: "J Smith Plumbing" and "J. Smith Plumbing LLC" already share a key,
// this finds typos and shortened names.
export function lookAlikes(list) {
  const out = [], toks = list.map(v => v.key.split(' ').filter(t => t.length > 1));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (list[i].kind === 'none' && list[j].kind === 'none') continue;
    const a = toks[i], b = toks[j]; if (!a.length || !b.length) continue;
    const small = a.length < b.length ? a : b, big = small === a ? b : a, hit = small.filter(t => big.some(u => same(t, u))).length;
    if (hit === small.length && (small.length > 1 || small[0].length > 5 && big.length <= 3)) out.push([list[i].key, list[j].key]);
  }
  return out;
}
function same(a, b) { if (a === b) return true; if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); }

// ---------- vendor list (optional second file) ----------
const VWANT = { name: [/^(vendor|payee|supplier|contractor|company|display|business|legal)?\s*name$/, /^(vendor|payee|supplier|contractor)$/, /name|vendor/], tin: [/^(tax id|tin|ein|ssn|tax identification number|business id no|business id|vendor tax id|social security no.*)$/, /\b(tin|ein|ssn|tax id)\b/], type: [/^(tax classification|entity type|classification|business type|entity)$/, /classification|entity/], w9: [/w ?9/], email: [/e ?mail/], address: [/^(address|street|billing address|street address|address 1)$/, /address/], city: [/^city$/], state: [/^(state|province)$/], zip: [/^(zip|postal)( code)?$/] };
export function readVendors(rows) {
  const t = findTable(rows, VWANT, ['name']); if (!t || !t.has || (t.cols.tin === undefined && t.cols.w9 === undefined && t.cols.type === undefined && t.cols.email === undefined && t.cols.address === undefined)) return null;
  const g = (r, k) => t.cols[k] === undefined ? '' : String(r[t.cols[k]] ?? '').trim(), out = {};
  for (const r of rows.slice(t.row + 1)) {
    const n = g(r, 'name'); if (!n || /^total/i.test(n)) continue; const ty = norm(g(r, 'type')), e = {};
    if (g(r, 'tin') && !/[x*]{3}/i.test(g(r, 'tin'))) e.tin = g(r, 'tin');
    if (/^(y|yes|true|x|on file|received|1)$/i.test(g(r, 'w9'))) e.w9 = true;
    if (ty) e.type = /llc.*(corp|c corp|s corp)|(corp).*llc/.test(ty) ? 'llccorp' : /corp|^c$|^s$|inc/.test(ty) ? 'corp' : /partner/.test(ty) ? 'partner' : /llc/.test(ty) ? 'llc' : /individual|sole|person/.test(ty) ? 'person' : /exempt|nonprofit|gov/.test(ty) ? 'exempt' : /foreign|w 8/.test(ty) ? 'foreign' : undefined;
    if (g(r, 'email')) e.email = g(r, 'email'); const ad = [g(r, 'address'), [g(r, 'city'), [g(r, 'state'), g(r, 'zip')].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', '); if (ad) e.address = ad;
    for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
    out[nameKey(n)] = { ...(out[nameKey(n)] || {}), ...e };
  }
  return out;
}
export function w9Email(v, d, business, year) {
  const first = /\b(llc|inc|corp|co|company|services|plumbing|studio|design|group|law|properties|realty)\b/i.test(v.name) ? 'there' : v.name.split(' ')[0];
  return { subject: `W-9 needed for ${year}: ${business || '[your business]'}`, body: `Hi ${first},\n\nThank you for your work this year. I'm getting our year-end tax forms ready, and I need a completed Form W-9 from you before I can finish yours.\n\nThe form is one page: https://www.irs.gov/pub/irs-pdf/fw9.pdf\n\nCould you send it back by [date]? It has your tax ID on it, so please don't email it as a plain attachment. A call, a secure link or paper is fine, whichever is easiest for you.\n\nIf anything about how your business is set up has changed this year, the W-9 is where to show it.\n\nThanks,\n[Your name]\n${business || '[Your business]'}` };
}
