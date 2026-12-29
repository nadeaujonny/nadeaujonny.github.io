import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/core.js';
import { sampleState } from '../app/sample.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('unit parsing and aliases', () => {
  assert.equal(C.parseUnit('LBS'), 'lb');
  assert.equal(C.parseUnit('fl oz'), 'floz');
  assert.equal(C.parseUnit('T'), 'tbsp');
  assert.equal(C.parseUnit('t'), 'tsp');
  assert.equal(C.parseUnit('#'), 'lb');
  assert.equal(C.parseUnit('furlong'), null);
});

test('number parsing', () => {
  close(C.parseNumber('$1,234.50'), 1234.5);
  close(C.parseNumber('1 1/2'), 1.5);
  close(C.parseNumber('3/4'), 0.75);
  close(C.parseNumber('½'), 0.5);
  close(C.parseNumber('(12.00)'), -12);
  assert.ok(Number.isNaN(C.parseNumber('abc')));
  assert.ok(Number.isNaN(C.parseNumber('')));
});

test('pack size parsing', () => {
  assert.deepEqual(C.parsePackSize('50 lb'), { qty: 50, unit: 'lb' });
  assert.deepEqual(C.parsePackSize('6 x 1 gal'), { qty: 6, unit: 'gal' });
  assert.deepEqual(C.parsePackSize('4x5lb'), { qty: 20, unit: 'lb' });
  assert.equal(C.parsePackSize('case'), null);
});

test('ingredient unit cost with yield', () => {
  const uc = C.ingredientUnitCost({ name: 'x', packQty: 10, packUnit: 'lb', packPrice: 45.3592, yieldPct: 50 });
  assert.equal(uc.dim, 'mass');
  close(uc.cost, 45.3592 / 4535.9237 / 0.5);
  assert.throws(() => C.ingredientUnitCost({ name: 'x', packQty: 0, packUnit: 'lb', packPrice: 1 }), C.CostError);
  assert.throws(() => C.ingredientUnitCost({ name: 'x', packQty: 1, packUnit: 'lb', packPrice: 1, yieldPct: 0 }), C.CostError);
});

test('conversions across dimensions need density or each weight', () => {
  const flour = { name: 'flour', gramsPerCup: 125 };
  close(C.toBase(1, 'cup', 'mass', flour), 125);
  close(C.toBase(250, 'g', 'vol', flour), 2 * C.UNITS.cup.f);
  const egg = { name: 'egg', gramsEach: 50 };
  close(C.toBase(2, 'ea', 'mass', egg), 100);
  close(C.toBase(1, 'dozen', 'count', egg), 12);
  assert.throws(() => C.toBase(1, 'cup', 'mass', { name: 'salt' }), /weight of 1 cup/);
  assert.throws(() => C.toBase(1, 'ea', 'mass', { name: 'lemon' }), /weight of 1 each/);
});

test('recipe cost: simple and with prep recipes', () => {
  const st = {
    ingredients: [
      { id: 'a', name: 'A', packQty: 1000, packUnit: 'g', packPrice: 10 },
      { id: 'b', name: 'B', packQty: 1, packUnit: 'l', packPrice: 4 },
    ],
    recipes: [
      { id: 'p', kind: 'prep', name: 'P', yieldQty: 500, yieldUnit: 'ml', lines: [{ type: 'ing', ref: 'b', qty: 500, unit: 'ml' }, { type: 'ing', ref: 'a', qty: 100, unit: 'g' }] },
      { id: 'm', kind: 'menu', name: 'M', price: 10, yieldQty: 2, lines: [{ type: 'ing', ref: 'a', qty: 200, unit: 'g' }, { type: 'recipe', ref: 'p', qty: 250, unit: 'ml' }] },
    ],
  };
  // prep: 2 + 1 = 3 for 500 ml -> 0.006/ml. menu batch: 2 + 1.5 = 3.5, per portion 1.75
  const r = C.costRecipe(st.recipes[1], st);
  close(r.total, 3.5);
  close(r.perPortion, 1.75);
  const m = C.menuItemMetrics(st.recipes[1], st, undefined, { targetPct: 25, priceStep: 0.25 });
  close(m.foodCostPct, 0.175);
  close(m.margin, 8.25);
  close(m.suggestedPrice, 7);
});

test('circular prep recipes are reported, not infinite', () => {
  const st = {
    ingredients: [],
    recipes: [
      { id: 'x', kind: 'prep', name: 'X', yieldQty: 1, yieldUnit: 'ea', lines: [{ type: 'recipe', ref: 'y', qty: 1, unit: 'ea' }] },
      { id: 'y', kind: 'prep', name: 'Y', yieldQty: 1, yieldUnit: 'ea', lines: [{ type: 'recipe', ref: 'x', qty: 1, unit: 'ea' }] },
    ],
  };
  const r = C.costRecipe(st.recipes[0], st);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /circular/);
});

test('missing references and bad units become line errors', () => {
  const st = { ingredients: [{ id: 'a', name: 'Salt', packQty: 1, packUnit: 'kg', packPrice: 2 }], recipes: [] };
  const r = C.costRecipe({ id: 'm', kind: 'menu', name: 'M', lines: [
    { type: 'ing', ref: 'zzz', qty: 1, unit: 'g' },
    { type: 'ing', ref: 'a', qty: 1, unit: 'cup' },
    { type: 'ing', ref: 'a', qty: 10, unit: 'g' },
  ] }, st);
  assert.equal(r.errors.length, 2);
  close(r.total, 0.02);
});

test('sample menu costs every line with no errors and sane food cost', () => {
  const st = sampleState();
  const items = C.menuMetrics(st);
  assert.equal(items.length, 8);
  for (const i of items) {
    assert.deepEqual(i.errors, [], i.name);
    assert.ok(i.foodCostPct > 0.08 && i.foodCostPct < 0.4, `${i.name} ${i.foodCostPct}`);
  }
  for (const r of st.recipes.filter(r => r.kind === 'prep')) assert.deepEqual(C.costRecipe(r, st).errors, [], r.name);
});

test('menu engineering classifies with Kasavana-Smith rules', () => {
  const items = [
    { name: 'A', price: 10, cost: 2, margin: 8, sold: 100 },
    { name: 'B', price: 10, cost: 7, margin: 3, sold: 100 },
    { name: 'C', price: 10, cost: 2, margin: 8, sold: 5 },
    { name: 'D', price: 10, cost: 7, margin: 3, sold: 5 },
    { name: 'E', price: 10, cost: 7, margin: 3, sold: 0 },
  ];
  const me = C.menuEngineering(items);
  // Unsold dishes stay on the matrix (as Dogs or Puzzles) and count toward the 70% rule.
  assert.equal(me.items.length, 5);
  const cls = Object.fromEntries(me.items.map(i => [i.name, i.cls]));
  assert.deepEqual(cls, { A: 'Star', B: 'Plowhorse', C: 'Puzzle', D: 'Dog', E: 'Dog' });
  close(me.avgMargin, 5.5);
  close(me.popThreshold, 0.7 / 5);
  close(me.foodCostPct, (2 * 105 + 7 * 105) / (10 * 210));
});

test('sample menu has all four menu engineering classes', () => {
  const me = C.menuEngineering(C.menuMetrics(sampleState()));
  const set = new Set(me.items.map(i => i.cls));
  for (const c of ['Star', 'Plowhorse', 'Puzzle', 'Dog']) assert.ok(set.has(c), c);
});

test('price impact of one ingredient and of a category', () => {
  const st = sampleState();
  const one = C.priceImpact(st, { ingredientId: 'beef', pct: 10 });
  assert.deepEqual(one.rows.map(r => r.id), ['m_burger']);
  assert.ok(one.rows[0].delta > 0);
  const cat = C.priceImpact(st, { category: 'Dairy', pct: 10 });
  assert.ok(cat.rows.length >= 4);
  assert.ok(cat.monthlyTotal > 0);
  // the original state is untouched
  assert.equal(st.ingredients.find(i => i.id === 'beef').packPrice, 48.9);
});

test('usedBy follows prep recipes', () => {
  const st = sampleState();
  const names = C.usedBy(st, 'potato').map(r => r.id).sort();
  assert.deepEqual(names, ['m_burger', 'm_fish', 'm_fries', 'p_fries']);
});

test('CSV parse handles quotes, CRLF, semicolons and BOM', () => {
  const rows = C.parseCSV('\ufeffname,price\r\n"Tomatoes, roma","$1,200.50"\r\n"He said ""hi""",3\r\n\r\n');
  assert.deepEqual(rows, [['name', 'price'], ['Tomatoes, roma', '$1,200.50'], ['He said "hi"', '3']]);
  assert.deepEqual(C.parseCSV('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
});

test('CSV export escapes and blocks formula injection', () => {
  const s = C.toCSV([['=SUM(A1)', 'a,b', -3, '-12.5']]);
  assert.equal(s, "'=SUM(A1),\"a,b\",-3,-12.5");
});

test('supplier price list import and merge', () => {
  const rows = C.parseCSV('Item Description,Vendor,Pack Size,Case Price,Yield\nGround beef 80/20,Valley Meats,10 lb,$52.00,\nShallots,Harbor Produce,5 x 2 lb,18.40,0.85\nMystery,,case,abc,');
  const map = C.guessMapping(rows[0]);
  assert.equal(map.name, 0);
  assert.equal(map.packPrice, 3);
  const { items, problems } = C.ingredientsFromCSV(rows.slice(1), map);
  assert.equal(items.length, 3);
  assert.deepEqual([items[1].packQty, items[1].packUnit, items[1].yieldPct], [10, 'lb', 85]);
  assert.equal(problems.length, 2);
  let n = 0;
  const merged = C.mergeIngredients(sampleState().ingredients, items.slice(0, 2), () => 'new' + n++, '2026-01-01');
  assert.equal(merged.added, 1);
  assert.equal(merged.updated, 1);
  assert.equal(merged.priceChanges, 1);
  const beef = merged.ingredients.find(i => i.id === 'beef');
  assert.equal(beef.packPrice, 52);
  assert.equal(beef.history.at(-1).packPrice, 48.9);
});

test('normalizeState fills defaults and rejects junk', () => {
  const s = C.normalizeState({ ingredients: [{ id: 'a', packUnit: 'pounds' }], recipes: [{ id: 'r', kind: 'weird' }] });
  assert.equal(s.ingredients[0].packUnit, 'lb');
  assert.equal(s.recipes[0].kind, 'menu');
  assert.equal(s.settings.targetPct, 30);
  assert.throws(() => C.normalizeState(null));
  assert.throws(() => C.normalizeState({ ingredients: [{}] }));
});

test('roundUp to price step', () => {
  close(C.roundUp(7.01, 0.25), 7.25);
  close(C.roundUp(7.0, 0.25), 7.0);
  close(C.roundUp(7.3, 0), 7.3);
});

test('allergens roll up through prep recipes', () => {
  const st = sampleState();
  const idx = C.indexState(st);
  const get = (id) => C.recipeAllergens(st.recipes.find(r => r.id === id), st, idx);
  assert.deepEqual(get('m_burger'), ['milk', 'eggs', 'wheat', 'soy', 'sesame']);
  assert.deepEqual(get('m_caesar'), ['milk', 'eggs', 'fish', 'wheat', 'soy']);
  assert.deepEqual(get('m_fries'), []);
  // a cycle doesn't hang
  const cyc = { ingredients: [{ id: 'a', allergens: ['soy'] }], recipes: [
    { id: 'x', kind: 'prep', lines: [{ type: 'recipe', ref: 'y' }, { type: 'ing', ref: 'a' }] },
    { id: 'y', kind: 'prep', lines: [{ type: 'recipe', ref: 'x' }] }] };
  assert.deepEqual(C.recipeAllergens(cyc.recipes[1], cyc), ['soy']);
});

test('recipe scaling and friendly units', () => {
  const r = { lines: [{ type: 'ing', ref: 'a', qty: 2, unit: 'tbsp' }] };
  assert.equal(C.scaleLines(r, 8)[0].qty, 16);
  const f = C.friendlyQty(16, 'tbsp');
  assert.equal(f.unit, 'cup'); close(f.qty, 1);
  assert.deepEqual(C.friendlyQty(40, 'oz').unit, 'lb');
  close(C.friendlyQty(40, 'oz').qty, 2.5);
  assert.equal(C.friendlyQty(1500, 'g').unit, 'kg');
  assert.equal(C.friendlyQty(0.5, 'tsp').unit, 'tsp');
  assert.equal(C.friendlyQty(3, 'floz').unit, 'floz');
});

test('actual food cost and gap to theoretical', () => {
  const a = C.actualFoodCost({ opening: 8000, purchases: 12000, closing: 7500, sales: 45000 }, 0.25);
  close(a.used, 12500); close(a.pct, 12500 / 45000); close(a.gapPct, 12500 / 45000 - 0.25); close(a.gapDollars, 12500 - 11250);
  assert.equal(C.actualFoodCost({ opening: 0, purchases: 0, closing: 0, sales: 0 }).pct, null);
  assert.equal(C.actualFoodCost({ opening: 100, purchases: 0, closing: 500, sales: 10 }).negative, true);
});

test('theoretical ingredient usage follows sales and prep recipes', () => {
  const st = {
    ingredients: [
      { id: 'a', name: 'A', packQty: 1, packUnit: 'kg', packPrice: 10, yieldPct: 50 },
      { id: 'b', name: 'B', packQty: 1, packUnit: 'l', packPrice: 2 },
    ],
    recipes: [
      { id: 'p', kind: 'prep', name: 'P', yieldQty: 1, yieldUnit: 'l', lines: [{ type: 'ing', ref: 'b', qty: 1000, unit: 'ml' }, { type: 'ing', ref: 'a', qty: 100, unit: 'g' }] },
      { id: 'm', kind: 'menu', name: 'M', price: 10, yieldQty: 1, sold: 20, lines: [{ type: 'ing', ref: 'a', qty: 50, unit: 'g' }, { type: 'recipe', ref: 'p', qty: 250, unit: 'ml' }] },
    ],
  };
  const u = C.ingredientUsage(st);
  const a = u.rows.find(r => r.ing.id === 'a'), b = u.rows.find(r => r.ing.id === 'b');
  close(a.base, 20 * 50 + 20 * 0.25 * 100); // 1500 g on plates
  close(a.packs, 1500 / 0.5 / 1000);       // 3 kg bought because of 50% yield
  close(b.base, 20 * 250);
  close(u.total, a.cost + b.cost);
  // total usage cost equals sales-weighted theoretical food cost
  const me = C.menuEngineering(C.menuMetrics(st));
  close(u.total, me.cost);
});

test('sample usage matches theoretical cost', () => {
  const st = sampleState();
  const u = C.ingredientUsage(st);
  const me = C.menuEngineering(C.menuMetrics(st));
  close(u.total, me.cost, 1e-6);
  assert.equal(u.problems.length, 0);
  assert.equal(u.rows[0].ing.id, 'cod');
});

test('recipe CSV import: matching, new ingredients, prep links, problems', () => {
  const st = sampleState();
  const rows = C.parseCSV(`Recipe,Type,Category,Price,Portions,Yield unit,Ingredient,Qty,Unit
Steak frites,menu,Mains,26,1,,Hanger steak,8,oz
Steak frites,menu,Mains,26,1,,Fries one portion,1,ea
Steak frites,menu,Mains,26,1,,Herb butter,1,oz
Herb butter,prep,Sauces,,2,lb,"Butter, unsalted",2,lb
Herb butter,prep,Sauces,,2,lb,Parsley,2,oz
Caesar salad,menu,Salads,13,1,,Romaine hearts,1,each
Caesar salad,menu,Salads,13,1,,Caesar dressing,3,fl oz
Bad,menu,,,1,,Salt,lots,g`);
  const map = C.guessMapping(rows[0], C.RECIPE_FIELDS);
  let n = 0;
  const res = C.recipesFromCSV(rows.slice(1), map, st, (p) => p + 'x' + n++);
  const byName = Object.fromEntries(res.recipes.map(r => [r.name, r]));
  assert.equal(byName['Steak frites'].lines.length, 3);
  assert.equal(byName['Steak frites'].lines[2].type, 'recipe');         // herb butter defined later in the file
  assert.equal(byName['Steak frites'].lines[2].ref, byName['Herb butter'].id);
  assert.equal(byName['Herb butter'].kind, 'prep');
  assert.equal(byName['Herb butter'].yieldUnit, 'lb');
  assert.equal(byName['Caesar salad'].id, 'm_caesar');                  // replaces the existing recipe
  assert.equal(byName['Caesar salad'].lines[1].type, 'recipe');          // links to existing prep "Caesar dressing"
  assert.equal(byName['Caesar salad'].lines[1].ref, 'p_caesar');
  assert.equal(byName['Steak frites'].lines[1].ref, 'p_fries');         // "Fries one portion" matches "Fries, one portion"
  assert.deepEqual(res.newIngredients.map(i => i.name).sort(), ['Hanger steak', 'Parsley']);
  assert.equal(res.problems.length, 1);
});

test('menu price endings', () => {
  close(C.menuPrice(11.2, '95'), 11.95);
  close(C.menuPrice(11.96, '95'), 12.95);
  close(C.menuPrice(11.95, '95'), 11.95);
  close(C.menuPrice(11.2, '99'), 11.99);
  close(C.menuPrice(11.2, '50'), 11.5);
  close(C.menuPrice(11.2, 'step', 0.25), 11.25);
  assert.equal(C.menuPrice(0, '95'), 0);
});

test('POS product mix import sums by item and matches names loosely', () => {
  const rows = C.parseCSV('Item Name,Qty Sold,Net Sales\nClassic Burger,400,6000\nclassic burger,420,6300\nCHICKEN TACOS (3),640,8640\nSoda,900,2700\nBad,x,0');
  const map = C.guessMapping(rows[0], C.SALES_FIELDS);
  assert.deepEqual(map, { item: 0, qty: 1 });
  const res = C.salesFromCSV(rows.slice(1), map, sampleState().recipes);
  assert.deepEqual(res.matched.map(m => [m.id, m.sold]), [['m_burger', 820], ['m_tacos', 640]]);
  assert.deepEqual(res.unmatched, [{ name: 'Soda', sold: 900 }]);
});

test('supplier quotes compare per usable unit and switching keeps the old price', () => {
  const ing = { id: 'x', name: 'Flour', supplier: 'A', packQty: 50, packUnit: 'lb', packPrice: 30, yieldPct: 100, gramsPerCup: 125, history: [],
    quotes: [{ id: 'q1', supplier: 'B', packQty: 25, packUnit: 'kg', packPrice: 30 }, { id: 'q2', supplier: 'C', packQty: 10, packUnit: 'lb', packPrice: 7 }, { id: 'q3', supplier: 'D', packQty: 10, packUnit: 'cup', packPrice: 1 }, { id: 'q4', supplier: 'E', packQty: 12, packUnit: 'ea', packPrice: 5 }] };
  const c = C.compareQuotes(ing);
  // A: 30 / 22680 g; B: 30 / 25000 g, cheaper by ~9.3%
  const b = c.quotes.find(x => x.q.id === 'q1');
  assert.ok(Math.abs(b.diff - (22679.6185 / 25000 - 1)) < 1e-6);
  assert.ok(c.quotes.find(x => x.q.id === 'q2').diff > 0);
  // cup quote converts through grams per cup: 1 / 1250 g
  const cup = c.quotes.find(x => x.q.id === 'q3');
  assert.ok(Math.abs(cup.unitCost - 1 / 1250) < 1e-9);
  assert.equal(c.quotes[0].q.id, 'q3');
  // count quote can't convert without grams each
  const ea = c.quotes.find(x => x.q.id === 'q4');
  assert.equal(ea.unitCost, null); assert.ok(ea.note);
  const sw = C.switchToQuote(ing, 'q1', '2026-12-29');
  assert.equal(sw.supplier, 'B'); assert.equal(sw.packUnit, 'kg'); assert.equal(sw.packPrice, 30);
  assert.equal(sw.quotes.length, 4);
  assert.ok(sw.quotes.some(q => q.supplier === 'A' && q.packQty === 50 && q.packUnit === 'lb'));
  assert.equal(sw.history.at(-1).supplier, 'A');
  assert.equal(ing.supplier, 'A', 'original not mutated');
});

test('supplierSavings uses current sales to price a switch', () => {
  const st = C.normalizeState(sampleState());
  const s = C.supplierSavings(st);
  assert.ok(s.rows.length >= 1);
  for (const r of s.rows) assert.ok(r.diff < 0);
  assert.ok(s.total > 0);
  assert.ok(!s.rows.some(r => r.ing.id === 'mozz'), 'a dearer quote is not a saving');
});

test('order guide covers the days asked, minus what is on hand, in whole packs', () => {
  const st = C.normalizeState({ settings: { period: 'week' }, ingredients: [
    { id: 'a', name: 'Beef', supplier: 'M', packQty: 10, packUnit: 'lb', packPrice: 50 },
    { id: 'b', name: 'Buns', supplier: 'B', packQty: 12, packUnit: 'ea', packPrice: 6 },
  ], recipes: [{ id: 'r', name: 'Burger', kind: 'menu', price: 12, sold: 140, yieldQty: 1, lines: [{ type: 'ing', ref: 'a', qty: 4, unit: 'oz' }, { type: 'ing', ref: 'b', qty: 1, unit: 'ea' }] }] });
  // 140 burgers a week = 35 lb beef (3.5 packs), 140 buns (11.67 packs)
  let g = C.orderGuide(st, { days: 7, safetyPct: 0 });
  assert.deepEqual(g.groups.map(x => x.supplier), ['B', 'M']);
  const beef = g.groups[1].rows[0];
  assert.ok(Math.abs(beef.need - 3.5) < 1e-9); assert.equal(beef.order, 4); assert.equal(beef.cost, 200);
  g = C.orderGuide(st, { days: 3.5, safetyPct: 10, onHand: { a: 1, b: 20 } });
  // beef: 1.75 * 1.1 = 1.925 - 1 = 0.925 -> 1; buns: 5.83*1.1=6.42 - 20 -> 0
  assert.equal(g.groups[1].rows[0].order, 1);
  assert.equal(g.groups[0].rows[0].order, 0);
  assert.equal(g.total, 50);
  assert.equal(g.packsToOrder, 1);
});

test('waste log values raw food at purchase price, prep at batch cost, dishes at plate cost', () => {
  const st = C.normalizeState({ ingredients: [{ id: 'p', name: 'Potatoes', packQty: 50, packUnit: 'lb', packPrice: 25, yieldPct: 80 }],
    recipes: [
      { id: 'f', name: 'Fries prep', kind: 'prep', yieldQty: 10, yieldUnit: 'lb', lines: [{ type: 'ing', ref: 'p', qty: 10, unit: 'lb' }] },
      { id: 'd', name: 'Fries', kind: 'menu', price: 5, yieldQty: 1, lines: [{ type: 'recipe', ref: 'f', qty: 8, unit: 'oz' }] },
    ],
    waste: [
      { id: 'w1', date: '2026-12-01', type: 'ing', ref: 'p', qty: 10, unit: 'lb', reason: 'Spoiled' },
      { id: 'w2', date: '2026-12-02', type: 'recipe', ref: 'f', qty: 2, unit: 'lb', reason: 'Over-prepped' },
      { id: 'w3', date: '2026-12-03', type: 'recipe', ref: 'd', qty: 4, unit: 'ea', reason: 'Dropped or burned' },
      { id: 'w4', date: '2026-11-03', type: 'ing', ref: 'p', qty: 1, unit: 'lb', reason: 'Spoiled' },
      { id: 'w5', date: '2026-12-04', type: 'ing', ref: 'gone', qty: 1, unit: 'lb' },
    ] });
  // raw: 10 lb at $0.50 = $5 (no yield); prep: usable $0.625/lb -> 10 lb costs $6.25, so 2 lb = $1.25; dish: 0.5 lb = $0.3125 x 4 = $1.25
  const s = C.wasteSummary(st, '2026-12-01', '2026-12-31');
  assert.ok(Math.abs(s.total - 7.5) < 1e-9);
  assert.equal(s.byReason[0][0], 'Spoiled');
  assert.equal(s.rows.length, 4);
  assert.equal(s.problems.length, 1);
});

test('event quote: cost per guest, price at target, shopping list from portions', () => {
  const st = C.normalizeState({ settings: { targetPct: 30, priceStep: 0.25 }, ingredients: [
    { id: 'b', name: 'Beef', packQty: 10, packUnit: 'lb', packPrice: 50 },
    { id: 'n', name: 'Buns', packQty: 12, packUnit: 'ea', packPrice: 6 },
  ], recipes: [
    { id: 's', name: 'Slider', kind: 'menu', price: 4, yieldQty: 1, sold: 999, lines: [{ type: 'ing', ref: 'b', qty: 2, unit: 'oz' }, { type: 'ing', ref: 'n', qty: 1, unit: 'ea' }] },
    { id: 'x', name: 'Unused', kind: 'menu', price: 4, yieldQty: 1, sold: 50, lines: [{ type: 'ing', ref: 'b', qty: 8, unit: 'oz' }] },
  ] });
  // slider: 2 oz beef = $0.625 + bun $0.50 = $1.125
  const q = C.eventQuote(st, { guests: 40, targetPct: 25, items: [{ ref: 's', perGuest: 2 }] });
  assert.equal(q.rows[0].portions, 80);
  assert.ok(Math.abs(q.total - 90) < 1e-9);
  assert.ok(Math.abs(q.perGuest - 2.25) < 1e-9);
  assert.equal(q.pricePerGuest, 9);
  const beef = q.shopping.find(r => r.ing.id === 'b');
  assert.ok(Math.abs(beef.packs - 1) < 1e-9, '160 oz of beef is one 10 lb case');
  assert.equal(q.shopping.find(r => r.ing.id === 'n').packs.toFixed(3), (80 / 12).toFixed(3));
  assert.equal(C.eventQuote(st, { guests: 0, items: [] }).pricePerGuest, 0);
});

test('prime cost adds labor to food used when labor is given', () => {
  const a = C.actualFoodCost({ opening: 1000, purchases: 3000, closing: 1200, sales: 10000, labor: 3200 }, 0.27);
  assert.equal(a.used, 2800);
  assert.ok(Math.abs(a.laborPct - 0.32) < 1e-9);
  assert.ok(Math.abs(a.primePct - 0.6) < 1e-9);
  const b = C.actualFoodCost({ opening: 1000, purchases: 3000, closing: 1200, sales: 10000 });
  assert.equal(b.primePct, null);
});

test('recipes export and import back to the same recipes', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const rows = C.recipesToCSVRows(st);
  const csv = C.toCSV(rows);
  const parsed = C.parseCSV(csv);
  const map = C.guessMapping(parsed[0], C.RECIPE_FIELDS);
  assert.equal(map.yieldUnit, 5); assert.equal(map.yieldQty, 4);
  let n = 0; const res = C.recipesFromCSV(parsed.slice(1), map, st, (p) => p + (n++));
  assert.equal(res.problems.length, 0, res.problems.join('; '));
  assert.equal(res.newIngredients.length, 0);
  assert.equal(res.recipes.length, st.recipes.length);
  for (const r of st.recipes) {
    const back = res.recipes.find(x => x.id === r.id);
    assert.ok(back, r.name);
    assert.equal(back.lines.length, r.lines.length, r.name);
    const a = C.costRecipe(r, st), b = C.costRecipe({ ...r, lines: back.lines }, st);
    assert.ok(Math.abs(a.total - b.total) < 1e-6, r.name);
  }
});

test('event quote adds flat charges and a service charge on food', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const ev = { ...st.events[0], extras: [{ label: 'Delivery', amount: 40 }, { label: '', amount: 0 }], servicePct: 18 };
  const q = C.eventQuote(st, ev);
  assert.equal(q.extras.length, 1);
  assert.equal(q.extrasTotal, 40);
  assert.ok(Math.abs(q.service - q.revenue * 0.18) < 1e-9);
  assert.ok(Math.abs(q.clientTotal - (q.revenue + 40 + q.service)) < 1e-9);
});

test('prep list follows sauces inside sauces and subtracts what is made', () => {
  const st = C.normalizeState({ settings: { period: 'week' }, ingredients: [{ id: 'i1', name: 'Mayo', packQty: 1, packUnit: 'qt', packPrice: 5 }],
    recipes: [
      { id: 'base', kind: 'prep', name: 'Aioli base', yieldQty: 1, yieldUnit: 'qt', lines: [{ type: 'ing', ref: 'i1', qty: 1, unit: 'qt' }] },
      { id: 'sauce', kind: 'prep', name: 'Burger sauce', yieldQty: 2, yieldUnit: 'qt', lines: [{ type: 'recipe', ref: 'base', qty: 1, unit: 'qt' }] },
      { id: 'b', kind: 'menu', name: 'Burger', price: 15, yieldQty: 1, sold: 70, lines: [{ type: 'recipe', ref: 'sauce', qty: 2, unit: 'floz' }] },
    ] });
  const p = C.prepList(st, { days: 7 });
  const sauce = p.rows.find(r => r.recipe.id === 'sauce'), base = p.rows.find(r => r.recipe.id === 'base');
  assert.ok(Math.abs(sauce.need - 140 / 32) < 1e-9, 'sauce need in quarts'); // 70 burgers x 2 fl oz
  assert.ok(Math.abs(sauce.batches - 140 / 64) < 1e-9);
  assert.ok(Math.abs(base.need - 140 / 64) < 1e-9, 'half a quart of base per 2 qt batch');
  assert.ok(p.rows.indexOf(sauce) < p.rows.indexOf(base));
  const q = C.prepList(st, { days: 7, onHand: { sauce: 10 } });
  assert.equal(q.rows.find(r => r.recipe.id === 'sauce').make, 0);
  assert.equal(q.rows.find(r => r.recipe.id === 'base'), undefined, 'nothing to make, so no base needed');
});

test('over-portioning cost scales with sales and period', () => {
  const o = C.overPortionCost(3.6, 820, 10, 'month');
  assert.ok(Math.abs(o.perPlate - 0.36) < 1e-9);
  assert.ok(Math.abs(o.perPeriod - 295.2) < 1e-9);
  assert.ok(Math.abs(o.perYear - 295.2 * 12) < 1);
});

test('the offline cache lists only files that exist', async () => {
  const fs = await import('node:fs');
  const url = await import('node:url');
  const dir = url.fileURLToPath(new URL('../app/', import.meta.url));
  const sw = fs.readFileSync(dir + 'sw.js', 'utf8');
  const files = JSON.parse(sw.match(/const FILES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  for (const f of files) if (f !== './') assert.ok(fs.existsSync(dir + f.slice(2)), f);
  const man = JSON.parse(fs.readFileSync(dir + 'manifest.webmanifest', 'utf8'));
  assert.ok(man.name && man.icons.length);
});

test('quote text lists prices and the total, never costs', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const txt = C.quoteText(st, { ...st.events[0], servicePct: 18 }, (v) => '$' + v.toFixed(2));
  assert.match(txt, /40 guests x \$/);
  assert.match(txt, /Delivery and setup: \$45\.00/);
  assert.match(txt, /Service charge \(18% of food\)/);
  assert.match(txt, /Total: \$[\d.]+ before any sales tax/);
  assert.ok(!/cost/i.test(txt));
});

test('plate cost history follows each recorded price change', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const burger = st.recipes.find(r => r.id === 'm_burger');
  const h = C.costHistory(st, burger);
  assert.ok(h.length >= 3, 'beef changed twice');
  assert.equal(h[0].date, null);
  assert.ok(h[0].cost < h.at(-1).cost, 'beef went up');
  assert.ok(Math.abs(h.at(-1).cost - C.costRecipe(burger, st).perPortion) < 1e-9, 'last point is today');
});

test('category summary adds up to the whole menu', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const items = C.menuMetrics(st), me = C.menuEngineering(items), cs = C.categorySummary(items);
  assert.ok(cs.length >= 3);
  assert.ok(Math.abs(cs.reduce((a, g) => a + g.sales, 0) - me.revenue) < 1e-6);
  assert.ok(Math.abs(cs.reduce((a, g) => a + g.marginShare, 0) - 1) < 1e-9);
});

test('a supplier-wide increase only touches that supplier', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const sup = 'Valley Meats';
  const res = C.priceImpact(st, { supplier: sup, pct: 10 });
  assert.ok(res.rows.length > 0 && res.monthlyTotal > 0);
  const all = C.priceImpact(st, { pct: 10 });
  assert.ok(all.monthlyTotal > res.monthlyTotal);
});

test('order guide tops up to the par level', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const ing = st.ingredients.find(i => i.name === 'Active dry yeast');
  const before = C.orderGuide(st, { days: 7, safetyPct: 0, onHand: {} });
  const row = (g) => g.groups.flatMap(x => x.rows).find(r => r.ing.id === ing.id);
  assert.equal(row(before).order, 1);
  ing.par = 4;
  const after = C.orderGuide(st, { days: 7, safetyPct: 0, onHand: { [ing.id]: 1 } });
  assert.equal(row(after).order, 3);
});

test('par levels come in from a price list', () => {
  const header = ['Item', 'Pack size', 'Price', 'Par level'];
  const map = C.guessMapping(header);
  const { items } = C.ingredientsFromCSV([['Yeast', '2 lb', '9.80', '3'], ['Flour', '50 lb', '24', '']], map);
  assert.equal(items[0].par, 3);
  assert.equal(items[1].par, undefined);
  const merged = C.mergeIngredients([{ id: 'a', name: 'Yeast', packQty: 2, packUnit: 'lb', packPrice: 9.8 }], items, () => 'n', '2026-01-01');
  const y = merged.ingredients.find(i => i.name === 'Yeast');
  assert.equal(y.par, 3);
});

test('a menu section can have its own food cost target', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const dessert = st.recipes.find(r => r.kind === 'menu' && r.category === 'Desserts');
  const before = C.menuMetrics(st).find(m => m.id === dessert.id);
  assert.equal(before.target, st.settings.targetPct / 100);
  st.settings.sectionTargets = { Desserts: 20 };
  const after = C.menuMetrics(st).find(m => m.id === dessert.id);
  assert.equal(after.target, 0.2);
  assert.ok(after.suggestedPrice > before.suggestedPrice);
  assert.equal(C.targetFor('Mains', st.settings), st.settings.targetPct / 100);
});

test('catering shopping list is right for a dish that makes several portions', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const dish = st.recipes.find(r => r.kind === 'menu' && (r.lines || []).some(l => l.type !== 'recipe'));
  const one = { ...dish, id: 'one', yieldQty: 1 };
  const four = { ...dish, id: 'four', yieldQty: 4, lines: dish.lines.map(l => ({ ...l, qty: l.qty * 4 })) };
  st.recipes.push(one, four);
  const q1 = C.eventQuote(st, { id: 'e', guests: 40, items: [{ ref: 'one', perGuest: 1 }] });
  const q4 = C.eventQuote(st, { id: 'e', guests: 40, items: [{ ref: 'four', perGuest: 1 }] });
  const cost = (q) => q.shopping.reduce((t, r) => t + (r.cost || 0), 0);
  assert.ok(cost(q1) > 0);
  assert.ok(Math.abs(cost(q1) - cost(q4)) < 0.01, `${cost(q1)} vs ${cost(q4)}`);
});

test('par levels order items that no recipe sells', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  st.ingredients.push({ id: 'gloves', name: 'Gloves', supplier: 'Bakers Supply', packQty: 1, packUnit: 'each', packPrice: 12, par: 3 });
  const g = C.orderGuide(st, { days: 7, safetyPct: 0, onHand: { gloves: 1 } });
  const row = g.groups.flatMap(x => x.rows).find(r => r.ing.id === 'gloves');
  assert.ok(row); assert.equal(row.order, 2);
});

test('review fixes: supplier price list imports', () => {
  assert.deepEqual(C.parsePackSize('4/5 lb'), { qty: 20, unit: 'lb' });
  assert.deepEqual(C.parsePackSize('12/16 oz'), { qty: 192, unit: 'oz' });
  assert.equal(C.parsePackSize('1/2 gal').qty, 0.5);
  assert.equal(C.parseNumber('18,90'), 18.9);
  assert.equal(C.parseNumber('1,250'), 1250);
  assert.equal(C.parseNumber('1.250,00'), 1250);
  const map = C.guessMapping(['Description', 'Pack Size', 'Unit Price']);
  assert.equal(map.packPrice, 2);
  const { items } = C.ingredientsFromCSV([['Cheese', '6', '5 lb', '45'], ['Flour', '50 lb', '', 'call']], { name: 0, packQty: 1, packUnit: 2, packPrice: 3 });
  assert.equal(items[0].packQty, 30); assert.equal(items[0].packUnit, 'lb');
  const flour = { id: 'f', name: 'Flour', supplier: 'Mill Co', packQty: 50, packUnit: 'lb', packPrice: 22, yieldPct: 90 };
  const res = C.mergeIngredients([flour], [items[1]], () => 'n', '2026-01-01');
  const f = res.ingredients.find(i => i.id === 'f');
  assert.equal(f.packPrice, 22, 'an unreadable price keeps the old one');
  assert.equal(res.priceChanges, 0);
  const other = C.mergeIngredients([flour], [{ name: 'Flour', supplier: 'Other Mill', packQty: 50, packUnit: 'lb', packPrice: 20, yieldPct: 100, _packOk: true, _priceOk: true, _yieldGiven: false }], () => 'n', '2026-01-01');
  const f2 = other.ingredients.find(i => i.id === 'f');
  assert.equal(f2.supplier, 'Mill Co'); assert.equal(f2.packPrice, 22); assert.equal(f2.quotes.length, 1); assert.equal(other.quoted, 1);
  const y = C.mergeIngredients([flour], [{ name: 'Flour', supplier: 'Mill Co', packQty: 50, packUnit: 'lb', packPrice: 22, yieldPct: 100, _packOk: true, _priceOk: true, _yieldGiven: true }], () => 'n', '2026-01-01');
  assert.equal(y.ingredients[0].yieldPct, 100, 'a yield of 100 in the file resets the yield');
});

test('review fixes: a deleted dish on a catering quote is reported', async () => {
  const { sampleState } = await import('../app/sample.js');
  const st = C.normalizeState(sampleState());
  const q = C.eventQuote(st, { id: 'e', guests: 10, items: [{ ref: 'gone', perGuest: 1 }] });
  assert.ok(q.problems.some(p => /deleted/.test(p)));
  const flour = { id: 'f', name: 'Flour', packQty: 50, packUnit: 'lb', packPrice: 0, needsPrice: true };
  const m = C.mergeIngredients([flour], [{ name: 'Flour', packQty: 50, packUnit: 'lb', packPrice: 24, yieldPct: 100, _packOk: true, _priceOk: true }], () => 'n', '2026-01-01');
  assert.ok(!m.ingredients[0].needsPrice);
});
