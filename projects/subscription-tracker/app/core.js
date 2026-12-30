// Subscription Cost Tracker: core logic (no DOM). Runs in the browser and in Node tests.
// Bank files are read here and never sent anywhere.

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
export function ymd(d) { return d ? d.toISOString().slice(0, 10) : ''; }
export function monthKey(d) { return d.toISOString().slice(0, 7); }


// ---------- known services ----------
// pattern is tested against the upper-cased bank description. related: other spending that shows the membership is being used.
const K = (name, category, pattern, extra = {}) => ({ name, category, re: new RegExp(pattern), ...extra });
export const CATEGORIES = {
  video: 'Video streaming', music: 'Music and audio', cloud: 'Cloud storage', software: 'Apps and software', news: 'News and reading', gaming: 'Gaming',
  fitness: 'Fitness and wellness', delivery: 'Delivery memberships', shopping: 'Shopping memberships', mealkit: 'Meal kits', security: 'VPN and security',
  dating: 'Dating', learning: 'Learning', phone: 'Phone and internet', utilities: 'Utilities', insurance: 'Insurance', home: 'Home and family', other: 'Other',
};
export const BILL_CATEGORIES = new Set(['phone', 'utilities', 'insurance']);
export const KNOWN = [
  K('Netflix', 'video', '\\bNETFLIX'), K('Hulu', 'video', '\\bHULU'), K('Disney+', 'video', 'DISNEY ?(PLUS|\\+)|DISNEYPLUS'), K('Max', 'video', '\\bHBO ?MAX|\\bMAX\\.COM|\\bHBOMAX'),
  K('Peacock', 'video', '\\bPEACOCK'), K('Paramount+', 'video', '\\bPARAMOUNT'), K('Apple TV+', 'video', 'APPLE ?TV'), K('YouTube Premium', 'video', 'YOUTUBE ?(PREMIUM|MUSIC)|GOOGLE \\*YOUTUBE ?PREM'),
  K('YouTube TV', 'video', 'YOUTUBE ?TV|GOOGLE \\*YOUTUBE ?TV'), K('ESPN+', 'video', 'ESPN ?(PLUS|\\+)'), K('Crunchyroll', 'video', 'CRUNCHYROLL'), K('Starz', 'video', '\\bSTARZ'),
  K('Sling TV', 'video', '\\bSLING'), K('Fubo', 'video', '\\bFUBO'), K('Philo', 'video', '\\bPHILO\\b'), K('AMC+', 'video', 'AMC ?(PLUS|\\+)'), K('BritBox', 'video', 'BRITBOX'),
  K('Spotify', 'music', '\\bSPOTIFY'), K('Apple Music', 'music', 'APPLE ?MUSIC'), K('Pandora', 'music', '\\bPANDORA'), K('SiriusXM', 'music', 'SIRIUS ?XM'), K('Tidal', 'music', '\\bTIDAL'),
  K('Audible', 'music', '\\bAUDIBLE'), K('Amazon Music', 'music', 'AMAZON ?MUSIC'),
  K('iCloud+', 'cloud', '\\bICLOUD'), K('Google One', 'cloud', 'GOOGLE ?\\*? ?(GOOGLE )?ONE\\b|GOOGLE STORAGE'), K('Dropbox', 'cloud', '\\bDROPBOX'), K('Box', 'cloud', '\\bBOX\\.COM'),
  K('Apple', 'software', 'APPLE\\.COM ?/? ?BILL|APL ?\\*? ?ITUNES|ITUNES\\.COM', { tip: 'Apple bills App Store subscriptions and iCloud under one name. On an iPhone, Settings, then your name, then Subscriptions lists each one.' }),
  K('Google Play', 'software', 'GOOGLE ?\\*? ?(GOOGLE )?PLAY', { tip: 'Google Play bills app subscriptions under one name. In the Play Store app, tap your profile, then Payments and subscriptions.' }),
  K('Microsoft 365', 'software', 'MICROSOFT ?\\*? ?(365|OFFICE)|MSFT ?\\*'), K('Adobe', 'software', '\\bADOBE'), K('Canva', 'software', '\\bCANVA'), K('Notion', 'software', '\\bNOTION'),
  K('Midjourney', 'software', 'MIDJOURNEY'), K('Evernote', 'software', 'EVERNOTE'), K('Slack', 'software', '\\bSLACK\\b'), K('Squarespace', 'software', 'SQSP\\*|SQUARESPACE'), K('Wix', 'software', '\\bWIX\\.COM'), K('GoDaddy', 'software', 'GODADDY|DNH\\*GODADDY'), K('Shopify', 'software', '^SHOPIFY\\*|SHOPIFY \\*'), K('Etsy seller fees', 'software', 'ETSY\\.COM ?- ?SELLER|ETSY SELLER|ETSY.COM.*(BILL|FEES)'), K('YNAB', 'software', '\\bYNAB\\b|YOUNEEDABUDGET'), K('Rocket Money', 'software', 'ROCKET MONEY|TRUEBILL'), K('Deezer', 'music', 'DEEZER'), K('WeightWatchers', 'fitness', '\\bWW INTERNATIONAL|WEIGHTWATCHERS|\\bWW\\.COM'), K('Ring', 'security', '\\bRING (YEARLY|MONTHLY|PROTECT|BASIC)|RING\\.COM'), K("Sam's Club", 'shopping', 'SAMS ?CLUB (MEMBERSHIP|MEMBER|RENEWAL)|SAMSCLUB\\.COM MEMB'),
  K('ChatGPT', 'software', 'OPENAI|CHATGPT'), K('Claude', 'software', 'ANTHROPIC|CLAUDE\\.AI'), K('GitHub', 'software', '\\bGITHUB'), K('Zoom', 'software', '\\bZOOM\\.(US|COM)|\\bZOOM VIDEO'),
  K('Grammarly', 'software', 'GRAMMARLY'), K('1Password', 'security', '1PASSWORD'), K('LastPass', 'security', 'LASTPASS'), K('NordVPN', 'security', 'NORDVPN|NORD ?SEC'),
  K('ExpressVPN', 'security', 'EXPRESSVPN'), K('Surfshark', 'security', 'SURFSHARK'), K('Norton', 'security', '\\bNORTON'), K('McAfee', 'security', 'MCAFEE'),
  K('New York Times', 'news', 'NYTIMES|NY ?TIMES|NEW ?YORK ?TIMES'), K('Wall Street Journal', 'news', '\\bWSJ\\b|WALL ?STREET ?J|DOW ?JONES'), K('Washington Post', 'news', 'WASHINGTON ?POST|WASHPOST'),
  K('Medium', 'news', '\\bMEDIUM\\.COM|\\bMEDIUM MEMBER'), K('Substack', 'news', 'SUBSTACK'), K('Kindle Unlimited', 'news', 'KINDLE ?(UNLTD|UNLIMITED)'), K('Scribd', 'news', 'SCRIBD'), K('Patreon', 'other', 'PATREON'),
  K('Xbox Game Pass', 'gaming', 'XBOX'), K('PlayStation Plus', 'gaming', 'PLAYSTATION|SONY ?INTERACTIVE'), K('Nintendo Switch Online', 'gaming', 'NINTENDO'), K('Discord Nitro', 'gaming', 'DISCORD'), K('Twitch', 'gaming', '\\bTWITCH'), K('EA Play', 'gaming', '\\bEA ?\\*|EA PLAY|ELECTRONIC ARTS'),
  K('Planet Fitness', 'fitness', 'PLANET ?FIT'), K('LA Fitness', 'fitness', '\\bLA ?FITNESS'), K('24 Hour Fitness', 'fitness', '24 ?HOUR ?FIT'), K('Anytime Fitness', 'fitness', 'ANYTIME ?FIT'), K('Equinox', 'fitness', 'EQUINOX'),
  K('Crunch Fitness', 'fitness', 'CRUNCH ?FIT'), K('Peloton', 'fitness', 'PELOTON'), K('ClassPass', 'fitness', 'CLASSPASS'), K('Strava', 'fitness', '\\bSTRAVA'), K('Noom', 'fitness', '\\bNOOM'),
  K('Calm', 'fitness', '\\bCALM\\.COM|\\bCALM APP'), K('Headspace', 'fitness', 'HEADSPACE'), K('MyFitnessPal', 'fitness', 'MYFITNESSPAL'), K('WeightWatchers', 'fitness', 'WEIGHT ?WATCHERS|\\bWW ?INTL'),
  K('DashPass', 'delivery', 'DASHPASS|DOORDASH ?\\*?DASHPASS', { related: '\\bDOORDASH|\\bDD ?\\*', relatedName: 'DoorDash' }),
  K('Uber One', 'delivery', 'UBER ?\\*? ?ONE|UBERONE', { related: '\\bUBER', relatedName: 'Uber' }),
  K('Instacart+', 'delivery', 'INSTACART ?\\+|INSTACART ?(PLUS|MEMBERSHIP|EXPRESS)', { related: 'INSTACART', relatedName: 'Instacart' }),
  K('Grubhub+', 'delivery', 'GRUBHUB ?(\\+|PLUS)', { related: 'GRUBHUB', relatedName: 'Grubhub' }),
  K('Lyft Pink', 'delivery', 'LYFT ?\\*? ?PINK', { related: '\\bLYFT', relatedName: 'Lyft' }),
  K('Amazon Prime', 'shopping', 'AMAZON ?PRIME|AMZN ?PRIME|PRIME ?VIDEO|PRIME MEMBERSHIP', { related: '\\bAMAZON|\\bAMZN', relatedName: 'Amazon' }),
  K('Walmart+', 'shopping', 'WALMART ?(\\+|PLUS)|WMT ?PLUS', { related: 'WALMART|WAL-MART|WM SUPERCENTER', relatedName: 'Walmart' }),
  K('Costco membership', 'shopping', 'COSTCO.*(MEMBER|RENEW|ANNUAL)', { related: '\\bCOSTCO', relatedName: 'Costco' }),
  K("Sam's Club membership", 'shopping', 'SAMS? ?CLUB.*(MEMBER|RENEW)', { related: 'SAMS ?CLUB', relatedName: "Sam's Club" }),
  K('HelloFresh', 'mealkit', 'HELLO ?FRESH'), K('Blue Apron', 'mealkit', 'BLUE ?APRON'), K('Factor', 'mealkit', '\\bFACTOR ?(75|MEALS)'), K('Home Chef', 'mealkit', 'HOME ?CHEF'), K('Green Chef', 'mealkit', 'GREEN ?CHEF'),
  K('Tinder', 'dating', '\\bTINDER'), K('Bumble', 'dating', '\\bBUMBLE'), K('Hinge', 'dating', '\\bHINGE'), K('Match', 'dating', 'MATCH\\.COM|MATCH ?GROUP'),
  K('Duolingo', 'learning', 'DUOLINGO'), K('Coursera', 'learning', 'COURSERA'), K('MasterClass', 'learning', 'MASTERCLASS'), K('Skillshare', 'learning', 'SKILLSHARE'), K('LinkedIn Premium', 'learning', 'LINKEDIN'),
  K('Verizon', 'phone', '\\bVERIZON|\\bVZW'), K('T-Mobile', 'phone', 'T-?MOBILE'), K('AT&T', 'phone', '\\bAT ?& ?T\\b|\\bATT\\b|\\bATT\\*'), K('Xfinity', 'phone', 'XFINITY|COMCAST'), K('Spectrum', 'phone', '\\bSPECTRUM'),
  K('Cox', 'phone', '\\bCOX ?(COMM|CABLE)'), K('Mint Mobile', 'phone', 'MINT ?MOBILE'), K('Visible', 'phone', '\\bVISIBLE\\b'), K('Google Fi', 'phone', 'GOOGLE ?\\*? ?FI\\b'),
  K('Electric', 'utilities', 'EDISON|PG ?& ?E|DUKE ?ENERGY|CON ?ED|ELECTRIC|POWER ?CO'), K('Gas', 'utilities', 'SOCALGAS|SO ?CAL ?GAS|GAS ?CO\\b|NATURAL ?GAS'), K('Water', 'utilities', '\\bWATER\\b|\\bH2O'),
  K('GEICO', 'insurance', '\\bGEICO'), K('Progressive', 'insurance', 'PROGRESSIVE'), K('State Farm', 'insurance', 'STATE ?FARM'), K('Allstate', 'insurance', 'ALLSTATE'), K('Lemonade', 'insurance', 'LEMONADE'),
  K('Ring', 'home', '\\bRING ?(\\.COM|PROTECT|BASIC|PLAN)'), K('SimpliSafe', 'home', 'SIMPLISAFE'), K('ADT', 'home', '\\bADT\\b'), K('Life360', 'home', 'LIFE360'),
];
// Recurring money that isn't a subscription: transfers, card payments, pay, cash.
const NOT_SUBSCRIPTION = /\b(TRANSFER|XFER|ZELLE|VENMO|CASH ?APP|PAYROLL|DIRECT ?DEP|ATM|WITHDRAWAL|DEPOSIT|PAYMENT ?(TO|THANK)|THANK ?YOU|AUTOPAY|AUTO ?PAY|ONLINE ?PAYMENT|CARD ?PAYMENT|INTEREST|DIVIDEND|REFUND|CHECK ?\d|MORTGAGE|LOAN|SAVINGS|IRS|TAX ?REF)/;

export function knownService(desc) {
  const u = String(desc || '').toUpperCase();
  for (const k of KNOWN) if (k.re.test(u)) return k;
  return null;
}

// "SQ *BLUE BOTTLE COF 4821 OAKLAND CA 12/03" -> "BLUE BOTTLE COF"
export function cleanMerchant(desc) {
  let s = ' ' + String(desc || '').toUpperCase() + ' ';
  s = s.replace(/PURCHASE AUTHORI[ZS]ED ON \d{1,2}\/\d{1,2}/g, ' ');
  s = s.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ');
  s = s.replace(/\b(POS|DEBIT ?CARD|DEBIT|DBT|CHECKCARD|CHECK ?CARD|PURCHASE|RECURRING|RECUR|PAYMENT|ACH|ONLINE|PREAUTHORIZED|PRE-AUTHORIZED|VISA|MASTERCARD|CRD|CARD ?\d*|WEB ?ID:?|PPD ?ID:?|ID:)\b/g, ' ');
  s = s.replace(/\b(SQ|TST|SP|PP|PY|IN|PAYPAL|GOOGLE|APL|FS|CKO|DD|BT|EB|ZTL)\s?\*/g, ' ');
  s = s.replace(/\*/g, ' ');
  s = s.replace(/https?:\/\/\S+/g, ' ').replace(/\bWWW\./g, ' ').replace(/\.(COM|NET|ORG|IO|CO|TV|APP)\b/g, ' ');
  s = s.replace(/\+?\d[\d-]{6,}\d/g, ' '); // phone numbers and long refs
  s = s.replace(/#\s?\d+/g, ' ');
  s = s.replace(/\b[A-Z]*\d[A-Z\d]{3,}\b/g, ' '); // tokens mixing letters and digits
  s = s.replace(/\b\d+\b/g, ' ');
  s = s.replace(/[^A-Z&' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  let words = s.split(' ').filter(Boolean);
  // drop a trailing US state code and the city before it when there are enough words
  if (words.length >= 2 && US_STATES.has(words[words.length - 1])) words = words.slice(0, -1);
  words = words.filter(w => !['INC', 'LLC', 'LTD', 'CO', 'CORP', 'THE', 'USA', 'US'].includes(w));
  return words.slice(0, 3).join(' ') || String(desc || '').toUpperCase().slice(0, 24).trim();
}
const US_STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
export function titleCase(s) { return s.toLowerCase().replace(/\b([a-z])/g, (m, c) => c.toUpperCase()).replace(/\bAnd\b/g, 'and'); }

// ---------- bank files ----------
const pickCol = (headers, names) => {
  const lower = headers.map(h => h.toLowerCase().trim());
  for (const n of names) { const k = lower.indexOf(n); if (k !== -1) return headers[k]; }
  for (const n of names) { const k = lower.findIndex(h => h.includes(n)); if (k !== -1) return headers[k]; }
  return null;
};
// "Debit/Credit" or "Credit Debit Indicator" says which way the money went; it doesn't hold an amount
const WHICH_WAY = /indicator|^(debit|dr)\s*(\/|or)\s*(credit|cr)$|^(credit|cr)\s*(\/|or)\s*(debit|dr)$/i;
export function detectBankColumns(all) {
  const way = all.find(h => WHICH_WAY.test(h.trim())), headers = all.filter(h => h !== way);
  const c = bankColumns(headers); if (way) c.type = way; return c;
}
function bankColumns(headers) {
  return {
    date: pickCol(headers, ['transaction date', 'trans. date', 'trans date', 'date', 'posting date', 'posted date', 'post date', 'booking date', 'value date', 'buchungstag', 'datum', 'fecha', 'date opération', 'date de l\'opération', 'data']),
    desc: pickCol(headers, ['description', 'transaction description', 'original description', 'payee', 'name', 'details', 'narrative', 'memo', 'description 1', 'verwendungszweck', 'beschreibung', 'buchungstext', 'libellé', 'libelle', 'concepto', 'omschrijving', 'descrizione']),
    merchant: pickCol(headers, ['merchant', 'merchant name']),
    amount: pickCol(headers, ['amount', 'amount (usd)', 'transaction amount', 'amt', 'cad$', 'usd$', 'betrag', 'montant', 'importe', 'bedrag', 'importo']),
    debit: pickCol(headers, ['debit', 'debit amount', 'withdrawal', 'withdrawals', 'money out', 'paid out', 'outflow']),
    credit: pickCol(headers, ['credit', 'credit amount', 'deposit', 'deposits', 'money in', 'paid in', 'inflow']),
    type: pickCol(headers, ['type', 'transaction type']),
    state: pickCol(headers, ['state', 'status', 'transaction status']),
  };
}
const MONEY_IN = /PAYROLL|DIRECT ?DEP|DEPOSIT|PAYMENT ?(THANK|RECEIVED)|THANK ?YOU|AUTOPAY PAYMENT|REFUND|INTEREST ?PAID|CASHBACK|REWARD/;
// Which sign means money going out? Banks disagree: checking exports show charges as negative, many card exports as positive.
export function detectPolarity(records, cols) {
  if (!cols.amount) return 'negative';
  let inNeg = 0, inPos = 0, neg = 0, pos = 0;
  for (const r of records) {
    const a = parseMoney(r[cols.amount]);
    if (!a) continue;
    const d = String(r[cols.desc] || '').toUpperCase();
    const t = String(cols.type ? r[cols.type] : '').toUpperCase();
    if (a < 0) neg++; else pos++;
    // a card payment (Revolut, Monzo) is a purchase; a bare "Payment" on a card statement is money in
    const spend = /SALE|DEBIT|PURCHASE|CARD[ _]PAYMENT/.test(t);
    if (spend) { if (a < 0) inPos++; else inNeg++; }
    else if (MONEY_IN.test(d) || /CREDIT|PAYMENT|RETURN|REFUND|TOP.?UP/.test(t)) { if (a < 0) inNeg++; else inPos++; }
  }
  if (inNeg + inPos >= 2) return inPos >= inNeg ? 'negative' : 'positive';
  return neg >= pos ? 'negative' : 'positive';
}
// -> [{date, desc, merchantRaw, amount (positive = money out), file}]
// Some banks put a summary block above the real header (Bank of America) or leave the header out (Wells Fargo).
export function locateTable(rows) {
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const c = detectBankColumns(rows[i].map(x => x.trim()));
    if (c.date && (c.amount || c.debit) && (c.desc || c.merchant) && !rows[i].some(x => parseDate(x))) return { headerRow: i, rows: rows.slice(i) };
  }
  // no header: guess columns from the values
  const sample = rows.slice(0, 60);
  const width = Math.max(...sample.map(r => r.length));
  const score = (k, test) => sample.filter(r => test((r[k] || '').trim())).length / sample.length;
  let dateCol = -1, amtCol = -1, descCol = -1, best = 0;
  for (let k = 0; k < width; k++) { const sc = score(k, v => !!parseDate(v)); if (sc > best) { best = sc; dateCol = k; } }
  if (best < 0.8) return { headerRow: -1, rows };
  best = 0;
  for (let k = 0; k < width; k++) { if (k === dateCol) continue; const sc = score(k, v => /^[-+(]?\$?\d[\d,]*\.\d{2}\)?$/.test(v)); if (sc > best) { best = sc; amtCol = k; } }
  let longest = 0;
  for (let k = 0; k < width; k++) { if (k === dateCol || k === amtCol) continue; const len = sample.reduce((a, r) => a + (r[k] || '').length, 0); if (len > longest) { longest = len; descCol = k; } }
  if (amtCol < 0 || descCol < 0) return { headerRow: -1, rows };
  const header = Array.from({ length: width }, (_, k) => k === dateCol ? 'Date' : k === amtCol ? 'Amount' : k === descCol ? 'Description' : 'Column ' + (k + 1));
  return { headerRow: -1, synthetic: true, rows: [header, ...rows] };
}
// OFX / QFX (Quicken, many banks' "Web Connect" download): one <STMTTRN> block per transaction.
// Version 1 files are SGML and often leave tags unclosed, so read each tag up to the next "<".
export function isOFX(text) { return /<OFX>|OFXHEADER/i.test(text.slice(0, 2000)); }
export function readOFX(text, fileName) {
  const txns = [];
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  const tag = (b, t) => { const m = b.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
  for (const raw of blocks) {
    const b = raw.split(/<\/STMTTRN>/i)[0];
    const d = tag(b, 'DTPOSTED') || tag(b, 'DTUSER');
    const m = d.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m) continue;
    const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const amt = parseFloat(tag(b, 'TRNAMT').replace(',', '.'));
    if (!isFinite(amt)) continue;
    const name = tag(b, 'NAME'), memo = tag(b, 'MEMO');
    const desc = [name, memo].filter(Boolean).join(' ').replace(/&amp;/g, '&');
    txns.push({ date, desc, merchantRaw: name || desc, amount: Math.round(-amt * 100) / 100, file: fileName });
  }
  return { txns, cols: { ofx: true }, headers: [], polarity: 'negative', warnings: txns.length ? [] : [`No transactions found in ${fileName}.`] };
}
export function readBankFile(text, fileName, override = {}) {
  if (isOFX(text)) return readOFX(text, fileName);
  const located = locateTable(parseCSV(text));
  const { headers, records } = toObjects(located.rows);
  const cols = { ...detectBankColumns(headers), ...override.cols };
  const warnings = [];
  if (!cols.date || !(cols.amount || cols.debit) || !(cols.desc || cols.merchant)) {
    return { txns: [], cols, headers, warnings: [`Couldn't find the date, description and amount columns in ${fileName}. Pick them below.`], needsMapping: true };
  }
  const polarity = override.polarity || detectPolarity(records, cols);
  // every amount without a minus, and a column that says debit or credit
  const wayOf = (r) => { const t = String(cols.type ? r[cols.type] : '').trim(); return /^(debit|dr|d|withdrawal|expense|money out|out)$/i.test(t) ? 1 : /^(credit|cr|c|deposit|income|money in|in)$/i.test(t) ? -1 : 0; };
  const withAmt = cols.amount ? records.filter(r => parseMoney(r[cols.amount])) : [];
  const byType = !override.polarity && withAmt.length > 0 && withAmt.every(r => parseMoney(r[cols.amount]) > 0 && wayOf(r)) && withAmt.some(r => wayOf(r) > 0);
  const txns = [];
  let bad = 0;
  const order = override.dateOrder || detectDateOrder(records.map(r => r[cols.date]));
  if (order === 'dmy') warnings.push(`Dates in ${fileName} were read as day/month/year.`);
  let failed = 0;
  for (const r of records) {
    // Revolut, Wise and others list declined and reversed payments too; no money moved
    if (cols.state && /declin|revert|revers|fail|cancel|void|reject/i.test(r[cols.state] || '')) { failed++; continue; }
    const date = parseDate(r[cols.date], order);
    if (!date) { bad++; continue; }
    let out;
    if (cols.debit && (r[cols.debit] || '').trim() !== '') out = Math.abs(parseMoney(r[cols.debit]));
    else if (cols.credit && (r[cols.credit] || '').trim() !== '' && !(cols.amount && r[cols.amount])) out = -Math.abs(parseMoney(r[cols.credit]));
    else if (cols.amount) { const a = parseMoney(r[cols.amount]); out = byType ? wayOf(r) * a : polarity === 'negative' ? -a : a; }
    else continue;
    const desc = (r[cols.desc] || '').trim();
    const merch = cols.merchant ? (r[cols.merchant] || '').trim() : '';
    txns.push({ date, desc: desc || merch, merchantRaw: merch || desc, amount: Math.round(out * 100) / 100, file: fileName });
  }
  const curCol = headers.find(h => /^(currency|local currency|currency code)$/i.test(h.trim()));
  if (curCol) {
    const curs = [...new Set(records.map(r => String(r[curCol] || '').trim().toUpperCase()).filter(c => /^[A-Z]{3}$/.test(c)))];
    if (curs.length > 1) warnings.push(`${fileName} has charges in more than one currency (${curs.join(', ')}). The tool adds the amounts as they are, without converting.`);
  }
  if (failed) warnings.push(`${failed} declined or reversed payment${failed > 1 ? 's' : ''} in ${fileName} ${failed > 1 ? 'were' : 'was'} left out.`);
  if (bad) warnings.push(`${bad} row${bad > 1 ? 's' : ''} in ${fileName} had no date the tool could read and ${bad > 1 ? 'were' : 'was'} skipped.`);
  return { txns, cols, headers, polarity, dateOrder: order, warnings };
}

// ---------- recurring detection ----------
// Combine several files. Rows in a later file that exactly match a row already loaded
// (same date, amount and description) are treated as overlap between two exports
// of the same account and dropped. Repeats inside one file are kept.
export function mergeFiles(files) {
  const seen = new Map(), out = [], skipped = [];
  for (const f of files) {
    const key = t => `${ymd(t.date)}|${t.amount.toFixed(2)}|${String(t.desc).trim().toLowerCase()}`;
    const mine = new Map(); let skip = 0;
    for (const t of f.txns) {
      const k = key(t);
      if ((seen.get(k) || 0) > 0) { seen.set(k, seen.get(k) - 1); skip++; continue; }
      out.push(t); mine.set(k, (mine.get(k) || 0) + 1);
    }
    for (const [k, n] of mine) seen.set(k, (seen.get(k) || 0) + n);
    if (skip) skipped.push({ name: f.name, count: skip });
  }
  return { txns: out, skipped };
}

export const CADENCES = [
  { key: 'weekly', label: 'Weekly', days: 7, tol: 1.5 },
  { key: 'biweekly', label: 'Every 2 weeks', days: 14, tol: 2.5 },
  { key: 'monthly', label: 'Monthly', days: 30.44, tol: 4 },
  { key: 'bimonthly', label: 'Every 2 months', days: 60.88, tol: 7 },
  { key: 'quarterly', label: 'Every 3 months', days: 91.31, tol: 10 },
  { key: 'semiannual', label: 'Every 6 months', days: 182.6, tol: 15 },
  { key: 'yearly', label: 'Yearly', days: 365.25, tol: 21 },
];
const MONTHS_PER = { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, yearly: 12 };
// Next charge date k cycles on. Calendar-month cycles keep the day of the month (Jan 31 -> Feb 28 -> Mar 31).
export function addCycles(date, cad, k = 1, anchorDay = date.getUTCDate()) {
  const mp = MONTHS_PER[cad.key];
  if (!mp) return new Date(date.getTime() + Math.round(cad.days * k) * DAY);
  const y = date.getUTCFullYear(), m = date.getUTCMonth() + mp * k;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(anchorDay, last)));
}
function fitCadence(dates) {
  if (dates.length < 2) return null;
  const iv = [];
  for (let i = 1; i < dates.length; i++) iv.push((dates[i] - dates[i - 1]) / DAY);
  let best = null;
  for (const c of CADENCES) {
    let ok = 0, single = 0, missed = 0;
    for (const v of iv) {
      const k = Math.max(1, Math.round(v / c.days));
      if (k <= 3 && Math.abs(v - k * c.days) <= c.tol * Math.sqrt(k)) { ok++; if (k === 1) single++; else missed += k - 1; }
    }
    const score = ok / iv.length;
    if (score >= 0.75 && single / iv.length >= 0.6) {
      const cand = { ...c, score, missed };
      if (!best || cand.score > best.score + 0.05 || (Math.abs(cand.score - best.score) <= 0.05 && cand.days > best.days)) best = cand;
    }
  }
  return best;
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sameAmount = (a, b) => Math.abs(a - b) <= Math.max(0.02, 0.03 * Math.max(a, b));

function stepConsistency(amounts) {
  if (amounts.length < 2) return 1;
  let same = 0;
  for (let i = 1; i < amounts.length; i++) if (sameAmount(amounts[i], amounts[i - 1])) same++;
  return same / (amounts.length - 1);
}
function cv(a) { const m = a.reduce((x, y) => x + y, 0) / a.length; if (!m) return 0; const v = a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length; return Math.sqrt(v) / m; }

// Collapse same-day duplicates of the same amount into one charge but remember them.
function dedupeSameDay(charges) {
  const out = [];
  for (const c of charges) {
    const prev = out[out.length - 1];
    if (prev && prev.date.getTime() === c.date.getTime() && sameAmount(prev.amount, c.amount)) { prev.dupes = (prev.dupes || 1) + 1; continue; }
    out.push({ ...c });
  }
  return out;
}

function evaluateSeries(charges, known) {
  const cs = dedupeSameDay(charges);
  // charges a few days apart in a monthly-or-slower series count as "charged twice", not a new cycle
  const merged = [];
  for (const c of cs) {
    const prev = merged[merged.length - 1];
    if (prev && (c.date - prev.date) / DAY <= 3 && sameAmount(prev.amount, c.amount)) { prev.doubleCharged = (prev.doubleCharged || []).concat([c]); continue; }
    merged.push(c);
  }
  const dates = merged.map(c => c.date.getTime());
  const cad = fitCadence(dates);
  if (!cad) return null;
  if (cad.days < 28 && merged.some(c => c.doubleCharged)) return null;
  const amounts = merged.map(c => c.amount);
  const isBillCat = known && BILL_CATEGORIES.has(known.category);
  const steady = stepConsistency(amounts) >= 0.6;
  const variability = cv(amounts);
  let kind = 'subscription';
  if (isBillCat || (!known && !steady && variability < 0.45)) kind = 'bill';
  if (!steady && !known && (variability >= 0.45 || cad.days < 28)) return null;
  if (!known && !steady && merged.length < 4) return null;
  const minCount = known ? 2 : (cad.days >= 180 ? 2 : 3);
  if (merged.length < minCount) return null;
  if (!known && cad.days >= 180 && !sameAmount(amounts[0], amounts[amounts.length - 1])) return null;
  const confidence = known || (merged.length >= 4 && cad.score >= 0.9 && steady) ? 'high' : 'medium';
  return { cad, charges: merged, kind, confidence, steady };
}

function splitByAmount(charges) {
  const sorted = [...charges].sort((a, b) => a.amount - b.amount);
  const clusters = [];
  for (const c of sorted) {
    const cl = clusters[clusters.length - 1];
    if (cl && sameAmount(cl[cl.length - 1].amount, c.amount)) cl.push(c); else clusters.push([c]);
  }
  return clusters.map(cl => cl.sort((a, b) => a.date - b.date));
}

// Main entry. txns: from readBankFile, possibly several files combined.
export function findRecurring(txns, opts = {}) {
  const all = [...txns].sort((a, b) => a.date - b.date);
  if (!all.length) return { series: [], asOf: null, from: null };
  const asOf = opts.asOf || all[all.length - 1].date;
  const from = all[0].date;
  const groups = new Map();
  for (const t of all) {
    if (t.amount <= 0) continue; // money in or refunds
    const u = (t.merchantRaw + ' ' + t.desc).toUpperCase();
    const known = knownService(t.merchantRaw) || knownService(t.desc);
    if (!known && NOT_SUBSCRIPTION.test(u)) continue;
    const key = known ? 'k:' + known.name : 'm:' + cleanMerchant(t.merchantRaw || t.desc);
    let g = groups.get(key);
    if (!g) { g = { key, known, name: known ? known.name : titleCase(cleanMerchant(t.merchantRaw || t.desc)), charges: [] }; groups.set(key, g); }
    g.charges.push(t);
  }
  const series = [];
  const candidates = [];
  const force = opts.force || new Set();
  for (const g of groups.values()) {
    const before = series.length;
    detectGroup(g);
    if (series.length > before) continue;
    // nothing found: if some amount repeats, offer it as "maybe recurring", and count it if the user said so
    const exact = new Map();
    for (const c of g.charges) { const k = Math.round(c.amount * 100); exact.set(k, (exact.get(k) || []).concat([c])); }
    const biggest = [...exact.values()].sort((a, b) => b.length - a.length)[0];
    if (!biggest) continue;
    // one charge from a service we know, a while back: likely a yearly plan that renews (the easiest kind to forget)
    const lone = biggest.length === 1 && g.charges.length === 1 && g.known && !BILL_CATEGORIES.has(g.known.category) && biggest[0].amount >= 20 && (asOf - biggest[0].date) / DAY >= 60;
    if (biggest.length < 2 && !lone) continue;
    if (!force.has(g.key) && g.charges.length - biggest.length > biggest.length) continue; // mostly other amounts: everyday shopping
    if (force.has(g.key)) {
      const dates = biggest.map(c => c.date.getTime());
      const iv = []; for (let i = 1; i < dates.length; i++) iv.push((dates[i] - dates[i - 1]) / DAY);
      const med = median(iv);
      const cad = dates.length === 1 ? CADENCES.find(c => c.key === 'yearly') : fitCadence(dates) || CADENCES.reduce((b, c) => Math.abs(c.days - med) < Math.abs(b.days - med) ? c : b, CADENCES[0]);
      series.push(build(g, { cad: { ...cad, score: 0 }, charges: dedupeSameDay(biggest), kind: 'subscription', confidence: 'yours', steady: true }, g.name));
    } else if (!NOT_SUBSCRIPTION.test(g.name.toUpperCase())) {
      candidates.push({ key: g.key, name: g.name, yearly: lone, renews: lone ? addCycles(biggest[0].date, CADENCES.find(c => c.key === 'yearly'), 1) : null, count: biggest.length, amount: biggest[biggest.length - 1].amount, last: biggest[biggest.length - 1].date, sample: biggest[biggest.length - 1].desc, others: g.charges.length - biggest.length });
    }
  }
  function detectGroup(g) {
    const whole = evaluateSeries(g.charges, g.known);
    // The same monthly service paid twice (two accounts, or one on the card and one on checking) looks like
    // a charge every two weeks. Split by day of the month and see if it is really two monthly plans.
    if (whole && whole.cad.days <= 14 && g.charges.length >= 6) {
      const day = (c) => c.date.getUTCDate();
      const circ = (a, b) => { const x = Math.abs(a - b); return Math.min(x, 31 - x); };
      const d0 = day(g.charges[0]), other = g.charges.find(c => circ(day(c), d0) >= 7);
      if (other) {
        const d1 = day(other);
        const A = g.charges.filter(c => circ(day(c), d0) <= circ(day(c), d1)), B = g.charges.filter(c => circ(day(c), d0) > circ(day(c), d1));
        const ea = A.length >= 3 && evaluateSeries(A, g.known), eb = B.length >= 3 && evaluateSeries(B, g.known);
        const tight = (cl, d) => cl.every(c => circ(day(c), d) <= 4); // a real every-two-weeks charge drifts through the month
        if (ea && eb && ea.cad.key === 'monthly' && eb.cad.key === 'monthly' && tight(A, d0) && tight(B, d1)) {
          const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
          [[ea, d0], [eb, d1]].forEach(([e, d], i) => { const b = build(g, e, `${g.name} · around the ${ord(d)}`, i); b.twin = true; series.push(b); });
          return;
        }
      }
    }
    // Several plans billed under one name (Apple, Google, a gym's monthly fee plus its yearly fee) show up as
    // groups of amounts that run at the same time. A price change shows up as groups that follow each other.
    const clusters = splitByAmount(g.charges).filter(cl => cl.length >= 2);
    const valid = clusters.filter(cl => evaluateSeries(cl, g.known));
    const overlapping = !(whole && whole.kind === 'bill') && valid.some(cl => cl.length >= 3) &&
      valid.some((a, i) => valid.some((b, j) => j > i && a[0].date <= b[b.length - 1].date && b[0].date <= a[a.length - 1].date));
    const coverage = whole ? whole.charges.length / dedupeSameDay(g.charges).length : 0;
    if (whole && !overlapping && (coverage >= 0.8 || g.charges.length <= 3)) { series.push(build(g, whole, g.name)); return; }
    const minLen = g.known ? 2 : 3; // a busy shop paid the same amount twice by chance is not a subscription
    const found = clusters.filter(cl => cl.length >= minLen).map(cl => evaluateSeries(cl, g.known)).filter(Boolean);
    if (found.length) {
      found.sort((a, b) => a.charges[0].date - b.charges[0].date);
      const chains = [];
      for (const f of found) {
        const prev = chains.find(ch => ch.cad.key === f.cad.key && ch.charges[ch.charges.length - 1].date < f.charges[0].date && Math.abs((f.charges[0].date - ch.charges[ch.charges.length - 1].date) / DAY - f.cad.days) <= f.cad.tol * 2);
        if (prev) { prev.charges = prev.charges.concat(f.charges); } else chains.push({ ...f });
      }
      chains.forEach((ch, i) => series.push(build(g, ch, chains.length > 1 ? `${g.name} · ${ch.cad.label.toLowerCase()} ${fmtPlain(ch.charges[ch.charges.length - 1].amount)}` : g.name, i)));
    } else if (whole && (g.known || whole.charges.length >= 3)) series.push(build(g, whole, g.name));
  }
  function build(g, ev, name, i = 0) {
    const ch = ev.charges;
    const last = ch[ch.length - 1];
    const lastAmount = last.amount;
    // anchor on the most common day of the month the plan has charged on
    const dayCounts = {}; for (const c of ch.slice(-6)) dayCounts[c.date.getUTCDate()] = (dayCounts[c.date.getUTCDate()] || 0) + 1;
    const anchorDay = +Object.entries(dayCounts).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    const nextDate = addCycles(last.date, ev.cad, 1, anchorDay);
    const graceDays = ev.cad.days * 1.5 + 7;
    const active = (asOf - last.date) / DAY <= graceDays;
    const typical = ev.kind === 'bill' ? median(ch.slice(-6).map(c => c.amount)) : lastAmount;
    const yearly = typical * 365.25 / ev.cad.days;
    const changes = [];
    for (let k = 1; k < ch.length; k++) {
      if (!sameAmount(ch[k].amount, ch[k - 1].amount) && ev.kind === 'subscription') {
        const holds = k + 1 >= ch.length || sameAmount(ch[k + 1].amount, ch[k].amount);
        if (holds) changes.push({ date: ch[k].date, from: ch[k - 1].amount, to: ch[k].amount });
      }
    }
    return {
      id: g.key + '#' + i, key: g.key, name, category: g.known ? g.known.category : (ev.kind === 'bill' ? 'utilities' : 'other'), known: !!g.known, related: g.known?.related ? new RegExp(g.known.related) : null, relatedName: g.known?.relatedName, tip: g.known?.tip || '',
      kind: ev.kind, cadence: ev.cad, confidence: ev.confidence, charges: ch, first: ch[0].date, last: last.date, lastAmount, typical, nextDate, active,
      monthly: yearly / 12, yearly, paidInFile: ch.reduce((a, c) => a + c.amount * (1 + (c.doubleCharged ? c.doubleCharged.length : 0)), 0) + ch.reduce((a, c) => a + (c.dupes ? (c.dupes - 1) * c.amount : 0), 0),
      changes, sample: last.desc, flags: [],
    };
  }
  addFlags(series, all, asOf, from);
  series.sort((a, b) => (b.active - a.active) || (b.yearly - a.yearly));
  // most likely first: repeats that are the merchant's only charges, then by count
  candidates.sort((a, b) => ((b.others === 0) - (a.others === 0)) || b.count - a.count);
  return { series, asOf, from, candidates: candidates.slice(0, 40) };
}
let moneyFmt = (x) => '$' + x.toFixed(2);
// The app sets this to the chosen currency so flag texts match the rest of the page.
export function setMoneyFormat(f) { moneyFmt = f; }
const fmtPlain = (x) => moneyFmt(x);
const OVERLAP_CATS = new Set(['video', 'music', 'cloud', 'security', 'news', 'mealkit', 'dating', 'delivery']);

function addFlags(series, all, asOf, from) {
  const spanDays = (asOf - from) / DAY;
  const active = series.filter(s => s.active);
  for (const s of series) {
    const f = s.flags;
    if (!s.active) { f.push({ type: 'ended', text: `No charge since ${shortDate(s.last)}. Looks cancelled.` }); continue; }
    const lastChange = s.changes[s.changes.length - 1];
    if (lastChange && lastChange.to > lastChange.from && s.kind === 'subscription' && (asOf - lastChange.date) / DAY <= 400) {
      const extra = (lastChange.to - lastChange.from) * 365.25 / s.cadence.days;
      // a big jump after only the first few charges is usually an intro offer ending, not a price rise
      const before = s.charges.filter(c => c.date < lastChange.date).length;
      if (s.changes.length === 1 && before <= 3 && lastChange.to >= lastChange.from * 1.5) {
        f.push({ type: 'intro', text: `Intro price ended: ${fmtPlain(lastChange.from)} for the first ${before > 1 ? before + ' charges' : 'charge'}, ${fmtPlain(lastChange.to)} since ${shortDate(lastChange.date)}.` });
      } else f.push({ type: 'increase', text: `Price went up ${fmtPlain(lastChange.from)} → ${fmtPlain(lastChange.to)} on ${shortDate(lastChange.date)}, about ${fmtPlain(extra)} more a year.`, extraYearly: extra, pct: (lastChange.to - lastChange.from) / lastChange.from });
    }
    if (s.twin) { const twins = series.filter(x => x.key === s.key && x.twin && x.active); if (twins.length > 1) f.push({ type: 'twice', text: `You pay for ${s.name.replace(/ ·.*/, '')} ${twins.length === 2 ? 'twice' : twins.length + ' times'} a month: separate charges around different days. Two accounts, or one on a card and one on checking? Keeping one saves ${fmtPlain(s.yearly)} a year.` }); }
    for (const c of s.charges) if (c.doubleCharged || c.dupes > 1) f.push({ type: 'double', text: `Charged twice around ${shortDate(c.date)} (${fmtPlain(c.amount)} each). Worth asking for a refund.` });
    if (s.related && spanDays >= 45) {
      const window = Math.min(60, spanDays);
      const since = asOf.getTime() - window * DAY;
      const own = new Set(s.charges.flatMap(c => [c, ...(c.doubleCharged || [])]));
      const used = all.some(t => t.amount > 0 && t.date.getTime() >= since && !own.has(t) && s.related.test((t.merchantRaw + ' ' + t.desc).toUpperCase()) && !knownService(t.desc)?.name?.startsWith(s.name));
      if (!used) f.push({ type: 'unused', text: `No ${s.relatedName} spending in the last ${Math.round(window)} days of your file, but the membership is still billing.` });
    }
    if (s.charges.length <= 3 && (asOf - s.first) / DAY <= 75 && spanDays > 120) f.push({ type: 'new', text: `New: first charge ${shortDate(s.first)}. If this started as a free trial, check you meant to keep it.` });
    if (s.cadence.days >= 300 && (s.nextDate - asOf) / DAY <= 45 && s.nextDate >= asOf) f.push({ type: 'renewal', text: `Renews around ${shortDate(s.nextDate)} for about ${fmtPlain(s.lastAmount)}.` });
  }
  const byCat = new Map();
  for (const s of active) if (s.kind === 'subscription' && OVERLAP_CATS.has(s.category)) { const a = byCat.get(s.category) || []; a.push(s); byCat.set(s.category, a); }
  for (const [cat, list] of byCat) {
    const services = new Set(list.map(x => x.key)); // the same service paid twice is flagged on its own, not as an overlap
    if (services.size < 2) continue;
    for (const s of list) {
      const others = [...new Set(list.filter(x => x.key !== s.key).map(x => x.name.replace(/ · around.*/, '')))];
      s.flags.push({ type: 'overlap', text: `One of ${services.size} ${CATEGORIES[cat].toLowerCase()} services you pay for: ${others.join(', ')}.` });
    }
  }
}
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortDate(d) { return `${MON3[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; }

// ---------- summaries ----------
export function summarize(series, decisions = {}) {
  const act = series.filter(s => s.active);
  const subs = act.filter(s => s.kind === 'subscription');
  const bills = act.filter(s => s.kind === 'bill');
  const sum = (a, k) => a.reduce((x, s) => x + s[k], 0);
  const cancel = act.filter(s => decisions[s.id] === 'cancel');
  const flagged = act.filter(s => s.flags.some(f => ['increase', 'intro', 'unused', 'double', 'twice', 'overlap', 'new'].includes(f.type)));
  return {
    subsCount: subs.length, billsCount: bills.length,
    subsMonthly: sum(subs, 'monthly'), subsYearly: sum(subs, 'yearly'),
    billsMonthly: sum(bills, 'monthly'), billsYearly: sum(bills, 'yearly'),
    cancelYearly: sum(cancel, 'yearly'), cancelCount: cancel.length,
    increasesYearly: act.reduce((x, s) => x + (s.flags.find(f => f.type === 'increase')?.extraYearly || 0), 0),
    flaggedCount: flagged.length, ended: series.filter(s => !s.active),
  };
}
// Monthly totals of recurring charges over the file, for the trend chart.
export function monthlyTrend(series) {
  const m = new Map();
  for (const s of series) for (const c of s.charges) {
    const k = monthKey(c.date);
    const e = m.get(k) || { month: k, subs: 0, bills: 0 };
    const amt = c.amount * (1 + (c.doubleCharged ? c.doubleCharged.length : 0)) * (c.dupes || 1);
    if (s.kind === 'bill') e.bills += amt; else e.subs += amt;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => a.month < b.month ? -1 : 1);
}
export function upcoming(series, asOf, days = 45) {
  const end = asOf.getTime() + days * DAY;
  const out = [];
  for (const s of series) {
    if (!s.active) continue;
    const anchor = s.nextDate.getUTCDate();
    let k = 0, d = s.nextDate;
    while (d.getTime() < asOf.getTime() && k < 400) d = addCycles(s.nextDate, s.cadence, ++k, anchor); // a charge already overdue in the file
    for (; d.getTime() <= end && k < 400; d = addCycles(s.nextDate, s.cadence, ++k, anchor)) out.push({ date: d, s, amount: s.kind === 'bill' ? s.typical : s.lastAmount });
  }
  return out.sort((a, b) => a.date - b.date);
}
// Calendar file of the next expected charges, built locally.
export function toICS(items, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Subscription Cost Tracker//EN', 'CALSCALE:GREGORIAN'];
  items.forEach((it, i) => {
    const d = it.date.toISOString().slice(0, 10).replace(/-/g, '');
    const next = new Date(it.date.getTime() + DAY).toISOString().slice(0, 10).replace(/-/g, '');
    const text = `${it.s.name}: about ${fmtPlain(it.amount)}`.replace(/[,;\\]/g, m => '\\' + m);
    lines.push('BEGIN:VEVENT', `UID:sub-${i}-${d}@subscription-tracker`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`, `SUMMARY:${text}`, `DESCRIPTION:Expected ${it.s.cadence.label.toLowerCase()} charge`, 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
