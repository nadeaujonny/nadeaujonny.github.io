// Builds app/sample.js: a made-up legacy export with known defects, and tests/answer_key.json listing every one.
// Run: node tests/make_sample.mjs
import fs from 'node:fs';
let seed = 77;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];
const key = { errors: [], duplicates: [] };
const bad = (file, i, field, kind) => key.errors.push({ file, row: i, field, kind });

// ---- vendors ----
const A = ['Alder', 'Birch', 'Cobalt', 'Dover', 'Elmwood', 'Falcon', 'Garnet', 'Hollis', 'Indigo', 'Jasper', 'Keystone', 'Laurel', 'Merrow', 'Northgate', 'Orchard', 'Pinnacle', 'Quarry', 'Redwood', 'Sterling', 'Tamarack', 'Umber', 'Vantage', 'Westbrook', 'Yarrow', 'Zephyr'];
const B = ['Machining', 'Electronics', 'Fasteners', 'Plastics', 'Wire and Cable', 'Coatings', 'Castings', 'Packaging'], C = ['Inc.', 'LLC', 'Co.', 'Corp'];
const CITY = [['Torrance', 'CA', '90501'], ['Phoenix', 'AZ', '85004'], ['Reno', 'NV', '89502'], ['Salem', 'MA', '01970'], ['Newark', 'NJ', '07102'], ['Dayton', 'OH', '45402'], ['Austin', 'TX', '78702'], ['Provo', 'UT', '84601']];
const TERMS = ['Net 30', 'N30', 'NET30', '30 Days', 'Net 45', 'NET 60', '2% 10 Net 30', 'C.O.D.'];
const vendors = [];
for (let i = 0; i < 60; i++) {
  const n = `${A[i % 25]} ${B[(i * 3 + Math.floor(i / 25) * 3) % 8]}`, [c, s, z] = pick(CITY);
  vendors.push({ VEND_NO: `V${100 + i}`, VEND_NAME: `${n} ${pick(C)}`, ADDR1: `${int(10, 9900)} ${pick(['Oak', 'Mill', 'Harbor', 'Center', 'Lincoln'])} ${pick(['St', 'Ave', 'Rd', 'Blvd'])}`, CITY: rnd() < .1 ? ` ${c}  ` : c, STATE: rnd() < .15 ? s.toLowerCase() : s,
    ZIP: z.replace(/^0/, ''), E_MAIL: `Orders@${n.toLowerCase().replace(/[^a-z]/g, '')}.example`, PAY_TERMS: pick(TERMS), STATUS: rnd() < .92 ? 'A' : 'I' });
}
const twin = (i, id, ch) => { vendors.push({ ...vendors[i], VEND_NO: id, ...ch }); key.duplicates.push([vendors[i].VEND_NO, id]); };
twin(4, 'V170', { VEND_NAME: vendors[4].VEND_NAME.replace(/ (Inc\.|LLC|Co\.|Corp)$/, '').toUpperCase() });
twin(11, 'V171', { VEND_NAME: 'The ' + vendors[11].VEND_NAME.replace(/(Inc\.|LLC|Co\.|Corp)$/, 'Company'), ADDR1: vendors[11].ADDR1.replace(/\bSt$/, 'Street').replace(/\bAve$/, 'Avenue').replace(/\bRd$/, 'Road').replace(/\bBlvd$/, 'Boulevard') });
twin(23, 'V172', { VEND_NAME: vendors[23].VEND_NAME.replace('a', 'aa'), E_MAIL: '' });
twin(37, 'V173', { ADDR1: 'PO Box 881', ZIP: '90001', CITY: 'Los Angeles', STATE: 'CA', E_MAIL: '' });
vendors[15].PAY_TERMS = 'NET 90'; bad('vendors', 15, 'terms', 'Unknown code'); vendors[42].PAY_TERMS = 'NET 90'; bad('vendors', 42, 'terms', 'Unknown code');
vendors[8].E_MAIL = 'orders at indigo'; bad('vendors', 8, 'email', 'Bad value');
vendors[30].VEND_NAME = 'Falcon International Precision Wire and Cable Holdings Group'; bad('vendors', 30, 'name', 'Too long');
vendors[51].ZIP = '9O210'; bad('vendors', 51, 'zip', 'Bad value');

// ---- items ----
const items = [], N = ['Bracket', 'Housing', 'Cable assembly', 'Gasket', 'Connector', 'Bearing', 'Label', 'Cover plate', 'Spacer', 'Sensor'];
const UOM = { EA: ['EACH', 'ea', 'EA', 'PCS'], FT: ['FT', 'FEET'], RL: ['ROLL'], LB: ['LBS', 'LB'] };
const goodV = vendors.map((v, i) => i).filter(i => ![15, 42, 8, 30, 51].includes(i));
for (let i = 0; i < 220; i++) {
  const make = i < 40, u = make ? 'EA' : pick(['EA', 'EA', 'EA', 'EA', 'FT', 'RL', 'LB']), cost = make ? int(4000, 90000) / 100 : int(15, 9000) / 100;
  items.push({ PART_NO: make ? `A-${1000 + i}` : `P-${4000 + i}`, DESC: `${make ? 'Assembly, ' : ''}${pick(N)} ${int(1, 99)}${pick(['', ' mm', ' in', ''])}`.trim(), UM: pick(UOM[u]), MB: make ? pick(['M', 'MAKE']) : pick(['B', 'BUY', 'P']),
    PREF_VENDOR: make ? '' : vendors[pick(goodV)].VEND_NO, LT: make ? int(3, 15) : int(5, 90), UNIT_COST: cost >= 1000 ? cost.toLocaleString('en-US', { minimumFractionDigits: 2 }) : (rnd() < .3 ? '$' : '') + cost.toFixed(2), QTY_OH: rnd() < .25 ? 0 : int(1, 900), BIN: `${pick('ABCDEF'.split(''))}${int(1, 40)}` });
}
const I = (i, ch, f, k) => { Object.assign(items[i], ch); bad('items', i, f, k); };
items[66].PART_NO = items[66].PART_NO.toLowerCase();                          // harmless: case is fixed on load
I(120, { PART_NO: items[95].PART_NO.toLowerCase() }, 'item_id', 'Duplicate key');  // but this one hides a duplicate
I(58, { UM: 'BX' }, 'uom', 'Unknown code'); I(77, { UM: 'BX' }, 'uom', 'Unknown code'); I(141, { UM: 'BX' }, 'uom', 'Unknown code'); I(160, { UM: '' }, 'uom', 'Missing value');
I(83, { QTY_OH: '14-' }, 'on_hand', 'Bad value'); I(101, { UNIT_COST: 'TBD' }, 'std_cost', 'Bad value'); I(112, { LT: '6 WKS' }, 'lead_days', 'Bad value');
I(133, { PREF_VENDOR: 'V999' }, 'vendor_id', 'Missing reference'); I(150, { PREF_VENDOR: '' }, 'vendor_id', 'Missing value');
I(171, { DESC: 'Connector, circular, 19 pin, panel mount, gold plated contacts' }, 'description', 'Too long'); I(188, { PREF_VENDOR: vendors[15].VEND_NO }, 'vendor_id', 'Waits on another row');
const badItems = new Set([120, 58, 77, 141, 160, 83, 101, 112, 133, 150, 171, 188]);

// ---- BOMs ----
const boms = [], okBuy = items.map((x, i) => i).filter(i => i >= 40 && !badItems.has(i) && i !== 95);
for (let p = 0; p < 40; p++) {
  const kids = new Set(); while (kids.size < int(3, 6)) kids.add(pick(okBuy));
  for (const k of kids) boms.push({ ASSY: items[p].PART_NO, COMP: items[k].PART_NO.toUpperCase(), QTY: int(1, 8) });
  if (p < 10) boms.push({ ASSY: items[p].PART_NO, COMP: items[p + 20].PART_NO, QTY: 1 });
}
const b = (row, f, k) => { boms.push(row); bad('boms', boms.length - 1, f, k); };
b({ ASSY: 'A-1005', COMP: 'P-9999', QTY: 2 }, 'component_id', 'Missing reference'); b({ ASSY: 'A-1012', COMP: items[okBuy[3]].PART_NO.toUpperCase(), QTY: 0 }, 'qty_per', 'Bad value');
b({ ASSY: boms[0].ASSY, COMP: boms[0].COMP, QTY: 4 }, 'component_id', 'Duplicate key'); b({ ASSY: 'A-1018', COMP: items[58].PART_NO, QTY: 1 }, 'component_id', 'Waits on another row');
b({ ASSY: 'A-1022', COMP: 'A-1002', QTY: 1 }, 'component_id', 'BOM loop'); bad('boms', boms.findIndex(x => x.ASSY === 'A-1002' && x.COMP === 'A-1022'), 'component_id', 'BOM loop');

// ---- open POs ----
const pos = [], MONTH = ['JAN', 'FEB', 'MAR', 'APR'];
const dateText = (m, d) => pick([`${m}/${d}/2027`, `2027-0${m}-${String(d).padStart(2, '0')}`, `${d}-${MONTH[m - 1]}-27`, String(46388 + [0, 31, 59, 90][m - 1] + d - 1 + 0)]);
for (let i = 0; i < 55; i++) for (let l = 1; l <= int(1, 3); l++) {
  const it = items[pick(okBuy)];
  pos.push({ PO: 30500 + i, LN: l, SUPPLIER: it.PREF_VENDOR, PART: it.PART_NO, OPEN_QTY: pick(['', '', '', ' ']) + int(5, 600), PRICE: String(it.UNIT_COST).replace('$', ''), DUE: dateText(int(1, 4), int(1, 28)) });
}
const p = (i, ch, f, k) => { Object.assign(pos[i], ch); bad('pos', i, f, k); };
p(7, { DUE: '2/30/2027' }, 'due_date', 'Bad value'); p(19, { OPEN_QTY: '0' }, 'qty_open', 'Bad value'); p(33, { PART: 'P-8888' }, 'item_id', 'Missing reference'); p(41, { DUE: 'ASAP' }, 'due_date', 'Bad value');
p(52, { SUPPLIER: vendors[42].VEND_NO }, 'vendor_id', 'Waits on another row'); p(60, { PRICE: '' }, 'unit_price', 'Missing value'); p(71, { PART: items[77].PART_NO }, 'item_id', 'Waits on another row');
for (const i of [3, 26]) pos[i].SUPPLIER = i === 3 ? 'V170' : 'V172'; // orders placed against duplicate vendor records

const toFile = (rows) => ({ head: Object.keys(rows[0]), rows: rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v)]))) });
const files = Object.fromEntries(Object.entries({ vendors, items, boms, pos }).map(([k, v]) => [k, toFile(v)]));
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// Made-up legacy data with planted defects. Generated by tests/make_sample.mjs.\nexport default ${JSON.stringify(files).replace(/\},\{/g, '},\n{')};\n`);
fs.writeFileSync(new URL('./answer_key.json', import.meta.url), JSON.stringify(key, null, 1));
console.log(Object.entries(files).map(([k, v]) => `${k} ${v.rows.length}`).join(', '), key.errors.length, 'planted errors', key.duplicates.length, 'duplicates');
