// A made-up orders table, built the same way every time. No real customers or orders.
// `planted` lists what was done to it on purpose, so the checks can be scored.
import { day, iso } from './csv.js';
export const asOf = '2027-01-04';
export const planted = [
  { date: '2026-11-26', kind: 'low', what: 'Thanksgiving. Fewer orders, and nothing is wrong.', holiday: true },
  { date: '2026-12-02', kind: 'low', what: 'Only part of the file was loaded (45% of the rows).' },
  { date: '2026-12-08', kind: 'repeat', what: 'The file was loaded twice.' },
  { date: '2026-12-09', kind: 'low', what: 'A small part of the file was lost (8% of the rows). Too small to tell from a slow day.', subtle: true },
  { date: '2026-12-11', kind: 'blank', what: 'customer_id came through blank on 38% of rows.' },
  { date: '2026-12-15', kind: 'size', what: 'amount arrived in cents, not dollars.' },
  { date: '2026-12-17', kind: 'new', what: 'region arrived as "west" on some rows.' },
  { date: '2026-12-21', kind: 'missing', what: 'The load did not run.' },
  { date: '2026-12-25', kind: 'low', what: 'Christmas. Fewer orders, and nothing is wrong.', holiday: true },
  { date: '2026-12-29', kind: 'gone', what: 'The Partner channel feed was left out.' },
];
/** seed 91 with the planted problems is the sample. Other seeds, or clean = true, are used by the tests to count false alarms. */
export function makeSample(seed = 91, clean = false) {
  let s = seed; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a, w) => { let x = rnd() * w.reduce((p, q) => p + q, 0); for (let i = 0; i < a.length; i++) if ((x -= w[i]) < 0) return a[i]; return a.at(-1); }, gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const first = day('2026-09-07'), last = day('2027-01-02'), on = clean ? {} : Object.fromEntries(planted.map(p => [day(p.date), p])), rows = [];
  let id = 480000;
  for (let d = first; d <= last; d++) {
    const dow = ((d + 4) % 7 + 7) % 7, p = on[d];
    let n = Math.round([46, 138, 142, 140, 141, 136, 72][dow] * (1 + (d - first) / 1200) * (1 + gauss() * .07));
    if (p?.holiday) n = Math.round(n * .38); if (p?.kind === 'missing') n = 0;
    const today = [];
    for (let k = 0; k < n; k++) {
      const units = 1 + Math.floor(-Math.log(1 - rnd()) * 2.2), channel = pick(['Web', 'Phone', 'Partner'], [62, 20, 18]);
      today.push({ order_id: 'SO-' + (++id), order_date: iso(d), region: pick(['West', 'Central', 'East', 'South'], [34, 22, 27, 17]), channel, status: pick(['Shipped', 'Open', 'Canceled'], [80, 15, 5]), units,
        amount: (units * (18 + rnd() * 60)).toFixed(2), customer_id: rnd() < .012 ? '' : 'C' + (10000 + Math.floor(rnd() * 4200)), promo_code: rnd() < .72 ? '' : pick(['FALL10', 'SHIPFREE', 'VIP'], [5, 3, 2]) });
    }
    let out = today;
    if (p?.kind === 'low' && !p.holiday) out = today.slice(0, Math.round(n * (p.subtle ? .92 : .45)));
    if (p?.kind === 'repeat') out = [...today, ...today.map(r => ({ ...r }))];
    if (p?.kind === 'blank') out = today.map(r => rnd() < .38 ? { ...r, customer_id: '' } : r);
    if (p?.kind === 'size') out = today.map(r => ({ ...r, amount: String(Math.round(r.amount * 100)) }));
    if (p?.kind === 'new') out = today.map(r => r.region === 'West' && rnd() < .6 ? { ...r, region: 'west' } : r);
    if (p?.kind === 'gone') out = today.filter(r => r.channel !== 'Partner');
    rows.push(...out);
  }
  return rows;
}
