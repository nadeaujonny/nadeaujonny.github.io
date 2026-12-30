// Compares two lists: what is in both, what is missing from each, and what doesn't agree. No page code in here.
import { money, date, isDayFirst, cents, norm, dayNo } from '../../business-tools/kit/kit.js';

// ---------- getting a table out of a file ----------
export function toTable(rows) {
  // the header is the first row where most cells are filled with words and the rows under it are as wide
  const width = Math.max(...rows.slice(0, 60).map(r => r.filter(v => v !== '').length)); let h = rows.findIndex(r => { const f = r.filter(v => v !== ''); return f.length >= Math.max(1, width * .6) && f.every(v => money(v) === null || /[a-z]{2}/i.test(v)) && f.filter(v => !date(v)).length === f.length; });
  const headless = h < 0; if (headless) h = -1; const n = Math.max(...rows.map(r => r.length)), seen = {}, heads = Array.from({ length: n }, (_, i) => { let t = headless ? '' : String(rows[h][i] ?? '').trim(); t = t || `Column ${i + 1}`; seen[t] = (seen[t] || 0) + 1; return seen[t] > 1 ? `${t} (${seen[t]})` : t; });
  const body = rows.slice(h + 1).filter(r => r.some(v => v !== '') && !/^(grand )?total\b/i.test(r.find(v => v !== '') || '')).map((r, i) => ({ i, cells: heads.map((_, j) => String(r[j] ?? '').trim()) }));
  const keep = heads.map((_, j) => body.some(r => r.cells[j] !== '')), cols = heads.map((name, j) => ({ j, name, ...typeOf(body.map(r => r.cells[j])) })).filter(c => keep[c.j]);
  return { cols, rows: body, skipped: h };
}
function typeOf(vals) {
  const v = vals.filter(x => x !== '').slice(0, 400); if (!v.length) return { type: 'text', unique: 0, filled: 0 };
  const d = v.filter(x => date(x) && !/^\d+$/.test(x)).length / v.length, m = v.filter(x => /^[-+($£€\s]*[\d.,]+[)\s-]*$/.test(x) && money(x) !== null).length / v.length, dec = v.filter(x => /[.,]\d\d\D*$|^[$£€(-]/.test(x)).length / v.length;
  return { type: d > .8 ? 'date' : m > .9 && dec > .3 ? 'money' : m > .9 ? 'number' : 'text', unique: new Set(v.map(x => x.toLowerCase())).size / v.length, filled: v.length / vals.length, dayFirst: isDayFirst(v) };
}
export const idKey = (s) => { let t = String(s ?? '').trim().toLowerCase(); if (/@/.test(t)) return t; t = t.replace(/[\s\-_./#]+/g, ''); return t.replace(/^0+(?=\w)/, ''); }; // "INV-0042" = "inv 0042", "0042" = "42"
const SUF = /\b(llc|inc|incorporated|corp|corporation|co|company|ltd|limited|the|and|mr|mrs|ms|dr)\b/g;
export const nameWords = (s) => { let t = String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (/^[^,]+,\s*[^,]+$/.test(t) && !/\b(llc|inc|corp|ltd|co)\b/i.test(t)) t = t.split(',').reverse().join(' '); return norm(t).replace(SUF, ' ').split(' ').filter(Boolean).sort(); };

// ---------- guessing how to match ----------
export function suggest(A, B) {
  const best = { id: null }, overlap = (a, b, f) => { const x = new Set(A.rows.map(r => f(r.cells[a.j])).filter(Boolean)), y = new Set(B.rows.map(r => f(r.cells[b.j])).filter(Boolean)); if (!x.size || !y.size) return 0; let n = 0; for (const k of x) if (y.has(k)) n++; return n / Math.min(x.size, y.size); };
  for (const a of A.cols) for (const b of B.cols) { if (a.type === 'date' || b.type === 'date' || a.type === 'money' || b.type === 'money' || a.unique < .6 || b.unique < .6) continue; const idish = (c) => /\b(id|no|num|number|sku|email|code|invoice|order|ref|barcode|upc|account)\b|#/.test(norm(c.name)); if ((a.type === 'number' && !idish(a) && a.unique < .98) || (b.type === 'number' && !idish(b) && b.unique < .98)) continue; const o = overlap(a, b, idKey), s = o + (norm(a.name) === norm(b.name) ? .08 : 0) + (idish(a) ? .08 : 0) + Math.min(a.unique, b.unique) * .5; if (o >= .3 && (!best.id || s > best.id.s)) best.id = { a: a.j, b: b.j, s, o, named: idish(a) || idish(b) }; }
  const pick = (T, type, re) => (T.cols.filter(c => c.type === type).sort((x, y) => re.test(norm(y.name)) - re.test(norm(x.name)))[0] || {}).j, amtRe = /^(amount|total|payment|net|debit|open balance|value)/;
  best.money = { a: { amount: pick(A, 'money', amtRe) ?? pick(A, 'number', amtRe), date: pick(A, 'date', /date|posted/), text: textCol(A) }, b: { amount: pick(B, 'money', amtRe) ?? pick(B, 'number', amtRe), date: pick(B, 'date', /date|posted/), text: textCol(B) } };
  best.name = { a: textCol(A), b: textCol(B) }; const okMoney = best.money.a.amount !== undefined && best.money.b.amount !== undefined;
  const dated = okMoney && best.money.a.date !== undefined && best.money.b.date !== undefined; best.mode = best.id && best.id.o >= .5 && (best.id.named || !dated) ? 'id' : okMoney && best.money.a.date !== undefined && best.money.b.date !== undefined ? 'money' : best.id ? 'id' : best.name.a !== undefined && best.name.b !== undefined ? 'name' : okMoney ? 'money' : 'id'; return best;
}
const textCol = (T) => (T.cols.filter(c => c.type === 'text').sort((x, y) => score(y) - score(x))[0] || {}).j;
const score = (c) => (/name|customer|client|vendor|payee|description|company|merchant/.test(norm(c.name)) ? 2 : 0) + c.unique + c.filled;
// Columns worth comparing once two rows are paired: same heading in both, or the same kind when there is only one
export function pairs(A, B, used = []) {
  const out = []; for (const a of A.cols) { if (used.includes('a' + a.j)) continue; const b = B.cols.find(b => !used.includes('b' + b.j) && norm(b.name) === norm(a.name) && !out.some(p => p.b === b.j)) || B.cols.find(b => !used.includes('b' + b.j) && !out.some(p => p.b === b.j) && a.type === b.type && ['money', 'date'].includes(a.type) && A.cols.filter(c => c.type === a.type).length === 1 && B.cols.filter(c => c.type === a.type).length === 1) || B.cols.find(b => !used.includes('b' + b.j) && !out.some(p => p.b === b.j) && ALIKE.some(g => g.test(norm(a.name)) && g.test(norm(b.name)))); if (b) out.push({ a: a.j, b: b.j, type: a.type === b.type ? a.type : [a.type, b.type].every(t => t === 'money' || t === 'number') ? 'money' : 'text' }); } return out;
}
const ALIKE = [/\b(qty|quantity|on hand|stock|count|units)\b/, /\b(price|unit price|cost|unit cost)\b/, /\b(phone|mobile|tel)\b/, /\b(email|e mail)\b/, /\b(zip|postal)\b/, /^(customer|client|name|company)( name)?$/];

export function same(x, y, type, tol = 0, dfA, dfB) {
  if (x === y) return true; if (type === 'money' || type === 'number') { const a = money(x), b = money(y); if (a === null || b === null) return (a ?? 0) === (b ?? 0) && (x === '' || y === '') && !(x + y).replace(/[0.,\s$]/g, ''); return Math.abs(cents(a) - cents(b)) <= Math.round(tol * 100); }
  if (type === 'date') { const a = date(x, dfA), b = date(y, dfB); return a !== null && a === b; } return norm(x) === norm(y);
}

// ---------- matching ----------
// opts: { mode, id: {a, b}, money: {a: {amount, date, text}, b: {...}}, name: {a, b}, days, tol, flip, combine }
export function match(A, B, opts) {
  const pairsOut = [], usedA = new Set(), usedB = new Set(), join = (as, bs, how, s = 1) => { pairsOut.push({ a: as.map(r => r.i), b: bs.map(r => r.i), how, s }); as.forEach(r => usedA.add(r.i)); bs.forEach(r => usedB.add(r.i)); }, dupes = { a: [], b: [] };
  if (opts.mode === 'id') {
    const idx = new Map(); for (const r of B.rows) { const k = idKey(r.cells[opts.id.b]); if (k) (idx.get(k) || idx.set(k, []).get(k)).push(r); } const seen = new Map();
    for (const r of A.rows) { const k = idKey(r.cells[opts.id.a]); if (!k) continue; seen.set(k, (seen.get(k) || 0) + 1); const l = idx.get(k)?.filter(x => !usedB.has(x.i)); if (l?.length) join([r], [l[0]], 'same ' + 'ID'); }
    dupes.a = [...seen].filter(([, n]) => n > 1).map(([k, n]) => ({ k, n })); dupes.b = [...idx].filter(([, l]) => l.length > 1).map(([k, l]) => ({ k, n: l.length }));
  }
  if (opts.mode === 'money') {
    const { a, b } = opts.money, ca = A.cols.find(c => c.j === a.date), cb = B.cols.find(c => c.j === b.date), f = opts.flip ? -1 : 1, tol = Math.round((opts.tol || 0) * 100), days = opts.days ?? 5;
    const rd = (T, c, col, sg) => T.rows.map(r => ({ r, i: r.i, v: money(r.cells[c.amount]), d: c.date === undefined ? null : date(r.cells[c.date], col?.dayFirst), w: c.text === undefined ? [] : words(r.cells[c.text]) })).filter(x => x.v !== null && x.v !== 0).map(x => ({ ...x, c: Math.round(cents(x.v) * sg) }));
    const LA = rd(A, a, ca, 1), LB = rd(B, b, cb, f), gap = (x, y) => x.d && y.d ? Math.abs(dayNo(x.d) - dayNo(y.d)) : a.date === undefined || b.date === undefined ? 0 : 999;
    const by = new Map(); for (const y of LB) (by.get(y.c) || by.set(y.c, []).get(y.c)).push(y);
    // every possible pair, best first: exact amount, then shared words, then nearest date
    const cand = []; for (const x of LA) for (let t = -tol; t <= tol; t++) for (const y of by.get(x.c + t) || []) { const g = gap(x, y); if (g <= days) cand.push({ x, y, s: likeness(x.w, y.w) * 6 - g * .5 - Math.abs(t) * .3, g }); }
    cand.sort((p, q) => q.s - p.s || p.x.i - q.x.i || p.y.i - q.y.i); for (const { x, y, g } of cand) if (!usedA.has(x.i) && !usedB.has(y.i)) join([x.r], [y.r], g ? `${g} ${g === 1 ? 'day' : 'days'} apart` : 'same day and amount', 1);
    if (opts.combine !== false) { const lone = () => [LA.filter(x => !usedA.has(x.i)), LB.filter(y => !usedB.has(y.i))]; let [ra, rb] = lone(); for (const x of ra) { const s = combo(x, rb.filter(y => !usedB.has(y.i) && gap(x, y) <= days && Math.sign(y.c) === Math.sign(x.c)), tol); if (s) join([x.r], s.map(y => y.r), `${s.length} rows add up to it`, .8); } [ra, rb] = lone(); for (const y of rb) { const s = combo(y, ra.filter(x => !usedA.has(x.i) && gap(x, y) <= days && Math.sign(x.c) === Math.sign(y.c)), tol); if (s) join(s.map(x => x.r), [y.r], `${s.length} rows add up to it`, .8); } }
  }
  if (opts.mode === 'name') {
    const W = (T, j) => T.rows.map(r => ({ r, i: r.i, w: nameWords(r.cells[j]) })).filter(x => x.w.length), LA = W(A, opts.name.a), LB = W(B, opts.name.b), idx = new Map(); LB.forEach(y => { const k = y.w.join(' '); (idx.get(k) || idx.set(k, []).get(k)).push(y); });
    for (const x of LA) { const y = (idx.get(x.w.join(' ')) || []).find(y => !usedB.has(y.i)); if (y) join([x.r], [y.r], 'same name'); }
    // only compare names that share the start of a word, so long lists stay quick
    const starts = (w) => new Set(w.map(t => t.slice(0, 2))), block = new Map(); for (const y of LB) if (!usedB.has(y.i)) for (const t of starts(y.w)) (block.get(t) || block.set(t, []).get(t)).push(y);
    const cand = []; for (const x of LA) if (!usedA.has(x.i)) for (const y of new Set([...starts(x.w)].flatMap(t => block.get(t) || []))) { const s = likeness(x.w, y.w); if (s >= (opts.min ?? .74)) cand.push({ x, y, s }); } cand.sort((p, q) => q.s - p.s); for (const { x, y, s } of cand) if (!usedA.has(x.i) && !usedB.has(y.i)) join([x.r], [y.r], 'similar name', s);
  }
  return finish(A, B, pairsOut, dupes, opts);
}
export function finish(A, B, ps, dupes, opts) { // compare the rest of each paired row, and list what is left
  const ua = new Set(ps.flatMap(p => p.a)), ub = new Set(ps.flatMap(p => p.b)), cmp = opts.compare || [], ca = (j) => A.cols.find(c => c.j === j), cb = (j) => B.cols.find(c => c.j === j);
  const matched = ps.map(p => ({ ...p, diffs: p.a.length === 1 && p.b.length === 1 ? cmp.filter(c => !same(A.rows[p.a[0]].cells[c.a], B.rows[p.b[0]].cells[c.b], c.type, opts.tol || 0, ca(c.a)?.dayFirst, cb(c.b)?.dayFirst)) : [] }));
  return { matched, onlyA: A.rows.filter(r => !ua.has(r.i)).map(r => r.i), onlyB: B.rows.filter(r => !ub.has(r.i)).map(r => r.i), dupes };
}
const STOP = new Set('payment deposit check ach debit credit card purchase transfer online from to for the and inc llc co invoice inv pos des id web ppd'.split(' ')); const words = (s) => norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w));
// two to four rows that add up to one amount; gives up quietly when there are too many to try
export function combo(x, pool, tol = 0) { pool = pool.filter(y => Math.abs(y.c) <= Math.abs(x.c) + tol).sort((a, b) => Math.abs(b.c) - Math.abs(a.c)).slice(0, 40); let left = 60000, found = null, many = 0; const go = (i, need, got) => { if (many > 1 || --left < 0) return; if (got.length >= 2 && Math.abs(need) <= tol) { many++; if (!found) found = got.slice(); return; } if (got.length === 4) return; for (let j = i; j < pool.length; j++) { if (Math.abs(pool[j].c) > Math.abs(need) + tol) continue; got.push(pool[j]); go(j + 1, need - pool[j].c, got); got.pop(); if (many > 1) return; } }; go(0, x.c, []); return many === 1 && left >= 0 ? found : null; }
export function likeness(a, b) { // 0 to 1, by words, forgiving small typos
  if (!a.length || !b.length) return 0; const rest = b.slice(); let s = 0; for (const w of a) { let bi = -1, bs = 0; rest.forEach((v, i) => { const x = w === v ? 1 : w.length === 1 && v[0] === w || v.length === 1 && w[0] === v ? .8 : near(w, v); if (x > bs) { bs = x; bi = i; } }); if (bi >= 0 && bs > .6) { s += bs * Math.max(w.length, rest[bi].length); rest.splice(bi, 1); } }
  const la = a.join('').length, lb = b.join('').length; return s / Math.max(la, lb) * .6 + s / Math.min(la, lb) * .4 > 1 ? 1 : s / Math.max(la, lb) * .6 + Math.min(1, s / Math.min(la, lb)) * .4;
}
function near(a, b) { const n = a.length, m = b.length; if (Math.abs(n - m) > 2 || Math.min(n, m) < 3) return 0; let p = Array.from({ length: m + 1 }, (_, i) => i), pp = null; for (let i = 1; i <= n; i++) { const c = [i]; for (let j = 1; j <= m; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (pp && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); } pp = p; p = c; } const d = p[m]; return d > (Math.max(n, m) > 5 ? 2 : 1) ? 0 : 1 - d / Math.max(n, m); }

// Leftovers that look like the same thing with something wrong: same name, close date, different amount; or a near-miss name
export function lookAlikes(A, B, res, opts) {
  const col = opts.mode === 'money' ? { a: opts.money.a.text, b: opts.money.b.text } : opts.mode === 'name' ? opts.name : { a: textCol(A), b: textCol(B) }; if (col.a === undefined || col.b === undefined) return [];
  const wa = res.onlyA.map(i => ({ i, w: opts.mode === 'money' ? words(A.rows[i].cells[col.a]) : nameWords(A.rows[i].cells[col.a]) })), wb = res.onlyB.map(i => ({ i, w: opts.mode === 'money' ? words(B.rows[i].cells[col.b]) : nameWords(B.rows[i].cells[col.b]) })), out = [], d = (T, i, c) => c === undefined ? null : date(T.rows[i].cells[c], T.cols.find(x => x.j === c)?.dayFirst); if (wa.length * wb.length > 4e5) return [];
  for (const x of wa) for (const y of wb) { const s = likeness(x.w, y.w); if (s < (opts.mode === 'name' ? .55 : .6)) continue; if (opts.mode === 'money') { const p = d(A, x.i, opts.money.a.date), q = d(B, y.i, opts.money.b.date), va = money(A.rows[x.i].cells[opts.money.a.amount]), vb = money(B.rows[y.i].cells[opts.money.b.amount]) * (opts.flip ? -1 : 1); if (p && q && Math.abs(dayNo(p) - dayNo(q)) > (opts.days ?? 5) * 2 || Math.sign(va) !== Math.sign(vb)) continue; out.push({ a: x.i, b: y.i, s, off: (cents(va) - cents(vb)) / 100 }); } else out.push({ a: x.i, b: y.i, s }); }
  const ua = new Set(), ub = new Set(); return out.sort((p, q) => q.s - p.s || Math.abs(p.off || 0) - Math.abs(q.off || 0)).filter(p => !ua.has(p.a) && !ub.has(p.b) && ua.add(p.a) && ub.add(p.b)).slice(0, 50);
}
