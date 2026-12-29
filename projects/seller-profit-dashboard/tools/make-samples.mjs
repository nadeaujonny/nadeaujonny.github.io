// Builds the made-up sample files the dashboard ships with. Deterministic: same output every run.
// node tools/make-samples.mjs  (writes app/sample/*.csv)
import { writeFileSync } from 'node:fs';
import { toCSV } from '../app/core.js';
const out = new URL('../app/sample/', import.meta.url);

let seed = 20261229;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const weighted = (items) => { const t = items.reduce((a, x) => a + x.w, 0); let r = rnd() * t; for (const x of items) { r -= x.w; if (r <= 0) return x; } return items[items.length - 1]; };

const P = [
  { sku: 'CND-SM', name: 'Small soy candle', price: 14, cost: 4.10, stock: 31, lead: 10, w: 16 },
  { sku: 'CND-LG', name: 'Large soy candle', price: 28, cost: 7.80, stock: 19, lead: 10, w: 11 },
  { sku: 'CND-TIN', name: 'Travel tin candle', price: 9, cost: 2.60, stock: 160, lead: 10, w: 9 },
  { sku: 'MUG-SPK', name: 'Speckled stoneware mug', price: 32, cost: 11.50, stock: 9, lead: 21, w: 8 },
  { sku: 'CUP-ESP', name: 'Espresso cup set of 2', price: 38, cost: 14.00, stock: 48, lead: 21, w: 4 },
  { sku: 'BWL-RMN', name: 'Ramen bowl', price: 44, cost: 17.25, stock: 6, lead: 28, w: 5 },
  { sku: 'PLT-DST', name: 'Dessert plate', price: 22, cost: 8.40, stock: 58, lead: 21, w: 4 },
  { sku: 'VSE-BUD', name: 'Bud vase', price: 26, cost: 6.90, stock: 0, lead: 21, w: 5 },
  { sku: 'DIF-RD', name: 'Reed diffuser', price: 24, cost: 6.20, stock: 34, lead: 14, w: 6 },
  { sku: 'MAT-BOX', name: 'Long matches box', price: 4, cost: 1.10, stock: 420, lead: 7, w: 5 },
  { sku: 'GFT-SET', name: 'Candle and mug gift set', price: 65, cost: 24.00, stock: 14, lead: 14, w: 3 },
  { sku: 'WAX-MLT', name: 'Wax melts, 6 pack', price: 8, cost: 2.10, stock: 85, lead: 10, w: 6 },
  { sku: 'INC-CNE', name: 'Incense cones', price: 6, cost: 1.60, stock: 140, lead: 10, w: 3 },
  { sku: 'CST-SET', name: 'Ceramic coaster set', price: 18, cost: null, stock: 25, lead: 21, w: 3 },
  { sku: 'PLN-LG', name: 'Large stoneware planter', price: 46, cost: 23.50, stock: 11, lead: 35, w: 3, ship: 15.80 },
];
// month weights Jan..Dec (holiday peak)
const MW = [0.7, 0.8, 0.75, 0.8, 1.0, 0.8, 0.75, 0.8, 0.9, 1.1, 1.9, 2.4];
const START = Date.UTC(2026, 0, 1), END = Date.UTC(2026, 11, 27);
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const money = (x) => x.toFixed(2);
// about one order in five comes from a returning buyer
const buyerOf = (oid) => 'buyer' + (oid % 5 === 0 ? (oid % 150) + 1 : oid);

function makeOrders(n, platform) {
  const orders = [];
  for (let d = START; d <= END; d += DAY) {
    const mo = new Date(d).getUTCMonth();
    const base = n / 361 * MW[mo] / (MW.reduce((a, b) => a + b) / 12);
    let count = Math.floor(base + rnd());
    for (let k = 0; k < count; k++) {
      const lines = [];
      const nLines = rnd() < 0.62 ? 1 : rnd() < 0.75 ? 2 : 3;
      for (let j = 0; j < nLines; j++) {
        let p = weighted(P);
        if (lines.some(l => l.p === p)) { lines.find(l => l.p === p).qty++; continue; }
        lines.push({ p, qty: rnd() < 0.85 ? 1 : 2 });
      }
      // the bud vase sold out in early December
      if (d > Date.UTC(2026, 11, 4)) for (const l of lines) if (l.p.sku === 'VSE-BUD') l.p = P[0];
      orders.push({ t: d + Math.floor(rnd() * 14 * 3600000) + 8 * 3600000, lines });
    }
  }
  return orders;
}

// ---------- Shopify ----------
{
  const H = ['Name','Email','Financial Status','Paid at','Fulfillment Status','Fulfilled at','Accepts Marketing','Currency','Subtotal','Shipping','Taxes','Total','Discount Code','Discount Amount','Shipping Method','Created at','Lineitem quantity','Lineitem name','Lineitem price','Lineitem compare at price','Lineitem sku','Lineitem requires shipping','Lineitem taxable','Lineitem fulfillment status','Notes','Cancelled at','Payment Method','Refunded Amount','Vendor','Id','Tags','Source','Lineitem discount'];
  const rows = [H];
  const orders = makeOrders(1500, 'shopify');
  let num = 1001;
  for (const o of orders.sort((a, b) => b.t - a.t)) { o.num = 0; }
  orders.sort((a, b) => a.t - b.t).forEach(o => { o.num = num++; });
  for (const o of orders.slice().reverse()) {
    const sub = o.lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const code = rnd() < 0.11 ? pick(['WELCOME15', 'HOLIDAY15']) : '';
    const disc = code ? Math.round(sub * 0.15 * 100) / 100 : 0;
    const ship = sub - disc >= 50 ? 0 : 6.95;
    const tax = Math.round((sub - disc) * 0.0825 * 100) / 100;
    const total = Math.round((sub - disc + ship + tax) * 100) / 100;
    const dt = new Date(o.t);
    const stamp = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())} ${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:00 -0800`;
    const r = rnd();
    let status = 'paid', refunded = '', cancelled = '';
    if (r < 0.012) { status = 'voided'; cancelled = stamp; }
    else if (r < 0.027) { status = 'refunded'; refunded = money(total); }
    else if (r < 0.045 || (r < 0.12 && o.lines.some(l => l.p.sku === 'BWL-RMN'))) { status = 'partially_refunded';
      const bowl = o.lines.find(l => l.p.sku === 'BWL-RMN'); if (bowl && r >= 0.045) { refunded = money(bowl.p.price * (1 - (code ? 0.15 : 0)) * 1.0825); } else { refunded = money(o.lines[0].p.price * (1 - (code ? 0.15 : 0)) * 1.0825); } }
    o.lines.forEach((l, j) => {
      const first = j === 0;
      const lineDisc = code ? Math.round(l.p.price * l.qty * 0.15 * 100) / 100 : 0;
      rows.push([
        '#' + o.num, first ? `customer${o.num % 5 === 0 ? (o.num * 37) % 120 + 100 : o.num + 1000}@example.com` : '', first ? status : '', first && status !== 'voided' ? stamp : '',
        first ? (status === 'voided' ? 'unfulfilled' : 'fulfilled') : '', first && status !== 'voided' ? stamp : '', first ? (rnd() < 0.4 ? 'yes' : 'no') : '', first ? 'USD' : '',
        first ? money(sub - disc) : '', first ? money(ship) : '', first ? money(tax) : '', first ? money(total) : '', first ? code : '', first ? money(disc) : '',
        first ? (ship ? 'Standard' : 'Free shipping') : '', first ? stamp : '', l.qty, l.p.name, money(l.p.price), '', l.p.sku, 'true', 'true', 'fulfilled',
        '', first ? cancelled : '', first ? 'Shopify Payments' : '', first ? refunded : '', 'Sample Shop', first ? String(5800000000000 + o.num) : '', '', first ? 'web' : '', money(lineDisc),
      ]);
    });
  }
  writeFileSync(new URL('shopify-orders-sample.csv', out), toCSV(rows));
}

// ---------- Etsy ----------
{
  const H = ['Sale Date','Item Name','Buyer','Quantity','Price','Coupon Code','Coupon Details','Discount Amount','Shipping Discount','Order Shipping','Order Sales Tax','Item Total','Currency','Transaction ID','Listing ID','Date Paid','Date Shipped','Ship Name','Ship Address1','Ship Address2','Ship City','Ship State','Ship Zipcode','Ship Country','Order ID','Variations','Order Type','Listings Type','Payment Type','InPerson Discount','InPerson Location','VAT Paid by Buyer','SKU'];
  const rows = [H];
  seed = 77;
  const orders = makeOrders(900, 'etsy');
  let oid = 3100000000, tid = 4200000000;
  const orderRows = [['Sale Date', 'Order ID', 'Buyer User ID', 'Number of Items', 'Payment Method', 'Date Shipped', 'Currency', 'Order Value', 'Coupon Code', 'Coupon Details', 'Discount Amount', 'Shipping Discount', 'Shipping', 'Sales Tax', 'Order Total', 'Status', 'Card Processing Fees', 'Order Net', 'Adjusted Order Total', 'Adjusted Card Processing Fees', 'Adjusted Net Order Amount', 'Order Type', 'Payment Type', 'SKU']];
  // Etsy monthly statement: real label costs per order and Etsy Ads bills (no rnd() calls, so the other files stay the same)
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const longDate = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  const stRows = [['Date', 'Type', 'Title', 'Info', 'Currency', 'Amount', 'Fees & Taxes', 'Net', 'Tax Details']];
  const adMonths = new Set();
  for (const o of orders.slice().reverse()) {
    oid += 1 + Math.floor(rnd() * 40);
    const dt = new Date(o.t);
    const ds = `${pad(dt.getUTCMonth() + 1)}/${pad(dt.getUTCDate())}/${String(dt.getUTCFullYear()).slice(2)}`;
    const sub = o.lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const code = rnd() < 0.08 ? 'THANKYOU10' : '';
    const disc = code ? Math.round(sub * 0.10 * 100) / 100 : 0;
    const ship = sub >= 35 ? 0 : 5.95;
    const tax = Math.round((sub - disc + ship) * 0.08 * 100) / 100;
    const total = Math.round((sub - disc + ship + tax) * 100) / 100;
    const fee = Math.round((total * 0.03 + 0.25) * 100) / 100;
    const refundIt = rnd() < (o.lines.some(l => l.p.sku === 'BWL-RMN') ? 0.08 : 0.02);
    const refundAmt = refundIt ? Math.round(o.lines[0].p.price * (1 - (code ? 0.1 : 0)) * 1.08 * 100) / 100 : 0;
    const adjTotal = refundIt ? Math.round((total - refundAmt) * 100) / 100 : '';
    const adjFee = refundIt ? Math.round((fee - refundAmt * 0.03) * 100) / 100 : '';
    orderRows.push([ds, String(oid), buyerOf(oid), o.lines.reduce((a, l) => a + l.qty, 0), 'Credit card', ds, 'USD', money(sub), code, code ? '10% off' : '', money(disc), '0.00', money(ship), money(tax), money(total), refundIt ? 'Partially refunded' : 'Completed', money(-fee), money(total - fee), adjTotal === '' ? '' : money(adjTotal), adjFee === '' ? '' : money(-adjFee), adjTotal === '' ? '' : money(adjTotal - adjFee), 'online', 'online_cc', o.lines.map(l => l.p.sku).join(',')]);
    {
      const units = o.lines.reduce((a, l) => a + l.qty, 0);
      const heavy = o.lines.some(l => l.p.ship);
      const label = heavy ? 16.40 + (oid % 7) * 0.31 : 4.35 + (units - 1) * 1.10 + (oid % 5) * 0.17; // Ground Advantage, by weight
      stRows.push([longDate(dt), 'Shipping', 'USPS shipping label', `Order #${oid}`, 'USD', '--', '-$' + money(label), '-$' + money(label), '']);
      if (oid % 23 === 0) { const sale = o.lines.reduce((a, l) => a + l.p.price * l.qty, 0) + (o.lines.reduce((a, l) => a + l.p.price * l.qty, 0) >= 35 ? 0 : 5.95); const fee = Math.min(sale * 0.15, 100); stRows.push([longDate(dt), 'Fee', `Offsite Ads fee for Order #${oid}`, `Order #${oid}`, 'USD', '--', '-$' + money(fee), '-$' + money(fee), '']); }
      if (oid % 9 === 0) stRows.push([longDate(dt), 'Fee', `Transaction fee: ${o.lines[0].p.name}`, `Order #${oid}`, 'USD', '--', '-$' + money(o.lines[0].p.price * 0.065), '-$' + money(o.lines[0].p.price * 0.065), '']);
      const mk = dt.toISOString().slice(0, 7);
      if (!adMonths.has(mk)) { adMonths.add(mk); const bill = 38 + (dt.getUTCMonth() * 7) % 30; stRows.push([longDate(dt), 'Marketing', 'Etsy Ads', 'Etsy Ads bill', 'USD', '--', '-$' + money(bill), '-$' + money(bill), '']); }
    }
    for (const l of o.lines) {
      rows.push([ds, l.p.name, buyerOf(oid), l.qty, money(l.p.price), code, code ? '10% off' : '', money(disc), '0.00', money(ship), money(tax), money(l.p.price * l.qty), 'USD', String(tid++), String(1500000000 + P.indexOf(l.p) * 1117), ds, ds, '', '', '', '', '', '', 'United States', String(oid), '', 'online', 'listing', 'online_cc', '', '', '', l.p.sku]);
    }
  }
  writeFileSync(new URL('etsy-sold-order-items-sample.csv', out), toCSV(rows));
  writeFileSync(new URL('etsy-sold-orders-sample.csv', out), toCSV(orderRows));
  writeFileSync(new URL('etsy-statement-sample.csv', out), toCSV([stRows[0], ...stRows.slice(1).reverse()]));
}

// ---------- costs ----------
{
  const rows = [['sku', 'product', 'unit_cost', 'stock', 'lead_time_days', 'ship_cost']];
  for (const p of P) rows.push([p.sku, p.name, p.cost == null ? '' : money(p.cost), p.stock, p.lead, p.ship ? money(p.ship) : '']);
  writeFileSync(new URL('product-costs-sample.csv', out), toCSV(rows));
  writeFileSync(new URL('product-costs-template.csv', out), toCSV([['sku', 'product', 'unit_cost', 'stock', 'lead_time_days', 'ship_cost'], ['ABC-123', 'Example product', '4.50', '40', '14', '']]));
}
console.log('samples written');
