// Builds app/sample.js: a made-up company (Larkfield Controls) with made-up parts, suppliers and orders.
// Run: node tests/make_sample.mjs. Same seed, same file.
import fs from 'node:fs';
import { build, mrp, clearToBuild, iso, day } from '../app/core.js';

let seed = 20270104;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];
const AS_OF = day('2027-01-04');
const workday = (d) => { const w = new Date(d * 864e5).getUTCDay(); return w === 6 ? d - 1 : w === 0 ? d + 1 : d; };

const earlier = (d) => { const w = new Date(d * 864e5).getUTCDay(); return w === 6 ? d - 1 : w === 0 ? d - 2 : d; };

// supplier: what they sell, usual lead time, chance a line slips, chance they never confirm
const SUP = {
  'Bayline Electronics': { lead: [21, 56], slip: .12, quiet: .10 }, 'Corwin Circuits': { lead: [28, 42], slip: .30, quiet: .15 },
  'Delmar Precision': { lead: [21, 35], slip: .38, quiet: .30 }, 'Eastgate Castings': { lead: [42, 70], slip: .45, quiet: .25 },
  'Fenwick Fasteners': { lead: [7, 14], slip: .05, quiet: .05 }, 'Granite Enclosures': { lead: [21, 35], slip: .22, quiet: .20 },
  'Harrow Cable': { lead: [14, 28], slip: .15, quiet: .10 }, 'Ironwood Finishing': { lead: [10, 14], slip: .28, quiet: .35 },
  'Juniper Displays': { lead: [56, 84], slip: .33, quiet: .20 }, 'Kestrel Motion': { lead: [35, 63], slip: .25, quiet: .15 },
  'Lowell Labels': { lead: [7, 10], slip: .06, quiet: .10 }, 'Mesa Seals': { lead: [14, 28], slip: .14, quiet: .15 },
};
const parts = [], bom = [];
const part = (id, description, supplier, unit_cost, o = {}) => {
  const L = supplier && SUP[supplier].lead;
  parts.push({ part: id, description, make_buy: supplier ? 'Buy' : 'Make', supplier: supplier || '', lead_days: o.lead ?? int(...L), on_hand: 0, safety_stock: o.ss ?? 0, min_qty: o.min ?? 0, multiple: o.mult ?? 0, unit_cost });
  return id;
};
const use = (parent, ...c) => c.forEach(([component, qty_per]) => bom.push({ parent, component, qty_per }));
const E = 'Bayline Electronics', F = 'Fenwick Fasteners', H = 'Harrow Cable';
part('E-1001', 'Microcontroller, 32-bit', E, 6.4, { min: 50, mult: 50 }); part('E-1002', 'Motor driver IC', E, 4.15, { min: 50, mult: 50 });
part('E-1003', 'Power module, 24 V', E, 18.9, { min: 20, mult: 10 }); part('E-1004', 'Relay, 10 A', E, 2.35, { min: 100, mult: 50, ss: 40 });
part('E-1005', 'Terminal block, 12-way', E, 1.8, { min: 100, mult: 50, ss: 60 }); part('E-1006', 'Pressure sensor, 0-10 bar', E, 31.5, { min: 10, mult: 5 });
part('E-1007', 'Radio module', E, 12.2, { min: 25, mult: 25 }); part('E-1008', 'Capacitor kit, controller', E, 3.1, { min: 100, mult: 100, ss: 50 });
part('P-2001', 'Bare board, main controller', 'Corwin Circuits', 9.8, { min: 50, mult: 25 }); part('P-2002', 'Bare board, power', 'Corwin Circuits', 7.6, { min: 50, mult: 25 });
part('P-2003', 'Bare board, display', 'Corwin Circuits', 5.2, { min: 50, mult: 25 });
part('M-3001', 'Heat sink, machined', 'Delmar Precision', 14.7, { min: 25 }); part('M-3002', 'Valve body, machined', 'Delmar Precision', 62, { min: 10 });
part('M-3003', 'Mounting bracket', 'Delmar Precision', 8.3, { min: 50 }); part('M-3004', 'Shaft adapter', 'Delmar Precision', 11.9, { min: 25 });
part('C-3101', 'Pump housing casting', 'Eastgate Castings', 48, { min: 10 }); part('C-3102', 'End cover casting', 'Eastgate Castings', 21.5, { min: 20 });
part('N-3201', 'Enclosure, wall mount', 'Granite Enclosures', 54, { min: 10 }); part('N-3202', 'Enclosure, panel mount', 'Granite Enclosures', 39, { min: 10 });
part('N-3203', 'Door gasket set', 'Mesa Seals', 4.4, { min: 50 }); part('S-3301', 'Shaft seal', 'Mesa Seals', 7.2, { min: 25, ss: 15 }); part('S-3302', 'O-ring kit', 'Mesa Seals', 2.1, { min: 50, ss: 30 });
part('D-3401', 'Display, 4.3 inch', 'Juniper Displays', 27.5, { min: 20, mult: 10 }); part('D-3402', 'Keypad overlay', 'Lowell Labels', 6.1, { min: 25 });
part('K-3501', 'Servo motor, 200 W', 'Kestrel Motion', 142, { min: 5 }); part('K-3502', 'Encoder', 'Kestrel Motion', 36, { min: 10 }); part('K-3503', 'Coupling', 'Kestrel Motion', 12.8, { min: 20 });
part('W-3601', 'Cable harness, power', H, 11.4, { min: 25 }); part('W-3602', 'Cable harness, sensor', H, 8.9, { min: 25 }); part('W-3603', 'Ribbon cable, display', H, 3.3, { min: 50 });
part('F-3701', 'Screw kit, enclosure', F, .85, { min: 200, mult: 100, ss: 100 }); part('F-3702', 'Screw kit, board', F, .4, { min: 200, mult: 100, ss: 150 }); part('F-3703', 'Standoff set', F, .65, { min: 200, mult: 100, ss: 100 });
part('L-3801', 'Serial label', 'Lowell Labels', .22, { min: 500, mult: 500, ss: 100 }); part('L-3802', 'Carton and foam set', 'Lowell Labels', 5.6, { min: 50, ss: 20 });
part('X-3901', 'Plating, valve body (outside processing)', 'Ironwood Finishing', 9.5, { min: 10 }); part('X-3902', 'Powder coat, bracket (outside processing)', 'Ironwood Finishing', 3.4, { min: 25 });
// sub-assemblies
const CENTER = { SA41: ['Board line', .55], SA42: ['Board line', .7], SA43: ['Board line', .3], SA44: ['Mechanical assembly', 1.1], SA45: ['Mechanical assembly', .8], SA46: ['Mechanical assembly', 1.4] };
const sub = (id, d, lead, ...c) => { part(id, d, null, 0, { lead }); const [wc, h] = CENTER[id.replace('-', '').slice(0, 4)] ?? ['Final assembly and test', id.startsWith('LP') ? 1.6 : id === 'LC-300' ? 1.2 : .9]; Object.assign(parts.at(-1), { work_center: wc, hours_each: h }); use(id, ...c); };
sub('SA-410', 'Main controller board', 10, ['P-2001', 1], ['E-1001', 1], ['E-1008', 1], ['E-1005', 2], ['F-3702', 1]);
sub('SA-420', 'Power board', 10, ['P-2002', 1], ['E-1003', 1], ['E-1002', 2], ['E-1004', 3], ['M-3001', 1], ['E-1008', 1]);
sub('SA-430', 'Display assembly', 7, ['P-2003', 1], ['D-3401', 1], ['D-3402', 1], ['W-3603', 1], ['F-3703', 1]);
sub('SA-440', 'Pump head', 10, ['C-3101', 1], ['C-3102', 2], ['S-3301', 1], ['S-3302', 1], ['M-3004', 1]);
sub('SA-450', 'Valve assembly', 7, ['M-3002', 1], ['X-3901', 1], ['S-3302', 2], ['E-1006', 1]);
sub('SA-460', 'Drive unit', 7, ['K-3501', 1], ['K-3502', 1], ['K-3503', 1], ['W-3601', 1], ['M-3003', 1], ['X-3902', 1]);
// finished goods
const FG = { 'LC-100': 640, 'LC-200': 890, 'LC-300': 1180, 'LP-500': 1650, 'LP-700': 2380, 'LV-250': 720 };
sub('LC-100', 'Pump controller, basic', 5, ['SA-410', 1], ['SA-420', 1], ['N-3202', 1], ['N-3203', 1], ['F-3701', 1], ['L-3801', 1], ['L-3802', 1]);
sub('LC-200', 'Pump controller with display', 5, ['SA-410', 1], ['SA-420', 1], ['SA-430', 1], ['N-3201', 1], ['N-3203', 1], ['F-3701', 1], ['L-3801', 1], ['L-3802', 1]);
sub('LC-300', 'Pump controller, networked', 5, ['SA-410', 1], ['SA-420', 1], ['SA-430', 1], ['E-1007', 1], ['W-3602', 2], ['N-3201', 1], ['N-3203', 1], ['F-3701', 1], ['L-3801', 1], ['L-3802', 1]);
sub('LP-500', 'Metering pump', 7, ['SA-440', 1], ['SA-460', 1], ['SA-420', 1], ['L-3801', 1], ['L-3802', 1]);
sub('LP-700', 'Metering pump with controller', 10, ['SA-440', 1], ['SA-460', 1], ['LC-200', 1], ['SA-450', 1], ['L-3801', 2]);
sub('LV-250', 'Dosing valve', 5, ['SA-450', 1], ['W-3602', 1], ['M-3003', 1], ['L-3801', 1], ['L-3802', 1]);
// roll up standard cost
const P = Object.fromEntries(parts.map(p => [p.part, p]));
const cost = (id) => P[id].make_buy === 'Buy' ? P[id].unit_cost : bom.filter(b => b.parent === id).reduce((s, b) => s + b.qty_per * cost(b.component), 0) * 1.12;
for (const p of parts) if (p.make_buy === 'Make') p.unit_cost = Math.round(cost(p.part) * 100) / 100;

const CUST = ['Aldine Water District', 'Brightwell Foods', 'Cedar Point Utilities', 'Dunmore Chemical', 'Ellery Dairy', 'Foxhall Pools', 'Glenrock Mining', 'Halden Labs', 'Ironbridge Paper'];
const orders = [];
for (let i = 0; i < 46; i++) { const f = pick(Object.keys(FG)); orders.push({ order: `SO-${5201 + i}`, customer: pick(CUST), part: f, qty_open: int(3, 16), due: iso(workday(AS_OF + int(-3, 84))), unit_price: FG[f] }); }
orders.sort((a, b) => a.due < b.due ? -1 : 1);
for (const p of parts) p.on_hand = p.make_buy === 'Make' ? (p.part.startsWith('SA') ? int(0, 14) : int(0, 4)) : p.safety_stock + int(0, 45);

// ask the engine what a tidy planner would have ordered by now, then add real life
const plan = mrp(build({ parts, bom, orders }), AS_OF - 45);
const pos = [], wos = [];
let po = 7301, wo = 8801;
for (const x of plan.planned.sort((a, b) => a.need - b.need)) {
  if (x.make) {
    if (x.need > AS_OF + 42) continue;
    wos.push({ wo: wo++, part: x.part, qty_open: x.qty, due: iso(earlier(Math.max(x.need, AS_OF + 3))), kit_issued: x.need < AS_OF + 6 ? 'Y' : 'N' });
  } else {
    if (x.release > AS_OF + 2 || rnd() < .035) continue; // not due to be ordered yet, or missed
    const s = SUP[P[x.part].supplier], due = workday(Math.max(x.need - int(0, 6), AS_OF - 9)), quiet = rnd() < s.quiet;
    const promise = quiet ? '' : iso(workday(due + (rnd() < s.slip ? int(5, 24) : -int(0, 3))));
    pos.push({ po: po++, line: 1, supplier: P[x.part].supplier, part: x.part, qty_open: x.qty, due: iso(due), promise });
  }
}
pos.push({ po: po++, line: 1, supplier: 'Kestrel Motion', part: 'K-3502', qty_open: 60, due: iso(AS_OF + 40), promise: iso(AS_OF + 40) }); // bought for a cancelled order

// a tidy planner has already fixed most dates that no supplier could: pull those work orders in, but leave two
for (let i = 0; i < 60; i++) {
  const m = build({ parts, bom, orders, pos, wos });
  const all = Object.fromEntries(m.pos.map(p => [p.id, AS_OF]));
  const bad = clearToBuild(m, AS_OF, { override: all }).blockers.filter(b => b.src.kind === 'WO' && b.src.due > AS_OF + 3);
  if (bad.length <= 2) break;
  const b = bad[0], w = wos.find(x => String(x.wo) === b.src.id);
  w.due = iso(earlier(Math.max(AS_OF + 3, b.src.due - Math.max(1, ...b.orders.map(o => o.late)))));
}
wos.sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.wo - b.wo);

const receipts = [];
const buys = parts.filter(p => p.make_buy === 'Buy');
for (let i = 0; i < 520; i++) {
  const p = pick(buys), s = SUP[p.supplier], due = workday(AS_OF - int(5, 360)), late = rnd() < s.slip ? int(1, 21) : -int(0, 4);
  const qty = Math.max(p.min_qty, 5) * int(1, 3), bad = rnd() < s.slip * .35;
  receipts.push({ po: 6000 + i, supplier: p.supplier, part: p.part, qty, rejected: bad ? Math.max(1, Math.round(qty * (.02 + rnd() * .12))) : 0, due: iso(due), received: iso(Math.min(workday(due + late), AS_OF - 1)) });
}
receipts.sort((a, b) => a.received < b.received ? -1 : 1);
const centers = [{ work_center: 'Board line', hours_per_week: 60 }, { work_center: 'Mechanical assembly', hours_per_week: 80 }, { work_center: 'Final assembly and test', hours_per_week: 60 }];
const raw = { asOf: iso(AS_OF), parts, bom, orders, wos, pos, centers, receipts };
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// Made-up data for a made-up company. Generated by tests/make_sample.mjs.\nexport default ${JSON.stringify(raw).replace(/\},\{/g, '},\n{')};\n`);
// a morning's worth of supplier replies, in the Acknowledgment Reader's file format
const open = pos.filter(p => day(p.due) > AS_OF + 3), upd = [];
for (const p of open.filter((_, i) => i % 6 === 2).slice(0, 14)) {
  const slip = pick([-7, -5, 0, 0, 3, 6, 12]), d = workday(Math.max(AS_OF + 2, day(p.promise || p.due) + slip));
  if (p.qty_open >= 40 && rnd() < .3) { const a = Math.round(p.qty_open / 2); upd.push([p.po, 1, p.part, a, iso(d)], [p.po, 1, p.part, p.qty_open - a, iso(workday(d + 10))]); } else upd.push([p.po, 1, p.part, p.qty_open, iso(d)]);
}
const disp = pos.filter(p => p.part === 'D-3401' && day(p.promise || p.due) >= AS_OF).sort((a, b) => a.due < b.due ? -1 : 1).slice(0, 4); // the display supplier finds stock and ships early
for (let i = upd.length - 1; i >= 0; i--) if (disp.some(d => d.po === upd[i][0])) upd.splice(i, 1);
disp.forEach((d, i) => upd.push([d.po, 1, d.part, d.qty_open, iso(workday(AS_OF + 3 + 2 * i))]));
fs.writeFileSync(new URL('../app/sample-updates.csv', import.meta.url), 'po,line,part,qty,new_date\n' + upd.map(r => r.join(',')).join('\n') + '\n');
console.log(parts.length, 'parts', bom.length, 'bom', orders.length, 'so', wos.length, 'wo', pos.length, 'po');
