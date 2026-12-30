// Makes the sample files. The business and everyone it pays are made up; the tax IDs are deliberately impossible ones.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { toCSV } from '../../business-tools/kit/kit.js';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../app/sample'); const p2 = (n) => String(n).padStart(2, '0');
const V = [ // name, category, method, account, months, day, amount(s)
  ['Marisol Vega', 'Contract labor', 'Check', 'Checking 4417', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 15, 640],
  ['Dave Okafor Electric', 'Repairs and maintenance', 'Check', 'Checking 4417', [3, 9], 11, [1450, 980]],
  ['D. Okafor Electric LLC', 'Repairs and maintenance', 'Zelle', 'Checking 4417', [11], 20, 760],
  ['Bright Lane Studio', 'Advertising and marketing', 'Credit card', 'Visa 7781', [2, 4, 6, 8, 10], 9, 900],
  ['Bright Lane Studio', 'Advertising and marketing', 'ACH', 'Checking 4417', [12], 4, 850],
  ['Harbor Realty Partners', 'Rent', 'ACH', 'Checking 4417', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 1, 3150],
  ['Nguyen & Pratt Law Corp', 'Legal and professional', 'Check', 'Checking 4417', [5, 6], 22, [1800, 1200]],
  ['Coastline Cleaning Inc', 'Janitorial cleaning', 'Check', 'Checking 4417', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 28, 380],
  ['Theo Lindqvist', 'Entertainment music', 'Venmo', 'Venmo', [5, 6, 7, 8, 9], 23, 450],
  ['Theo Lindqvist', 'Entertainment music', 'Cash', 'Checking 4417', [10, 11, 12], 18, 450],
  ['Priya Raman', 'Bookkeeping', 'Zelle', 'Checking 4417', [3, 6, 9, 12], 8, 460],
  ['Sam Whitfield', 'Contract labor', 'Check', 'Checking 4417', [7, 8], 14, [520, 610]],
  ['Sysco Los Angeles', 'Food purchases', 'ACH', 'Checking 4417', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 12, 2410.55],
  ['So Cal Edison', 'Utilities', 'ACH', 'Checking 4417', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 9, 322.18],
  ['State Farm Insurance', 'Insurance', 'Credit card', 'Visa 7781', [1, 7], 3, 1284],
  ['Gulf & Bay Refrigeration', 'Repairs and maintenance', 'Check', 'Checking 4417', [8], 6, 2365],
];
const rows = []; let ck = 1201;
for (const [name, cat, how, acct, months, day, amt] of V) months.forEach((m, i) => rows.push([m, day, name, cat, how, acct, Array.isArray(amt) ? amt[i] : amt]));
rows.push([4, 17, '', 'Repairs and maintenance', 'Check', 'Checking 4417', 1275], [10, 5, '', 'Uncategorized', 'Check', 'Checking 4417', 900]);
rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'payments-2026.csv'), toCSV([['Date', 'Vendor', 'Category', 'Payment method', 'Account', 'Check no', 'Amount'], ...rows.map(([m, d, n, c, h, a, v]) => [`${p2(m)}/${p2(d)}/2026`, n, c, h, a, h === 'Check' ? ck++ : '', v])]));
fs.writeFileSync(path.join(OUT, 'vendor-list.csv'), toCSV([['Vendor name', 'Tax ID', 'Tax classification', 'W-9 on file', 'Email', 'Address', 'City', 'State', 'Zip'], ['Marisol Vega', '900-70-4417', 'Individual', 'Yes', 'marisol@example.com', '12 Sample Ave', 'Torrance', 'CA', '90505'], ['Harbor Realty Partners', '00-0001234', 'Partnership', 'Yes', 'office@example.com', '400 Pier Ave', 'Hermosa Beach', 'CA', '90254'], ['Nguyen & Pratt Law Corp', '00-0005678', 'S corporation', 'Yes', 'billing@example.com', '88 Sample Blvd', 'Torrance', 'CA', '90503'], ['Priya Raman', '', 'Individual', 'No', 'priya@example.com', '', '', '', ''], ['Dave Okafor Electric', '', '', 'No', 'dave@example.com', '', '', '', '']]));
console.log(rows.length, 'payments');
