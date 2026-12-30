// Quote comparison: landed cost per quote, and the award that costs least in total. Pure functions, no page code.
import { day, iso } from './csv.js';
export { parseCsv, toCsv, day, iso } from './csv.js';

export const FILES = {
  demand: { label: 'What you need', need: ['part', 'qty'], cols: ['part', 'description', 'qty', 'need_by'] },
  quotes: { label: 'Quotes', need: ['supplier', 'part', 'unit_price'], cols: ['supplier', 'part', 'break_qty', 'unit_price', 'moq', 'multiple', 'lead_days', 'nre'] },
  suppliers: { label: 'Suppliers', need: ['supplier'], cols: ['supplier', 'freight', 'duty_pct', 'approved'] },
};
const txt = (v) => String(v ?? '').trim();

/** Clean the three files. A quote may have several rows for one supplier and part: one per price break. */
export function build(raw, asOf) {
  const problems = [], num = (v, what, d = 0) => { const s = txt(v).replace(/[$,%]/g, ''); if (!s) return d; const n = Number(s); if (!Number.isFinite(n) || n < 0) { problems.push(`${what}: "${v}" is not a number`); return d; } return n; };
  const parts = [], seen = new Set();
  for (const r of raw.demand || []) {
    const id = txt(r.part); if (!id) continue; if (seen.has(id)) { problems.push(`Part ${id} is listed twice, so the second row is left out`); continue; }
    const qty = num(r.qty ?? r.quantity, `Part ${id} quantity`), when = txt(r.need_by ?? r.needed), need = when ? day(when) : null;
    if (when && need == null) problems.push(`Part ${id}: "${when}" is not a date`);
    if (qty > 0) { seen.add(id); parts.push({ id, desc: txt(r.description), qty, need }); } else problems.push(`Part ${id} has no quantity`);
  }
  const suppliers = new Map(), sup = (id) => { if (!suppliers.has(id)) suppliers.set(id, { id, freight: 0, duty: 0, approved: true }); return suppliers.get(id); };
  for (const r of raw.suppliers || []) { const id = txt(r.supplier); if (!id) continue; Object.assign(sup(id), { freight: num(r.freight, `${id} freight`), duty: num(r.duty_pct, `${id} duty`) / 100, approved: !/^(n|no|false|0)$/i.test(txt(r.approved)) }); }
  const quotes = new Map();
  (raw.quotes || []).forEach((r, i) => {
    const s = txt(r.supplier), p = txt(r.part); if (!s || !p) return;
    if (!seen.has(p)) { if (!problems.some(x => x.startsWith(`Quote for ${p}:`))) problems.push(`Quote for ${p}: that part is not on the need list`); return; }
    const price = num(r.unit_price, `Quotes row ${i + 2} price`, null); if (price == null || price <= 0) { problems.push(`Quotes row ${i + 2}: no usable price`); return; }
    sup(s); if (!quotes.has(p)) quotes.set(p, new Map());
    const m = quotes.get(p); if (!m.has(s)) m.set(s, { breaks: [], moq: 0, mult: 0, lead: 0, nre: 0 });
    const q = m.get(s); q.breaks.push({ qty: num(r.break_qty, `Quotes row ${i + 2} break`), price });
    q.moq = Math.max(q.moq, num(r.moq, `Quotes row ${i + 2} minimum`)); q.mult = Math.max(q.mult, num(r.multiple, `Quotes row ${i + 2} multiple`)); q.lead = Math.max(q.lead, num(r.lead_days, `Quotes row ${i + 2} lead time`)); q.nre = Math.max(q.nre, num(r.nre, `Quotes row ${i + 2} one-time charge`));
  });
  for (const m of quotes.values()) for (const q of m.values()) q.breaks.sort((a, b) => a.qty - b.qty);
  return { parts, suppliers: [...suppliers.values()], quotes, asOf, problems };
}

const up = (q, mult) => mult > 1 ? Math.ceil(q / mult - 1e-9) * mult : q;
const priceAt = (q, n) => { let p = null; for (const b of q.breaks) if (b.qty <= n) p = b.price; return p; };
/**
 * What one quote really costs for a needed quantity: round up to the minimum and the pack size, apply the price break,
 * add duty and any one-time charge. If buying up to a higher break costs less in total, that is what a buyer would do, so it does that.
 */
export function landed(q, qty, duty = 0) {
  const first = up(Math.max(qty, q.moq, q.breaks[0].qty), q.mult); let best = null;
  for (const n of [first, ...q.breaks.filter(b => b.qty > first).map(b => up(b.qty, q.mult))]) { const price = priceAt(q, n), goods = n * price; if (!best || goods < best.goods - 1e-9) best = { buy: n, price, goods }; }
  const dutyCost = best.goods * duty;
  return { ...best, duty: dutyCost, nre: q.nre, total: best.goods + dutyCost + q.nre, extra: best.buy - qty, bumped: best.buy > first };
}
/** Every part against every supplier: the landed cost, whether it lands in time, and whether it may be awarded. */
export function table(m, { late = 'avoid', excluded = new Set(), approvedOnly = true } = {}) {
  return m.parts.map(p => {
    const cells = m.suppliers.map(s => {
      const q = m.quotes.get(p.id)?.get(s.id); if (!q) return null;
      const c = landed(q, p.qty, s.duty), arrive = m.asOf + q.lead;
      return { ...c, lead: q.lead, arrive, late: p.need != null && arrive > p.need ? arrive - p.need : 0, out: excluded.has(s.id) ? 'left out by you' : approvedOnly && !s.approved ? 'not approved' : '' };
    });
    const live = cells.map(c => c && !c.out), anyOnTime = cells.some((c, i) => live[i] && !c.late);
    return { p, cells, ok: cells.map((c, i) => live[i] && (late === 'allow' || !c.late || !anyOnTime)), forcedLate: !anyOnTime && live.some(Boolean) };
  });
}
/**
 * The award with the lowest total cost: each part to one supplier, plus freight once for every supplier used.
 * Tries every set of suppliers, so the answer is exact for up to 15 suppliers. opt.lock: Map of part -> supplier you insist on.
 */
export function solve(m, opt = {}) {
  const t = table(m, opt), S = m.suppliers, n = S.length, K = Math.min(opt.maxSuppliers || n, n), lock = opt.lock || new Map();
  const rows = t.map(r => { const want = lock.get(r.p.id), j = S.findIndex(s => s.id === want); return { ...r, cost: r.cells.map((c, i) => (want != null && j >= 0 && r.cells[j] ? i === j : r.ok[i]) ? c.total : Infinity) }; });
  const open = rows.filter(r => r.cost.some(Number.isFinite)), none = rows.filter(r => !r.cost.some(Number.isFinite)).map(r => r.p);
  const fixed = S.map(s => s.freight), exact = n <= 15; let best = { total: Infinity, mask: 0 };
  const value = (mask) => { let tot = 0; for (let i = 0; i < n; i++) if (mask >> i & 1) tot += fixed[i]; for (const r of open) { let lo = Infinity; for (let i = 0; i < n; i++) if (mask >> i & 1 && r.cost[i] < lo) lo = r.cost[i]; if (lo === Infinity) return Infinity; tot += lo; } return tot; };
  if (!open.length) best = { total: 0, mask: 0 };
  else if (exact) { for (let mask = 1; mask < 1 << n; mask++) { let bits = 0; for (let x = mask; x; x &= x - 1) bits++; if (bits > K) continue; const v = value(mask); if (v < best.total - 1e-9) best = { total: v, mask }; } }
  else { let mask = 0; for (let k = 0; k < K; k++) { let pick = -1, lo = best.total; for (let i = 0; i < n; i++) if (!(mask >> i & 1)) { const v = value(mask | 1 << i); if (v < lo - 1e-9 || (lo === Infinity && pick < 0 && k < K - 1)) { lo = v; pick = i; } } if (pick < 0) break; mask |= 1 << pick; if (lo < best.total) best = { total: lo, mask }; } }
  if (best.total === Infinity) return { feasible: false, exact, total: null, lines: [], suppliers: [], none, table: t };
  const used = new Map(), lines = open.map(r => { let j = -1; for (let i = 0; i < n; i++) if (best.mask >> i & 1 && (j < 0 || r.cost[i] < r.cost[j])) j = i; const c = r.cells[j]; if (!used.has(j)) used.set(j, { s: S[j], lines: 0, goods: 0, cost: 0 }); const u = used.get(j); u.lines++; u.goods += c.goods; u.cost += c.total; return { p: r.p, supplier: S[j], j, c, locked: lock.has(r.p.id), forcedLate: r.forcedLate, row: r }; });
  const sup = [...used.values()].map(u => ({ ...u, freight: u.s.freight, total: u.cost + u.s.freight })).sort((a, b) => b.total - a.total);
  return { feasible: true, exact, total: best.total, lines, suppliers: sup, none, table: t, freight: sup.reduce((a, u) => a + u.freight, 0), goods: lines.reduce((a, l) => a + l.c.goods, 0), duty: lines.reduce((a, l) => a + l.c.duty, 0), nre: lines.reduce((a, l) => a + l.c.nre, 0), late: lines.filter(l => l.c.late).length, extraValue: lines.reduce((a, l) => a + l.c.extra * l.c.price, 0) };
}
/** What "take the lowest unit price on every line" really costs once minimums, one-time charges, duty and freight are added. */
export function lowestPrice(m, opt = {}) {
  const t = table(m, { ...opt, late: 'allow' }), used = new Set(); let total = 0, late = 0; const lines = [];
  for (const r of t) { let j = -1, lo = Infinity; r.cells.forEach((c, i) => { if (!c || c.out) return; const q = m.quotes.get(r.p.id).get(m.suppliers[i].id), p = priceAt(q, r.p.qty) ?? q.breaks[0].price; if (p < lo - 1e-12) { lo = p; j = i; } }); if (j < 0) continue; used.add(j); total += r.cells[j].total; late += r.cells[j].late ? 1 : 0; lines.push({ p: r.p, j, c: r.cells[j] }); }
  for (const j of used) total += m.suppliers[j].freight;
  return { total, suppliers: used.size, late, lines };
}
/** Total cost if you allow 1, 2, 3... suppliers. Shows what each extra supplier is worth. */
export const curve = (m, opt = {}) => m.suppliers.map((_, i) => { const r = solve(m, { ...opt, maxSuppliers: i + 1 }); return { k: i + 1, total: r.feasible ? r.total : null, used: r.suppliers.length }; });
/** The unit price a losing supplier would need on one line to tie the award, everything else held as quoted. null if no price would do it. */
export function priceToWin(m, res, line, i) {
  const c = line.row.cells[i], s = m.suppliers[i]; if (!c || i === line.j) return null;
  const room = line.c.total - c.nre - (res.suppliers.some(u => u.s === s) ? 0 : s.freight), price = room / (c.buy * (1 + s.duty));
  return price > 0 ? { price, cut: 1 - price / c.price } : null;
}
