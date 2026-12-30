// Seller Profit Dashboard: core logic (no DOM). Runs in the browser and in Node tests.
// Everything here is pure: text in, numbers out. Nothing is ever sent anywhere.

// ---------- CSV ----------
export function detectDelimiter(text) {
  const firstLine = text.slice(0, 5000).split(/\r?\n/)[0] || '';
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQ = false;
  for (const ch of firstLine) {
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch in counts) counts[ch]++;
  }
  let best = ',';
  for (const d of Object.keys(counts)) if (counts[d] > counts[best]) best = d;
  return best;
}

export function parseCSV(text, delimiter) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const d = delimiter || detectDelimiter(text);
  const rows = [];
  let row = [], field = '', i = 0, inQ = false;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQ = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === '"' && field === '') { inQ = true; i++; continue; }
    if (ch === d) { row.push(field); field = ''; i++; continue; }
    if (ch === '\r') { i++; continue; }
    if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
    field += ch; i++;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

export function toObjects(rows) {
  if (!rows.length) return { headers: [], records: [] };
  const headers = rows[0].map(h => h.trim());
  const records = rows.slice(1).map(r => {
    const o = {};
    headers.forEach((h, k) => { o[h] = (r[k] ?? '').trim(); });
    return o;
  });
  return { headers, records };
}

export function toCSV(rows) {
  return rows.map(r => r.map(v => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n') + '\r\n';
}

// ---------- values ----------
export function parseMoney(v) {
  if (v == null) return 0;
  // typographic minus (U+2212), en dash and non-breaking or thin spaces show up in exports from spreadsheets
  let s = String(v).replace(/[\u2212\u2013]/g, '-').replace(/[\u00a0\u202f\u2009\s]/g, '').trim();
  if (!s) return 0;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.endsWith('-')) { neg = true; s = s.slice(0, -1); }
  s = s.replace(/[^0-9.,\-]/g, '');
  // "1.234,56" (European) vs "1,234.56"
  if (/,\d{1,2}$/.test(s) && s.indexOf('.') !== -1 && s.lastIndexOf('.') < s.lastIndexOf(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d+,\d{1,2}$/.test(s)) {
    s = s.replace(',', '.');
  } else {
    s = s.replace(/,/g, '');
  }
  const x = parseFloat(s);
  if (!isFinite(x)) return 0;
  return neg ? -Math.abs(x) : x;
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };

// Returns a Date at UTC midnight of the calendar day written in the file, or null.
// Day-first (13/03/2026, 13.03.2026) or month-first (03/13/2026)? Decided per file from its values:
// a first number over 12 means day-first, a second number over 12 means month-first,
// dots with no other clue mean day-first, otherwise month-first (US banks and shops).
export function detectDateOrder(values) {
  let dmy = 0, mdy = 0, dots = 0;
  for (const v of values) {
    const m = String(v || '').trim().match(/^(\d{1,2})([\/.-])(\d{1,2})[\/.-]\d{2,4}/);
    if (!m) continue;
    if (+m[1] > 12) dmy++; else if (+m[3] > 12) mdy++;
    if (m[2] === '.') dots++;
  }
  if (dmy > mdy) return 'dmy';
  if (mdy > dmy) return 'mdy';
  return dots ? 'dmy' : 'mdy';
}
export function parseDate(v, order = 'mdy') {
  if (!v) return null;
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return utc(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (m) {
    let y = +m[3]; if (y < 100) y += 2000;
    return order === 'dmy' ? utc(y, +m[2] - 1, +m[1]) : utc(y, +m[1] - 1, +m[2]);
  }
  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) { const mo = monthIndex(m[1]); if (mo !== undefined) return utc(+m[3], mo, +m[2]); }
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/);
  if (m) { const mo = monthIndex(m[2]); if (mo !== undefined) return utc(+m[3], mo, +m[1]); }
  return null;
}
function monthIndex(w) { const k = w.toLowerCase(); return MONTHS[k.slice(0, 4)] ?? MONTHS[k.slice(0, 3)]; }
function utc(y, mo, d) {
  const dt = new Date(Date.UTC(y, mo, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null;
  return dt;
}
export const DAY = 86400000;
// loops instead of Math.max(...array), which fails on very large files
export function maxOf(arr, f) { let m = -Infinity; for (const x of arr) { const v = f(x); if (v > m) m = v; } return m; }
export function minOf(arr, f) { let m = Infinity; for (const x of arr) { const v = f(x); if (v < m) m = v; } return m; }
export function ymd(d) { return d ? d.toISOString().slice(0, 10) : ''; }
export function monthKey(d) { return d.toISOString().slice(0, 7); }

export function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// ---------- format detection ----------
const has = (headers, ...names) => names.every(n => headers.some(h => h.toLowerCase() === n.toLowerCase()));
export function detectOrderFormat(headers) {
  if (has(headers, 'Name', 'Lineitem quantity', 'Lineitem price')) return 'shopify';
  if (has(headers, 'Order ID', 'Lineitem quantity', 'Lineitem price')) return 'squarespace';
  if (has(headers, 'Sale Date', 'Item Name', 'Quantity', 'Price')) return 'etsy';
  if (has(headers, 'Sale Date', 'Order ID', 'Number of Items')) return 'etsy-orders';
  if (has(headers, 'Date', 'Type', 'Title', 'Info', 'Net')) return 'etsy-statement';
  if (has(headers, 'Type', 'Order', 'Amount', 'Fee', 'Net')) return 'shopify-payouts';
  return 'generic';
}

// Column guesses for a generic file: lower-cased header -> role
const GENERIC_GUESS = {
  orderId: ['order id', 'order', 'order number', 'order #', 'order no', 'name', 'transaction id', 'sales record number', 'id'],
  date: ['date', 'order date', 'created at', 'created', 'sale date', 'paid at', 'date/time'],
  sku: ['sku', 'item sku', 'product sku', 'variant sku', 'lineitem sku'],
  product: ['product', 'product name', 'item', 'item name', 'title', 'item title', 'lineitem name', 'description'],
  qty: ['quantity', 'qty', 'units', 'lineitem quantity'],
  price: ['price', 'unit price', 'item cost', 'sold for', 'item price', 'lineitem price'],
  lineTotal: ['line total', 'order line total', 'item total', 'gross sales', 'product sales', 'total', 'amount', 'sales', 'revenue'],
  shipping: ['shipping', 'shipping charged', 'order shipping', 'shipping price', 'order shipping amount', 'shipping and handling', 'shipping credits'],
  discount: ['discount', 'discounts', 'discount amount', 'cart discount amount', 'promotional rebates', 'line discount'],
  tax: ['tax', 'taxes', 'sales tax', 'order total tax amount', 'ebay collected tax'],
  refund: ['refund', 'refunded', 'refunded amount', 'order refund amount'],
};
export function guessColumns(headers) {
  const map = {};
  const lower = headers.map(h => h.toLowerCase());
  for (const [role, names] of Object.entries(GENERIC_GUESS)) {
    for (const n of names) {
      const k = lower.indexOf(n);
      if (k !== -1 && !Object.values(map).includes(headers[k])) { map[role] = headers[k]; break; }
    }
  }
  return map;
}

// ---------- normalize orders ----------
// Output: { orders: [{id, date, platform, itemsGross, discount, shipping, tax, refund, total, lines:[{sku, product, qty, gross}]}], warnings: [] }
export function normalizeOrders(records, format, columnMap) {
  if (format === 'shopify') return normShopify(records);
  if (format === 'squarespace') return normShopify(records, 'squarespace');
  if (format === 'etsy') return normEtsy(records);
  if (format === 'etsy-orders') return normEtsyOrders(records);
  if (format === 'etsy-statement') return { orders: [], warnings: [], statement: parseEtsyStatement(records) };
  if (format === 'shopify-payouts') return { orders: [], warnings: [], payoutFees: parseShopifyPayouts(records) };
  return normGeneric(records, columnMap || {});
}

function normShopify(records, platform = 'shopify') {
  const byId = new Map();
  const warnings = [];
  let skippedCancelled = 0;
  for (const r of records) {
    const id = r['Name'] || r['Order ID'];
    if (!id) continue;
    let o = byId.get(id);
    if (!o) {
      o = { id, date: null, platform, itemsGross: 0, discount: 0, shipping: 0, tax: 0, refund: 0, total: 0, lines: [], status: '', cancelled: false, gateway: '' };
      const who = String(r['Email'] || r['Billing Name'] || '').trim().toLowerCase(); if (who) o.customer = who;
      byId.set(id, o);
    }
    // order-level fields are filled on the first row only
    if (r['Financial Status'] || r['Total'] || r['Created at']) {
      o.date = o.date || parseDate(r['Created at'] || r['Paid at']);
      o.status = (r['Financial Status'] || o.status).toLowerCase();
      if (r['Subtotal'] !== undefined && r['Subtotal'] !== '') o.subtotal = parseMoney(r['Subtotal']);
      if (r['Shipping'] !== '') o.shipping = parseMoney(r['Shipping']);
      if (r['Taxes'] !== '') o.tax = parseMoney(r['Taxes']);
      if (r['Total'] !== '') o.total = parseMoney(r['Total']);
      if (r['Discount Amount'] !== '') o.discount = Math.abs(parseMoney(r['Discount Amount']));
      const ref = r['Refunded Amount'] || r['Amount Refunded'];
      if (ref) o.refund = Math.abs(parseMoney(ref));
      if (r['Cancelled at'] || r['Canceled at']) o.cancelled = true;
      if (r['Payment Method'] || r['Payment Gateway']) o.gateway = r['Payment Method'] || r['Payment Gateway'];
      if (r['Discount Code']) o.code = r['Discount Code'].trim().toUpperCase();
    }
    const qty = parseInt(r['Lineitem quantity'], 10);
    if (qty > 0) {
      const price = parseMoney(r['Lineitem price']);
      o.lines.push({ sku: r['Lineitem sku'] || '', product: r['Lineitem name'] || '(no name)', qty, gross: price * qty, lineDiscount: Math.abs(parseMoney(r['Lineitem discount'])) });
    }
  }
  const orders = [];
  for (const o of byId.values()) {
    if (o.cancelled || o.status === 'voided') { skippedCancelled++; continue; }
    if (!o.date) continue;
    o.itemsGross = o.lines.reduce((a, l) => a + l.gross, 0);
    // Shopify's Discount Amount is the whole order's discount; line discounts are part of it.
    if (!o.total) o.total = o.itemsGross - o.discount + o.shipping + o.tax;
    orders.push(o);
  }
  if (skippedCancelled) warnings.push(`${skippedCancelled} cancelled or voided order${skippedCancelled > 1 ? 's were' : ' was'} left out.`);
  return { orders, warnings };
}

function normEtsy(records) {
  const byId = new Map();
  const warnings = [];
  const order = detectDateOrder(records.map(r => r['Sale Date']));
  for (const r of records) {
    const id = r['Order ID'] || r['Transaction ID'];
    if (!id) continue;
    let o = byId.get(id);
    if (!o) {
      o = { id, customer: String(r['Buyer'] || r['Buyer User ID'] || '').trim().toLowerCase() || undefined, date: parseDate(r['Sale Date'], order), platform: 'etsy', itemsGross: 0, discount: 0, shipping: 0, tax: 0, refund: 0, total: 0, lines: [] };
      byId.set(id, o);
    }
    const qty = parseInt(r['Quantity'], 10) || 1;
    const price = parseMoney(r['Price']);
    o.lines.push({ sku: r['SKU'] || '', product: r['Item Name'] || '(no name)', qty, gross: price * qty, lineDiscount: 0 });
    // order-level values repeat on every item row of the order: take the largest, never add
    o.shipping = Math.max(o.shipping, parseMoney(r['Order Shipping']));
    o.tax = Math.max(o.tax, parseMoney(r['Order Sales Tax']));
    o.discount = Math.max(o.discount, Math.abs(parseMoney(r['Discount Amount'])));
    o.shippingDiscount = Math.max(o.shippingDiscount || 0, Math.abs(parseMoney(r['Shipping Discount'])));
    if (r['Coupon Code']) o.code = r['Coupon Code'].trim().toUpperCase();
  }
  const orders = [];
  for (const o of byId.values()) {
    if (!o.date) continue;
    o.itemsGross = o.lines.reduce((a, l) => a + l.gross, 0);
    o.shipping = Math.max(0, o.shipping - (o.shippingDiscount || 0));
    o.total = o.itemsGross - o.discount + o.shipping + o.tax;
    orders.push(o);
  }
  if (orders.length) warnings.push('Etsy\u2019s item file doesn\u2019t include refunds. Add the Sold Orders file for the same months to count refunds and the card fees Etsy actually charged.');
  return { orders, warnings };
}

// Etsy's "Sold Orders" file has one row per order: no items, but refunds and the real card fees.
// Loaded next to the items file, it fills those in. Loaded alone, it can't give per-product numbers.
function normEtsyOrders(records) {
  const extras = new Map();
  for (const r of records) {
    const id = r['Order ID']; if (!id) continue;
    const total = parseMoney(r['Order Total']);
    const adjTotal = r['Adjusted Order Total'] ? parseMoney(r['Adjusted Order Total']) : null;
    const fee = r['Card Processing Fees'] ? Math.abs(parseMoney(r['Card Processing Fees'])) : null;
    const adjFee = r['Adjusted Card Processing Fees'] ? Math.abs(parseMoney(r['Adjusted Card Processing Fees'])) : null;
    extras.set(id, { refund: adjTotal != null && adjTotal < total ? total - adjTotal : 0, processing: adjFee ?? fee });
  }
  return { orders: [], extras, warnings: extras.size ? [] : ['No orders found in this Etsy Sold Orders file.'] };
}
// Apply Sold Orders extras (refunds, actual processing fees) to Etsy item orders. Returns new order objects.
export function applyEtsyExtras(orders, extras) {
  if (!extras || !extras.size) return orders;
  return orders.map(o => {
    const x = o.platform === 'etsy' ? extras.get(o.id) : null;
    return x ? { ...o, refund: x.refund || o.refund, actualProcessing: x.processing } : o;
  });
}
// Etsy's monthly statement CSV (from the seller's Finances pages):
// Date, Type, Title, Info, Currency, Amount, Fees & Taxes, Net. It holds what order files don't:
// what each shipping label really cost, and Etsy Ads and subscription charges.
// Order fees (transaction, processing, listing, Offsite Ads) are left alone because the
// dashboard already works those out per order.
export function parseEtsyStatement(records) {
  const order = detectDateOrder(records.map(r => r['Date']));
  const labelsByOrder = new Map(), adsByOrder = new Map(), extra = [];
  let labels = 0, labelTotal = 0, matched = 0, first = null, last = null;
  for (const r of records) {
    const type = String(r['Type'] || '').trim(), title = String(r['Title'] || ''), info = String(r['Info'] || '');
    const date = parseDate(r['Date'], order);
    if (!date) continue;
    if (!first || date < first) first = date; if (!last || date > last) last = date;
    const net = parseMoney(r['Net']), fee = parseMoney(r['Fees & Taxes']), amt = parseMoney(r['Amount']);
    const cost = net < 0 ? -net : fee < 0 ? -fee : amt < 0 ? -amt : 0; // money taken by Etsy
    const credit = net > 0 ? net : 0;                                  // e.g. a label refunded
    const what = (type + ' ' + title).toLowerCase();
    if (/sale|deposit|payment|refund|tax|vat|gst|transaction|listing/.test(type.toLowerCase()) && !/label|postage|shipping/.test(type.toLowerCase())) continue;
    if (/offsite/.test(what)) {
      // Etsy's Offsite Ads fee for one order: the real number, used in place of the estimate
      const m = (info + ' ' + title).match(/order\s*#?\s*(\d{5,})/i);
      if (m && (cost || credit)) adsByOrder.set(m[1], (adsByOrder.get(m[1]) || 0) + (cost || -credit));
      continue;
    }
    if (/label|postage|shipping/.test(what)) {
      const signed = cost || -credit;
      if (!signed) continue;
      labels++; labelTotal += signed;
      const m = (info + ' ' + title).match(/order\s*#?\s*(\d{5,})/i);
      if (m) { labelsByOrder.set(m[1], (labelsByOrder.get(m[1]) || 0) + signed); matched++; }
      else extra.push({ date, amount: signed, kind: 'labels' });
    } else if (/marketing|etsy ads|advertis/.test(what)) {
      if (cost || credit) extra.push({ date, amount: cost || -credit, kind: 'ads' });
    } else if (/subscription|etsy plus|pattern/.test(what)) {
      if (cost || credit) extra.push({ date, amount: cost || -credit, kind: 'subscription' });
    }
  }
  return { labelsByOrder, adsByOrder, extra, labels, labelTotal, matched, first, last };
}
// Shopify Payments transactions export (Finances > Payouts > export transactions):
// Type, Order, Amount, Fee, Net... The Fee column is what Shopify really charged on each order.
export function parseShopifyPayouts(records) {
  const fees = new Map();
  for (const r of records) {
    const order = String(r['Order'] || '').trim();
    if (!order || !/charge|refund|adjust/i.test(r['Type'] || '')) continue;
    const fee = Math.abs(parseMoney(r['Fee']));
    if (!fee && !/charge/i.test(r['Type'])) continue;
    fees.set(order, (fees.get(order) || 0) + (/refund/i.test(r['Type']) ? -fee : fee));
  }
  return fees;
}
export function applyShopifyPayouts(orders, fees) {
  if (!fees || !fees.size) return orders;
  const byDigits = new Map([...fees].map(([k, v]) => [k.replace(/\D/g, ''), v]));
  return orders.map(o => {
    if (o.platform !== 'shopify') return o;
    const f = fees.get(String(o.id).trim()) ?? byDigits.get(String(o.id).replace(/\D/g, ''));
    return f != null ? { ...o, actualProcessing: Math.max(0, f) } : o;
  });
}
// Put each matched label's real cost on its Etsy order.
export function applyEtsyStatement(orders, st) {
  if (!st || (!st.labelsByOrder.size && !st.adsByOrder?.size && !st.extra.length)) return orders;
  return orders.map(o => {
    if (o.platform !== 'etsy') return o;
    const id = String(o.id).replace(/\D/g, '');
    const c = st.labelsByOrder.get(id);
    // inside the statement's dates, an order with no Offsite Ads line had no Offsite Ads fee
    const covered = st.first && o.date && o.date >= st.first && o.date <= new Date(st.last.getTime() + 86400000);
    const ads = st.adsByOrder?.get(id) ?? (covered ? 0 : null);
    if (c == null && ads == null) return o;
    return { ...o, ...(c != null ? { labelCost: c } : {}), ...(ads != null ? { actualAds: ads } : {}) };
  });
}
// What-if: every item price changes by pct percent, units stay the same.
export function scalePrices(orders, pct) {
  if (!pct) return orders;
  const f = 1 + pct / 100;
  return orders.map(o => {
    const lines = o.lines.map(l => ({ ...l, gross: l.gross * f }));
    const itemsGross = o.itemsGross * f, discount = o.discount * f;
    const taxRate = (o.itemsGross - o.discount) > 0 ? o.tax / (o.itemsGross - o.discount) : 0;
    const tax = (itemsGross - discount) * taxRate;
    return { ...o, lines, itemsGross, discount, tax, total: itemsGross - discount + o.shipping + tax, refund: (o.refund || 0) * f, actualProcessing: o.actualProcessing != null ? o.actualProcessing * f : o.actualProcessing, actualAds: o.actualAds != null ? o.actualAds * f : o.actualAds };
  });
}

function normGeneric(records, map) {
  const warnings = [];
  if (!map.product && !map.sku) return { orders: [], warnings: ['Pick which column holds the product name or SKU.'] };
  if (!map.price && !map.lineTotal) return { orders: [], warnings: ['Pick which column holds the price or line total.'] };
  if (!map.date) return { orders: [], warnings: ['Pick which column holds the order date.'] };
  const byId = new Map();
  let n = 0, dead = 0;
  const statusCol = Object.keys(records[0] || {}).find(h => /^(order )?status$/i.test(h.trim()));
  const each = (col) => /^(discounts|line discount|promotional rebates|shipping credits|shipping and handling)$/i.test(col.trim()); // printed per item, so they add up
  const order = detectDateOrder(records.map(r => r[map.date]));
  if (order === 'dmy') warnings.push('Dates were read as day/month/year.');
  for (const r of records) {
    n++;
    const id = map.orderId ? r[map.orderId] : 'row' + n;
    if (!id) continue;
    if (statusCol && /cancel|void|failed|draft|trash|unpaid/i.test(r[statusCol] || '')) { dead++; continue; }
    let o = byId.get(id);
    if (!o) {
      o = { id, date: parseDate(r[map.date], order), platform: 'other', itemsGross: 0, discount: 0, shipping: 0, tax: 0, refund: 0, total: 0, lines: [] };
      byId.set(id, o);
    }
    const qty = map.qty ? (parseFloat(r[map.qty]) || 0) : 1;
    if (qty <= 0) continue;
    const gross = map.lineTotal ? parseMoney(r[map.lineTotal]) : parseMoney(r[map.price]) * qty;
    o.lines.push({ sku: map.sku ? r[map.sku] : '', product: map.product ? r[map.product] : r[map.sku], qty, gross, lineDiscount: 0 });
    if (map.shipping) { const v = parseMoney(r[map.shipping]); o.shipping = each(map.shipping) ? o.shipping + v : Math.max(o.shipping, v); }
    if (map.tax) o.tax = Math.max(o.tax, parseMoney(r[map.tax]));
    if (map.discount) { const v = Math.abs(parseMoney(r[map.discount])); o.discount = each(map.discount) ? o.discount + v : Math.max(o.discount, v); }
    if (map.refund) o.refund = Math.max(o.refund, Math.abs(parseMoney(r[map.refund])));
  }
  const orders = [];
  let noDate = 0;
  for (const o of byId.values()) {
    if (!o.date) { noDate++; continue; }
    o.itemsGross = o.lines.reduce((a, l) => a + l.gross, 0);
    o.total = o.itemsGross - o.discount + o.shipping + o.tax;
    orders.push(o);
  }
  if (dead) warnings.push(`${dead} cancelled, failed or unpaid row${dead > 1 ? 's were' : ' was'} left out.`);
  if (noDate) warnings.push(`${noDate} order${noDate > 1 ? 's' : ''} had a date the tool couldn\u2019t read and ${noDate > 1 ? 'were' : 'was'} left out.`);
  return { orders, warnings };
}

// ---------- costs ----------
// costs file: sku, product, unit_cost, stock, lead_time_days, ship_cost (optional per unit)
const COST_GUESS = {
  sku: ['sku', 'variant sku', 'item sku'],
  product: ['product', 'name', 'product name', 'title', 'item'],
  unitCost: ['unit_cost', 'unit cost', 'cost', 'cost per item', 'cogs', 'cost per unit'],
  stock: ['stock', 'on hand', 'on_hand', 'inventory', 'variant inventory qty', 'quantity', 'available', 'in stock'],
  leadDays: ['lead_time_days', 'lead time days', 'lead time', 'lead_time', 'lead days'],
  shipCost: ['ship_cost', 'shipping cost', 'ship cost', 'shipping cost per unit'],
};
// Shopify's product export: one row per variant, Title only on the first row of each product.
export function isCostFile(headers) {
  const l = headers.map(h => h.toLowerCase().trim());
  if (l.includes('unit_cost') || l.includes('cost per item') || l.includes('unit cost')) return true;
  if (l.includes('cost') && !l.some(h => h.includes('quantity') || h === 'qty' || h.includes('lineitem'))) return true;
  return false;
}
export function parseCosts(records, headers) {
  const lower = headers.map(h => h.toLowerCase().trim());
  if (lower.includes('handle') && lower.includes('variant sku')) {
    const H = (n) => headers[lower.indexOf(n)];
    let title = '', handle = '';
    records = records.map(r => {
      if (r[H('handle')] !== handle) { handle = r[H('handle')]; title = r[H('title')] || title; }
      else if (r[H('title')]) title = r[H('title')];
      const opts = ['option1 value', 'option2 value', 'option3 value'].filter(o => lower.includes(o)).map(o => r[H(o)]).filter(v => v && v !== 'Default Title');
      return { ...r, [H('title')]: title + (opts.length ? ' – ' + opts.join(' / ') : '') };
    }).filter(r => r[H('variant sku')] || r[H('cost per item')]);
  }
  const col = {};
  for (const [role, names] of Object.entries(COST_GUESS)) {
    for (const nm of names) { const k = lower.indexOf(nm); if (k !== -1) { col[role] = headers[k]; break; } }
  }
  const out = [];
  for (const r of records) {
    const sku = col.sku ? r[col.sku] : '';
    const product = col.product ? r[col.product] : '';
    if (!sku && !product) continue;
    out.push({
      sku, product,
      unitCost: col.unitCost && r[col.unitCost] !== '' ? parseMoney(r[col.unitCost]) : null,
      stock: col.stock && r[col.stock] !== '' ? parseFloat(r[col.stock]) : null,
      leadDays: col.leadDays && r[col.leadDays] !== '' ? parseFloat(r[col.leadDays]) : null,
      shipCost: col.shipCost && r[col.shipCost] !== '' ? parseMoney(r[col.shipCost]) : null,
    });
  }
  return out;
}

export function productKey(line) {
  return line.sku ? 'sku:' + line.sku.trim().toLowerCase() : 'name:' + normName(line.product);
}

export function buildCostIndex(costs) {
  const idx = new Map();
  for (const c of costs) {
    if (c.sku) idx.set('sku:' + c.sku.trim().toLowerCase(), c);
    if (c.product) { const k = 'name:' + normName(c.product); if (!idx.has(k)) idx.set(k, c); }
  }
  return idx;
}
export function findCost(idx, line) {
  if (line.sku) { const c = idx.get('sku:' + line.sku.trim().toLowerCase()); if (c) return c; }
  return idx.get('name:' + normName(line.product)) || null;
}

// ---------- fees ----------
export const FEE_PRESETS = {
  'shopify-basic': { label: 'Shopify Basic (Shopify Payments)', pct: 2.9, fixed: 0.30, extraPct: 0, basis: 'total' },
  'shopify-grow': { label: 'Shopify Grow (Shopify Payments)', pct: 2.7, fixed: 0.30, extraPct: 0, basis: 'total' },
  'shopify-advanced': { label: 'Shopify Advanced (Shopify Payments)', pct: 2.5, fixed: 0.30, extraPct: 0, basis: 'total' },
  'shopify-plus': { label: 'Shopify Plus (Shopify Payments)', pct: 2.25, fixed: 0.30, extraPct: 0, basis: 'total' },
  'shopify-basic-3p': { label: 'Shopify Basic, outside payment provider (+2%)', pct: 2.9, fixed: 0.30, extraPct: 2, basis: 'total' },
  'etsy-us': { label: 'Etsy (US seller)', transactionPct: 6.5, pct: 3, fixed: 0.25, listingFee: 0.20, basis: 'etsy' },
  custom: { label: 'Custom', pct: 3, fixed: 0.30, extraPct: 0, basis: 'total' },
};

// Fee for one order, given settings {preset, pct, fixed, extraPct, transactionPct, listingFee, offsiteAdsPct, offsiteAdsShare}
export function orderFees(o, s) {
  const net = Math.max(0, o.itemsGross - o.discount);
  if (s.basis === 'etsy') {
    const units = o.lines.reduce((a, l) => a + l.qty, 0);
    const transaction = (s.transactionPct / 100) * (net + o.shipping);
    const processing = o.actualProcessing != null && s.useActualFees !== false ? o.actualProcessing : (s.pct / 100) * o.total + s.fixed;
    const listing = (s.listingFee || 0) * units;
    const ads = o.actualAds != null ? o.actualAds : ((s.offsiteAdsShare || 0) / 100) * Math.min(((s.offsiteAdsPct || 15) / 100) * (net + o.shipping), 100);
    return { transaction, processing, listing, ads, total: transaction + processing + listing + ads };
  }
  const processing = o.actualProcessing != null && s.useActualFees !== false ? o.actualProcessing : (s.pct / 100) * o.total + s.fixed;
  const transaction = ((s.extraPct || 0) / 100) * o.total;
  return { transaction, processing, listing: 0, ads: 0, total: transaction + processing };
}

// ---------- analysis ----------
// settings: fee settings + {shipCostPerOrder, packagingPerOrder, monthlyFixed, from, to, velocityDays, safetyDays, coverDays}
export function analyze(orders, costs, settings) {
  const idx = buildCostIndex(costs);
  const from = settings.from ? settings.from.getTime() : -Infinity;
  const to = settings.to ? settings.to.getTime() : Infinity;
  const inRange = orders.filter(o => o.date.getTime() >= from && o.date.getTime() <= to);
  const products = new Map();
  const months = new Map();
  const totals = { orders: 0, units: 0, gross: 0, discounts: 0, refunds: 0, shippingCharged: 0, tax: 0, fees: 0, feeParts: { transaction: 0, processing: 0, listing: 0, ads: 0 }, cogs: 0, shipCost: 0, packaging: 0, profit: 0, revenue: 0 };
  const missingCost = new Map();
  const codes = new Map();

  for (const o of inRange) {
    const fees = orderFees(o, settings.feeByPlatform?.[o.platform] || settings);
    const net = o.itemsGross - o.discount;
    const units = o.lines.reduce((a, l) => a + l.qty, 0);
    // label cost: a per-unit ship cost from the costs table wins for that line; the flat
    // per-order cost covers whatever lines have none
    const lineCost = o.lines.map(l => findCost(idx, l));
    // an Etsy statement's real label cost for this order beats both estimates
    const actualLabel = o.labelCost != null;
    const overrides = o.lines.map((l, k) => (!actualLabel && lineCost[k] && lineCost[k].shipCost != null) ? lineCost[k].shipCost * l.qty : null);
    const anyFlat = overrides.some(v => v == null);
    const flatShip = actualLabel ? o.labelCost : anyFlat ? (settings.shipCostPerOrder || 0) : 0;
    const shipCost = overrides.reduce((a, v) => a + (v || 0), 0) + flatShip;
    // how order-level money is split across lines: by item value (default) or by units
    const byUnits = settings.allocation === 'units';
    const weightOf = (l) => byUnits ? l.qty : l.gross;
    const wTotal = o.lines.reduce((a, l) => a + weightOf(l), 0);
    const wFlat = o.lines.reduce((a, l, k) => a + (overrides[k] == null ? weightOf(l) : 0), 0);
    const packaging = settings.packagingPerOrder || 0;
    const refund = Math.min(o.refund || 0, o.total || Infinity);

    totals.orders++; totals.units += units; totals.gross += o.itemsGross; totals.discounts += o.discount;
    totals.shippingCharged += o.shipping; totals.tax += o.tax; totals.refunds += refund; totals.fees += fees.total;
    for (const k of Object.keys(totals.feeParts)) totals.feeParts[k] += fees[k];
    totals.shipCost += shipCost; totals.packaging += packaging;

    const mk = monthKey(o.date);
    let m = months.get(mk);
    if (!m) { m = { month: mk, orders: 0, units: 0, revenue: 0, refunds: 0, profit: 0, fees: 0, cogs: 0, shipCost: 0, packaging: 0 }; months.set(mk, m); }
    m.orders++;

    let orderProfit = 0, orderRevenue = 0;
    o.lines.forEach((l, li) => {
      const share = wTotal > 0 ? weightOf(l) / wTotal : 1 / o.lines.length;
      const valueShare = o.itemsGross > 0 ? l.gross / o.itemsGross : 1 / o.lines.length;
      const lineNet = l.gross - o.discount * valueShare;
      const shipIn = o.shipping * share;
      // refunds include tax; take the line's share of the refund, minus its tax part
      const refundExTax = o.total > 0 ? refund * ((lineNet + shipIn) / o.total) : 0;
      const feeShare = fees.total * share;
      const shipShare = overrides[li] != null ? overrides[li] : (wFlat > 0 ? flatShip * weightOf(l) / wFlat : 0);
      const packShare = packaging * share;
      const c = lineCost[li];
      const unitCost = c && c.unitCost != null ? c.unitCost : null;
      const cogs = unitCost != null ? unitCost * l.qty : 0;
      const key = c ? (c.sku ? 'sku:' + c.sku.trim().toLowerCase() : 'name:' + normName(c.product)) : productKey(l);
      if (unitCost == null) missingCost.set(key, { sku: l.sku, product: l.product });
      let p = products.get(key);
      if (!p) {
        p = { key, sku: (c && c.sku) || l.sku, product: (c && c.product) || l.product, units: 0, orders: 0, gross: 0, discounts: 0, revenue: 0, shippingCharged: 0, refunds: 0, fees: 0, cogs: 0, shipCost: 0, packaging: 0, profit: 0, hasCost: unitCost != null, unitCost, stock: c ? c.stock : null, leadDays: c ? c.leadDays : null, sales: [] };
        products.set(key, p);
      }
      const revenue = lineNet + shipIn - refundExTax;
      const profit = revenue - feeShare - cogs - shipShare - packShare;
      p.units += l.qty; p.orders++; p.gross += l.gross; p.discounts += o.discount * valueShare; p.shippingCharged += shipIn;
      p.refunds += refundExTax; p.revenue += revenue; p.fees += feeShare; p.cogs += cogs; p.shipCost += shipShare; p.packaging += packShare; p.profit += profit;
      p.sales.push([o.date.getTime(), l.qty]);
      totals.cogs += cogs; totals.revenue += revenue; totals.profit += profit; orderProfit += profit; orderRevenue += revenue;
      m.revenue += revenue; m.profit += profit; m.fees += feeShare; m.cogs += cogs; m.shipCost += shipShare; m.packaging += packShare; m.refunds += refundExTax; m.units += l.qty;
    });
    const ck = o.code || (o.discount > 0 ? '(other discount)' : '');
    const c = codes.get(ck || '(no code)') || { code: ck || '(no code)', orders: 0, discount: 0, revenue: 0, profit: 0 };
    c.orders++; c.discount += o.discount; c.revenue += orderRevenue; c.profit += orderProfit;
    codes.set(c.code, c);
  }
  const productList = [...products.values()].map(p => ({
    ...p,
    margin: p.revenue > 0 ? p.profit / p.revenue : null,
    profitPerUnit: p.units ? p.profit / p.units : null,
    feeRate: p.revenue > 0 ? p.fees / p.revenue : null,
  }));
  productList.sort((a, b) => b.profit - a.profit);
  const monthList = [...months.values()].sort((a, b) => a.month < b.month ? -1 : 1);
  const span = inRange.length ? spanMonths(inRange) : 0;
  const monthlyFixed = settings.monthlyFixed || 0;
  const fixedTotal = monthlyFixed * span;
  // shop-level costs from an Etsy statement (ads, subscription, labels not tied to an order)
  const extraParts = { ads: 0, subscription: 0, labels: 0 };
  const extraByMonth = new Map();
  for (const e of settings.extraCosts || []) {
    const t = e.date.getTime();
    if (t < from || t > to) continue;
    extraParts[e.kind] = (extraParts[e.kind] || 0) + e.amount;
    const mk = monthKey(e.date); extraByMonth.set(mk, (extraByMonth.get(mk) || 0) + e.amount);
  }
  const extraTotal = Object.values(extraParts).reduce((a, b) => a + b, 0);
  for (const m of monthList) { m.shopCosts = monthlyFixed + (extraByMonth.get(m.month) || 0); m.profitAfterFixed = m.profit - m.shopCosts; }
  totals.margin = totals.revenue > 0 ? totals.profit / totals.revenue : null;
  totals.fixed = fixedTotal;
  totals.extra = extraTotal; totals.extraParts = extraParts;
  totals.profitAfterFixed = totals.profit - fixedTotal - extraTotal;
  // repeat buyers, from the email or buyer name in the file (only counted, never shown)
  const byCustomer = new Map();
  for (const o of inRange) if (o.customer) byCustomer.set(o.customer, (byCustomer.get(o.customer) || 0) + 1);
  if (byCustomer.size) {
    totals.customers = byCustomer.size;
    totals.repeatCustomers = [...byCustomer.values()].filter(n => n > 1).length;
    totals.repeatOrders = [...byCustomer.values()].filter(n => n > 1).reduce((a, n) => a + n, 0);
  }
  totals.aov = totals.orders ? (totals.gross - totals.discounts + totals.shippingCharged) / totals.orders : 0;
  return {
    totals, products: productList, months: monthList,
    missingCost: [...missingCost.values()],
    codes: [...codes.values()].map(c => ({ ...c, aov: c.orders ? c.revenue / c.orders : 0, profitPerOrder: c.orders ? c.profit / c.orders : 0 })).sort((a, b) => (a.code === '(no code)') - (b.code === '(no code)') || b.orders - a.orders),
    reorder: reorderPlan(productList, orders, settings),
    range: inRange.length ? { from: new Date(minOf(inRange, o => o.date.getTime())), to: new Date(maxOf(inRange, o => o.date.getTime())) } : null,
    months_span: span,
  };
}

function spanMonths(orders) {
  const ks = new Set(orders.map(o => monthKey(o.date)));
  return ks.size;
}

// Reorder alerts use the most recent sales in the whole file, not the chosen date range,
// so a historical filter never hides a stock problem today.
export function reorderPlan(products, allOrders, settings) {
  const velocityDays = settings.velocityDays || 30;
  const safety = settings.safetyDays ?? 7;
  const cover = settings.coverDays || 30;
  const end = allOrders.length ? maxOf(allOrders, o => o.date.getTime()) : Date.now();
  const start = end - (velocityDays - 1) * DAY;
  const unitsRecent = new Map();
  const idx = buildCostIndex(settings.costs || []);
  for (const o of allOrders) {
    if (o.date.getTime() < start) continue;
    for (const l of o.lines) {
      const c = findCost(idx, l);
      const key = c ? (c.sku ? 'sku:' + c.sku.trim().toLowerCase() : 'name:' + normName(c.product)) : productKey(l);
      unitsRecent.set(key, (unitsRecent.get(key) || 0) + l.qty);
    }
  }
  const out = [];
  const seen = new Set();
  const consider = [...products];
  // products with stock in the costs file but no sales at all in range still deserve a row
  for (const c of settings.costs || []) {
    const key = c.sku ? 'sku:' + c.sku.trim().toLowerCase() : 'name:' + normName(c.product);
    if (!products.some(p => p.key === key)) consider.push({ key, sku: c.sku, product: c.product, stock: c.stock, leadDays: c.leadDays });
  }
  for (const p of consider) {
    if (seen.has(p.key)) continue; seen.add(p.key);
    if (p.stock == null) continue;
    const recent = unitsRecent.get(p.key) || 0;
    const perDay = recent / velocityDays;
    const lead = p.leadDays ?? settings.defaultLeadDays ?? 14;
    const reorderPoint = perDay * (lead + safety);
    const daysLeft = perDay > 0 ? p.stock / perDay : Infinity;
    let status;
    if (perDay === 0) status = p.stock <= 0 ? 'out' : 'idle';
    else if (p.stock <= 0) status = 'out';
    else if (p.stock <= reorderPoint) status = 'now';
    else if (daysLeft <= lead + safety + 14) status = 'soon';
    else status = 'ok';
    const suggested = perDay > 0 ? Math.max(0, Math.ceil(perDay * (lead + safety + cover) - Math.max(0, p.stock))) : 0;
    out.push({ key: p.key, sku: p.sku, product: p.product, stock: p.stock, perDay, perWeek: perDay * 7, daysLeft, leadDays: lead, reorderPoint, status, suggested,
      runOutDate: isFinite(daysLeft) ? new Date(end + Math.floor(daysLeft) * DAY) : null });
  }
  const rank = { out: 0, now: 1, soon: 2, ok: 3, idle: 4 };
  out.sort((a, b) => rank[a.status] - rank[b.status] || a.daysLeft - b.daysLeft);
  return { asOf: new Date(end), velocityDays, rows: out };
}
