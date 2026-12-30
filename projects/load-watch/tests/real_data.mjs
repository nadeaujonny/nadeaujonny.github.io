// Runs the same checks on real data: 99,441 orders from Olist, a Brazilian online marketplace (public data set).
// Nothing was planted here, so this shows what the checks say about a table with real history in it.
// Get the files first with ../on-time-metric-dbt/scripts/get_data.sh, then: node tests/real_data.mjs
import fs from 'node:fs';
import * as c from '../app/core.js';
import { parseCsv } from '../app/csv.js';
const dir = new URL('../../on-time-metric-dbt/data/', import.meta.url), read = (f) => parseCsv(fs.readFileSync(new URL(f, dir), 'utf8')).rows;
const state = new Map(read('customers.csv').map(r => [r.customer_id, r.customer_state])), paid = new Map();
for (const p of read('order_payments.csv')) { const x = paid.get(p.order_id) || { value: 0, type: p.payment_type }; x.value += +p.payment_value; if (+p.payment_sequential === 1) x.type = p.payment_type; paid.set(p.order_id, x); }
const rows = read('orders.csv').map(o => ({ order_id: o.order_id, order_date: o.order_purchase_timestamp.slice(0, 10), status: o.order_status, state: state.get(o.customer_id) || '', payment_type: paid.get(o.order_id)?.type || '', payment_value: paid.get(o.order_id)?.value.toFixed(2) ?? '' }));
const P = c.profile(rows), D = c.daily(rows, P), out = {};
console.log(rows.length, 'orders,', D.days.length, 'days,', c.iso(D.days[0].d), 'to', c.iso(D.days.at(-1).d), '| date:', P.date, '| id:', P.key, '|', P.cols.map(x => `${x.name}: ${x.kind}`).join(', '));
for (const sens of [4, 6]) {
  const B = c.backtest(D, { sens }).filter(b => b.ready), F = B.filter(b => b.flags.length), kinds = {};
  for (const b of F) for (const f of b.flags) kinds[f.kind + (f.col ? ':' + f.col : '')] = (kinds[f.kind + (f.col ? ':' + f.col : '')] || 0) + 1;
  // the steady middle of the data, away from the thin first months and the cut-off at the end
  const mid = B.filter(b => b.d >= c.day('2017-03-01') && b.d <= c.day('2018-08-15')), midF = mid.filter(b => b.flags.length);
  out[sens] = { judged: B.length, flagged: F.length, kinds, middleDays: mid.length, middleFlagged: midF.length };
  console.log(`\nsensitivity ${sens}: ${F.length} of ${B.length} days flagged. Steady period (Mar 2017 to mid Aug 2018): ${midF.length} of ${mid.length}.`, JSON.stringify(kinds));
  if (sens === 4) for (const b of midF) console.log(' ', c.iso(b.d), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][c.weekday(b.d)], '|', b.flags.map(f => f.text).join(' / ').slice(0, 230));
}
fs.writeFileSync(new URL('./real_data_results.json', import.meta.url), JSON.stringify(out, null, 1));
