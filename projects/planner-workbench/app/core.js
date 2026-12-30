// Planning engine: MRP netting, action messages, clear-to-build, supplier scorecard. No browser code here.
// Dates are whole day numbers (days since 1970-01-01) inside the engine and YYYY-MM-DD at the edges.

export const day = (s) => {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s ?? '').trim()) || null;
  const us = m ? null : /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(String(s ?? '').trim());
  const [y, mo, d] = m ? [+m[1], +m[2], +m[3]] : us ? [us[3].length === 2 ? 2000 + +us[3] : +us[3], +us[1], +us[2]] : [0, 0, 0];
  const t = Date.UTC(y, mo - 1, d), back = new Date(t);
  return y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t / 864e5 : null;
};
export const iso = (n) => n == null ? '' : new Date(n * 864e5).toISOString().slice(0, 10);

const by = (f) => (a, b) => f(a) - f(b);

/** Turn plain rows (strings or numbers) into the engine's model, collecting every problem instead of stopping at the first. */
export function build(raw) {
  const problems = [];
  const num = (v, what, dflt = 0) => {
    if (v === '' || v == null) return dflt;
    const n = Number(String(v).replace(/[$,\s]/g, ''));
    if (!Number.isFinite(n) || n < 0) { problems.push(`${what}: "${v}" is not a usable number`); return dflt; }
    return n;
  };
  const date = (v, what, need = true) => {
    if ((v === '' || v == null) && !need) return null;
    const d = day(v);
    if (d == null) problems.push(`${what}: "${v ?? ''}" is not a date`);
    return d;
  };
  const parts = new Map();
  for (const r of raw.parts || []) {
    const id = String(r.part ?? '').trim();
    if (!id) continue;
    if (parts.has(id)) { problems.push(`Part ${id} is listed twice; the first row is used`); continue; }
    parts.set(id, {
      id, desc: r.description || '', make: /^m/i.test(r.make_buy || 'buy'), supplier: r.supplier || '',
      lead: Math.round(num(r.lead_days, `Part ${id} lead time`)), onHand: num(r.on_hand, `Part ${id} on hand`),
      safety: num(r.safety_stock, `Part ${id} safety stock`), min: num(r.min_qty, `Part ${id} minimum`),
      mult: num(r.multiple, `Part ${id} multiple`), cost: num(r.unit_cost, `Part ${id} cost`),
      center: String(r.work_center ?? '').trim(), hours: num(r.hours_each, `Part ${id} hours`),
    });
  }
  const known = (id, what) => { if (parts.has(id)) return true; problems.push(`${what}: part ${id || '(blank)'} is not in the parts file`); return false; };
  const bom = new Map();
  for (const r of raw.bom || []) {
    const p = String(r.parent ?? '').trim(), c = String(r.component ?? '').trim();
    if (!known(p, 'BOM parent') || !known(c, `BOM of ${p}`)) continue;
    const q = num(r.qty_per, `BOM ${p} / ${c}`);
    if (!q) continue;
    if (!bom.has(p)) bom.set(p, []);
    const same = bom.get(p).find(x => x.part === c);
    if (same) same.qty += q; else bom.get(p).push({ part: c, qty: q });
  }
  const orders = [], pos = [], wos = [];
  for (const r of raw.orders || []) {
    const id = String(r.order ?? '').trim(), part = String(r.part ?? '').trim();
    if (!known(part, `Order ${id}`)) continue;
    const due = date(r.due, `Order ${id}`), qty = num(r.qty_open, `Order ${id}`);
    if (due != null && qty) orders.push({ id, customer: r.customer || '', part, qty, due, price: num(r.unit_price, `Order ${id} price`) });
  }
  for (const r of raw.pos || []) {
    const id = String(r.po ?? '').trim() + (r.line ? '-' + r.line : ''), part = String(r.part ?? '').trim();
    if (!known(part, `PO ${id}`)) continue;
    const due = date(r.due, `PO ${id}`), qty = num(r.qty_open, `PO ${id}`), promise = date(r.promise, `PO ${id} promise`, false);
    if (due != null && qty) pos.push({ id, kind: 'PO', supplier: r.supplier || parts.get(part).supplier, part, qty, due, promise });
  }
  for (const r of raw.wos || []) {
    const id = String(r.wo ?? '').trim(), part = String(r.part ?? '').trim();
    if (!known(part, `Work order ${id}`)) continue;
    const due = date(r.due, `Work order ${id}`), qty = num(r.qty_open, `Work order ${id}`);
    if (due != null && qty) wos.push({ id, kind: 'WO', part, qty, due, issued: /^(y|t|1)/i.test(String(r.kit_issued ?? '')) });
  }
  // two rows with one number stay two orders: the second is renamed, and the user is told
  for (const [list, what] of [[orders, 'Order'], [pos, 'PO'], [wos, 'Work order']]) {
    const seen = new Map();
    for (const x of list) { const n = (seen.get(x.id) || 0) + 1; seen.set(x.id, n); if (n > 1) { problems.push(`${what} ${x.id || '(blank)'} appears more than once; row ${n} is shown as "${x.id} (${n})"`); x.id = `${x.id} (${n})`; } }
  }
  const centers = new Map();
  for (const r of raw.centers || []) { const id = String(r.work_center ?? '').trim(); if (id) centers.set(id, num(r.hours_per_week, `Work center ${id}`)); }
  for (const p of parts.values()) if (p.hours && centers.size && !centers.has(p.center)) problems.push(`Part ${p.id}: work center ${p.center || '(blank)'} is not in the work centers file`);
  const receipts = [];
  for (const r of raw.receipts || []) {
    const due = date(r.due, `Receipt ${r.po}`), got = date(r.received, `Receipt ${r.po}`);
    if (due != null && got != null) receipts.push({ supplier: r.supplier || '', part: r.part, qty: num(r.qty, `Receipt ${r.po}`), rejected: num(r.rejected, `Receipt ${r.po}`), due, got });
  }
  // low-level codes: a part is planned only after everything that uses it
  const level = new Map(), state = new Map();
  const loops = [];
  const visit = (id, depth, trail) => {
    if (state.get(id) === 'open') { loops.push([...trail.slice(trail.indexOf(id)), id].join(' > ')); return; }
    if ((level.get(id) ?? -1) >= depth) return;
    level.set(id, depth); state.set(id, 'open');
    for (const c of bom.get(id) || []) visit(c.part, depth + 1, [...trail, id]);
    state.set(id, 'done');
  };
  for (const id of parts.keys()) visit(id, 0, []);
  if (loops.length) throw new Error(`The BOM loops back on itself: ${loops[0]}`);
  return { parts, bom, orders, pos, wos, receipts, centers, level, problems };
}

export const lotSize = (need, p) => {
  let q = Math.max(need, p.min || 0);
  if (p.mult > 0) q = Math.ceil(q / p.mult - 1e-9) * p.mult;
  return q;
};
/** The date a PO line is really expected: its promise, else its due date; if that has already passed with no new date, a guess. */
export const expected = (po, asOf, slip = 7) => { const d = po.promise ?? po.due; return d < asOf ? asOf + slip : d; };

/** MRP: what to order and when, and which open orders should move. Assumes open orders can be rescheduled before new ones are placed. */
export function mrp(m, asOf, { tolerance = 7, slip = 7 } = {}) {
  const gross = new Map([...m.parts.keys()].map(k => [k, []]));
  const add = (part, date, qty, src) => gross.get(part).push({ date: Math.max(date, asOf), qty, src });
  for (const o of m.orders) add(o.part, o.due, o.qty, `Order ${o.id}`);
  for (const w of m.wos) if (!w.issued) for (const c of m.bom.get(w.part) || []) add(c.part, w.due - m.parts.get(w.part).lead, c.qty * w.qty, `WO ${w.id}`);
  const planned = [], actions = [], detail = new Map();
  const sorted = [...m.parts.values()].sort((a, b) => m.level.get(a.id) - m.level.get(b.id) || (a.id < b.id ? -1 : 1));
  for (const p of sorted) {
    const need = gross.get(p.id).sort(by(x => x.date));
    const open = [...m.pos, ...m.wos].filter(s => s.part === p.id)
      .map(s => ({ s, date: s.kind === 'PO' ? expected(s, asOf, slip) : Math.max(s.due, asOf) })).sort(by(x => x.date));
    let bal = p.onHand, next = 0;
    const mine = [];
    const days = [];
    for (const g of need) { // one bucket per day, so a day's needs share one order
      const last = days[days.length - 1];
      if (last && last.date === g.date) { last.qty += g.qty; last.n++; } else days.push({ date: g.date, qty: g.qty, src: g.src, n: 1 });
    }
    for (const g of days) {
      if (g.n > 1) g.src += ` and ${g.n - 1} more`;
      bal -= g.qty;
      while (bal < p.safety - 1e-9) {
        const stockout = bal < -1e-9;
        if (next < open.length) {
          const o = open[next++];
          bal += o.s.qty;
          const late = o.date - g.date;
          if (late > 0) actions.push({ type: stockout ? 'Expedite' : 'Watch', part: p.id, order: o.s, from: o.date, to: g.date, days: late, why: g.src });
          else if (-late > tolerance) actions.push({ type: 'Push out', part: p.id, order: o.s, from: o.date, to: g.date, days: -late, why: g.src });
        } else {
          const qty = lotSize(p.safety - bal, p);
          bal += qty;
          const pl = { part: p.id, qty, need: g.date, release: g.date - p.lead, make: p.make, why: g.src, stockout };
          mine.push(pl);
        }
      }
    }
    for (; next < open.length; next++) actions.push({ type: 'Cancel or hold', part: p.id, order: open[next].s, from: open[next].date, to: null, days: 0, why: 'No requirement uses it' });
    for (const pl of mine) {
      planned.push(pl);
      if (pl.make) for (const c of m.bom.get(p.id) || []) add(c.part, pl.release, c.qty * pl.qty, `Planned ${p.id}`);
    }
    detail.set(p.id, { gross: need, open });
  }
  return { planned, actions, detail };
}

/** Clear to build: with stock and promise dates as they stand, when can each work order really start and each customer order really ship? */
export function clearToBuild(m, asOf, { slip = 7, override = {} } = {}) {
  const pool = new Map();
  for (const p of m.parts.values()) pool.set(p.id, p.onHand > 0 ? [{ date: asOf, qty: p.onHand, src: null }] : []);
  for (const po of m.pos) pool.get(po.part).push({ date: override[po.id] ?? expected(po, asOf, slip), qty: po.qty, src: po });
  const woList = [...m.wos].sort((a, b) => (a.due - m.parts.get(a.part).lead) - (b.due - m.parts.get(b.part).lead) || (a.id < b.id ? -1 : 1));
  const result = new Map(), woSupply = new Map();
  for (const w of woList) { if (!woSupply.has(w.part)) woSupply.set(w.part, []); woSupply.get(w.part).push(w); }
  // hand out supply to one requirement, stock first, then whatever lands soonest
  const take = (part, qty) => {
    for (const w of woSupply.get(part) || []) if (!result.has(w.id)) run(w);
    const p = pool.get(part).filter(x => x.qty > 1e-9).sort(by(x => x.date));
    let date = asOf, src = null, left = qty, short = 0;
    for (const x of p) {
      if (left <= 1e-9) break;
      const q = Math.min(left, x.qty); x.qty -= q; left -= q;
      if (x.date > date) { date = x.date; src = x.src; }
      if (x.date > asOf) short += q;
    }
    if (left > 1e-9) { const d = asOf + m.parts.get(part).lead; short += left; if (d >= date) { date = d; src = { kind: 'NONE', id: 'No order placed', part }; } }
    return { part, qty, date, src, short, missing: left > 1e-9 ? left : 0 };
  };
  const run = (w) => {
    const lead = m.parts.get(w.part).lead, start = w.due - lead;
    result.set(w.id, null);
    const lines = w.issued ? [] : (m.bom.get(w.part) || []).map(c => take(c.part, c.qty * w.qty));
    const clear = lines.reduce((d, l) => Math.max(d, l.date), asOf);
    const begin = Math.max(start, clear), finish = w.issued ? Math.max(w.due, asOf) : begin + lead;
    const holds = lines.filter(l => l.date > Math.max(start, asOf)).sort((a, b) => b.date - a.date);
    const r = { wo: w, start, clear, finish, late: Math.max(0, finish - w.due), lines, holds, ready: clear <= Math.max(start, asOf) };
    result.set(w.id, r);
    pool.get(w.part).push({ date: finish, qty: w.qty, src: w });
    return r;
  };
  for (const w of woList) if (!result.has(w.id)) run(w);
  // walk back from a late supply to the purchase (or missing order) at the root of it
  const root = (src, seen = 0) => {
    if (!src || seen > 20) return null;
    if (src.kind !== 'WO') return src;
    const r = result.get(src.id);
    return r.holds.length ? root(r.holds[0].src, seen + 1) || src : src;
  };
  const ships = [...m.orders].sort((a, b) => a.due - b.due || (a.id < b.id ? -1 : 1)).map(o => {
    const t = take(o.part, o.qty);
    const ship = Math.max(t.date, asOf), late = Math.max(0, ship - o.due);
    return { order: o, ship, late, value: o.qty * o.price, root: late ? root(t.src) : null };
  });
  const roots = new Map();
  for (const s of ships) if (s.root) {
    const k = s.root.kind === 'NONE' ? `none:${s.root.part}` : s.root.id;
    if (!roots.has(k)) roots.set(k, { src: s.root, orders: [], value: 0 });
    const r = roots.get(k); r.orders.push(s); r.value += s.value;
  }
  return { wos: woList.map(w => result.get(w.id)), ships, blockers: [...roots.values()].sort((a, b) => b.value - a.value) };
}

/** Open lines for a part that would land after `date`. */
export const laterLines = (m, part, date, asOf, { slip = 7, override = {} } = {}) => m.pos.filter(p => p.part === part && (override[p.id] ?? expected(p, asOf, slip)) > date);

/** What each late part is really worth chasing: replay the whole shop as if its open lines all landed today. */
export function leverage(m, asOf, opt = {}) {
  const base = clearToBuild(m, asOf, opt);
  const tally = (r) => r.ships.reduce((a, s) => ({ n: a.n + (s.late ? 1 : 0), value: a.value + (s.late ? s.value : 0), days: a.days + s.late }), { n: 0, value: 0, days: 0 });
  const t0 = tally(base), late0 = new Map(base.ships.map(s => [s.order.id, s.late]));
  const held = new Set(base.wos.flatMap(w => w.holds.map(h => h.part)));
  const rows = [...held].map(part => ({ part, lines: laterLines(m, part, asOf, asOf, opt) })).filter(x => x.lines.length).map(x => {
    const r = clearToBuild(m, asOf, { ...opt, override: { ...opt.override, ...Object.fromEntries(x.lines.map(p => [p.id, asOf])) } }), t = tally(r);
    return { ...x, freed: t0.value - t.value, orders: t0.n - t.n, days: t0.days - t.days,
      helped: r.ships.filter(s => s.late < late0.get(s.order.id)).map(s => ({ id: s.order.id, days: late0.get(s.order.id) - s.late, now: s.late })) };
  }).filter(x => x.days > 0).sort((a, b) => b.freed - a.freed || b.days - a.days);
  return { total: t0, rows };
}

const weekday = (d) => new Date(d * 864e5).getUTCDay();
export const monday = (d) => d - (weekday(d) + 6) % 7;
/**
 * Hours of work per work center per week, against what each center has.
 * Each work order's hours are spread evenly over the weekdays between its start and its finish. Planned orders are kept apart from open ones.
 */
export function capacity(m, ctb, planned, asOf, weeks = 10) {
  const first = monday(asOf), rows = new Map([...m.centers].map(([id, hours]) => [id, { center: id, hours, weeks: Array.from({ length: weeks }, () => ({ open: 0, planned: 0, jobs: [] })) }]));
  const spread = (part, qty, from, to, kind, job) => {
    const p = m.parts.get(part), r = rows.get(p.center), total = p.hours * qty;
    if (!r || !total) return;
    let days = []; for (let d = from; d < to; d++) if (weekday(d) % 6) days.push(d);
    if (!days.length) days = [from];
    const per = new Map(); for (const d of days) { const w = (monday(d) - first) / 7; per.set(w, (per.get(w) || 0) + total / days.length); }
    for (const [w, h] of per) if (w >= 0 && w < weeks) { r.weeks[w][kind] += h; r.weeks[w].jobs.push({ ...job, hours: h }); }
  };
  for (const w of ctb.wos) { const from = Math.max(asOf, w.finish - m.parts.get(w.wo.part).lead); spread(w.wo.part, w.wo.qty, from, Math.max(w.finish, from + 1), 'open', { id: `WO ${w.wo.id}`, part: w.wo.part, due: w.wo.due }); }
  for (const p of planned) if (p.make) { const from = Math.max(asOf, p.release); spread(p.part, p.qty, from, Math.max(p.need, from + 1), 'planned', { id: 'Planned', part: p.part, due: p.need }); }
  const over = [];
  for (const r of rows.values()) r.weeks.forEach((w, i) => { w.start = first + 7 * i; w.load = w.open + w.planned; if (w.load - r.hours >= 0.5) over.push({ center: r.center, start: w.start, by: w.load - r.hours }); });
  return { rows: [...rows.values()], over: over.sort((a, b) => a.start - b.start || b.by - a.by) };
}

/**
 * Put new supplier dates on purchase orders. Takes rows of po, line, qty and new_date (the file the Acknowledgment Reader writes).
 * Several rows for one line are a split shipment. A row naming a different part than the order is refused. Any quantity the supplier did not cover stays open on its old date.
 */
export function applyDates(raw, updates) {
  const key = (r) => `${String(r.po).trim()}|${String(r.line ?? '').trim()}`, by = new Map(), notes = [], lines = new Map((raw.pos || []).map(r => [key(r), r]));
  for (const u of updates) {
    if (day(u.new_date) == null) { notes.push(`PO ${u.po}${u.line ? '-' + u.line : ''}: "${u.new_date}" is not a date`); continue; }
    const line = lines.get(key(u)), name = `PO ${u.po}${u.line ? '-' + u.line : ''}`;
    if (line && String(u.part ?? '').trim() && String(u.part).trim() !== String(line.part).trim()) { notes.push(`${name} is for ${line.part} here, not ${u.part}, so its date was left alone`); continue; }
    if (!by.has(key(u))) by.set(key(u), []); by.get(key(u)).push(u);
  }
  let applied = 0;
  const pos = (raw.pos || []).flatMap(r => {
    const us = by.get(key(r)); if (!us) return [r]; by.delete(key(r)); applied++;
    let left = Number(String(r.qty_open).replace(/,/g, ''));
    const out = us.map(u => { const q = Math.min(left, u.qty === '' || u.qty == null ? left : Number(String(u.qty).replace(/,/g, ''))); left -= q; return { ...r, qty_open: q, promise: iso(day(u.new_date)) }; }).filter(x => x.qty_open > 0);
    if (left > 0) { out.push({ ...r, qty_open: left }); notes.push(`PO ${r.po}${r.line ? '-' + r.line : ''}: ${left} not covered by the new dates, left as it was`); }
    return out.map((x, i) => i ? { ...x, line: `${r.line || 1}.${i + 1}` } : x);
  });
  for (const k of by.keys()) notes.push(`PO ${k.replace('|', '-')} is not an open line here`);
  return { raw: { ...raw, pos }, applied, notes };
}

/** Supplier delivery and quality from receipt history. "On time" = received no later than due and no more than `early` days before it. */
export function scorecard(m, asOf, { early = 1e9, since = 365 } = {}) {
  const s = new Map();
  const get = (n) => { if (!s.has(n)) s.set(n, { supplier: n, lines: 0, onTime: 0, lateDays: 0, lateLines: 0, qty: 0, rejected: 0, openLines: 0, pastDue: 0, unconfirmed: 0, openValue: 0 }); return s.get(n); };
  for (const r of m.receipts) {
    if (r.got < asOf - since || r.got > asOf) continue;
    const x = get(r.supplier), d = r.got - r.due;
    x.lines++; x.qty += r.qty; x.rejected += r.rejected;
    if (d <= 0 && -d <= early) x.onTime++;
    if (d > 0) { x.lateLines++; x.lateDays += d; }
  }
  for (const p of m.pos) {
    const x = get(p.supplier);
    x.openLines++; x.openValue += p.qty * m.parts.get(p.part).cost;
    if ((p.promise ?? p.due) < asOf) x.pastDue++;
    if (p.promise == null) x.unconfirmed++;
  }
  return [...s.values()].map(x => ({ ...x, otd: x.lines ? x.onTime / x.lines : null, avgLate: x.lateLines ? x.lateDays / x.lateLines : 0, rejectRate: x.qty ? x.rejected / x.qty : null }));
}

/** The lines to chase with one supplier, most urgent first, and a plain-text email asking for dates. */
export function chaseList(m, plan, asOf, supplier) {
  const want = new Map(plan.actions.filter(a => a.type === 'Expedite' && a.order.kind === 'PO').map(a => [a.order.id, a.to]));
  return m.pos.filter(p => p.supplier === supplier).map(p => {
    const overdue = (p.promise ?? p.due) < asOf, need = want.get(p.id) ?? null;
    const ask = overdue ? 'Past due: new ship date needed' : need != null ? `Needed by ${iso(need)}: can this move up?` : p.promise == null ? 'Please confirm the date' : null;
    return { po: p, need, ask, rank: overdue ? 0 : need != null ? 1 : 2 };
  }).filter(x => x.ask).sort((a, b) => a.rank - b.rank || (a.need ?? a.po.due) - (b.need ?? b.po.due));
}
export function chaseEmail(m, list, supplier) {
  const rows = list.map(x => `- PO ${x.po.id}, ${x.po.part} ${m.parts.get(x.po.part).desc}, qty ${x.po.qty}, due ${iso(x.po.due)}${x.po.promise != null ? `, promised ${iso(x.po.promise)}` : ', not confirmed'}. ${x.ask}${x.ask.endsWith('?') ? '' : '.'}`);
  return `Subject: Open orders: dates needed on ${list.length} line${list.length === 1 ? '' : 's'}\n\nHello ${supplier} team,\n\nCould you check the lines below and send back a current ship date for each? If any can go out as a partial, please tell me the quantity and date.\n\n${rows.join('\n')}\n\nThank you,\n`;
}

// ---- CSV ----
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const t = text.replace(/^\uFEFF/, '');
  const first = t.slice(0, t.search(/\r?\n|$/)), sep = ['\t', ';', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  for (let i = 0; i <= t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else if (c === undefined) break; else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === undefined) { row.push(cell.replace(/\r$/, '')); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (q) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return { head, rows: rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}
export const toCsv = (head, rows) => [head, ...rows].map(r => r.map(v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; // keep spreadsheets from running it as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(',')).join('\r\n');

export const FILES = {
  parts: { label: 'Parts', need: ['part', 'lead_days', 'on_hand'], cols: ['part', 'description', 'make_buy', 'supplier', 'lead_days', 'on_hand', 'safety_stock', 'min_qty', 'multiple', 'unit_cost', 'work_center', 'hours_each'] },
  bom: { label: 'Bill of materials', need: ['parent', 'component', 'qty_per'], cols: ['parent', 'component', 'qty_per'] },
  orders: { label: 'Customer orders', need: ['order', 'part', 'qty_open', 'due'], cols: ['order', 'customer', 'part', 'qty_open', 'due', 'unit_price'] },
  wos: { label: 'Work orders', need: ['wo', 'part', 'qty_open', 'due'], cols: ['wo', 'part', 'qty_open', 'due', 'kit_issued'] },
  pos: { label: 'Purchase orders', need: ['po', 'part', 'qty_open', 'due'], cols: ['po', 'line', 'supplier', 'part', 'qty_open', 'due', 'promise'] },
  centers: { label: 'Work centers', need: ['work_center', 'hours_per_week'], cols: ['work_center', 'hours_per_week'] },
  receipts: { label: 'Receipt history', need: ['supplier', 'due', 'received', 'qty'], cols: ['po', 'supplier', 'part', 'qty', 'rejected', 'due', 'received'] },
};
