// Turns the words on a bank or card statement into transactions, then proves the result:
// opening balance + everything found has to equal the closing balance printed on the statement.
// No browser code in here, so the tests run the same file in Node.
//
// Input: pages = [{ width, height, items: [{ str, x, y, w, h }] }], y measured from the top.

export const cents = (n) => Math.round(n * 100);
const near = (a, b) => Math.abs(cents(a) - cents(b)) < 1;
const sum = (a) => a.reduce((x, y) => x + cents(y), 0) / 100;

// ---------- words and lines ----------

export function toLines(page) {
  const words = [];
  let itemNo = 0;
  for (const it of page.items) {
    itemNo++;
    if (!it.str || !it.str.trim()) continue;
    if ((it.h || 9) < 3 && /^[.,·'`_-]+$/.test(it.str.trim())) continue; // a speck of decoration, not a word
    // one item can hold a whole row; split it at spaces and share the width out by letters
    const s = it.str.replace(/\u00a0/g, ' ').replace(/[\u2212\u2013\u2014]/g, '-').replace(/\ufb01/g, 'fi').replace(/\ufb02/g, 'fl').replace(/[.·…_]{3,}/g, (m) => ' '.repeat(m.length));
    const per = it.w / Math.max(1, s.length);
    for (const m of s.matchAll(/\S+/g)) if (m[0] !== '|') words.push({ t: m[0].replace(/^([-+(]?[$£€]?[\d,]+\.\d\d)\.$/, '$1'), x0: it.x + m.index * per, x1: it.x + (m.index + m[0].length) * per, y: it.y, h: it.h || 9, it: itemNo, ix0: it.x, ix1: it.x + it.w });
  }
  words.sort((a, b) => a.y - b.y || a.x0 - b.x0);
  const lines = [];
  for (const w of words) {
    let best = null;
    for (let i = lines.length - 1; i >= 0 && i > lines.length - 6; i--) {
      const l = lines[i];
      if (Math.abs(l.y - w.y) <= Math.max(2, Math.min(l.h, w.h) * 0.45)) {
        // a barcode or form number printed across the row, a little above or below it, is not part of the row
        if (Math.abs(l.y - w.y) > 1 && l.words.some(o => o.it !== w.it && (Math.min(o.x1, w.x1) - Math.max(o.x0, w.x0) > Math.min(o.x1 - o.x0, w.x1 - w.x0) * 0.4 || Math.abs(o.h - w.h) > 0.5 && Math.min(o.x1, w.ix1) - Math.max(o.x0, w.ix0) > 2))) continue;
        best = l; break;
      }
    }
    if (best) best.words.push(w); else lines.push({ y: w.y, h: w.h, words: [w] });
  }
  // the same printed row can sit a few points high or low across its columns: join neighbours that don't overlap sideways
  lines.sort((a, b) => a.y - b.y);
  for (let i = 0; i < lines.length - 1; i++) {
    const a = lines[i], b = lines[i + 1];
    if (b.y - a.y > Math.min(a.h, b.h) * 0.62 || a.words.some(x => b.words.some(y => Math.min(x.x1, y.x1) - Math.max(x.x0, y.x0) > -1))) continue;
    b.words.push(...a.words); b.h = Math.max(a.h, b.h); lines.splice(i, 1); i--;
  }
  for (const l of lines) l.words = joinPieces(l.words.sort((a, b) => a.x0 - b.x0), l.h);
  lines.sort((a, b) => a.y - b.y);
  for (const l of lines) l.text = l.words.map(w => w.t).join(' ');
  return lines;
}

// Some PDFs place letters one at a time. Pieces that touch are one word.
function joinPieces(ws, h) {
  const out = [];
  for (const w of ws) {
    const p = out[out.length - 1];
    if (p && Math.abs(p.x0 - w.x0) < 1.2 && p.t === w.t) continue; // drawn twice to look bold
    if (p && w.x0 - p.x1 < h * 0.12 && !(MONEY.test(p.t) && MONEY.test(w.t))) { p.t += w.t; p.x1 = Math.max(p.x1, w.x1); } else out.push({ ...w });
  }
  for (const w of out) if (/\d\.\d\d\.$/.test(w.t)) w.t = w.t.slice(0, -1);
  // "$ 3 . 2 2 -": one character at a time, with real gaps between them
  for (let i = 0; i < out.length - 4; i++) {
    let j = i; while (j < out.length && /^[$\d.,-]$/.test(out[j].t) && (j === i || out[j].x0 - out[j - 1].x1 < h * 0.8)) j++;
    const t = out.slice(i, j).map(w => w.t).join(''); if (j - i >= 4 && MONEY.test(t)) out.splice(i, j - i, { ...out[i], t, x1: out[j - 1].x1 });
  }
  // "- $200.26", "$ 45.00", "45.00 -", "(45.00 )"
  const res = [];
  for (let i = 0; i < out.length; i++) {
    const w = out[i], n = out[i + 1];
    if (/^[-+(]?[$£€]?[-+(]?$/.test(w.t) && n && MONEY.test(w.t + n.t) && n.x0 - w.x1 < h * (/[$£€]/.test(w.t) ? 9 : 2.2)) { res.push({ ...n, t: w.t + n.t, x0: Math.max(w.x0, n.x0 - h * 2) }); i++; continue; }
    const p = res[res.length - 1];
    if (/^(-|\)|CR|DR|cr|dr)$/.test(w.t) && p && MONEY.test(p.t) && !/(-|\)|CR|DR)$/i.test(p.t) && w.x0 - p.x1 < h * 0.9) { p.t += w.t; p.mark = true; continue; }
    res.push(w);
  }
  return res;
}

// ---------- money and dates ----------

const MONEY = /^[-+(]?\s?[$£€]?[-+(]?(?:\d{1,3}(?:,\d{2,3})+|\d+)?\.\d{2}\)?(?:-|\+|CR|DR)?\*?$/i;
export function parseMoney(t) {
  if (!MONEY.test(t)) return null;
  const v = parseFloat(t.replace(/[^\d.]/g, ''));
  if (!isFinite(v)) return null;
  const neg = /^[-(]|^[$£€][-(]|-\*?$|\)\*?$|DR\*?$/i.test(t), pos = /^\+|\+\*?$|CR\*?$/i.test(t);
  return { v, sign: neg ? -1 : pos ? 1 : 0, mark: /CR\*?$/i.test(t) ? 'CR' : /DR\*?$/i.test(t) ? 'DR' : '' };
}

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const yr = (s) => { if (s === undefined || s === '') return null; const n = +s; return s.length <= 2 ? 2000 + n : n; };
const ok = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31;

// Reads a date at the start of ws[i...]. Returns { m, d, y|null, used, amb } where amb means
// the day and month could be either way round.
export function dateAt(ws, i) {
  const a = ws[i]?.t?.replace(/[.,;:]$/, ''); if (!a) return null;
  const b = ws[i + 1]?.t?.replace(/[.,;:]$/, '') ?? '', c = ws[i + 2]?.t?.replace(/[.,;:]$/, '') ?? '';
  let r;
  if ((r = a.match(/^(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})$/)) && ok(+r[2], +r[3])) return { y: +r[1], m: +r[2], d: +r[3], used: 1 };
  if ((r = a.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2}|\d{4}))?$/)) || (r = a.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/))) {
    if (r[1].length === 1 && r[2].length === 1 && !r[3] && +r[1] > 12) return null;
    if (ok(+r[1], +r[2]) || ok(+r[2], +r[1])) return { n1: +r[1], n2: +r[2], y: yr(r[3]), used: 1, amb: true };
    return null;
  }
  if ((r = a.match(/^([A-Za-z]{3,9})\.?(\d{1,2})$/)) && MON[r[1].toLowerCase()] && ok(MON[r[1].toLowerCase()], +r[2])) return { m: MON[r[1].toLowerCase()], d: +r[2], y: null, used: 1 };
  if ((r = a.match(/^(\d{1,2})[-/]?([A-Za-z]{3,9})[-/]?(\d{2}|\d{4})?$/)) && MON[r[2].toLowerCase()] && ok(MON[r[2].toLowerCase()], +r[1])) {
    if (!r[3] && /^20\d\d$/.test(b)) return { m: MON[r[2].toLowerCase()], d: +r[1], y: +b, used: 2 };
    return { m: MON[r[2].toLowerCase()], d: +r[1], y: yr(r[3]), used: 1 };
  }
  const ma = MON[a.replace('.', '').toLowerCase()];
  if (ma && (r = b.match(/^(\d{1,2})\/(\d\d)$/)) && ok(ma, +r[1])) return { m: ma, d: +r[1], y: yr(r[2]), used: 2 };
  if (ma && /^\d{1,2}$/.test(b) && ok(ma, +b)) return /^20\d\d$/.test(c) ? { m: ma, d: +b, y: +c, used: 3 } : { m: ma, d: +b, y: null, used: 2 };
  const mb = MON[b.replace('.', '').toLowerCase()];
  if (mb && /^\d{1,2}(st|nd|rd|th)?$/.test(a) && ok(mb, parseInt(a, 10))) return /^(20\d\d|[1-3]\d)$/.test(c) ? { m: mb, d: parseInt(a, 10), y: yr(c), used: 3 } : { m: mb, d: parseInt(a, 10), y: null, used: 2 };
  return null;
}
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const dayNo = (s) => Date.parse(s + 'T00:00:00Z') / 864e5;

// All dates printed anywhere, used to find the statement period and the day/month order.
function scanDates(pages) {
  const all = [];
  pages.forEach((lines, p) => lines.forEach(l => {
    const line = [];
    for (let i = 0; i < l.words.length; i++) { const d = dateAt(l.words, i); if (d) { line.push({ ...d, i, line: l, p }); i += d.used - 1; } }
    line.forEach((d, k) => { d.next = line[k + 1] && line[k + 1].i - d.i - d.used <= 2 ? line[k + 1] : null; all.push(d); });
  }));
  return all;
}
export function dayFirst(dates) {
  let mdy = 0, dmy = 0;
  for (const d of dates) if (d.amb) { if (d.n1 > 12 && d.n2 <= 12) dmy++; else if (d.n2 > 12 && d.n1 <= 12) mdy++; }
  return dmy > mdy;
}
const settle = (d, df) => d.amb ? { ...d, m: df ? d.n2 : d.n1, d: df ? d.n1 : d.n2 } : d;

export function findPeriod(pages, dates, df) {
  const full = (d) => d && d.y && d.m >= 1 && d.m <= 12 && real(d.y, d.m, d.d) ? iso(d.y, d.m, d.d) : null;
  const cand = [];
  for (const raw of dates) {
    if (!raw.next) continue;
    const between = raw.line.words.slice(raw.i + raw.used, raw.next.i).map(w => w.t.toLowerCase()).join(' ');
    if (between && !/^(-|to|through|thru|until|and|–|- close date:?)$/.test(between)) continue;
    const a = settle(raw, df), b = settle(raw.next, df);
    let to = full(b), from = full(a);
    if (!to && from && b.m) { const y = b.m < a.m ? a.y + 1 : a.y; to = real(y, b.m, b.d) ? iso(y, b.m, b.d) : null; }
    if (to && !from && a.m) { const y = a.m > b.m ? +to.slice(0, 4) - 1 : +to.slice(0, 4); from = real(y, a.m, a.d) ? iso(y, a.m, a.d) : null; }
    if (!from || !to) continue;
    const len = dayNo(to) - dayNo(from);
    if (len < 0 || len > 370) continue;
    let score = 10 - raw.p; if (/period|statement|from|through|open date/i.test(raw.line.text)) score += 6; if (between) score += 3; if (len >= 24 && len <= 100) score += 5; if (len < 5) score -= 8;
    cand.push({ from, to, score });
  }
  cand.sort((a, b) => b.score - a.score);
  if (cand[0] && cand[0].score > 4) return { from: cand[0].from, to: cand[0].to, how: 'period' };
  // "Beginning November 01, 2023" on one line, "through November 30, 2023" on the next
  for (const lines of pages.slice(0, 2)) for (let i = 1; i < lines.length; i++) {
    const w = lines[i].words, pw = lines[i - 1].words;
    if (!/^(through|thru|to|ending|end)$/i.test(w[0]?.t || '') || w.length > 6) continue;
    const b = dateAt(w, 1); let a = null; for (let k = 0; k < pw.length && !a; k++) a = dateAt(pw, k);
    const from = a && full(settle(a, df)), to = b && full(settle(b, df));
    if (from && to && dayNo(to) - dayNo(from) > 5 && dayNo(to) - dayNo(from) < 200) return { from, to, how: 'period' };
  }
  const closing = dates.filter(d => !/\b(next|due|effective|as at|beginning on)\b/i.test(d.line.text)).map(d => settle(d, df)).filter(full).map(d => ({ d: full(d), s: /closing|statement date|ending balance|as of|statement period|ending/i.test(d.line.text) ? 1 : 0, p: d.p }));
  const best = closing.filter(c => c.s).sort((a, b) => a.p - b.p || (a.d < b.d ? 1 : -1))[0];
  if (best) return { from: null, to: best.d, how: 'closing' };
  if (closing.length) { const s = closing.map(c => c.d).sort(); return { from: null, to: s[s.length - 1], how: 'latest' }; }
  for (const l of pages[0]?.slice(0, 30) || []) for (let i = 0; i < l.words.length - 1; i++) { // "April 2025"
    const m = MON[l.words[i].t.toLowerCase()], y = l.words[i + 1].t; if (m && /^20\d\d$/.test(y)) return { from: iso(+y, m, 1), to: new Date(Date.UTC(+y, m, 0)).toISOString().slice(0, 10), how: 'month' };
  }
  return { from: null, to: null, how: 'none' };
}
function withYear(d, period, fallbackYear) {
  if (d.y) return real(d.y, d.m, d.d) ? iso(d.y, d.m, d.d) : null;
  // some banks print Feb 30 or 9/31 style dates in their own files; clamp to the end of that month
  const mk = (y) => { let day = d.d; while (day > 28 && !real(y, d.m, day)) day--; return iso(y, d.m, day); };
  if (!period.to) return mk(fallbackYear || new Date().getFullYear());
  const Y = +period.to.slice(0, 4), end = dayNo(period.to), start = period.from ? dayNo(period.from) : end - 31;
  let best = null, bestScore = Infinity;
  for (const y of [Y - 1, Y, Y + 1]) { const s = mk(y), n = dayNo(s); const miss = n < start ? start - n : n > end ? (n - end) * 3 : 0; if (miss < bestScore) { bestScore = miss; best = s; } }
  return best;
}

// ---------- headings, sections, balances ----------

const ROLE = [
  ['balance', /\b(balance|bal\.?)\b/i],
  ['debit', /\b(withdrawals?|withdrawn|debits?|debited|paid out|paidout|moneyout|paymentsout|money out|subtractions?|subtracted|payments? out|outgoing|spent|cheques?\/debits?|charges)\b/i],
  ['credit', /\b(deposits?|deposited|credits?|credited|paid in|paidin|moneyin|paymentsin|money in|additions?|added|payments? in|incoming|received)\b/i],
  ['amount', /\bamount\b/i],
  ['date', /\b(date|posted|day)\b/i],
  ['desc', /\b(description|details?|transactions?|particulars|activity|payee|merchant|narrative|memo)\b/i],
];
// "Withdrawals/Debits" fits one role, but a word can too; phrases are split by the gap between them.
function headerCells(line) {
  const cells = [];
  for (const w of line.words) { const p = cells[cells.length - 1]; if (p && w.x0 - p.x1 < line.h * 0.75 && !newColumn(p.t, w.t)) { p.t += ' ' + w.t; p.x1 = w.x1; } else cells.push({ t: w.t, x0: w.x0, x1: w.x1 }); }
  return cells;
}
// "Paid In(£) Withdrawn(£)" set close together is still two columns
const newColumn = (a, b) => { const x = roleOf(a), y = roleOf(b); return (x === 'debit' && y === 'credit') || (x === 'credit' && y === 'debit') && !/[/&]$/.test(a); };
// Some PDFs space letters out ("Paid o ut"), so the words are also tried with the spaces taken out.
const roleOf = (t) => { for (const [r, re] of ROLE) if (re.test(t)) return r; const c = t.replace(/[^a-z]+/gi, '').toLowerCase(); for (const [r, re] of TIGHT) if (re.test(c)) return r; return null; };
const TIGHT = [['debit', /^out$/], ['credit', /^in$/], ['balance', /balance$/], ['debit', /^(withdrawals?|withdrawn|debits?|paidout|moneyout|paymentsout)$/], ['credit', /^(deposits?|deposited|credits?|paidin|moneyin|paymentsin)$/], ['amount', /^amount$/], ['desc', /description|details$|particulars$|transactions$/], ['date', /^date/]];
const openText = (t) => OPEN.test(t) || /(opening|beginning|previous)balance|broughtforward/i.test(t.replace(/\s+/g, ''));
const closeText = (t) => CLOSE.test(t) || /(closing|ending|new)balance|carriedforward/i.test(t.replace(/\s+/g, ''));
export function readHeader(lines, i) {
  const l = lines[i];
  if (l.words.length > 24 || l.words.some(w => MONEY.test(w.t)) || dateAt(l.words, 0)) return null;
  let cells = headerCells(l);
  if (cells.length < 2) return null;
  // stacked headings: "Deposits/ Withdrawals/ Ending daily" above "Additions Subtractions balance"
  for (const j of [i - 1, i + 1]) {
    const o = lines[j]; if (!o || Math.abs(o.y - l.y) > l.h * 1.9 || o.words.length > 12 || o.words.some(w => MONEY.test(w.t)) || dateAt(o.words, 0)) continue;
    const oc = headerCells(o);
    if (!oc.every(c => c.t.length < 28) || !oc.some(c => roleOf(c.t))) continue;
    for (const c of oc) { const hit = cells.find(k => c.x0 < k.x1 && c.x1 > k.x0); if (hit) { hit.t = j < i ? c.t + ' ' + hit.t : hit.t + ' ' + c.t; hit.x0 = Math.min(hit.x0, c.x0); hit.x1 = Math.max(hit.x1, c.x1); } else cells.push({ ...c }); }
  }
  cells.sort((a, b) => a.x0 - b.x0);
  const cols = []; let words = 0;
  for (const c of cells) { const role = roleOf(c.t); if (role) cols.push({ role, x0: c.x0, x1: c.x1, t: c.t }); else words += c.t.split(' ').length; }
  const roles = new Set(cols.map(c => c.role));
  const money = ['debit', 'credit', 'amount', 'balance'].filter(r => roles.has(r));
  if (!money.length && cols.filter(c => c.role === 'date').length > 1 && cells.length <= 6) return { cols: cols.filter(c => c.role !== 'date').concat(cols.find(c => c.role === 'date')), roles, onlyBalances: false, loose: true };
  if (!money.length || roles.size < 2 || words > 6) return null;
  if (!roles.has('date') && !roles.has('desc') && !(roles.has('debit') && roles.has('credit') && roles.has('balance') && !words)) return null;
  if (cells.some(c => c.t.length > 60)) return null;
  // a table of only dates and balances is the daily balance list, not transactions
  const onlyBalances = !roles.has('desc') && !roles.has('amount') && !roles.has('debit') && !roles.has('credit');
  // a second set of the same columns printed side by side (checks) is handled by parseChecks
  const seen = new Set(), first = cols.filter(c => { if ((c.role === 'amount' || c.role === 'balance') && seen.has(c.role)) return false; seen.add(c.role); return true; });
  return { cols: first, roles, onlyBalances, side: cols.filter(c => c.role === 'date').length > 1 };
}

// "Beginning Balance | Deposits | Closing Balance" with the figures on the line below
function boxBalances(lines, i) {
  const l = lines[i]; if (l.words.some(w => MONEY.test(w.t)) || dateAt(l.words, 0) || l.words.length > 24) return null;
  let cells = headerCells(l).map(c => ({ ...c }));
  const kinds = () => cells.map(c => { const o = openText(c.t), k = closeText(c.t); return o && !k ? 'open' : k && !o ? 'close' : null; });
  let j = i + 1; const n = lines[j];
  if (n && !(kinds().includes('open') && kinds().includes('close')) && n.y - l.y < l.h * 2 && !n.words.some(w => MONEY.test(w.t))) {
    for (const c of headerCells(n)) { const hit = cells.find(k => c.x0 < k.x1 && c.x1 > k.x0); if (hit) hit.t += ' ' + c.t; } j++;
  }
  const kk = kinds(), v = lines[j];
  if (!kk.includes('open') || !kk.includes('close') || !v || v.y - lines[j - 1].y > l.h * 2.5 || dateAt(v.words, 0)) return null;
  const ms = v.words.filter(w => MONEY.test(w.t)); if (ms.length < 2) return null;
  const after = lines[j + 1]; if (after && after.y - v.y < l.h * 2.5 && after.words.filter(w => MONEY.test(w.t)).length > 1) return null; // one line per account
  const found = [];
  cells.forEach((c, q) => { if (!kk[q] || found.some(f => f.kind === kk[q])) return; const b = ms.map(w => ({ w, d: colDist(w, c) })).sort((a, b) => a.d - b.d)[0]; if (b.d < 30) found.push({ kind: kk[q], m: parseMoney(b.w.t), t: c.t }); });
  return found.length === 2 ? { found, at: j } : null;
}

const SKIP = /^reverted from\b|^pending transactions\b|daily (ledger |ending |closing |account )?balances?|balance summary|daily balance|ending daily balance|interest (rate|charge) (summary|calculation)|fees? summary|year[- ]to[- ]date|annual percentage|overdraft and returned|rewards? summary|cash ?back (bonus )?(summary|balance)|monthly service fee summary|how to balance|balance (your )?(checkbook|account)|account summary|items paid|important information|minimum payment|average (daily|ledger) balance/i;
const CREDIT_HEAD = /^(total )?((electronic|other|atm|regular|direct|mobile|counter|account|teller|purchase|customer) )*(deposits?|credits?|additions?)\b|^(payments?|credits?)\s*(,|and|&)\s*(other )?(credits?|payments?|adjustments?)|^interest (paid|earned|credited)$|^money in|^payments? received|^returned checks|^payments$/i;
const DEBIT_HEAD = /^(((atm|electronic|other|card|debit card|online|cash|automatic|preauthorized|bank|banking|service|pos|point of sale|recurring|visa|regular|account|teller|digital|and|&|,)\s*)*)(withdrawals?|subtractions?|debits?|purchases?|payments? (made|out)|fees?|charges?|deductions?|transfers? out|cash advances?|interest charged|bill pay(ments)?)\b|^checks?\b|^cheques?\b|^money out|^balance transfers|^(electronic|online|bill|automatic|other) payments?\b/i;
const OPEN = /\b((beginning|opening|previous|starting|prior|last statement|start) (statement |account |daily |ledger |available )?balance|balance (last statement|brought forward|b\/f|from last statement|at start|forward)|brought forward|last month'?s balance|balance on last statement|your previous balance)\b/i;
const CLOSE = /\b((ending|closing|new|current|final|end) (statement |account |daily |ledger )?balance|balance (this statement|carried forward|c\/f|at end|on this statement)|carried forward|statement balance|total amount due|total balance due)\b/i;
const CARD = /minimum payment|credit limit|credit line|payment due date|new balance total|cash advance limit|available credit/i;

function sectionOf(line) {
  // a heading: short, no date in front, at most a total on the right
  let ws = line.words.filter(w => !MONEY.test(w.t) && !/^[-=*_]+$/.test(w.t));
  // two boxes side by side: read the one on the left
  const cut = ws.findIndex((w, i) => i && w.x0 - ws[i - 1].x1 > line.h * 5); if (cut > 0) ws = ws.slice(0, cut);
  if (!ws.length || ws.length > 9) return null;
  if (dateAt(line.words, 0)) return null;
  const t = ws.map(w => w.t).join(' ').replace(/^[\d,]+\s+/, '').replace(/^[*-]+|[*-]+$|[-–:]?\s*\(?continued.*$/gi, '').trim();
  if (/^total|^sub-?total/i.test(t)) return 'end';
  if (/^transactions?\b/i.test(t)) return 'mixed';
  if (SKIP.test(t)) return 'skip';
  const credit = CREDIT_HEAD.test(t), debit = DEBIT_HEAD.test(t);
  if (/^(checks?|cheques?)( paid)?( |$|-|\/)/i.test(t)) return 'checks';
  if (credit && !/withdrawals?|debits?/i.test(t)) return 'credit';
  if (debit && !/deposits?|credits?\b/i.test(t.replace(/credit card/gi, ''))) return 'debit';
  if (credit || debit) return 'mixed';
  return null;
}

// "1042 ^ 11/10 $300.00", "11/10 1042 300.00  11/12 1043 85.00", "1042 300.00  1043* 85.00"
export function parseChecks(line, inChecks) {
  const k = [];
  const ws = line.words;
  for (let i = 0; i < ws.length; i++) {
    if (/^[*^+#]+$/.test(ws[i].t)) continue;
    const d = dateAt(ws, i);
    if (d && !/^\d{3,}$/.test(ws[i].t)) { k.push({ k: 'D', d }); i += d.used - 1; continue; }
    const m = parseMoney(ws[i].t); if (m) { k.push({ k: 'M', m, w: ws[i] }); continue; }
    if (/^#?\d{1,10}[*^]?$/.test(ws[i].t)) { k.push({ k: 'N', n: ws[i].t.replace(/\D/g, '') }); continue; }
    if (/^(check|chk)$/i.test(ws[i].t)) continue;
    if (inChecks && k.length >= 3 && ws[i].x0 - ws[i - 1].x1 > line.h * 8) break; // a totals box to the right of the list
    return null;
  }
  const s = k.map(x => x.k).join('');
  const out = [];
  for (const [re, size] of [[/^(NDM)+$/, 3], [/^(DNM)+$/, 3], [/^(NMD)+$/, 3], [/^(NDMN)+$/, 4], [/^(DNMN)+$/, 4], ...(inChecks ? [[/^(NM)+$/, 2]] : [])]) {
    if (!re.test(s)) continue;
    for (let i = 0; i < k.length; i += size) { const g = k.slice(i, i + size); out.push({ n: g.find(x => x.k === 'N').n, d: g.find(x => x.k === 'D')?.d ?? null, m: g.find(x => x.k === 'M').m, w: g.find(x => x.k === 'M').w }); }
    return out.length > 1 || inChecks ? out : null;
  }
  return null;
}

// "11/12 1,439.00  11/19 1,000.00" and nothing else on the line
function dateMoneyList(line) {
  const ws = line.words, out = [];
  for (let i = 0; i < ws.length;) { const d = dateAt(ws, i); if (!d) return null; const m = ws[i + d.used] && parseMoney(ws[i + d.used].t); if (!m) return null; out.push({ d, m }); i += d.used + 1; }
  return out.length > 1 ? out : null;
}
// "11/05/19 to 12/05/19  Credits (+)  9,379.18" is a summary, not a transaction
function dateRange(ws) { const a = dateAt(ws, 0); return !!a && /^(to|through|thru|-)$/i.test(ws[a.used]?.t || '') && !!dateAt(ws, a.used + 1); }
const SENTENCE = /\b(the|please|your|you|is|are|will|refer|if|may|any|our|this|that|be)\b/gi;

// Two lists printed next to each other, and a box printed to the right of the list, become lines of their own.
export function sideBySide(lines) {
  const out = []; let right = null, box = [];
  const done = () => { out.push(...box); box = []; };
  const cut = (l, k) => [l.words.slice(0, k), l.words.slice(k)].map(w => ({ ...l, words: w, text: w.map(x => x.t).join(' ') }));
  lines.forEach((l, i) => {
    const ws = l.words;
    // "09-23 TELLER DEPOSIT 19,800.00   09-27 TELLER DEPOSIT 9,900.00"
    if (ws.length > 5 && dateAt(ws, 0)) {
      const m = ws.findIndex(w => MONEY.test(w.t)), k = m + 1;
      if (m > 1 && k < ws.length - 2 && dateAt(ws, k) && ws[k].x0 - ws[m].x1 > l.h * 1.5 && MONEY.test(ws[ws.length - 1].t) && [ws.slice(1, m), ws.slice(k + 1, -1)].every(p => /[a-z]{3}/i.test(p.slice(dateAt(p, 0)?.used || 0).map(w => w.t).join(' ')))) { const [a, b] = cut(l, k); out.push(a); box.push(b); return; }
    }
    const h = !dateAt(ws, 0) && readHeader(lines, i);
    if (h) { done(); const c = h.cols.filter(c => c.role !== 'desc' && c.role !== 'date'), d = Math.max(...h.cols.map(c => c.x1)); right = !h.side && c.length && Math.max(...c.map(c => c.x1)) === d ? d : null; if (right === false) right = null; }
    else if (right != null) {
      const k = ws.findIndex((w, q) => w.x0 > right + l.h * 3 && (!q || w.x0 - ws[q - 1].x1 > l.h * 2.5));
      if (k === 0 && ws.some(w => /[a-z]{2}/i.test(w.t))) { box.push(l); return; }
      if (k > 0 && !dateAt(ws, k) && ws.slice(k).some(w => /[a-z]{2}/i.test(w.t))) { const [a, b] = cut(l, k); out.push(a); box.push(b); return; }
    }
    if (box.length && box.every(b => dateAt(b.words, 0)) && !(dateAt(ws, 0))) done();
    out.push(l);
  });
  done();
  return out;
}

// ---------- reading the statement ----------

export function readStatement(pages, opts = {}) {
  const pl = pages.map(p => sideBySide(toLines(p)));
  const text = pl.map(ls => ls.map(l => l.text).join('\n')).join('\n');
  const nWords = pl.reduce((n, ls) => n + ls.reduce((m, l) => m + l.words.length, 0), 0);
  if (nWords < 15) return { ok: false, reason: 'scan', accounts: [], skipped: [], period: {} };
  const dates = scanDates(pl), df = opts.dayFirst ?? dayFirst(dates);
  const period = findPeriod(pl, dates, df);
  if (opts.year && !period.to) { period.from = `${opts.year}-01-01`; period.to = `${opts.year}-12-31`; }
  // a card statement talks about credit limits and has no running balance column
  const running = pl.some(ls => ls.some((l, i) => { const h = /balance/i.test(l.text) && readHeader(ls, i); return h && !h.onlyBalances && h.roles.has('balance') && h.roles.has('date'); }));
  const card = opts.card ?? (CARD.test(text) && !running && !/checking|savings account|routing n/i.test(pl[0].concat(pl[1] || []).map(l => l.text).join(' ')));
  const mkDate = (raw) => { const d = settle(raw, df); return d.m >= 1 && d.m <= 12 ? withYear(d, period, opts.year) : (raw.amb ? withYear({ ...raw, m: raw.n2 > 12 ? raw.n1 : raw.n2, d: raw.n2 > 12 ? raw.n2 : raw.n1 }, period, opts.year) : null); };

  // Some banks print the date once, then each payee over two lines with the amount on the last one.
  const starts = pl.flat().filter(l => l.words.length > 2 && dateAt(l.words, 0) && !dateRange(l.words)), paid = starts.filter(l => l.words.some(w => MONEY.test(w.t)));
  const left = Math.min(Infinity, ...paid.map(l => l.words[0].x0)), dWith = paid.length, dWithout = starts.filter(l => !paid.includes(l) && l.words[0].x0 < left + 14).length;
  const textFirst = dWithout > dWith * 0.6 && dWithout >= 2;
  const rows = [], marks = [], unused = [];
  let undone = false, onDate = null, head = null, section = null, table = false, last = null, pending = null, lastDate = null, order = 0, title = null, carry = '', dmPrev = false;
  const flush = () => { pending = null; carry = ''; };
  pl.forEach((lines, p) => {
    last = null;
    let hadHeader = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; order++;
      const ws = l.words;
      if (undone && !monies0(ws) && (sectionOf(l) || /^(account )?(transactions|activity)\b/i.test(l.text)) && !SKIP.test(l.text)) undone = false;
      const bb = boxBalances(lines, i);
      if (bb) { for (const b of bb.found) marks.push({ kind: b.kind, v: signed(b.m), sign: b.m.sign, order, inTable: false, page: p, label: b.t, title, only: true }); i = bb.at; flush(); last = null; continue; }
      const h = readHeader(lines, i);
      if (h && !dateAt(ws, 0)) {
        hadHeader = true; flush(); last = null;
        if (h.onlyBalances) { section = 'skip'; table = false; head = null; continue; }
        head = h; table = true;
        if (undone) { section = 'skip'; continue; } // payments that were reversed or have not gone through yet
        if (section === 'skip' || section === 'end') section = section === 'skip' ? null : section;
        if (h.roles.has('balance') || h.roles.has('debit') || h.roles.has('credit')) section = null;
        // a section title often sits just above the header
        for (let j = i - 1; j >= Math.max(0, i - 3); j--) { const s = sectionOf(lines[j]); if (s && s !== 'end' && s !== 'skip' && s !== 'mixed') { section = s; break; } }
        continue;
      }
      if (dateRange(ws)) { flush(); last = null; continue; }
      const monies = []; ws.forEach((w, k) => { const m = parseMoney(w.t); if (m) monies.push({ ...m, w, k }); });
      const label = ws.filter(w => !MONEY.test(w.t)).map(w => w.t).join(' ');

      // opening and closing balances
      if (!monies.length && SKIP.test(label) && ws.length < 14) { section = 'skip'; undone = /^(reverted|pending)/i.test(label); table = false; head = null; flush(); last = null; continue; }
      let isOpen = openText(label), isClose = closeText(label);
      if (isOpen && isClose && monies.length === 2 && !startsDate(ws)) { // "Previous Balance $1,746.46   New Balance $1,863.76"
        monies.forEach((m, q) => { const part = ws.slice(q ? monies[0].k + 1 : 0, m.k).map(w => w.t).join(' '); const k = openText(part) ? 'open' : closeText(part) ? 'close' : null; if (k) marks.push({ kind: k, v: signed(m), sign: m.sign, order, inTable: false, page: p, label: part, title, only: true }); });
        flush(); last = null; continue;
      }
      const on = !isOpen && !isClose && monies.length && label.match(/\bbalance (on|as of|at) (?=[\dA-Z])/i);
      if (on && period.from) { const k = ws.findIndex(w => /^balance$/i.test(w.t)); for (let q = k + 2; q < ws.length; q++) { const d = dateAt(ws, q); if (d) { const x = dayNo(mkDate(d) || period.to); if (x <= dayNo(period.from) + 1) isOpen = true; else if (x >= dayNo(period.to) - 1) isClose = true; break; } } }
      if (on && !period.from && !isOpen && !isClose) { // no period printed: the earlier of two dated balances is the opening one
        const k = ws.findIndex(w => /^balance$/i.test(w.t)); let d = null; for (let q = k + 1; q < Math.min(ws.length, k + 4) && !d; q++) d = dateAt(ws, q);
        const x = d && mkDate(d); if (x) { if (!onDate) { onDate = x; isOpen = !period.to || dayNo(x) < dayNo(period.to) - 5; } else if (dayNo(x) > dayNo(onDate)) isClose = true; }
      }
      if ((isOpen || isClose) && label.length < 90 && !(isOpen && isClose)) {
        if (monies.length) {
          const m = on ? monies[monies.length - 1] : pickBalance(monies, head, table, isOpen);
          marks.push({ kind: isOpen ? 'open' : 'close', v: m.sign * m.v || m.v, sign: m.sign, order, inTable: table && !!dateAt(ws, 0) || (table && head?.roles.has('balance')), page: p, label, title, only: monies.length === 1 });
          { const d = dateAt(ws, 0); if (d) lastDate = mkDate(d) || lastDate; }
          flush(); last = null; continue;
        }
        // the amount can sit on the next line, under its label
        const nx = lines[i + 1];
        if (nx && nx.y - l.y < l.h * 2.4 && ws.length < 14) {
          const mw = nx.words.filter(w => MONEY.test(w.t));
          const lab = headerCells(l).find(c => (isOpen ? openText : closeText)(c.t));
          const hit = lab && mw.map(w => ({ w, d: Math.min(Math.abs(w.x1 - lab.x1), Math.abs(w.x0 - lab.x0), Math.abs((w.x0 + w.x1 - lab.x0 - lab.x1) / 2)) })).sort((a, b) => a.d - b.d)[0];
          if (hit && hit.d < 40) { const m = parseMoney(hit.w.t); marks.push({ kind: isOpen ? 'open' : 'close', v: m.sign * m.v || m.v, sign: m.sign, order, inTable: false, page: p, label, title, only: true }); }
        }
        continue;
      }

      const dm = dateMoneyList(l);
      dmPrev = !!dm || (dmPrev && ws.length <= 4 && !!dateAt(ws, 0) && monies.length === 1 && !label.replace(/[\d\s/.-]/g, ''));
      if (dmPrev && !dm) continue;
      if (dm) {
        // either deposits listed several to a line, or the bank's list of daily balances. The proof decides.
        if (section !== 'skip' && (section === 'credit' || section === 'debit')) for (const x of dm) rows.push({ date: mkDate(x.d), desc: section === 'credit' ? 'Deposit' : 'Withdrawal', m: x.m, role: 'amount', section, balance: null, page: p, y: l.y, h: l.h, order, title, maybe: 'list' });
        last = null; flush(); continue;
      }
      const checks = (section === 'checks' || !table || head?.side || (head && ws.length >= 6)) ? parseChecks(l, section === 'checks') : null;
      if (checks && section !== 'skip') {
        for (const c of checks) rows.push({ date: c.d ? mkDate(c.d) : (lastDate || period.to), desc: 'Check ' + c.n, check: c.n, m: c.m, role: 'debit', section: 'checks', balance: null, page: p, y: l.y, h: l.h, order, title });
        last = null; flush(); table = true; continue;
      }

      const sec = monies.length && ws.some((w, k) => k && k < 6 && dateAt(ws, k) && ws[k].x0 - ws[k - 1].x1 > l.h) ? null : sectionOf(l);
      let startsWithDate = dateAt(ws, 0);
      if (startsWithDate && head && last) { const dc = head.cols.find(c => c.role === 'date'), sc = head.cols.find(c => c.role === 'desc'); if (dc && sc && dc.x0 < sc.x0 - 10 && ws[0].x0 > dc.x1 && Math.abs(ws[0].x0 - (last.descX ?? sc.x0)) < 12) startsWithDate = null; }
      { const prev = last || pending; if (startsWithDate && prev && prev.dateX != null && l.y - prev.lastY < l.h * 2.2 && ws[0].x0 > prev.dateX + 30 && ws[0].x0 >= prev.descX - 8 && ws[0].x0 < prev.descX + 40 && !startsWithDate.y) startsWithDate = null; }
      if (sec && !(table && last && monies.length === 0 && sec !== 'skip' && l.y - last.lastY < l.h * 1.6 && Math.abs(ws[0].x0 - last.descX) < 6 && !isHeadingLook(lines, i))) {
        if (sec === 'end') { flush(); last = null; continue; }
        if (!(monies.length && table && sec !== 'skip' && head && !dateAt(ws, 0) && lastDate && looksLikeRow(monies, head))) {
          if (sec === 'skip' && monies.length && table && head) { flush(); last = null; continue; } // one figure on its own, such as the minimum payment
          if (sec === 'skip') { section = 'skip'; table = false; head = null; }
          else if (sec !== 'mixed') section = sec; else section = null;
          if (section !== 'skip') table = true;
          flush(); last = null;
          if (monies.length) continue; // "Deposits 4,157.53" in the summary
          continue;
        }
      }
      if (/^[A-Z &/-]{6,40} ACCOUNT ACTIVITY$/.test(label) && !monies.length) title = label;
      if (/account (number|no|#)|^(primary |my |your )?.*(checking|savings|chequing|current account)\b/i.test(label) && !startsWithDate && !monies.length && label.length < 90) title = label;

      if (section === 'skip' && !monies.length && /^(transactions?|account activity|(transaction|activity) (details?|history|summary)|purchases|checking|savings)\b.{0,30}$/i.test(l.text)) section = null;
      if (section === 'skip') continue;

      // a transaction line
      let di = startsWithDate ? 0 : -1, d1 = startsWithDate;
      const waiting = pending && l.y - pending.lastY < l.h * 2.4; // the line above gave the date and is waiting for its amount
      if (!d1 && !waiting) for (const k of [1, 2]) { if (ws.length > k + 1 && /^[\w*#-]{1,12}$/.test(ws[0].t) && !/[a-z]{3}/.test(ws[0].t) && !MONEY.test(ws[0].t)) { const d = dateAt(ws, k); if (d && monies.length) { d1 = d; di = k; break; } } }
      let before = null;
      if (!d1 && monies.length && !waiting) { // the date can sit after a category, or in a column on the right
        const dc = head?.cols.find(c => c.role === 'date'), sc = head?.cols.find(c => c.role === 'desc');
        for (let k = 1; k < ws.length; k++) {
          const d = dateAt(ws, k); if (!d) continue;
          const right = dc && sc && dc.x0 > sc.x0 && Math.min(Math.abs(ws[k].x0 - dc.x0), Math.abs(ws[k + d.used - 1].x1 - dc.x1)) < 14;
          const after = k <= 5 && ws[k].x0 - ws[k - 1].x1 > l.h * 1.2 && ws.length - k - d.used >= 2 && !ws.slice(0, k).some(w => MONEY.test(w.t));
          const tail = (section === 'credit' || section === 'debit') && k + d.used === ws.length - 1 && monies.length === 1 && monies[0].k === ws.length - 1;
          if (right || after || tail) { d1 = d; di = k; if (after && !right && !tail) { before = ws.slice(0, k); const c = sectionOf({ ...l, words: before }); if (c && c !== 'end' && c !== 'skip' && c !== 'mixed') section = c; else section = null; } }
          break;
        }
      }
      if (d1) {
        const used = new Set(); if (before) before.forEach((w, k) => used.add(k)); for (let k = di; k < di + d1.used; k++) used.add(k);
        let d2 = null; { const k = di + d1.used, d = dateAt(ws, k); if (d && !(d.used > 1 && MONEY.test(ws[k + 1]?.t || ''))) { d2 = d; for (let q = k; q < k + d.used; q++) used.add(q); } }
        const date = mkDate(d1), date2 = d2 ? mkDate(d2) : null;
        if (!date) { continue; }
        lastDate = date; flush();
        const descWords = ws.filter((w, k) => !used.has(k) && !monies.some(m => m.k === k));
        const descX = descWords[0]?.x0 ?? (head?.cols.find(c => c.role === 'desc')?.x0 ?? ws[0].x0 + 60);
        if (!monies.length) {
          if (!descWords.length && !table) continue;
          pending = { dateX: ws[di].x0, date, date2, desc: descWords.map(w => w.t).join(' '), page: p, y: l.y, h: l.h, descX, lastY: l.y, order, section, title, lines: 1 };
          last = null; continue;
        }
        const a = (descWords.map(w => w.t).join(' ').match(SENTENCE) || []).length > 2 ? null : assign(monies, head, ws, descWords);
        if (a?.m && !a.m.v && a.balance == null) { last = null; continue; } // $0.00 fee and interest lines
        if (!a || !a.m) { unused.push({ page: p, y: l.y, text: l.text, amount: monies[0].v, date }); continue; }
        const row = { dateX: ws[di].x0, date, date2, desc: descText(descWords, monies, a, ws, used), ...a, section, page: p, y: l.y, h: l.h, descX, lastY: l.y, order, title, headed: !!head, maybe: !head && !section || (d1.y && period.from && Math.abs(dayNo(date) - dayNo(period.to)) > 60 + dayNo(period.to) - dayNo(period.from)) ? 'loose' : undefined };
        rows.push(row); last = row; continue;
      }
      if (monies.length) {
        const descWords = ws.filter((w, k) => !monies.some(m => m.k === k));
        const wordy = (label.match(SENTENCE) || []).length > 2;
        const a = !wordy && (head || pending) ? assign(monies, head, ws, descWords) : null;
        const dcol = head?.cols.find(c => c.role === 'desc');
        if (pending && a && l.y - pending.lastY < l.h * 3 && a.m) {
          const row = { date: pending.date, date2: pending.date2, desc: [pending.desc, descText(descWords, monies, a, ws, new Set())].filter(Boolean).join(' '), ...a, section, page: p, y: pending.y, h: l.h, descX: pending.descX, lastY: l.y, order, title, headed: !!head };
          rows.push(row); last = row; pending = null; continue;
        }
        // banks that print the date once for several rows
        if (a && a.m && (/[a-z]{2}/i.test(descWords.map(w => w.t).join(' ')) || carry) && table && head && lastDate && looksLikeRow(monies, head) && (!dcol || !descWords.length || descWords[0].x0 > (head.cols.find(c => c.role === 'date')?.x1 ?? -1) - 4) && !/total|page|this period|balance|carried|brought/i.test(label)) {
          const row = { date: lastDate, desc: [carry, descText(descWords, monies, a, ws, new Set())].filter(Boolean).join(' '), ...a, section, page: p, y: l.y, h: l.h, descX: descWords[0]?.x0 ?? 0, lastY: l.y, order, title, headed: true, sameDay: true };
          carry = ''; rows.push(row); last = row; continue;
        }
        if (a && a.balance != null && !a.m && last && l.y - last.lastY < l.h * 2.2 && table) { if (last.balance == null) last.balance = a.balance; const more = descWords.map(w => w.t).join(' '); if (more) last.desc += ' ' + more; last.lastY = l.y; continue; }
        if (table || section) unused.push({ page: p, y: l.y, text: l.text, amount: monies[0].v, date: lastDate });
        flush(); last = null; continue;
      }
      // the rest of a long description
      if (textFirst && table && !pending && lastDate && head && section !== 'skip' && ws.length < 20 && ws[0].x0 > (head.cols.find(c => c.role === 'date')?.x0 ?? -1) + 4) { carry = (carry + ' ' + l.text).trim().slice(-160); continue; }
      const t = last || pending;
      if (t && l.y - t.lastY < l.h * 1.9 && ws[0].x0 >= t.descX - 8 && !/^page \d|continued|^\(?continue/i.test(l.text) && (t.lines || 1) < 7) {
        const limit = head?.cols.filter(c => ['debit', 'credit', 'amount', 'balance'].includes(c.role)).map(c => c.x0).sort((a, b) => a - b).find(x => x > t.descX + 30) ?? Infinity;
        const part = ws.filter(w => w.x0 < limit).map(w => w.t).join(' ');
        if (part) { t.desc = (t.desc + ' ' + part).trim(); t.lastY = l.y; t.lines = (t.lines || 1) + 1; }
      } else if (last || pending) { if (l.y - (last || pending).lastY > l.h * 4) { last = null; } }
    }
  });

  const accounts = splitAccounts(rows, marks, card).map(a => finish(a, card, opts));
  const real1 = accounts.filter(a => a.txns.length || a.opening != null && a.closing != null), real2 = real1.some(a => a.txns.length) ? real1.filter(a => a.txns.length) : real1;
  for (const a of real2) { a.period = { ...period }; unused.push(...(a.left || [])); }
  return { ok: rows.length > 0, reason: rows.length ? null : 'none', card, dayFirst: df, period, accounts: real2.length ? real2 : accounts, unused, text };
}

function isHeadingLook(lines, i) { const a = lines[i - 1], b = lines[i + 1], l = lines[i]; return (!a || l.y - a.y > l.h * 1.7) && (!b || b.y - l.y > l.h * 1.2); }
const colDist = (w, c) => Math.min(Math.abs(w.x1 - c.x1), Math.abs((w.x0 + w.x1) / 2 - (c.x0 + c.x1) / 2), Math.abs(w.x0 - c.x0));
function looksLikeRow(monies, head) { const mc = head.cols.filter(c => ['debit', 'credit', 'amount'].includes(c.role)); return monies.some(m => mc.some(c => colDist(m.w, c) < 26)); }
function pickBalance(monies, head, table, isOpen) {
  if (monies.length === 1) return monies[0];
  const bc = table && head?.cols.find(c => c.role === 'balance');
  if (bc) return monies.slice().sort((a, b) => colDist(a.w, bc) - colDist(b.w, bc))[0];
  return monies[0];
}
const monies0 = (ws) => ws.some(w => MONEY.test(w.t));
const startsDate = (ws) => !!dateAt(ws, 0);
// decide which number on the line is the amount and which is the balance
function assign(monies, head, ws, descWords) {
  // numbers inside the description ("$62.70 check") sit left of later words
  let ms = monies;
  if (head) {
    const mc = head.cols.filter(c => ['debit', 'credit', 'amount', 'balance'].includes(c.role));
    if (mc.length) {
      const got = {}; 
      for (const m of ms) { const c = mc.map(c => ({ c, d: colDist(m.w, c) })).sort((a, b) => a.d - b.d)[0]; if (c.d < 45 && (!got[c.c.role] || c.d < got[c.c.role].d)) got[c.c.role] = { m, d: c.d }; }
      const amt = got.debit && got.credit ? (got.debit.m.v ? (got.credit.m.v ? null : got.debit.m) : got.credit.m) : (got.debit || got.credit || got.amount)?.m;
      const role = got.debit && got.credit ? (got.debit.m.v ? 'debit' : 'credit') : got.debit ? 'debit' : got.credit ? 'credit' : got.amount ? 'amount' : null;
      if (amt) return { m: amt, role, balance: got.balance ? signed(got.balance.m) : null };
      if (got.balance && mc.length > 1 && ms.length === 1) return { m: null, role: null, balance: signed(got.balance.m) };
    }
  }
  if (!head && ms.length) { const i = ws.indexOf(ms[ms.length - 1].w), after = ws.slice(i + 1).filter(w => /[a-z]{2}/i.test(w.t)).length, before = descWords.filter(w => w.x1 < ms[0].w.x0).length; if (after > 1 && before > 0) return null; }
  const lastDescX = Math.max(0, ...descWords.map(w => w.x1));
  const right = ms.filter(m => m.w.x0 >= lastDescX - 2);
  if (right.length) ms = right;
  if (ms.length === 1) return { m: ms[0], role: 'amount', balance: null };
  return { m: ms[0], role: 'amount', balance: signed(ms[ms.length - 1]), guess: true };
}
const signed = (m) => m.sign < 0 ? -m.v : m.v;
function descText(descWords, monies, a, ws, used) {
  const keep = ws.filter((w, k) => !used.has(k) && !(a.m && w === a.m.w) && !monies.some(m => m.w === w && m.w.x0 >= Math.max(0, ...descWords.map(x => x.x0))));
  return keep.map(w => w.t).join(' ').trim();
}

// After an opening balance: rows, then a closing balance this account has never printed, mean a second account starts here.
function newAccountAhead(ev, q, cur) {
  let rows = 0;
  for (let k = q + 1; k < ev.length; k++) { const e = ev[k]; if (e.r) { rows++; continue; } if (e.m.kind === 'open') return false; return rows > 0 && !cur.closes.some(c => near(Math.abs(c.v), Math.abs(e.m.v))); }
  return false;
}
function splitAccounts(rows, marks, card) {
  const ev = [...rows.filter(r => r.m).map(r => ({ o: r.order, r })), ...marks.map(m => ({ o: m.order, m }))].sort((a, b) => a.o - b.o);
  const out = []; let cur = { opens: [], closes: [], rows: [] };
  for (const [q, e] of ev.entries()) {
    if (e.r) { cur.rows.push(e.r); continue; }
    const m = e.m;
    if (m.kind === 'open') {
      const same = cur.opens.some(o => near(Math.abs(o.v), Math.abs(m.v)));
      const lastBal = [...cur.rows].reverse().find(r => r.balance != null)?.balance;
      const carried = /forward|b\/f/i.test(m.label) && (lastBal == null || near(Math.abs(lastBal), Math.abs(m.v)) || !cur.closes.length);
      const lastRow = cur.rows.length ? cur.rows[cur.rows.length - 1].order : -1, closedAfter = lastRow >= 0 && cur.opens.length && cur.closes.length && !/forward|b\/f/i.test(m.label) && newAccountAhead(ev, q, cur);
      if (cur.rows.length && (!same || closedAfter) && !carried && (cur.closes.length || cur.opens.length)) { out.push(cur); cur = { opens: [], closes: [], rows: [] }; }
      if (!(cur.rows.length && carried)) cur.opens.push(m);
    } else if (!(/forward|c\/f/i.test(m.label) && cur.closes.some(c => !/forward|c\/f/i.test(c.label)) )) cur.closes.push(m);
  }
  out.push(cur);
  for (const seg of out) { // anything printed after an in-table closing balance
    const lastClose = [...seg.closes].reverse().find(c => c.inTable !== false || seg.rows.some(r => r.order < c.order));
    const n = lastClose ? seg.rows.filter(r => r.order < lastClose.order).length : 0;
    if (n && n < seg.rows.length) for (const r of seg.rows) if (r.order > lastClose.order && !r.maybe) r.maybe = 'after';
  }
  return out;
}

const IN_WORDS = /\b(deposit|credit|refund|payroll|interest (paid|earned|payment|credit)|direct dep|transfer from|zelle (payment )?from|payment from|received|cash ?back|reversal|rebate|ach dep|return of)\b/i;
const CARD_IN = /payment|thank you|credit|refund|return|cash ?back|reversal|autopay/i;

function finish(seg, card, opts) {
  // Rows that might not be transactions (a list of daily balances, a table printed after the
  // closing balance, a date and an amount in ordinary text) are kept or left out as a group,
  // whichever makes the statement add up.
  const kinds = [...new Set(seg.rows.map(r => r.maybe).filter(Boolean))];
  let best = null;
  for (let mask = 0; mask < 1 << kinds.length; mask++) {
    const drop = new Set(kinds.filter((_, i) => mask >> i & 1));
    const kept = seg.rows.filter(r => !drop.has(r.maybe) && !/^(sub-?)?total:?$/i.test(r.desc.trim()));
    const f = finishWith({ ...seg, rows: kept }, card, opts);
    const score = f.score - drop.size * 0.5 - (drop.has('list') ? 0 : 0.2) + (drop.has('after') ? 0.7 : 0);
    if (!best || score > best.s) best = { s: score, f, left: seg.rows.filter(r => drop.has(r.maybe)) };
  }
  best.f.left = best.left.map(r => ({ page: r.page, y: r.y, text: r.desc, amount: r.m.v, date: r.date }));
  return best.f;
}
function finishWith(seg, card, opts) {
  const rows = seg.rows;
  const anyNeg = rows.some(r => r.role === 'amount' && r.m.sign < 0), anyPos = rows.some(r => r.role === 'amount' && r.m.sign > 0);
  const crMarks = rows.some(r => r.m.mark === 'CR'), drMarks = rows.some(r => r.m.mark === 'DR');
  const printsBalance = rows.filter(r => r.balance != null).length;
  // each way of reading unsigned amounts; the one that adds up wins
  const sure = (r) => {
    if (r.role === 'debit') return card ? -1 : -1;
    if (r.role === 'credit') return 1;
    if (r.m.mark === 'CR') return 1;
    if (r.m.mark === 'DR') return -1;
    if (r.m.sign) return card ? -r.m.sign : r.m.sign;
    return 0;
  };
  const byWords = (r) => (card ? CARD_IN : IN_WORDS).test(r.desc.replace(/\bcredit (one|card|karma|union|acceptance|corp)\b/gi, '')) ? 1 : -1;
  const bySection = (r) => r.section === 'credit' ? 1 : r.section === 'debit' || r.section === 'checks' ? -1 : 0;
  const readings = {
    section: (r) => sure(r) || bySection(r) || (anyNeg && !card ? 1 : anyPos && !card ? -1 : card ? -1 : crMarks ? -1 : byWords(r)),
    signs: (r) => sure(r) || (card ? -1 : anyNeg ? 1 : anyPos ? -1 : 0) || bySection(r) || byWords(r),
    words: (r) => sure(r) || bySection(r) || byWords(r),
    // sections decide even where a minus is printed the other way round
    sectionFirst: (r) => bySection(r) ? bySection(r) * (r.m.sign < 0 && r.section === 'credit' && !card ? -1 : 1) : sure(r) || byWords(r),
    plus: (r) => sure(r) || bySection(r) || 1,
    cardAsBank: (r) => (r.m.sign && r.role === 'amount' ? r.m.sign : 0) || sure(r) || bySection(r) || 1,
  };
  const opens = seg.opens.length ? seg.opens : [null], closes = seg.closes.length ? seg.closes : [null];
  // on a card the balance is money owed, so it counts as negative; "CR" means the bank owes you
  const bal = (m, k) => m == null ? null : card ? (/CR/i.test(m.label) || m.sign < 0 ? Math.abs(m.v) : -Math.abs(m.v)) * (k ? 1 : 1) : m.v;
  let best = null;
  for (const [how, f] of Object.entries(readings)) {
    const signs = rows.map(f), amts = rows.map((r, i) => signs[i] * r.m.v), tot = sum(amts);
    for (const o of opens) for (const c of closes) {
      const ov = bal(o), cv = bal(c);
      const proved = ov != null && cv != null && near(ov + tot, cv);
      const chain = checkChain(rows, amts, ov, card);
      const miss = ov != null && cv != null ? Math.abs(cents(cv) - cents(ov) - cents(tot)) / 100 : null;
      const score = (proved ? 1000 : 0) + (miss == null ? 0 : 0.6 / (1 + miss)) + (chain.seen ? chain.good / chain.seen * 100 : 0) + (o && c && o.order < c.order ? 1 : 0) + (o?.inTable ? 1 : 0) - (how === 'section' ? 0 : how === 'signs' ? 0.1 : 0.3);
      if (!best || score > best.score) best = { score, how, signs, amts, o, c, ov, cv, proved, chain };
    }
  }
  let { amts, ov, cv } = best;
  if (ov == null && best.chain.start != null) ov = best.chain.start;
  // use the printed running balance to settle any signs still in doubt
  const doubtful = rows.map(r => !sure(r));
  const fixed = settleByBalance(rows, amts, ov, doubtful, best.chain.reverse, card);
  if (fixed) { amts = fixed.amts; }
  const chain = checkChain(rows, amts, ov, card);
  if (cv == null && chain.end != null && chain.seen) { cv = chain.end; best.cInferred = true; }
  const txns = rows.map((r, i) => ({ id: i, date: r.date, date2: r.date2 || null, desc: tidy(r.desc) || 'No description', amount: cents(amts[i]) / 100, check: r.check || checkNo(r), balance: r.balance, page: r.page, y: r.y, h: r.h, lastY: r.lastY ?? r.y, sign: r.m.sign || r.role !== 'amount' ? 'printed' : fixed?.changed.has(i) ? 'balance' : bySection(r) ? 'section' : anyNeg || anyPos ? 'printed' : 'guess' }));
  const title = rows.find(r => r.title)?.title || seg.opens[0]?.title || null;
  return { score: best.score, title, opening: ov, closing: cv, openingFound: seg.opens.length > 0, closingFound: seg.closes.length > 0, txns, reverse: chain.reverse, printsBalance, readAs: best.how, card };
}
const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s\-–|*•]+/, '').trim();
const checkNo = (r) => (r.desc.match(/^(?:check|chk|cheque)\s*#?\s*(\d{2,8})\b/i) || [])[1] || null;

// Walk the rows against each balance the bank printed. Tries oldest-first and newest-first.
export function checkChain(rows, amts, opening, card) {
  const walk = (idx) => {
    let run = opening, good = 0, seen = 0, start = null, end = null; const breaks = [];
    for (const i of idx) {
      const b = rows[i].balance;
      if (run == null && b != null) { let before = 0; for (const j of idx) { before += cents(amts[j]); if (j === i) break; } start = (cents(b) - before) / 100; run = b; seen++; good++; end = b; continue; }
      if (run != null) run = (cents(run) + cents(amts[i])) / 100;
      if (b == null) continue;
      seen++; end = b;
      if (near(run, b) || (card && near(-run, b))) good++; else { breaks.push({ i, expected: run, printed: b, off: (cents(b) - cents(run)) / 100 }); run = b; }
    }
    return { good, seen, breaks, start, end };
  };
  const f = [...rows.keys()], fwd = walk(f), rev = walk(f.slice().reverse());
  return rev.good > fwd.good ? { ...rev, reverse: true } : { ...fwd, reverse: false };
}
function settleByBalance(rows, amts, opening, doubtful, reverse, card) {
  if (opening == null || !doubtful.some(Boolean)) return null;
  const idx = [...rows.keys()]; if (reverse) idx.reverse();
  const out = amts.slice(), changed = new Set(); let run = cents(opening), group = [];
  const col = (j) => Math.round((rows[j].m.w?.x1 ?? 0) / 6), votes = new Map(), open2 = [];
  const vote = (j, sign) => { const k = col(j), v = votes.get(k) || [0, 0]; v[sign > 0 ? 0 : 1]++; votes.set(k, v); };
  const lean = (j) => { let a = 0, b = 0; for (const d of [-1, 0, 1]) { const v = votes.get(col(j) + d); if (v) { a += v[0]; b += v[1]; } } return a > b * 3 ? 1 : b > a * 3 ? -1 : 0; };
  for (const i of idx) {
    group.push(i); const b = rows[i].balance; if (b == null) continue;
    const need = cents(b) - run, have = group.reduce((s, j) => s + cents(out[j]), 0);
    if (need !== have) {
      const free = group.filter(j => doubtful[j]);
      if (free.length && free.length <= 14) {
        const base = group.filter(j => !doubtful[j]).reduce((s, j) => s + cents(out[j]), 0); let hits = [];
        for (let mask = 0; mask < 1 << free.length && hits.length < 40; mask++) { let s = base; free.forEach((j, k) => { s += (mask >> k & 1 ? -1 : 1) * cents(rows[j].m.v); }); if (s === need) hits.push(mask); }
        if (hits.length) free.forEach((j, k) => { const v = (hits[0] >> k & 1 ? -1 : 1) * rows[j].m.v; if (cents(v) !== cents(out[j])) { out[j] = v; changed.add(j); } });
        if (hits.length > 1) open2.push({ free, hits }); // more than one way to make the balance: the columns decide below
        if (hits.length === 1) free.forEach(j => vote(j, out[j]));
      } else if (free.length > 14) open2.push({ free, hits: null });
    } else for (const j of group) if (doubtful[j]) vote(j, out[j]);
    run = cents(b); group = [];
  }
  for (const g of open2) {
    if (!g.hits) continue;
    const fit = (mask) => g.free.reduce((n, j, k) => n + (lean(j) === (mask >> k & 1 ? -1 : 1) ? 1 : 0), 0);
    const best = g.hits.slice().sort((a, b) => fit(b) - fit(a))[0];
    g.free.forEach((j, k) => { const v = (best >> k & 1 ? -1 : 1) * rows[j].m.v; if (cents(v) !== cents(out[j])) { out[j] = v; changed.add(j); } else if (cents(v) === cents(amts[j])) changed.delete(j); });
  }
  return changed.size ? { amts: out, changed } : null;
}

// ---------- scans ----------
// Text recognition hands back one line per word with its box in pixels (Tesseract's TSV). This turns it into the same
// words-at-positions the PDF reader gives, so a scan goes through exactly the same reading and the same proof.
export function ocrItems(tsv, pxPerPoint = 1) {
  const k = 1 / pxPerPoint, items = []; let line = null;
  for (const row of String(tsv).split('\n').slice(1)) {
    const r = row.split('\t'); if (r.length < 12) continue;
    if (r[0] === '4') line = { top: +r[7], h: +r[9] };
    if (r[0] !== '5' || !r[11].trim() || +r[10] < 20 || !line) continue;
    const str = r[11].trim().replace(/^[|\[\]]+|[|\[\]]+$/g, '').replace(/(\d)[oO](?=[\d.,]|$)/g, '$10').replace(/^[S§](\d)/, '$$$1');
    if (!str) continue;
    items.push({ str, x: +r[6] * k, y: (line.top + line.h) * k - Math.min(line.h, +r[9] * 1.6) * k * 0.12, w: +r[8] * k, h: Math.max(5, Math.min(line.h, +r[9] * 1.6) * k * 0.8), conf: +r[10] });
  }
  return items;
}

// ---------- the proof ----------

export function prove(acct, unused = []) {
  const t = acct.txns, total = sum(t.map(x => x.amount));
  const inn = sum(t.filter(x => x.amount > 0).map(x => x.amount)), outt = sum(t.filter(x => x.amount < 0).map(x => x.amount));
  const have = acct.opening != null && acct.closing != null;
  const should = have ? (cents(acct.closing) - cents(acct.opening)) / 100 : null;
  const diff = have ? (cents(should) - cents(total)) / 100 : null;
  const chain = checkChain(t, t.map(x => x.amount), acct.opening, acct.card);
  const hints = [];
  if (have && diff) {
    const half = t.filter(x => cents(x.amount) * -2 === cents(diff));
    if (half.length && half.length <= 3) hints.push({ kind: 'flip', ids: half.map(x => x.id), text: `${half.length === 1 ? 'One amount' : 'Any one of these amounts'} read the wrong way round would explain it` });
    const lost = unused.filter(u => cents(u.amount) === Math.abs(cents(diff))).slice(0, 3);
    for (const u of lost) hints.push({ kind: 'add', line: u, amount: diff, text: `Page ${u.page + 1} has a line with this exact amount that wasn’t counted` });
    const extra = t.filter(x => cents(x.amount) === -cents(diff));
    if (extra.length && extra.length <= 3) hints.push({ kind: 'extra', ids: extra.map(x => x.id), text: 'A line of exactly this amount may not be a transaction, or was counted twice' });
  }
  const status = !t.length ? 'empty' : !have ? 'nobalance' : diff ? 'off' : (chain.breaks.length ? 'rows' : 'proved');
  return { status, total, moneyIn: inn, moneyOut: outt, should, diff, breaks: chain.breaks, checked: chain.seen, good: chain.good, reverse: chain.reverse, hints };
}

// Several months together: do they follow on, is a month missing, is one loaded twice?
export function chainStatements(list) {
  const s = list.filter(x => x.acct.txns.length && x.acct.opening != null && x.acct.closing != null).map(x => ({ ...x, first: x.period?.from || x.acct.txns.map(t => t.date).sort()[0], last: x.period?.to || x.acct.txns.map(t => t.date).sort().pop() })).sort((a, b) => a.first < b.first ? -1 : 1);
  const notes = [];
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i];
    if (a.first === b.first && near(a.acct.opening, b.acct.opening) && near(a.acct.closing, b.acct.closing)) { notes.push({ kind: 'double', a: a.name, b: b.name }); continue; }
    if (a.last && b.first && dayNo(b.first) - dayNo(a.last) > 12) notes.push({ kind: 'missing', a: a.name, b: b.name, from: a.last, to: b.first });
    if (!near(a.acct.closing, b.acct.opening)) notes.push({ kind: 'gap', a: a.name, b: b.name, closed: a.acct.closing, opened: b.acct.opening, off: (cents(b.acct.opening) - cents(a.acct.closing)) / 100 });
  }
  return { ordered: s, notes };
}

// ---------- files out ----------
const x = (s) => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// OFX 1.02, the format accounting programs read as a bank download
export function toOFX(txns, { card = false, account = '0000', closing = 0, asOf } = {}) {
  const day = (d) => d.replace(/-/g, '') + '120000'; const ds = txns.map(t => t.date).sort(); const seen = {};
  const rows = txns.map(t => { const k = t.date + cents(t.amount) + t.desc; seen[k] = (seen[k] || 0) + 1; let h = 5381; for (const ch of k + seen[k]) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0; return `<STMTTRN><TRNTYPE>${t.check ? 'CHECK' : t.amount < 0 ? 'DEBIT' : 'CREDIT'}<DTPOSTED>${day(t.date)}<TRNAMT>${t.amount.toFixed(2)}<FITID>${t.date.replace(/-/g, '')}${h}${t.check ? `<CHECKNUM>${t.check}` : ''}<NAME>${x(t.desc.slice(0, 32))}<MEMO>${x(t.desc.slice(0, 250))}</STMTTRN>`; }).join('\n');
  const from = `<${card ? 'CCACCTFROM' : 'BANKACCTFROM'}>${card ? '' : '<BANKID>000000000'}<ACCTID>${x(account)}${card ? '' : '<ACCTTYPE>CHECKING'}</${card ? 'CCACCTFROM' : 'BANKACCTFROM'}>`;
  const body = `<CURDEF>USD${from}<BANKTRANLIST><DTSTART>${day(ds[0])}<DTEND>${day(ds[ds.length - 1])}\n${rows}\n</BANKTRANLIST><LEDGERBAL><BALAMT>${closing.toFixed(2)}<DTASOF>${day(asOf || ds[ds.length - 1])}</LEDGERBAL>`;
  return `OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE\n\n<OFX><SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS><DTSERVER>${day(ds[ds.length - 1])}<LANGUAGE>ENG</SONRS></SIGNONMSGSRSV1>${card ? `<CREDITCARDMSGSRSV1><CCSTMTTRNRS><TRNUID>0<STATUS><CODE>0<SEVERITY>INFO</STATUS><CCSTMTRS>${body}</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1>` : `<BANKMSGSRSV1><STMTTRNRS><TRNUID>0<STATUS><CODE>0<SEVERITY>INFO</STATUS><STMTRS>${body}</STMTRS></STMTTRNRS></BANKMSGSRSV1>`}</OFX>\n`;
}
