/* samples.js - a year of made-up transactions for a fictional small coffee roaster, written as the
   two kinds of file a real owner would download: a business checking CSV and a credit card CSV.
   Every name and number here is invented. */
(function (root, factory) {
  const C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.SBCommon;
  const api = factory(C);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BooksSamples = api;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  function mdy(iso) { const [y, m, d] = iso.split('-'); return `${m}/${d}/${y}`; }
  function money(r, lo, hi) { return Math.round((lo + r() * (hi - lo)) * 100) / 100; }

  function build(year) {
    year = year || 2026;
    const r = C.rng(20260101);
    const chk = []; // [iso, desc, amount]
    const card = [];
    const season = m => [0.85, 0.8, 0.9, 0.95, 1.0, 0.95, 0.9, 0.95, 1.0, 1.1, 1.35, 1.6][m - 1];
    for (let m = 1; m <= 12; m++) {
      const mk = `${year}-${C.pad(m)}`;
      const dim = C.daysInMonth(mk);
      const day = d => `${mk}-${C.pad(Math.min(d, dim))}`;
      // weekly online store payouts and cafe card deposits
      for (let d = 2; d <= dim; d += 7) {
        chk.push([day(d), 'SHOPIFY PAYOUT ' + (1000 + m * 10 + d), money(r, 1900, 2900) * season(m)]);
        chk.push([day(d + 1), 'SQUARE INC DEPOSIT SQ' + (m * 100 + d), money(r, 2400, 3400) * season(m)]);
      }
      // wholesale customers paying invoices by ACH
      const wholesale = ['LAKESIDE CAFE LLC', 'NORTHPOINT BAKERY', 'CORNER DELI CO'];
      wholesale.forEach((w, k) => chk.push([day(8 + k * 6), 'ACH DEPOSIT ' + w + ' INV' + (m * 10 + k), money(r, 900, 1800)]));
      // payroll every other Friday
      for (let d = 13; d <= dim; d += 14) chk.push([day(d), 'GUSTO PAYROLL NET PAY', -money(r, 4300, 4700)]);
      chk.push([day(15), 'EFTPS USATAXPYMT IRS', -money(r, 1150, 1300)]);
      chk.push([day(16), 'GUSTO TAX & FEES', -money(r, 420, 520)]);
      chk.push([day(1), 'HARBOR PROPERTIES RENT PMT', -3200]);
      chk.push([day(5), 'SO CAL EDISON BILL PAY', -money(r, 380, 640)]);
      chk.push([day(6), 'SOCALGAS PAYMENT', -money(r, 140, 260)]);
      chk.push([day(9), 'COMCAST BUSINESS', -189.95]);
      chk.push([day(10), 'HISCOX INSURANCE PREMIUM', -212.4]);
      chk.push([day(4), 'ROYAL GREEN COFFEE IMPORTS WIRE', -money(r, 4200, 5600) * season(m)]);
      chk.push([day(18), 'ROYAL GREEN COFFEE IMPORTS WIRE', -money(r, 1800, 2600) * season(m)]);
      chk.push([day(4), 'WIRE FEE', -25]);
      chk.push([day(18), 'WIRE FEE', -25]);
      chk.push([day(20), 'SBA LOAN PAYMENT 7731', -1180.0]);
      chk.push([day(20), 'SBA LOAN INTEREST 7731', -(270 - 4 * m)]);
      chk.push([day(28), 'ONLINE TRANSFER TO SAVINGS XXXX4410 OWNER DRAW', -2000]);
      chk.push([day(dim), 'INTEREST EARNED', money(r, 4, 12)]);
      chk.push([day(dim), 'MONTHLY SERVICE FEE', -15]);
      if (m % 3 === 1) chk.push([day(25), 'CDTFA SALES TAX PAYMENT', -money(r, 1900, 2600)]);
      // credit card charges
      card.push([day(3), 'ADOBE *CREATIVE CLOUD', 59.99]);
      card.push([day(3), 'GOOGLE *WORKSPACE HARBORBEAN', 43.2]);
      card.push([day(7), 'SHOPIFY* SUBSCRIPTION', 105]);
      card.push([day(11), 'FACEBK *ADS 8842', money(r, 220, 480) * season(m)]);
      card.push([day(21), 'GOOGLE *ADS2291', money(r, 150, 320) * season(m)]);
      for (let d = 2; d <= dim; d += 3) card.push([day(d), 'PIRATE SHIP POSTAGE', money(r, 70, 190) * season(m)]);
      card.push([day(12), 'ULINE *SHIP SUPPLIES', money(r, 260, 540) * season(m)]);
      card.push([day(14), 'COSTCO WHSE #0112', money(r, 180, 360)]);
      card.push([day(22), 'COSTCO WHSE #0112', money(r, 150, 320)]);
      card.push([day(17), 'CHEVRON 0091422', money(r, 55, 85)]);
      card.push([day(24), 'DOORDASH*LUNCH TEAM', money(r, 60, 140)]);
      if (m % 2 === 0) card.push([day(19), 'STAPLES 00123', money(r, 30, 90)]);
      if (m === 3) card.push([day(8), 'DELTA AIR LINES COFFEE EXPO', 486.4]);
      if (m === 3) card.push([day(9), 'MARRIOTT HOTEL', 612.18]);
      if (m === 6) card.push([day(15), 'PROBAT PARTS SERVICE KIT', 2840]);
      if (m === 9) card.push([day(2), 'LEGALZOOM ANNUAL REPORT', 299]);
      if (m === 11) card.push([day(6), 'VISTAPRINT HOLIDAY CARDS', 184.5]);
      if (m === 4 || m === 10) card.push([day(13), 'CITY OF HARBOR BUSINESS LICENSE', 145]);
    }
    // the card is paid in full from checking each month: the checking side and the card side must match
    const byMonth = new Map();
    for (const [iso, , amt] of card) { const k = iso.slice(0, 7); byMonth.set(k, (byMonth.get(k) || 0) + amt); }
    for (const [k, total] of byMonth) {
      const [y, mo] = k.split('-').map(Number);
      const next = mo === 12 ? null : `${y}-${C.pad(mo + 1)}-03`;
      if (!next) continue;
      const amt = Math.round(total * 100) / 100;
      chk.push([next, 'AMEX EPAYMENT ACH PMT', -amt]);
      card.push([next, 'AUTOPAY PAYMENT RECEIVED - THANK YOU', -amt]);
    }
    // one refund on the card
    card.push([`${year}-07-19`, 'ULINE *SHIP SUPPLIES REFUND', -86.25]);
    chk.sort((a, b) => a[0] < b[0] ? -1 : 1);
    card.sort((a, b) => a[0] < b[0] ? -1 : 1);

    // checking CSV, in the style many banks use (Details, Posting Date, Description, Amount, Type, Balance)
    let bal = 24000;
    const chkRows = [['Details', 'Posting Date', 'Description', 'Amount', 'Type', 'Balance', 'Check or Slip #']];
    for (const [iso, desc, amt] of chk) {
      const a = Math.round(amt * 100) / 100; bal = Math.round((bal + a) * 100) / 100;
      chkRows.push([a >= 0 ? 'CREDIT' : 'DEBIT', mdy(iso), desc, a.toFixed(2), a >= 0 ? 'ACH_CREDIT' : 'ACH_DEBIT', bal.toFixed(2), '']);
    }
    // card CSV in the style where charges are positive and payments negative
    const cardRows = [['Date', 'Description', 'Card Member', 'Account #', 'Amount']];
    for (const [iso, desc, amt] of card) cardRows.push([mdy(iso), desc, 'SAMPLE OWNER', '-91005', (Math.round(amt * 100) / 100).toFixed(2)]);
    return {
      files: [
        { name: 'sample-business-checking.csv', account: 'Business checking', text: C.toCSV(chkRows) },
        { name: 'sample-business-card.csv', account: 'Business card', text: C.toCSV(cardRows) }
      ],
      opening: 24000,
      rules: [
        { id: 's1', op: 'contains', value: 'green coffee', category: 'Cost of goods sold', sign: 'out' },
        { id: 's2', op: 'contains', value: 'uline', category: 'Cost of goods sold', sign: 'any' },
        { id: 's3', op: 'contains', value: 'probat', category: 'Equipment purchase', sign: 'out' },
        { id: 's4', op: 'contains', value: 'ach deposit', category: 'Sales', sign: 'in' },
        { id: 's5', op: 'contains', value: 'loan interest', category: 'Interest expense', sign: 'out' },
        { id: 's6', op: 'contains', value: 'gusto tax', category: 'Payroll taxes', sign: 'out' },
        { id: 's7', op: 'contains', value: 'eftps', category: 'Payroll taxes', sign: 'out' },
        { id: 's8', op: 'contains', value: 'business license', category: 'Taxes & licenses', sign: 'out' }
      ]
    };
  }
  return { build };
});
