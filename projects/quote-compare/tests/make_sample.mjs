// Builds app/sample.js: a made-up request for quote. 26 parts, 6 suppliers, as of January 4, 2027.
import fs from 'node:fs';
let s = 77; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], r2 = (x) => +x.toFixed(x < 1 ? 4 : 2), date = (n) => new Date(Date.UTC(2027, 0, 4) + n * 864e5).toISOString().slice(0, 10);
const KINDS = [['E', 'Connector', .9, 400], ['E', 'Regulator IC', 2.4, 250], ['E', 'Capacitor kit', .12, 4000], ['E', 'Relay', 3.8, 180], ['E', 'Sensor', 11.5, 90], ['E', 'Display module', 27.5, 60], ['M', 'Machined bracket', 14, 120], ['M', 'Heat sink', 6.2, 200], ['M', 'Enclosure', 38, 60], ['M', 'Shaft', 21, 80], ['H', 'Screw kit', .05, 9000], ['H', 'Gasket', 1.1, 600], ['H', 'Cable assembly', 8.4, 150]];
const SUP = [ // name, kinds quoted, price level, freight, duty, lead, minimums, approved
  ['Bayline Electronics', 'EH', 1.12, 35, 0, [3, 7], 'low', 'yes'], ['Meridian Components', 'EH', 1.0, 45, 0, [7, 14], 'mid', 'yes'], ['Pacific Rim Sourcing', 'EMH', .68, 480, 25, [45, 70], 'high', 'yes'],
  ['Delmar Precision', 'M', 1.0, 60, 0, [21, 35], 'nre', 'yes'], ['Northgate Supply', 'MH', 1.08, 40, 0, [5, 12], 'low', 'yes'], ['Quickturn Parts', 'EM', .86, 55, 0, [10, 20], 'mid', 'no']];
const demand = [], quotes = [];
for (let i = 0; i < 26; i++) {
  const [k, name, base, qty] = KINDS[i % KINDS.length], part = `${k}-${4100 + i * 7}`, need = Math.round(qty * (0.5 + rnd()) / 10) * 10, price = base * (0.8 + rnd() * 0.5);
  demand.push({ part, description: `${name}${i >= KINDS.length ? ', alt size' : ''}`, qty: need, need_by: date(pick([21, 28, 42, 42, 60, 90])) });
  for (const [sup, kinds, level, , , lead, mins] of SUP) {
    if (!kinds.includes(k) || rnd() < .14) continue;
    const p0 = price * level * (0.93 + rnd() * 0.14), moq = mins === 'low' ? 0 : mins === 'mid' ? pick([0, 0, Math.round(need * .5 / 10) * 10]) : Math.round(need * pick([.8, 1.5, 2.5]) / 50) * 50 || 50;
    const mult = k === 'H' || base < 1 ? pick([1, 50, 100]) : mins === 'high' ? pick([10, 25]) : 1, nre = k === 'M' && (mins === 'nre' || mins === 'high') ? pick([0, 250, 600]) : 0, ld = lead[0] + Math.floor(rnd() * (lead[1] - lead[0] + 1));
    const b = [[moq || 1, p0]]; if (rnd() < .7) b.push([Math.max(b[0][0] * 2, Math.round(need * 1.2 / 10) * 10), p0 * (0.86 + rnd() * .08)]); if (mins !== 'low' && rnd() < .5) b.push([b.at(-1)[0] * 4, p0 * .74]);
    for (const [q, p] of b) quotes.push({ supplier: sup, part, break_qty: q, unit_price: r2(p), moq, multiple: mult, lead_days: ld, nre });
  }
}
const suppliers = SUP.map(([supplier, , , freight, duty_pct, , , approved]) => ({ supplier, freight, duty_pct, approved }));
const line = (a) => '[\n' + a.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]';
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// Made-up request for quote from tests/make_sample.mjs. No real suppliers, parts or prices.\nexport default {\n asOf: '2027-01-04',\n demand: ${line(demand)},\n suppliers: ${line(suppliers)},\n quotes: ${line(quotes)}\n};\n`);
