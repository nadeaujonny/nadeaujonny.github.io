// Run: node --test tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as c from '../app/core.js';
import { makeSample, planted } from '../app/sample.js';
const KEY = JSON.parse(fs.readFileSync(new URL('./answer_key.json', import.meta.url)));
const HEAD = ['id', 'date', 'region', 'grade', 'amount', 'qty'], kinds = (b) => b.flags.map(f => f.kind + (f.col ? ':' + f.col : '')).sort();

test('daily facts and every flag match the Python answer key on 24 random tables', () => {
  let judged = 0, flagged = 0;
  for (const [n, k] of KEY.cases.entries()) {
    const rows = k.csv.split('\n').map(line => Object.fromEntries(line.split(',').map((v, i) => [HEAD[i], v]))), P = c.profile(rows), D = c.daily(rows, P, { dateCol: 'date', keyCol: 'id' }), B = c.backtest(D);
    assert.deepEqual(P.cols.map(x => x.kind), ['text', 'date', 'label', 'label', 'number', 'number'], `table ${n} column kinds`);
    assert.deepEqual(D.days.map(x => [x.rows, x.repeats, x.blank.qty, x.blank.grade]), k.expect.days, `table ${n} daily facts`);
    B.forEach((b, i) => { const want = k.expect.flags[i]; if (want == null) return assert.equal(b.ready, false, `table ${n} day ${i}`); judged++; if (want.length) flagged++; assert.deepEqual(kinds(b), want, `table ${n} day ${i} (${c.iso(b.d)})`); });
  }
  assert.equal(judged, KEY.facts.days_judged); assert.equal(flagged, KEY.facts.days_flagged);
});

test('a day is judged only against the days before it', () => {
  const rows = makeSample(), P = c.profile(rows), D = c.daily(rows, P), i = D.days.findIndex(x => c.iso(x.d) === '2026-12-02'), before = JSON.stringify(c.check(D, i));
  const cut = c.daily(rows.filter(r => r.order_date <= '2026-12-02'), P);
  assert.equal(JSON.stringify(c.check(cut, i)), before, 'dropping every later row changes nothing');
});

test('weekends are not alarms, and a holiday can be set aside', () => {
  const rows = makeSample(), P = c.profile(rows), D = c.daily(rows, P), B = c.backtest(D);
  assert.equal(P.date, 'order_date'); assert.equal(P.key, 'order_id');
  const weekend = B.filter(b => b.ready && [0, 6].includes(c.weekday(b.d)) && b.flags.length);
  assert.equal(weekend.length, 0, 'Saturdays and Sundays have a third of the rows and are judged against other Saturdays and Sundays');
  const dec3 = D.days.findIndex(x => c.iso(x.d) === '2026-12-03'), thanks = c.day('2026-11-26');
  assert.ok(c.check(D, dec3, { ignore: new Set([thanks]) }).rows.mid >= c.check(D, dec3).rows.mid, 'leaving Thanksgiving out of the history does not lower what is normal for a Thursday');
});

test('small things: blanks, numbers, new labels', () => {
  const mk = (n, f) => Array.from({ length: n }, (_, k) => f(k)), days = (k) => c.iso(c.day('2026-03-02') + k);
  const base = mk(70, d => mk(20, k => ({ id: `${d}-${k}`, when: days(d), kind: k % 2 ? 'Card' : 'Cash', amt: 10 + k, note: k === 0 ? 'NULL' : 'ok' }))).flat();
  const P = c.profile(base); assert.deepEqual(P.cols.map(x => x.kind), ['text', 'date', 'label', 'number', 'label']); assert.equal(P.cols[4].blank, 70);
  const odd = base.map(r => r.when === days(69) ? { ...r, kind: r.kind === 'Card' ? 'card ' : r.kind, amt: -r.amt } : r), D = c.daily(odd, c.profile(odd)), f = c.check(D, 69).flags;
  assert.deepEqual(f.map(x => x.kind).sort(), ['gone', 'negative', 'new', 'size']); assert.equal(f.find(x => x.kind === 'new').twin, 'Card');
  assert.equal(c.backtest(c.daily(base, P)).filter(b => b.flags.length).length, 0, 'a table where every day is the same raises nothing');
});

test('the made-up orders table: what the checks find of what was planted, and how often they cry wolf', () => {
  const rows = makeSample(), D = c.daily(rows, c.profile(rows)), B = c.backtest(D).filter(b => b.ready), hit = new Map(B.filter(b => b.flags.length).map(b => [c.iso(b.d), b]));
  for (const p of planted.filter(p => !p.subtle)) assert.ok(hit.get(p.date)?.flags.some(f => f.kind === p.kind), `${p.date} ${p.what}`);
  assert.ok(!hit.has(planted.find(p => p.subtle).date), 'the 8% loss is too small to see, and the page says so');
  const other = [...hit.keys()].filter(d => !planted.some(p => p.date === d));
  assert.deepEqual(c.fresh(D, c.day('2027-01-04')).behind, 2);
  // the thresholds were settled while looking at seed 91, so the honest false alarm count comes from tables the checks have never seen
  let days = 0, alarms = 0, found = 0, total = 0; const kindsSeen = {};
  for (let seed = 1; seed <= 30; seed++) {
    const clean = makeSample(seed, true), Bc = c.backtest(c.daily(clean, c.profile(clean))).filter(b => b.ready); days += Bc.length;
    for (const b of Bc.filter(b => b.flags.length)) { alarms++; for (const f of b.flags) kindsSeen[f.kind] = (kindsSeen[f.kind] || 0) + 1; }
    const dirty = makeSample(seed), Bd = new Map(c.backtest(c.daily(dirty, c.profile(dirty))).map(b => [c.iso(b.d), b]));
    for (const p of planted.filter(p => !p.subtle && !p.holiday)) { total++; if (Bd.get(p.date).flags.some(f => f.kind === p.kind)) found++; }
  }
  assert.ok(alarms / days < .02, `false alarms on clean tables: ${alarms} in ${days} days`); assert.ok(found / total > .95);
  console.log('      facts:', JSON.stringify({ rows: rows.length, days: D.days.length, judged: B.length, flagged: hit.size, notPlanted: other, cleanDays: days, falseAlarms: alarms, kinds: kindsSeen, plantedFound: [found, total] }));
});
