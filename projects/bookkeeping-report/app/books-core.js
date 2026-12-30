/* books-core.js - import, categorize and report logic for the Bookkeeping Report tool.
   No DOM access here, so it can be tested in Node. Depends on common.js (SBCommon). */
(function (root, factory) {
  const C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.SBCommon;
  const api = factory(C);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BooksCore = api;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  /* ---------------- Chart of accounts ---------------- */
  // group: income | cogs | expense | other_income | other_expense | investing | financing | transfer | uncat_in | uncat_out
  const DEFAULT_CATEGORIES = [
    { name: 'Sales', group: 'income' },
    { name: 'Service income', group: 'income' },
    { name: 'Refunds given', group: 'income' },
    { name: 'Cost of goods sold', group: 'cogs' },
    { name: 'Merchant & payment fees', group: 'cogs' },
    { name: 'Shipping & postage', group: 'cogs' },
    { name: 'Advertising & marketing', group: 'expense' },
    { name: 'Bank fees', group: 'expense' },
    { name: 'Contractors', group: 'expense' },
    { name: 'Insurance', group: 'expense' },
    { name: 'Meals', group: 'expense' },
    { name: 'Office supplies', group: 'expense' },
    { name: 'Payroll & wages', group: 'expense' },
    { name: 'Payroll taxes', group: 'expense' },
    { name: 'Professional fees', group: 'expense' },
    { name: 'Rent & lease', group: 'expense' },
    { name: 'Repairs & maintenance', group: 'expense' },
    { name: 'Software & subscriptions', group: 'expense' },
    { name: 'Taxes & licenses', group: 'expense' },
    { name: 'Travel', group: 'expense' },
    { name: 'Utilities & phone', group: 'expense' },
    { name: 'Vehicle & fuel', group: 'expense' },
    { name: 'Other expense', group: 'expense' },
    { name: 'Interest income', group: 'other_income' },
    { name: 'Other income', group: 'other_income' },
    { name: 'Interest expense', group: 'other_expense' },
    { name: 'Equipment purchase', group: 'investing' },
    { name: 'Owner contribution', group: 'financing' },
    { name: 'Owner draw', group: 'financing' },
    { name: 'Loan proceeds', group: 'financing' },
    { name: 'Loan principal', group: 'financing' },
    { name: 'Sales tax paid', group: 'financing' },
    { name: 'Sales tax collected', group: 'financing' },
    { name: 'Transfer', group: 'transfer' },
    { name: 'Credit card payment', group: 'transfer' },
    { name: 'Uncategorized income', group: 'uncat_in' },
    { name: 'Uncategorized expense', group: 'uncat_out' }
  ];
  const GROUP_LABELS = {
    income: 'Income', cogs: 'Cost of sales', expense: 'Operating expenses',
    other_income: 'Other income', other_expense: 'Other expenses',
    investing: 'Investing', financing: 'Financing', transfer: 'Transfers (excluded)',
    uncat_in: 'Uncategorized', uncat_out: 'Uncategorized'
  };
  const PL_GROUPS = ['income', 'cogs', 'expense', 'other_income', 'other_expense', 'uncat_in', 'uncat_out'];

  // Default rules: [match text, category, sign]. Match is case-insensitive "contains".
  const DEFAULT_RULE_LIST = [
    ['stripe transfer', 'Sales', 'in'], ['stripe payout', 'Sales', 'in'], ['square inc', 'Sales', 'in'],
    ['shopify payout', 'Sales', 'in'], ['etsy deposit', 'Sales', 'in'], ['paypal transfer', 'Sales', 'in'], ['amazon.com services', 'Sales', 'in'],
    ['interest paid', 'Interest income', 'in'], ['interest earned', 'Interest income', 'in'],
    ['stripe fee', 'Merchant & payment fees', 'out'], ['square fee', 'Merchant & payment fees', 'out'], ['paypal fee', 'Merchant & payment fees', 'out'], ['shopify', 'Software & subscriptions', 'out'],
    ['usps', 'Shipping & postage', 'out'], ['ups ', 'Shipping & postage', 'out'], ['fedex', 'Shipping & postage', 'out'], ['shippo', 'Shipping & postage', 'out'], ['pirate ship', 'Shipping & postage', 'out'], ['stamps.com', 'Shipping & postage', 'out'],
    ['facebk', 'Advertising & marketing', 'out'], ['meta ads', 'Advertising & marketing', 'out'], ['google ads', 'Advertising & marketing', 'out'], ['google *ads', 'Advertising & marketing', 'out'], ['mailchimp', 'Advertising & marketing', 'out'], ['yelp', 'Advertising & marketing', 'out'], ['vistaprint', 'Advertising & marketing', 'out'],
    ['monthly service fee', 'Bank fees', 'out'], ['service charge', 'Bank fees', 'out'], ['wire fee', 'Bank fees', 'out'], ['overdraft', 'Bank fees', 'out'], ['atm fee', 'Bank fees', 'out'],
    ['upwork', 'Contractors', 'out'], ['fiverr', 'Contractors', 'out'],
    ['insurance', 'Insurance', 'out'], ['state farm', 'Insurance', 'out'], ['geico', 'Insurance', 'out'], ['hiscox', 'Insurance', 'out'], ['next insurance', 'Insurance', 'out'],
    ['doordash', 'Meals', 'out'], ['grubhub', 'Meals', 'out'], ['starbucks', 'Meals', 'out'], ['uber eats', 'Meals', 'out'],
    ['staples', 'Office supplies', 'out'], ['office depot', 'Office supplies', 'out'],
    ['gusto', 'Payroll & wages', 'out'], ['adp', 'Payroll & wages', 'out'], ['paychex', 'Payroll & wages', 'out'], ['payroll', 'Payroll & wages', 'out'],
    ['eftps', 'Payroll taxes', 'out'], ['irs usataxpymt', 'Taxes & licenses', 'out'], ['franchise tax', 'Taxes & licenses', 'out'], ['secretary of state', 'Taxes & licenses', 'out'], ['cdtfa', 'Sales tax paid', 'out'],
    ['legalzoom', 'Professional fees', 'out'], ['cpa', 'Professional fees', 'out'], ['attorney', 'Professional fees', 'out'],
    ['rent', 'Rent & lease', 'out'], ['wework', 'Rent & lease', 'out'], ['regus', 'Rent & lease', 'out'],
    ['adobe', 'Software & subscriptions', 'out'], ['microsoft', 'Software & subscriptions', 'out'], ['google *workspace', 'Software & subscriptions', 'out'], ['google *gsuite', 'Software & subscriptions', 'out'],
    ['dropbox', 'Software & subscriptions', 'out'], ['slack', 'Software & subscriptions', 'out'], ['zoom.us', 'Software & subscriptions', 'out'], ['quickbooks', 'Software & subscriptions', 'out'], ['intuit', 'Software & subscriptions', 'out'],
    ['github', 'Software & subscriptions', 'out'], ['aws', 'Software & subscriptions', 'out'], ['canva', 'Software & subscriptions', 'out'], ['squarespace', 'Software & subscriptions', 'out'], ['godaddy', 'Software & subscriptions', 'out'],
    ['delta air', 'Travel', 'out'], ['united air', 'Travel', 'out'], ['southwest', 'Travel', 'out'], ['american air', 'Travel', 'out'], ['marriott', 'Travel', 'out'], ['hilton', 'Travel', 'out'], ['airbnb', 'Travel', 'out'], ['uber', 'Travel', 'out'], ['lyft', 'Travel', 'out'],
    ['comcast', 'Utilities & phone', 'out'], ['verizon', 'Utilities & phone', 'out'], ['at&t', 'Utilities & phone', 'out'], ['t-mobile', 'Utilities & phone', 'out'], ['spectrum', 'Utilities & phone', 'out'], ['edison', 'Utilities & phone', 'out'], ['pg&e', 'Utilities & phone', 'out'], ['water dept', 'Utilities & phone', 'out'], ['socalgas', 'Utilities & phone', 'out'],
    ['shell oil', 'Vehicle & fuel', 'out'], ['chevron', 'Vehicle & fuel', 'out'], ['exxon', 'Vehicle & fuel', 'out'], ['arco', 'Vehicle & fuel', 'out'],
    ['owner draw', 'Owner draw', 'out'], ['owner contribution', 'Owner contribution', 'in'],
    ['loan payment', 'Loan principal', 'out'], ['sba loan', 'Loan principal', 'out'],
    ['general withdrawal', 'Transfer', 'any'], ['user initiated withdrawal', 'Transfer', 'any'], ['bank deposit to pp account', 'Transfer', 'any'], ['general card withdrawal', 'Transfer', 'any'],
    ['online transfer', 'Transfer', 'any'], ['transfer to', 'Transfer', 'any'], ['transfer from', 'Transfer', 'any'], ['xfer', 'Transfer', 'any'],
    ['payment thank you', 'Credit card payment', 'any'], ['autopay payment', 'Credit card payment', 'any'], ['card payment', 'Credit card payment', 'any'], ['epay', 'Credit card payment', 'out'],
    // added later: new rules only ever go at the end, since a rule's id is its place in this list (a switched-off
    // built-in rule is remembered by id). A fourth item 'first' puts a narrower rule ahead of a broader one.
    ['gusto tax', 'Payroll taxes', 'out', 'first'], ['linkedin ads', 'Advertising & marketing', 'out', 'first'], ['meta platforms', 'Advertising & marketing', 'out'],
    ['linkedin', 'Software & subscriptions', 'out'], ['notion labs', 'Software & subscriptions', 'out'], ['digitalocean', 'Software & subscriptions', 'out'],
    ['calendly', 'Software & subscriptions', 'out'], ['docusign', 'Software & subscriptions', 'out'], ['interest payment', 'Interest income', 'in'],
    ['sba eidl', 'Loan principal', 'out']
  ];
  function defaultRules() {
    const all = DEFAULT_RULE_LIST.map((r, i) => ({ id: 'd' + i, op: 'contains', value: r[0], category: r[1], sign: r[2] || 'any', builtIn: true, first: r[3] === 'first' }));
    return all.filter(r => r.first).concat(all.filter(r => !r.first)).map(r => { delete r.first; return r; });
  }

  /* ---------------- Format detection ---------------- */

  const H = {
    date: ['date', 'transaction date', 'trans date', 'posted date', 'posting date', 'post date', 'txn date', 'booking date', 'value date', 'trans. date', 'created (utc)', 'created utc', 'created date', 'created', 'datetime', 'date time', 'transaction datetime'],
    desc: ['description', 'memo description', 'memo/description', 'payee', 'name', 'merchant', 'details', 'transaction description', 'narrative', 'merchant name', 'transaction', 'original description'],
    memo: ['memo', 'original statement', 'note', 'notes', 'extended details', 'additional info', 'reference'],
    amount: ['amount', 'transaction amount', 'amount usd', 'net amount', 'value', 'amt'],
    debit: ['debit', 'debits', 'withdrawal', 'withdrawals', 'money out', 'paid out', 'spent', 'payment', 'charges', 'debit amount', 'outflow'],
    credit: ['credit', 'credits', 'deposit', 'deposits', 'money in', 'paid in', 'received', 'credit amount', 'inflow'],
    category: ['category', 'split', 'account', 'account name', 'class', 'expense category', 'type of expense'],
    type: ['credit debit indicator', 'debit credit indicator', 'credit/debit', 'debit/credit', 'dr/cr', 'cr/dr', 'type', 'transaction type', 'details'],
    // payment processor exports (PayPal, Stripe, Square): the sale amount and the fee taken from it
    // Square's Total Collected includes the tax and tips the payout is built from, so it beats Gross Sales
    gross: ['total collected', 'gross', 'gross amount', 'gross sales', 'amount gross'],
    fee: ['fee', 'fees', 'processing fee', 'processing fees', 'transaction fee', 'fee amount'],
    status: ['status', 'transaction status'],
    refunded: ['amount refunded', 'refunded amount'],
    refundDate: ['refunded date (utc)', 'refunded date', 'refund date'],
    currency: ['currency'],
    tax: ['tax', 'sales tax', 'tax collected', 'tax amount']
  };
  // processor rows that never moved money
  const DEAD_STATUS = /^(pending|denied|declined|failed|canceled|cancelled|voided|expired|refused|blocked)$/i;
  function findCol(headers, names, used) {
    const nh = headers.map(C.normHeader);
    for (const n of names) {
      const target = C.normHeader(n);
      const i = nh.findIndex((h, k) => h === target && !(used && used.has(k)));
      if (i >= 0) return i;
    }
    for (const n of names) {
      const target = C.normHeader(n);
      if (target.length < 4) continue;
      const i = nh.findIndex((h, k) => h.includes(target) && !(used && used.has(k)));
      if (i >= 0) return i;
    }
    return -1;
  }

  /** Find the header row: the first row with a date-ish header and at least 2 filled cells, within the first 15 rows. */
  function findHeaderRow(rows) {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const r = rows[i];
      const filled = r.filter(c => c !== '').length;
      if (filled < 2) continue;
      const nh = r.map(C.normHeader);
      const hasDate = nh.some(h => H.date.map(C.normHeader).includes(h) || /\bdate\b|^created\b|datetime/.test(h));
      const hasMoney = nh.some(h => /amount|debit|credit|withdraw|deposit|spent|received|charge|value|inflow|outflow|^gross\b|^net\b/.test(h));
      if (hasDate && hasMoney) return i;
    }
    // headerless file: look for first row whose first cell is a date
    for (let i = 0; i < Math.min(rows.length, 15); i++) if (C.parseDate(rows[i][0])) return -1;
    return 0;
  }

  /**
   * Inspect a parsed CSV and return a mapping:
   * { headerRow, headers, cols:{date, desc, memo, amount, debit, credit, category, type}, kind, flip, dateOrder, label }
   */
  function detectMapping(rows, fileName) {
    const headerRow = findHeaderRow(rows);
    let headers;
    if (headerRow === -1) {
      const w = Math.max(0, ...rows.slice(0, 10).map(r => r.length));
      headers = Array.from({ length: w }, (_, i) => 'Column ' + (i + 1));
    } else headers = rows[headerRow] || [];
    const used = new Set();
    const take = (names) => { const i = findCol(headers, names, used); if (i >= 0) used.add(i); return i; };
    const cols = {};
    cols.date = take(H.date);
    // a gross column and a fee column: take the gross as the sale and split the fee out as its own entry
    const gi = findCol(headers, H.gross, used), fi = findCol(headers, H.fee, used);
    cols.fee = -1; cols.status = -1; cols.currency = -1; cols.refunded = -1; cols.refundDate = -1; cols.tax = -1;
    if (fi >= 0 && (gi >= 0 || findCol(headers, H.amount, used) >= 0)) {
      cols.amount = gi >= 0 ? gi : findCol(headers, H.amount, used);
      used.add(cols.amount); cols.fee = fi; used.add(fi);
      cols.status = take(H.status); cols.currency = take(H.currency); { const nh = headers.map(C.normHeader); const ti = nh.findIndex((h, k) => !used.has(k) && H.tax.map(C.normHeader).includes(h)); if (ti >= 0) { cols.tax = ti; used.add(ti); } }
      cols.refunded = take(H.refunded); cols.refundDate = cols.refunded >= 0 ? take(H.refundDate) : -1;
    } else {
      // "Debit Amount"/"Credit Amount" are two sides and "Value Date" is a date: neither is the one signed amount column
      const ai = findCol(headers, H.amount, used);
      const bad = ai >= 0 && /debit|credit|withdraw|deposit|date|balance/.test(C.normHeader(headers[ai]));
      if (ai >= 0 && !bad) { cols.amount = ai; used.add(ai); } else cols.amount = -1;
    }
    // Mercury and others list failed and cancelled payments among the real ones
    if (cols.status < 0) { const nh = headers.map(C.normHeader); const si = nh.findIndex((h, k) => !used.has(k) && H.status.map(C.normHeader).includes(h)); if (si >= 0) { cols.status = si; used.add(si); } }
    cols.debit = cols.amount >= 0 ? -1 : take(H.debit);
    cols.credit = cols.amount >= 0 ? -1 : take(H.credit);
    cols.desc = take(H.desc);
    cols.memo = take(H.memo);
    cols.category = take(H.category);
    // budgeting apps (Monarch, Copilot, Tiller and the like) export every account in one file, with an Account column
    // beside the Category column
    cols.account = cols.category >= 0 && C.normHeader(headers[cols.category]) !== 'account' ? findCol(headers, ['account', 'account name'], used) : -1;
    if (cols.account >= 0) used.add(cols.account);
    cols.type = take(H.type);
    const body = rows.slice(headerRow + 1);
    if (headerRow === -1) {
      // guess columns from content: date col, then a numeric col, longest text col
      const w = headers.length;
      const sample = rows.slice(0, 30);
      const isDate = j => sample.filter(r => C.parseDate(r[j])).length > sample.length * 0.7;
      const isNum = j => sample.filter(r => C.parseAmount(r[j]) != null).length > sample.length * 0.7;
      cols.date = [...Array(w).keys()].find(isDate);
      const nums = [...Array(w).keys()].filter(j => j !== cols.date && isNum(j));
      cols.amount = nums.length ? nums[0] : -1;
      let best = -1, bl = -1;
      for (let j = 0; j < w; j++) {
        if (j === cols.date || nums.includes(j)) continue;
        const L = sample.reduce((s, r) => s + (r[j] || '').length, 0);
        if (L > bl) { bl = L; best = j; }
      }
      cols.desc = best;
      if (cols.date == null) cols.date = -1;
    }
    const hl = headers.map(C.normHeader).join('|');
    let kind = 'Bank or card CSV';
    let flip = false;
    const name = String(fileName || '').toLowerCase();
    // QuickBooks report exports have a title block above the header and group rows
    // a "Transaction Type" column alone isn't enough: Mint and Monarch exports have one too, filled with debit/credit
    const typeVals = cols.type >= 0 ? body.slice(0, 200).map(r => String(r[cols.type] || '').trim().toLowerCase()).filter(Boolean) : [];
    const qbWords = typeVals.filter(v => /^(expense|deposit|bill|bill payment|check|cheque|journal entry|invoice|payment|sales receipt|transfer|credit card (expense|credit|payment)|refund|receive payment)/.test(v)).length;
    const qb = headerRow > 0 && rows.slice(0, headerRow).some(r => /transaction|general ledger|journal|profit|detail|quickbooks/i.test(r.join(' '))) || /transaction type/.test(hl) && /split|account/.test(hl) && qbWords > typeVals.length / 2;
    // fees: some exports show them as money out (negative), others as a positive charge
    let feeFlip = false, mainCur = '';
    if (cols.fee >= 0) {
      let fp = 0, fn = 0; const cur = {};
      for (const r of body.slice(0, 500)) {
        const f = C.parseAmount(r[cols.fee]); if (f > 0) fp++; else if (f < 0) fn++;
        if (cols.currency >= 0 && r[cols.currency]) cur[r[cols.currency].trim().toUpperCase()] = (cur[r[cols.currency].trim().toUpperCase()] || 0) + 1;
      }
      feeFlip = fp > fn;
      mainCur = Object.keys(cur).sort((a, b) => cur[b] - cur[a])[0] || '';
    }
    if (qb) kind = 'QuickBooks report export';
    else if (cols.fee >= 0) kind = /from email address|paypal/.test(hl) || /paypal/.test(name) ? 'PayPal activity CSV' : /stripe|created utc|created \(utc\)/.test(hl) || /stripe/.test(name) ? 'Stripe CSV' : /square|gross sales/.test(hl) || /square/.test(name) ? 'Square CSV' : 'Payment processor CSV';
    else if (/card member|extended details/.test(hl) || /amex|american express/.test(name)) { kind = 'American Express CSV'; flip = true; }
    else if (/post date/.test(hl) && /category/.test(hl) && /type/.test(hl)) kind = 'Chase card CSV';
    else if (/running bal/.test(hl)) kind = 'Bank of America CSV';
    else if (/debit/.test(hl) && /credit/.test(hl)) kind = 'Bank CSV with debit and credit columns';
    // Sign heuristic for single-amount card exports: if most rows are positive and the "payment" rows are negative, positives are charges.
    // decimal comma is decided once for the whole file: in a file of "-12,50" amounts, "1.500" is 1500, not 1.5
    let dComma = 0, dPoint = 0;
    for (const r of body.slice(0, 500)) for (const j of [cols.amount, cols.debit, cols.credit]) {
      if (!(j >= 0)) continue;
      const v = String(r[j] || '').trim();
      if (/\d,\d{1,2}\s*\)?-?$/.test(v)) dComma++; else if (/\d\.\d{1,2}\s*\)?-?$/.test(v)) dPoint++;
    }
    const decimalComma = dComma > dPoint ? true : dPoint > 0 ? false : undefined;
    const hasBalance = /(^|\|)(running )?bal(ance)?\b|\bbalance(\||$)/.test(hl);
    const typeSets = typeVals.length && typeVals.filter(v => /^(debit|dr|credit|cr|withdrawal|deposit|sale|purchase)$/.test(v)).length > typeVals.length / 2;
    if (!qb && !flip && cols.amount >= 0 && cols.fee < 0 && !hasBalance && !typeSets) {
      let pos = 0, neg = 0, payNeg = 0, payPos = 0, thanksNeg = 0, thanksPos = 0;
      for (const r of body.slice(0, 400)) {
        const v = C.parseAmount(r[cols.amount], decimalComma); if (v == null) continue;
        if (v > 0) pos++; else if (v < 0) neg++;
        const d = (r[cols.desc] || '').toLowerCase();
        if (/payment|thank you|autopay/.test(d)) { if (v < 0) payNeg++; else payPos++; }
        if (/payment.{0,12}thank you|autopay payment|payment received/.test(d)) { if (v < 0) thanksNeg++; else thanksPos++; }
      }
      if (pos > neg * 3 && payNeg > payPos && payNeg > 0 || pos > neg && thanksNeg && !thanksPos) { flip = true; kind = 'Credit card CSV (charges positive)'; }
    }
    const dateOrder = C.guessDateOrder(body.slice(0, 300).map(r => r[cols.date]));
    return { headerRow, headers, cols, kind, flip, dateOrder, qb, feeFlip, mainCur, decimalComma };
  }
  /** An explicit type column (Debit/Credit words) decides the sign of a single amount column. */
  function typeSign(r, mapping, amount) {
    const cols = mapping.cols;
    if (!(cols.type >= 0 && cols.amount >= 0 && !mapping.qb)) return amount;
    const t = (r[cols.type] || '').toLowerCase().trim();
    if (/^(debit|dr|withdrawal|sale|purchase)$/.test(t) && amount > 0) return -amount;
    if (/^(credit|cr|deposit)$/.test(t) && amount < 0) return -amount;
    return amount;
  }
  /** The fee on a processor row as money in (+) or out (-), or 0. */
  function feeOf(r, mapping, decimalComma) {
    if (!(mapping.cols.fee >= 0)) return 0;
    const f = C.parseAmount(r[mapping.cols.fee], decimalComma);
    if (!f) return 0;
    return mapping.feeFlip ? -f : f;
  }
  /** Why a processor row should be left out (a pending or failed payment, or another currency), or ''. */
  function deadRow(r, mapping) {
    const c = mapping.cols;
    if (c.status >= 0 && DEAD_STATUS.test(String(r[c.status] || '').trim())) return String(r[c.status]).trim();
    if (c.currency >= 0 && mapping.mainCur && r[c.currency] && r[c.currency].trim().toUpperCase() !== mapping.mainCur) return 'in ' + r[c.currency].trim().toUpperCase();
    return '';
  }

  /* ---------------- Category hints (from QuickBooks Account/Split or bank Category columns) ---------------- */
  const HINTS = [
    [/sales tax/i, 'Sales tax paid'],
    [/payroll.*tax|employer tax/i, 'Payroll taxes'],
    [/legal|accounting|professional|bookkeep/i, 'Professional fees'],
    [/^(sales|revenue|income|gross receipts)|sales of product|service revenue|sales income|business income/i, 'Sales'],
    [/service (income|revenue|sales)|services income|consulting income|fees earned/i, 'Service income'],
    [/refund/i, 'Refunds given'],
    [/cost of (goods|sales)|cogs|^purchases$|inventory|materials|supplies & materials/i, 'Cost of goods sold'],
    [/merchant|processing fee|payment processing|stripe fee|paypal fee/i, 'Merchant & payment fees'],
    [/shipping|postage|freight|delivery/i, 'Shipping & postage'],
    [/advertis|marketing|promotion/i, 'Advertising & marketing'],
    [/bank (service )?(charge|fee)s?|bank fees/i, 'Bank fees'],
    [/contract|subcontract|freelanc/i, 'Contractors'],
    [/insurance/i, 'Insurance'],
    [/meal|food|dining|restaurant/i, 'Meals'],
    [/office (supplies|expense)|supplies/i, 'Office supplies'],
    [/payroll tax|employer tax/i, 'Payroll taxes'],
    [/payroll|wages|salar/i, 'Payroll & wages'],
    [/\b(rent|lease)\b(?!.*\b(car|auto|vehicle|equipment)\b)|^rent(al)? expense|office rent/i, 'Rent & lease'],
    [/repair|maintenance|home improvement|janitor|cleaning/i, 'Repairs & maintenance'],
    [/software|subscription|dues|saas|computer|internet service/i, 'Software & subscriptions'],
    [/taxes? & licen|licens|permit|taxes/i, 'Taxes & licenses'],
    [/travel|airfare|lodging|hotel|rental car|car rental|taxi/i, 'Travel'],
    [/utilit|phone|telephone|electric|gas & electric|water/i, 'Utilities & phone'],
    [/vehicle|auto|fuel|gas$|mileage|car |parking|\btolls?\b/i, 'Vehicle & fuel'],
    [/internet|cable|wi-?fi|mobile|cell ?phone/i, 'Utilities & phone'],
    [/fees? (&|and) charges|service (fee|charge)s?|^fees?$/i, 'Bank fees'],
    [/interest (income|earned)/i, 'Interest income'],
    [/other income/i, 'Other income'],
    [/interest (expense|paid)/i, 'Interest expense'],
    [/equipment|fixed asset|furniture/i, 'Equipment purchase'],
    [/owner'?s? (draw|distribution)|^draws?$|shareholder distribution|member distribution/i, 'Owner draw'],
    [/owner'?s? (contribution|investment|equity)|capital contribution/i, 'Owner contribution'],
    [/loan|line of credit|note payable/i, 'Loan principal'],
    [/sales tax/i, 'Sales tax paid'],
    [/transfer/i, 'Transfer'],
    [/credit card|card payment/i, 'Credit card payment']
  ];
  const INCOME_HINT_CATS = new Set(['Sales', 'Service income', 'Interest income', 'Other income']);
  function categoryFromHint(hint, categories) {
    if (!hint) return null;
    const h = String(hint).trim();
    if (!h || /^-?split-?$/i.test(h)) return null;
    // QuickBooks style "Expenses:Advertising" or "Advertising & Marketing:Ads": try last then first part
    const parts = h.split(/[:>]/).map(s => s.trim()).filter(Boolean);
    const names = categories.map(c => c.name.toLowerCase());
    const exactOf = p => { const i = names.indexOf(p.toLowerCase()); return i >= 0 ? categories[i].name : null; };
    // "Rental income", "Other revenue": income, never the Rent & lease expense
    const incomeLike = x => /\b(income|revenue|receipts|earned)\b/i.test(x) && !/expense|tax|cost/i.test(x);
    const pick = x => {
      if (incomeLike(x)) { for (const [re, cat] of HINTS) if (re.test(x) && INCOME_HINT_CATS.has(cat)) return cat; return names.includes('other income') && !/sales|service/i.test(x) ? categories[names.indexOf('other income')].name : null; }
      for (const [re, cat] of HINTS) if (re.test(x)) return cat;
      return null;
    };
    // the most specific part first ("Cost of Goods Sold:Shipping" is shipping), by exact name then by pattern
    for (const p of parts.slice().reverse()) { const c = exactOf(p) || pick(p); if (c) return c; }
    return pick(h);
  }

  /* ---------------- Normalizing rows into transactions ---------------- */

  /**
   * Turn parsed rows into transactions. amount > 0 = money in, < 0 = money out.
   * Returns { txns, skipped, issues[] }.
   */
  /**
   * Check a file's running-balance column against its amounts, one day at a time (banks order same-day rows in
   * different ways, but the day's last balance is always the day's closing balance). A break means a transaction is
   * missing or doubled between two dates. Works for oldest-first and newest-first files.
   * Returns null when there's no usable balance column, else { days, breaks: [{ after, before, diff }], first, last, order }.
   */
  function balanceCheck(rows, mapping) {
    const headers = mapping.headerRow >= 0 ? rows[mapping.headerRow] || [] : [];
    const nh = headers.map(C.normHeader);
    const bi = nh.findIndex(h => /^(running )?bal(ance)?\.?$|running bal|^balance\b|\bbalance$/.test(h) && !/beginning|opening|summary/.test(h));
    if (bi < 0) return null;
    const cols = mapping.cols, seq = [];
    for (let i = mapping.headerRow + 1; i < rows.length; i++) {
      const r = rows[i];
      const date = C.parseDate(cols.date >= 0 ? r[cols.date] : '', mapping.dateOrder);
      const bal = C.parseAmount(r[bi], mapping.decimalComma);
      let amount = null;
      if (cols.amount >= 0) amount = C.parseAmount(r[cols.amount], mapping.decimalComma);
      else {
        const d = cols.debit >= 0 ? C.parseAmount(r[cols.debit], mapping.decimalComma) : null, c = cols.credit >= 0 ? C.parseAmount(r[cols.credit], mapping.decimalComma) : null;
        if (d != null || c != null) amount = (c ? Math.abs(c) : 0) - (d ? Math.abs(d) : 0);
      }
      if (!date || bal == null || amount == null || deadRow(r, mapping)) continue;
      amount = typeSign(r, mapping, amount);
      if (mapping.flip) amount = -amount;
      amount += feeOf(r, mapping, mapping.decimalComma);
      seq.push({ date, amount, bal });
    }
    if (seq.length < 2) return null;
    const desc = seq[0].date > seq[seq.length - 1].date;
    const list = desc ? seq.slice().reverse() : seq; // oldest first
    // per day: total amount, and closing balance (last row of the day in oldest-first order)
    const days = [];
    for (const x of list) {
      const d = days[days.length - 1];
      if (d && d.date === x.date) { d.sum += x.amount; d.close = x.bal; } else days.push({ date: x.date, sum: x.amount, close: x.bal, open: C.round2(x.bal - x.amount) });
    }
    const breaks = [];
    for (let i = 1; i < days.length; i++) {
      const expect = C.round2(days[i - 1].close + days[i].sum);
      const diff = C.round2(days[i].close - expect);
      if (Math.abs(diff) >= 0.01) breaks.push({ after: days[i - 1].date, before: days[i].date, diff });
    }
    // the first day can't be checked against an earlier balance; if the rows within it don't add up the order is unknown
    return { days: days.length, breaks, first: days[0].date, last: days[days.length - 1].date, opening: days[0].open, closing: days[days.length - 1].close, order: desc ? 'newest first' : 'oldest first' };
  }

  function normalize(rows, mapping, opts) {
    opts = Object.assign({}, opts || {});
    if (opts.decimalComma === undefined) opts.decimalComma = mapping.decimalComma;
    const cols = mapping.cols;
    const source = opts.source || 'Imported file';
    const fileAccount = opts.account || source;
    // one file holding several accounts: each keeps its own name under the file's
    const acctNames = cols.account >= 0 ? new Set(rows.slice(mapping.headerRow + 1).map(r => String(r[cols.account] || '').trim()).filter(Boolean)) : new Set();
    const accountOf = r => { if (acctNames.size < 2) return fileAccount; const a = String(r[cols.account] || '').trim(); return a ? `${fileAccount} · ${a.slice(0, 60)}` : fileAccount; };
    const txns = [];
    const issues = [];
    let skipped = 0, twice = 0;
    let group = null; // QuickBooks account group row
    const start = mapping.headerRow + 1;
    for (let i = start; i < rows.length; i++) {
      const r = rows[i];
      const account = accountOf(r);
      const first = (r[0] || '').trim();
      const dateRaw = cols.date >= 0 ? r[cols.date] : '';
      const date = C.parseDate(dateRaw, mapping.dateOrder);
      if (!date) {
        // QuickBooks group heading or total rows
        const filled = r.filter(c => c !== '');
        // "Beginning Balance" rows carry a number, not a heading: the account name above them still holds
        if (/^(beginning|opening|starting) balance/i.test(first)) continue;
        if (mapping.qb && filled.length >= 1 && filled.length <= 2 && !/^total\b/i.test(first) && first && !filled.slice(1).some(c => C.parseAmount(c) != null)) {
          group = first.replace(/\s*\(\d+\)$/, '');
          continue;
        }
        if (/^total\b/i.test(first)) { continue; }
        if (filled.length) skipped++;
        continue;
      }
      let amount = null;
      if (cols.amount >= 0) amount = C.parseAmount(r[cols.amount], opts.decimalComma);
      else {
        const d = cols.debit >= 0 ? C.parseAmount(r[cols.debit], opts.decimalComma) : null;
        const c = cols.credit >= 0 ? C.parseAmount(r[cols.credit], opts.decimalComma) : null;
        if (d != null || c != null) amount = (c ? Math.abs(c) : 0) - (d ? Math.abs(d) : 0);
      }
      if (amount == null) { skipped++; issues.push({ row: i + 1, msg: 'No amount' }); continue; }
      const dead = deadRow(r, mapping);
      if (dead) { skipped++; issues.push({ row: i + 1, msg: 'Left out: ' + dead }); continue; }
      amount = typeSign(r, mapping, amount);
      if (mapping.flip) amount = -amount;
      let desc = cols.desc >= 0 ? r[cols.desc] : '';
      const memo = cols.memo >= 0 ? r[cols.memo] : '';
      if (!desc && memo) desc = memo;
      if (!desc && cols.type >= 0) desc = r[cols.type];
      desc = (desc || '').replace(/\s+/g, ' ').trim();
      let hint = cols.category >= 0 ? r[cols.category] : '';
      const qbAccount = mapping.qb ? group : null;
      // a processor's collected total includes the sales tax charged: that's owed to the state, not income, so it comes
      // out as its own entry beside the sale
      let taxTxn = null;
      const tax = cols.tax >= 0 && cols.fee >= 0 && amount > 0 ? Math.abs(C.parseAmount(r[cols.tax], opts.decimalComma) || 0) : 0;
      if (tax >= 0.005 && tax < amount) {
        amount = C.round2(amount - tax);
        const who = mapping.kind.replace(/ (activity )?CSV$/, '').replace(/^Payment processor$/, 'Processing');
        const tdesc = `${who} sales tax · ${desc || 'payment'}`;
        taxTxn = {
          id: C.hashStr([date, tax.toFixed(2), tdesc, account, i, 'tax'].join('|')),
          key: [date, tax.toFixed(2), tdesc.toLowerCase()].join('|'),
          date, amount: C.round2(tax), desc: tdesc, memo: '', account, source, hint: 'Sales tax collected', group: '', category: null, rule: null, manual: false
        };
      }
      txns.push({
        id: C.hashStr([date, amount.toFixed(2), desc, account, i].join('|')),
        key: [date, amount.toFixed(2), desc.toLowerCase()].join('|'),
        date, amount: C.round2(amount), desc: desc || '(no description)', memo: memo && memo !== desc ? memo : '',
        account, source, hint: hint || '', group: qbAccount || '', category: null, rule: null, manual: false
      });
      if (taxTxn) txns.push(taxTxn);
      // a payment refunded later (Stripe keeps it on the same row): the refund is its own entry, on its own date
      const refunded = cols.refunded >= 0 ? C.parseAmount(r[cols.refunded], opts.decimalComma) : null;
      if (refunded && Math.abs(refunded) >= 0.005 && amount > 0) {
        const rdate = (cols.refundDate >= 0 && C.parseDate(r[cols.refundDate], mapping.dateOrder)) || date;
        // the refund covers the tax too: the tax part comes back off Sales tax collected, the rest off the sale
        const gross = taxTxn ? amount + taxTxn.amount : amount;
        const back = Math.min(Math.abs(refunded), gross);
        const taxBack = taxTxn ? C.round2(taxTxn.amount * back / gross) : 0;
        const rdesc = `Refund · ${desc || 'payment'}`, ra = -C.round2(back - taxBack);
        txns.push({
          id: C.hashStr([rdate, ra.toFixed(2), rdesc, account, i, 'refund'].join('|')),
          key: [rdate, ra.toFixed(2), rdesc.toLowerCase()].join('|'),
          date: rdate, amount: C.round2(ra), desc: rdesc, memo: '', account, source, hint: 'Sales', group: '', category: null, rule: null, manual: false
        });
        if (taxBack >= 0.005) {
          const tdesc = `Refund · ${taxTxn.desc}`;
          txns.push({
            id: C.hashStr([rdate, (-taxBack).toFixed(2), tdesc, account, i, 'refundtax'].join('|')),
            key: [rdate, (-taxBack).toFixed(2), tdesc.toLowerCase()].join('|'),
            date: rdate, amount: -taxBack, desc: tdesc, memo: '', account, source, hint: 'Sales tax collected', group: '', category: null, rule: null, manual: false
          });
        }
      }
      const fee = feeOf(r, mapping, opts.decimalComma);
      if (fee) {
        const who = mapping.kind.replace(/ (activity )?CSV$/, '').replace(/^Payment processor$/, 'Processing');
        const fdesc = `${who} fee · ${desc || 'payment'}`;
        txns.push({
          id: C.hashStr([date, fee.toFixed(2), fdesc, account, i, 'fee'].join('|')),
          key: [date, fee.toFixed(2), fdesc.toLowerCase()].join('|'),
          date, amount: C.round2(fee), desc: fdesc, memo: '', account, source, hint: 'Processing fee', group: '', category: null, rule: null, manual: false
        });
      }
    }
    // QuickBooks "Transaction Detail by Account" lists income accounts positive and expense accounts positive.
    if (mapping.qb && txns.some(t => t.group)) {
      for (const t of txns) {
        const cat = categoryFromHint(t.group, opts.categories || DEFAULT_CATEGORIES);
        if (!cat) continue;
        const g = groupOf(cat, opts.categories || DEFAULT_CATEGORIES);
        if (['cogs', 'expense', 'other_expense', 'investing', 'uncat_out'].includes(g) || OUT_NORMAL.has(cat)) t.amount = -t.amount;
        t.hint2 = t.hint; t.hint = t.group;
      }
      // A General Ledger or "by account" report lists each transaction twice: under the bank or card account and
      // under its income or expense account. Keep the income/expense copy and leave out the bank/card copy.
      const cats = opts.categories || DEFAULT_CATEGORIES;
      const bankLike = grp => { const c = categoryFromHint(grp, cats); return !c || c === 'Transfer' || c === 'Credit card payment'; };
      // the copy to keep is the one under a category account: income, expense, a loan, owner draws, sales tax
      const plGroups = new Set([...new Set(txns.map(t => t.group).filter(Boolean))].filter(g => !bankLike(g)));
      const k = t => [t.date, Math.abs(t.amount).toFixed(2), (t.desc || '').toLowerCase()].join('|');
      const plKeys = new Map();
      for (const t of txns) if (plGroups.has(t.group)) plKeys.set(k(t), (plKeys.get(k(t)) || 0) + 1);
      if (plKeys.size) {
        const kept = [];
        for (const t of txns) {
          const n = plKeys.get(k(t)) || 0;
          if (t.group && !plGroups.has(t.group) && n > 0) { plKeys.set(k(t), n - 1); skipped++; continue; }
          kept.push(t);
        }
        if (kept.length < txns.length) { twice = txns.length - kept.length; issues.push({ row: 0, msg: `Counted once: ${twice} rows listed again under a bank or card account` }); txns.length = 0; txns.push(...kept); }
      }
    }
    return { txns, skipped, issues, twice };
  }

  // financing categories whose QuickBooks amount is positive when cash goes out
  const OUT_NORMAL = new Set(['Owner draw', 'Loan principal', 'Sales tax paid']);
  function groupOf(catName, categories) {
    const c = (categories || DEFAULT_CATEGORIES).find(x => x.name === catName);
    return c ? c.group : null;
  }

  /** Merge new transactions into existing, dropping exact duplicates (same date, amount, description) from other files. */
  function mergeTxns(existing, incoming) {
    // Repeats within one account are duplicates (overlapping statements). Across accounts they're usually real: two cards
    // can pay the same subscription on the same day. The exception is the same file imported again under a new name:
    // when most of an incoming file matches one other account, compare against that account too.
    const kOf = t => (t.account || '') + '|' + t.key;
    const keyCount = new Map(), byAcct = new Map();
    for (const t of existing) {
      keyCount.set(kOf(t), (keyCount.get(kOf(t)) || 0) + 1);
      if (!byAcct.has(t.account || '')) byAcct.set(t.account || '', new Map());
      const m = byAcct.get(t.account || ''); m.set(t.key, (m.get(t.key) || 0) + 1);
    }
    const inAccts = new Set(incoming.map(t => t.account || ''));
    let alias = null;
    if (incoming.length && inAccts.size === 1) {
      const mine = [...inAccts][0];
      // where the dates overlap, a statement of the same account matches row for row; another account barely does
      const range = new Map();
      for (const t of existing) { const r = range.get(t.account || '') || [t.date, t.date]; if (t.date < r[0]) r[0] = t.date; if (t.date > r[1]) r[1] = t.date; range.set(t.account || '', r); }
      let best = -1;
      for (const [acct, m] of byAcct) {
        if (acct === mine) continue;
        const [lo, hi] = range.get(acct);
        const inWin = incoming.filter(t => t.date >= lo && t.date <= hi);
        if (!inWin.length) continue;
        const left = new Map(m); let hit = 0;
        for (const t of inWin) { const n = left.get(t.key) || 0; if (n > 0) { hit++; left.set(t.key, n - 1); } }
        const share = hit / inWin.length;
        const enough = hit >= Math.min(2, incoming.length) && share >= 0.6;
        if (enough && share > best) { best = share; alias = acct; }
      }
    }
    const out = existing.slice();
    let dupes = 0;
    const incomingCount = new Map();
    for (const t of incoming) {
      const k = kOf(t);
      const n = (incomingCount.get(k) || 0) + 1; incomingCount.set(k, n);
      const have = (keyCount.get(k) || 0) + (alias != null ? (byAcct.get(alias).get(t.key) || 0) : 0);
      // a duplicate if an existing txn with the same key exists at least n times (allows genuine repeats within one file)
      if (have >= n) { dupes++; continue; }
      out.push(t);
    }
    out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    return { txns: out, dupes };
  }

  /* ---------------- OFX / QFX / QBO and QIF ---------------- */

  function sniffFormat(text) {
    const head = String(text || '').slice(0, 2000);
    if (/OFXHEADER|<OFX>/i.test(head)) return 'ofx';
    if (/^\s*!Type:/im.test(head)) return 'qif';
    return 'csv';
  }
  function ofxTag(block, tag) {
    const m = block.match(new RegExp('<' + tag + '>([^<\\r\\n]*)', 'i'));
    return m ? m[1].trim() : '';
  }
  function ofxDate(s) {
    const m = String(s || '').match(/^(\d{4})(\d{2})(\d{2})/);
    return m ? C.parseDate(`${m[1]}-${m[2]}-${m[3]}`) : null;
  }
  function decodeEntities(s) { return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"); }
  /** OFX 1.x (SGML) and 2.x (XML) bank and card statements, as downloaded in .ofx, .qfx (Quicken) or .qbo (QuickBooks Web Connect). */
  function parseOFX(text, opts) {
    opts = opts || {};
    const out = [];
    const isCard = /<CCSTMTRS>/i.test(text);
    const acct = ofxTag(text, 'ACCTID');
    // one file can hold several statements (checking and savings): each keeps its own account so transfers pair up
    const stmts = text.split(/<(?:CC)?STMTRS>/i).slice(1);
    const ids = stmts.map(st => ofxTag(st, 'ACCTID'));
    const many = new Set(ids.filter(Boolean)).size > 1;
    const blocks = [];
    (stmts.length ? stmts : [text]).forEach((st, k) => st.split(/<STMTTRN>/i).slice(1).forEach(b => blocks.push({ b: b.split(/<\/STMTTRN>/i)[0], id: ids[k] || acct, card: /<CCACCTFROM>/i.test(st) || isCard })));
    let i = 0;
    for (const { b, id: aid, card } of blocks) {
      const date = ofxDate(ofxTag(b, 'DTPOSTED')) || ofxDate(ofxTag(b, 'DTUSER'));
      const amount = C.parseAmount(ofxTag(b, 'TRNAMT'));
      if (!date || amount == null) continue;
      const name = decodeEntities(ofxTag(b, 'NAME') || ofxTag(b, 'PAYEE'));
      const memo = decodeEntities(ofxTag(b, 'MEMO'));
      const fitid = ofxTag(b, 'FITID');
      const desc = (name || memo || '(no description)').replace(/\s+/g, ' ').trim();
      const account = many ? (opts.account ? opts.account + ' ' : (card ? 'Card ' : 'Bank ')) + String(aid || '').slice(-4) : opts.account || (isCard ? 'Card' : 'Bank') + (acct ? ' ' + acct.slice(-4) : '');
      out.push({
        id: C.hashStr(['ofx', fitid || i, date, amount, account].join('|')),
        key: [date, amount.toFixed(2), desc.toLowerCase()].join('|'),
        date, amount: C.round2(amount), desc, memo: memo && memo !== desc ? memo : '', account, source: opts.source || 'OFX file',
        hint: '', group: '', category: null, rule: null, manual: false, fitid
      });
      i++;
    }
    return { txns: out, skipped: 0, issues: [], kind: isCard ? 'OFX/QFX credit card statement' : 'OFX/QFX bank statement', acct };
  }
  /** QIF (Quicken Interchange Format) bank, cash or card registers. */
  function parseQIF(text, opts) {
    opts = opts || {};
    const out = [];
    let cur = {}, i = 0;
    // dates like 05/12'26 or 05.12.2026: normalise the same way flush() does before guessing day/month order
    const order = C.guessDateOrder((text.match(/^D(.*)$/gm) || []).map(l => l.slice(1).replace(/'\s*/, '/').replace(/\s+/g, '')));
    const flush = () => {
      if (cur.D && cur.T != null) {
        const ds = cur.D.replace(/'\s*/, '/').replace(/\s+/g, '');
        const date = C.parseDate(ds, order);
        const amount = C.parseAmount(cur.T);
        if (date && amount != null) {
          const desc = (cur.P || cur.M || '(no description)').replace(/\s+/g, ' ').trim();
          const account = opts.account || opts.source || 'QIF file';
          out.push({
            id: C.hashStr(['qif', i, date, amount, account].join('|')), key: [date, amount.toFixed(2), desc.toLowerCase()].join('|'),
            date, amount: C.round2(amount), desc, memo: cur.M && cur.M !== desc ? cur.M : '', account, source: opts.source || 'QIF file',
            hint: cur.L && !/^\[.*\]$/.test(cur.L) ? cur.L : (cur.L ? 'Transfer' : ''), group: '', category: null, rule: null, manual: false
          });
          i++;
        }
      }
      cur = {};
    };
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trimEnd();
      if (!line) continue;
      if (line[0] === '^') { flush(); continue; }
      if (line[0] === '!') continue;
      const k = line[0], v = line.slice(1).trim();
      if (k === 'U' && cur.T == null) cur.T = v; else if (k === 'T') cur.T = v;
      else if ('DPML'.includes(k)) cur[k] = v;
    }
    flush();
    return { txns: out, skipped: 0, issues: [], kind: 'QIF register' };
  }

  /* ---------------- Rules ---------------- */

  function ruleMatches(rule, t) {
    if (rule.sign === 'in' && t.amount < 0) return false;
    if (rule.sign === 'out' && t.amount > 0) return false;
    if (rule.min != null && rule.min !== '' && Math.abs(t.amount) < Number(rule.min)) return false;
    if (rule.max != null && rule.max !== '' && Math.abs(t.amount) > Number(rule.max)) return false;
    if (rule.account && rule.account !== t.account) return false;
    const text = ((t.desc || '') + ' ' + (t.memo || '')).toLowerCase();
    const v = String(rule.value || '').toLowerCase();
    if (!v) return false;
    switch (rule.op) {
      case 'starts': return (t.desc || '').toLowerCase().startsWith(v);
      case 'equals': return (t.desc || '').toLowerCase() === v;
      case 'regex': try { return new RegExp(rule.value, 'i').test(text); } catch (e) { return false; }
      default:
        if (rule.builtIn) {
          // built-in words match at the start of a word, so "rent" finds "RENT PMT" but not "current"; look at every place it appears
          if (/^[^a-z0-9]/.test(v)) return text.includes(v);
          for (let i = text.indexOf(v); i >= 0; i = text.indexOf(v, i + 1)) if (i === 0 || !/[a-z0-9]/.test(text[i - 1])) return true;
          return false;
        }
        return text.includes(v);
    }
  }

  /** Apply categories. Order: manual > user rules (in order) > file hint (QB account / bank category) > built-in rules > uncategorized. */
  function categorize(txns, rules, categories) {
    categories = categories || DEFAULT_CATEGORIES;
    const user = rules.filter(r => !r.builtIn && !r.disabled);
    const built = rules.filter(r => r.builtIn && !r.disabled);
    const names = new Set(categories.map(c => c.name));
    const stats = { manual: 0, rule: 0, hint: 0, builtIn: 0, uncategorized: 0 };
    for (const t of txns) {
      if (t.manual && names.has(t.category)) { stats.manual++; continue; }
      t.manual = false; t.rule = null;
      let r = user.find(x => names.has(x.category) && ruleMatches(x, t));
      if (r) { t.category = r.category; t.rule = r.id; stats.rule++; continue; }
      // a bare "Interest" hint (budgeting apps) goes by the sign: earned on money in, paid on money out
      const bare = /^interest( charges?)?$/i.test(String(t.hint || '').trim()) ? (t.amount >= 0 ? 'Interest income' : 'Interest expense') : null;
      const h = bare || categoryFromHint(t.hint, categories) || categoryFromHint(t.hint2, categories);
      if (h && names.has(h)) {
        // a hint that disagrees with the sign (e.g. "Sales" on money out) is a refund of that category: keep it.
        t.category = h; t.rule = 'hint'; stats.hint++; continue;
      }
      r = built.find(x => names.has(x.category) && ruleMatches(x, t));
      if (r) { t.category = r.category; t.rule = r.id; stats.builtIn++; continue; }
      t.category = t.amount >= 0 ? 'Uncategorized income' : 'Uncategorized expense';
      t.rule = null; stats.uncategorized++;
    }
    // When a processor's own file is imported, its sales are counted there, so its payouts into the bank are only
    // money moving between accounts. Only built-in guesses change; a rule or a hand-picked category stays.
    const procs = new Set();
    for (const t of txns) { const m = /^(PayPal|Stripe|Square) fee · /.exec(t.desc); if (m) procs.add(m[1]); }
    if (procs.size && names.has('Transfer')) {
      const pAcct = new Set(txns.filter(t => / fee · /.test(t.desc) && t.hint === 'Processing fee').map(t => t.account));
      for (const t of txns) {
        if (t.manual || !t.rule || !built.some(x => x.id === t.rule) || t.amount <= 0 || pAcct.has(t.account) || t.category !== 'Sales') continue;
        for (const p of procs) if (new RegExp('\\b' + p + '\\b', 'i').test(t.desc)) { t.category = 'Transfer'; t.rule = 'processor'; break; } // already counted as a built-in match
      }
    }
    return stats;
  }

  /** Suggest a rule text from a description: drops numbers, dates and store ids, keeps the first two words. */
  function suggestRuleText(desc) {
    let s = String(desc || '').toLowerCase()
      .replace(/\b(pos|debit|purchase|card|ach|recurring|checkcard|visa|dda|withdrawal|pmt|payment|online|web|id:?|ppd|ccd|des:?|indn:?|co id:?)\b/g, ' ')
      .replace(/[#*]\s*\d+/g, ' ').replace(/\d{2,}[\d\-\/]*/g, ' ').replace(/[^a-z&.' ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
    const words = s.split(' ').filter(w => w.length > 1);
    // person-to-person and processor prefixes say little on their own: keep one more word (usually the name)
    const generic = /^(zelle|venmo|paypal|cashapp|cash|sq|tst|square|mobile|check|deposit|ach|wire|transfer)$/;
    const n = words.length > 2 && (generic.test(words[0]) || /^(from|to)$/.test(words[1])) ? 3 : 2;
    return words.slice(0, n).join(' ') || String(desc || '').slice(0, 12).toLowerCase();
  }

  /**
   * Replace split transactions with their parts. splits: { txnId: [{category, amount}] } where amounts carry the
   * same sign as the original. The last part absorbs any rounding so the parts always add up to the original.
   */
  function applySplits(txns, splits) {
    if (!splits) return txns;
    const out = [];
    for (const t of txns) {
      const parts = splits[t.id];
      if (!parts || parts.length < 2) { out.push(t); continue; }
      let used = 0;
      parts.forEach((p, k) => {
        const last = k === parts.length - 1;
        const amt = last ? C.round2(t.amount - used) : C.round2(Number(p.amount) || 0);
        used = C.round2(used + amt);
        out.push(Object.assign({}, t, { id: t.id + '#' + k, parentId: t.id, amount: amt, category: p.category, manual: true, rule: null, splitPart: k + 1, splitOf: parts.length }));
      });
    }
    return out;
  }

  /** Group uncategorized transactions by merchant-like text so a whole group can be sorted with one rule. */
  function uncategorizedGroups(txns, limit) {
    const g = new Map();
    for (const t of txns) {
      if (!/^Uncategorized/.test(t.category) || t.parentId) continue;
      const key = suggestRuleText(t.desc);
      if (!key) continue;
      const k = key + '|' + (t.amount < 0 ? 'out' : 'in');
      if (!g.has(k)) g.set(k, { text: key, sign: t.amount < 0 ? 'out' : 'in', count: 0, total: 0, example: t.desc });
      const e = g.get(k); e.count++; e.total = C.round2(e.total + t.amount);
    }
    return [...g.values()].sort((a, b) => b.count - a.count || Math.abs(b.total) - Math.abs(a.total)).slice(0, limit || 6);
  }

  /**
   * Who the money went to: money out on expense and cost-of-sales lines, grouped by merchant-like text.
   * opts: { from, to, accounts }. Returns [{ name, count, total (positive), category, share }], largest first.
   */
  function topPayees(txns, categories, opts, limit) {
    opts = opts || {};
    const cat = new Map((categories || DEFAULT_CATEGORIES).map(c => [c.name, c]));
    const g = new Map(); let all = 0;
    for (const t of txns) {
      if (t.amount >= 0 || (opts.accounts && !opts.accounts.has(t.account))) continue;
      const k = C.monthKey(t.date);
      if ((opts.from && k < opts.from) || (opts.to && k > opts.to)) continue;
      const c = cat.get(t.category);
      if (!(c ? c.group === 'expense' || c.group === 'cogs' : /^Uncategorized/.test(t.category))) continue;
      const key = suggestRuleText(t.desc);
      if (!g.has(key)) g.set(key, { name: key, count: 0, total: 0, cats: new Map(), example: t.desc });
      const e = g.get(key); e.count++; e.total += -t.amount; all += -t.amount;
      e.cats.set(t.category, (e.cats.get(t.category) || 0) - t.amount);
    }
    return [...g.values()].map(e => ({
      name: e.name, example: e.example, count: e.count, total: C.round2(e.total), share: all ? e.total / all : 0,
      category: [...e.cats.entries()].sort((a, b) => b[1] - a[1])[0][0]
    })).sort((a, b) => b.total - a.total).slice(0, limit || 10);
  }

  /**
   * Charges that repeat about monthly at a steady amount (software, insurance, rent and the like): same merchant text,
   * money out, in at least 3 different months, amounts within 10% of their median. Returns
   * [{ name, category, months, typical, perMonth, last }], largest first.
   */
  function recurringCharges(txns, opts) {
    opts = opts || {};
    // a split charge counts once, as the whole charge, under the category of its biggest part
    const whole = new Map();
    for (const t of txns) if (t.parentId) {
      const w = whole.get(t.parentId);
      if (!w) whole.set(t.parentId, Object.assign({}, t, { id: t.parentId, parentId: null, big: Math.abs(t.amount) }));
      else { w.amount = C.round2(w.amount + t.amount); if (Math.abs(t.amount) > w.big) { w.big = Math.abs(t.amount); w.category = t.category; } }
    }
    txns = txns.filter(t => !t.parentId).concat([...whole.values()]);
    const g = new Map();
    for (const t of txns) {
      if (t.amount >= 0 || /^(Transfer|Credit card payment|Owner draw|Owner contribution)/.test(t.category)) continue;
      if (opts.accounts && !opts.accounts.has(t.account)) continue;
      if (opts.exclude && opts.exclude.has(t.category)) continue;
      const k = C.monthKey(t.date);
      if ((opts.from && k < opts.from) || (opts.to && k > opts.to)) continue;
      const key = suggestRuleText(t.desc);
      if (!g.has(key)) g.set(key, []);
      g.get(key).push(t);
    }
    const out = [];
    for (const [name, list] of g) {
      const byMonth = new Map();
      for (const t of list) { const k = C.monthKey(t.date); byMonth.set(k, (byMonth.get(k) || 0) + -t.amount); }
      if (byMonth.size < 3) continue;
      const vals = [...byMonth.values()].sort((a, b) => a - b), med = vals[Math.floor(vals.length / 2)];
      const steady = vals.filter(v => Math.abs(v - med) <= med * 0.1).length;
      if (steady < Math.max(3, Math.ceil(byMonth.size * 0.75))) continue;
      const months = [...byMonth.keys()].sort();
      const span = C.monthsBetween(months[0], months[months.length - 1]).length;
      if (byMonth.size < span * 0.6) continue; // not about monthly
      const cats = new Map(); for (const t of list) cats.set(t.category, (cats.get(t.category) || 0) + 1);
      out.push({ name, category: [...cats.entries()].sort((a, b) => b[1] - a[1])[0][0], months: byMonth.size, typical: C.round2(med), perMonth: C.round2(med), last: list.map(t => t.date).sort().pop() });
    }
    return out.sort((a, b) => b.perMonth - a.perMonth);
  }

  /* ---------------- Reports ---------------- */

  /**
   * Build the monthly P&L and cash flow.
   * opts: { from:'YYYY-MM', to:'YYYY-MM', accounts:Set|null, opening: number }
   */
  function buildReport(txns, categories, opts) {
    opts = opts || {};
    categories = categories || DEFAULT_CATEGORIES;
    const cat = new Map(categories.map(c => [c.name, c]));
    let list = txns.filter(t => !opts.accounts || opts.accounts.has(t.account));
    if (!list.length) return null;
    const allMonths = list.map(t => C.monthKey(t.date)).sort();
    const from = opts.from || allMonths[0], to = opts.to || allMonths[allMonths.length - 1];
    list = list.filter(t => { const k = C.monthKey(t.date); return k >= from && k <= to; });
    const months = C.monthsBetween(from, to);
    const idx = new Map(months.map((m, i) => [m, i]));
    const zero = () => months.map(() => 0);
    const byCat = new Map();
    const counts = new Map();
    for (const t of list) {
      const c = cat.get(t.category) || { name: t.category, group: t.amount >= 0 ? 'uncat_in' : 'uncat_out' };
      if (!byCat.has(c.name)) byCat.set(c.name, { name: c.name, group: c.group, values: zero(), total: 0 });
      const row = byCat.get(c.name);
      const i = idx.get(C.monthKey(t.date));
      row.values[i] += t.amount; row.total += t.amount;
      counts.set(c.name, (counts.get(c.name) || 0) + 1);
    }
    for (const row of byCat.values()) { row.values = row.values.map(C.round2); row.total = C.round2(row.total); row.count = counts.get(row.name) || 0; }
    const rowsIn = g => [...byCat.values()].filter(r => r.group === g).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
    const sum = rows => months.map((_, i) => C.round2(rows.reduce((s, r) => s + r.values[i], 0)));
    const tot = v => C.round2(v.reduce((s, x) => s + x, 0));
    const neg = v => v.map(x => C.round2(-x));

    const income = rowsIn('income'), cogs = rowsIn('cogs'), expense = rowsIn('expense');
    const otherIn = rowsIn('other_income'), otherOut = rowsIn('other_expense');
    const uncatIn = rowsIn('uncat_in'), uncatOut = rowsIn('uncat_out');
    const totalIncome = sum(income.concat(uncatIn));
    const totalCogs = neg(sum(cogs));
    const grossProfit = months.map((_, i) => C.round2(totalIncome[i] - totalCogs[i]));
    const totalExpense = neg(sum(expense.concat(uncatOut)));
    const operatingIncome = months.map((_, i) => C.round2(grossProfit[i] - totalExpense[i]));
    const otherNet = sum(otherIn.concat(otherOut));
    const netIncome = months.map((_, i) => C.round2(operatingIncome[i] + otherNet[i]));

    const investing = rowsIn('investing'), financing = rowsIn('financing'), transfers = rowsIn('transfer');
    const investingNet = sum(investing), financingNet = sum(financing);
    const transferNet = sum(transfers);
    const netCash = months.map((_, i) => C.round2(netIncome[i] + investingNet[i] + financingNet[i] + transferNet[i]));
    const opening = Number(opts.opening) || 0;
    const ending = []; let bal = opening;
    for (let i = 0; i < months.length; i++) { bal = C.round2(bal + netCash[i]); ending.push(bal); }

    const T = {
      income: tot(totalIncome), cogs: tot(totalCogs), gross: tot(grossProfit), expense: tot(totalExpense),
      operating: tot(operatingIncome), other: tot(otherNet), net: tot(netIncome),
      investing: tot(investingNet), financing: tot(financingNet), transfers: tot(transferNet), netCash: tot(netCash)
    };
    const uncategorizedCount = (counts.get('Uncategorized income') || 0) + (counts.get('Uncategorized expense') || 0);
    const checks = runChecks(list, transfers, opts.today, txns);
    return {
      months, from, to, count: list.length,
      sections: { income, cogs, expense, otherIn, otherOut, uncatIn, uncatOut, investing, financing, transfers },
      lines: { totalIncome, totalCogs, grossProfit, totalExpense, operatingIncome, otherNet, netIncome, investingNet, financingNet, transferNet, netCash, ending },
      totals: T, opening, ending: bal,
      margins: { gross: T.income ? T.gross / T.income : null, net: T.income ? T.net / T.income : null },
      uncategorizedCount, checks
    };
  }

  /** Data checks shown next to the report. */
  function runChecks(list, transferRows, today, everything) {
    const out = [];
    // dates after today usually mean a file's day and month were read the wrong way round
    if (today) {
      const fut = list.filter(t => t.date > C.addDays(today, 7) && !t.parentId); // a week of slack for pending charges and time zones
      if (fut.length) out.push({ level: 'warn', msg: `${fut.length} transaction${fut.length > 1 ? 's are' : ' is'} dated after today. That usually means a file's dates were read as month/day when they're day/month (or the other way round): open Columns on that file and switch Dates.`, ids: fut.map(t => t.id) });
    }
    // transfers that don't net to zero across accounts
    const isTr = t => t.category === 'Transfer' || t.category === 'Credit card payment';
    const tr = list.filter(isTr);
    // the other side can fall just outside the period (out Jan 31, in Feb 2) or in an account that's unticked
    const pool = (everything || list).filter(isTr);
    const unmatched = [];
    const used = new Set();
    const byAbs = new Map();
    for (const t of pool) { const k = Math.abs(t.amount).toFixed(2); if (!byAbs.has(k)) byAbs.set(k, []); byAbs.get(k).push(t); }
    for (const t of tr) {
      if (used.has(t.id)) continue;
      const m = byAbs.get(Math.abs(t.amount).toFixed(2)).find(u => !used.has(u.id) && u.id !== t.id && u.account !== t.account && Math.abs(u.amount + t.amount) < 0.01 && Math.abs(C.dayDiff(t.date, u.date)) <= 5);
      // a processor payout has no other side when the processor's file lists payments but not payouts (Stripe's does that)
      if (m) { used.add(t.id); used.add(m.id); } else if (t.rule !== 'processor') unmatched.push(t);
    }
    const accounts = new Set((everything || list).map(t => t.account));
    if (unmatched.length && accounts.size > 1) out.push({ level: 'warn', msg: `${unmatched.length} transfer${unmatched.length > 1 ? 's have' : ' has'} no matching other side in another imported account. If the other account isn't imported, that's expected.`, ids: unmatched.map(t => t.id) });
    else if (tr.length && accounts.size === 1) out.push({ level: 'info', msg: `${tr.length} transfers or card payments are left out of profit. Import the other account too and the tool will pair them up.` });
    // large one-off items
    const amts = list.map(t => Math.abs(t.amount)).sort((a, b) => a - b);
    const p95 = amts[Math.floor(amts.length * 0.95)] || 0;
    const big = list.filter(t => Math.abs(t.amount) > Math.max(p95 * 4, 2500) && !['Transfer', 'Credit card payment'].includes(t.category));
    if (big.length) out.push({ level: 'info', msg: `${big.length} unusually large transaction${big.length > 1 ? 's' : ''} (over ${C.fmtMoney(Math.max(p95 * 4, 2500), { decimals: 0 })}). Worth a second look at the category.`, ids: big.map(t => t.id) });
    // the same charge twice in one account on one day: often a real repeat, sometimes a double charge worth disputing
    const seen = new Map();
    for (const t of list) {
      if (t.parentId) continue;
      const k = [t.account, t.date, t.amount.toFixed(2), String(t.desc).toLowerCase()].join('|');
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push(t);
    }
    const twins = [...seen.values()].filter(g => g.length > 1 && g[0].amount < 0);
    if (twins.length) out.push({ level: 'info', msg: `${twins.length} charge${twins.length > 1 ? 's appear' : ' appears'} twice on the same day in the same account with the same amount and description. Usually real, but a double charge is worth catching.`, ids: twins.flat().map(t => t.id) });
    // a processor's own file is imported and its payouts to the bank are also counted as sales: the sales are in twice
    const procs = [...new Set(list.map(t => (/^(PayPal|Stripe|Square) fee · /.exec(t.desc) || [])[1]).filter(Boolean))];
    for (const p of procs) {
      const pAcct = new Set(list.filter(t => t.desc.startsWith(p + ' fee · ')).map(t => t.account));
      const dbl = list.filter(t => t.amount > 0 && !pAcct.has(t.account) && new RegExp('\\b' + p + '\\b', 'i').test(t.desc) && /^(Sales|Service income|Other income)$/.test(t.category));
      if (dbl.length) out.push({ level: 'warn', msg: `${dbl.length} ${p} deposit${dbl.length > 1 ? 's' : ''} in the bank file ${dbl.length > 1 ? 'are' : 'is'} counted as income, but the ${p} file is imported too, so those sales may be counted twice. Mark the payouts as Transfer.`, ids: dbl.map(t => t.id) });
    }
    const unc = list.filter(t => /^Uncategorized/.test(t.category));
    if (unc.length) out.push({ level: 'warn', msg: `${unc.length} uncategorized transaction${unc.length > 1 ? 's' : ''} (${C.fmtMoney(unc.reduce((s, t) => s + t.amount, 0))} net).`, ids: unc.map(t => t.id), kind: 'uncat' });
    return out;
  }

  /** The same-length period just before rep, or null when no transactions fall in it. */
  function priorReport(txns, categories, rep, opts) {
    opts = opts || {};
    const n = rep.months.length;
    const from = C.shiftMonth(rep.from, -n), to = C.shiftMonth(rep.from, -1);
    const has = txns.some(t => { const k = C.monthKey(t.date); return k >= from && k <= to && (!opts.accounts || opts.accounts.has(t.account)); });
    if (!has) return null;
    const p = buildReport(txns, categories, Object.assign({}, opts, { from, to }));
    if (!p) return null;
    const byName = {};
    for (const key of Object.keys(p.sections)) for (const r of p.sections[key]) byName[r.name] = r.total;
    p.byName = byName;
    // only trust a comparison if the prior period is fully covered by data
    const first = txns.filter(t => !opts.accounts || opts.accounts.has(t.account)).reduce((m, t) => t.date < m ? t.date : m, '9999');
    // data that starts more than a week into the prior period's first month doesn't cover it
    p.partial = first > C.addDays(from + '-01', 7);
    // a period that ends with the month still running compares part of a month with a whole one
    if (opts.today && n <= 3 && rep.to >= opts.today.slice(0, 7) && +opts.today.slice(8) < C.daysInMonth(opts.today.slice(0, 7)) - 2) p.partial = true;
    return p;
  }

  /**
   * The lines that moved most against the prior period, biggest change first: [{ name, now, before, change, isIncome }].
   * Amounts are positive sizes (costs as money spent). Lines under minAbs of change are left out.
   */
  function biggestChanges(rep, prior, n, minAbs) {
    if (!rep || !prior || prior.partial) return [];
    const S = rep.sections, out = [];
    const income = new Set(S.income.concat(S.otherIn || []).map(r => r.name));
    // profit and loss lines only: transfers, owner money, loans and equipment aren't income or costs
    const PL = ['income', 'cogs', 'expense', 'otherIn', 'otherOut'];
    const nowBy = {}, priorPL = new Set();
    for (const key of PL) for (const r of S[key] || []) nowBy[r.name] = r.total;
    if (prior.sections) for (const key of PL) for (const r of prior.sections[key] || []) priorPL.add(r.name);
    const names = new Set(Object.keys(nowBy).concat([...priorPL]));
    for (const name of names) {
      if (/^Uncategorized/.test(name)) continue;
      const priorIncome = prior.sections && (prior.sections.income || []).concat(prior.sections.otherIn || []).some(r => r.name === name);
      const isIncome = income.has(name) || (nowBy[name] == null && priorIncome);
      const sz = v => C.round2(isIncome ? (v || 0) : -(v || 0));
      const now = sz(nowBy[name]), before = sz(prior.byName[name]);
      const change = C.round2(now - before);
      if (Math.abs(change) >= (minAbs || 100)) out.push({ name, now, before, change, isIncome });
    }
    return out.sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, n || 3);
  }

  /* Schedule C (sole proprietor) line names each built-in category is usually reported under. A grouping aid, not advice. */
  const SCHEDULE_C = [
    ['1', 'Gross receipts or sales', ['Sales', 'Service income']],
    ['2', 'Returns and allowances', ['Refunds given']],
    ['4', 'Cost of goods sold (Part III)', ['Cost of goods sold']],
    ['6', 'Other income', ['Interest income', 'Other income']],
    ['8', 'Advertising', ['Advertising & marketing']],
    ['9', 'Car and truck expenses', ['Vehicle & fuel']],
    ['11', 'Contract labor', ['Contractors']],
    ['15', 'Insurance (other than health)', ['Insurance']],
    ['16b', 'Interest (other)', ['Interest expense']],
    ['17', 'Legal and professional services', ['Professional fees']],
    ['18', 'Office expense', ['Office supplies', 'Software & subscriptions']],
    ['20b', 'Rent or lease (other business property)', ['Rent & lease']],
    ['21', 'Repairs and maintenance', ['Repairs & maintenance']],
    ['23', 'Taxes and licenses', ['Taxes & licenses', 'Payroll taxes']],
    ['24a', 'Travel', ['Travel']],
    ['24b', 'Meals (in full; usually only part is deductible)', ['Meals']],
    ['25', 'Utilities', ['Utilities & phone']],
    ['26', 'Wages', ['Payroll & wages']],
    ['27a', 'Other expenses', ['Bank fees', 'Merchant & payment fees', 'Shipping & postage', 'Other expense', 'Uncategorized expense']]
  ];
  /** Totals grouped under Schedule C line names. Categories not on the list (custom ones) are returned in "unmapped". */
  function scheduleC(rep) {
    const byName = {};
    for (const k of Object.keys(rep.sections)) for (const r of rep.sections[k]) byName[r.name] = (byName[r.name] || 0) + r.total;
    const used = new Set();
    const lines = SCHEDULE_C.map(([no, name, cats]) => {
      let v = 0; for (const c of cats) if (byName[c] != null) { v += byName[c]; used.add(c); }
      // line 2 (returns) is written as a positive amount that the form subtracts from line 1
      const incomeLine = ['1', '6'].includes(no);
      return { no, name, cats, amount: C.round2(incomeLine ? v : -v) };
    });
    const skip = new Set(['transfer', 'financing', 'investing', 'uncat_in']);
    const unmapped = [];
    for (const k of Object.keys(rep.sections)) for (const r of rep.sections[k]) if (!used.has(r.name) && !skip.has(r.group)) unmapped.push({ name: r.name, amount: r.total });
    const uncatIn = (rep.sections.uncatIn || []).reduce((s, r) => s + r.total, 0);
    return { lines, unmapped, uncatIn: C.round2(uncatIn) };
  }

  /** P&L as CSV rows (months as columns). */
  /** Column groups for a report: each month, or months added up by quarter or year. */
  function columnGroups(months, by) {
    const G = [];
    months.forEach((m, i) => {
      const y = m.slice(0, 4), q = Math.ceil(+m.slice(5, 7) / 3);
      const key = by === 'year' ? y : by === 'quarter' ? y + '-Q' + q : m;
      if (!G.length || G[G.length - 1].key !== key) G.push({ key, label: by === 'year' ? y : by === 'quarter' ? `Q${q} ${y}` : C.monthLabel(m, true), idx: [] });
      G[G.length - 1].idx.push(i);
    });
    return G;
  }
  function reportToRows(rep, by) {
    const G = columnGroups(rep.months, by || 'month');
    const agg = vals => G.map(g => g.idx.reduce((a, i) => a + vals[i], 0));
    const head = ['Line', ...G.map(g => g.label), 'Total'];
    const rows = [head];
    const line = (label, vals, total) => rows.push([label, ...agg(vals).map(v => C.round2(v).toFixed(2)), (total != null ? total : vals.reduce((s, x) => s + x, 0)).toFixed(2)]);
    const sec = (title, list, flip) => { rows.push([title]); for (const r of list) line('  ' + r.name, flip ? r.values.map(v => -v) : r.values, flip ? -r.total : r.total); };
    const S = rep.sections, L = rep.lines;
    sec('Income', S.income.concat(S.uncatIn)); line('Total income', L.totalIncome);
    sec('Cost of sales', S.cogs, true); line('Total cost of sales', L.totalCogs);
    line('Gross profit', L.grossProfit);
    sec('Operating expenses', S.expense.concat(S.uncatOut), true); line('Total operating expenses', L.totalExpense);
    line('Operating income', L.operatingIncome);
    if (S.otherIn.length || S.otherOut.length) { sec('Other income and expenses', S.otherIn.concat(S.otherOut)); line('Net other', L.otherNet); }
    line('Net income', L.netIncome);
    rows.push([]);
    rows.push(['Cash flow']);
    line('Net income (cash basis)', L.netIncome);
    sec('Investing', S.investing); line('Net investing', L.investingNet);
    sec('Financing', S.financing); line('Net financing', L.financingNet);
    if (S.transfers.length) line('Transfers not paired in imported accounts', L.transferNet);
    line('Net change in cash', L.netCash);
    rows.push(['Ending balance', ...G.map(g => L.ending[g.idx[g.idx.length - 1]].toFixed(2)), rep.ending.toFixed(2)]);
    return rows;
  }

  return {
    DEFAULT_CATEGORIES, GROUP_LABELS, PL_GROUPS, defaultRules,
    detectMapping, findHeaderRow, normalize, mergeTxns, groupOf, sniffFormat, parseOFX, parseQIF,
    ruleMatches, categorize, categoryFromHint, suggestRuleText, balanceCheck, biggestChanges, applySplits, uncategorizedGroups, topPayees, recurringCharges,
    buildReport, priorReport, reportToRows, columnGroups, runChecks, scheduleC, SCHEDULE_C
  };
});
