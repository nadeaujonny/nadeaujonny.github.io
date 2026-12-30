// Stock targets from how similar parts behaved. The method and the replay test are the ones from the study in ../src. Pure functions, no page code.
export { parseCsv, toCsv } from './csv.js';
const EDGES = [0, 1, 2, 3, 4, 5, 6, 8, 10, 13, 17, 23, 32, 50], KNOWN = ['part', 'description', 'on_hand', 'on_order', 'unit_cost'];
const sum = (a, i, j) => { let s = 0; for (let k = i; k < j; k++) s += a[k]; return s; };
const slug = (s) => String(s).trim().toLowerCase().replace(/\W+/g, '_').replace(/^_|_$/g, '');

/** Read usage, either one row per part with a column per month, or rows of part, month, qty. */
export function readUsage({ head, rows }) {
  const names = new Map(head.map(h => [slug(h), h])), problems = [], need = (k) => names.get(k);
  if (!need('part')) throw new Error('Missing column: part');
  const num = (v, what, blank = 0) => { const s = String(v ?? '').replace(/[$,]/g, '').trim(); if (!s) return blank; const n = Number(s); if (!Number.isFinite(n)) { problems.push(`${what}: "${v}" is not a number, read as 0`); return 0; } if (n < 0) { problems.push(`${what}: ${v} is negative, read as 0`); return 0; } return n; };
  const parts = new Map(), get = (r, id) => { if (!parts.has(id)) parts.set(id, { id, desc: need('description') ? r[need('description')] : '', onHand: need('on_hand') ? num(r[need('on_hand')], `${id} on hand`) : null, onOrder: need('on_order') ? num(r[need('on_order')], `${id} on order`) : 0, cost: need('unit_cost') ? num(r[need('unit_cost')], `${id} cost`, null) : null }); return parts.get(id); };
  let labels;
  if (need('month') && need('qty')) {
    const key = (v) => { const m = /^(\d{4})-(\d{1,2})/.exec(v) || null, u = /^(\d{1,2})\/(?:\d{1,2}\/)?(\d{4})$/.exec(v); return m ? +m[1] * 12 + +m[2] - 1 : u ? +u[2] * 12 + +u[1] - 1 : null; }, seen = [];
    rows.forEach((r, i) => { const id = String(r[need('part')]).trim(), k = key(String(r[need('month')]).trim()); if (!id) return; if (k == null) return problems.push(`Row ${i + 2}: "${r[need('month')]}" is not a month`); seen.push([get(r, id), k, num(r[need('qty')], `Row ${i + 2}`)]); });
    if (!seen.length) throw new Error('No usable rows');
    const a = seen.reduce((m, x) => Math.min(m, x[1]), Infinity), b = seen.reduce((m, x) => Math.max(m, x[1]), 0);
    labels = Array.from({ length: b - a + 1 }, (_, i) => `${Math.floor((a + i) / 12)}-${String((a + i) % 12 + 1).padStart(2, '0')}`);
    for (const p of parts.values()) p.y = Array(labels.length).fill(0);
    for (const [p, k, q] of seen) p.y[k - a] += q; // months with no row count as no sales
  } else {
    const cols = head.filter(h => h && !KNOWN.includes(slug(h))); labels = cols;
    for (const r of rows) { const id = String(r[need('part')]).trim(); if (!id) continue; if (parts.has(id)) { problems.push(`Part ${id} is listed twice, so the second row is left out`); continue; } get(r, id).y = cols.map(h => num(r[h], `${id} ${h}`)); }
  }
  return { parts: [...parts.values()], labels, problems };
}

const band = (s) => { let i = EDGES.length - 1; while (EDGES[i] > s) i--; return i; };
/** What a planner can see at the end of month t-1: units in the last 12 months, and whether the last 3 were empty, at or below pace, or above it. */
export function keyOf(y, t) { const a = sum(y, t - 12, t), b = sum(y, t - 3, t); return band(a) * 3 + (b === 0 ? 0 : 4 * b > a ? 2 : 1); }
export const keyText = (k) => { const i = Math.floor(k / 3), a = EDGES[i], b = EDGES[i + 1]; return [b == null ? `${a} or more` : b - a === 1 ? `${a}` : `${a} to ${b - 1}`, ['none', 'at or below pace', 'above pace'][k % 3]]; };

/** Every past case known at the end of month t-1, as key -> sorted list of what was sold in the h months after. */
export function learn(ys, t, h) {
  const m = new Map(); for (const y of ys) for (let u = 12; u <= t - h; u++) { const k = keyOf(y, u); if (!m.has(k)) m.set(k, []); m.get(k).push(sum(y, u, u + h)); }
  for (const v of m.values()) v.sort((a, b) => a - b); return m;
}
/** Cases for a key. With too few, take in the whole sales band, then the bands next to it. */
export function cases(m, k, least = 30) {
  let v = m.get(k) || [], wide = 0; const b = Math.floor(k / 3); if (v.length >= least) return { v, wide };
  for (let w = 0; w < EDGES.length; w++) { v = []; for (let i = Math.max(0, b - w); i <= Math.min(EDGES.length - 1, b + w); i++) for (let r = 0; r < 3; r++) v.push(...(m.get(i * 3 + r) || [])); wide = w + 1; if (v.length >= least) break; }
  return { v: v.sort((a, b) => a - b), wide };
}
export const level = (v, p) => v.length ? v[Math.min(v.length, Math.max(1, Math.ceil(p * v.length - 1e-9))) - 1] : 0;

/** Stock target and suggested order for every part. method: 'lookup' uses `setting` as the share of past cases to cover, 'rule' uses it as months of supply. */
export function targets(data, { lead = 2, method = 'lookup', setting = .9 } = {}) {
  const T = data.labels.length, h = lead + 1; if (T < 12 + h) throw new Error(`Needs at least ${12 + h} months of history for a ${lead}-month lead time. This file has ${T}`);
  const m = learn(data.parts.map(p => p.y), T, h), memo = new Map();
  return data.parts.map(p => {
    const k = keyOf(p.y, T); if (!memo.has(k)) memo.set(k, cases(m, k)); const { v, wide } = memo.get(k), s12 = sum(p.y, T - 12, T), have = (p.onHand ?? 0) + (p.onOrder || 0);
    const target = method === 'rule' ? Math.ceil(setting * s12 / 12 - 1e-9) : level(v, setting);
    return { p, k, v, n: v.length, wide, s12, s3: sum(p.y, T - 3, T), target, order: p.onHand == null ? null : Math.max(0, target - have), excess: p.onHand == null ? null : Math.max(0, p.onHand - Math.max(target, 2 * s12)) };
  });
}
/** Replay months start..end under an order-up-to policy. target(i, j) is part i's target at the j-th review. Same timing as src/inventory.py. */
export function replay(ys, target, start, lead) {
  const T = ys[0].length, out = ys.map(() => [0, 0, 0]);
  ys.forEach((y, i) => {
    let hand = target(i, 0), back = 0, months = 0; const pipe = Array(lead + 1).fill(0), o = out[i];
    for (let j = 0, t = start; t < T; j++, t++) {
      if (j) pipe[lead] += Math.max(0, target(i, j) - (hand - back + pipe.reduce((a, b) => a + b, 0)));
      hand += pipe.shift(); pipe.push(0);
      const f = Math.min(hand, back); hand -= f; back -= f;
      const ship = Math.min(hand, y[t]), miss = y[t] - ship; hand -= ship; back += miss;
      if (j > lead) { o[0] += y[t]; o[1] += ship; o[2] += hand; months++; }
    }
    o[2] /= months || 1;
  });
  return out;
}
export const LEVELS = [.5, .6, .7, .75, .8, .85, .9, .925, .95, .97, .98, .99], MULTIPLES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24];
/** Try both ways of setting stock on the last months of the person's own history, using only what was known at each point. */
export function backtest(data, { lead = 2, months = 12, least = 30 } = {}) {
  const ys = data.parts.map(p => p.y), T = data.labels.length, h = lead + 1, start = T - months - h;
  if (start < 12 + h) throw new Error(`The test needs at least ${12 + h + months + h} months of history. This file has ${T}`);
  const tab = []; for (let t = start; t < T; t++) { const m = learn(ys, t, h), memo = new Map(); tab.push(ys.map(y => { const k = keyOf(y, t); if (!memo.has(k)) { const { v } = cases(m, k, least); memo.set(k, LEVELS.map(p => level(v, p))); } return memo.get(k); })); }
  const point = (o, setting) => { const d = o.reduce((a, x) => a + x[0], 0); return { setting, demand: d, fill: d ? o.reduce((a, x) => a + x[1], 0) / d : 1, stock: o.reduce((a, x) => a + x[2], 0), value: o.reduce((a, x, i) => a + x[2] * (data.parts[i].cost ?? 0), 0) }; };
  return { months, start, lookup: LEVELS.map((p, q) => point(replay(ys, (i, j) => tab[j][i][q], start, lead), p)), rule: MULTIPLES.map(k => point(replay(ys, (i, j) => Math.ceil(k * sum(ys[i], start + j - 12, start + j) / 12 - 1e-9), start, lead), k)) };
}
/** Stock needed to reach a fill rate, reading between the tested settings. null when the method never gets there. */
export function stockAt(points, goal, f = 'stock') {
  const s = [...points].sort((a, b) => a.fill - b.fill); if (goal < s[0].fill || goal > s.at(-1).fill) return null;
  for (let i = 1; i < s.length; i++) if (s[i].fill >= goal) return s[i].fill === s[i - 1].fill ? s[i][f] : s[i - 1][f] + (goal - s[i - 1].fill) / (s[i].fill - s[i - 1].fill) * (s[i][f] - s[i - 1][f]);
  return s[0][f];
}
/** The smallest tested setting that reached the fill rate, or null. */
export const settingFor = (points, goal) => [...points].sort((a, b) => a.setting - b.setting).find(p => p.fill >= goal - 1e-9) ?? null;
/** Pick the way of setting stock that needed less to reach the goal on this data. */
export function choose(b, goal) {
  const a = stockAt(b.lookup, goal), r = stockAt(b.rule, goal), use = a == null && r == null ? null : r == null || (a != null && a < r) ? 'lookup' : 'rule';
  return { lookup: a, rule: r, use, saving: a != null && r != null ? 1 - Math.min(a, r) / Math.max(a, r) : null, setting: use ? settingFor(b[use], goal)?.setting ?? null : null };
}
