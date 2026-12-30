// Builds app/sample.js: a made-up machine shop with 40 open jobs, as of Monday January 4, 2027.
import fs from 'node:fs';
let s = +(process.env.SEED ?? 5); const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], date = (n) => new Date(Date.UTC(2027, 0, 4) + n * 864e5).toISOString().slice(0, 10);
const centers = [['Saw', 1, 8], ['CNC lathe', 2, 8], ['CNC mill', 2, 10], ['Deburr', 1, 8], ['Anodize line', 1, 8], ['Inspection', 1, 8], ['Assembly', 2, 8]].map(([work_center, machines, hours_per_day]) => ({ work_center, machines, hours_per_day }));
const R = { // part: [work center, setup hours, run hours each]
  'Manifold block': [['Saw', .25, .03], ['CNC mill', 1.5, .22], ['Deburr', .25, .05], ['Anodize line', .5, .02], ['Inspection', .25, .04]],
  'Valve body': [['Saw', .25, .02], ['CNC lathe', 1, .12], ['CNC mill', 1, .15], ['Deburr', .25, .04], ['Inspection', .25, .05]],
  'Drive shaft': [['Saw', .25, .02], ['CNC lathe', .75, .18], ['Inspection', .25, .03]],
  'Mount bracket': [['Saw', .25, .02], ['CNC mill', .75, .08], ['Deburr', .25, .03], ['Anodize line', .5, .02]],
  'Sensor housing': [['CNC lathe', 1, .1], ['CNC mill', 1.25, .2], ['Deburr', .25, .05], ['Anodize line', .5, .02], ['Inspection', .5, .06], ['Assembly', .5, .15]],
  'End cap': [['CNC lathe', .5, .06], ['Deburr', .25, .02], ['Inspection', .25, .02]],
  'Pump assembly': [['CNC mill', 1.5, .3], ['Inspection', .5, .08], ['Assembly', 1, .45]],
  'Fixture plate': [['Saw', .5, .05], ['CNC mill', 2, .6], ['Inspection', .5, .1]],
};
const routings = Object.entries(R).flatMap(([part, ops]) => ops.map(([work_center, setup_hours, run_hours_each], i) => ({ part, step: (i + 1) * 10, work_center, setup_hours, run_hours_each })));
const CUST = ['Aldridge Pumps', 'Corvane Robotics', 'Tessmer Marine', 'Halden Aerostructures', 'Pioneer Hydraulics', 'Ostrander Medical'], jobs = [];
for (let i = 0; i < 40; i++) {
  const part = pick(Object.keys(R)), qty = pick(part === 'Fixture plate' ? [4, 6, 10] : [20, 30, 40, 60, 80, 120]), rel = rnd() < .75 ? 0 : pick([2, 4, 7, 9]), due = rel + pick([4, 7, 9, 11, 14, 16, 18, 21, 25]);
  jobs.push({ job: `J-${2700 + i}`, part, qty, due: date(due + ([5, 6].includes((due) % 7) ? 2 : 0)), release: date(rel + ([5, 6].includes(rel % 7) ? 2 : 0)), customer: pick(CUST) });
}
const line = (a) => '[\n' + a.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]';
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// Made-up machine shop from tests/make_sample.mjs. No real company, customer or part.\nexport default {\n asOf: '2027-01-04',\n centers: ${line(centers)},\n routings: ${line(routings)},\n jobs: ${line(jobs)}\n};\n`);
