// node --test projects/seller-profit-dashboard/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../app/core.js';

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test('CSV parser handles quotes, commas, newlines in fields, BOM and CRLF', () => {
  const rows = C.parseCSV('\ufeffa,b,c\r\n"x, y","he said ""hi""","line1\nline2"\r\n1,2,3\r\n');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['x, y', 'he said "hi"', 'line1\nline2'], ['1', '2', '3']]);
});
test('semicolon files are detected', () => {
  assert.deepEqual(C.parseCSV('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']]);
});
test('money parsing', () => {
  assert.equal(C.parseMoney('$1,234.50'), 1234.5);
  assert.equal(C.parseMoney('(12.00)'), -12);
  assert.equal(C.parseMoney('1.234,56'), 1234.56);
  assert.equal(C.parseMoney('12,50'), 12.5);
  assert.equal(C.parseMoney(''), 0);
});
test('date parsing', () => {
  for (const s of ['2026-03-14 10:22:01 -0700', '03/14/26', '3/14/2026', 'Mar 14, 2026', '14 March 2026']) assert.equal(C.ymd(C.parseDate(s)), '2026-03-14', s);
  assert.equal(C.parseDate('02/30/26'), null);
});
test('format detection', () => {
  assert.equal(C.detectOrderFormat(['Name', 'Lineitem quantity', 'Lineitem price']), 'shopify');
  assert.equal(C.detectOrderFormat(['Sale Date', 'Item Name', 'Quantity', 'Price', 'Order ID']), 'etsy');
  assert.equal(C.detectOrderFormat(['Sale Date', 'Order ID', 'Number of Items']), 'etsy-orders');
  assert.equal(C.detectOrderFormat(['date', 'sku', 'qty']), 'generic');
});

const shopifyCSV = `Name,Financial Status,Created at,Subtotal,Shipping,Taxes,Total,Discount Amount,Lineitem quantity,Lineitem name,Lineitem price,Lineitem sku,Cancelled at,Refunded Amount
#1,paid,2026-01-05 10:00:00 -0800,90.00,10.00,0.00,100.00,10.00,2,Mug,30.00,MUG,,
#1,,,,,,,,1,Bowl,40.00,BWL,,
#2,voided,2026-01-06 10:00:00 -0800,20.00,0,0,20.00,0,1,Mug,20.00,MUG,2026-01-06,
#3,refunded,2026-01-07 10:00:00 -0800,30.00,0,0,30.00,0,1,Mug,30.00,MUG,,30.00
`;
test('Shopify: multi-line orders, cancelled orders left out, one fee per order', () => {
  const { headers, records } = C.toObjects(C.parseCSV(shopifyCSV));
  const { orders, warnings } = C.normalizeOrders(records, 'shopify');
  assert.equal(orders.length, 2);
  assert.match(warnings[0], /1 cancelled/);
  const o1 = orders.find(o => o.id === '#1');
  assert.equal(o1.lines.length, 2); assert.equal(o1.itemsGross, 100); assert.equal(o1.discount, 10); assert.equal(o1.total, 100);
  const fee = C.orderFees(o1, C.FEE_PRESETS['shopify-basic']);
  near(fee.total, 0.029 * 100 + 0.30);
});
test('Shopify: profit per product adds up to the order', () => {
  const { records } = C.toObjects(C.parseCSV(shopifyCSV));
  const { orders } = C.normalizeOrders(records, 'shopify');
  const costs = [{ sku: 'MUG', product: 'Mug', unitCost: 10 }, { sku: 'BWL', product: 'Bowl', unitCost: 15 }];
  const r = C.analyze(orders.filter(o => o.id === '#1'), costs, { ...C.FEE_PRESETS['shopify-basic'], shipCostPerOrder: 8, packagingPerOrder: 1 });
  // revenue = 100 items - 10 discount + 10 shipping charged = 100
  near(r.totals.revenue, 100);
  const expected = 100 - 3.20 - (2 * 10 + 15) - 8 - 1;
  near(r.totals.profit, expected);
  near(r.products.reduce((a, p) => a + p.profit, 0), expected);
  const mug = r.products.find(p => p.sku === 'MUG');
  // mug is 60 of 100 item value: gets 60% of discount, shipping, fees, label and packaging
  near(mug.revenue, 60 - 6 + 6);
  near(mug.profit, 60 - 6 + 6 - 3.2 * 0.6 - 20 - 8 * 0.6 - 0.6);
});
test('Shopify: full refund cancels the revenue', () => {
  const { records } = C.toObjects(C.parseCSV(shopifyCSV));
  const { orders } = C.normalizeOrders(records, 'shopify');
  const r = C.analyze(orders.filter(o => o.id === '#3'), [{ sku: 'MUG', unitCost: 10 }], { ...C.FEE_PRESETS['shopify-basic'] });
  near(r.totals.revenue, 0);
  near(r.totals.refunds, 30);
});
test('allocation by units splits order costs evenly per unit', () => {
  const o = { id: 'x', date: new Date(Date.UTC(2026, 0, 1)), itemsGross: 100, discount: 0, shipping: 0, tax: 0, refund: 0, total: 100, lines: [{ sku: 'A', product: 'A', qty: 1, gross: 90 }, { sku: 'B', product: 'B', qty: 1, gross: 10 }] };
  const r = C.analyze([o], [], { pct: 0, fixed: 0, basis: 'total', shipCostPerOrder: 10, allocation: 'units' });
  near(r.products.find(p => p.sku === 'B').shipCost, 5);
  const r2 = C.analyze([o], [], { pct: 0, fixed: 0, basis: 'total', shipCostPerOrder: 10 });
  near(r2.products.find(p => p.sku === 'B').shipCost, 1);
});
test('per-unit ship cost overrides the flat label cost for that line only', () => {
  const o = { id: 'x', date: new Date(Date.UTC(2026, 0, 1)), itemsGross: 100, discount: 0, shipping: 0, tax: 0, refund: 0, total: 100, lines: [{ sku: 'A', product: 'A', qty: 2, gross: 80 }, { sku: 'B', product: 'B', qty: 1, gross: 20 }] };
  const r = C.analyze([o], [{ sku: 'A', unitCost: 1, shipCost: 7 }], { pct: 0, fixed: 0, basis: 'total', shipCostPerOrder: 5 });
  near(r.products.find(p => p.sku === 'A').shipCost, 14);
  near(r.products.find(p => p.sku === 'B').shipCost, 5);
  near(r.totals.shipCost, 19);
});

const etsyCSV = `Sale Date,Item Name,Quantity,Price,Discount Amount,Shipping Discount,Order Shipping,Order Sales Tax,Order ID,SKU
01/10/26,Candle,2,10.00,2.00,0.00,5.00,1.84,111,CND
01/10/26,Matches,1,4.00,2.00,0.00,5.00,1.84,111,MAT
`;
test('Etsy: order-level values on every row are counted once; fee formula', () => {
  const { records } = C.toObjects(C.parseCSV(etsyCSV));
  const { orders } = C.normalizeOrders(records, 'etsy');
  assert.equal(orders.length, 1);
  const o = orders[0];
  assert.equal(o.itemsGross, 24); assert.equal(o.shipping, 5); assert.equal(o.discount, 2); near(o.total, 24 - 2 + 5 + 1.84);
  const f = C.orderFees(o, C.FEE_PRESETS['etsy-us']);
  near(f.transaction, 0.065 * (22 + 5));
  near(f.processing, 0.03 * (28.84) + 0.25);
  near(f.listing, 0.20 * 3);
});
test('Etsy Offsite Ads fee is capped at $100 per order', () => {
  const o = { itemsGross: 2000, discount: 0, shipping: 0, tax: 0, total: 2000, lines: [{ qty: 1, gross: 2000 }] };
  const f = C.orderFees(o, { ...C.FEE_PRESETS['etsy-us'], offsiteAdsShare: 100, offsiteAdsPct: 15 });
  near(f.ads, 100);
});
test('generic files need a mapping and then work', () => {
  const { headers, records } = C.toObjects(C.parseCSV('Order Date,Order #,Item,Qty,Unit Price\n2026-02-01,A1,Soap,3,5\n2026-02-01,A1,Towel,1,12\n'));
  const map = C.guessColumns(headers);
  assert.equal(map.date, 'Order Date'); assert.equal(map.qty, 'Qty'); assert.equal(map.price, 'Unit Price'); assert.equal(map.product, 'Item');
  const { orders } = C.normalizeOrders(records, 'generic', map);
  assert.equal(orders.length, 1); assert.equal(orders[0].itemsGross, 27);
});
test('costs match by SKU first, then by product name', () => {
  const idx = C.buildCostIndex([{ sku: 'X-1', product: 'Thing', unitCost: 2 }, { sku: '', product: 'Other Thing!', unitCost: 3 }]);
  assert.equal(C.findCost(idx, { sku: 'x-1', product: 'nope' }).unitCost, 2);
  assert.equal(C.findCost(idx, { sku: '', product: 'other thing' }).unitCost, 3);
  assert.equal(C.findCost(idx, { sku: 'Z', product: 'zzz' }), null);
});
test('reorder: velocity, reorder point and suggested quantity', () => {
  const day = (d) => new Date(Date.UTC(2026, 0, d));
  const orders = [];
  for (let d = 1; d <= 30; d++) orders.push({ id: 'o' + d, date: day(d), itemsGross: 10, discount: 0, shipping: 0, tax: 0, refund: 0, total: 10, lines: [{ sku: 'A', product: 'A', qty: 2, gross: 10 }] });
  const costs = [{ sku: 'A', product: 'A', unitCost: 1, stock: 30, leadDays: 10 }];
  const r = C.analyze(orders, costs, { pct: 0, fixed: 0, basis: 'total', costs, velocityDays: 30, safetyDays: 5, coverDays: 30 });
  const row = r.reorder.rows[0];
  near(row.perDay, 2); near(row.daysLeft, 15); assert.equal(row.status, 'now'); // 30 <= 2*(10+5)
  assert.equal(row.suggested, 2 * (10 + 5 + 30) - 30);
});
test('reorder: products in the cost table with stock but no sales show as idle', () => {
  const orders = [{ id: 'o', date: new Date(Date.UTC(2026, 0, 1)), itemsGross: 1, discount: 0, shipping: 0, tax: 0, refund: 0, total: 1, lines: [{ sku: 'A', product: 'A', qty: 1, gross: 1 }] }];
  const costs = [{ sku: 'B', product: 'B', unitCost: 1, stock: 5 }];
  const r = C.analyze(orders, costs, { pct: 0, fixed: 0, basis: 'total', costs });
  assert.equal(r.reorder.rows.find(x => x.sku === 'B').status, 'idle');
});
test('sample files load and every product but one has a cost', () => {
  const s = C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/shopify-orders-sample.csv', import.meta.url), 'utf8')));
  const c = C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/product-costs-sample.csv', import.meta.url), 'utf8')));
  const { orders } = C.normalizeOrders(s.records, C.detectOrderFormat(s.headers));
  const costs = C.parseCosts(c.records, c.headers);
  const r = C.analyze(orders, costs, { ...C.FEE_PRESETS['shopify-basic'], shipCostPerOrder: 5.25, costs });
  assert.ok(orders.length > 1000);
  assert.equal(r.missingCost.length, 1);
  near(r.products.reduce((a, p) => a + p.profit, 0), r.totals.profit, 0.05);
  near(r.months.reduce((a, m) => a + m.revenue, 0), r.totals.revenue, 0.05);
});
test('CSV round trip', () => {
  const rows = [['a', 'b,c', 'd"e'], ['1', '', 'x\ny']];
  assert.deepEqual(C.parseCSV(C.toCSV(rows)), rows.map(r => r.map(v => v)).map(r => r).filter(r => r.some(c => c !== '')));
});
test('Etsy Sold Orders file adds refunds and the actual card fee', () => {
  const items = C.toObjects(C.parseCSV(etsyCSV));
  const { orders } = C.normalizeOrders(items.records, 'etsy');
  const so = C.toObjects(C.parseCSV('Sale Date,Order ID,Number of Items,Order Total,Card Processing Fees,Adjusted Order Total,Adjusted Card Processing Fees\n01/10/26,111,3,28.84,-1.12,18.04,-0.80\n'));
  const r = C.normalizeOrders(so.records, 'etsy-orders');
  assert.equal(C.detectOrderFormat(so.headers), 'etsy-orders');
  assert.equal(r.orders.length, 0); assert.equal(r.extras.size, 1);
  const merged = C.applyEtsyExtras(orders, r.extras);
  near(merged[0].refund, 10.80); near(merged[0].actualProcessing, 0.80);
  near(C.orderFees(merged[0], C.FEE_PRESETS['etsy-us']).processing, 0.80);
});
test('price what-if scales item prices and keeps units', () => {
  const o = { id: 'x', date: new Date(Date.UTC(2026, 0, 1)), itemsGross: 100, discount: 10, shipping: 5, tax: 9, refund: 0, total: 104, lines: [{ sku: 'A', product: 'A', qty: 2, gross: 100 }] };
  const [s] = C.scalePrices([o], 10);
  near(s.itemsGross, 110); near(s.discount, 11); near(s.tax, 9.9); near(s.total, 110 - 11 + 5 + 9.9); assert.equal(s.lines[0].qty, 2);
  assert.equal(C.scalePrices([o], 0)[0], o);
});

test('Shopify product export works as a costs file, variants named and stock read', () => {
  const csv = 'Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Inventory Qty,Cost per item\nmug,Speckled mug,Color,Blue,MUG-B,12,11.50\nmug,,Color,White,MUG-W,0,11.25\nplate,Dessert plate,Title,Default Title,PLT,40,8.40\n';
  const { headers, records } = C.toObjects(C.parseCSV(csv));
  assert.ok(C.isCostFile(headers));
  const costs = C.parseCosts(records, headers);
  assert.equal(costs.length, 3);
  assert.deepEqual(costs.map(c => [c.sku, c.product, c.unitCost, c.stock]), [['MUG-B', 'Speckled mug – Blue', 11.5, 12], ['MUG-W', 'Speckled mug – White', 11.25, 0], ['PLT', 'Dessert plate', 8.4, 40]]);
  assert.ok(!C.isCostFile(['Name', 'Lineitem quantity', 'Lineitem price']));
});
test('very large files: 150,000 orders analyze without a stack overflow', () => {
  const orders = [];
  for (let i = 0; i < 150000; i++) orders.push({ id: 'o' + i, platform: 'shopify', date: new Date(Date.UTC(2026, 0, 1) + (i % 360) * 86400000), itemsGross: 10, discount: 0, shipping: 0, tax: 0, refund: 0, total: 10, lines: [{ sku: 'A', product: 'A', qty: 1, gross: 10 }] });
  const r = C.analyze(orders, [{ sku: 'A', unitCost: 2, stock: 100 }], { ...C.FEE_PRESETS['shopify-basic'], costs: [{ sku: 'A', unitCost: 2, stock: 100 }] });
  assert.equal(r.totals.orders, 150000);
  assert.equal(r.reorder.rows[0].status, 'now');
});
test('discount codes are totalled with their orders and profit', () => {
  const day = new Date(Date.UTC(2026, 0, 2));
  const mk = (id, code, disc) => ({ id, platform: 'shopify', date: day, code, itemsGross: 100, discount: disc, shipping: 0, tax: 0, refund: 0, total: 100 - disc, lines: [{ sku: 'A', product: 'A', qty: 1, gross: 100 }] });
  const r = C.analyze([mk('1', 'SAVE10', 10), mk('2', 'SAVE10', 10), mk('3', undefined, 0)], [{ sku: 'A', unitCost: 40 }], { pct: 0, fixed: 0, basis: 'total' });
  const save = r.codes.find(c => c.code === 'SAVE10'), none = r.codes.find(c => c.code === '(no code)');
  assert.equal(save.orders, 2); near(save.discount, 20); near(save.profitPerOrder, 50); near(none.profitPerOrder, 60);
  assert.equal(r.codes[r.codes.length - 1].code, '(no code)');
});

test('Squarespace orders export (Shopify-like Lineitem columns, Order ID) is read', () => {
  const csv = 'Order ID,Financial Status,Created at,Subtotal,Shipping,Taxes,Total,Discount Amount,Amount Refunded,Canceled at,Lineitem quantity,Lineitem name,Lineitem price,Lineitem sku\n1001,PAID,2026-03-01 10:00,40.00,5.00,0,45.00,0,,,2,Soap,20.00,SOAP\n1002,PAID,2026-03-02 10:00,20.00,5.00,0,25.00,0,,2026-03-02,1,Soap,20.00,SOAP\n';
  const { headers, records } = C.toObjects(C.parseCSV(csv));
  assert.equal(C.detectOrderFormat(headers), 'squarespace');
  const { orders } = C.normalizeOrders(records, 'squarespace');
  assert.equal(orders.length, 1); assert.equal(orders[0].platform, 'squarespace'); assert.equal(orders[0].itemsGross, 40);
});
test('money with a typographic minus or non-breaking spaces', () => {
  assert.equal(C.parseMoney('\u221212.50'), -12.5);
  assert.equal(C.parseMoney('1\u00a0234,56'), 1234.56);
  assert.equal(C.parseMoney('$ 1,200.00'), 1200);
});

test('day-first dates are recognised per file', () => {
  assert.equal(C.detectDateOrder(['03/04/2026', '13/04/2026', '01/05/2026']), 'dmy');
  assert.equal(C.detectDateOrder(['03/04/2026', '04/13/2026']), 'mdy');
  assert.equal(C.detectDateOrder(['03.04.2026', '05.04.2026']), 'dmy');
  assert.equal(C.detectDateOrder(['03/04/2026', '2026-05-01']), 'mdy');
  assert.equal(C.ymd(C.parseDate('03/04/2026', 'dmy')), '2026-04-03');
  assert.equal(C.ymd(C.parseDate('03/04/2026')), '2026-03-04');
  assert.equal(C.parseDate('13/04/2026'), null);
});

test('a cost sheet saved from Excel is read, skipping its title line', async () => {
  const { readXlsx } = await import('../app/xlsx.js');
  const x = await readXlsx(new Uint8Array(readFileSync(new URL('./fixtures/made-up-costs.xlsx', import.meta.url))));
  let i = 0; while (i < x.rows.length - 1 && x.rows[i].filter(v => v !== '').length < 2) i++;
  const t = C.toObjects(C.parseCSV(C.toCSV(x.rows.slice(i))));
  assert.ok(C.isCostFile(t.headers));
  const costs = C.parseCosts(t.records, t.headers);
  const list = costs.items || costs;
  assert.ok(JSON.stringify(list).includes('4.1'));
});

test('Etsy statement: real label costs go on their orders, Etsy Ads come off profit', () => {
  const read = (f) => C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/' + f, import.meta.url), 'utf8')));
  const items = read('etsy-sold-order-items-sample.csv'), st = read('etsy-statement-sample.csv');
  assert.equal(C.detectOrderFormat(st.headers), 'etsy-statement');
  const s = C.normalizeOrders(st.records, 'etsy-statement').statement;
  assert.ok(s.labels > 800 && s.matched === s.labels);
  assert.ok(s.extra.every(e => e.kind === 'ads') && s.extra.length >= 12);
  const base = C.normalizeOrders(items.records, 'etsy').orders;
  const orders = C.applyEtsyStatement(base, s);
  assert.equal(orders.filter(o => o.labelCost != null).length, base.length);
  const settings = { ...C.FEE_PRESETS['etsy-us'], shipCostPerOrder: 5, packagingPerOrder: 0, monthlyFixed: 0, allocation: 'value', velocityDays: 30, safetyDays: 7, coverDays: 45, defaultLeadDays: 14, costs: [] };
  const withSt = C.analyze(orders, [], { ...settings, extraCosts: s.extra });
  const without = C.analyze(base, [], settings);
  const labels = [...s.labelsByOrder.values()].reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(withSt.totals.shipCost - labels) < 0.01);
  const ads = s.extra.reduce((a, e) => a + e.amount, 0);
  assert.ok(Math.abs(withSt.totals.extra - ads) < 0.01);
  assert.ok(Math.abs(withSt.totals.profitAfterFixed - (withSt.totals.profit - ads)) < 0.01);
  assert.notEqual(Math.round(withSt.totals.profit), Math.round(without.totals.profit));
  // only the date range counts
  const one = C.analyze(orders, [], { ...settings, extraCosts: s.extra, from: new Date('2026-06-01T00:00:00Z'), to: new Date('2026-06-30T00:00:00Z') });
  assert.equal(one.totals.extraParts.ads, s.extra.filter(e => C.ymd(e.date).startsWith('2026-06')).reduce((a, e) => a + e.amount, 0));
});

test('Shopify Payments export: the real card fee per order replaces the plan estimate', () => {
  const o = C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/shopify-orders-sample.csv', import.meta.url), 'utf8')));
  const orders = C.normalizeOrders(o.records, 'shopify').orders;
  const rows = [['Transaction Date', 'Type', 'Order', 'Card Brand', 'Card Source', 'Payout Status', 'Payout Date', 'Available On', 'Amount', 'Fee', 'Net', 'Checkout', 'Payment Method Name', 'Presentment Amount', 'Presentment Currency', 'Currency']];
  for (const x of orders.slice(0, 40)) rows.push(['2026-12-01 10:00:00 -0800', 'charge', x.id, 'visa', 'online', 'paid', '2026-12-03', '2026-12-03', x.total.toFixed(2), '1.00', (x.total - 1).toFixed(2), '', 'card', x.total.toFixed(2), 'USD', 'USD']);
  rows.push(['2026-12-02 10:00:00 -0800', 'refund', orders[0].id, '', '', 'paid', '', '', '-5.00', '0.00', '-5.00', '', '', '', 'USD', 'USD']);
  const t = C.toObjects(C.parseCSV(C.toCSV(rows)));
  assert.equal(C.detectOrderFormat(t.headers), 'shopify-payouts');
  const fees = C.normalizeOrders(t.records, 'shopify-payouts').payoutFees;
  assert.equal(fees.size, 40);
  const applied = C.applyShopifyPayouts(orders, fees);
  assert.equal(applied.filter(x => x.actualProcessing === 1).length, 40);
  const s = C.FEE_PRESETS['shopify-basic'];
  assert.equal(C.orderFees(applied[0], s).processing, 1);
  assert.ok(Math.abs(C.orderFees(applied[45], s).processing - (0.029 * applied[45].total + 0.30)) < 1e-9);
});

test('Excel reader: date formats become dates, money formats stay numbers, first sheet with data wins', async () => {
  const { readXlsx } = await import('../app/xlsx.js');
  const x = await readXlsx(new Uint8Array(readFileSync(new URL('./fixtures/made-up-formats.xlsx', import.meta.url))));
  assert.equal(x.sheet, 'Orders'); assert.equal(x.sheetCount, 2);
  assert.deepEqual(x.rows[1], ['#100', '2026-03-14', '12.5', 'TRUE', '2']);
  assert.equal(x.rows[0][5], 'Ok "quoted", comma');
  const t = C.toObjects(C.parseCSV(C.toCSV(x.rows)));
  assert.equal(t.records[2]['Price'], '14.5');
});

test('repeat buyers are counted from the email or buyer column', () => {
  const o = C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/shopify-orders-sample.csv', import.meta.url), 'utf8')));
  const orders = C.normalizeOrders(o.records, 'shopify').orders;
  const t = C.analyze(orders, [], { ...C.FEE_PRESETS['shopify-basic'], velocityDays: 30, safetyDays: 7, coverDays: 45, defaultLeadDays: 14 }).totals;
  const by = new Map(); for (const x of orders) by.set(x.customer, (by.get(x.customer) || 0) + 1);
  assert.equal(t.customers, by.size);
  assert.equal(t.repeatOrders, [...by.values()].filter(n => n > 1).reduce((a, n) => a + n, 0));
  assert.ok(t.repeatOrders / t.orders > 0.1 && t.repeatOrders / t.orders < 0.4);
});

test('month rows add up to the totals (for the monthly export)', () => {
  const o = C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/shopify-orders-sample.csv', import.meta.url), 'utf8')));
  const orders = C.normalizeOrders(o.records, 'shopify').orders;
  const r = C.analyze(orders, [], { ...C.FEE_PRESETS['shopify-basic'], shipCostPerOrder: 5, packagingPerOrder: 0.6, monthlyFixed: 20, velocityDays: 30, safetyDays: 7, coverDays: 45, defaultLeadDays: 14 });
  const sum = (k) => r.months.reduce((a, m) => a + m[k], 0);
  for (const [k, t] of [['revenue', 'revenue'], ['profit', 'profit'], ['fees', 'fees'], ['shipCost', 'shipCost'], ['packaging', 'packaging'], ['units', 'units'], ['orders', 'orders']]) assert.ok(Math.abs(sum(k) - r.totals[t]) < 0.01, k);
  assert.ok(Math.abs(sum('refunds') - r.products.reduce((a, p) => a + p.refunds, 0)) < 0.01); // refunds without tax
  assert.equal(r.months[0].shopCosts, 20);
});

test('Etsy statement: real Offsite Ads fees replace the estimate inside the statement dates', () => {
  const read = (f) => C.toObjects(C.parseCSV(readFileSync(new URL('../app/sample/' + f, import.meta.url), 'utf8')));
  const st = C.normalizeOrders(read('etsy-statement-sample.csv').records, 'etsy-statement').statement;
  assert.ok(st.adsByOrder.size > 10);
  const orders = C.applyEtsyStatement(C.normalizeOrders(read('etsy-sold-order-items-sample.csv').records, 'etsy').orders, st);
  const withAds = orders.filter(o => o.actualAds > 0), none = orders.filter(o => o.actualAds === 0);
  assert.equal(withAds.length, st.adsByOrder.size);
  assert.ok(none.length > 800);
  const s = { ...C.FEE_PRESETS['etsy-us'], offsiteAdsShare: 50 }; // the estimate would charge half of all orders
  assert.equal(C.orderFees(none[0], s).ads, 0);
  assert.ok(Math.abs(C.orderFees(withAds[0], s).ads - withAds[0].actualAds) < 1e-9);
});

test('WooCommerce and Square item files are recognised column by column', () => {
  const read = (t) => { const { headers, records } = C.toObjects(C.parseCSV(t)); return C.normalizeOrders(records, 'generic', C.guessColumns(headers)); };
  const w = read('Order ID,Order Date,Order Status,Item Name,SKU,Quantity,Item Cost,Order Line Total,Order Shipping Amount\n10,2026-12-01,completed,Mug,M1,2,20.00,40.00,5.00\n10,2026-12-01,completed,Bowl,B1,1,10.00,10.00,5.00\n11,2026-12-02,cancelled,Mug,M1,1,20.00,20.00,5.00');
  assert.deepEqual(w.orders.map(o => [o.id, o.itemsGross, o.shipping]), [['10', 50, 5]]); assert.match(w.warnings[0], /1 cancelled/);
  const q = read('Date,Item,Qty,SKU,Gross Sales,Discounts,Net Sales,Tax,Transaction ID\n12/01/2026,Mug,2,M1,$40.00,-$5.00,$35.00,$3.00,T1\n12/01/2026,Bowl,1,B1,$10.00,-$1.00,$9.00,$1.00,T1');
  assert.deepEqual(q.orders.map(o => [o.itemsGross, o.discount]), [[50, 6]]);
});
