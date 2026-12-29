// Builds the made-up bank and card files the tracker ships with. Deterministic.
// node tools/make-samples.mjs  (writes app/sample/*.csv)
import { writeFileSync } from 'node:fs';
import { toCSV } from '../app/core.js';
const out = new URL('../app/sample/', import.meta.url);
let seed = 4242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const DAY = 86400000;
const START = Date.UTC(2025, 0, 1), END = Date.UTC(2026, 11, 27);
const tx = [];
const add = (t, desc, amt, type = 'DEBIT_CARD') => { if (t >= START && t <= END) tx.push({ t, desc, amt: Math.round(amt * 100) / 100, type }); };
const d = (y, m, day) => Date.UTC(y, m - 1, day);
const ref = () => String(Math.floor(rnd() * 9e5 + 1e5));
const jitter = (t, n = 1) => t + Math.round((rnd() * 2 - 1) * n) * DAY;
function monthly(day, from, to, fn) {
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const t = Date.UTC(y, m - 1, Math.min(day, last));
    if (t >= from && t <= to) fn(t, y, m);
  }
}
const ALL = [START, END];
// ---- subscriptions ----
monthly(9, ...ALL, (t) => add(t, 'NETFLIX.COM 866-579-7172 CA', t < d(2026, 2, 1) ? 15.49 : 17.99));
monthly(14, ...ALL, (t) => add(t, `Spotify USA 877-778-1161 NY ${ref()}`, t < d(2026, 7, 1) ? 11.99 : 12.99));
monthly(22, ...ALL, (t) => { add(t, 'HULU 877-8244858 CA', 9.99); if (t === d(2026, 9, 22)) add(t + 2 * DAY, 'HULU 877-8244858 CA', 9.99); });
monthly(3, d(2026, 6, 1), END, (t) => add(t, 'MAX.COM HTTPSMAX.COM NY', 16.99));
monthly(5, d(2025, 1, 1), d(2026, 4, 30), (t) => add(t, 'PEACOCK 9C3F2 PEACOCKTV.COM NY', 7.99));
monthly(17, ...ALL, (t) => add(t, 'APPLE.COM/BILL 866-712-7753 CA', 2.99));
monthly(25, d(2025, 4, 1), END, (t) => add(t, 'APPLE.COM/BILL 866-712-7753 CA', 6.99));
monthly(11, ...ALL, (t) => add(t, 'GOOGLE *Google One g.co/helppay#CA', 2.99));
monthly(2, ...ALL, (t) => add(t, 'DOORDASH DASHPASS SAN FRANCISCO CA', 9.99));
monthly(1, ...ALL, (t) => add(t, `PLANET FITNESS ${ref()} 844-880-7180 NH`, 24.99));
add(d(2025, 6, 18), 'PLANET FITNESS ANNUAL FEE NH', 49.00); add(d(2026, 6, 18), 'PLANET FITNESS ANNUAL FEE NH', 49.00);
monthly(19, ...ALL, (t) => add(t, 'ADOBE *PHOTOGPHY PLAN 408-536-6000 CA', t < d(2026, 5, 1) ? 11.99 : 14.99));
monthly(28, d(2025, 1, 1), END, (t) => add(t, 'NYTIMES*NYTIMES SUB NY', t < d(2026, 3, 1) ? 4.00 : 25.00));
add(d(2025, 9, 6), 'DROPBOX*7HSQ2PLUS DROPBOX.COM CA', 119.88); add(d(2026, 9, 6), 'DROPBOX*KR2T8PLUS DROPBOX.COM CA', 119.88);
add(d(2025, 3, 2), 'Amazon Prime*1K3E44 Amzn.com/bill WA', 139.00); add(d(2026, 3, 2), 'Amazon Prime*8F2LQ1 Amzn.com/bill WA', 139.00);
add(d(2025, 1, 21), 'NORDVPN NORDSEC.COM NL', 99.00); add(d(2026, 1, 21), 'NORDVPN NORDSEC.COM NL', 109.00);
monthly(20, d(2026, 11, 1), END, (t) => add(t, 'PARAMOUNT+ 888-274-5343 CA', 7.99));
monthly(8, ...ALL, (t) => add(t, 'DUOLINGO DUOLINGO.COM PA', 12.99));
for (const t of [d(2026, 2, 3), d(2026, 4, 19), d(2026, 9, 2)]) add(t, 'SQ *SUNSET YOGA STUDIO CA', 60.00);
// an intro offer: $1 for the first month, then full price (no rnd() so the rest of the file stays the same)
monthly(13, d(2026, 8, 1), END, (t) => add(t, 'SIRIUSXM RADIO 888-635-5144 NY', t < d(2026, 9, 1) ? 1.00 : 10.99));
// ---- bills ----
monthly(16, ...ALL, (t, y, m) => add(t, 'VERIZON WIRELESS PAYMENTS', 84 + Math.round(rnd() * 900) / 100, 'ACH_DEBIT'));
monthly(12, ...ALL, (t, y, m) => add(t, 'SO CAL EDISON CO BILL PAYMT', [92, 84, 71, 66, 88, 131, 178, 189, 152, 97, 74, 89][m - 1] + Math.round(rnd() * 1500) / 100, 'ACH_DEBIT'));
monthly(4, ...ALL, (t) => add(t, 'GEICO *AUTO 800-841-3000 DC', 132.40));
monthly(26, ...ALL, (t) => add(t, 'COMCAST XFINITY 800-266-2278 CA', t < d(2026, 4, 1) ? 79.99 : 89.99, 'ACH_DEBIT'));
// ---- everyday spending (not subscriptions) ----
for (let t = START; t <= END; t += DAY) {
  const wd = new Date(t).getUTCDay();
  if (rnd() < 0.18) add(t, `STARBUCKS STORE ${ref().slice(0, 5)} TORRANCE CA`, 4 + Math.round(rnd() * 600) / 100);
  if (wd === 0 && rnd() < 0.8) add(t, `TRADER JOE S #${ref().slice(0, 3)} TORRANCE CA`, 45 + Math.round(rnd() * 6000) / 100);
  if (rnd() < 0.09) add(t, `RALPHS #${ref().slice(0, 4)} REDONDO BEACH CA`, 20 + Math.round(rnd() * 7000) / 100);
  if (rnd() < 0.07) add(t, `CHEVRON ${ref().slice(0, 6)} TORRANCE CA`, 38 + Math.round(rnd() * 3000) / 100);
  if (rnd() < 0.12) add(t, `AMZN Mktp US*${ref()}X2 Amzn.com/bill WA`, 9 + Math.round(rnd() * 8000) / 100);
  if (rnd() < 0.08) add(t, `UBER *TRIP HELP.UBER.COM CA`, 12 + Math.round(rnd() * 2500) / 100);
  if (t < d(2026, 6, 15) && rnd() < 0.10) add(t, `DOORDASH*${['CHIPOTLE', 'SWEETGREEN', 'PHO SAIGON', 'SHAKE SHACK'][Math.floor(rnd() * 4)]} SAN FRANCISCO CA`, 18 + Math.round(rnd() * 2500) / 100);
  if (rnd() < 0.05) add(t, `TARGET T-${ref().slice(0, 4)} TORRANCE CA`, 15 + Math.round(rnd() * 9000) / 100);
  if (rnd() < 0.06) add(t, `SQ *${['BLUE BOTTLE COF', 'TACO NAZO', 'GROW NURSERY', 'SURF CITY BAGEL'][Math.floor(rnd() * 4)]} CA`, 6 + Math.round(rnd() * 3000) / 100);
}
monthly(1, ...ALL, (t) => add(t, 'Zelle payment to Landlord Properties JPM99ab1', 2150, 'QUICKPAY_DEBIT'));
for (let t = d(2025, 1, 3); t <= END; t += 14 * DAY) add(t, 'ACME CORP PAYROLL PPD ID: 9111111111', -2875.40, 'ACH_CREDIT');
monthly(23, ...ALL, (t) => add(t, 'AUTOMATIC PAYMENT - THANK YOU', 0, 'ACCT_XFER'));
// ---- write as a checking export (money out is negative) ----
tx.sort((a, b) => a.t - b.t);
const pad = (n) => String(n).padStart(2, '0');
const fmt = (t) => { const x = new Date(t); return `${pad(x.getUTCMonth() + 1)}/${pad(x.getUTCDate())}/${x.getUTCFullYear()}`; };
let bal = 6200;
const rows = [['Details', 'Posting Date', 'Description', 'Amount', 'Type', 'Balance', 'Check or Slip #']];
const body = [];
for (const x of tx) { if (!x.amt) continue; bal -= x.amt; body.push([x.amt < 0 ? 'CREDIT' : 'DEBIT', fmt(x.t), x.desc, (-x.amt).toFixed(2), x.type, bal.toFixed(2), '']); }
rows.push(...body.reverse());
writeFileSync(new URL('sample-checking.csv', out), toCSV(rows));
// a card-style export of a few months (money out is positive), to show the other convention
const card = [['Date', 'Description', 'Amount']];
for (const x of tx.filter(x => x.t >= d(2026, 7, 1) && x.amt > 0 && x.type !== 'QUICKPAY_DEBIT').slice(-400)) card.push([fmt(x.t), x.desc, x.amt.toFixed(2)]);
card.push([fmt(d(2026, 12, 10)), 'ONLINE PAYMENT - THANK YOU', '-1500.00']);
writeFileSync(new URL('sample-card-positive-charges.csv', out), toCSV(card));
console.log('rows', body.length);
