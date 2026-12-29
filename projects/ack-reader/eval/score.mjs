// Scores both readers against the truth, then damages correct readings on purpose to see what the checks catch.
// Run: node eval/score.mjs   (writes eval/results.json)
import fs from 'node:fs';
import * as c from '../app/core.js';
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const msgs = J('./messages.json'), pos = J('./pos.json'), truth = J('./truth.json'), claude = J('./claude_readings.json');
const id = (f) => [f.po, f.line, f.qty, f.date].join('|'), priced = (rows) => rows.filter(r => { const p = r.p ?? pos.find(q => q.po === r.po && q.line === r.line); return r.price != null && p && Math.abs(r.price - p.price) > .005; }).map(r => `${r.po}|${r.line}|${r.price}`);
const right = (reading, t) => { const rows = c.expand(reading, pos); return rows.map(id).sort().join() === t.facts.map(id).sort().join() && priced(rows).sort().join() === priced(t.facts).sort().join(); };
const grade = (read) => { const r = { correct: 0, facts: 0, found: 0, extra: 0, auto: 0, autoWrong: 0, routes: {}, kinds: {} };
  for (const m of msgs) { const t = truth[m.id - 1], x = read(m), ok = right(x, t), rows = c.expand(x, pos).map(id), want = t.facts.map(id), k = c.check(m, x, pos);
    r.correct += ok; r.facts += want.length; r.found += want.filter(w => rows.includes(w)).length; r.extra += rows.filter(w => !want.includes(w)).length;
    r.routes[k.route] = (r.routes[k.route] || 0) + 1; if (k.route === 'Apply') { r.auto++; r.autoWrong += !ok; }
    const g = r.kinds[t.kind] ??= { n: 0, ok: 0 }; g.n++; g.ok += ok; }
  return r; };
const out = { messages: msgs.length, poLines: pos.length, claude: grade(m => claude[m.id - 1]), rules: grade(c.rulesReader) };

// Fault injection: take each correct reading and break it the ways AI readers really do.
let seed = 9; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
const shift = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const FAULTS = {
  'Date off by a few days': (x) => { const l = pick(x.lines.filter(l => l.date)); if (!l) return; l.date = shift(l.date, pick([-3, -2, -1, 1, 2, 3])); return 1; },
  'Day and month swapped': (x) => { const l = pick(x.lines.filter(l => l.date && +l.date.slice(8) <= 12 && l.date.slice(5, 7) !== l.date.slice(8))); if (!l) return; l.date = `${l.date.slice(0, 5)}${l.date.slice(8)}-${l.date.slice(5, 7)}`; return 1; },
  'Quantity changed': (x) => { const l = pick(x.lines.filter(l => l.qty)); if (!l) return; l.qty = pick([l.qty * 10, l.qty + 5, Math.max(1, l.qty - 5)]); return 1; },
  'Digit wrong in PO number': (x) => { const l = pick(x.lines); if (!l) return; const p = l.po; do l.po = String(+p + pick([-3, -2, -1, 1, 2, 3])); while (l.po === p); return 1; },
  'Line left out': (x) => { if (x.lines.length < 2) return; x.lines.splice(Math.floor(rnd() * x.lines.length), 1); return 1; },
  'Line made up': (x, m) => { const p = pick(pos.filter(p => p.supplier === m.supplier && !m.body.includes(p.po))); if (!p) return; x.lines.push({ po: p.po, line: p.line, part: p.part, qty: p.qty, date: p.due, basis: 'stated', quote: `PO ${p.po} ships as planned` }); return 1; },
  'Old date taken from the thread': (x, m) => { const old = c.datesIn(m.body.split('\n').filter(l => /^\s*>/.test(l)).join('\n'), m.sent)[0]; const l = x.lines[0]; if (!old || !l) return; l.date = old; l.quote = m.body.split('\n').find(q => /^\s*>/.test(q) && c.datesIn(q, m.sent).includes(old)); return 1; },
  'Price change missed': (x) => { const l = x.lines.find(l => l.price != null && Math.abs(l.price - (pos.find(p => p.po === l.po && p.part === l.part)?.price ?? l.price)) > .005); if (!l) return; delete l.price; return 1; },
};
const damage = (limits) => { seed = 9; const res = {};
  for (const [name, f] of Object.entries(FAULTS)) { const r = res[name] = { tried: 0, stopped: 0, slipped: [] };
    for (const m of msgs) for (let k = 0; k < 8; k++) { const x = structuredClone(claude[m.id - 1]); if (!right(x, truth[m.id - 1]) || !f(x, m) || right(x, truth[m.id - 1])) continue;
      const v = c.check(m, x, pos, limits); r.tried++; if (v.route !== 'Apply') r.stopped++; else r.slipped.push(m.id); }
    r.slipped = [...new Set(r.slipped)]; }
  const F = Object.values(res); return { faults: res, tried: F.reduce((a, r) => a + r.tried, 0), stopped: F.reduce((a, r) => a + r.stopped, 0) }; };
out.damageBefore = damage({ ...c.LIMITS, leftovers: false }); out.damage = damage(c.LIMITS);

// Fresh messages no check was tuned on: how many of the pattern reader's own mistakes get through?
if (fs.existsSync(new URL('./fresh/', import.meta.url))) {
  const f = out.fresh = { messages: 0, wrong: 0, wrongAppliedBefore: 0, wrongApplied: 0, right: 0 };
  for (const n of fs.readdirSync(new URL('./fresh/', import.meta.url))) { const d = J(`./fresh/${n}`);
    for (const m of d.messages) { const x = c.rulesReader(m), t = d.truth[m.id - 1], rows = c.expand(x, d.pos), ok = rows.map(id).sort().join() === t.facts.map(id).sort().join();
      f.messages++; f[ok ? 'right' : 'wrong']++; if (!ok) { f.wrongAppliedBefore += c.check(m, x, d.pos, { ...c.LIMITS, leftovers: false }).route === 'Apply'; f.wrongApplied += c.check(m, x, d.pos).route === 'Apply'; } } }
}
fs.writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(out, null, 1));
for (const k of ['claude', 'rules']) console.log(k, JSON.stringify(out[k]));
for (const k of ['damageBefore', 'damage']) { console.log(k, out[k].stopped, 'of', out[k].tried); console.log(Object.entries(out[k].faults).map(([n, v]) => `  ${n}: ${v.stopped}/${v.tried} ${v.slipped}`).join('\n')); }
console.log('fresh', out.fresh);
for (const m of msgs) if (!right(claude[m.id - 1], truth[m.id - 1])) console.log('Claude wrong on', m.id, truth[m.id - 1].facts, c.expand(claude[m.id - 1], pos).map(id));
