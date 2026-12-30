// Load Watch engine: turn a table with a date column into one line of facts per day, then judge each day against the days before it. Pure functions, no DOM.
import { day, iso, toCsv } from './csv.js';
export { day, iso, toCsv };
const txt = (v) => String(v ?? '').trim();
const isBlank = (v) => { const s = txt(v); return s === '' || /^(null|na|n\/a|nan|none|-)$/i.test(s); };
const toNum = (v) => { const s = txt(v).replace(/[$,]/g, ''); if (s === '' || !/^-?\d*\.?\d+(e-?\d+)?$/i.test(s)) return null; return Number(s); };
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const weekday = (d) => ((d + 4) % 7 + 7) % 7;

/** Look at the columns: which hold dates, numbers or a short list of labels, and which one could be the row's unique id. */
export function profile(rows) {
  const names = rows.length ? Object.keys(rows[0]) : [], n = rows.length, cols = [];
  for (const name of names) {
    let blank = 0, nums = 0, dates = 0; const seen = new Set();
    for (const r of rows) { const v = r[name]; if (isBlank(v)) { blank++; continue; } if (toNum(v) != null) nums++; else if (day(v) != null) dates++; seen.add(txt(v)); }
    const filled = n - blank, kind = !filled ? 'empty' : dates >= filled * .95 ? 'date' : nums >= filled * .95 ? 'number' : seen.size <= 30 ? 'label' : 'text';
    cols.push({ name, kind, blank, filled, distinct: seen.size, unique: filled === n && seen.size === n });
  }
  const date = cols.find(c => c.kind === 'date' && /date|day|time|loaded|created|posted/i.test(c.name)) || cols.find(c => c.kind === 'date');
  const idCol = cols.find(c => c.unique && /id$|_id|number|key|^id/i.test(c.name)) || cols.filter(c => c.kind !== 'date' && c.distinct > n * .9 && /id$|_id|number|key|^id/i.test(c.name))[0];
  return { cols, date: date?.name ?? null, key: idCol?.name ?? null };
}

/** One record per calendar day from the first date to the last: rows, blanks and totals by column, label counts, repeated ids. */
export function daily(rows, P, { dateCol = P.date, keyCol = P.key } = {}) {
  const numCols = P.cols.filter(c => c.kind === 'number' && c.name !== keyCol).map(c => c.name), labCols = P.cols.filter(c => c.kind === 'label').map(c => c.name), watch = P.cols.filter(c => c.name !== dateCol && c.kind !== 'empty').map(c => c.name);
  const by = new Map(); let undated = 0;
  const make = (d) => ({ d, rows: 0, blank: Object.fromEntries(watch.map(c => [c, 0])), sum: Object.fromEntries(numCols.map(c => [c, 0])), vals: Object.fromEntries(numCols.map(c => [c, []])), count: Object.fromEntries(numCols.map(c => [c, 0])), neg: Object.fromEntries(numCols.map(c => [c, 0])), labels: Object.fromEntries(labCols.map(c => [c, new Map()])), keys: new Map(), repeats: 0 });
  for (const r of rows) {
    const d = day(r[dateCol]); if (d == null) { undated++; continue; }
    if (!by.has(d)) by.set(d, make(d)); const x = by.get(d); x.rows++;
    for (const c of watch) if (isBlank(r[c])) x.blank[c]++;
    for (const c of numCols) { const v = toNum(r[c]); if (v != null) { x.sum[c] += v; x.vals[c].push(v); x.count[c]++; if (v < 0) x.neg[c]++; } }
    for (const c of labCols) if (!isBlank(r[c])) { const v = txt(r[c]); x.labels[c].set(v, (x.labels[c].get(v) || 0) + 1); }
    if (keyCol && !isBlank(r[keyCol])) { const k = txt(r[keyCol]); x.keys.set(k, (x.keys.get(k) || 0) + 1); }
  }
  if (!by.size) return { days: [], numCols, labCols, watch, undated, dateCol, keyCol };
  const first = Math.min(...by.keys()), last = Math.max(...by.keys()), days = [];
  for (let d = first; d <= last; d++) {
    const x = by.get(d) || make(d); x.repeats = [...x.keys.values()].reduce((a, v) => a + (v > 1 ? v - 1 : 0), 0);
    // the average of the middle 80% of values, and a spread, so that a few huge values cannot move either
    x.mid = {}; x.spread = {};
    for (const c of numCols) {
      const v = x.vals[c].sort((a, b) => a - b), n = v.length, k = Math.floor(n * .1);
      if (!n) { x.mid[c] = x.spread[c] = null; continue; }
      let sum = 0; for (let j = k; j < n - k; j++) sum += v[j]; x.mid[c] = sum / (n - 2 * k);
      const w = v.map((y, j) => j < k ? v[k] : j >= n - k ? v[n - k - 1] : y), mean = w.reduce((a, y) => a + y, 0) / n;
      x.spread[c] = n > 1 ? Math.sqrt(w.reduce((a, y) => a + (y - mean) ** 2, 0) / (n - 1)) : 0;
    }
    delete x.vals; days.push(x);
  }
  return { days, numCols, labCols, watch, undated, dateCol, keyCol };
}

/** What is normal for a value on this kind of day: the middle of the same weekday over the weeks before, and how much it usually moves. */
export function usual(values) {
  const v = values.filter(x => x != null); if (v.length < 4) return null;
  const mid = median(v), spread = 1.4826 * median(v.map(x => Math.abs(x - mid)));
  return { mid, spread, n: v.length };
}
const sameWeekday = (D, i, weeks, ignore) => { const out = []; for (let j = i - 7; j >= 0 && out.length < weeks; j -= 7) if (!ignore.has(D.days[j].d)) out.push(D.days[j]); return out; };

/**
 * Judge day i using only the days before it. Returns the checks that failed.
 * sens is how many "usual moves" away counts as wrong (4 by default). floor is the smallest move worth flagging, as a share of normal.
 * ignore is a set of days to leave out of the history, such as holidays or days already known to be bad.
 */
export function check(D, i, { sens = 4, weeks = 8, floor = .2, nullJump = .05, ignore = new Set() } = {}) {
  const x = D.days[i], past = sameWeekday(D, i, weeks, ignore), busy = past.filter(p => p.rows > 0), out = [];
  const flag = (kind, col, text, extra = {}) => out.push({ kind, col, text, ...extra });
  const rowsU = usual(past.map(p => p.rows));
  if (!rowsU) return { d: x.d, ready: false, flags: out };
  // 1. how many rows
  const band = Math.max(sens * rowsU.spread, floor * rowsU.mid), lo = rowsU.mid - band, hi = rowsU.mid + band;
  if (x.rows === 0 && rowsU.mid > 0) flag('missing', null, `No rows at all. This weekday usually has about ${Math.round(rowsU.mid)}.`, { expected: rowsU.mid, got: 0 });
  else if (x.rows < lo) flag('low', null, `${x.rows} rows. This weekday usually has about ${Math.round(rowsU.mid)}, and ${Math.ceil(lo)} would still be normal.`, { expected: rowsU.mid, got: x.rows, lo, hi });
  else if (x.rows > hi) flag('high', null, `${x.rows} rows. This weekday usually has about ${Math.round(rowsU.mid)}, and ${Math.floor(hi)} would still be normal.`, { expected: rowsU.mid, got: x.rows, lo, hi });
  if (x.rows === 0) return { d: x.d, ready: true, flags: out, rows: { mid: rowsU.mid, lo, hi } };
  // 2. the same id more than once
  if (x.repeats > 0) flag('repeat', D.keyCol, `${x.repeats} row${x.repeats > 1 ? 's repeat' : ' repeats'} an id already loaded for this day${x.repeats >= x.rows * .4 ? '. It looks like the file was loaded twice' : ''}.`, { got: x.repeats });
  // 3. blanks where there usually are none
  for (const c of D.watch) {
    const rate = x.blank[c] / x.rows, u = usual(busy.map(p => p.blank[c] / p.rows)); if (!u) continue;
    const worst = Math.max(...busy.map(p => p.blank[c] / p.rows));
    if (rate > Math.max(worst, u.mid + sens * u.spread) + nullJump) flag('blank', c, `${(rate * 100).toFixed(0)}% of ${c} is blank. It is usually ${(u.mid * 100).toFixed(u.mid < .1 ? 1 : 0)}%.`, { expected: u.mid, got: rate });
  }
  // 4. the typical size of a number: the average of the middle 80%, so one huge order cannot set it off
  for (const c of D.numCols) {
    if (!x.count[c]) continue; const now = x.mid[c], had = busy.filter(p => p.count[c]), u = usual(had.map(p => p.mid[c])); if (!u) continue;
    // an average of few rows moves a lot by chance, so the allowance grows as the day's row count shrinks
    const typical = median(had.filter(p => p.count[c] > 1).map(p => p.spread[c])) ?? x.spread[c] ?? 0;
    const b = Math.max(sens * Math.sqrt(u.spread ** 2 + (typical / .8) ** 2 / x.count[c]), floor * Math.abs(u.mid));
    if (Math.abs(now - u.mid) > b) { const ratio = u.mid ? now / u.mid : 0, near = [100, 1000, .01, .001].find(m => Math.abs(ratio / m - 1) < .25); flag('size', c, `The typical ${c} is ${fmt(now)}. It is usually about ${fmt(u.mid)}.${near ? ` That is ${near > 1 ? near + ' times too big' : 1 / near + ' times too small'}, which looks like a change of units.` : ''}`, { expected: u.mid, got: now }); }
    if (x.neg[c] > 0 && busy.every(p => p.neg[c] === 0)) flag('negative', c, `${x.neg[c]} negative value${x.neg[c] > 1 ? 's' : ''} in ${c}. There have been none before.`, { got: x.neg[c] });
  }
  // 5. labels never seen before, and usual labels gone missing
  const before = D.days.slice(0, i).filter(p => !ignore.has(p.d));
  for (const c of D.labCols) {
    const known = new Map(); let total = 0; for (const p of before) for (const [v, n] of p.labels[c]) { known.set(v, (known.get(v) || 0) + n); total += n; }
    if (!known.size) continue;
    for (const [v, n] of x.labels[c]) if (!known.has(v)) { const twin = [...known.keys()].find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === v.toLowerCase().replace(/[^a-z0-9]/g, '')); flag('new', c, `${c} has a value never seen before: "${v}" on ${n} row${n > 1 ? 's' : ''}.${twin ? ` It looks like "${twin}" typed differently.` : ''}`, { value: v, got: n, twin: twin || null }); }
    const labeled = [...x.labels[c].values()].reduce((a, n) => a + n, 0);     // a usual label is only "gone" if its absence would be very unlikely by chance
    for (const [v, n] of known) if (!x.labels[c].has(v) && labeled > 0 && n / total >= .05 && Math.pow(1 - n / total, labeled) < .001) flag('gone', c, `No rows with ${c} "${v}". It is usually ${(n / total * 100).toFixed(0)}% of the rows.`, { value: v, expected: n / total });
  }
  return { d: x.d, ready: true, flags: out, rows: { mid: rowsU.mid, lo, hi } };
}
const fmt = (v) => Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : Math.abs(v) >= 1 ? v.toFixed(2) : v.toPrecision(2);

/** Every day that has enough history, judged as if it had just arrived. */
export function backtest(D, opt = {}) { return D.days.map((_, i) => check(D, i, opt)); }
/** Is the newest data as new as it should be? */
export function fresh(D, asOf) { if (!D.days.length) return null; const last = [...D.days].reverse().find(x => x.rows > 0).d; return { last, behind: asOf - last }; }
