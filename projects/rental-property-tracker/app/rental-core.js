/* rental-core.js - rent roll, occupancy, cash flow and year-end logic for the Rental Property Tracker.
   No DOM access, so it runs in Node tests too. Depends on common.js (SBCommon). */
(function (root, factory) {
  const C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.SBCommon;
  const api = factory(C);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RentalCore = api;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  /* Categories. kind: income | expense | capital | debt | deposit. line: the Schedule E line the total is grouped under. */
  const CATEGORIES = [
    { id: 'rent', name: 'Rent', kind: 'income', line: '3', lineName: 'Rents received' },
    { id: 'late_fee', name: 'Late fees', kind: 'income', line: '3', lineName: 'Rents received' },
    { id: 'other_income', name: 'Other income (pet, parking, laundry)', kind: 'income', line: '3', lineName: 'Rents received' },
    { id: 'advertising', name: 'Advertising', kind: 'expense', line: '5', lineName: 'Advertising' },
    { id: 'auto_travel', name: 'Auto and travel', kind: 'expense', line: '6', lineName: 'Auto and travel' },
    { id: 'cleaning', name: 'Cleaning and maintenance', kind: 'expense', line: '7', lineName: 'Cleaning and maintenance' },
    { id: 'commissions', name: 'Commissions', kind: 'expense', line: '8', lineName: 'Commissions' },
    { id: 'insurance', name: 'Insurance', kind: 'expense', line: '9', lineName: 'Insurance' },
    { id: 'professional', name: 'Legal and professional fees', kind: 'expense', line: '10', lineName: 'Legal and other professional fees' },
    { id: 'management', name: 'Management fees', kind: 'expense', line: '11', lineName: 'Management fees' },
    { id: 'mortgage_interest', name: 'Mortgage interest', kind: 'expense', line: '12', lineName: 'Mortgage interest paid to banks, etc.' },
    { id: 'other_interest', name: 'Other interest', kind: 'expense', line: '13', lineName: 'Other interest' },
    { id: 'repairs', name: 'Repairs', kind: 'expense', line: '14', lineName: 'Repairs' },
    { id: 'supplies', name: 'Supplies', kind: 'expense', line: '15', lineName: 'Supplies' },
    { id: 'taxes', name: 'Property taxes', kind: 'expense', line: '16', lineName: 'Taxes' },
    { id: 'utilities', name: 'Utilities', kind: 'expense', line: '17', lineName: 'Utilities' },
    { id: 'depreciation', name: 'Depreciation (entered by you)', kind: 'expense', line: '18', lineName: 'Depreciation expense or depletion', noncash: true },
    { id: 'hoa', name: 'HOA dues', kind: 'expense', line: '19', lineName: 'Other' },
    { id: 'other_expense', name: 'Other expense', kind: 'expense', line: '19', lineName: 'Other' },
    { id: 'mortgage_principal', name: 'Mortgage principal', kind: 'debt' },
    { id: 'capital', name: 'Capital improvement', kind: 'capital' },
    { id: 'escrow', name: 'Mortgage escrow deposit', kind: 'escrow' },
    { id: 'deposit_in', name: 'Security deposit received', kind: 'deposit', sign: 1 },
    { id: 'deposit_out', name: 'Security deposit returned', kind: 'deposit', sign: -1 }
  ];
  const CAT = new Map(CATEGORIES.map(c => [c.id, c]));
  const SCHEDULE_LINES = [
    ['3', 'Rents received'], ['5', 'Advertising'], ['6', 'Auto and travel'], ['7', 'Cleaning and maintenance'], ['8', 'Commissions'],
    ['9', 'Insurance'], ['10', 'Legal and other professional fees'], ['11', 'Management fees'], ['12', 'Mortgage interest paid to banks, etc.'],
    ['13', 'Other interest'], ['14', 'Repairs'], ['15', 'Supplies'], ['16', 'Taxes'], ['17', 'Utilities'], ['18', 'Depreciation expense or depletion'], ['19', 'Other']
  ];
  /** cash effect of a ledger entry: + money in, - money out. */
  function cashOf(t) {
    const c = CAT.get(t.cat);
    if (!c) return 0;
    if (c.noncash || t.fromEscrow) return 0;
    const a = Math.abs(Number(t.amount) || 0);
    if (c.kind === 'income') return a;
    if (c.kind === 'deposit') return c.sign * a;
    return -a;
  }

  /* ---------------- Leases and occupancy ---------------- */

  function leaseActiveOn(lease, iso) { return lease.start <= iso && (!lease.end || lease.end >= iso); }
  /** Days of a month the lease covers. */
  function leaseDaysInMonth(lease, monthKey) {
    const first = monthKey + '-01', last = monthKey + '-' + C.pad(C.daysInMonth(monthKey));
    const s = lease.start > first ? lease.start : first;
    const e = lease.end && lease.end < last ? lease.end : last;
    if (s > e) return 0;
    return C.dayDiff(s, e) + 1;
  }
  /** Expected rent for a unit in a month: each lease's rent prorated by days covered. */
  function expectedRent(leases, unitId, monthKey, prorate) {
    const dim = C.daysInMonth(monthKey);
    let v = 0;
    for (const l of leases) {
      if (l.unitId !== unitId) continue;
      const d = leaseDaysInMonth(l, monthKey);
      if (!d) continue;
      v += prorate === false ? (d === dim || leaseActiveOn(l, monthKey + '-01') ? Number(l.rent) : 0) : Number(l.rent) * d / dim;
    }
    return C.round2(v);
  }
  function occupiedDays(leases, unitId, monthKey) {
    // union of covered days (leases shouldn't overlap, but don't double count if they do)
    const dim = C.daysInMonth(monthKey);
    const days = new Uint8Array(dim + 1);
    for (const l of leases) {
      if (l.unitId !== unitId) continue;
      for (let d = 1; d <= dim; d++) if (leaseActiveOn(l, monthKey + '-' + C.pad(d))) days[d] = 1;
    }
    let n = 0; for (let d = 1; d <= dim; d++) n += days[d];
    return n;
  }
  /** Find overlapping leases on the same unit. */
  function leaseProblems(leases, units) {
    const out = [];
    const uname = id => (units.find(u => u.id === id) || {}).name || 'a unit';
    for (let i = 0; i < leases.length; i++) {
      const a = leases[i];
      if (a.end && a.end < a.start) out.push(`The lease for ${a.tenant || uname(a.unitId)} ends before it starts.`);
      if (!(Number(a.rent) > 0)) out.push(`The lease for ${a.tenant || uname(a.unitId)} has no rent amount.`);
      for (let j = i + 1; j < leases.length; j++) {
        const b = leases[j];
        if (a.unitId !== b.unitId) continue;
        const aEnd = a.end || '9999-12-31', bEnd = b.end || '9999-12-31';
        if (a.start <= bEnd && b.start <= aEnd) out.push(`Two leases overlap on ${uname(a.unitId)} (${a.tenant || 'unnamed'} and ${b.tenant || 'unnamed'}).`);
      }
    }
    return out;
  }

  /* ---------------- Allocation ---------------- */

  /** Weights for spreading property-level entries across units. method: 'rent' (by expected rent in the period), 'even', 'none'. */
  function unitWeights(prop, leases, months, method) {
    const w = new Map();
    if (!prop.units.length) return w;
    if (method === 'rent') {
      let tot = 0;
      for (const u of prop.units) {
        const v = months.reduce((s, m) => s + expectedRent(leases, u.id, m), 0) || (Number(u.rent) || 0) * months.length; // vacant: market rent for the same months
        w.set(u.id, v); tot += v;
      }
      if (tot > 0) { for (const [k, v] of w) w.set(k, v / tot); return w; }
    }
    for (const u of prop.units) w.set(u.id, 1 / prop.units.length);
    return w;
  }

  /* ---------------- The year (or any months) report ---------------- */

  /**
   * data: { properties:[{id,name,units:[{id,name,rent}]}], leases:[...], txns:[{id,date,propId,unitId,cat,amount,memo}] }
   * opts: { months:[keys], allocation:'rent'|'even'|'none', propIds:Set|null, asOf:'YYYY-MM-DD' (months starting later aren't due yet) }
   */
  function buildReport(data, opts) {
    opts = opts || {};
    const months = opts.months;
    const idx = new Map(months.map((m, i) => [m, i]));
    const props = data.properties.filter(p => !opts.propIds || opts.propIds.has(p.id));
    const propSet = new Set(props.map(p => p.id));
    const z = () => months.map(() => 0);
    const txns = data.txns.filter(t => propSet.has(t.propId) && idx.has(C.monthKey(t.date)));
    const leases = data.leases;

    const P = {}; // per property
    const U = {}; // per unit
    for (const p of props) {
      P[p.id] = { id: p.id, name: p.name, income: z(), expense: z(), noncash: z(), interest: z(), principal: z(), capital: z(), deposits: z(), escrow: z(), escrowPaid: z(), byCat: {}, unitCount: p.units.length };
      for (const u of p.units) U[u.id] = {
        id: u.id, name: u.name, propId: p.id, propName: p.name, rent: Number(u.rent) || 0,
        expected: z(), collected: z(), lateRent: z(), occDays: z(), totalDays: z(), vacancyLoss: z(),
        income: z(), direct: z(), allocated: z(), debtAlloc: z(), capitalAlloc: z(), deposits: 0
      };
    }
    // rent roll basics
    for (const p of props) for (const u of p.units) {
      const R = U[u.id];
      // no market rent set: price empty days at the latest lease rent, as turnovers does
      const lastLease = leases.filter(l => l.unitId === u.id).sort((a, b) => a.start < b.start ? 1 : -1)[0];
      const dayRent = Number(R.rent) || (lastLease ? Number(lastLease.rent) || 0 : 0);
      months.forEach((m, i) => {
        R.expected[i] = expectedRent(leases, u.id, m, opts.prorate);
        R.occDays[i] = occupiedDays(leases, u.id, m);
        R.totalDays[i] = C.daysInMonth(m);
        R.vacancyLoss[i] = C.round2(dayRent * (R.totalDays[i] - R.occDays[i]) / R.totalDays[i]);
      });
    }
    const weights = {};
    for (const p of props) weights[p.id] = unitWeights(p, leases, months, opts.allocation || 'rent');

    for (const t of txns) {
      const c = CAT.get(t.cat); if (!c) continue;
      const i = idx.get(C.monthKey(t.date));
      const a = Math.abs(Number(t.amount) || 0);
      const p = P[t.propId];
      p.byCat[t.cat] = p.byCat[t.cat] || z();
      p.byCat[t.cat][i] += a;
      const unit = t.unitId && U[t.unitId] && U[t.unitId].propId === t.propId ? U[t.unitId] : null;
      const spread = (field, v) => {
        if (unit) unit[field][i] += v;
        else if ((opts.allocation || 'rent') !== 'none') for (const [uid, w] of weights[t.propId]) U[uid][field][i] += v * w;
      };
      if (c.kind === 'income') {
        p.income[i] += a;
        spread('income', a);
        if (unit && (t.cat === 'rent')) {
          unit.collected[i] += a;
          // rent paid in the last week of a month is often next month's, paid early
          const mk = months[i]; if (+t.date.slice(8, 10) > C.daysInMonth(mk) - 7) unit.lateRent[i] += a;
        }
      } else if (c.kind === 'expense') {
        if (c.noncash) p.noncash[i] += a; else p.expense[i] += a;
        if (t.fromEscrow && !c.noncash) p.escrowPaid[i] += a;
        if (t.cat === 'mortgage_interest') p.interest[i] += a;
        if (!c.noncash) { if (unit) unit.direct[i] += a; else spread('allocated', a); }
        if (t.fromEscrow && !c.noncash) { if (unit) unit.debtAlloc[i] -= a; else spread('debtAlloc', -a); }
      } else if (c.kind === 'debt') { p.principal[i] += a; spread('debtAlloc', a); }
      else if (c.kind === 'capital') { p.capital[i] += a; spread('capitalAlloc', a); }
      else if (c.kind === 'escrow') { p.escrow[i] += a; spread('debtAlloc', a); }
      else if (c.kind === 'deposit') { p.deposits[i] += c.sign * a; if (unit) unit.deposits += c.sign * a; }
    }
    // rent paid without a unit: count it as collected for the property but not a unit (shown as unassigned)
    const unassignedRent = z();
    for (const t of txns) if (t.cat === 'rent' && !(t.unitId && U[t.unitId] && U[t.unitId].propId === t.propId)) unassignedRent[idx.get(C.monthKey(t.date))] += Math.abs(Number(t.amount) || 0);

    const r2 = a => a.map(C.round2);
    const sum = a => C.round2(a.reduce((s, x) => s + x, 0));
    for (const k in P) {
      const p = P[k];
      ['income', 'expense', 'noncash', 'interest', 'principal', 'capital', 'deposits', 'escrow', 'escrowPaid'].forEach(f => p[f] = r2(p[f]));
      for (const c in p.byCat) p.byCat[c] = r2(p.byCat[c]);
      // NOI leaves out mortgage interest, depreciation, principal and capital items
      p.noi = months.map((_, i) => C.round2(p.income[i] - (p.expense[i] - p.interest[i])));
      p.cashFlow = months.map((_, i) => C.round2(p.income[i] - p.expense[i] - p.principal[i] - p.capital[i] - p.escrow[i] + p.escrowPaid[i]));
      p.taxable = months.map((_, i) => C.round2(p.income[i] - p.expense[i] - p.noncash[i]));
      p.T = { income: sum(p.income), expense: sum(p.expense), noncash: sum(p.noncash), interest: sum(p.interest), principal: sum(p.principal), capital: sum(p.capital), deposits: sum(p.deposits), noi: sum(p.noi), cashFlow: sum(p.cashFlow), taxable: sum(p.taxable), escrow: sum(p.escrow), escrowPaid: sum(p.escrowPaid) };
    }
    for (const k in U) {
      const u = U[k];
      ['expected', 'collected', 'income', 'direct', 'allocated', 'debtAlloc', 'capitalAlloc'].forEach(f => u[f] = r2(u[f]));
      u.cashFlow = months.map((_, i) => C.round2(u.income[i] - u.direct[i] - u.allocated[i] - u.debtAlloc[i] - u.capitalAlloc[i]));
      // rent counted toward each month: early payments in a month's last week move to the next month when this month
      // was already covered without them (cash charts still show money in the month it arrived)
      u.applied = u.collected.slice();
      // rent paid in the last week before the period starts can be the first month's
      const firstDay = months[0] + '-01', weekBefore = C.addDays(firstDay, -7);
      const pre = C.round2(data.txns.filter(t => t.cat === 'rent' && t.unitId === u.id && t.date >= weekBefore && t.date < firstDay).reduce((a, t) => a + Math.abs(Number(t.amount) || 0), 0));
      if (pre > 0 && u.expected[0] > 0) u.applied[0] = C.round2(u.applied[0] + Math.min(pre, Math.max(0, u.expected[0] - u.applied[0])));
      for (let i = 0; i < months.length - 1; i++) {
        const early = u.lateRent[i];
        if (early > 0 && u.expected[i + 1] > 0 && u.applied[i] - early >= u.expected[i] - 0.5) { u.applied[i] = C.round2(u.applied[i] - early); u.applied[i + 1] = C.round2(u.applied[i + 1] + early); }
      }
      u.status = months.map((_, i) => {
        if (u.expected[i] < 0.005 && u.occDays[i] === 0) return u.applied[i] > 0 ? 'paid' : 'vacant';
        if (u.applied[i] >= u.expected[i] - 0.5) return 'paid';
        if (u.applied[i] > 0) return 'partial';
        return 'unpaid';
      });
      // months that haven't started yet (after opts.asOf) don't count toward rent due, occupancy or vacancy
      const past = (arr) => arr.filter((_, i) => !opts.asOf || months[i] + '-01' <= opts.asOf);
      const E = sum(past(u.expected)), Co = sum(past(u.collected));
      u.T = {
        expected: E, collected: Co, owed: C.round2(Math.max(0, E - sum(past(u.applied)))), income: sum(u.income), expense: C.round2(sum(u.direct) + sum(u.allocated)),
        cashFlow: sum(u.cashFlow), occDays: past(u.occDays).reduce((s, x) => s + x, 0), totalDays: past(u.totalDays).reduce((s, x) => s + x, 0),
        vacancyLoss: sum(past(u.vacancyLoss))
      };
      u.T.occupancy = u.T.totalDays ? u.T.occDays / u.T.totalDays : null;
      u.T.collection = E > 0 ? Co / E : null;
    }
    // portfolio totals
    const plist = Object.values(P), ulist = Object.values(U);
    const add = f => months.map((_, i) => C.round2(plist.reduce((s, p) => s + p[f][i], 0)));
    const tot = {
      income: add('income'), expense: add('expense'), noi: add('noi'), cashFlow: add('cashFlow'), principal: add('principal'), capital: add('capital'), interest: add('interest'),
      expected: months.map((_, i) => C.round2(ulist.reduce((s, u) => s + u.expected[i], 0))),
      collected: months.map((_, i) => C.round2(ulist.reduce((s, u) => s + u.collected[i], 0) + unassignedRent[i]))
    };
    const occD = ulist.reduce((s, u) => s + u.T.occDays, 0), totD = ulist.reduce((s, u) => s + u.T.totalDays, 0);
    const T = {
      income: sum(tot.income), expense: sum(tot.expense), noi: sum(tot.noi), cashFlow: sum(tot.cashFlow), principal: sum(tot.principal), capital: sum(tot.capital),
      interest: sum(tot.interest), debtService: C.round2(sum(tot.interest) + sum(tot.principal)),
      escrow: C.round2(plist.reduce((s, p) => s + p.T.escrow, 0)), escrowPaid: C.round2(plist.reduce((s, p) => s + p.T.escrowPaid, 0)),
      expected: C.round2(ulist.reduce((s, u) => s + u.T.expected, 0)), collected: sum(tot.collected.filter((_, i) => !opts.asOf || months[i] + '-01' <= opts.asOf)), owed: C.round2(Math.max(0, ulist.reduce((s, u) => s + u.T.owed, 0) - sum(unassignedRent.filter((_, i) => !opts.asOf || months[i] + '-01' <= opts.asOf)))), // rent received without a unit offsets what's unpaid
      occupancy: totD ? occD / totD : null, deposits: C.round2(plist.reduce((s, p) => s + p.T.deposits, 0)), taxable: C.round2(plist.reduce((s, p) => s + p.T.taxable, 0)),
      units: ulist.length, unassignedRent: sum(unassignedRent), vacancyLoss: C.round2(ulist.reduce((s, u) => s + u.T.vacancyLoss, 0))
    };
    T.collection = T.expected > 0 ? Math.min(1, T.collected / T.expected) : null;
    T.dscr = T.debtService > 0 ? T.noi / T.debtService : null;
    return { months, props: plist, units: ulist, tot, T, unassignedRent };
  }

  /** Year-end lines per property, grouped by Schedule E line number. Amounts are totals of the entries; nothing is computed for you. */
  function scheduleE(rep) {
    const lines = SCHEDULE_LINES.map(([no, name]) => ({ no, name, byProp: rep.props.map(() => 0), total: 0 }));
    rep.props.forEach((p, j) => {
      for (const cid in p.byCat) {
        const c = CAT.get(cid); if (!c || !c.line) continue;
        const v = p.byCat[cid].reduce((s, x) => s + x, 0);
        const L = lines.find(l => l.no === c.line);
        L.byProp[j] += v; L.total += v;
      }
    });
    for (const L of lines) { L.byProp = L.byProp.map(C.round2); L.total = C.round2(L.total); }
    const rents = lines[0];
    const exp = lines.slice(1);
    const totalExp = rep.props.map((_, j) => C.round2(exp.reduce((s, L) => s + L.byProp[j], 0)));
    const net = rep.props.map((_, j) => C.round2(rents.byProp[j] - totalExp[j]));
    return { lines, totalExp, net, totalExpAll: C.round2(totalExp.reduce((s, x) => s + x, 0)), netAll: C.round2(net.reduce((s, x) => s + x, 0)) };
  }

  /* ---------------- Import from a bank CSV ---------------- */

  // order matters: the first match wins. Short words are matched as whole words (\b) so "hoa" isn't found in "shoal".
  const KEYWORDS = [
    [/mortgage|home loan|loan pmt|rocket mortgage|wells fargo home|chase home|mr\.? cooper|loancare/i, 'mortgage_interest'],
    [/state farm|allstate|geico|farmers ins|insurance|liberty mutual|progressive ins|nationwide/i, 'insurance'],
    [/property tax|tax collector|treasurer|county tax|assessor/i, 'taxes'],
    [/property manag|mgmt fee|management fee/i, 'management'],
    [/\bhoa\b|homeowners assoc|association dues/i, 'hoa'],
    [/water dist|water dept|water co\b|\bwater\b.*(bill|util|pmt|payment)|sewer|\btrash\b|waste manag|republic services|edison|pg&e|sdg&e|electric co\b|electric bill|gas co\b|socalgas|\butility|utilities|\bdwp\b|city of .*\bwater\b|\bwater\s*$|internet|comcast|xfinity|spectrum|\bcox comm|fios/i, 'utilities'],
    [/home depot|lowe'?s|ace hardware|true value|menards|sherwin|benjamin moore|\bpaint/i, 'repairs'],
    [/plumb|electrician|electrical (contractor|service|repair)|hvac|handyman|roofing|\broof\b|appliance repair|locksmith|pest control|\bpest\b|termite|orkin|terminix/i, 'repairs'],
    [/landscap|gardening|\blawn|cleaning|janitorial|carpet clean|\bmaids?\b/i, 'cleaning'],
    [/zillow|apartments\.com|craigslist|\bavail\b|avail\.co|turbotenant|rentometer|\bads?\b/i, 'advertising'],
    [/attorney|law office|\bcpa\b|accountant|\blegal\b/i, 'professional'],
    [/gas station|chevron|\bshell\b|\barco\b|mileage|\buber\b|\blyft\b/i, 'auto_travel']
  ];
  function guessCategory(desc, amount) {
    if (amount > 0) {
      if (/deposit.*security|security deposit/i.test(desc)) return 'deposit_in';
      if (/late fee/i.test(desc)) return 'late_fee';
      if (/laundry|parking|pet fee|pet rent|storage|application fee/i.test(desc)) return 'other_income';
      // money back from a bill, a bank or escrow isn't rent
      if (/refund|rebate|reimburs|\binterest\b|dividend|escrow|cash ?back/i.test(desc)) return 'other_income';
      return 'rent';
    }
    if (/security deposit|deposit refund|deposit return/i.test(desc)) return 'deposit_out';
    for (const [re, cat] of KEYWORDS) if (re.test(desc)) return cat;
    return 'other_expense';
  }
  /** Match a rent deposit to a unit by tenant name in the description, else by exact rent amount among active leases. */
  function guessUnit(desc, amount, date, leases) {
    const active = leases.filter(l => leaseActiveOn(l, date) || leaseActiveOn(l, C.addDays(date, 20)) || leaseActiveOn(l, C.addDays(date, -20)));
    const d = String(desc || '').toLowerCase();
    // whole words only, so a tenant named "Lee" isn't found inside "KATHLEEN"
    const words = ` ${d.replace(/[^a-z0-9]+/g, ' ')} `;
    const byName = active.filter(l => l.tenant && l.tenant.toLowerCase().split(/[^a-z0-9]+/).some(w => w.length > 2 && words.includes(` ${w} `)));
    const sameRent = l => Math.abs(Number(l.rent) - amount) < 0.01;
    if (byName.length === 1) return byName[0].unitId;
    if (byName.length > 1) { const both = byName.filter(sameRent); if (both.length === 1) return both[0].unitId; }
    const byAmt = active.filter(sameRent);
    if (byAmt.length === 1) return byAmt[0].unitId;
    return '';
  }

  /** Rows of our own ledger CSV format (also what Export writes). */
  const LEDGER_HEAD = ['Date', 'Property', 'Unit', 'Category', 'Amount', 'Memo', 'Paid from escrow'];
  function ledgerRows(data, txns) {
    const pmap = new Map(data.properties.map(p => [p.id, p]));
    return [LEDGER_HEAD].concat(txns.map(t => {
      const p = pmap.get(t.propId) || { name: '', units: [] };
      const u = p.units.find(x => x.id === t.unitId);
      const c = CAT.get(t.cat);
      return [t.date, p.name, u ? u.name : '', c ? c.name : t.cat, (Math.abs(Number(t.amount)) || 0).toFixed(2), t.memo || '', t.fromEscrow ? 'yes' : ''];
    }));
  }
  /** Parse our own ledger CSV back. Unknown properties/units are created. Returns {txns, created}. */
  function parseLedger(rows, data) {
    const nh = rows[0].map(C.normHeader);
    const col = n => nh.indexOf(n.toLowerCase());
    const ci = { date: col('date'), prop: col('property'), unit: col('unit'), cat: col('category'), amt: col('amount'), memo: col('memo'), esc: col('paid from escrow') };
    if (ci.date < 0 || ci.prop < 0 || ci.cat < 0 || ci.amt < 0) return null;
    const byName = new Map(CATEGORIES.map(c => [c.name.toLowerCase(), c.id]));
    const created = { props: 0, units: 0 };
    const out = [];
    for (const r of rows.slice(1)) {
      const date = C.parseDate(r[ci.date]); const amt = C.parseAmount(r[ci.amt]);
      if (!date || amt == null) continue;
      const pname = (r[ci.prop] || '').trim() || 'Property';
      let p = data.properties.find(x => x.name.toLowerCase() === pname.toLowerCase());
      if (!p) { p = { id: C.uid(), name: pname, units: [] }; data.properties.push(p); created.props++; }
      let unitId = '';
      const uname = ci.unit >= 0 ? (r[ci.unit] || '').trim() : '';
      if (uname) {
        let u = p.units.find(x => x.name.toLowerCase() === uname.toLowerCase());
        if (!u) { u = { id: C.uid(), name: uname, rent: 0 }; p.units.push(u); created.units++; }
        unitId = u.id;
      }
      const cname = (r[ci.cat] || '').trim().toLowerCase();
      const cat = byName.get(cname) || (CAT.has(cname) ? cname : guessCategory(cname, amt));
      const t = { id: C.uid(), date, propId: p.id, unitId, cat, amount: Math.abs(amt), memo: ci.memo >= 0 ? r[ci.memo] || '' : '' };
      // bills the lender paid from escrow stay marked, so cash flow comes back the same after export and import
      if (ci.esc >= 0 && /^(yes|y|true|1|x)$/i.test(String(r[ci.esc] || '').trim()) && CAT.get(cat) && CAT.get(cat).kind === 'expense') t.fromEscrow = true;
      out.push(t);
    }
    return { txns: out, created };
  }

  /** Rent roll CSV: one row per unit (or per lease), for setting up many units at once. */
  const ROLL_HEAD = ['Property', 'Unit', 'Market rent', 'Tenant', 'Lease start', 'Lease end', 'Lease rent', 'Deposit', 'Due day', 'Late fee', 'Grace days'];
  function rollRows(data) {
    const out = [ROLL_HEAD];
    for (const p of data.properties) for (const u of p.units) {
      const ls = data.leases.filter(l => l.unitId === u.id).sort((a, b) => a.start < b.start ? -1 : 1);
      if (!ls.length) out.push([p.name, u.name, (+u.rent || 0).toFixed(2), '', '', '', '', '', '', '', '']);
      for (const l of ls) out.push([p.name, u.name, (+u.rent || 0).toFixed(2), l.tenant || '', l.start, l.end || '', (+l.rent || 0).toFixed(2), (+l.deposit || 0).toFixed(2), String(l.dueDay || 1), l.lateFee ? (+l.lateFee).toFixed(2) : '', l.lateFee ? String(l.graceDays == null ? 5 : l.graceDays) : '']);
    }
    return out;
  }
  /** Read a rent roll CSV into data (mutates it). Matches properties and units by name; skips leases that already exist. */
  function parseRoll(rows, data) {
    // exports from property software start with a title, the company name and the date: the header is the first
    // row that names a unit column
    const hi = rows.slice(0, 15).findIndex(r => r.map(C.normHeader).some(h => h === 'unit' || h === 'unit name' || h === 'apt' || h === 'apartment' || h === 'unit number' || h === 'unit #'));
    if (hi > 0) rows = rows.slice(hi);
    const nh = rows[0].map(C.normHeader);
    const find = (...names) => { for (const n of names) { const i = nh.indexOf(n); if (i >= 0) return i; } for (const n of names) { const i = nh.findIndex(h => h.includes(n)); if (i >= 0) return i; } return -1; };
    const ci = { prop: find('property', 'building', 'address'), unit: find('unit', 'apt', 'apartment'), market: find('market rent'), tenant: find('tenant', 'resident', 'name'),
      start: find('lease start', 'lease from', 'start', 'move in'), end: find('lease end', 'lease to', 'lease expiration', 'end', 'expiration', 'move out'), rent: find('lease rent', 'rent'), dep: find('deposit'),
      due: find('due day', 'rent due day'), fee: find('late fee'), grace: find('grace days', 'grace') };
    if (ci.rent === ci.fee) ci.rent = find('lease rent');
    if (ci.unit < 0) return null;
    // ends that fall late in the month (the 30th, the 31st) settle day/month order better than starts on the 1st
    const ends = ci.end >= 0 ? rows.slice(1).map(r => r[ci.end]) : [];
    const decisive = ends.some(v => { const m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.]/.exec(String(v || '').trim()); return m && (+m[1] > 12 || +m[2] > 12); });
    const order = C.guessDateOrder(decisive ? ends.concat(rows.slice(1).map(r => r[ci.start])) : rows.slice(1).map(r => r[ci.start]), { firstOfMonth: !decisive });
    const stats = { props: 0, units: 0, leases: 0, skipped: 0 };
    // Property software (AppFolio and the like) often has no property column: each property is a heading row
    // above its units, or the unit reads "Harbor Apartments - 1A".
    let heading = '';
    for (const r of rows.slice(1)) {
      const filled = r.filter(v => String(v == null ? '' : v).trim() !== '');
      let pname = ci.prop >= 0 ? (r[ci.prop] || '').trim() : '', uname = (r[ci.unit] || '').trim();
      if (ci.prop < 0) {
        const unitLike = /^(?:#|unit|apt\.?|apartment|suite|ste\.?|no\.?)?\s*[\w-]{1,6}$/i.test(uname) || /^(?:upper|lower|front|rear|basement|garden|main|top|bottom)\b/i.test(uname);
        if (filled.length === 1 && (!uname || /^[-–>]/.test(uname) || (!unitLike && /\s/.test(uname)))) { const h = String(filled[0]).trim().replace(/^[-–>\s]+/, ''); if (!/^total/i.test(h)) heading = h; continue; }
        const split = /^(.+?)\s+[-–]\s+(.+)$/.exec(uname);
        if (split && !heading) { pname = split[1].trim(); uname = split[2].trim(); }
        else pname = heading || 'Imported property';
      }
      if (/^total/i.test(uname) || /^total/i.test(pname)) { stats.skipped++; continue; }
      if (!pname || !uname) { stats.skipped++; continue; }
      let p = data.properties.find(x => x.name.toLowerCase() === pname.toLowerCase());
      if (!p) { p = { id: C.uid(), name: pname.slice(0, 120), units: [] }; data.properties.push(p); stats.props++; }
      let u = p.units.find(x => x.name.toLowerCase() === uname.toLowerCase());
      const leaseRent = ci.rent >= 0 && ci.rent !== ci.market ? C.parseAmount(r[ci.rent]) : null;
      const market = ci.market >= 0 ? C.parseAmount(r[ci.market]) : null;
      if (!u) { u = { id: C.uid(), name: uname.slice(0, 60), rent: Math.abs(market || leaseRent || 0) }; p.units.push(u); stats.units++; }
      const start = ci.start >= 0 ? C.parseDate(r[ci.start], order) : null;
      if (!start) continue;
      if (ci.tenant >= 0 && /^vacant\b/i.test(String(r[ci.tenant] || '').trim())) continue;
      const end = ci.end >= 0 ? C.parseDate(r[ci.end], order) || '' : '';
      if (data.leases.some(l => l.unitId === u.id && l.start === start)) { stats.skipped++; continue; }
      // an end before the start is a typo or a day/month mix-up: leave the row out rather than make an endless lease
      if (end && end < start) { stats.skipped++; stats.badDates = (stats.badDates || 0) + 1; continue; }
      data.leases.push({ id: C.uid(), unitId: u.id, tenant: ci.tenant >= 0 ? String(r[ci.tenant] || '').slice(0, 80) : '', start, end: end && end >= start ? end : '', rent: Math.abs(leaseRent || market || 0), deposit: Math.abs(ci.dep >= 0 ? C.parseAmount(r[ci.dep]) || 0 : 0),
        dueDay: Math.min(28, Math.max(1, ci.due >= 0 ? Math.round(+r[ci.due]) || 1 : 1)), lateFee: Math.abs(ci.fee >= 0 ? C.parseAmount(r[ci.fee]) || 0 : 0),
        graceDays: Math.min(27, Math.max(0, ci.grace >= 0 && r[ci.grace] !== '' && r[ci.grace] != null ? Math.round(+r[ci.grace]) || 0 : 5)) });
      stats.leases++;
    }
    return stats;
  }

  /** Make rent entries for every lease active in a month (the user then fixes any that differ). Skips units that already have rent that month. */
  function rentEntriesFor(data, monthKey) {
    const out = [];
    for (const p of data.properties) for (const u of p.units) {
      const exp = expectedRent(data.leases, u.id, monthKey);
      if (exp < 0.005) continue;
      const already = data.txns.some(t => t.unitId === u.id && t.cat === 'rent' && t.date.startsWith(monthKey));
      if (already) continue;
      // a move-out and a move-in in one month: one entry per lease, each with its own share and date
      const ls = data.leases.filter(l => l.unitId === u.id && leaseDaysInMonth(l, monthKey) > 0).sort((a, b) => a.start < b.start ? -1 : 1);
      if (!ls.length) { out.push({ id: C.uid(), date: monthKey + '-01', propId: p.id, unitId: u.id, cat: 'rent', amount: exp, memo: 'Rent' }); continue; }
      for (const lease of ls) {
        const amt = expectedRent([lease], u.id, monthKey);
        if (amt < 0.005) continue;
        const day = lease.start > monthKey + '-01' ? lease.start : monthKey + '-' + C.pad(Math.min(Number(lease.dueDay) || 1, C.daysInMonth(monthKey)));
        out.push({ id: C.uid(), date: day, propId: p.id, unitId: u.id, cat: 'rent', amount: amt, memo: 'Rent' + (lease.tenant ? ' - ' + lease.tenant : '') });
      }
    }
    return out;
  }

  /* ---------------- Mortgage schedule ---------------- */
  function addMonths(iso, k) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = (m - 1) + k, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12 + 1;
    const dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return `${yy}-${C.pad(mm)}-${C.pad(Math.min(d, dim))}`;
  }
  /** Monthly payment for a fixed-rate loan. */
  function paymentFor(balance, annualRate, months) {
    const r = annualRate / 1200;
    if (!(months > 0)) return 0;
    if (r === 0) return C.round2(balance / months);
    return C.round2(balance * r / (1 - Math.pow(1 + r, -months)));
  }
  /**
   * Split fixed-rate mortgage payments into interest and principal.
   * opts: { balance (owed just before the first payment), rate (annual %), payment (principal + interest), first:'YYYY-MM-DD', count }
   */
  function amortize(opts) {
    const r = opts.rate / 1200;
    let bal = Number(opts.balance);
    const out = [];
    for (let k = 0; k < opts.count && bal > 0.005; k++) {
      const interest = C.round2(bal * r);
      let principal = C.round2(opts.payment - interest);
      if (principal <= 0) return { rows: out, error: 'The payment is too small to cover the interest.' };
      if (principal > bal) principal = C.round2(bal);
      bal = C.round2(bal - principal);
      out.push({ date: addMonths(opts.first, k), interest, principal, balance: bal });
    }
    return { rows: out };
  }

  /**
   * Months where a lease's late fee looks like it applies: the month's rent wasn't fully recorded by the due day plus the
   * grace days, the deadline has passed (before `today`), and no late fee entry was recorded for that unit that month or
   * the next. Only for leases that have a lateFee set. Returns [{ leaseId, unitId, month, fee, paidByDeadline, due }].
   */
  function lateFeeCandidates(data, months, today) {
    const out = [];
    // entries by unit, only the two categories that matter, so many units and years stay quick
    const byUnit = new Map();
    for (const t of data.txns || []) {
      if (t.cat !== 'rent' && t.cat !== 'late_fee') continue;
      if (!byUnit.has(t.unitId)) byUnit.set(t.unitId, []);
      byUnit.get(t.unitId).push(t);
    }
    for (const l of data.leases || []) {
      const fee = Number(l.lateFee) || 0;
      if (!(fee > 0)) continue;
      const grace = Math.max(0, Math.min(27, Number(l.graceDays == null ? 5 : l.graceDays) || 0));
      const ut = byUnit.get(l.unitId) || [];
      // each rent payment goes to the oldest month still not fully paid, so a late payment for one month
      // doesn't also count toward the next. Only this lease's payments (from 10 days before it starts).
      const first = months.length ? C.addDays(months[0] + '-01', -10) : '';
      const lo = l.start && C.addDays(l.start, -10) > first ? C.addDays(l.start, -10) : first;
      let hi = l.end ? C.addDays(l.end, 31) : '9999-12-31';
      // each payment belongs to one lease: rent paid in the 10 days before the next lease starts is the new
      // tenant's first month, so it can't also pay off this tenant's last month
      const nextStart = (data.leases || []).filter(o => o !== l && o.unitId === l.unitId && o.start > l.start).map(o => o.start).sort()[0];
      if (nextStart && C.addDays(nextStart, -11) < hi) hi = C.addDays(nextStart, -11);
      const pool = ut.filter(t => t.cat === 'rent' && t.date >= lo && t.date <= hi)
        .map(t => ({ date: t.date, left: Math.abs(Number(t.amount) || 0) })).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
      for (const mk of months) {
        const due = expectedRent([l], l.unitId, mk);
        if (!due) continue;
        const dueDate = l.start > mk + '-01' ? l.start : mk + '-' + C.pad(Math.min(Number(l.dueDay) || 1, C.daysInMonth(mk)));
        const deadline = C.addDays(dueDate, grace);
        let need = due, paid = 0;
        for (const p of pool) {
          if (need <= 0.005) break;
          if (p.left <= 0.005) continue;
          const take = Math.min(p.left, need);
          p.left -= take; need -= take;
          if (p.date <= deadline) paid += take;
        }
        if (deadline >= today) continue;
        if (paid >= due - 0.5) continue;
        const nextMk = C.shiftMonth(mk, 1);
        if (ut.some(t => t.cat === 'late_fee' && (t.date.startsWith(mk) || t.date.startsWith(nextMk)))) continue;
        out.push({ leaseId: l.id, unitId: l.unitId, month: mk, fee, paidByDeadline: C.round2(paid), due, deadline });
      }
    }
    return out;
  }

  /**
   * Tenant ledger for one lease: rent charged each month (prorated for partial months) through `until`, rent and late
   * fees received, and a running balance (positive = tenant owes). Security deposit held is reported separately.
   */
  function tenantLedger(data, lease, until) {
    const end = lease.end && lease.end < until ? lease.end : until;
    // Records may start partway through a long lease: begin with the first month that has any entry for this unit,
    // so years before the tool was used don't show up as unpaid rent.
    const firstEntry = (data.txns || []).filter(t => t.unitId === lease.unitId).map(t => t.date).sort()[0];
    const fromMonth = firstEntry && firstEntry.slice(0, 7) > lease.start.slice(0, 7) ? firstEntry.slice(0, 7) : lease.start.slice(0, 7);
    const from = fromMonth > lease.start.slice(0, 7) ? fromMonth + '-01' : lease.start;
    const rows = [];
    if (end >= from) {
      for (const mk of C.monthsBetween(fromMonth, end.slice(0, 7))) {
        const due = expectedRent([lease], lease.unitId, mk);
        if (due) rows.push({ date: from > mk + '-01' ? from : mk + '-01', kind: 'charge', text: 'Rent for ' + C.monthLabel(mk, true), charge: due, paid: 0 });
      }
    }
    const later = (data.leases || []).filter(l => l.unitId === lease.unitId && l.start > lease.start).map(l => l.start).sort()[0];
    const stop = later ? C.addDays(later, -1) : '9999-12-31';
    // first month's rent and the deposit are often paid at signing, before the lease starts: look back 30 days,
    // but not into the previous tenant's lease
    const prevEnd = (data.leases || []).filter(l => l.unitId === lease.unitId && l.start < lease.start).map(l => l.end || C.addDays(lease.start, -1)).sort().pop();
    let payFrom = C.addDays(from, -30);
    if (payFrom > from) payFrom = from;
    let deposit = 0;
    // a deposit is usually returned a few weeks after move-out: refunds up to 45 days after this lease ends are this
    // tenant's, and the next tenant's ledger leaves them out
    const refundTo = lease.end ? C.addDays(lease.end, 45) : stop;
    const prevRefundTo = prevEnd ? C.addDays(prevEnd, 45) : '';
    for (const t of data.txns || []) {
      if (t.unitId !== lease.unitId) continue;
      if (t.cat === 'deposit_out') {
        if (t.date < payFrom || t.date > (refundTo > stop ? refundTo : stop) || (prevRefundTo && t.date <= prevRefundTo)) continue;
      } else if (t.date < payFrom || t.date > stop) continue;
      // money paid shortly before the next lease starts is the next tenant's: a deposit in the month before, rent in
      // the 10 days before (the same split the late fee check uses)
      if (t.cat === 'deposit_in' && later && t.date >= C.addDays(later, -30)) continue;
      if (t.cat === 'deposit_in' && prevEnd && t.date <= prevEnd && t.date < C.addDays(lease.start, -30)) continue;
      if ((t.cat === 'rent' || t.cat === 'late_fee') && later && t.date >= C.addDays(later, -10)) continue;
      if ((t.cat === 'rent' || t.cat === 'late_fee') && prevEnd && t.date <= prevEnd && t.date < C.addDays(lease.start, -10)) continue;
      if (t.cat === 'rent') rows.push({ date: t.date, kind: 'payment', text: 'Rent received' + (t.memo ? ' (' + t.memo + ')' : ''), charge: 0, paid: Number(t.amount) });
      else if (t.cat === 'late_fee') rows.push({ date: t.date, kind: 'fee', text: 'Late fee received', charge: Number(t.amount), paid: Number(t.amount) });
      else if (t.cat === 'deposit_in') deposit += Number(t.amount);
      else if (t.cat === 'deposit_out') deposit -= Number(t.amount);
    }
    const order = { charge: 0, fee: 1, payment: 2 };
    rows.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.kind] - order[b.kind]);
    let bal = 0;
    for (const r of rows) { bal = C.round2(bal + r.charge - r.paid); r.balance = bal; }
    return { rows, balance: bal, charged: C.round2(rows.reduce((a, r) => a + r.charge, 0)), paid: C.round2(rows.reduce((a, r) => a + r.paid, 0)), deposit: C.round2(deposit), through: end, from };
  }

  /**
   * Turnovers: each lease that ended in the period, the gap until the next lease on that unit, the rent that gap cost at
   * the unit's market rent, and what was spent on the unit around it (cleaning, repairs, ads, supplies, commissions,
   * from two weeks before the move-out to a week after the next move-in). Returns [{ unitId, tenant, next, end,
   * nextStart, days, rentLost, cost, items }].
   */
  function turnovers(data, months, today) {
    const first = months[0] + '-01', last = months[months.length - 1] + '-' + C.pad(C.daysInMonth(months[months.length - 1]));
    const units = new Map(); for (const p of data.properties || []) for (const u of p.units) units.set(u.id, u);
    const kinds = new Set(['cleaning', 'repairs', 'advertising', 'supplies', 'commissions', 'other_expense']);
    const out = [];
    for (const l of data.leases || []) {
      if (!l.end || l.end < first || l.end > last || l.end >= today) continue;
      const next = (data.leases || []).filter(x => x.unitId === l.unitId && x.start > l.end).sort((a, b) => a.start < b.start ? -1 : 1)[0];
      // the same tenant renewing the next day isn't a turnover
      if (next && next.start === C.addDays(l.end, 1) && (next.tenant || '').trim().toLowerCase() === (l.tenant || '').trim().toLowerCase()) continue;
      // count only empty days that have already happened, inside the period
      const cap = today < last ? today : last;
      const gapEnd = next && C.addDays(next.start, -1) < cap ? C.addDays(next.start, -1) : cap;
      const days = Math.max(0, C.dayDiff(l.end, gapEnd));
      const u = units.get(l.unitId) || {};
      // same measure as vacancy loss on the dashboard: each empty day costs that month's rent divided by its days
      const mrent = Number(u.rent) || Number(l.rent) || 0;
      let rentLost = 0;
      for (let k = 1, d = C.addDays(l.end, 1); k <= days; k++, d = C.addDays(d, 1)) rentLost += mrent / C.daysInMonth(d.slice(0, 7));
      rentLost = C.round2(rentLost);
      const from = C.addDays(l.end, -14), to = C.addDays(next ? next.start : gapEnd, 7);
      const items = (data.txns || []).filter(t => t.unitId === l.unitId && kinds.has(t.cat) && t.date >= from && t.date <= to);
      out.push({ unitId: l.unitId, tenant: l.tenant || '', next: next ? next.tenant || '' : null, end: l.end, nextStart: next ? next.start : null, days, rentLost, cost: C.round2(items.reduce((a, t) => a + Number(t.amount), 0)), items });
    }
    return out.sort((a, b) => a.end < b.end ? -1 : 1);
  }

  /**
   * Move-out statement from a tenant ledger: deposit held, less unpaid rent and itemized deductions.
   * deductionsText: one item per line, "description, amount" (the last number on the line is the amount).
   */
  function moveOut(ledger, deductionsText) {
    const items = [];
    for (const line of String(deductionsText || '').split(/\r?\n/)) {
      const t = line.trim(); if (!t) continue;
      const m = t.match(/^(.*?)[\s,;:\-–]*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*$/);
      if (!m) { items.push({ text: t, amount: 0, bad: true }); continue; }
      items.push({ text: m[1].replace(/[\s,;:\-–]+$/, '').trim() || 'Deduction', amount: C.round2(Number(m[2].replace(/,/g, ''))) });
    }
    const unpaid = Math.max(0, C.round2(ledger.balance));
    const credit = Math.max(0, C.round2(-ledger.balance));
    const deductions = C.round2(items.reduce((a, x) => a + x.amount, 0));
    const net = C.round2(ledger.deposit + credit - unpaid - deductions);
    return { deposit: ledger.deposit, unpaid, credit, items, deductions, refund: Math.max(0, net), owed: Math.max(0, -net) };
  }

  /**
   * Calendar file (.ics) with an all-day event on each lease end from today on, plus a reminder a set number of days
   * earlier so there's time to offer a renewal. Plain RFC 5545 text that calendar apps import.
   */
  function leaseCalendar(data, today, noticeDays) {
    noticeDays = noticeDays == null ? 60 : noticeDays;
    const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    // fold lines at 75 octets (UTF-8), never inside a character
    const fold = l => { const out = []; let cur = '', bytes = 0; for (const ch of l) { const c = ch.codePointAt(0), b = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; if (bytes + b > 75) { out.push(cur); cur = ' '; bytes = 1; } cur += ch; bytes += b; } out.push(cur); return out.join('\r\n'); };
    const ymd = d => d.replace(/-/g, '');
    const stamp = ymd(today) + 'T000000Z';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rental Property Tracker//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Lease dates'];
    const ev = (uid, date, summary, desc) => {
      lines.push('BEGIN:VEVENT', 'UID:' + uid + '@rental-property-tracker', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(date), 'DTEND;VALUE=DATE:' + ymd(C.addDays(date, 1)), 'SUMMARY:' + esc(summary));
      if (desc) lines.push('DESCRIPTION:' + esc(desc));
      lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
    };
    let n = 0;
    for (const l of data.leases || []) {
      if (!l.end || l.end < today) continue;
      const p = (data.properties || []).find(pp => (pp.units || []).some(u => u.id === l.unitId));
      if (!p) continue;
      const u = p.units.find(x => x.id === l.unitId);
      const who = `${p.name} · ${u.name}${l.tenant ? ' (' + l.tenant + ')' : ''}`;
      ev(l.id + '-end', l.end, 'Lease ends: ' + who, `Lease ${l.start} to ${l.end}, rent ${(+l.rent || 0).toFixed(2)} a month.`);
      const notice = C.addDays(l.end, -noticeDays);
      if (noticeDays > 0 && notice >= today) ev(l.id + '-notice', notice, 'Renewal: decide on ' + who, `The lease ends ${l.end}.`);
      n++;
    }
    lines.push('END:VCALENDAR');
    return { text: lines.map(fold).join('\r\n') + '\r\n', leases: n };
  }

  /**
   * The next months, estimated from the leases and from what the last 12 months of entries cost.
   * Rent comes two ways: only what signed leases cover, and as if every lease running today renews at its rent.
   * Costs are the trailing months' operating expenses and mortgage payments, averaged (or fewer months if the
   * records are newer). opts: { asOf:'YYYY-MM-DD', months:12, propIds:Set|null }
   */
  function forecast(data, opts) {
    opts = opts || {};
    const asOf = opts.asOf, n = opts.months || 12;
    const props = data.properties.filter(p => !opts.propIds || opts.propIds.has(p.id));
    const propSet = new Set(props.map(p => p.id));
    const units = props.flatMap(p => p.units.map(u => Object.assign({ propId: p.id, propName: p.name }, u)));
    const cur = C.monthKey(asOf);
    const months = Array.from({ length: n }, (_, i) => C.shiftMonth(cur, i + 1));
    const windowEnd = months[n - 1] + '-' + C.pad(C.daysInMonth(months[n - 1]));
    const signed = months.map(() => 0), renew = months.map(() => 0);
    const ending = [];
    for (const u of units) {
      const ls = data.leases.filter(l => l.unitId === u.id);
      const now = ls.filter(l => leaseActiveOn(l, asOf)).sort((a, b) => a.start < b.start ? 1 : -1)[0];
      const fut = ls.filter(l => l.start > asOf).sort((a, b) => a.start < b.start ? -1 : 1);
      let assumed = ls;
      if (now && now.end && now.end < windowEnd) {
        const nextStart = fut.length ? fut[0].start : null;
        if (!nextStart || nextStart > addDaysISO(now.end, 1)) {
          ending.push({ unitId: u.id, unit: u.name, propName: u.propName, tenant: now.tenant || '', end: now.end, rent: Number(now.rent) || 0, next: nextStart });
          assumed = ls.map(l => l === now ? Object.assign({}, l, { end: nextStart ? addDaysISO(nextStart, -1) : null }) : l);
        }
      }
      months.forEach((m, i) => { signed[i] += expectedRent(ls, u.id, m); renew[i] += expectedRent(assumed, u.id, m); });
    }
    // trailing costs
    const first = data.txns.filter(t => propSet.has(t.propId)).reduce((a, t) => !a || t.date < a ? t.date : a, '');
    let from = C.shiftMonth(cur, -12);
    if (first && C.monthKey(first) > from) from = C.monthKey(first);
    const basis = first ? Math.max(0, C.monthsBetween(from, C.shiftMonth(cur, -1)).length) : 0;
    let opex = 0, debt = 0;
    if (basis) for (const t of data.txns) {
      if (!propSet.has(t.propId)) continue;
      const mk = C.monthKey(t.date);
      if (mk < from || mk >= cur) continue;
      const c = CAT.get(t.cat); if (!c) continue;
      const cash = cashOf(t);
      if (t.cat === 'mortgage_interest' || c.kind === 'debt' || c.kind === 'escrow') debt -= cash;
      else if (c.kind === 'expense') opex -= cash;
    }
    const r2 = C.round2;
    const mo = basis ? r2(opex / basis) : null, md = basis ? r2(debt / basis) : null;
    const S = signed.map(r2), Rn = renew.map(r2);
    const cash = v => mo == null ? null : r2(v - mo - md);
    return {
      months, signed: S, renew: Rn, opex: mo, debt: md, basisMonths: basis,
      cashSigned: S.map(cash), cashRenew: Rn.map(cash), ending: ending.sort((a, b) => a.end < b.end ? -1 : 1),
      totals: { signed: r2(S.reduce((a, b) => a + b, 0)), renew: r2(Rn.reduce((a, b) => a + b, 0)), costs: mo == null ? null : r2((mo + md) * n) }
    };
  }
  function addDaysISO(iso, k) { return C.addDays(iso, k); }

  /** Units with at least one lease on file but none running on `today`: since when, for how long, and the next lease if signed. */
  function vacantUnits(data, today, propIds) {
    const out = [];
    for (const p of data.properties) {
      if (propIds && !propIds.has(p.id)) continue;
      for (const u of p.units) {
        const ls = data.leases.filter(l => l.unitId === u.id);
        if (!ls.length || ls.some(l => leaseActiveOn(l, today))) continue;
        const next = ls.filter(l => l.start > today).sort((a, b) => a.start < b.start ? -1 : 1)[0];
        const last = ls.filter(l => l.end && l.end < today).sort((a, b) => a.end < b.end ? 1 : -1)[0];
        const since = last ? C.addDays(last.end, 1) : null;
        out.push({ propId: p.id, propName: p.name, unitId: u.id, unit: u.name, rent: Number(u.rent) || 0, since, days: since ? C.dayDiff(since, today) : null, next: next ? next.start : null });
      }
    }
    return out;
  }

  return {
    addMonths, paymentFor, amortize, forecast, vacantUnits,
    CATEGORIES, CAT, SCHEDULE_LINES, cashOf,
    leaseActiveOn, leaseDaysInMonth, expectedRent, occupiedDays, leaseProblems, unitWeights,
    buildReport, scheduleE, guessCategory, guessUnit, LEDGER_HEAD, ledgerRows, parseLedger, rentEntriesFor, ROLL_HEAD, rollRows, parseRoll, leaseCalendar, tenantLedger, lateFeeCandidates, moveOut, turnovers
  };
});
