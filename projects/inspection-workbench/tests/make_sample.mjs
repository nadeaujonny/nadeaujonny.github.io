// Builds app/sample.js: a made-up machine shop with four measured features, two gauge studies and a reject log.
import fs from 'node:fs';
let s = +(process.env.SEED ?? 11); // picked so the two steady features show no false alarm
 const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const g = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), r = (v, d) => +v.toFixed(d), date = (n) => new Date(Date.UTC(2026, 9, 5) + Math.floor(n / 5) * 7 * 864e5 + n % 5 * 864e5).toISOString().slice(0, 10);
const specs = [
  { feature: 'Bore diameter', part: 'HP-220 housing', lower: 25, upper: 25.03, target: 25.015, unit: 'mm', gauge: 'Air gauge' },
  { feature: 'Flange thickness', part: 'HP-220 housing', lower: 7.9, upper: 8.1, target: 8, unit: 'mm', gauge: 'Air gauge' },
  { feature: 'Groove depth', part: 'HP-315 ring', lower: 2.44, upper: 2.56, target: 2.5, unit: 'mm', gauge: 'Depth gauge 7' },
  { feature: 'Shaft length', part: 'HP-108 shaft', lower: 119.85, upper: 120.15, target: 120, unit: 'mm', gauge: '' },
];
specs[1].gauge = '';
const measurements = [];
const add = (feature, f, d, note = {}) => { for (let i = 0; i < 45; i++) for (let k = 0; k < 5; k++) measurements.push({ feature, sample: i + 1, date: date(i), value: r(f(i), d), note: k ? '' : note[i + 1] || '' }); };
let wear = 0; add('Bore diameter', (i) => 25.0135 + (i < 26 ? 0 : (i - 25) * 0.00042) + 0.0022 * g(), 4, { 44: 'Insert at 900 parts' });
add('Flange thickness', (i) => (i < 30 ? 8.004 : 8.031) + 0.017 * g(), 3, { 31: 'New bar stock lot' });
add('Groove depth', () => 2.502 + Math.hypot(0.0095, 0.0122) * g(), 3);
add('Shaft length', () => 120.006 + 0.026 * g(), 3);
const gauge = [], study = (name, center, spread, rep, bias, d) => { for (let p = 1; p <= 10; p++) { const t = center + spread * (-1.5 + (p - 1) / 3) + spread * .15 * g(); for (const [o, b] of bias) for (let k = 1; k <= 3; k++) gauge.push({ gauge: name, part: p, operator: o, trial: k, value: r(t + b + rep * g(), d) }); } };
study('Air gauge', 25.015, 0.0035, 0.0003, [['Dana', 0.0001], ['Luis', -0.0001], ['Priya', 0]], 4);
study('Depth gauge 7', 2.5, 0.0095, 0.0085, [['Dana', 0.008], ['Luis', -0.0095], ['Priya', 0.0015]], 3);
const kinds = [['Burr on edge', .34, 3, 2.1], ['Scratch', .22, 2, 6.5], ['Groove depth out', .13, 2, 58], ['Thread damaged', .1, 2, 24], ['Flange too thick', .08, 2, 41], ['Bore oversize', .05, 2, 96], ['Wrong label', .05, 4, .8], ['Porosity', .03, 1, 112]], defects = [];
for (let i = 0; i < 260; i++) { let x = rnd(), k = 0; while (k < kinds.length - 1 && (x -= kinds[k][1]) > 0) k++; const [d, , q, c] = kinds[k]; defects.push({ date: date(Math.floor(rnd() * 60)), part: ['HP-220', 'HP-315', 'HP-108'][Math.floor(rnd() * 3)], defect: d, qty: 1 + Math.floor(rnd() * q), unit_cost: c }); }
defects.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const line = (a) => '[\n' + a.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]';
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// Made-up data from tests/make_sample.mjs. No real company, part or person.\nexport default {\n specs: ${line(specs)},\n measurements: ${line(measurements)},\n gauge: ${line(gauge)},\n defects: ${line(defects)}\n};\n`);
