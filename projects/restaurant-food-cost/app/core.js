// Plate Cost core: units, costing, menu engineering, CSV.
// Pure functions only (no DOM), so they can be tested in Node.

export const UNITS = {
  g: { dim: 'mass', f: 1, label: 'g' },
  kg: { dim: 'mass', f: 1000, label: 'kg' },
  oz: { dim: 'mass', f: 28.349523125, label: 'oz' },
  lb: { dim: 'mass', f: 453.59237, label: 'lb' },
  ml: { dim: 'vol', f: 1, label: 'ml' },
  l: { dim: 'vol', f: 1000, label: 'L' },
  tsp: { dim: 'vol', f: 4.92892159375, label: 'tsp' },
  tbsp: { dim: 'vol', f: 14.78676478125, label: 'tbsp' },
  floz: { dim: 'vol', f: 29.5735295625, label: 'fl oz' },
  cup: { dim: 'vol', f: 236.5882365, label: 'cup' },
  pt: { dim: 'vol', f: 473.176473, label: 'pint' },
  qt: { dim: 'vol', f: 946.352946, label: 'quart' },
  gal: { dim: 'vol', f: 3785.411784, label: 'gallon' },
  ea: { dim: 'count', f: 1, label: 'each' },
  dozen: { dim: 'count', f: 12, label: 'dozen' },
};

export const UNIT_ORDER = ['g', 'kg', 'oz', 'lb', 'ml', 'l', 'tsp', 'tbsp', 'floz', 'cup', 'pt', 'qt', 'gal', 'ea', 'dozen'];

const ALIASES = {
  g: 'g', gram: 'g', grams: 'g', gr: 'g', gm: 'g',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
  oz: 'oz', ozs: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', '#': 'lb',
  ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml', cc: 'ml',
  l: 'l', lt: 'l', ltr: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  tsp: 'tsp', t: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  tbsp: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  floz: 'floz', 'fl oz': 'floz', 'fl. oz': 'floz', 'fl.oz': 'floz', 'fluid ounce': 'floz', 'fluid ounces': 'floz',
  cup: 'cup', cups: 'cup', c: 'cup',
  pt: 'pt', pint: 'pt', pints: 'pt',
  qt: 'qt', qts: 'qt', quart: 'qt', quarts: 'qt',
  gal: 'gal', gals: 'gal', gallon: 'gal', gallons: 'gal',
  ea: 'ea', each: 'ea', ct: 'ea', count: 'ea', pc: 'ea', pcs: 'ea', piece: 'ea', pieces: 'ea', unit: 'ea', units: 'ea', portion: 'ea', portions: 'ea', serving: 'ea', servings: 'ea',
  dozen: 'dozen', dz: 'dozen', doz: 'dozen',
};

export function parseUnit(s) {
  if (s == null) return null;
  // "T" (capital) is tablespoon in many recipes, lowercase "t" teaspoon.
  if (String(s).trim() === 'T') return 'tbsp';
  const k = String(s).trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
  if (UNITS[k]) return k;
  if (ALIASES[k]) return ALIASES[k];
  return null;
}

// Parses numbers like "1,234.5", "$3.20", "1 1/2", "3/4", "½".
export function parseNumber(s) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  if (s == null) return NaN;
  let t = String(s).trim().replace(/[$€£¥\s]+/g, ' ').trim();
  const vulgar = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
  let extra = 0;
  for (const [ch, v] of Object.entries(vulgar)) {
    if (t.includes(ch)) { extra += v; t = t.replace(ch, '').trim(); }
  }
  if (t === '') return extra || NaN;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1).trim(); }
  if (t.startsWith('-')) { neg = !neg; t = t.slice(1).trim(); }
  let m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  let v;
  if (m) v = +m[1] + (+m[2]) / (+m[3]);
  else if ((m = t.match(/^(\d+)\/(\d+)$/))) v = (+m[1]) / (+m[2]);
  else if (/^\d+,\d{1,2}$/.test(t)) v = parseFloat(t.replace(',', '.')); // decimal comma: 18,90
  else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) v = parseFloat(t.replace(/\./g, '').replace(',', '.')); // 1.250,00
  else {
    const clean = t.replace(/,/g, '');
    v = /^\d*\.?\d+(e-?\d+)?$/i.test(clean) || /^\d+\.$/.test(clean) ? parseFloat(clean) : NaN;
  }
  if (Number.isNaN(v)) return NaN;
  v += extra;
  return neg ? -v : v;
}

// "50 lb", "6 x 1 gal", "6x#10"? -> {qty, unit}. Returns null if not understood.
export function parsePackSize(s) {
  if (s == null) return null;
  const t = String(s).trim().toLowerCase();
  let m = t.match(/^([\d.,\/ ]+?)\s*[x×*]\s*([\d.,\/ ]+?)\s*([a-z#. ]+)$/);
  if (m) {
    const a = parseNumber(m[1]), b = parseNumber(m[2]), u = parseUnit(m[3]);
    if (!Number.isNaN(a) && !Number.isNaN(b) && u) return { qty: a * b, unit: u };
  }
  // Distributor shorthand "count/size unit": 4/5 lb is four 5 lb packs, 12/16 oz is twelve 16 oz.
  // Read as a fraction only when it is one, like 1/2 gal.
  m = t.match(/^(\d+)\s*\/\s*(\d+(?:\.\d+)?)\s*([a-z#][a-z#. ]*)$/);
  if (m && +m[1] >= 1 && +m[2] >= 1 && !(+m[1] < +m[2] && +m[1] === 1)) {
    const u = parseUnit(m[3]);
    if (u) return { qty: +m[1] * +m[2], unit: u };
  }
  m = t.match(/^([\d.,\/ ½¼¾]+?)\s*([a-z#][a-z#. ]*)$/);
  if (m) {
    const a = parseNumber(m[1]), u = parseUnit(m[2]);
    if (!Number.isNaN(a) && u) return { qty: a, unit: u };
  }
  return null;
}

export class CostError extends Error {}

// Convert qty in unit -> amount in base unit of target dimension, using item density/each weight.
export function toBase(qty, unit, dim, item = {}) {
  const u = UNITS[unit];
  if (!u) throw new CostError(`Unknown unit "${unit}"`);
  const base = qty * u.f; // base of its own dim
  if (u.dim === dim) return base;
  const gPerMl = num(item.gramsPerCup) > 0 ? item.gramsPerCup / UNITS.cup.f : null;
  const gEach = num(item.gramsEach) > 0 ? item.gramsEach : null;
  // to grams first
  let grams;
  if (u.dim === 'mass') grams = base;
  else if (u.dim === 'vol') { if (!gPerMl) throw convErr(unit, dim, item); grams = base * gPerMl; }
  else { if (!gEach) throw convErr(unit, dim, item); grams = base * gEach; }
  if (dim === 'mass') return grams;
  if (dim === 'vol') { if (!gPerMl) throw convErr(unit, dim, item); return grams / gPerMl; }
  if (dim === 'count') { if (!gEach) throw convErr(unit, dim, item); return grams / gEach; }
  throw new CostError('Bad dimension');
}

function convErr(unit, dim, item) {
  const dims = [UNITS[unit].dim, dim];
  const needs = [];
  if (dims.includes('vol') && !(num(item.gramsPerCup) > 0)) needs.push('the weight of 1 cup');
  if (dims.includes('count') && !(num(item.gramsEach) > 0)) needs.push('the weight of 1 each');
  return new CostError(`Can't convert ${UNITS[unit].label} to ${dimName(dim)} for "${item.name || 'item'}". Add ${needs.join(' and ') || 'a conversion'} to it, or use a ${dimName(dim)} unit.`);
}

export function dimName(d) { return d === 'mass' ? 'weight' : d === 'vol' ? 'volume' : 'count'; }
function num(x) { const v = Number(x); return Number.isFinite(v) ? v : 0; }

// Cost of one base unit (g / ml / each) of usable ingredient, after yield.
export function ingredientUnitCost(ing) {
  const u = UNITS[ing.packUnit];
  if (!u) throw new CostError(`"${ing.name}" has no valid pack unit`);
  const packBase = num(ing.packQty) * u.f;
  if (!(packBase > 0)) throw new CostError(`"${ing.name}" needs a pack size above zero`);
  let y = ing.yieldPct === '' || ing.yieldPct == null ? 100 : num(ing.yieldPct);
  if (!(y > 0)) throw new CostError(`"${ing.name}" needs a yield above 0%`);
  y = Math.min(y, 100);
  return { dim: u.dim, cost: num(ing.packPrice) / packBase / (y / 100) };
}

export function indexState(state) {
  const ing = new Map(state.ingredients.map(i => [i.id, i]));
  const rec = new Map(state.recipes.map(r => [r.id, r]));
  return { ing, rec };
}

// Returns {total, perPortion, lines:[{cost,error}], errors:[]}
export function costRecipe(recipe, state, idx = indexState(state), stack = []) {
  if (stack.includes(recipe.id)) throw new CostError(`"${recipe.name}" uses itself (circular recipe)`);
  const nextStack = [...stack, recipe.id];
  const lines = [];
  const errors = [];
  let total = 0;
  for (const line of recipe.lines || []) {
    try {
      const c = costLine(line, state, idx, nextStack);
      lines.push({ cost: c });
      total += c;
    } catch (e) {
      if (!(e instanceof CostError)) throw e;
      lines.push({ cost: 0, error: e.message });
      errors.push(e.message);
    }
  }
  const portions = num(recipe.yieldQty) > 0 ? num(recipe.yieldQty) : 1;
  const perPortion = recipe.kind === 'prep' ? total : total / portions;
  return { total, perPortion, lines, errors };
}

export function costLine(line, state, idx = indexState(state), stack = []) {
  const qty = num(line.qty);
  if (qty < 0) throw new CostError('Quantity cannot be negative');
  if (line.type === 'recipe') {
    const sub = idx.rec.get(line.ref);
    if (!sub) throw new CostError('Missing prep recipe');
    const unitCost = prepUnitCost(sub, state, idx, stack);
    const amt = toBase(qty, line.unit, unitCost.dim, sub);
    return amt * unitCost.cost;
  }
  const ing = idx.ing.get(line.ref);
  if (!ing) throw new CostError('Missing ingredient');
  const uc = ingredientUnitCost(ing);
  const amt = toBase(qty, line.unit, uc.dim, ing);
  return amt * uc.cost;
}

// cost per base unit of a prep recipe's yield
export function prepUnitCost(sub, state, idx, stack) {
  const r = costRecipe(sub, state, idx, stack);
  if (r.errors.length) throw new CostError(`Prep "${sub.name}": ${r.errors[0]}`);
  const u = UNITS[sub.yieldUnit];
  if (!u) throw new CostError(`Prep "${sub.name}" has no yield unit`);
  const yb = num(sub.yieldQty) * u.f;
  if (!(yb > 0)) throw new CostError(`Prep "${sub.name}" needs a yield above zero`);
  return { dim: u.dim, cost: r.total / yb };
}

// Target food cost for a menu section: its own target if set, otherwise the menu-wide one (default 30%).
export function targetFor(category, settings = {}) {
  const own = num((settings.sectionTargets || {})[category || '']);
  if (own > 0 && own < 100) return own / 100;
  return num(settings.targetPct) > 0 ? num(settings.targetPct) / 100 : 0.3;
}

export function menuItemMetrics(recipe, state, idx = indexState(state), settings = state.settings || {}) {
  const c = costRecipe(recipe, state, idx);
  const price = num(recipe.price);
  const cost = c.perPortion;
  const target = targetFor(recipe.category, settings);
  return {
    id: recipe.id,
    target,
    name: recipe.name,
    category: recipe.category || '',
    price,
    cost,
    foodCostPct: price > 0 ? cost / price : null,
    margin: price - cost,
    sold: num(recipe.sold),
    suggestedPrice: cost > 0 ? menuPrice(cost / target, settings.priceStyle || 'step', num(settings.priceStep) || 0.25) : 0,
    errors: c.errors,
  };
}

export function roundUp(x, step) {
  if (!(step > 0)) return x;
  return Math.ceil(x / step - 1e-9) * step;
}

export function menuMetrics(state) {
  const idx = indexState(state);
  return state.recipes.filter(r => r.kind !== 'prep').map(r => menuItemMetrics(r, state, idx));
}

// Kasavana & Smith menu engineering.
export function menuEngineering(items, popularityFactor = 0.7) {
  // Every priced dish on the menu counts, sold or not (Kasavana and Smith use the whole menu for the 70% rule).
  const sold = items.filter(i => i.sold > 0 || i.price > 0);
  const n = sold.length;
  const totalSold = sold.reduce((a, i) => a + (i.sold || 0), 0);
  if (!n || !totalSold) return { items: [], totalSold: 0, avgMargin: 0, popThreshold: 0, revenue: 0, cost: 0, foodCostPct: null };
  const revenue = sold.reduce((a, i) => a + i.price * i.sold, 0);
  const cost = sold.reduce((a, i) => a + i.cost * i.sold, 0);
  const avgMargin = sold.reduce((a, i) => a + i.margin * i.sold, 0) / totalSold;
  const popThreshold = (1 / n) * popularityFactor;
  const out = sold.map(i => {
    const mix = (i.sold || 0) / totalSold;
    const highPop = mix >= popThreshold;
    const highCM = i.margin >= avgMargin;
    const cls = highPop && highCM ? 'Star' : highPop ? 'Plowhorse' : highCM ? 'Puzzle' : 'Dog';
    return { ...i, mix, highPop, highCM, cls, totalMargin: i.margin * (i.sold || 0) };
  });
  return { items: out, totalSold, avgMargin, popThreshold, revenue, cost, foodCostPct: revenue > 0 ? cost / revenue : null };
}

export const CLASS_ADVICE = {
  Star: 'Popular and profitable. Keep it consistent and visible; test small price rises.',
  Plowhorse: 'Popular but low margin. Trim portion or cost, re-engineer the recipe, or raise the price a little.',
  Puzzle: 'Profitable but slow. Move it up the menu, rename or describe it better, or have staff suggest it.',
  Dog: 'Low on both. Rework it, swap it for something new, or drop it.',
};

// Effect of changing one ingredient's pack price (or a % on a category, a supplier or everything).
export function priceImpact(state, change) {
  const before = menuMetrics(state);
  const next = structuredCloneSafe(state);
  for (const ing of next.ingredients) {
    if (change.ingredientId && ing.id === change.ingredientId) {
      if (change.newPrice != null) ing.packPrice = num(change.newPrice);
      else if (change.pct != null) ing.packPrice = num(ing.packPrice) * (1 + change.pct / 100);
    } else if (!change.ingredientId && change.pct != null && (!change.category || ing.category === change.category) && (!change.supplier || (ing.supplier || '') === change.supplier)) {
      ing.packPrice = num(ing.packPrice) * (1 + change.pct / 100);
    }
  }
  const after = menuMetrics(next);
  const rows = before.map((b, k) => {
    const a = after[k];
    return { id: b.id, name: b.name, price: b.price, target: b.target, oldCost: b.cost, newCost: a.cost, delta: a.cost - b.cost,
      oldPct: b.foodCostPct, newPct: a.foodCostPct, monthly: (a.cost - b.cost) * b.sold };
  }).filter(r => Math.abs(r.delta) > 1e-9).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
  return { rows, monthlyTotal: rows.reduce((s, r) => s + r.monthly, 0) };
}

function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }

// Which recipes (menu and prep) use an ingredient, directly or through a prep recipe.
export function usedBy(state, ingredientId) {
  const idx = indexState(state);
  const uses = (r, seen = new Set()) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return (r.lines || []).some(l => (l.type !== 'recipe' && l.ref === ingredientId) ||
      (l.type === 'recipe' && idx.rec.get(l.ref) && uses(idx.rec.get(l.ref), seen)));
  };
  return state.recipes.filter(r => uses(r));
}

// ---------- CSV ----------
export function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const sample = text.slice(0, 2000);
  const delim = [',', ';', '\t'].map(d => [d, (sample.match(new RegExp(d === '\t' ? '\t' : '\\' + d, 'g')) || []).length])
    .sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"' && field === '') q = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(f => f.trim() !== '')) rows.push(row);
  return rows;
}

export function toCSV(rows) {
  return rows.map(r => r.map(v => {
    let s = v == null ? '' : String(v);
    // Guard against spreadsheet formula injection.
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}

const ING_FIELDS = {
  name: ['name', 'item', 'ingredient', 'product', 'description', 'item description', 'product name'],
  supplier: ['supplier', 'vendor', 'distributor', 'brand'],
  category: ['category', 'type', 'group', 'class'],
  packQty: ['pack qty', 'pack quantity', 'qty', 'quantity', 'size', 'pack size', 'case size', 'unit size'],
  packUnit: ['pack unit', 'unit', 'uom', 'unit of measure', 'units'],
  packPrice: ['price', 'pack price', 'case price', 'cost', 'unit price', 'amount', 'price per case'],
  yieldPct: ['yield', 'yield %', 'yield pct', 'usable %', 'usable'],
  sku: ['sku', 'item #', 'item number', 'code', 'product code'],
  par: ['par', 'par (packs)', 'par level', 'keep at least'],
};

export function guessMapping(header, fields = ING_FIELDS) {
  const h = header.map(x => String(x).trim().toLowerCase());
  const map = {};
  const used = new Set();
  // Exact header names first for every field, then partial matches, so "Unit Price" can't take "Unit"'s place.
  for (const [key, names] of Object.entries(fields)) {
    const idx = h.findIndex((x, i) => !used.has(i) && names.includes(x));
    if (idx >= 0) { map[key] = idx; used.add(idx); }
  }
  for (const [key, names] of Object.entries(fields)) {
    if (map[key] != null) continue;
    const idx = h.findIndex((x, i) => !used.has(i) && names.some(n => x.includes(n)));
    if (idx >= 0) { map[key] = idx; used.add(idx); }
  }
  return map;
}

// Turn CSV rows into ingredient objects. Returns {items, problems}
export function ingredientsFromCSV(rows, mapping) {
  const items = [];
  const problems = [];
  rows.forEach((r, k) => {
    const get = key => mapping[key] != null ? (r[mapping[key]] ?? '').trim() : '';
    const name = get('name');
    if (!name) return;
    let qty = parseNumber(get('packQty'));
    let unit = parseUnit(get('packUnit'));
    // Pack count in one column and size in the other: Pack 6, Size "5 lb" is 30 lb.
    const sizeCol = !unit && !Number.isNaN(qty) ? parsePackSize(get('packUnit')) : null;
    if (sizeCol) { qty = qty * sizeCol.qty; unit = sizeCol.unit; }
    if (!unit || Number.isNaN(qty)) {
      const p = parsePackSize(get('packQty')) || parsePackSize(get('packUnit')) || parsePackSize(`${get('packQty')} ${get('packUnit')}`);
      if (p) { qty = p.qty; unit = p.unit; }
    }
    const price = parseNumber(get('packPrice'));
    let y = parseNumber(String(get('yieldPct')).replace('%', ''));
    if (!Number.isNaN(y) && y > 0 && y <= 1) y = y * 100;
    if (!unit || Number.isNaN(qty) || !(qty > 0)) problems.push(`Row ${k + 2} (${name}): pack size not understood`);
    if (Number.isNaN(price)) problems.push(`Row ${k + 2} (${name}): price not understood`);
    const packOk = !!unit && !Number.isNaN(qty) && qty > 0, priceOk = !Number.isNaN(price);
    items.push({
      name, supplier: get('supplier'), category: get('category'), sku: get('sku'),
      packQty: packOk ? qty : 0, packUnit: unit || 'ea',
      packPrice: priceOk ? price : 0,
      yieldPct: Number.isNaN(y) || !(y > 0) ? 100 : Math.min(100, y),
      // Marks for the merge, removed before saving: what this row could not read, and whether it gave a yield.
      _packOk: packOk, _priceOk: priceOk, _yieldGiven: !Number.isNaN(y) && y > 0,
      ...(() => { const p = parseNumber(get('par')); return p > 0 ? { par: p } : {}; })(),
    });
  });
  return { items, problems };
}

// Merge an imported price list into the ingredients by name (case-insensitive). A row from a different
// supplier than the one you buy from is kept as a quote on that ingredient.
export function mergeIngredients(existing, incoming, makeId, today) {
  const key = i => (i.name || '').trim().toLowerCase();
  const byKey = new Map(existing.map(i => [key(i), i]));
  let added = 0, updated = 0, priceChanges = 0, quoted = 0;
  const clean = ({ _packOk, _priceOk, _yieldGiven, ...rest }) => rest;
  const out = existing.map(i => ({ ...i }));
  const outByKey = new Map(out.map(i => [key(i), i]));
  for (const inc of incoming) {
    const cur = outByKey.get(key(inc));
    const packOk = inc._packOk !== false, priceOk = inc._priceOk !== false;
    if (cur && inc.supplier && cur.supplier && inc.supplier.trim().toLowerCase() !== cur.supplier.trim().toLowerCase()) {
      // Another supplier's price for an item you already buy: keep it as a quote to compare, don't switch suppliers.
      if (packOk && priceOk) {
        const qid = 'q_' + inc.supplier.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        cur.quotes = [...(cur.quotes || []).filter(q => q.id !== qid), { id: qid, supplier: inc.supplier, sku: inc.sku || '', packQty: inc.packQty, packUnit: inc.packUnit, packPrice: inc.packPrice, date: today }];
        quoted++;
      }
      continue;
    }
    if (cur) {
      // Keep the current pack and price when the row's were blank or not understood.
      const next = { packQty: packOk ? inc.packQty : cur.packQty, packUnit: packOk ? inc.packUnit : cur.packUnit, packPrice: priceOk ? inc.packPrice : cur.packPrice };
      if (Math.abs(num(cur.packPrice) - num(next.packPrice)) > 1e-9 || cur.packQty !== next.packQty || cur.packUnit !== next.packUnit) {
        cur.history = [...(cur.history || []), { date: today, packPrice: num(cur.packPrice), packQty: cur.packQty, packUnit: cur.packUnit }];
        priceChanges++;
      }
      Object.assign(cur, { ...next, supplier: inc.supplier || cur.supplier, category: inc.category || cur.category, sku: inc.sku || cur.sku });
      if (priceOk && inc.packPrice > 0) delete cur.needsPrice;
      if (inc._yieldGiven ?? inc.yieldPct !== 100) cur.yieldPct = inc.yieldPct;
      if (inc.par > 0) cur.par = inc.par;
      updated++;
    } else {
      const n = { id: makeId(), ...clean(inc), history: [], ...(priceOk && inc.packPrice > 0 ? {} : { needsPrice: true }) };
      out.push(n); outByKey.set(key(n), n); added++;
    }
  }
  void byKey;
  return { ingredients: out, added, updated, priceChanges, quoted };
}

// Validate & migrate an imported/saved state.
export function normalizeState(s) {
  if (!s || typeof s !== 'object') throw new Error('Not a Plate Cost file');
  const st = {
    version: 1,
    settings: { currency: 'USD', targetPct: 30, priceStep: 0.25, period: 'month', ...(s.settings || {}) },
    ingredients: Array.isArray(s.ingredients) ? s.ingredients : [],
    recipes: Array.isArray(s.recipes) ? s.recipes : [],
    counts: Array.isArray(s.counts) ? s.counts : [],
    waste: Array.isArray(s.waste) ? s.waste.filter(w => w && w.id && /^\d{4}-\d{2}-\d{2}$/.test(String(w.date || ''))) : [],
    events: Array.isArray(s.events) ? s.events.filter(e => e && e.id).map(e => ({ ...e, items: Array.isArray(e.items) ? e.items : [], extras: Array.isArray(e.extras) ? e.extras.filter(x => x && typeof x === 'object') : [] })) : [],
    onHand: s.onHand && typeof s.onHand === 'object' && !Array.isArray(s.onHand) ? s.onHand : {},
    prepOnHand: s.prepOnHand && typeof s.prepOnHand === 'object' && !Array.isArray(s.prepOnHand) ? s.prepOnHand : {},
  };
  for (const i of st.ingredients) {
    if (!i.id) throw new Error('Ingredient without id');
    i.history = Array.isArray(i.history) ? i.history : [];
    if (!UNITS[i.packUnit]) i.packUnit = parseUnit(i.packUnit) || 'ea';
    i.quotes = Array.isArray(i.quotes) ? i.quotes.filter(q => q && q.id) : [];
    for (const q of i.quotes) if (!UNITS[q.packUnit]) q.packUnit = parseUnit(q.packUnit) || i.packUnit;
  }
  for (const r of st.recipes) {
    if (!r.id) throw new Error('Recipe without id');
    r.kind = r.kind === 'prep' ? 'prep' : 'menu';
    r.lines = Array.isArray(r.lines) ? r.lines : [];
    if (r.kind === 'prep' && !UNITS[r.yieldUnit]) r.yieldUnit = 'ea';
  }
  return st;
}

// ---------- allergens ----------
// The nine major food allergens named by US law (FALCPA 2004, plus sesame from the FASTER Act, 2023).
export const ALLERGENS = [
  ['milk', 'Milk'], ['eggs', 'Eggs'], ['fish', 'Fish'], ['shellfish', 'Shellfish'], ['treenuts', 'Tree nuts'],
  ['peanuts', 'Peanuts'], ['wheat', 'Wheat'], ['soy', 'Soy'], ['sesame', 'Sesame'],
];
export const ALLERGEN_LABEL = Object.fromEntries(ALLERGENS);

// All allergens in a recipe, following prep recipes. Returns a sorted array of codes.
export function recipeAllergens(recipe, state, idx = indexState(state), seen = new Set()) {
  const out = new Set();
  if (seen.has(recipe.id)) return [];
  seen.add(recipe.id);
  for (const l of recipe.lines || []) {
    if (l.type === 'recipe') {
      const sub = idx.rec.get(l.ref);
      if (sub) for (const a of recipeAllergens(sub, state, idx, seen)) out.add(a);
    } else {
      const ing = idx.ing.get(l.ref);
      for (const a of (ing && ing.allergens) || []) out.add(a);
    }
  }
  const order = ALLERGENS.map(a => a[0]);
  return [...out].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

// Scale a recipe's lines by a factor, for a printable batch sheet.
export function scaleLines(recipe, factor) {
  return (recipe.lines || []).map(l => ({ ...l, qty: num(l.qty) * factor }));
}

// Friendlier quantity for a recipe card: 48 tsp -> 1 cup, 40 oz -> 2.5 lb. Stays in the same system (US or metric).
export function friendlyQty(qty, unit) {
  const u = UNITS[unit];
  if (!u || !(qty > 0)) return { qty, unit };
  const metric = ['g', 'kg', 'ml', 'l'].includes(unit);
  const ladder = u.dim === 'mass' ? (metric ? ['g', 'kg'] : ['oz', 'lb'])
    : u.dim === 'vol' ? (metric ? ['ml', 'l'] : ['tsp', 'tbsp', 'cup', 'qt', 'gal'])
      : ['ea'];
  if (!ladder.includes(unit)) return { qty, unit };
  const base = qty * u.f;
  let best = ladder[0];
  for (const c of ladder) if (base / UNITS[c].f >= 1 - 1e-9) best = c;
  return { qty: base / UNITS[best].f, unit: best };
}

// ---------- actual vs theoretical ----------
// Actual food cost from an inventory count: opening + purchases - closing = food used.
// Labor is optional. When it is given, prime cost is food used plus labor as a share of the same sales.
export function actualFoodCost({ opening, purchases, closing, sales, labor }, theoreticalPct = null) {
  const used = num(opening) + num(purchases) - num(closing);
  const s = num(sales);
  const pct = s > 0 ? used / s : null;
  const gapPct = pct != null && theoreticalPct != null ? pct - theoreticalPct : null;
  const hasLabor = labor !== undefined && labor !== null && labor !== '' && num(labor) > 0;
  const laborPct = hasLabor && s > 0 ? num(labor) / s : null;
  const primePct = laborPct != null && pct != null ? pct + laborPct : null;
  return { used, pct, gapPct, gapDollars: gapPct != null ? gapPct * s : null, negative: used < 0, laborPct, primePct };
}

// ---------- theoretical usage ----------
// How much of each ingredient the sales mix uses per period, following prep recipes.
// Returns [{ing, base, dim, cost, packs}] sorted by cost, plus a list of lines that could not be converted.
export function ingredientUsage(state) {
  const idx = indexState(state);
  const totals = new Map();
  const problems = [];
  const add = (recipe, batches, stack) => {
    if (!(batches > 0) || stack.includes(recipe.id)) return;
    for (const l of recipe.lines || []) {
      try {
        if (l.type === 'recipe') {
          const sub = idx.rec.get(l.ref); if (!sub) { problems.push(`${recipe.name}: a prep recipe it uses is missing`); continue; }
          const u = UNITS[sub.yieldUnit];
          const yb = u ? num(sub.yieldQty) * u.f : 0;
          if (!(yb > 0)) { problems.push(`${recipe.name}: prep "${sub.name}" has no batch yield, so its ingredients are left out`); continue; }
          add(sub, batches * toBase(num(l.qty), l.unit, u.dim, sub) / yb, [...stack, recipe.id]);
        } else {
          const ing = idx.ing.get(l.ref); if (!ing) continue;
          const uc = ingredientUnitCost(ing);
          const amt = toBase(num(l.qty), l.unit, uc.dim, ing) * batches;
          const t = totals.get(ing.id) || { ing, base: 0, dim: uc.dim, cost: 0 };
          t.base += amt; t.cost += amt * uc.cost;
          totals.set(ing.id, t);
        }
      } catch (e) { if (e instanceof CostError) problems.push(`${recipe.name}: ${e.message}`); else throw e; }
    }
  };
  for (const r of state.recipes) if (r.kind !== 'prep' && num(r.sold) > 0) add(r, num(r.sold) / (num(r.yieldQty) > 0 ? num(r.yieldQty) : 1), []);
  const rows = [...totals.values()].map(t => {
    const packBase = num(t.ing.packQty) * UNITS[t.ing.packUnit].f;
    // usage counts what goes on the plate; you buy more because of yield loss
    const y = Math.min(100, num(t.ing.yieldPct) || 100) / 100;
    return { ...t, packs: packBase > 0 ? t.base / y / packBase : null };
  }).sort((a, b) => b.cost - a.cost);
  const total = rows.reduce((s, r) => s + r.cost, 0);
  for (const r of rows) r.share = total > 0 ? r.cost / total : 0;
  return { rows, total, problems: [...new Set(problems)] };
}

// ---------- prep list ----------
// How much of each prep recipe (sauces, doughs, portioned sides) the next `days` of sales need.
// Sales come from units sold per period. onHand is { prepId: amount in that recipe's yield unit }.
// Prep recipes are walked parents first, so what is already made of a sauce also cuts what its own sub-preps need.
export function prepList(state, { days = 1, onHand = {} } = {}) {
  const idx = indexState(state);
  const per = PERIOD_DAYS[state.settings.period] || 7;
  const share = Math.max(0, num(days)) / per;
  const need = new Map(); // prepId -> base units needed
  const problems = [];
  const yieldBase = (r) => { const u = UNITS[r.yieldUnit]; return u ? num(r.yieldQty) * u.f : 0; };
  const pushLines = (recipe, batches) => {
    for (const l of recipe.lines || []) {
      if (l.type !== 'recipe') continue;
      const sub = idx.rec.get(l.ref); if (!sub || sub.kind !== 'prep') continue;
      const u = UNITS[sub.yieldUnit]; if (!u) continue;
      try { need.set(sub.id, (need.get(sub.id) || 0) + batches * toBase(num(l.qty), l.unit, u.dim, sub)); }
      catch (e) { if (e instanceof CostError) problems.push(`${recipe.name}: ${e.message}`); else throw e; }
    }
  };
  for (const r of state.recipes) if (r.kind !== 'prep' && num(r.sold) > 0) pushLines(r, num(r.sold) * share / (num(r.yieldQty) > 0 ? num(r.yieldQty) : 1));
  // Order prep recipes so each comes before the preps it uses (Kahn's algorithm); a loop just keeps the rest in list order.
  const preps = state.recipes.filter(r => r.kind === 'prep');
  const indeg = new Map(preps.map(r => [r.id, 0]));
  for (const r of preps) for (const l of r.lines || []) if (l.type === 'recipe' && indeg.has(l.ref) && l.ref !== r.id) indeg.set(l.ref, indeg.get(l.ref) + 1);
  const queue = preps.filter(r => indeg.get(r.id) === 0), order = [], seen = new Set();
  while (queue.length) {
    const r = queue.shift(); if (seen.has(r.id)) continue; seen.add(r.id); order.push(r);
    for (const l of r.lines || []) if (l.type === 'recipe' && indeg.has(l.ref) && l.ref !== r.id) { indeg.set(l.ref, indeg.get(l.ref) - 1); if (indeg.get(l.ref) === 0) queue.push(idx.rec.get(l.ref)); }
  }
  for (const r of preps) if (!seen.has(r.id)) order.push(r);
  const rows = [];
  for (const r of order) {
    const nb = need.get(r.id) || 0;
    const u = UNITS[r.yieldUnit], yb = yieldBase(r);
    if (!(nb > 0) || !u || !(yb > 0)) continue;
    const have = Math.max(0, num(onHand[r.id])) * u.f;
    const makeBase = Math.max(0, nb - have);
    const batches = makeBase / yb;
    pushLines(r, batches);
    rows.push({ recipe: r, unit: r.yieldUnit, need: nb / u.f, have: have / u.f, make: makeBase / u.f, batches });
  }
  return { rows, problems: [...new Set(problems)] };
}

// A plain-text client quote to paste into an email: prices only, never costs.
export function quoteText(state, ev, money) {
  const q = eventQuote(state, ev);
  const lines = [`Quote: ${ev.name || 'Event'}${ev.date ? `, ${ev.date}` : ''}, ${q.guests} guests`, ''];
  lines.push(`Food (${q.rows.map(r => r.recipe.name).join(', ') || 'menu to be set'}): ${q.guests} guests x ${money(q.pricePerGuest)} = ${money(q.revenue)}`);
  for (const x of q.extras) lines.push(`${x.label}: ${money(x.amount)}`);
  if (q.service) lines.push(`Service charge (${Math.round(q.servicePct * 1000) / 10}% of food): ${money(q.service)}`);
  lines.push('', `Total: ${money(q.clientTotal)} before any sales tax`);
  return lines.join('\n');
}

// Sales, cost and margin for each menu section, from units sold. Items without a section go under 'Other'.
export function categorySummary(items) {
  const by = new Map();
  for (const i of items) {
    if (!(i.sold > 0) || i.cost == null) continue;
    const k = i.category || 'Other';
    const g = by.get(k) || { category: k, plates: 0, sales: 0, cost: 0 };
    g.plates += i.sold; g.sales += i.price * i.sold; g.cost += i.cost * i.sold;
    by.set(k, g);
  }
  const total = [...by.values()].reduce((a, g) => a + g.sales - g.cost, 0);
  return [...by.values()].map(g => ({ ...g, foodCostPct: g.sales > 0 ? g.cost / g.sales : null, margin: g.sales - g.cost, marginShare: total > 0 ? (g.sales - g.cost) / total : null })).sort((a, b) => b.margin - a.margin);
}

// ---------- plate cost over time ----------
// Ingredient history entries hold the old price and the date it was replaced. So the price in effect on a day
// is the first history entry dated after that day, or the current price when there is none.
export function stateAsOf(state, day) {
  return { ...state, ingredients: state.ingredients.map(i => {
    const h = (i.history || []).filter(x => x.date > day).sort((a, b) => a.date.localeCompare(b.date))[0];
    return h ? { ...i, packPrice: h.packPrice, packQty: h.packQty ?? i.packQty, packUnit: h.packUnit ?? i.packUnit } : i;
  }) };
}
// The recipe's cost per portion after each recorded price change, oldest first. Each point is the cost from that
// date on; the first point (date null) is the cost before the first change. Repeats are dropped.
export function costHistory(state, recipe) {
  const dates = [...new Set(state.ingredients.flatMap(i => (i.history || []).map(h => h.date)).filter(Boolean))].sort();
  const per = (st) => { try { const c = costRecipe(recipe, st); return c.errors.length ? null : c.perPortion; } catch { return null; } };
  const pts = [{ date: null, cost: dates.length ? per(stateAsOf(state, '0000-00-00')) : per(state) }];
  for (const d of dates) pts.push({ date: d, cost: per(stateAsOf(state, d)) });
  return pts.filter((p, k) => p.cost != null && (k === 0 || Math.abs(p.cost - pts[k - 1].cost) > 1e-9));
}

// ---------- recipe import ----------
// One row per ingredient line: Recipe, Type (menu/prep), Category, Price, Portions/Yield, Yield unit, Ingredient, Qty, Unit.
export const RECIPE_FIELDS = {
  recipe: ['recipe', 'dish', 'menu item', 'item', 'recipe name'],
  kind: ['type', 'kind', 'recipe type'],
  category: ['category', 'section', 'menu section'],
  price: ['price', 'menu price', 'sell price', 'selling price'],
  yieldQty: ['portions', 'yield', 'servings', 'makes', 'batch size'],
  yieldUnit: ['yield unit', 'batch unit'],
  ingredient: ['ingredient', 'component', 'ingredient name'],
  qty: ['qty', 'quantity', 'amount'],
  unit: ['unit', 'uom', 'measure'],
};

// All recipes as rows in the same layout recipe import reads, prep recipes first, one row per line.
// A recipe with no lines still gets one row so it survives the trip.
export function recipesToCSVRows(state) {
  const ing = new Map(state.ingredients.map(i => [i.id, i])), rec = new Map(state.recipes.map(r => [r.id, r]));
  const out = [['Recipe', 'Type', 'Category', 'Price', 'Portions', 'Yield unit', 'Ingredient', 'Qty', 'Unit']];
  const list = [...state.recipes].sort((a, b) => (a.kind === 'prep' ? 0 : 1) - (b.kind === 'prep' ? 0 : 1) || a.name.localeCompare(b.name));
  for (const r of list) {
    const head = [r.name, r.kind === 'prep' ? 'prep' : 'menu', r.category || '', r.kind === 'prep' ? '' : num(r.price), num(r.yieldQty) || 1, r.kind === 'prep' ? (r.yieldUnit || 'ea') : ''];
    const lines = (r.lines || []).map(l => [(l.type === 'recipe' ? rec.get(l.ref) : ing.get(l.ref))?.name, l]).filter(([n]) => n);
    if (!lines.length) out.push([...head, '', '', '']);
    for (const [n, l] of lines) out.push([...head, n, num(l.qty), l.unit]);
  }
  return out;
}

// Returns {recipes, newIngredients, problems}. Recipes are matched by name (case-insensitive) to replace existing ones.
export function recipesFromCSV(rows, map, state, makeId) {
  const g = (r, k) => map[k] != null ? String(r[map[k]] ?? '').trim() : '';
  const K = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const ingByName = new Map(state.ingredients.map(i => [K(i.name), i]));
  const recByName = new Map(state.recipes.map(r => [K(r.name), r]));
  const out = new Map();
  const newIngredients = [];
  const problems = [];
  rows.forEach((r, k) => {
    const name = g(r, 'recipe');
    if (!name) return;
    const key = K(name);
    if (!out.has(key)) {
      const kindRaw = g(r, 'kind').toLowerCase();
      const kind = /prep|sub|batch|sauce|base/.test(kindRaw) ? 'prep' : 'menu';
      const existing = recByName.get(key);
      const yq = parseNumber(g(r, 'yieldQty'));
      const price = parseNumber(g(r, 'price'));
      const yu = parseUnit(g(r, 'yieldUnit'));
      out.set(key, {
        id: existing ? existing.id : makeId('r'), kind, name, category: g(r, 'category') || existing?.category || '',
        price: Number.isNaN(price) ? (existing?.price || 0) : price,
        yieldQty: Number.isNaN(yq) || !(yq > 0) ? (existing?.yieldQty || 1) : yq,
        yieldUnit: kind === 'prep' ? (yu || existing?.yieldUnit || 'ea') : undefined,
        sold: existing?.sold || 0, notes: existing?.notes || '', lines: [], replaced: !!existing,
      });
    }
    const rec = out.get(key);
    const ingName = g(r, 'ingredient');
    if (!ingName) return;
    const qty = parseNumber(g(r, 'qty'));
    const unit = parseUnit(g(r, 'unit'));
    if (Number.isNaN(qty)) { problems.push(`Row ${k + 2} (${name}): quantity "${g(r, 'qty')}" not understood`); return; }
    if (!unit) { problems.push(`Row ${k + 2} (${name}): unit "${g(r, 'unit')}" not understood`); return; }
    const lk = K(ingName);
    // A line can point at a prep recipe from the same file or one already saved.
    const prep = out.get(lk) && out.get(lk).kind === 'prep' ? out.get(lk) : (recByName.get(lk)?.kind === 'prep' ? recByName.get(lk) : null);
    if (prep && prep.id !== rec.id) { rec.lines.push({ type: 'recipe', ref: prep.id, qty, unit }); return; }
    let ing = ingByName.get(lk);
    if (!ing) {
      ing = { id: makeId('i'), name: ingName, category: '', supplier: '', packQty: 1, packUnit: unit, packPrice: 0, yieldPct: 100, history: [], needsPrice: true };
      ingByName.set(lk, ing); newIngredients.push(ing);
    }
    rec.lines.push({ type: 'ing', ref: ing.id, qty, unit });
  });
  // Second pass: lines that named a prep recipe defined later in the file.
  for (const rec of out.values()) for (const l of rec.lines) {
    if (l.type !== 'ing') continue;
    const ni = newIngredients.find(i => i.id === l.ref);
    const prep = ni && out.get(K(ni.name));
    if (prep && prep.kind === 'prep' && prep.id !== rec.id) { l.type = 'recipe'; l.ref = prep.id; }
  }
  const used = new Set([...out.values()].flatMap(r => r.lines.filter(l => l.type === 'ing').map(l => l.ref)));
  return { recipes: [...out.values()], newIngredients: newIngredients.filter(i => used.has(i.id)), problems };
}

// Menu-style price endings: 'step' rounds up to the step; '95' and '99' round up to the next x.95 or x.99;
// '50' to the next whole or half.
export function menuPrice(x, style = 'step', step = 0.25) {
  if (!(x > 0)) return 0;
  if (style === '95' || style === '99') {
    const end = style === '95' ? 0.95 : 0.99;
    let p = Math.floor(x) + end;
    if (p < x - 1e-9) p += 1;
    return Math.round(p * 100) / 100;
  }
  if (style === '50') return roundUp(x, 0.5);
  return roundUp(x, step);
}

// ---------- POS product mix import ----------
export const SALES_FIELDS = {
  item: ['item', 'menu item', 'item name', 'name', 'product', 'dish', 'description'],
  qty: ['qty sold', 'quantity sold', 'items sold', 'sold', 'qty', 'quantity', 'count', 'units'],
};
// Sums quantities by menu item name (rows repeat across days or modifiers). Returns {matched:[{id,name,sold}], unmatched:[{name,sold}]}.
export function salesFromCSV(rows, map, recipes) {
  const K = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const byName = new Map(recipes.filter(r => r.kind !== 'prep').map(r => [K(r.name), r]));
  const sums = new Map();
  for (const r of rows) {
    const name = String(r[map.item] ?? '').trim();
    const q = parseNumber(r[map.qty]);
    if (!name || Number.isNaN(q)) continue;
    sums.set(K(name), { name, sold: (sums.get(K(name))?.sold || 0) + q });
  }
  const matched = [], unmatched = [];
  for (const [k, v] of sums) { const rec = byName.get(k); if (rec) matched.push({ id: rec.id, name: rec.name, sold: Math.round(v.sold) }); else unmatched.push(v); }
  unmatched.sort((a, b) => b.sold - a.sold);
  return { matched, unmatched };
}

// ---------- supplier quotes ----------
// A quote is another supplier's price for the same ingredient: { id, supplier, sku, packQty, packUnit, packPrice, date }.
// Yield and conversions come from the ingredient, so only the buying price differs.
export function quoteUnitCost(ing, q) {
  return ingredientUnitCost({ ...ing, name: `${ing.name} (${q.supplier || 'quote'})`, packQty: q.packQty, packUnit: q.packUnit, packPrice: q.packPrice });
}

// Compares every quote with the current price, per unit of what goes on the plate.
// Quotes bought by a different kind of unit (weight vs volume vs count) are converted when the ingredient
// has a weight per cup or per each; otherwise they are marked as not comparable.
export function compareQuotes(ing) {
  let cur;
  try { cur = ingredientUnitCost(ing); } catch { return { current: null, quotes: (ing.quotes || []).map(q => ({ q, unitCost: null, diff: null, note: 'Fix the current price first' })) }; }
  const quotes = (ing.quotes || []).map(q => {
    try {
      const u = quoteUnitCost(ing, q);
      let unitCost = u.cost;
      if (u.dim !== cur.dim) {
        // cost per base unit of the quote's kind -> per base unit of the current kind
        const one = toBase(1, { mass: 'g', vol: 'ml', count: 'ea' }[cur.dim], u.dim, ing); // how many quote base units in 1 current base unit
        unitCost = u.cost * one;
      }
      return { q, unitCost, diff: unitCost / cur.cost - 1 };
    } catch (e) {
      if (e instanceof CostError) return { q, unitCost: null, diff: null, note: e.message.includes('weight') ? 'Different unit; add a weight per cup or each to compare' : e.message };
      throw e;
    }
  }).sort((a, b) => (a.unitCost ?? Infinity) - (b.unitCost ?? Infinity));
  return { current: cur, quotes };
}

// Ingredients where another supplier is cheaper, with what switching would save at current sales.
export function supplierSavings(state) {
  const usage = ingredientUsage(state);
  const byIng = new Map(usage.rows.map(r => [r.ing.id, r]));
  const rows = [];
  for (const ing of state.ingredients) {
    if (!ing.quotes?.length) continue;
    const c = compareQuotes(ing);
    const best = c.quotes.find(x => x.unitCost != null);
    if (!best || !(best.diff < -0.0005)) continue;
    const used = byIng.get(ing.id);
    rows.push({ ing, quote: best.q, diff: best.diff, currentUnit: c.current.cost, quoteUnit: best.unitCost, perPeriod: used ? used.cost * -best.diff : null });
  }
  rows.sort((a, b) => (b.perPeriod ?? -1) - (a.perPeriod ?? -1) || a.diff - b.diff);
  return { rows, total: rows.reduce((t, r) => t + (r.perPeriod || 0), 0) };
}

// Make a quote the current price. The old current price becomes a quote, and the change goes in history.
export function switchToQuote(ing, quoteId, date) {
  const q = (ing.quotes || []).find(x => x.id === quoteId);
  if (!q) return ing;
  const old = { id: 'q_' + (ing.supplier || 'prev').toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + date.replace(/-/g, ''), supplier: ing.supplier || '', sku: ing.sku || '', packQty: ing.packQty, packUnit: ing.packUnit, packPrice: ing.packPrice, date };
  return {
    ...ing,
    supplier: q.supplier || '', sku: q.sku || '', packQty: q.packQty, packUnit: q.packUnit, packPrice: q.packPrice,
    quotes: [...ing.quotes.filter(x => x.id !== quoteId), old],
    history: [...(ing.history || []), { date, packPrice: +ing.packPrice, packQty: +ing.packQty, packUnit: ing.packUnit, supplier: ing.supplier || '' }],
  };
}

// ---------- order guide ----------
// What plates going out heavier than the recipe cost: extra food per period and per year.
export function overPortionCost(plateCost, sold, pctHeavy, period) {
  const perPeriod = Math.max(0, num(plateCost)) * Math.max(0, num(pctHeavy)) / 100 * Math.max(0, num(sold));
  const days = { week: 7, month: 30.44, quarter: 91.31, year: 365.25 }[period] || 30.44;
  return { perPlate: Math.max(0, num(plateCost)) * Math.max(0, num(pctHeavy)) / 100, perPeriod, perYear: perPeriod * 365.25 / days };
}
export const PERIOD_DAYS = { week: 7, month: 30.44, quarter: 91.31, year: 365.25 };

// What to order to cover `days` of sales at the current mix, after what is on hand (in packs),
// with a safety margin, rounded up to whole packs and grouped by supplier.
export function orderGuide(state, { days = 7, safetyPct = 10, onHand = state.onHand || {} } = {}) {
  const u = ingredientUsage(state);
  const per = PERIOD_DAYS[state.settings.period] || PERIOD_DAYS.month;
  const groups = new Map();
  for (const r of u.rows) {
    if (r.packs == null) continue;
    // Need for the days covered, but never less than the pack count the kitchen always keeps (par).
    const need = Math.max(r.packs / per * Math.max(0, num(days)) * (1 + Math.max(0, num(safetyPct)) / 100), Math.max(0, num(r.ing.par)));
    const have = Math.max(0, num(onHand[r.ing.id]));
    const order = Math.max(0, Math.ceil(need - have - 1e-9));
    const sup = r.ing.supplier || 'No supplier';
    if (!groups.has(sup)) groups.set(sup, { supplier: sup, rows: [], total: 0 });
    const g = groups.get(sup);
    const cost = order * num(r.ing.packPrice);
    g.rows.push({ ing: r.ing, need, have, order, cost });
    g.total += cost;
  }
  // Items with a par but no sales in recipes still get topped up to par.
  const listed = new Set([...groups.values()].flatMap(g => g.rows.map(r => r.ing.id)));
  for (const ing of state.ingredients) {
    const par = Math.max(0, num(ing.par));
    if (!(par > 0) || listed.has(ing.id)) continue;
    const have = Math.max(0, num(onHand[ing.id]));
    const order = Math.max(0, Math.ceil(par - have - 1e-9));
    const sup = ing.supplier || 'No supplier';
    if (!groups.has(sup)) groups.set(sup, { supplier: sup, rows: [], total: 0 });
    const g = groups.get(sup); const cost = order * num(ing.packPrice);
    g.rows.push({ ing, need: par, have, order, cost }); g.total += cost;
  }
  const list = [...groups.values()].sort((a, b) => a.supplier.localeCompare(b.supplier));
  for (const g of list) g.rows.sort((a, b) => a.ing.name.localeCompare(b.ing.name));
  return { groups: list, total: list.reduce((t, g) => t + g.total, 0), packsToOrder: list.reduce((t, g) => t + g.rows.reduce((a, r) => a + r.order, 0), 0) };
}

// ---------- waste log ----------
export const WASTE_REASONS = ['Spoiled', 'Over-prepped', 'Dropped or burned', 'Returned by guest', 'Staff meal', 'Comped', 'Other'];

// Cost of a waste entry at today's prices. Raw ingredients are valued at what you paid (before yield),
// prep recipes at their cost per unit, and menu dishes at their plate cost per portion.
export function wasteCost(w, state, idx = indexState(state)) {
  const qty = num(w.qty);
  if (!(qty > 0)) return 0;
  if (w.type === 'ing') {
    const ing = idx.ing.get(w.ref); if (!ing) throw new CostError('Missing ingredient');
    const u = UNITS[ing.packUnit]; const packBase = num(ing.packQty) * (u?.f || 0);
    if (!(packBase > 0)) throw new CostError(`"${ing.name}" needs a pack size above zero`);
    return toBase(qty, w.unit, u.dim, ing) * num(ing.packPrice) / packBase;
  }
  const r = idx.rec.get(w.ref); if (!r) throw new CostError('Missing recipe');
  if (r.kind === 'menu') return qty * costRecipe(r, state, idx).perPortion;
  return costLine({ type: 'recipe', ref: w.ref, qty, unit: w.unit }, state, idx);
}

export function wasteSummary(state, from = '', to = '9999-12-31') {
  const idx = indexState(state);
  const rows = [], byReason = new Map(), problems = [];
  for (const w of state.waste || []) {
    if (w.date < from || w.date > to) continue;
    let cost = null;
    try { cost = wasteCost(w, state, idx); } catch (e) { if (e instanceof CostError) problems.push(e.message); else throw e; }
    rows.push({ w, cost });
    if (cost != null) byReason.set(w.reason || 'Other', (byReason.get(w.reason || 'Other') || 0) + cost);
  }
  rows.sort((a, b) => String(b.w.date || '').localeCompare(String(a.w.date || '')));
  return { rows, total: rows.reduce((t, r) => t + (r.cost || 0), 0), byReason: [...byReason].sort((a, b) => b[1] - a[1]), problems };
}

// ---------- catering and events ----------
// An event is { id, name, date, guests, targetPct, items: [{ ref (menu recipe id), perGuest }] }.
// Food cost per guest, a price per guest at the target food cost, and what to buy.
export function eventQuote(state, ev) {
  const idx = indexState(state);
  const guests = Math.max(0, num(ev.guests));
  const rows = [], errors = [];
  for (const it of ev.items || []) {
    const r = idx.rec.get(it.ref);
    if (!r) { if (it.ref) errors.push('A dish on this quote has been deleted, so it is not counted. Pick another dish or remove the line.'); continue; }
    const portions = guests * Math.max(0, num(it.perGuest));
    const c = costRecipe(r, state, idx);
    if (c.errors.length) errors.push(`${r.name}: ${c.errors[0]}`);
    rows.push({ recipe: r, perGuest: num(it.perGuest), portions, costPer: c.perPortion, cost: portions * c.perPortion });
  }
  const total = rows.reduce((t, r) => t + r.cost, 0);
  const perGuest = guests > 0 ? total / guests : 0;
  const target = num(ev.targetPct) > 0 ? num(ev.targetPct) / 100 : (num(state.settings.targetPct) || 30) / 100;
  const pricePerGuest = perGuest > 0 ? menuPrice(perGuest / target, state.settings.priceStyle, num(state.settings.priceStep) || 0.25) : 0;
  // Shopping list: run the usage engine as if each dish sold its event portions.
  // sold is in portions; the usage engine turns portions into batches by the recipe's yield.
  const portionsById = new Map();
  for (const r of rows) portionsById.set(r.recipe.id, (portionsById.get(r.recipe.id) || 0) + r.portions);
  const temp = { ...state, recipes: state.recipes.map(r => r.kind === 'prep' ? r : { ...r, sold: portionsById.get(r.id) || 0 }) };
  const usage = rows.length ? ingredientUsage(temp) : { rows: [], total: 0, problems: [] };
  // What the client pays: food at the price per guest, flat charges (staff, rentals, delivery) and a service charge on the food.
  const revenue = pricePerGuest * guests;
  const extras = (ev.extras || []).map(x => ({ label: String(x.label || '').trim() || 'Other charge', amount: Math.max(0, num(x.amount)) })).filter(x => x.amount > 0);
  const extrasTotal = extras.reduce((t, x) => t + x.amount, 0);
  const servicePct = Math.max(0, num(ev.servicePct)) / 100;
  const service = revenue * servicePct;
  return { rows, guests, total, perGuest, target, pricePerGuest, revenue, extras, extrasTotal, servicePct, service, clientTotal: revenue + extrasTotal + service, shopping: usage.rows, problems: [...errors, ...usage.problems] };
}
