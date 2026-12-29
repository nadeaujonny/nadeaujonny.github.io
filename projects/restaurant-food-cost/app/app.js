import * as C from './core.js';
import { sampleState } from './sample.js';

const KEY = 'platecost.v1';
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const dlg = $('#dlg');
// Escape closes a dialog without setting returnValue, so clear the last one before each open;
// otherwise Escape could repeat the previous action (a delete, an import).
{ const open = dlg.showModal; dlg.showModal = function () { this.returnValue = ''; return open.call(this); }; }

// ---------- state ----------
let state = load();
const ui = { tab: 'menu', countLimit: 12, recipeId: null, recipeSearch: '', ingSearch: '', ingCat: '', menuCat: '', sort: { key: 'name', dir: 1 }, impact: { scope: 'ingredient', id: '', category: '', mode: 'pct', value: 10 } };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const noQuotes = new Set((parsed.ingredients || []).filter(i => i && i.quotes === undefined).map(i => i.id));
      const st = C.normalizeState(parsed);
      // Menus saved before allergens and supplier quotes existed: fill them in for sample ingredients nobody has renamed.
      const sample = new Map(sampleState().ingredients.map(i => [i.id, i]));
      for (const i of st.ingredients) {
        const s0 = sample.get(i.id);
        if (!s0 || s0.name !== i.name) continue;
        if (i.allergens === undefined) i.allergens = s0.allergens || [];
        if (noQuotes.has(i.id) && s0.quotes) i.quotes = s0.quotes.map(q => ({ ...q }));
      }
      // ...and the sample waste log, for sample menus saved before it existed.
      if (parsed.waste === undefined && st.recipes.some(r => r.id === 'm_burger' && r.name === 'Classic burger')) st.waste = sampleState().waste;
      // ...and the sample inventory counts, once, for sample menus saved before they existed (never over counts of your own).
      if (!parsed.settings?.sampleCountsSeen && !(parsed.counts || []).length && st.recipes.some(r => r.id === 'm_burger' && r.name === 'Classic burger')) st.counts = sampleState().counts;
      st.settings.sampleCountsSeen = true;
      if (!parsed.settings?.sampleCountsSeen) try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {}
      if (parsed.events === undefined && st.recipes.some(r => r.id === 'm_burger' && r.name === 'Classic burger')) st.events = sampleState().events;
      return st;
    }
  } catch (e) { console.warn('Could not read saved data', e); }
  return C.normalizeState(sampleState());
}
let saveTimer;
// Undo: every save keeps the version before it (up to 30), so an accidental delete or import can be taken back.
let lastSaved = JSON.stringify(state);
const undoStack = [];
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 150);
}
function flush() {
  clearTimeout(saveTimer);
  const now = JSON.stringify(state);
  if (now === lastSaved) return;
  undoStack.push(lastSaved);
  if (undoStack.length > 30) undoStack.shift();
  lastSaved = now;
  try { localStorage.setItem(KEY, now); } catch { toast('Could not save in this browser (storage full or blocked).'); }
  updateUndo();
}
function undo() {
  flush();
  const prev = undoStack.pop();
  if (!prev) { toast('Nothing to undo'); return; }
  state = C.normalizeState(JSON.parse(prev));
  lastSaved = prev;
  try { localStorage.setItem(KEY, prev); } catch {}
  updateUndo();
  render();
  toast('Undone');
}
function updateUndo() { const b = document.getElementById('undo-btn'); if (b) b.disabled = !undoStack.length; }
// Enter in a dialog field means the dialog's main button (Save, Add...), never the first button in the form.
dlg.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), select')) return;
  const primary = e.target.closest('[data-enter-scope]')?.querySelector('[data-enter-default]') || dlg.querySelector('.df .btn.primary');
  if (!primary) return;
  e.preventDefault();
  primary.click();
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea, select, dialog')) { e.preventDefault(); undo(); }
});
function commit() { save(); render(); }

const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Dates are the user's local calendar day (toISOString would give the UTC day, which is tomorrow in the evening in the Americas).
const isoLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => isoLocal();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function money(v, digits = 2) {
  if (v == null || !Number.isFinite(v)) return '–';
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: state.settings.currency || 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v); }
  catch { return v.toFixed(digits); }
}
const pct = (v, d = 1) => v == null || !Number.isFinite(v) ? '–' : (v * 100).toFixed(d) + '%';
const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const n2 = (v) => v === '' || v == null || !Number.isFinite(+v) ? '' : String(Math.round(+v * 1000) / 1000);
const target = () => (+state.settings.targetPct || 30) / 100;

function pctChip(p, tgt) {
  if (p == null) return '<span class="chip warn">no price</span>';
  const t = tgt || target();
  const cls = p <= t ? 'good' : p <= t + 0.05 ? 'warn' : 'bad';
  return `<span class="chip ${cls}">${pct(p)}</span>`;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------- tabs & routing ----------
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
// Arrow keys move between tabs (WAI-ARIA tabs pattern).
document.querySelector('nav.tabs [role="tablist"]').addEventListener('keydown', (e) => {
  const tabs = [...document.querySelectorAll('nav.tabs button')];
  const i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  let j = null;
  if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = tabs.length - 1;
  if (j == null) return;
  e.preventDefault();
  tabs[j].focus();
  go(tabs[j].dataset.tab);
  tabs[j].focus();
});
function go(tab, opts = {}) {
  ui.tab = tab;
  Object.assign(ui, opts);
  const hash = tab === 'recipes' && ui.recipeId ? `#recipes/${ui.recipeId}` : `#${tab}`;
  history.replaceState(null, '', hash);
  render();
  view.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
  document.querySelector('nav.tabs [aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); // keep the open tab visible on phones
}
function fromHash() {
  const [t, id] = location.hash.slice(1).split('/');
  if (['menu', 'recipes', 'ingredients', 'engineering', 'prices', 'actual', 'catering', 'data'].includes(t)) { ui.tab = t; if (id) ui.recipeId = id; }
}
window.addEventListener('hashchange', () => { fromHash(); render(); });

// ---------- render with focus restore ----------
function render() {
  const a = document.activeElement;
  const key = a && a.dataset ? a.dataset.k : null;
  const sel = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  document.querySelectorAll('nav.tabs button').forEach(b => { const on = b.dataset.tab === ui.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  const fn = { menu: renderMenu, recipes: renderRecipes, ingredients: renderIngredients, engineering: renderEngineering, prices: renderPrices, actual: renderActual, catering: renderCatering, data: renderData }[ui.tab];
  view.innerHTML = fn();
  if (key) {
    const el = view.querySelector(`[data-k="${CSS.escape(key)}"]`);
    if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange && el.type !== 'number') try { el.setSelectionRange(...sel); } catch {} }
  }
}
// Re-render after the browser has moved focus, so tabbing between fields keeps working.
const later = (f) => setTimeout(f, 0);

// ---------- Menu tab ----------
function sortRows(rows) {
  const { key, dir } = ui.sort;
  return rows.sort((a, b) => {
    const x = a[key], y = b[key];
    if (typeof x === 'string' || typeof y === 'string') return dir * String(x ?? '').localeCompare(String(y ?? ''));
    return dir * ((x ?? -Infinity) - (y ?? -Infinity));
  });
}
function th(label, key, num = false) {
  const on = ui.sort.key === key;
  return `<th class="sortable ${num ? 'num' : ''}" data-sort="${key}" aria-sort="${on ? (ui.sort.dir > 0 ? 'ascending' : 'descending') : 'none'}">${label}${on ? `<span class="arrow">${ui.sort.dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`;
}

function renderMenu() {
  const all = C.menuMetrics(state);
  if (!all.length) return `<div class="empty"><h2>No menu items yet</h2><p>Add ingredients, then build your first dish.</p><button class="btn primary" data-act="new-menu">Add a menu item</button> <button class="btn" data-act="load-sample">Load the sample menu</button></div>`;
  const cats = [...new Set(all.map(i => i.category).filter(Boolean))].sort();
  const rows = sortRows(all.filter(i => !ui.menuCat || i.category === ui.menuCat));
  const me = C.menuEngineering(all);
  const priced = all.filter(i => i.price > 0);
  const over = priced.filter(i => i.foodCostPct > i.target);
  const errs = all.filter(i => i.errors.length);
  const avgPct = priced.length ? priced.reduce((s, i) => s + i.foodCostPct, 0) / priced.length : null;
  return `
  <div class="row"><h2>Menu</h2><span class="spacer"></span>
    <select data-act="menu-cat" aria-label="Filter by category"><option value="">All categories</option>${cats.map(c => `<option ${c === ui.menuCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <button class="btn" data-act="export-report">Export CSV</button>
    <button class="btn" data-act="allergen-chart">Allergen chart</button>
    <button class="btn" data-act="print">Print</button>
    <button class="btn primary" data-act="new-menu">+ Menu item</button></div>
  <div class="cards">
    <div class="card kpi"><div class="label">Food cost (sales mix)</div><div class="value">${pct(me.foodCostPct)}</div><div class="sub">${me.totalSold ? `${me.totalSold.toLocaleString()} plates this ${esc(state.settings.period)}` : 'Enter units sold to weight by sales'}</div></div>
    <div class="card kpi"><div class="label">Average plate</div><div class="value">${pct(avgPct)}</div><div class="sub">Target ${pct(target(), 0)}${Object.keys(state.settings.sectionTargets || {}).length ? ', some sections differ' : ''}</div></div>
    <div class="card kpi"><div class="label">Gross margin</div><div class="value">${me.totalSold ? money(me.revenue - me.cost, 0) : '–'}</div><div class="sub">${me.totalSold ? `on ${money(me.revenue, 0)} food sales` : 'per ' + esc(state.settings.period)}</div></div>
    <div class="card kpi"><div class="label">Over target</div><div class="value">${over.length}<span class="muted small"> of ${priced.length}</span></div><div class="sub">${over.length ? esc(over.slice(0, 2).map(i => i.name).join(', ')) + (over.length > 2 ? '…' : '') : 'All dishes on target'}</div></div>
  </div>
  ${over.length ? (() => { const after = C.menuEngineering(all.map(i => over.includes(i) && i.suggestedPrice > i.price ? { ...i, price: i.suggestedPrice, margin: i.suggestedPrice - i.cost, foodCostPct: i.cost / i.suggestedPrice } : i));
    return `<div class="panel row small" style="margin-bottom:12px"><span style="flex:1">${over.length} dish${over.length > 1 ? 'es are' : ' is'} over your target. At the prices in the last column${me.totalSold ? `, and the same sales, the menu's food cost would go from ${pct(me.foodCostPct)} to ${pct(after.foodCostPct)} and margin would rise by ${money(after.revenue - after.cost - (me.revenue - me.cost), 0)} per ${esc(state.settings.period)}` : ''}.</span>
      <button class="btn sm" data-act="apply-suggested">Use those prices</button></div>`; })() : ''}
  ${state.ingredients.some(i => i.needsPrice) ? `<div class="notice">${state.ingredients.filter(i => i.needsPrice).length} imported ingredients still need a pack size and price, so dishes that use them cost too little. <a href="#ingredients">Add prices</a>.</div>` : ''}
  ${errs.length ? `<div class="notice">${errs.length} dish${errs.length > 1 ? 'es have' : ' has'} a costing problem: ${errs.map(i => `<a href="#recipes/${esc(i.id)}">${esc(i.name)}</a>`).join(', ')}. Their cost leaves out the lines that can't be worked out.</div>` : ''}
  <div class="table-wrap"><table>
    <thead><tr>${th('Dish', 'name')}${th('Category', 'category')}${th('Price', 'price', true)}${th('Plate cost', 'cost', true)}${th('Food cost', 'foodCostPct', true)}${th('Margin', 'margin', true)}${th(`${Object.keys(state.settings.sectionTargets || {}).length ? 'Price at target' : `Price at ${pct(target(), 0)}`}`, 'suggestedPrice', true)}${th('Sold', 'sold', true)}</tr></thead>
    <tbody>${rows.map(i => `<tr class="clickable" data-open="${esc(i.id)}" tabindex="0">
      <td><b>${esc(i.name)}</b>${i.errors.length ? ' <span class="err" title="' + esc(i.errors[0]) + '">⚠</span>' : ''}</td>
      <td>${esc(i.category)}</td><td class="num">${money(i.price)}</td><td class="num">${money(i.cost)}</td>
      <td class="num">${pctChip(i.foodCostPct, i.target)}</td><td class="num">${money(i.margin)}</td>
      <td class="num">${i.foodCostPct > i.target ? `<b>${money(i.suggestedPrice)}</b>` : `<span class="muted">${money(i.suggestedPrice)}</span>`}</td>
      <td class="num">${i.sold ? i.sold.toLocaleString() : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody>
  </table></div>
  ${(() => { const cs = C.categorySummary(C.menuMetrics(state)); return cs.length > 1 && !ui.menuCat ? `<h3 style="margin-top:18px">By menu section</h3><div class="table-wrap"><table class="small"><thead><tr><th>Section</th><th class="num">Plates</th><th class="num">Food sales</th><th class="num">Food cost</th><th class="num">Margin</th><th class="num">Share of margin</th></tr></thead><tbody>
    ${cs.map(g => `<tr><td>${esc(g.category)}</td><td class="num">${g.plates.toLocaleString()}</td><td class="num">${money(g.sales, 0)}</td><td class="num">${pctChip(g.foodCostPct, C.targetFor(g.category, state.settings))}</td><td class="num">${money(g.margin, 0)}</td><td class="num">${pct(g.marginShare, 0)}</td></tr>`).join('')}</tbody></table></div>` : ''; })()}
  <p class="muted small">Plate cost is the theoretical cost of the ingredients in one portion, after trim and waste (yield). Click a dish to edit its recipe.</p>`;
}

// ---------- Recipes tab ----------
function recipeList() {
  const q = ui.recipeSearch.toLowerCase();
  const idx = C.indexState(state);
  const item = (r) => {
    let v = '';
    try {
      if (r.kind === 'menu') { const m = C.menuItemMetrics(r, state, idx); v = m.price > 0 ? pct(m.foodCostPct, 0) : money(m.cost); }
      else { const c = C.costRecipe(r, state, idx); v = money(c.total); }
    } catch { v = '⚠'; }
    return `<button class="item" data-pick="${esc(r.id)}" aria-current="${r.id === ui.recipeId}"><span class="n">${esc(r.name || 'Untitled')}</span><span class="v">${v}</span></button>`;
  };
  // A search also finds dishes by what goes in them, directly or through a sauce ("cilantro" finds the tacos).
  const usesMatch = (r, seen = new Set()) => { if (seen.has(r.id)) return false; seen.add(r.id); return (r.lines || []).some(l => { const x = l.type === 'recipe' ? idx.rec.get(l.ref) : idx.ing.get(l.ref); return x && ((x.name || '').toLowerCase().includes(q) || (l.type === 'recipe' && usesMatch(x, seen))); }); };
  const f = state.recipes.filter(r => !q || (r.name || '').toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q) || usesMatch(r));
  const menus = f.filter(r => r.kind === 'menu').sort((a, b) => a.name.localeCompare(b.name));
  const preps = f.filter(r => r.kind === 'prep').sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="list">
    <div class="search"><input type="search" placeholder="Search recipes or ingredients" value="${esc(ui.recipeSearch)}" data-k="rsearch" data-act="rsearch" aria-label="Search recipes"></div>
    <div class="scroll">
    <div class="group">Menu items</div>${menus.map(item).join('') || '<div class="muted small" style="padding:4px 12px">None</div>'}
    <div class="group">Prep recipes (sauces, doughs, batches)</div>${preps.map(item).join('') || '<div class="muted small" style="padding:4px 12px">None</div>'}
    </div>
    <div class="search row"><button class="btn sm" data-act="new-menu">+ Menu item</button><button class="btn sm" data-act="new-prep">+ Prep recipe</button><button class="btn sm" data-act="import-recipes">Import CSV</button></div>
  </div>`;
}

const PALETTE = ['#c2410c', '#2563eb', '#15803d', '#9333ea', '#ca8a04', '#0891b2', '#db2777', '#4b5563'];

function renderRecipes() {
  let r = state.recipes.find(x => x.id === ui.recipeId);
  if (!r) { r = state.recipes.find(x => x.kind === 'menu') || state.recipes[0]; ui.recipeId = r ? r.id : null; }
  if (!r) return `<div class="split">${recipeList()}<div class="empty">No recipes yet.</div></div>`;
  const idx = C.indexState(state);
  const c = C.costRecipe(r, state, idx);
  const isMenu = r.kind === 'menu';
  const m = isMenu ? C.menuItemMetrics(r, state, idx) : null;
  const ingOpts = [...state.ingredients].sort((a, b) => a.name.localeCompare(b.name));
  const prepOpts = state.recipes.filter(x => x.kind === 'prep' && x.id !== r.id).sort((a, b) => a.name.localeCompare(b.name));
  const unitOpts = (sel) => C.UNIT_ORDER.map(u => `<option value="${u}" ${u === sel ? 'selected' : ''}>${C.UNITS[u].label}</option>`).join('');
  const share = (cost) => c.total > 0 ? cost / c.total : 0;
  const top = c.lines.map((l, k) => ({ k, cost: l.cost, name: lineName(r.lines[k], idx) })).filter(x => x.cost > 0).sort((a, b) => b.cost - a.cost);
  const shown = top.slice(0, 6); const rest = top.slice(6).reduce((s, x) => s + x.cost, 0);
  const prepUnit = !isMenu && C.UNITS[r.yieldUnit] && +r.yieldQty > 0 ? c.total / (+r.yieldQty) : null;
  const used = !isMenu ? state.recipes.filter(x => (x.lines || []).some(l => l.type === 'recipe' && l.ref === r.id)) : [];
  return `<div class="split">${recipeList()}
  <div class="panel">
    <div class="row"><h2 style="margin:0">${esc(r.name || 'Untitled')}</h2><span class="chip ${isMenu ? 'good' : 'warn'}">${isMenu ? 'Menu item' : 'Prep recipe'}</span><span class="spacer"></span>
      <button class="btn sm" data-act="recipe-card">Recipe card</button><button class="btn sm" data-act="dup-recipe">Duplicate</button><button class="btn sm danger" data-act="del-recipe">Delete</button></div>
    <div class="grid-form" style="margin-top:12px">
      <label class="field">Name<input type="text" data-k="r-name" data-rf="name" value="${esc(r.name)}"></label>
      <label class="field">Category<input type="text" data-k="r-cat" data-rf="category" value="${esc(r.category)}" list="catlist"></label>
      ${isMenu ? `
      <label class="field">Menu price<input type="number" min="0" step="0.01" data-k="r-price" data-rf="price" value="${n2(r.price)}"></label>
      <label class="field">Portions this recipe makes<input type="number" min="0.01" step="any" data-k="r-yield" data-rf="yieldQty" value="${n2(r.yieldQty || 1)}"></label>
      <label class="field">Sold per ${esc(state.settings.period)}<input type="number" min="0" step="1" data-k="r-sold" data-rf="sold" value="${n2(r.sold || 0)}"></label>` : `
      <label class="field">Batch makes<input type="number" min="0" step="any" data-k="r-yield" data-rf="yieldQty" value="${n2(r.yieldQty)}"></label>
      <label class="field">Unit<select data-k="r-yunit" data-rf="yieldUnit">${unitOpts(r.yieldUnit)}</select></label>
      <label class="field" title="Lets other recipes use this batch by weight when it's measured by volume, or the other way round">Weight of 1 cup (g, optional)<input type="number" min="0" step="any" data-k="r-gpc" data-rf="gramsPerCup" value="${n2(r.gramsPerCup || '')}"></label>`}
    </div>
    <datalist id="catlist">${[...new Set(state.recipes.map(x => x.category).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="summary">
      ${isMenu ? `
      <div class="s"><div class="l">Plate cost</div><div class="v">${money(m.cost)}</div></div>
      <div class="s"><div class="l">Food cost</div><div class="v">${pctChip(m.foodCostPct, m.target)}</div></div>
      <div class="s"><div class="l">Margin per plate</div><div class="v">${money(m.margin)}</div></div>
      <div class="s"><div class="l">Price at ${pct(m.target, 0)} target</div><div class="v">${money(m.suggestedPrice)}</div>${m.price !== m.suggestedPrice && m.suggestedPrice > 0 ? `<button class="btn sm" data-act="use-suggested" style="margin-top:4px">Use this price</button>` : ''}</div>` : `
      <div class="s"><div class="l">Batch cost</div><div class="v">${money(c.total)}</div></div>
      <div class="s"><div class="l">Cost per ${esc(C.UNITS[r.yieldUnit]?.label || 'unit')}</div><div class="v">${prepUnit != null ? money(prepUnit, prepUnit < 1 ? 3 : 2) : '–'}</div></div>
      <div class="s"><div class="l">Used in</div><div class="v" style="font-size:14px">${used.length ? used.map(u => `<a href="#recipes/${esc(u.id)}">${esc(u.name)}</a>`).join(', ') : '<span class="muted">nothing yet</span>'}</div></div>`}
    </div>
    ${shown.length ? `<div class="bar" role="img" aria-label="Cost breakdown">${shown.map((x, k) => `<span style="width:${share(x.cost) * 100}%;background:${PALETTE[k]}" title="${esc(x.name)} ${pct(share(x.cost), 0)}"></span>`).join('')}${rest > 0 ? `<span style="width:${share(rest) * 100}%;background:${PALETTE[7]}"></span>` : ''}</div>
    <div class="legend">${shown.map((x, k) => `<span><i style="background:${PALETTE[k]}"></i>${esc(x.name)} ${pct(share(x.cost), 0)}</span>`).join('')}${rest > 0 ? `<span><i style="background:${PALETTE[7]}"></i>Other ${pct(share(rest), 0)}</span>` : ''}</div>` : ''}
    <p class="small" style="margin:10px 0 0">${(() => { const al = C.recipeAllergens(r, state, idx); return al.length ? `<b>Contains:</b> ${al.map(a => `<span class="chip warn">${esc(C.ALLERGEN_LABEL[a])}</span>`).join(' ')}` : '<span class="muted">No major allergens marked on its ingredients.</span>'; })()}</p>
    ${isMenu && +r.sold > 0 && m.cost > 0 ? (() => { const op = C.overPortionCost(m.cost, +r.sold, state.settings.overPct ?? 10, state.settings.period); return `<p class="small muted" style="margin:6px 0 0">If each plate goes out <input type="number" min="0" max="100" step="any" data-set="overPct" data-k="r-over" value="${n2(state.settings.overPct ?? 10)}" style="width:52px" aria-label="Percent heavier than the recipe">% heavier than the recipe, that is ${money(op.perPlate)} a plate, ${money(op.perPeriod, 0)} a ${esc(state.settings.period)} and about <b>${money(op.perYear, 0)} a year</b> at current sales.</p>`; })() : ''}
    ${costTrend(r, isMenu)}
    <h3>Ingredients ${isMenu && +r.yieldQty > 1 ? `<span class="muted small">(for ${n2(r.yieldQty)} portions)</span>` : ''}</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Ingredient or prep recipe</th><th class="num">Qty</th><th>Unit</th><th class="num">Cost</th><th class="num hide-sm">Share</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${(r.lines || []).map((l, k) => {
        const lc = c.lines[k] || {};
        const val = (l.type === 'recipe' ? 'rec:' : 'ing:') + l.ref;
        return `<tr>
          <td><select data-k="l-ref-${k}" data-line="${k}" data-lf="ref" aria-label="Ingredient" style="min-width:150px">
            <option value="">Choose…</option>
            <optgroup label="Ingredients">${ingOpts.map(i => `<option value="ing:${esc(i.id)}" ${val === 'ing:' + i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</optgroup>
            ${prepOpts.length ? `<optgroup label="Prep recipes">${prepOpts.map(p => `<option value="rec:${esc(p.id)}" ${val === 'rec:' + p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>` : ''}
          </select>${lc.error ? `<div class="err">${esc(lc.error)}</div>` : ''}</td>
          <td class="num"><input class="w-qty" type="number" min="0" step="any" data-k="l-qty-${k}" data-line="${k}" data-lf="qty" value="${n2(l.qty)}" aria-label="Quantity"></td>
          <td><select data-k="l-unit-${k}" data-line="${k}" data-lf="unit" aria-label="Unit">${unitOpts(l.unit)}</select></td>
          <td class="num">${lc.error ? '–' : money(lc.cost, lc.cost < 0.1 ? 3 : 2)}</td>
          <td class="num hide-sm muted">${lc.error ? '' : pct(share(lc.cost), 0)}</td>
          <td><button class="btn icon sm" data-del-line="${k}" aria-label="Remove line">✕</button></td></tr>`;
      }).join('') || `<tr><td colspan="6" class="muted">No ingredients yet.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="3">Total${isMenu && +r.yieldQty > 1 ? ' (whole recipe)' : ''}</td><td class="num">${money(c.total)}</td><td colspan="2"></td></tr></tfoot>
    </table></div>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="add-line">+ Add ingredient</button><button class="btn" data-act="new-ing-inline">New ingredient…</button></div>
    <label class="field" style="margin-top:14px">Notes (method, plating, allergens)<textarea rows="3" data-k="r-notes" data-rf="notes">${esc(r.notes || '')}</textarea></label>
  </div></div>`;
}

function lineName(l, idx) {
  if (!l) return '';
  if (l.type === 'recipe') return idx.rec.get(l.ref)?.name || '?';
  return idx.ing.get(l.ref)?.name || '?';
}

function defaultUnitFor(item) {
  const metric = state.settings.units === 'metric';
  const dim = item && C.UNITS[item.packUnit || item.yieldUnit]?.dim;
  if (dim === 'vol') return metric ? 'ml' : 'floz';
  if (dim === 'count') return 'ea';
  return metric ? 'g' : 'oz';
}

// ---------- Ingredients tab ----------
function unitCostLabel(ing) {
  try {
    const uc = C.ingredientUnitCost(ing);
    const metric = state.settings.units === 'metric';
    const u = uc.dim === 'mass' ? (metric ? 'kg' : 'lb') : uc.dim === 'vol' ? (metric ? 'l' : 'qt') : 'ea';
    const v = uc.cost * C.UNITS[u].f;
    return `${money(v, v < 1 ? 3 : 2)}<span class="muted small"> /${C.UNITS[u].label}</span>`;
  } catch (e) { return `<span class="err">${esc(e.message)}</span>`; }
}
function lastChange(ing) {
  const h = ing.history || [];
  if (!h.length) return '';
  const prev = h[h.length - 1];
  try {
    const a = C.ingredientUnitCost({ ...ing, packPrice: prev.packPrice, packQty: prev.packQty ?? ing.packQty, packUnit: prev.packUnit ?? ing.packUnit }).cost;
    const b = C.ingredientUnitCost(ing).cost;
    if (!a) return '';
    const ch = b / a - 1;
    if (Math.abs(ch) < 0.0005) return '';
    return `<span class="chip ${ch > 0 ? 'bad' : 'good'}" title="Since ${esc(prev.date)}">${ch > 0 ? '▲' : '▼'} ${pct(Math.abs(ch), 1)}</span>`;
  } catch { return ''; }
}

function renderIngredients() {
  const cheaper = new Map(C.supplierSavings(state).rows.map(r => [r.ing.id, r]));
  const q = ui.ingSearch.toLowerCase();
  const cats = [...new Set(state.ingredients.map(i => i.category).filter(Boolean))].sort();
  const list = state.ingredients
    .filter(i => (!ui.ingCat || i.category === ui.ingCat) && (!q || [i.name, i.supplier, i.category, i.sku].some(x => (x || '').toLowerCase().includes(q))))
    .sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name));
  const useCount = new Map(state.ingredients.map(i => [i.id, 0]));
  for (const r of state.recipes) for (const l of r.lines || []) if (l.type !== 'recipe' && useCount.has(l.ref)) useCount.set(l.ref, useCount.get(l.ref) + 1);
  const unusedN = state.ingredients.filter(i => !useCount.get(i.id)).length;
  if (ui.ingUnused && !unusedN) ui.ingUnused = false;
  if (ui.ingUnused) list.splice(0, list.length, ...list.filter(i => !useCount.get(i.id)));
  return `
  <div class="row"><h2>Ingredients</h2><span class="muted small">${pl(state.ingredients.length, 'item', 'items')}</span><span class="spacer"></span>
    <input type="search" placeholder="Search name, supplier, SKU" data-k="isearch" data-act="isearch" value="${esc(ui.ingSearch)}" aria-label="Search ingredients">
    <select data-act="ing-cat" aria-label="Filter by category"><option value="">All categories</option>${cats.map(c => `<option ${c === ui.ingCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <button class="btn" data-act="import-prices">Import price list (CSV)</button><button class="btn" data-act="paste-prices" title="Paste rows copied from a spreadsheet">Paste</button>
    ${unusedN ? `<label class="small"><input type="checkbox" data-act="ing-unused" ${ui.ingUnused ? 'checked' : ''}> Only the ${unusedN} not in any recipe</label>` : ''}
    <button class="btn primary" data-act="new-ing">+ Ingredient</button></div>
  <p class="muted small">Type the price you pay for a pack or case. Change a price and every dish that uses it updates. Yield is the share you can use after trimming, peeling or cooking loss.</p>
  <div class="table-wrap"><table>
    <thead><tr><th>Ingredient</th><th class="hide-sm">Supplier</th><th class="num">Pack size</th><th>Unit</th><th class="num">Pack price</th><th class="num">Yield %</th><th class="num">Usable cost</th><th class="num hide-sm">Used in</th><th><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${list.map(i => `<tr>
      <td><b>${esc(i.name)}</b>${i.needsPrice ? ' <span class="chip bad">needs price</span>' : ''}${cheaper.has(i.id) ? ` <span class="chip good" title="${esc(cheaper.get(i.id).quote.supplier || 'Another supplier')} is cheaper. See Price changes.">${pct(-cheaper.get(i.id).diff)} cheaper elsewhere</span>` : ''}<div class="muted small">${esc(i.category || '')}</div></td>
      <td class="hide-sm">${esc(i.supplier || '')}</td>
      <td class="num"><input class="w-qty" type="number" min="0" step="any" data-k="i-q-${esc(i.id)}" data-ing="${esc(i.id)}" data-if="packQty" value="${n2(i.packQty)}" aria-label="Pack size"></td>
      <td><select data-k="i-u-${esc(i.id)}" data-ing="${esc(i.id)}" data-if="packUnit" aria-label="Pack unit">${C.UNIT_ORDER.map(u => `<option value="${u}" ${u === i.packUnit ? 'selected' : ''}>${C.UNITS[u].label}</option>`).join('')}</select></td>
      <td class="num"><input class="w-qty" type="number" min="0" step="0.01" data-k="i-p-${esc(i.id)}" data-ing="${esc(i.id)}" data-if="packPrice" value="${n2(i.packPrice)}" aria-label="Pack price"> ${lastChange(i)}</td>
      <td class="num"><input class="w-qty" style="width:64px" type="number" min="1" max="100" step="any" data-k="i-y-${esc(i.id)}" data-ing="${esc(i.id)}" data-if="yieldPct" value="${n2(i.yieldPct ?? 100)}" aria-label="Yield percent"></td>
      <td class="num">${unitCostLabel(i)}</td>
      <td class="num hide-sm">${useCount.get(i.id) || '<span class="muted">0</span>'}</td>
      <td><button class="btn sm" data-edit-ing="${esc(i.id)}">Edit</button></td></tr>`).join('') || `<tr><td colspan="9" class="empty">No ingredients match.</td></tr>`}</tbody>
  </table></div>
  ${usageSection()}
  ${orderSection()}
  ${prepSection()}`;
}

function usageSection() {
  const u = C.ingredientUsage(state);
  if (!u.rows.length) return `<h3>Usage per ${esc(state.settings.period)}</h3><p class="muted small">Enter units sold on the Menu engineering tab to see how much of each ingredient your sales use.</p>`;
  const metric = state.settings.units === 'metric';
  const show = (r) => { const unit = r.dim === 'mass' ? (metric ? 'kg' : 'lb') : r.dim === 'vol' ? (metric ? 'l' : 'gal') : 'ea'; return `${(r.base / C.UNITS[unit].f).toLocaleString(undefined, { maximumFractionDigits: unit === 'ea' ? 0 : 1 })} ${C.UNITS[unit].label}`; };
  const top = u.rows.slice(0, 10);
  const topShare = top.slice(0, 5).reduce((s, r) => s + r.share, 0);
  return `<h3>Usage per ${esc(state.settings.period)}, from your sales</h3>
  <p class="small">At current sales your recipes use ${money(u.total, 0)} of food per ${esc(state.settings.period)}. The top five ingredients are ${pct(topShare, 0)} of that, so they are where a better price or a smaller portion matters most.</p>
  <div class="table-wrap"><table><thead><tr><th>Ingredient</th><th class="num">On plates</th><th class="num">Packs to buy</th><th class="num">Cost</th><th class="num">Share</th></tr></thead><tbody>
    ${top.map(r => `<tr><td>${esc(r.ing.name)}</td><td class="num">${show(r)}</td><td class="num">${r.packs != null ? r.packs.toLocaleString(undefined, { maximumFractionDigits: 1 }) + ` <span class="muted small">× ${n2(r.ing.packQty)} ${esc(C.UNITS[r.ing.packUnit].label)}</span>` : '–'}</td><td class="num">${money(r.cost, 0)}</td><td class="num">${pct(r.share, 0)}</td></tr>`).join('')}
  </tbody></table></div>
  ${u.rows.length > 10 ? `<p class="muted small">Showing the 10 biggest of ${u.rows.length}. The full list is in the usage CSV on Settings &amp; data.</p>` : ''}
  ${u.problems.length ? `<div class="notice small">Left out: ${u.problems.slice(0, 3).map(esc).join('; ')}</div>` : ''}`;
}

function orderOpts() { return { days: state.settings.orderDays ?? 7, safetyPct: state.settings.orderSafety ?? 10, onHand: state.onHand || {} }; }
function orderSection() {
  if (!state.recipes.some(r => r.kind === 'menu' && +r.sold > 0)) return '';
  const o = orderOpts();
  const g = C.orderGuide(state, o);
  return `<h3 id="order-guide">Order guide</h3>
  <div class="row small" style="margin-bottom:8px">Enough for <input type="number" min="0" step="any" data-set="orderDays" data-k="o-days" value="${n2(o.days)}" style="width:64px" aria-label="Days to cover"> days of sales, plus
    <input type="number" min="0" step="any" data-set="orderSafety" data-k="o-safe" value="${n2(o.safetyPct)}" style="width:56px" aria-label="Safety margin percent">% extra.
    <span class="spacer"></span><b>${g.packsToOrder} packs · ${money(g.total, 0)}</b>
    <button class="btn sm" data-act="order-print">Print order sheet</button><button class="btn sm" data-act="order-csv">CSV</button><button class="btn sm" data-act="order-clear" ${Object.keys(o.onHand).length ? '' : 'disabled'}>Clear on hand</button></div>
  <p class="muted small">Type what you have on the shelf, in packs (0.5 for half a case). The order is rounded up to whole packs. It comes from units sold per ${esc(state.settings.period)} and your recipes, so a busy weekend or a special needs a manual bump.</p>
  ${orderTables(g, true)}`;
}
function prepSection() {
  if (!state.recipes.some(r => r.kind === 'menu' && +r.sold > 0) || !state.recipes.some(r => r.kind === 'prep')) return '';
  const days = state.settings.prepDays ?? 1;
  const p = C.prepList(state, { days, onHand: state.prepOnHand || {} });
  if (!p.rows.length) return '';
  const q = (v, u) => `${(+v).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${esc(C.UNITS[u]?.label || u)}`;
  return `<h3 id="prep-list" style="margin-top:20px">Prep list</h3>
  <div class="row small" style="margin-bottom:8px">Prep for <input type="number" min="0" step="any" data-set="prepDays" data-k="p-days" value="${n2(days)}" style="width:64px" aria-label="Days to prep for"> days of sales.
    <span class="spacer"></span><button class="btn sm" data-act="prep-print">Print prep list</button><button class="btn sm" data-act="prep-clear" ${Object.keys(state.prepOnHand || {}).length ? '' : 'disabled'}>Clear on hand</button></div>
  <p class="muted small">Sauces, doughs and other prep recipes the menu needs, from units sold per ${esc(state.settings.period)}. Type what is already made, in each recipe's batch unit. Sauces inside other sauces are included.</p>
  <div class="table-wrap"><table class="small"><thead><tr><th>Prep recipe</th><th class="num">Need</th><th class="num">Already made</th><th class="num">Make</th><th class="num">Batches</th></tr></thead><tbody>
    ${p.rows.map(r => `<tr${r.make > 0 ? '' : ' class="muted"'}><td>${esc(r.recipe.name)} <span class="muted">(${n2(r.recipe.yieldQty)} ${esc(C.UNITS[r.unit]?.label || '')} batch)</span></td><td class="num">${q(r.need, r.unit)}</td>
      <td class="num"><input type="number" min="0" step="any" data-prephave="${esc(r.recipe.id)}" data-k="ph-${esc(r.recipe.id)}" value="${r.have ? n2(r.have) : ''}" placeholder="0" style="width:64px" aria-label="${esc(r.recipe.name)} already made, ${esc(C.UNITS[r.unit]?.label || '')}"></td>
      <td class="num"><b>${r.make > 0 ? q(r.make, r.unit) : ''}</b></td><td class="num">${r.make > 0 ? r.batches.toLocaleString(undefined, { maximumFractionDigits: 2 }) : ''}</td></tr>`).join('')}</tbody></table></div>
  ${p.problems.length ? `<div class="notice small">${p.problems.slice(0, 3).map(esc).join('<br>')}</div>` : ''}`;
}
function printPrep() {
  const days = state.settings.prepDays ?? 1;
  const p = C.prepList(state, { days, onHand: state.prepOnHand || {} });
  const q = (v, u) => `${(+v).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${esc(C.UNITS[u]?.label || u)}`;
  printHTML(`<div class="sheet"><h1>Prep list</h1><p>${new Date().toLocaleDateString()} · ${n2(days)} ${+days === 1 ? 'day' : 'days'} of sales</p>
    <table><thead><tr><th>Prep recipe</th><th class="num">Make</th><th class="num">Batches</th><th>Done</th></tr></thead><tbody>
    ${p.rows.filter(r => r.make > 0).map(r => `<tr><td>${esc(r.recipe.name)}</td><td class="num">${q(r.make, r.unit)}</td><td class="num">${r.batches.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td><td>☐</td></tr>`).join('') || '<tr><td colspan="4">Nothing to make.</td></tr>'}</tbody></table></div>`);
}
function copyOrShow(txt, title, ok) {
  (navigator.clipboard?.writeText(txt) || Promise.reject()).then(() => toast(ok), () => {
    dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>${esc(title)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div><div class="db"><textarea rows="10" style="width:100%" aria-label="${esc(title)} text">${esc(txt)}</textarea></div><div class="df"><button class="btn" value="cancel">Close</button></div></form>`;
    dlg.onclose = null; dlg.showModal(); dlg.querySelector('textarea').select();
  });
}
function orderText(gr) {
  const lines = gr.rows.filter(r => r.order > 0).map(r => `${r.order} x ${r.ing.name}${r.ing.sku ? ` (#${r.ing.sku})` : ''}, ${n2(r.ing.packQty)} ${C.UNITS[r.ing.packUnit]?.label || r.ing.packUnit} pack`);
  return lines.length ? `Order for ${gr.supplier}:\n${lines.join('\n')}` : '';
}
function orderTables(g, editable) {
  return g.groups.map((gr, gi) => `<div class="table-wrap" style="margin-bottom:10px"><table class="small"><thead><tr><th>${esc(gr.supplier)}${editable && gr.rows.some(r => r.order > 0) ? ` <button class="btn sm" data-copy-order="${gi}" title="Copy this order as text to paste into an email or message">Copy</button>` : ''}</th><th>Pack</th><th class="num">Need</th><th class="num">On hand</th><th class="num">Order</th><th class="num">Cost</th></tr></thead><tbody>
    ${gr.rows.map(r => `<tr${r.order ? '' : ' class="muted"'}><td>${esc(r.ing.name)}${r.ing.sku ? ` <span class="muted">#${esc(r.ing.sku)}</span>` : ''}</td><td>${n2(r.ing.packQty)} ${esc(C.UNITS[r.ing.packUnit]?.label)}</td><td class="num">${r.need.toLocaleString(undefined, { maximumFractionDigits: 1 })}${+r.ing.par > 0 ? ` <span class="muted" title="Keeps at least this many packs">par ${n2(r.ing.par)}</span>` : ''}</td>
      <td class="num">${editable ? `<input type="number" min="0" step="any" data-onhand="${esc(r.ing.id)}" data-k="oh-${esc(r.ing.id)}" value="${r.have ? n2(r.have) : ''}" placeholder="0" style="width:64px" aria-label="${esc(r.ing.name)} on hand, packs">` : (r.have ? n2(r.have) : '')}</td>
      <td class="num"><b>${r.order || ''}</b></td><td class="num">${r.order ? money(r.cost, 0) : ''}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="5">${esc(gr.supplier)} total</td><td class="num">${money(gr.total, 0)}</td></tr></tfoot></table></div>`).join('');
}

// Usable cost per unit over time, so a change of pack size doesn't look like a price change.
// How this recipe's cost moved with the ingredient price changes on record.
function costTrend(r, isMenu) {
  const h = C.costHistory(state, r);
  if (h.length < 2) return '';
  const W = 200, H = 36, lo = Math.min(...h.map(p => p.cost)), hi = Math.max(...h.map(p => p.cost)), span = hi - lo || hi || 1;
  const xy = h.map((p, k) => `${(k / (h.length - 1) * (W - 8) + 4).toFixed(1)},${(H - 5 - (p.cost - lo) / span * (H - 10)).toFixed(1)}`).join(' ');
  const ch = h.at(-1).cost / h[0].cost - 1;
  return `<p class="small muted" style="margin:6px 0 0;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${isMenu ? 'Plate' : 'Batch'} cost after each recorded price change"><polyline points="${xy}" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>
    <span>${isMenu ? 'Plate' : 'Batch'} cost was ${money(h[0].cost)} before ${esc(h[1].date)} and is ${money(h.at(-1).cost)} now (${ch >= 0 ? '+' : ''}${(ch * 100).toFixed(1)}%), from the price changes on record.</span></p>`;
}
function priceSpark(i) {
  const pts = [];
  for (const h of (i.history || []).slice().sort((a, b) => a.date.localeCompare(b.date))) { try { pts.push(C.ingredientUnitCost({ ...i, packPrice: h.packPrice, packQty: h.packQty ?? i.packQty, packUnit: h.packUnit ?? i.packUnit }).cost); } catch {} }
  try { pts.push(C.ingredientUnitCost(i).cost); } catch {}
  if (pts.length < 2 || !pts.every(v => v > 0)) return '';
  const W = 260, H = 44, lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || hi || 1;
  const xy = pts.map((v, k) => `${(k / (pts.length - 1) * (W - 8) + 4).toFixed(1)},${(H - 6 - (v - lo) / span * (H - 12)).toFixed(1)}`);
  const ch = pts.at(-1) / pts[0] - 1;
  return `<div class="row small" style="margin:4px 0 8px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Usable cost per unit over ${pts.length} prices"><polyline points="${xy.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2"/>${xy.map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="2.5" fill="var(--accent)"/>`).join('')}</svg>
    <span>${ch >= 0 ? '+' : ''}${(ch * 100).toFixed(1)}% since the first price on record</span></div>`;
}

function ingDialog(id, then) {
  const isNew = !id;
  const i = isNew ? { id: uid('i'), name: '', category: '', supplier: '', sku: '', packQty: 1, packUnit: state.settings.units === 'metric' ? 'kg' : 'lb', packPrice: 0, yieldPct: 100, history: [] } : state.ingredients.find(x => x.id === id);
  if (!i) return;
  const users = isNew ? [] : C.usedBy(state, i.id);
  const hist = (i.history || []).slice().reverse();
  dlg.innerHTML = `<form method="dialog">
    <div class="dh"><h3>${isNew ? 'New ingredient' : 'Edit ' + esc(i.name)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db">
      <div class="grid-form">
        <label class="field" style="grid-column:1/-1">Name<input type="text" name="name" required value="${esc(i.name)}"></label>
        <label class="field">Category<input type="text" name="category" value="${esc(i.category)}" list="icats"></label>
        <label class="field">Supplier<input type="text" name="supplier" value="${esc(i.supplier)}" list="isups"></label>
        <label class="field">SKU / item #<input type="text" name="sku" value="${esc(i.sku || '')}"></label>
        <label class="field">Keep at least (packs)<input type="number" min="0" step="any" name="par" value="${i.par ? esc(i.par) : ''}" placeholder="0" title="The order guide always tops you up to this many packs, even for items your sales barely use"></label>
        <label class="field">Pack size<input type="number" name="packQty" min="0" step="any" required value="${n2(i.packQty)}"></label>
        <label class="field">Pack unit<select name="packUnit">${C.UNIT_ORDER.map(u => `<option value="${u}" ${u === i.packUnit ? 'selected' : ''}>${C.UNITS[u].label}</option>`).join('')}</select></label>
        <label class="field">Pack price<input type="number" name="packPrice" min="0" step="0.01" required value="${n2(i.packPrice)}"></label>
        <label class="field">Yield %<input type="number" name="yieldPct" min="1" max="100" step="any" value="${n2(i.yieldPct ?? 100)}"></label>
        <label class="field" title="Lets recipes measure this by volume (cups, tbsp) when you buy it by weight, or the other way round">Weight of 1 cup (g)<input type="number" name="gramsPerCup" min="0" step="any" value="${n2(i.gramsPerCup || '')}"></label>
        <label class="field" title="Lets recipes use a count (1 egg, half a lime) when you buy by weight, or the other way round">Weight of 1 each (g)<input type="number" name="gramsEach" min="0" step="any" value="${n2(i.gramsEach || '')}"></label>
      </div>
      <details class="small" style="margin-top:8px"><summary>Work out the yield from a test</summary>
        <div class="row" style="gap:6px;align-items:flex-end;margin-top:6px" data-enter-scope>
          <label class="field">Weight as bought<input type="text" id="yt-ap" inputmode="decimal" style="width:100px" placeholder="10"></label>
          <label class="field">Usable after trim or cooking<input type="text" id="yt-ep" inputmode="decimal" style="width:100px" placeholder="7.2"></label>
          <button class="btn sm" type="button" id="yt-use" data-enter-default>Set yield</button>
          <span class="muted" id="yt-out">Weigh it before and after, in the same unit.</span></div></details>
      <datalist id="icats">${[...new Set(state.ingredients.map(x => x.category).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <datalist id="isups">${[...new Set(state.ingredients.map(x => x.supplier).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <fieldset style="border:1px solid var(--line);border-radius:8px;margin:12px 0 0;padding:8px 10px"><legend class="small muted" style="font-weight:600">Contains (major allergens)</legend>
        <div class="row" style="gap:4px 14px">${C.ALLERGENS.map(([k, l]) => `<label class="small"><input type="checkbox" name="al_${k}" ${(i.allergens || []).includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div></fieldset>
      <p class="muted small">The two weights are only needed when a recipe measures an ingredient differently from how you buy it. For example, flour bought by the pound and measured in cups is about 125 g per cup.</p>
      <div id="quotes-box"></div>
      ${users.length ? `<p class="small"><b>Used in:</b> ${users.map(u => esc(u.name)).join(', ')}</p>` : ''}
      ${hist.length ? `<h3>Price history</h3>${priceSpark(i)}<table><thead><tr><th>Until</th><th class="num">Pack price</th><th>Pack</th></tr></thead><tbody>
        <tr><td>Now</td><td class="num">${money(+i.packPrice)}</td><td>${n2(i.packQty)} ${esc(C.UNITS[i.packUnit]?.label)}</td></tr>
        ${hist.map(h => `<tr><td>${esc(h.date)}</td><td class="num">${money(+h.packPrice)}</td><td>${n2(h.packQty ?? i.packQty)} ${esc(C.UNITS[h.packUnit || i.packUnit]?.label)}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>
    <div class="df">${!isNew ? `<button class="btn danger" value="delete" type="submit" formnovalidate>Delete</button><span class="spacer"></span>` : ''}<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div>
  </form>`;
  const form = dlg.querySelector('form');
  let quotes = (i.quotes || []).map(q => ({ ...q }));
  const box = dlg.querySelector('#quotes-box');
  const drawQuotes = () => {
    const c = C.compareQuotes({ ...i, quotes });
    box.innerHTML = `<h3>Other suppliers</h3>
      ${quotes.length ? `<div class="table-wrap"><table class="small"><thead><tr><th>Supplier</th><th>Pack</th><th class="num">Price</th><th class="num">vs now</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
        ${c.quotes.map(x => `<tr><td>${esc(x.q.supplier || 'Unnamed')}${x.q.date ? `<div class="muted">${esc(x.q.date)}</div>` : ''}</td><td>${n2(x.q.packQty)} ${esc(C.UNITS[x.q.packUnit]?.label || '')}</td><td class="num">${money(+x.q.packPrice)}</td>
          <td class="num">${x.diff == null ? `<span class="muted" title="${esc(x.note || '')}">can't compare</span>` : `<span class="chip ${x.diff < 0 ? 'good' : 'bad'}">${x.diff < 0 ? '▼' : '▲'} ${pct(Math.abs(x.diff))}</span>`}</td>
          <td class="row" style="flex-wrap:nowrap;gap:4px">${isNew ? '' : `<button class="btn sm" value="use:${esc(x.q.id)}" formnovalidate title="Make this the price recipes use">Use</button>`}<button class="btn sm" type="button" data-q-del="${esc(x.q.id)}" aria-label="Remove quote from ${esc(x.q.supplier || 'supplier')}">✕</button></td></tr>`).join('')}</tbody></table></div>
        <p class="muted small">Compared per usable ${C.dimName(c.current?.dim || 'mass') === 'count' ? 'item' : 'unit'} after this ingredient's yield, against the saved price.</p>` : '<p class="muted small">Add a price from another supplier to compare.</p>'}
      <div class="row" style="gap:6px;align-items:flex-end" data-enter-scope>
        <label class="field">Supplier<input type="text" id="nq-sup" list="isups" style="width:140px"></label>
        <label class="field">Pack size<input type="number" id="nq-qty" min="0" step="any" style="width:80px"></label>
        <label class="field">Unit<select id="nq-unit">${C.UNIT_ORDER.map(u => `<option value="${u}" ${u === i.packUnit ? 'selected' : ''}>${C.UNITS[u].label}</option>`).join('')}</select></label>
        <label class="field">Price<input type="number" id="nq-price" min="0" step="0.01" style="width:90px"></label>
        <button class="btn sm" type="button" data-q-add data-enter-default>Add quote</button></div>`;
  };
  drawQuotes();
  dlg.querySelector('#yt-use').addEventListener('click', () => {
    const ap = C.parseNumber(dlg.querySelector('#yt-ap').value), ep = C.parseNumber(dlg.querySelector('#yt-ep').value);
    const out = dlg.querySelector('#yt-out');
    if (!(ap > 0) || !(ep > 0) || ep > ap) { out.textContent = 'Usable weight must be above zero and no more than the weight as bought.'; return; }
    const y = Math.round(ep / ap * 1000) / 10;
    form.querySelector('[name="yieldPct"]').value = String(y);
    out.textContent = `Yield set to ${y}%. Save to keep it.`;
  });
  box.addEventListener('click', (ev) => {
    const del = ev.target.closest('[data-q-del]');
    if (del) { quotes = quotes.filter(q => q.id !== del.dataset.qDel); drawQuotes(); return; }
    if (ev.target.closest('[data-q-add]')) {
      const qty = C.parseNumber(box.querySelector('#nq-qty').value), price = C.parseNumber(box.querySelector('#nq-price').value);
      if (!(qty > 0) || !(price >= 0) || Number.isNaN(price)) { toast('Enter a pack size and a price for the quote'); return; }
      quotes.push({ id: uid('q'), supplier: box.querySelector('#nq-sup').value.trim(), packQty: qty, packUnit: box.querySelector('#nq-unit').value, packPrice: price, date: today() });
      drawQuotes();
    }
  });
  dlg.onclose = () => {
    const act = dlg.returnValue;
    if (act === 'delete') {
      const u = C.usedBy(state, i.id);
      if (u.length && !confirmInline(`"${i.name}" is used in ${u.length} recipe(s). Delete it anyway? Those lines will show an error.`)) return;
      state.ingredients = state.ingredients.filter(x => x.id !== i.id);
      commit(); toast('Ingredient deleted');
      return;
    }
    if (act !== 'save' && !act.startsWith('use:')) return;
    const f = new FormData(form);
    const num = (k) => { const v = C.parseNumber(f.get(k)); return Number.isNaN(v) ? 0 : v; };
    const next = { ...i, name: String(f.get('name')).trim() || 'Unnamed', category: String(f.get('category')).trim(), supplier: String(f.get('supplier')).trim(), sku: String(f.get('sku')).trim(), par: Math.max(0, +f.get('par') || 0),
      packQty: num('packQty'), packUnit: String(f.get('packUnit')), packPrice: num('packPrice'), yieldPct: num('yieldPct') || 100,
      gramsPerCup: num('gramsPerCup') || undefined, gramsEach: num('gramsEach') || undefined,
      allergens: C.ALLERGENS.map(a => a[0]).filter(k => f.get('al_' + k) === 'on') };
    next.quotes = quotes;
    if (next.packPrice > 0) delete next.needsPrice;
    if (act.startsWith('use:')) {
      if (!isNew) recordPriceChange(i, next);
      Object.assign(i, C.switchToQuote(next, act.slice(4), today()));
      commit(); toast(`Now buying from ${i.supplier || 'the new supplier'}`);
      return;
    }
    if (!isNew) recordPriceChange(i, next);
    if (isNew) state.ingredients.push(next);
    else Object.assign(i, next);
    commit();
    toast(isNew ? 'Ingredient added' : 'Saved');
    if (then) then(next);
  };
  dlg.showModal();
}
function confirmInline(msg) { return window.confirm(msg); }

function recordPriceChange(cur, next) {
  // Object.assign(cur, next) can't remove a key, so clear the flag on the live ingredient here.
  if (+next.packPrice > 0 && cur.needsPrice) delete cur.needsPrice;
  // On-hand counts are in packs, so a new pack size makes them wrong: clear them.
  if ((+cur.packQty !== +next.packQty || cur.packUnit !== next.packUnit) && state.onHand && state.onHand[cur.id] != null) { state.onHand = { ...state.onHand }; delete state.onHand[cur.id]; }
  if (+cur.packPrice !== +next.packPrice || +cur.packQty !== +next.packQty || cur.packUnit !== next.packUnit) {
    const h = cur.history || [];
    const last = h[h.length - 1];
    // Several edits on the same day count as one change.
    if (last && last.date === today() && last._auto) { /* keep the price from before today's edits */ }
    else next.history = [...h, { date: today(), packPrice: +cur.packPrice, packQty: +cur.packQty, packUnit: cur.packUnit, _auto: true }];
  }
}

// ---------- Menu engineering ----------
function renderEngineering() {
  const all = C.menuMetrics(state);
  const engCats = [...new Set(all.filter(i => i.sold > 0).map(i => i.category).filter(Boolean))].sort();
  if (ui.engCat && !engCats.includes(ui.engCat)) ui.engCat = '';
  // Menu engineering is usually done one menu section at a time, so mains aren't judged against sides.
  const items = ui.engCat ? all.filter(i => i.category === ui.engCat) : all;
  const catSel = engCats.length > 1 ? `<select data-act="eng-cat" aria-label="Menu section to analyse"><option value="">Whole menu</option>${engCats.map(c => `<option ${c === ui.engCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : '';
  const me = C.menuEngineering(items);
  const missing = items.filter(i => !(i.sold > 0));
  if (!me.items.length) return `<div class="row"><h2>Menu engineering</h2><span class="spacer"></span><button class="btn" data-act="import-sales">Import sales (CSV)</button><button class="btn" data-act="paste-sales" title="Paste rows copied from a spreadsheet">Paste</button></div><div class="empty">Enter how many of each dish you sold in a ${esc(state.settings.period)} to see which dishes earn the most.<br><br>
    <div class="table-wrap" style="max-width:520px;margin:0 auto;text-align:left">${soldTable(items)}</div></div>`;
  const by = (c) => me.items.filter(i => i.cls === c).sort((a, b) => b.totalMargin - a.totalMargin);
  return `
  <div class="row"><h2>Menu engineering</h2><span class="spacer"></span>${catSel}<span class="muted small">Units sold per ${esc(state.settings.period)} · ${me.totalSold.toLocaleString()} plates</span><button class="btn" data-act="import-sales">Import sales (CSV)</button><button class="btn" data-act="paste-sales" title="Paste rows copied from a spreadsheet">Paste</button></div>
  <div class="cards">
    <div class="card kpi"><div class="label">Food sales</div><div class="value">${money(me.revenue, 0)}</div></div>
    <div class="card kpi"><div class="label">Food cost</div><div class="value">${pct(me.foodCostPct)}</div><div class="sub">${money(me.cost, 0)} theoretical</div></div>
    <div class="card kpi"><div class="label">Average margin</div><div class="value">${money(me.avgMargin)}</div><div class="sub">per plate, weighted by sales</div></div>
    <div class="card kpi"><div class="label">Popular if over</div><div class="value">${pct(me.popThreshold)}</div><div class="sub">of plates sold (70% of an even share)</div></div>
  </div>
  <div class="panel chart">${scatter(me)}</div>
  <div class="adv">${['Star', 'Plowhorse', 'Puzzle', 'Dog'].map(c => `<div class="card"><h3 class="h4"><span class="chip ${c}">${c}</span><span class="muted small">${by(c).length}</span></h3><p>${esc(C.CLASS_ADVICE[c])}</p>
    <ul>${by(c).map(i => `<li><a href="#recipes/${esc(i.id)}">${esc(i.name)}</a> <span class="muted small">${money(i.margin)} × ${i.sold.toLocaleString()}</span></li>`).join('') || '<li class="muted">None</li>'}</ul></div>`).join('')}</div>
  <h3>Units sold</h3>
  ${missing.length ? `<p class="muted small">${missing.length} dish${missing.length > 1 ? 'es have' : ' has'} no sales entered and ${missing.length > 1 ? 'are' : 'is'} left out of the chart.</p>` : ''}
  <div class="table-wrap">${soldTable(items, me)}</div>
  <p class="muted small">Method: Kasavana and Smith (1982). A dish is popular when its share of plates sold is at least 70% of an even share, and profitable when its margin per plate is at least the sales-weighted average. Use your POS product mix report for the counts.</p>`;
}
function soldTable(items, me) {
  const cls = new Map((me?.items || []).map(i => [i.id, i]));
  return `<table><thead><tr><th>Dish</th><th class="num">Margin</th><th class="num">Sold</th><th class="num">Mix</th><th class="num">Total margin</th><th>Class</th></tr></thead><tbody>
  ${items.map(i => { const x = cls.get(i.id); return `<tr><td>${esc(i.name)}</td><td class="num">${money(i.margin)}</td>
    <td class="num"><input class="w-qty" type="number" min="0" step="1" data-k="sold-${esc(i.id)}" data-sold="${esc(i.id)}" value="${n2(i.sold || 0)}" aria-label="Units sold"></td>
    <td class="num">${x ? pct(x.mix) : '–'}</td><td class="num">${x ? money(x.totalMargin, 0) : '–'}</td><td>${x ? `<span class="chip ${x.cls}">${x.cls}</span>` : ''}</td></tr>`; }).join('')}
  </tbody></table>`;
}

function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]; return steps.find(x => m <= x + 1e-9) * p; }
function scatter(me) {
  const W = 980, H = 470, L = 62, R = 18, T = 18, B = 44;
  const xs = me.items.map(i => i.mix), ys = me.items.map(i => i.margin);
  const xMax = niceMax(Math.max(...xs, me.popThreshold) * 1.12);
  const yMin = Math.min(0, ...ys);
  const yMax = niceMax(Math.max(...ys, me.avgMargin) * 1.12);
  const X = (v) => L + (v / xMax) * (W - L - R);
  const Y = (v) => T + (1 - (v - yMin) / (yMax - yMin)) * (H - T - B);
  const ticks = (max, n = 5) => Array.from({ length: n + 1 }, (_, k) => (max / n) * k);
  const color = { Star: 'var(--star)', Plowhorse: 'var(--plow)', Puzzle: 'var(--puzzle)', Dog: 'var(--dog)' };
  // Label placement: try right, left, above and below each dot, and take the first spot that
  // doesn't overlap a label already placed, another dot or the chart edge.
  const boxes = [];
  const dots = me.items.map(i => ({ x: X(i.mix), y: Y(i.margin), r: 5 + Math.sqrt(i.sold) / 6 }));
  const hits = (b) => boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)
    || dots.some(d => d.x + d.r > b.x0 && d.x - d.r < b.x1 && d.y + d.r > b.y0 && d.y - d.r < b.y1)
    || b.x0 < L || b.x1 > W - R || b.y0 < T || b.y1 > H - B;
  const pts = me.items.slice().sort((a, b) => b.sold - a.sold).map(i => {
    const cx = X(i.mix), cy = Y(i.margin), r = 5 + Math.sqrt(i.sold) / 6;
    const w = i.name.length * 6.4 + 4, h = 14;
    const tries = [
      { x0: cx + r + 4, y0: cy - h / 2, anchor: 'start', tx: cx + r + 4, ty: cy + 4 },
      { x0: cx - r - 4 - w, y0: cy - h / 2, anchor: 'end', tx: cx - r - 4, ty: cy + 4 },
      { x0: cx - w / 2, y0: cy - r - 4 - h, anchor: 'middle', tx: cx, ty: cy - r - 7 },
      { x0: cx - w / 2, y0: cy + r + 4, anchor: 'middle', tx: cx, ty: cy + r + 15 },
      { x0: cx - w / 2, y0: cy - r - 20 - h, anchor: 'middle', tx: cx, ty: cy - r - 23 },
      { x0: cx - w / 2, y0: cy + r + 20, anchor: 'middle', tx: cx, ty: cy + r + 31 },
    ].map(t => ({ ...t, x1: t.x0 + w, y1: t.y0 + h }));
    const spot = tries.find(t => !hits(t)) || tries[0];
    boxes.push(spot);
    return { i, lx: spot.tx, ly: spot.ty, anchor: spot.anchor };
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Menu engineering chart: popularity against margin">
    ${ticks(xMax).map(t => `<line class="axis" x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${H - B}"/><text x="${X(t)}" y="${H - B + 16}" text-anchor="middle">${(t * 100).toFixed(t * 100 < 10 && t > 0 ? 1 : 0)}%</text>`).join('')}
    ${ticks(yMax - yMin).map(t => t + yMin).map(t => `<line class="axis" x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${money(t, 0)}</text>`).join('')}
    <line class="thr" x1="${X(me.popThreshold)}" x2="${X(me.popThreshold)}" y1="${T}" y2="${H - B}"/>
    <line class="thr" x1="${L}" x2="${W - R}" y1="${Y(me.avgMargin)}" y2="${Y(me.avgMargin)}"/>
    <text class="q" x="${W - R - 6}" y="${T + 16}" text-anchor="end" style="fill:var(--star)">STARS</text>
    <text class="q" x="${L + 6}" y="${T + 16}" style="fill:var(--puzzle)">PUZZLES</text>
    <text class="q" x="${W - R - 6}" y="${H - B - 8}" text-anchor="end" style="fill:var(--plow)">PLOWHORSES</text>
    <text class="q" x="${L + 6}" y="${H - B - 8}" style="fill:var(--dog)">DOGS</text>
    ${pts.map(({ i, lx, ly, anchor }) => `<g><circle cx="${X(i.mix)}" cy="${Y(i.margin)}" r="${5 + Math.sqrt(i.sold) / 6}" fill="${color[i.cls]}" fill-opacity=".8"><title>${esc(i.name)}: ${pct(i.mix)} of plates, ${money(i.margin)} margin</title></circle>
      <text class="lbl" x="${lx}" y="${ly}" text-anchor="${anchor}">${esc(i.name)}</text></g>`).join('')}
    <text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Popularity (share of plates sold) →</text>
    <text x="14" y="${(T + H - B) / 2}" text-anchor="middle" transform="rotate(-90 14 ${(T + H - B) / 2})">Margin per plate →</text>
  </svg>`;
}

// ---------- Price changes ----------
function renderPrices() {
  const im = ui.impact;
  const cats = [...new Set(state.ingredients.map(i => i.category).filter(Boolean))].sort();
  const sups = [...new Set(state.ingredients.map(i => i.supplier).filter(Boolean))].sort();
  if (im.scope === 'supplier' && !sups.includes(im.supplier)) im.supplier = sups[0] || '';
  const ings = [...state.ingredients].sort((a, b) => a.name.localeCompare(b.name));
  if (im.scope === 'ingredient' && !state.ingredients.some(i => i.id === im.id)) im.id = ings[0]?.id || '';
  const ing = state.ingredients.find(i => i.id === im.id);
  let change;
  if (im.scope === 'ingredient') change = im.mode === 'price' ? { ingredientId: im.id, newPrice: +im.value } : { ingredientId: im.id, pct: +im.value };
  else change = { category: im.scope === 'category' ? im.category : '', supplier: im.scope === 'supplier' ? im.supplier : '', pct: +im.value };
  const res = ing || im.scope !== 'ingredient' ? C.priceImpact(state, change) : { rows: [], monthlyTotal: 0 };
  const hist = [];
  for (const i of state.ingredients) for (const h of i.history || []) hist.push({ i, h });
  hist.sort((a, b) => b.h.date.localeCompare(a.h.date));
  const sold = state.recipes.some(r => r.kind === 'menu' && +r.sold > 0);
  return `
  <h2>Price changes</h2>
  <div class="panel">
    <h3 style="margin-top:0">What if a price changes?</h3>
    <div class="row">
      <select data-im="scope" data-k="im-scope" aria-label="What changes">
        <option value="ingredient" ${im.scope === 'ingredient' ? 'selected' : ''}>One ingredient</option>
        <option value="category" ${im.scope === 'category' ? 'selected' : ''}>A whole category</option>
        <option value="supplier" ${im.scope === 'supplier' ? 'selected' : ''}>Everything from one supplier</option>
        <option value="all" ${im.scope === 'all' ? 'selected' : ''}>Everything</option></select>
      ${im.scope === 'ingredient' ? `<select data-im="id" data-k="im-id" aria-label="Ingredient">${ings.map(i => `<option value="${esc(i.id)}" ${i.id === im.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select>
        <select data-im="mode" data-k="im-mode" aria-label="Change by"><option value="pct" ${im.mode === 'pct' ? 'selected' : ''}>changes by %</option><option value="price" ${im.mode === 'price' ? 'selected' : ''}>new pack price</option></select>` : ''}
      ${im.scope === 'supplier' ? `<select data-im="supplier" data-k="im-sup" aria-label="Supplier">${sups.map(c => `<option ${c === im.supplier ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
      ${im.scope === 'category' ? `<select data-im="category" data-k="im-cat" aria-label="Category">${cats.map(c => `<option ${c === im.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
      <input type="number" step="any" data-im="value" data-k="im-val" value="${esc(im.value)}" style="width:110px" aria-label="Amount"> ${im.scope !== 'ingredient' || im.mode === 'pct' ? '%' : ''}
      ${ing && im.scope === 'ingredient' ? `<span class="muted small">Now ${money(+ing.packPrice)} for ${n2(ing.packQty)} ${esc(C.UNITS[ing.packUnit]?.label)}</span>` : ''}
    </div>
    ${res.rows.length ? `
      <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Dish</th><th class="num">Plate cost now</th><th class="num">After</th><th class="num">Change</th><th class="num">Food cost after</th>${sold ? `<th class="num">Per ${esc(state.settings.period)}</th>` : ''}</tr></thead>
      <tbody>${res.rows.map(r => `<tr><td>${esc(r.name)}</td><td class="num">${money(r.oldCost)}</td><td class="num">${money(r.newCost)}</td><td class="num">${r.delta > 0 ? '+' : ''}${money(r.delta)}</td><td class="num">${pctChip(r.newPct, r.target)}</td>${sold ? `<td class="num">${r.monthly > 0 ? '+' : ''}${money(r.monthly, 0)}</td>` : ''}</tr>`).join('')}</tbody>
      ${sold ? `<tfoot><tr><td colspan="5">Effect on food cost per ${esc(state.settings.period)} at current sales</td><td class="num">${res.monthlyTotal > 0 ? '+' : ''}${money(res.monthlyTotal, 0)}</td></tr></tfoot>` : ''}</table></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" data-act="apply-impact">Apply this price change</button><span class="muted small">Saves the new prices and keeps the old ones in each ingredient's history.</span></div>`
      : `<p class="muted">No dish changes cost with this change.</p>`}
  </div>
  ${savingsPanel()}
  <h3>Recent price changes</h3>
  ${hist.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Ingredient</th><th class="num">Old pack price</th><th class="num">Current</th><th class="num">Change since</th><th class="hide-sm">Supplier</th></tr></thead><tbody>
    ${hist.slice(0, 40).map(({ i, h }) => { let ch = null; try { ch = C.ingredientUnitCost(i).cost / C.ingredientUnitCost({ ...i, packPrice: h.packPrice, packQty: h.packQty ?? i.packQty, packUnit: h.packUnit ?? i.packUnit }).cost - 1; } catch {}
      return `<tr><td>${esc(h.date)}</td><td>${esc(i.name)}</td><td class="num">${money(+h.packPrice)}</td><td class="num">${money(+i.packPrice)}</td><td class="num">${ch == null || !Number.isFinite(ch) ? '–' : `<span class="chip ${ch > 0 ? 'bad' : 'good'}">${ch > 0 ? '▲' : '▼'} ${pct(Math.abs(ch))}</span>`}</td><td class="hide-sm">${esc(i.supplier || '')}</td></tr>`; }).join('')}
  </tbody></table></div>` : '<p class="muted">No price changes recorded yet. When you edit a pack price, the old price is kept here.</p>'}`;
}

function savingsPanel() {
  const sv = C.supplierSavings(state);
  const nq = state.ingredients.filter(i => i.quotes?.length).length;
  if (!nq) return `<div class="panel" style="margin-top:16px"><h3 style="margin-top:0">Other suppliers</h3><p class="muted small">Add another supplier's price to any ingredient (Ingredients tab, Edit) and this shows where switching would save money.</p></div>`;
  return `<div class="panel" style="margin-top:16px"><div class="row"><h3 style="margin:0">Cheaper elsewhere</h3><span class="spacer"></span><span class="muted small">${nq} ingredient${nq > 1 ? 's have' : ' has'} other quotes</span></div>
    ${sv.rows.length ? `<div class="table-wrap"><table><thead><tr><th>Ingredient</th><th>Now</th><th>Cheaper quote</th><th class="num">Saving</th><th class="num">Per ${esc(state.settings.period)}</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${sv.rows.map(r => `<tr><td>${esc(r.ing.name)}</td><td>${esc(r.ing.supplier || '')}<div class="muted small">${money(+r.ing.packPrice)} / ${n2(r.ing.packQty)} ${esc(C.UNITS[r.ing.packUnit]?.label)}</div></td>
        <td>${esc(r.quote.supplier || '')}<div class="muted small">${money(+r.quote.packPrice)} / ${n2(r.quote.packQty)} ${esc(C.UNITS[r.quote.packUnit]?.label)}${r.quote.date ? ' · ' + esc(r.quote.date) : ''}</div></td>
        <td class="num"><span class="chip good">▼ ${pct(-r.diff)}</span></td><td class="num">${r.perPeriod != null ? money(r.perPeriod, 0) : '<span class="muted small">no sales yet</span>'}</td>
        <td><button class="btn sm" data-switch-ing="${esc(r.ing.id)}" data-switch-q="${esc(r.quote.id)}">Switch</button></td></tr>`).join('')}</tbody>
      ${sv.total > 0 ? `<tfoot><tr><td colspan="4">Saving per ${esc(state.settings.period)} at current sales, if you switch all</td><td class="num">${money(sv.total, 0)}</td><td></td></tr></tfoot>` : ''}</table></div>
      <p class="muted small">Compared per usable unit after yield. Check that the products really are the same grade before switching; Switch only changes the price recipes use here.</p>`
    : '<p class="muted small">Every current price is already the cheapest quote you have.</p>'}</div>`;
}

function applyImpact() {
  const im = ui.impact;
  const touched = [];
  for (const i of state.ingredients) {
    let np = null;
    if (im.scope === 'ingredient' && i.id === im.id) np = im.mode === 'price' ? +im.value : +i.packPrice * (1 + im.value / 100);
    else if (im.scope === 'category' && i.category === im.category) np = +i.packPrice * (1 + im.value / 100);
    else if (im.scope === 'supplier' && (i.supplier || '') === im.supplier) np = +i.packPrice * (1 + im.value / 100);
    else if (im.scope === 'all') np = +i.packPrice * (1 + im.value / 100);
    if (np != null && Number.isFinite(np) && np >= 0 && Math.abs(np - i.packPrice) > 1e-9) {
      const next = { ...i, packPrice: Math.round(np * 100) / 100 };
      recordPriceChange(i, next); Object.assign(i, next); touched.push(i.name);
    }
  }
  commit();
  toast(touched.length ? `Updated ${touched.length} price${touched.length > 1 ? 's' : ''}` : 'Nothing to change');
}

// ---------- Actual vs theoretical ----------
function renderActual() {
  const me = C.menuEngineering(C.menuMetrics(state));
  const counts = (state.counts || []).slice().sort((a, b) => (b.end || '').localeCompare(a.end || ''));
  const last = counts[0];
  return `
  <h2>Actual vs theoretical food cost</h2>
  <p class="small">Plate costs show what food <i>should</i> cost. An inventory count shows what it <i>did</i> cost. The gap is usually waste, over-portioning, comps, theft or prices that changed without being updated here. Most kitchens aim to keep it under one or two points.</p>
  <form class="panel" data-form="count" autocomplete="off">
    <div class="grid-form">
      <label class="field">Period from<input type="date" name="start" value="${esc(last?.end ? addDaysIso(last.end, 1) : '')}" required></label>
      <label class="field">to<input type="date" name="end" value="${today()}" required></label>
      <label class="field">Opening inventory value<input type="number" name="opening" step="0.01" min="0" value="${last ? n2(last.closing) : ''}" required></label>
      <label class="field">Food purchases in the period<input type="number" name="purchases" step="0.01" min="0" required></label>
      <label class="field">Closing inventory value<input type="number" name="closing" step="0.01" min="0" required></label>
      <label class="field">Food sales in the period<input type="number" name="sales" step="0.01" min="0.01" required></label>
      <label class="field">Labor cost, optional<input type="number" name="labor" step="0.01" min="0" placeholder="Wages, payroll tax, benefits"></label>
    </div>
    <div class="row" style="margin-top:10px"><button class="btn primary" type="submit">Add count</button><span class="muted small">Theoretical cost uses your current recipes and sales mix: ${pct(me.foodCostPct)}${me.foodCostPct == null ? ' (enter units sold on Menu engineering)' : ''}.</span></div>
  </form>
  ${countChart(counts)}
  ${counts.length ? `<div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Period</th><th class="num">Food used</th><th class="num">Sales</th><th class="num">Actual</th><th class="num">Theoretical</th><th class="num">Gap</th><th class="num">Gap in dollars</th><th class="num" title="Waste you logged in the same dates">Logged waste</th>${counts.some(c => +c.labor > 0) ? '<th class="num" title="Food used plus labor, as a share of the sales entered. Many restaurants aim for 60% or less.">Prime cost</th>' : ''}<th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${counts.slice(0, ui.countLimit).map(c => { const a = C.actualFoodCost(c, c.theoreticalPct); return `<tr><td>${esc(c.start)} to ${esc(c.end)}</td><td class="num">${money(a.used, 0)}${a.negative ? ' <span class="err" title="Closing inventory is higher than opening plus purchases. Check the numbers.">⚠</span>' : ''}</td><td class="num">${money(+c.sales, 0)}</td><td class="num">${pct(a.pct)}</td><td class="num">${pct(c.theoreticalPct)}</td>
      <td class="num">${a.gapPct == null ? '–' : `<span class="chip ${a.gapPct <= 0.01 ? 'good' : a.gapPct <= 0.02 ? 'warn' : 'bad'}">${a.gapPct > 0 ? '+' : ''}${(a.gapPct * 100).toFixed(1)} pts</span>`}</td>
      <td class="num">${a.gapDollars == null ? '–' : money(a.gapDollars, 0)}</td><td class="num">${(() => { const wt = C.wasteSummary(state, c.start, c.end).total; return wt ? `${money(wt, 0)}${a.gapDollars > 0 ? `<div class="muted small">${pct(Math.min(1, wt / a.gapDollars), 0)} of the gap</div>` : ''}` : '<span class="muted">–</span>'; })()}</td>${counts.some(c => +c.labor > 0) ? `<td class="num">${a.primePct == null ? '<span class="muted">–</span>' : `<span class="chip ${a.primePct <= 0.6 ? 'good' : a.primePct <= 0.65 ? 'warn' : 'bad'}">${pct(a.primePct)}</span><div class="muted small">labor ${pct(a.laborPct)}</div>`}</td>` : ''}<td><button class="btn sm" data-del-count="${esc(c.id)}" aria-label="Delete count">Delete</button></td></tr>`; }).join('')}
  </tbody></table></div>` : '<p class="muted" style="margin-top:12px">No counts yet. Count your stock at the end of a week or month, value it at what you paid, and enter it here.</p>'}
  ${wasteSection()}`;
}
// Actual food cost per count next to the theoretical, oldest first, when there are two or more counts.
function countChart(counts) {
  const pts = counts.slice(0, 12).reverse().map(c => ({ c, a: C.actualFoodCost(c, c.theoreticalPct) })).filter(x => x.a.pct != null && x.a.pct >= 0);
  if (pts.length < 2) return '';
  const W = Math.min(560, 34 + pts.length * 90), H = 150, L = 34, B = 22, T = 10, bw = Math.min(30, (W - L) / pts.length / 2.6);
  const max = Math.max(0.05, ...pts.map(x => Math.max(x.a.pct, +x.c.theoreticalPct || 0))) * 1.15;
  const Y = (v) => T + (H - T - B) * (1 - v / max);
  const step = (W - L) / pts.length;
  return `<div class="panel" style="margin-top:14px;overflow-x:auto"><div class="row small"><b>Food cost by count</b><span class="legend"><span><i style="background:var(--accent)"></i>Actual</span><span><i style="background:var(--muted)"></i>Theoretical</span></span></div>
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Actual and theoretical food cost for the last ${pts.length} counts">
      ${[0, 0.5, 1].map(f => `<text x="0" y="${Y(max * f / 1.15) + 3}" font-size="9" fill="var(--muted)">${pct(max * f / 1.15, 0)}</text>`).join('')}
      ${pts.map((x, k) => { const cx = L + step * k + step / 2; return `<rect x="${cx - bw - 1}" y="${Y(x.a.pct)}" width="${bw}" height="${Y(0) - Y(x.a.pct)}" fill="var(--accent)" rx="2"><title>${esc(x.c.start)} to ${esc(x.c.end)}: actual ${pct(x.a.pct)}</title></rect>
        ${x.c.theoreticalPct != null ? `<rect x="${cx + 1}" y="${Y(+x.c.theoreticalPct)}" width="${bw}" height="${Y(0) - Y(+x.c.theoreticalPct)}" fill="var(--muted)" fill-opacity="0.6" rx="2"><title>theoretical ${pct(+x.c.theoreticalPct)}</title></rect>` : ''}
        <text x="${cx}" y="${H - 6}" font-size="9" text-anchor="middle" fill="var(--muted)">${esc(x.c.end.slice(5))}</text>`; }).join('')}
    </svg></div>`;
}
function wasteSection() {
  const t = today();
  const monthStart = t.slice(0, 8) + '01';
  const month = C.wasteSummary(state, monthStart, t);
  const all = C.wasteSummary(state);
  const ings = [...state.ingredients].sort((a, b) => a.name.localeCompare(b.name));
  const preps = state.recipes.filter(r => r.kind === 'prep').sort((a, b) => a.name.localeCompare(b.name));
  const dishes = state.recipes.filter(r => r.kind === 'menu').sort((a, b) => a.name.localeCompare(b.name));
  const name = (w) => (w.type === 'ing' ? state.ingredients.find(i => i.id === w.ref) : state.recipes.find(r => r.id === w.ref))?.name || 'Deleted item';
  return `<h3 style="margin-top:24px">Waste log</h3>
  <p class="small">Write down what gets thrown out. Each entry is valued at today's prices, and waste logged inside a count's dates shows next to its gap, so you can see how much of the gap is waste you know about.</p>
  <form class="panel quick-waste" data-form="waste" autocomplete="off"><div class="grid-form">
    <label class="field">Date<input type="date" name="date" value="${t}" required></label>
    <label class="field" style="grid-column:span 2">What<select name="ref" data-waste-ref required>
      <optgroup label="Ingredients">${ings.map(i => `<option value="ing:${esc(i.id)}" data-unit="${defaultUnitFor(i)}">${esc(i.name)}</option>`).join('')}</optgroup>
      ${preps.length ? `<optgroup label="Prep recipes">${preps.map(r => `<option value="rec:${esc(r.id)}" data-unit="${defaultUnitFor(r)}">${esc(r.name)}</option>`).join('')}</optgroup>` : ''}
      ${dishes.length ? `<optgroup label="Dishes (portions)">${dishes.map(r => `<option value="rec:${esc(r.id)}" data-unit="ea">${esc(r.name)}</option>`).join('')}</optgroup>` : ''}</select></label>
    <label class="field">Amount<input type="text" name="qty" inputmode="decimal" required placeholder="2 or 1 1/2"></label>
    <label class="field">Unit<select name="unit">${C.UNIT_ORDER.map(u => `<option value="${u}" ${u === defaultUnitFor(ings[0]) ? 'selected' : ''}>${C.UNITS[u].label}</option>`).join('')}</select></label>
    <label class="field">Reason<select name="reason">${C.WASTE_REASONS.map(r => `<option>${esc(r)}</option>`).join('')}</select></label>
    <label class="field" style="grid-column:span 2">Note<input type="text" name="note" placeholder="optional"></label>
  </div><div class="row" style="margin-top:10px"><button class="btn primary" type="submit">Log waste</button>
    <span class="muted small">This month: <b>${money(month.total)}</b>${month.byReason.length ? ' · ' + month.byReason.slice(0, 3).map(([r, v]) => `${esc(r)} ${money(v, 0)}`).join(' · ') : ''}</span></div></form>
  ${all.rows.length ? `<div class="table-wrap" style="margin-top:12px"><table class="small"><thead><tr><th>Date</th><th>What</th><th class="num">Amount</th><th>Reason</th><th class="num">Cost</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${all.rows.slice(0, ui.wasteLimit || 30).map(({ w, cost }) => `<tr><td>${esc(w.date)}</td><td>${esc(name(w))}${w.note ? `<div class="muted">${esc(w.note)}</div>` : ''}</td><td class="num">${n2(w.qty)} ${esc(C.UNITS[w.unit]?.label || '')}</td><td>${esc(w.reason || '')}</td>
      <td class="num">${cost == null ? '<span class="err" title="Can\'t be costed: check the item and unit">⚠</span>' : money(cost)}</td><td><button class="btn sm" data-del-waste="${esc(w.id)}" aria-label="Delete waste entry">Delete</button></td></tr>`).join('')}</tbody></table></div>
    ${all.rows.length > (ui.wasteLimit || 30) ? '<p><button class="btn" data-act="more-waste">Show more</button></p>' : ''}` : ''}`;
}
function addDaysIso(s, n) { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return isoLocal(d); }

// ---------- Settings & data ----------
// ---------- Catering ----------
function curEvent() { const evs = state.events || []; return evs.find(e => e.id === ui.eventId) || evs[0] || null; }
function renderCatering() {
  const ev = curEvent();
  const dishes = state.recipes.filter(r => r.kind === 'menu').sort((a, b) => a.name.localeCompare(b.name));
  if (!ev) return `<h2>Catering and events</h2><div class="empty"><p>Cost a party, office lunch or wedding: pick dishes and portions per guest, and get the food cost per guest, a price at your target, and the shopping list.</p><button class="btn primary" data-act="ev-new">New event quote</button></div>`;
  const q = C.eventQuote(state, ev);
  const metric = state.settings.units === 'metric';
  const amt = (r) => { const unit = r.dim === 'mass' ? (metric ? 'kg' : 'lb') : r.dim === 'vol' ? (metric ? 'l' : 'qt') : 'ea'; const v = r.base / (r.ing.yieldPct ? Math.min(100, +r.ing.yieldPct || 100) / 100 : 1) / C.UNITS[unit].f; return `${v > 0 && v < (unit === 'ea' ? 1 : 0.1) ? 'under ' + (unit === 'ea' ? '1' : '0.1') : v.toLocaleString(undefined, { maximumFractionDigits: unit === 'ea' ? 0 : 1 })} ${C.UNITS[unit].label}`; };
  return `
  <div class="row"><h2>Catering and events</h2><span class="spacer"></span>
    <select data-act="ev-pick" aria-label="Event">${state.events.map(e => `<option value="${esc(e.id)}" ${e.id === ev.id ? 'selected' : ''}>${esc(e.name || 'Untitled event')}${e.date ? ' · ' + esc(e.date) : ''}</option>`).join('')}</select>
    <button class="btn" data-act="ev-new">New</button><button class="btn" data-act="ev-copy">Duplicate</button><button class="btn danger" data-act="ev-del">Delete</button></div>
  <div class="panel"><div class="grid-form">
    <label class="field" style="grid-column:span 2">Event<input type="text" data-ev="name" data-k="ev-name" value="${esc(ev.name || '')}" placeholder="Office lunch"></label>
    <label class="field">Date<input type="date" data-ev="date" data-k="ev-date" value="${esc(ev.date || '')}"></label>
    <label class="field">Guests<input type="number" min="0" step="1" data-ev="guests" data-k="ev-guests" value="${n2(ev.guests)}"></label>
    <label class="field">Target food cost %<input type="number" min="1" max="99" step="any" data-ev="targetPct" data-k="ev-target" value="${n2(ev.targetPct ?? state.settings.targetPct)}"></label>
  </div>
  <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Dish</th><th class="num">Portions per guest</th><th class="num">Portions</th><th class="num">Cost each</th><th class="num">Cost</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${(ev.items || []).map((it, k) => { const row = q.rows.find(r => r.recipe.id === it.ref && Math.abs(r.perGuest - (+it.perGuest || 0)) < 1e-9);
      return `<tr><td><select data-evi="ref" data-n="${k}" data-k="evi-ref-${k}" aria-label="Dish" style="min-width:150px;max-width:240px">${dishes.map(d => `<option value="${esc(d.id)}" ${d.id === it.ref ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></td>
        <td class="num"><input type="number" min="0" step="any" data-evi="perGuest" data-n="${k}" data-k="evi-q-${k}" value="${n2(it.perGuest)}" style="width:80px" aria-label="Portions per guest"></td>
        <td class="num">${row ? row.portions.toLocaleString(undefined, { maximumFractionDigits: 1 }) : ''}</td><td class="num">${row ? money(row.costPer) : ''}</td><td class="num">${row ? money(row.cost, 0) : ''}</td>
        <td><button class="btn sm" data-ev-rm="${k}" aria-label="Remove dish">✕</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">Add the dishes you will serve.</td></tr>'}</tbody></table></div>
  <div class="row" style="margin-top:8px"><button class="btn" data-act="ev-add">+ Dish</button><span class="muted small">Half a portion per guest (0.5) works for sides and shared plates.</span></div></div>
  <div class="cards" style="margin-top:14px">
    <div class="card kpi"><div class="label">Food cost</div><div class="value">${money(q.total, 0)}</div><div class="sub">${q.guests} guests</div></div>
    <div class="card kpi"><div class="label">Per guest</div><div class="value">${money(q.perGuest)}</div><div class="sub">food only</div></div>
    <div class="card kpi"><div class="label">Price per guest</div><div class="value">${money(q.pricePerGuest)}</div><div class="sub">at ${pct(q.target)} food cost</div></div>
    <div class="card kpi"><div class="label">Food sales</div><div class="value">${money(q.revenue, 0)}</div><div class="sub">${money(q.revenue - q.total, 0)} over food cost</div></div>
  </div>
  <div class="panel" style="margin-top:14px"><div class="row"><h3 style="margin:0">Client quote</h3><span class="spacer"></span><button class="btn sm" data-act="ev-quote-copy">Copy as text</button><button class="btn sm" data-act="ev-quote">Print client quote</button></div>
    <p class="muted small">The price per guest covers food at your target. Add flat charges and a service charge here; the printed quote shows prices only, never your costs.</p>
    ${(ev.extras || []).map((x, k) => `<div class="row" style="margin:6px 0"><input type="text" data-exi="label" data-n="${k}" data-k="exi-l-${k}" value="${esc(x.label || '')}" placeholder="Staff, rentals, delivery" aria-label="Charge" style="flex:1;min-width:140px"><input type="number" min="0" step="0.01" data-exi="amount" data-n="${k}" data-k="exi-a-${k}" value="${n2(x.amount)}" aria-label="Amount" style="width:110px"><button class="btn sm" data-ex-rm="${k}" aria-label="Remove charge">✕</button></div>`).join('')}
    <div class="row" style="margin-top:8px"><button class="btn sm" data-act="ev-x-add">+ Charge</button><label class="small">Service charge % on food <input type="number" min="0" max="50" step="any" data-ev="servicePct" data-k="ev-svc" value="${n2(ev.servicePct)}" style="width:70px"></label><span class="spacer"></span><b>Client total ${money(q.clientTotal)}</b></div></div>
  <p class="muted small">Food sales ${money(q.revenue, 0)}${q.extrasTotal ? ` + charges ${money(q.extrasTotal, 0)}` : ''}${q.service ? ` + service ${money(q.service, 0)}` : ''}. Food cost is ${q.clientTotal > 0 ? pct(q.total / q.clientTotal) : '–'} of the client total.</p>
  ${q.problems.length ? `<div class="notice small">Some lines can't be costed: ${q.problems.slice(0, 3).map(esc).join('; ')}</div>` : ''}
  ${q.shopping.length ? `<div class="row" style="margin-top:16px"><h3 style="margin:0">Shopping list</h3><span class="spacer"></span><button class="btn sm" data-act="ev-print">Print prep and shopping list</button></div>
  <div class="table-wrap" style="margin-top:8px"><table class="small"><thead><tr><th>Ingredient</th><th class="hide-sm">Supplier</th><th class="num">To buy</th><th class="num">Packs</th><th class="num" title="What the food used costs, not the full packs">Food cost</th></tr></thead><tbody>
    ${q.shopping.slice().sort((a, b) => (a.ing.supplier || '').localeCompare(b.ing.supplier || '') || a.ing.name.localeCompare(b.ing.name)).map(r => `<tr><td>${esc(r.ing.name)}</td><td class="hide-sm">${esc(r.ing.supplier || '')}</td><td class="num">${amt(r)}</td><td class="num">${r.packs != null ? `${Math.ceil(r.packs - 1e-9)} <span class="muted">× ${n2(r.ing.packQty)} ${esc(C.UNITS[r.ing.packUnit].label)}</span>` : '–'}</td><td class="num">${money(r.cost, 0)}</td></tr>`).join('')}</tbody></table></div>
  <p class="muted small">Amounts include trim and cooking loss. Packs are rounded up; check what you already have on the shelf.</p>` : ''}`;
}
function printQuote() {
  const ev = curEvent(); if (!ev) return;
  const q = C.eventQuote(state, ev);
  printHTML(`<div class="sheet"><h1>Quote</h1><p><b>${esc(ev.name || 'Event')}</b><br>${ev.date ? esc(ev.date) + ' · ' : ''}${q.guests} guests</p>
    <table><thead><tr><th>Item</th><th class="num">Amount</th></tr></thead><tbody>
      <tr><td>Food: ${q.rows.map(r => esc(r.recipe.name)).join(', ') || 'menu to be set'}<br><span class="muted">${q.guests} guests × ${money(q.pricePerGuest)}</span></td><td class="num">${money(q.revenue)}</td></tr>
      ${q.extras.map(x => `<tr><td>${esc(x.label)}</td><td class="num">${money(x.amount)}</td></tr>`).join('')}
      ${q.service ? `<tr><td>Service charge (${n2(q.servicePct * 100)}% of food)</td><td class="num">${money(q.service)}</td></tr>` : ''}
    </tbody><tfoot><tr><th>Total</th><th class="num">${money(q.clientTotal)}</th></tr></tfoot></table>
    <p class="muted">Prices before any sales tax.</p></div>`);
}
function printEvent() {
  const ev = curEvent(); if (!ev) return;
  const q = C.eventQuote(state, ev);
  printHTML(`<div class="sheet"><h1>${esc(ev.name || 'Event')}</h1><p>${esc(ev.date || '')} · ${q.guests} guests</p>
    <h2>Prep</h2><table><thead><tr><th>Dish</th><th class="num">Portions</th></tr></thead><tbody>${q.rows.map(r => `<tr><td>${esc(r.recipe.name)}</td><td class="num">${r.portions.toLocaleString(undefined, { maximumFractionDigits: 1 })}</td></tr>`).join('')}</tbody></table>
    <h2>Shopping list</h2><table><thead><tr><th>Ingredient</th><th>Supplier</th><th class="num">Packs</th></tr></thead><tbody>${q.shopping.map(r => `<tr><td>${esc(r.ing.name)}</td><td>${esc(r.ing.supplier || '')}</td><td class="num">${r.packs != null ? Math.ceil(r.packs - 1e-9) + ' × ' + n2(r.ing.packQty) + ' ' + esc(C.UNITS[r.ing.packUnit].label) : ''}</td></tr>`).join('')}</tbody></table>
    <p>Food cost ${money(q.total)} (${money(q.perGuest)} per guest).</p></div>`);
}

function renderData() {
  const s = state.settings;
  const cur = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'MXN', 'NZD', 'JPY', 'INR'];
  return `
  <h2>Settings &amp; data</h2>
  <div class="panel"><div class="grid-form">
    <label class="field">Currency<select data-set="currency" data-k="s-cur">${cur.map(c => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="field">Target food cost %<input type="number" min="1" max="99" step="0.5" data-set="targetPct" data-k="s-t" value="${n2(s.targetPct)}"></label>
    ${(() => { const secs = [...new Set(state.recipes.filter(r => r.kind === 'menu').map(r => r.category || '').filter(Boolean))].sort(); return secs.length > 1 ? `<details class="field" style="grid-column:1/-1" ${ui.sectOpen || Object.keys(s.sectionTargets || {}).length ? 'open' : ''}><summary>Different targets by menu section</summary><p class="muted small">Drinks and desserts often run a lower food cost than mains. Leave a section blank to use the target above.</p><div class="row" style="flex-wrap:wrap;gap:10px">${secs.map(c => `<label class="small">${esc(c)} <input type="number" min="1" max="99" step="0.5" data-sect="${esc(c)}" data-k="s-sect-${esc(c)}" value="${(s.sectionTargets || {})[c] ? n2(s.sectionTargets[c]) : ''}" placeholder="${n2(s.targetPct)}" style="width:64px" aria-label="${esc(c)} target food cost percent"> %</label>`).join('')}</div></details>` : ''; })()}
    <label class="field">Round suggested prices up to<select data-set="priceStep" data-k="s-step">${[0.01, 0.05, 0.1, 0.25, 0.5, 1].map(v => `<option value="${v}" ${+s.priceStep === v ? 'selected' : ''}>${money(v)}</option>`).join('')}</select></label>
    <label class="field">Suggested prices end in<select data-set="priceStyle" data-k="s-style">${[['step', 'the rounding step above'], ['50', '.00 or .50'], ['95', '.95'], ['99', '.99']].map(([v, l]) => `<option value="${v}" ${(s.priceStyle || 'step') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="field">Sales are counted per<select data-set="period" data-k="s-per">${['week', 'month', 'quarter', 'year'].map(v => `<option ${v === s.period ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="field">Show costs per<select data-set="units" data-k="s-units"><option value="us" ${s.units !== 'metric' ? 'selected' : ''}>lb, qt, oz (US)</option><option value="metric" ${s.units === 'metric' ? 'selected' : ''}>kg, L, g (metric)</option></select></label>
  </div></div>
  <h3>Your data</h3>
  <div class="panel">
    <p class="small">Everything is stored in this browser on this device. Nothing is uploaded. To move your menu to another computer, download a backup and open it there. ${(() => { const kb = (localStorage.getItem(KEY) || '').length / 1024; return `<span class="muted">Saved data uses about ${kb < 1024 ? Math.max(1, Math.round(kb)) + ' KB' : (kb / 1024).toFixed(1) + ' MB'} of the roughly 5 MB a browser allows.${kb > 3500 ? ' That is getting close, so download a backup and clear out old records.' : ''}</span>`; })()}</p>
    <div class="row">
      <button class="btn primary" data-act="backup">Download backup (.json)</button>
      <button class="btn" data-act="restore">Open a backup…</button>
      <button class="btn" data-act="export-report">Menu report (CSV)</button>
      <button class="btn" data-act="export-ings">Ingredient list (CSV)</button><button class="btn" data-act="print-book" title="Every recipe card, prep recipes first, one per page">Print all recipe cards</button><button class="btn" data-act="export-recipes" title="Same layout as recipe import, so it can go back in">Recipes (CSV)</button>
      <button class="btn" data-act="export-usage">Usage per ${esc(state.settings.period)} (CSV)</button>
      <button class="btn" data-act="import-prices">Import supplier price list (CSV)</button>
      <button class="btn" data-act="import-recipes">Import recipes (CSV)</button><button class="btn" data-act="paste-recipes">Paste recipes</button>
      <button class="btn" data-act="recipe-template">Recipe CSV template</button>
    </div>
    <div class="row" style="margin-top:12px">
      <button class="btn" data-act="load-sample">Load the sample menu</button>
      <button class="btn danger" data-act="clear">Start with an empty menu</button>
    </div>
  </div>
  <h3>Recipe import format</h3>
  <p class="small muted">One row per ingredient line, with columns <code>Recipe</code>, <code>Type</code> (menu or prep), <code>Category</code>, <code>Price</code>, <code>Portions</code> (or batch size), <code>Yield unit</code> (for prep recipes), <code>Ingredient</code>, <code>Qty</code> and <code>Unit</code>. Ingredient names are matched to your list, ignoring capitals and punctuation, and a name that matches a prep recipe links to it. Ingredients that aren't in your list yet are added with a "needs price" flag. A recipe with the same name as an existing one replaces it, keeping its sales count.</p>
  <h3>Price list import format</h3>
  <p class="small muted">Most supplier order guides work as they are. Plate Cost looks for columns like <code>Item</code> or <code>Description</code>, <code>Vendor</code>, <code>Pack</code> or <code>Size</code> (for example <code>50 lb</code> or <code>6 x 1 gal</code>), <code>Unit</code>, <code>Price</code> and <code>Yield</code>, and lets you fix the matching before anything is saved. Items with the same name update the existing price and keep the old one in its history.</p>`;
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function exportReport() {
  const items = C.menuMetrics(state);
  const me = C.menuEngineering(items);
  const cls = new Map(me.items.map(i => [i.id, i.cls]));
  const idx = C.indexState(state);
  const rows = [['Dish', 'Category', 'Price', 'Plate cost', 'Food cost %', 'Margin', (Object.keys(state.settings.sectionTargets || {}).length ? 'Price at target' : `Price at ${state.settings.targetPct}%`), 'Units sold', 'Class', 'Allergens']];
  for (const i of items) rows.push([i.name, i.category, i.price.toFixed(2), i.cost.toFixed(2), i.foodCostPct == null ? '' : (i.foodCostPct * 100).toFixed(1), i.margin.toFixed(2), i.suggestedPrice.toFixed(2), i.sold || 0, cls.get(i.id) || '', C.recipeAllergens(state.recipes.find(r => r.id === i.id), state, idx).map(a => C.ALLERGEN_LABEL[a]).join('; ')]);
  download(`menu-report-${today()}.csv`, C.toCSV(rows), 'text/csv');
}
function exportIngs() {
  const rows = [['Name', 'Category', 'Supplier', 'SKU', 'Pack qty', 'Pack unit', 'Pack price', 'Yield %', 'Grams per cup', 'Grams each', 'Allergens', 'Par (packs)']];
  for (const i of state.ingredients) rows.push([i.name, i.category, i.supplier, i.sku || '', i.packQty, i.packUnit, i.packPrice, i.yieldPct ?? 100, i.gramsPerCup || '', i.gramsEach || '', (i.allergens || []).map(a => C.ALLERGEN_LABEL[a]).join('; '), i.par || '']);
  download(`ingredients-${today()}.csv`, C.toCSV(rows), 'text/csv');
}

function pickFile(accept) {
  return new Promise((resolve) => {
    const f = $('#filepick');
    f.accept = accept; f.value = '';
    f.onchange = () => resolve(f.files[0] || null);
    f.click();
  });
}
// Paste rows copied from a spreadsheet instead of choosing a file. Tabs, commas and semicolons all work.
function pasteDialog(title, then) {
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>${esc(title)}</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">Copy the rows from your spreadsheet, header row included, and paste them here.</p><textarea id="paste-text" rows="10" style="width:100%;font-family:ui-monospace,monospace;font-size:12px" aria-label="Pasted rows"></textarea></div>
    <div class="df"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="go">Continue</button></div></form>`;
  dlg.onclose = () => { if (dlg.returnValue !== 'go') return; const t = dlg.querySelector('#paste-text').value; if (!t.trim()) { toast('Nothing was pasted'); return; } setTimeout(() => then(t), 0); };
  dlg.showModal();
  setTimeout(() => dlg.querySelector('#paste-text')?.focus(), 0);
}

async function restore() {
  const file = await pickFile('.json,application/json');
  if (!file) return;
  try {
    const st = C.normalizeState(JSON.parse(await file.text()));
    state = st; ui.recipeId = null; commit(); toast(`Opened ${pl(st.recipes.length, 'recipe', 'recipes')} and ${pl(st.ingredients.length, 'ingredient', 'ingredients')}`);
  } catch (e) { toast('That file is not a Plate Cost backup.'); }
}

async function importPrices(text) {
  let src = 'Pasted rows'; if (text == null) { const file = await pickFile('.csv,text/csv,.txt'); if (!file) return; src = file.name; text = await file.text(); }
  const rows = C.parseCSV(text);
  if (rows.length < 2) { toast('That file has no rows.'); return; }
  const header = rows[0];
  let map = C.guessMapping(header);
  const fields = [['name', 'Ingredient name *'], ['supplier', 'Supplier'], ['category', 'Category'], ['sku', 'SKU'], ['packQty', 'Pack size *'], ['packUnit', 'Pack unit'], ['packPrice', 'Pack price *'], ['yieldPct', 'Yield %']];
  const preview = () => {
    const { items, problems } = C.ingredientsFromCSV(rows.slice(1), map);
    const existing = new Set(state.ingredients.map(i => i.name.trim().toLowerCase()));
    return `<p class="small">${pl(items.length, 'item', 'items')} found: ${items.filter(i => existing.has(i.name.toLowerCase())).length} will update existing prices, ${(n => `${n} ${n === 1 ? 'is' : 'are'} new`)(items.filter(i => !existing.has(i.name.toLowerCase())).length)}.</p>
      ${problems.length ? `<div class="notice small">${problems.slice(0, 6).map(esc).join('<br>')}${problems.length > 6 ? `<br>…and ${problems.length - 6} more` : ''}</div>` : ''}
      <div class="table-wrap"><table><thead><tr><th>Name</th><th class="num">Pack</th><th class="num">Price</th><th class="num">Yield</th></tr></thead><tbody>
      ${items.slice(0, 8).map(i => `<tr><td>${esc(i.name)}</td><td class="num">${n2(i.packQty)} ${esc(C.UNITS[i.packUnit]?.label)}</td><td class="num">${money(i.packPrice)}</td><td class="num">${n2(i.yieldPct)}%</td></tr>`).join('')}</tbody></table></div>`;
  };
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Import price list</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">${esc(src)} · ${rows.length - 1} rows. Check which column holds what.</p>
      <div class="grid-form">${fields.map(([k, l]) => `<label class="field">${l}<select data-map="${k}"><option value="">(none)</option>${header.map((h, ix) => `<option value="${ix}" ${map[k] === ix ? 'selected' : ''}>${esc(h || 'Column ' + (ix + 1))}</option>`).join('')}</select></label>`).join('')}</div>
      <div id="imp-prev" style="margin-top:12px">${preview()}</div></div>
    <div class="df"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="import">Import</button></div></form>`;
  dlg.querySelectorAll('[data-map]').forEach(s => s.addEventListener('change', () => {
    map = { ...map }; if (s.value === '') delete map[s.dataset.map]; else map[s.dataset.map] = +s.value;
    $('#imp-prev', dlg).innerHTML = preview();
  }));
  dlg.onclose = () => {
    if (dlg.returnValue !== 'import') return;
    const { items } = C.ingredientsFromCSV(rows.slice(1), map);
    const res = C.mergeIngredients(state.ingredients, items, () => uid('i'), today());
    state.ingredients = res.ingredients; commit();
    toast(`${res.added} added, ${res.updated} updated, ${pl(res.priceChanges, 'price change')}${res.quoted ? `, ${pl(res.quoted, 'quote')} from other suppliers` : ''}`);
  };
  dlg.showModal();
}

async function importSales(text) {
  let src = 'Pasted rows'; if (text == null) { const file = await pickFile('.csv,text/csv,.txt'); if (!file) return; src = file.name; text = await file.text(); }
  const rows = C.parseCSV(text);
  if (rows.length < 2) { toast('That file has no rows.'); return; }
  const header = rows[0];
  let map = C.guessMapping(header, C.SALES_FIELDS);
  const preview = () => {
    if (map.item == null || map.qty == null) return '<p class="small">Choose the item and quantity columns.</p>';
    const res = C.salesFromCSV(rows.slice(1), map, state.recipes);
    return `<p class="small">${pl(res.matched.length, 'dish', 'dishes')} matched. ${res.unmatched.length ? `Not on your menu here (left out): ${res.unmatched.slice(0, 8).map(u => `${esc(u.name)} (${u.sold})`).join(', ')}${res.unmatched.length > 8 ? '…' : ''}.` : ''}</p>
      <div class="table-wrap"><table class="small"><thead><tr><th>Dish</th><th class="num">Sold now</th><th class="num">From file</th></tr></thead><tbody>${res.matched.map(m => `<tr><td>${esc(m.name)}</td><td class="num">${(+state.recipes.find(r => r.id === m.id)?.sold || 0).toLocaleString()}</td><td class="num">${m.sold.toLocaleString()}</td></tr>`).join('')}</tbody></table></div>`;
  };
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Import sales</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">${esc(src)}. Use your POS product mix (item sales) report for one ${esc(state.settings.period)}. Rows with the same item are added together.</p>
      <div class="grid-form">${[['item', 'Menu item *'], ['qty', 'Quantity sold *']].map(([k, l]) => `<label class="field">${l}<select data-map="${k}"><option value="">(none)</option>${header.map((h, ix) => `<option value="${ix}" ${map[k] === ix ? 'selected' : ''}>${esc(h || 'Column ' + (ix + 1))}</option>`).join('')}</select></label>`).join('')}</div>
      <div id="imp-prev" style="margin-top:12px">${preview()}</div></div>
    <div class="df"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="import">Update units sold</button></div></form>`;
  dlg.querySelectorAll('[data-map]').forEach(sel => sel.addEventListener('change', () => {
    map = { ...map }; if (sel.value === '') delete map[sel.dataset.map]; else map[sel.dataset.map] = +sel.value;
    $('#imp-prev', dlg).innerHTML = preview();
  }));
  dlg.onclose = () => {
    if (dlg.returnValue !== 'import' || map.item == null || map.qty == null) return;
    const res = C.salesFromCSV(rows.slice(1), map, state.recipes);
    for (const m of res.matched) { const r = state.recipes.find(x => x.id === m.id); if (r) r.sold = m.sold; }
    commit(); toast(`Updated units sold for ${pl(res.matched.length, 'dish', 'dishes')}`);
  };
  dlg.showModal();
}

async function importRecipes(text) {
  let src = 'Pasted rows'; if (text == null) { const file = await pickFile('.csv,text/csv,.txt'); if (!file) return; src = file.name; text = await file.text(); }
  const rows = C.parseCSV(text);
  if (rows.length < 2) { toast('That file has no rows.'); return; }
  const header = rows[0];
  let map = C.guessMapping(header, C.RECIPE_FIELDS);
  const fields = [['recipe', 'Recipe name *'], ['kind', 'Type (menu/prep)'], ['category', 'Category'], ['price', 'Menu price'], ['yieldQty', 'Portions or batch size'], ['yieldUnit', 'Yield unit'], ['ingredient', 'Ingredient *'], ['qty', 'Quantity *'], ['unit', 'Unit *']];
  const run = () => C.recipesFromCSV(rows.slice(1), map, state, uid);
  const preview = () => {
    const res = run();
    const repl = res.recipes.filter(r => r.replaced).length;
    return `<p class="small">${pl(res.recipes.length, 'recipe', 'recipes')} found: ${res.recipes.length - repl} new, ${repl} will replace recipes with the same name. ${res.newIngredients.length ? `${pl(res.newIngredients.length, 'ingredient', 'ingredients')} ${res.newIngredients.length === 1 ? "isn't" : "aren't"} in your list yet and will be added without a price: ${res.newIngredients.slice(0, 6).map(i => esc(i.name)).join(', ')}${res.newIngredients.length > 6 ? '…' : ''}.` : 'Every ingredient matched your list.'}</p>
      ${res.problems.length ? `<div class="notice small">${res.problems.slice(0, 6).map(esc).join('<br>')}${res.problems.length > 6 ? `<br>…and ${res.problems.length - 6} more` : ''}</div>` : ''}
      <div class="table-wrap"><table class="small"><thead><tr><th>Recipe</th><th>Type</th><th class="num">Lines</th></tr></thead><tbody>${res.recipes.slice(0, 8).map(r => `<tr><td>${esc(r.name)}</td><td>${r.kind}</td><td class="num">${r.lines.length}</td></tr>`).join('')}</tbody></table></div>`;
  };
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Import recipes</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><p class="muted small">${esc(src)} · ${rows.length - 1} rows. Check which column holds what.</p>
      <div class="grid-form">${fields.map(([k, l]) => `<label class="field">${l}<select data-map="${k}"><option value="">(none)</option>${header.map((h, ix) => `<option value="${ix}" ${map[k] === ix ? 'selected' : ''}>${esc(h || 'Column ' + (ix + 1))}</option>`).join('')}</select></label>`).join('')}</div>
      <div id="imp-prev" style="margin-top:12px">${preview()}</div></div>
    <div class="df"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="import">Import</button></div></form>`;
  dlg.querySelectorAll('[data-map]').forEach(sel => sel.addEventListener('change', () => {
    map = { ...map }; if (sel.value === '') delete map[sel.dataset.map]; else map[sel.dataset.map] = +sel.value;
    $('#imp-prev', dlg).innerHTML = preview();
  }));
  dlg.onclose = () => {
    if (dlg.returnValue !== 'import') return;
    const res = run();
    state.ingredients.push(...res.newIngredients);
    for (const r of res.recipes) {
      const { replaced, ...rec } = r;
      if (rec.kind !== 'prep') delete rec.yieldUnit;
      const k = state.recipes.findIndex(x => x.id === rec.id);
      // Keep fields the import doesn't carry (like grams per cup), and never empty a recipe whose rows all failed.
      if (k >= 0) { if ((rec.lines || []).length) state.recipes[k] = { ...state.recipes[k], ...rec }; } else state.recipes.push(rec);
    }
    commit();
    toast(`${pl(res.recipes.length, 'recipe', 'recipes')} imported${res.newIngredients.length ? `, ${pl(res.newIngredients.length, 'ingredient', 'ingredients')} need prices` : ''}`);
  };
  dlg.showModal();
}

function newRecipe(kind) {
  const r = kind === 'prep'
    ? { id: uid('r'), kind: 'prep', name: 'New prep recipe', category: '', yieldQty: 1, yieldUnit: state.settings.units === 'metric' ? 'l' : 'qt', lines: [] }
    : { id: uid('r'), kind: 'menu', name: 'New dish', category: '', price: 0, yieldQty: 1, sold: 0, lines: [] };
  state.recipes.push(r);
  save();
  go('recipes', { recipeId: r.id });
  later(() => { const el = view.querySelector('[data-k="r-name"]'); if (el) { el.focus(); el.select(); } });
}

// ---------- printable sheets ----------
function printHTML(html) {
  const area = $('#print-area');
  area.innerHTML = html;
  document.body.classList.add('printing-sheet');
  const done = () => { document.body.classList.remove('printing-sheet'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1500);
}

function recipeCardHTML(r, factor) {
  const idx = C.indexState(state);
  const isMenu = r.kind === 'menu';
  const lines = C.scaleLines(r, factor);
  const c = C.costRecipe({ ...r, lines }, state, idx);
  const al = C.recipeAllergens(r, state, idx);
  const makes = isMenu ? `${n2((+r.yieldQty || 1) * factor)} portion${(+r.yieldQty || 1) * factor === 1 ? '' : 's'}` : `${n2((+r.yieldQty || 0) * factor)} ${esc(C.UNITS[r.yieldUnit]?.label || '')}`;
  return `<div class="sheet"><h1>${esc(r.name)}</h1><p>Makes ${makes}${factor !== 1 ? ` (${n2(factor)}× the base recipe)` : ''} · ingredient cost ${money(c.total)}${al.length ? ` · <b>Contains:</b> ${al.map(a => esc(C.ALLERGEN_LABEL[a])).join(', ')}` : ''}</p>
    <table><thead><tr><th>Ingredient</th><th class="num">Amount</th><th class="num">Cost</th></tr></thead><tbody>
    ${lines.map((l, k) => { const fq = C.friendlyQty(l.qty, l.unit); return `<tr><td>${esc(lineName(l, idx))}</td><td class="num">${n2(Math.round(fq.qty * 100) / 100)} ${esc(C.UNITS[fq.unit]?.label || fq.unit)}</td><td class="num">${c.lines[k]?.error ? '–' : money(c.lines[k]?.cost || 0)}</td></tr>`; }).join('')}
    </tbody></table>${r.notes ? `<h3>Method and notes</h3><p style="white-space:pre-line">${esc(r.notes)}</p>` : ''}</div>`;
}

function recipeCard(r) {
  if (!r) return;
  const isMenu = r.kind === 'menu';
  let factor = 1;
  const draw = () => {
    dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Recipe card</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
      <div class="db"><div class="row"><label class="small muted">Scale to <input type="number" min="0.01" step="any" id="rc-to" value="${n2((isMenu ? (+r.yieldQty || 1) : (+r.yieldQty || 1)) * factor)}" style="width:90px"> ${isMenu ? 'portions' : esc(C.UNITS[r.yieldUnit]?.label || '')}</label></div>
      <div id="rc-body" style="margin-top:10px">${recipeCardHTML(r, factor)}</div></div>
      <div class="df"><button class="btn" value="cancel">Close</button><button class="btn primary" type="button" id="rc-print">Print</button></div></form>`;
    $('#rc-to', dlg).addEventListener('change', (e) => { const v = C.parseNumber(e.target.value); const base = +r.yieldQty || 1; if (v > 0) { factor = v / base; $('#rc-body', dlg).innerHTML = recipeCardHTML(r, factor); } });
    $('#rc-print', dlg).addEventListener('click', () => { const v = C.parseNumber($('#rc-to', dlg).value); if (v > 0) factor = v / (+r.yieldQty || 1); const html = recipeCardHTML(r, factor); dlg.close(); printHTML(html); });
  };
  draw();
  dlg.onclose = null;
  dlg.showModal();
}

function allergenChartHTML() {
  const idx = C.indexState(state);
  const items = state.recipes.filter(r => r.kind === 'menu').sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name));
  return `<div class="sheet"><h1>Allergen chart</h1><p class="small">Based on the allergens marked on each ingredient, including those inside sauces and other prep recipes. Check supplier labels for changes and cross-contact.</p>
    <table><thead><tr><th>Dish</th>${C.ALLERGENS.map(([, l]) => `<th style="text-align:center">${l}</th>`).join('')}</tr></thead><tbody>
    ${items.map(r => { const al = new Set(C.recipeAllergens(r, state, idx)); return `<tr><td>${esc(r.name)}</td>${C.ALLERGENS.map(([k]) => `<td style="text-align:center">${al.has(k) ? '●' : ''}</td>`).join('')}</tr>`; }).join('')}
    </tbody></table></div>`;
}
function allergenChart() {
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Allergen chart</h3><button class="btn icon" value="cancel" aria-label="Close">✕</button></div>
    <div class="db"><div class="table-wrap">${allergenChartHTML()}</div></div>
    <div class="df"><button class="btn" value="cancel">Close</button><button class="btn primary" type="button" id="ac-print">Print</button></div></form>`;
  $('#ac-print', dlg).addEventListener('click', () => { const html = allergenChartHTML(); dlg.close(); printHTML(html); });
  dlg.onclose = null;
  dlg.showModal();
}

// ---------- events ----------
view.addEventListener('click', (e) => {
  const t = e.target.closest('button, tr[data-open], th[data-sort], a');
  if (!t) return;
  if (t.matches('th[data-sort]')) { const k = t.dataset.sort; ui.sort = { key: k, dir: ui.sort.key === k ? -ui.sort.dir : (k === 'name' || k === 'category' ? 1 : -1) }; render(); return; }
  if (t.matches('tr[data-open]')) { go('recipes', { recipeId: t.dataset.open }); return; }
  if (t.dataset.pick) { ui.recipeId = t.dataset.pick; history.replaceState(null, '', `#recipes/${ui.recipeId}`); render(); return; }
  if (t.dataset.copyOrder) { const gr = C.orderGuide(state, orderOpts()).groups[+t.dataset.copyOrder]; const txt = gr && orderText(gr); if (txt) copyOrShow(txt, 'Order', `Order for ${gr.supplier} copied`); return; }
  if (t.dataset.editIng) { ingDialog(t.dataset.editIng); return; }
  if (t.dataset.switchIng) {
    const i = state.ingredients.find(x => x.id === t.dataset.switchIng); if (!i) return;
    Object.assign(i, C.switchToQuote(i, t.dataset.switchQ, today()));
    commit(); toast(`${i.name} now from ${i.supplier || 'the new supplier'}. Undo to go back.`); return;
  }
  if (t.dataset.exRm != null) { const c0 = curEvent(); if (c0) { c0.extras = c0.extras || []; c0.extras.splice(+t.dataset.exRm, 1); commit(); } return; }
  if (t.dataset.evRm != null) { const c0 = curEvent(); if (c0) { c0.items.splice(+t.dataset.evRm, 1); commit(); } return; }
  if (t.dataset.delWaste) { state.waste = (state.waste || []).filter(w => w.id !== t.dataset.delWaste); commit(); toast('Entry deleted. Undo brings it back.'); return; }
  if (t.dataset.delCount) { state.counts = (state.counts || []).filter(c => c.id !== t.dataset.delCount); commit(); return; }
  if (t.dataset.delLine != null) { const r = cur(); r.lines.splice(+t.dataset.delLine, 1); commit(); return; }
  const act = t.dataset.act;
  if (!act) return;
  const r = cur();
  switch (act) {
    case 'new-menu': newRecipe('menu'); break;
    case 'new-prep': newRecipe('prep'); break;
    case 'add-line': {
      const last = r.lines[r.lines.length - 1];
      const first = state.ingredients[0];
      r.lines.push({ type: 'ing', ref: '', qty: 1, unit: last ? last.unit : defaultUnitFor(first) });
      commit(); later(() => view.querySelector(`[data-k="l-ref-${r.lines.length - 1}"]`)?.focus());
      break;
    }
    case 'new-ing-inline': ingDialog(null, (ing) => { r.lines.push({ type: 'ing', ref: ing.id, qty: 1, unit: defaultUnitFor(ing) }); commit(); }); break;
    case 'dup-recipe': { const copy = JSON.parse(JSON.stringify(r)); copy.id = uid('r'); copy.name = r.name + ' (copy)'; if (copy.kind === 'menu') copy.sold = 0; state.recipes.push(copy); save(); go('recipes', { recipeId: copy.id }); break; }
    case 'del-recipe': {
      const users = state.recipes.filter(x => (x.lines || []).some(l => l.type === 'recipe' && l.ref === r.id));
      if (!confirmInline(users.length ? `"${r.name}" is used in ${users.map(u => u.name).join(', ')}. Delete it anyway?` : `Delete "${r.name}"?`)) return;
      state.recipes = state.recipes.filter(x => x.id !== r.id); ui.recipeId = null; commit(); toast('Recipe deleted'); break;
    }
    case 'use-suggested': { const m = C.menuItemMetrics(r, state); r.price = Math.round(m.suggestedPrice * 100) / 100; commit(); toast('Price updated'); break; }
    case 'new-ing': ingDialog(null); break;
    case 'import-prices': importPrices(); break;
    case 'paste-prices': pasteDialog('Paste a price list', (t) => importPrices(t)); break;
    case 'paste-recipes': pasteDialog('Paste recipes', (t) => importRecipes(t)); break;
    case 'paste-sales': pasteDialog('Paste units sold', (t) => importSales(t)); break;
    case 'import-recipes': importRecipes(); break;
    case 'import-sales': importSales(); break;
    case 'recipe-template': download('plate-cost-recipe-template.csv', C.toCSV([['Recipe', 'Type', 'Category', 'Price', 'Portions', 'Yield unit', 'Ingredient', 'Qty', 'Unit'],
      ['Grilled cheese', 'menu', 'Mains', '9.50', '1', '', 'Sourdough bread', '2', 'ea'], ['Grilled cheese', 'menu', 'Mains', '9.50', '1', '', 'Cheddar', '2', 'oz'], ['Grilled cheese', 'menu', 'Mains', '9.50', '1', '', 'Garlic butter', '1', 'tbsp'],
      ['Garlic butter', 'prep', 'Sauces', '', '1', 'lb', 'Butter', '1', 'lb'], ['Garlic butter', 'prep', 'Sauces', '', '1', 'lb', 'Garlic', '1', 'oz']]), 'text/csv'); break;
    case 'export-report': exportReport(); break;
    case 'export-ings': exportIngs(); break;
    case 'print-book': {
      const list = [...state.recipes].sort((a, b) => (a.kind === 'prep' ? 0 : 1) - (b.kind === 'prep' ? 0 : 1) || a.name.localeCompare(b.name));
      if (!list.length) { toast('No recipes yet'); break; }
      printHTML(list.map(r => `<div style="break-after:page">${recipeCardHTML(r, 1)}</div>`).join(''));
      break;
    }
    case 'export-recipes': download(`recipes-${today()}.csv`, C.toCSV(C.recipesToCSVRows(state)), 'text/csv'); break;
    case 'order-csv': {
      const g = C.orderGuide(state, orderOpts());
      const rows = [['Supplier', 'Ingredient', 'SKU', 'Pack size', 'Pack unit', 'Need (packs)', 'On hand (packs)', 'Order (packs)', 'Pack price', 'Cost']];
      for (const gr of g.groups) for (const r of gr.rows) rows.push([gr.supplier, r.ing.name, r.ing.sku || '', r.ing.packQty, C.UNITS[r.ing.packUnit]?.label || r.ing.packUnit, Math.round(r.need * 100) / 100, r.have, r.order, r.ing.packPrice, Math.round(r.cost * 100) / 100]);
      download(`order-guide-${today()}.csv`, C.toCSV(rows), 'text/csv'); break;
    }
    case 'more-waste': ui.wasteLimit = (ui.wasteLimit || 30) + 100; render(); break;
    case 'ev-new': { const e = { id: uid('ev'), name: 'New event', date: '', guests: 25, targetPct: state.settings.targetPct || 30, items: [] }; state.events = [...(state.events || []), e]; ui.eventId = e.id; commit(); break; }
    case 'ev-copy': { const c0 = curEvent(); if (!c0) break; const e = { ...JSON.parse(JSON.stringify(c0)), id: uid('ev'), name: (c0.name || 'Event') + ' (copy)' }; state.events.push(e); ui.eventId = e.id; commit(); break; }
    case 'ev-del': { const c0 = curEvent(); if (!c0) break; state.events = state.events.filter(e => e.id !== c0.id); ui.eventId = null; commit(); toast('Event deleted. Undo brings it back.'); break; }
    case 'ev-x-add': { const c0 = curEvent(); if (!c0) break; c0.extras = c0.extras || []; c0.extras.push({ label: '', amount: 0 }); commit(); setTimeout(() => view.querySelector(`[data-k="exi-l-${c0.extras.length - 1}"]`)?.focus(), 0); break; }
    case 'ev-quote': printQuote(); break;
    case 'ev-quote-copy': { const ev = curEvent(); if (!ev) break; copyOrShow(C.quoteText(state, ev, (v) => money(v)), 'Client quote', 'Quote copied. Paste it into an email.'); break; }
    case 'ev-add': { const c0 = curEvent(); if (!c0) break; const used = new Set(c0.items.map(i => i.ref)); const d = state.recipes.find(r => r.kind === 'menu' && !used.has(r.id)) || state.recipes.find(r => r.kind === 'menu'); if (!d) { toast('Add a dish to the menu first'); break; } c0.items.push({ ref: d.id, perGuest: 1 }); commit(); break; }
    case 'ev-print': printEvent(); break;
    case 'apply-suggested': {
      const ms = C.menuMetrics(state).filter(i => i.price > 0 && i.foodCostPct > i.target && i.suggestedPrice > i.price);
      for (const m of ms) { const r = state.recipes.find(x => x.id === m.id); if (r) r.price = m.suggestedPrice; }
      commit(); toast(`${ms.length} price${ms.length === 1 ? '' : 's'} raised. Undo puts them back.`); break;
    }
    case 'order-clear': state.onHand = {}; commit(); toast('On hand cleared'); break;
    case 'prep-clear': state.prepOnHand = {}; commit(); toast('Cleared'); break;
    case 'prep-print': printPrep(); break;
    case 'order-print': {
      const o = orderOpts(); const g = C.orderGuide(state, o);
      printHTML(`<div class="sheet"><h1>Order sheet</h1><p>${esc(today())} · enough for ${n2(o.days)} days plus ${n2(o.safetyPct)}%</p>${orderTables({ groups: g.groups.map(gr => ({ ...gr, rows: gr.rows.filter(r => r.order > 0) })).filter(gr => gr.rows.length) }, false) || '<p>Nothing to order.</p>'}<p><b>Total ${money(g.total)}</b></p></div>`);
      break;
    }
    case 'export-usage': {
      const u = C.ingredientUsage(state);
      const rows = [['Ingredient', 'Supplier', 'Amount on plates', 'Unit', 'Packs to buy', 'Pack size', 'Cost', 'Share %']];
      for (const r of u.rows) rows.push([r.ing.name, r.ing.supplier || '', +(r.base / (r.dim === 'mass' ? 453.59237 : r.dim === 'vol' ? 3785.411784 : 1)).toFixed(3), r.dim === 'mass' ? 'lb' : r.dim === 'vol' ? 'gal' : 'each', r.packs == null ? '' : r.packs.toFixed(2), `${r.ing.packQty} ${r.ing.packUnit}`, r.cost.toFixed(2), (r.share * 100).toFixed(1)]);
      download(`usage-${today()}.csv`, C.toCSV(rows), 'text/csv'); break;
    }
    case 'print': window.print(); break;
    case 'backup': download(`plate-cost-backup-${today()}.json`, JSON.stringify(state, null, 1), 'application/json'); break;
    case 'restore': restore(); break;
    case 'load-sample':
      if ((state.recipes.length || state.ingredients.length || (state.counts || []).length || (state.events || []).length) && !confirmInline('Replace your current menu, counts and quotes with the sample? Download a backup first if you want to keep it.')) return;
      state = C.normalizeState(sampleState()); state.settings.sampleCountsSeen = true; ui.recipeId = null; commit(); toast('Sample menu loaded'); break;
    case 'clear':
      if (!confirmInline('Delete every ingredient and recipe, and the inventory counts, waste log and catering quotes that use them? Your settings stay. This cannot be undone unless you have a backup.')) return;
      state = C.normalizeState({ settings: state.settings, ingredients: [], recipes: [] }); ui.recipeId = null; commit(); toast('Started an empty menu'); break;
    case 'apply-impact': applyImpact(); break;
    case 'recipe-card': recipeCard(r); break;
    case 'allergen-chart': allergenChart(); break;
  }
});
view.addEventListener('submit', (e) => {
  const wf = e.target.closest('form[data-form="waste"]');
  if (wf) {
    e.preventDefault();
    const f = new FormData(wf);
    const qty = C.parseNumber(f.get('qty'));
    if (!(qty > 0)) { toast('Amount not understood'); return; }
    const [type, ...rest] = String(f.get('ref')).split(':');
    const entry = { id: uid('w'), date: f.get('date'), type: type === 'rec' ? 'recipe' : 'ing', ref: rest.join(':'), qty, unit: f.get('unit'), reason: f.get('reason'), note: String(f.get('note') || '').trim() };
    try { C.wasteCost(entry, state); } catch (err) { toast(err.message); return; }
    state.waste = [...(state.waste || []), entry];
    commit(); toast('Waste logged'); return;
  }
  const form = e.target.closest('form[data-form="count"]'); if (!form) return;
  e.preventDefault();
  const f = new FormData(form);
  const v = (k) => { const x = C.parseNumber(f.get(k)); return Number.isNaN(x) ? 0 : x; };
  const me = C.menuEngineering(C.menuMetrics(state));
  state.counts = state.counts || [];
  state.counts.push({ id: uid('k'), start: f.get('start'), end: f.get('end'), opening: v('opening'), purchases: v('purchases'), closing: v('closing'), sales: v('sales'), ...(v('labor') > 0 ? { labor: v('labor') } : {}), theoreticalPct: me.foodCostPct });
  commit(); toast('Count added');
});
view.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('tr[data-open]')) go('recipes', { recipeId: e.target.dataset.open });
});

function cur() { return state.recipes.find(x => x.id === ui.recipeId); }

view.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.act === 'rsearch') { ui.recipeSearch = t.value; render(); }
  else if (t.dataset.act === 'isearch') { ui.ingSearch = t.value; render(); }
});

view.addEventListener('change', (e) => {
  const t = e.target;
  const numv = () => { const v = C.parseNumber(t.value); return Number.isNaN(v) ? 0 : v; };
  if (t.dataset.act === 'ev-pick') { ui.eventId = t.value; render(); return; }
  if (t.dataset.ev) { const c0 = curEvent(); if (!c0) return; c0[t.dataset.ev] = ['guests', 'targetPct', 'servicePct'].includes(t.dataset.ev) ? Math.max(0, numv()) : t.value; save(); later(render); return; }
  if (t.dataset.exi) { const c0 = curEvent(); const x = c0?.extras?.[+t.dataset.n]; if (!x) return; x[t.dataset.exi] = t.dataset.exi === 'amount' ? Math.max(0, numv()) : t.value; save(); later(render); return; }
  if (t.dataset.evi) { const c0 = curEvent(); const it = c0?.items[+t.dataset.n]; if (!it) return; it[t.dataset.evi] = t.dataset.evi === 'perGuest' ? Math.max(0, numv()) : t.value; save(); later(render); return; }
  if (t.matches('[data-waste-ref]')) { const u = t.selectedOptions[0]?.dataset.unit; const sel = t.form?.querySelector('[name="unit"]'); if (u && sel) sel.value = u; return; }
  if (t.dataset.act === 'menu-cat') { ui.menuCat = t.value; render(); return; }
  if (t.dataset.act === 'eng-cat') { ui.engCat = t.value; render(); return; }
  if (t.dataset.act === 'ing-unused') { ui.ingUnused = t.checked; render(); return; }
  if (t.dataset.act === 'ing-cat') { ui.ingCat = t.value; render(); return; }
  if (t.dataset.rf) {
    const r = cur(); if (!r) return;
    const f = t.dataset.rf;
    r[f] = ['price', 'yieldQty', 'sold', 'gramsPerCup'].includes(f) ? (f === 'sold' ? Math.max(0, Math.round(numv())) : Math.max(0, numv())) : t.value;
    if (f === 'name' && !r.name.trim()) r.name = 'Untitled';
    save(); later(render); return;
  }
  if (t.dataset.lf) {
    const r = cur(); const l = r.lines[+t.dataset.line]; if (!l) return;
    if (t.dataset.lf === 'ref') {
      const [type, ...rest] = t.value.split(':'); const ref = rest.join(':');
      l.type = type === 'rec' ? 'recipe' : 'ing'; l.ref = ref;
      const item = l.type === 'recipe' ? state.recipes.find(x => x.id === ref) : state.ingredients.find(x => x.id === ref);
      // pick a sensible unit if the current one can't be converted
      try { C.costLine(l, state); } catch { l.unit = defaultUnitFor(item); }
    } else if (t.dataset.lf === 'qty') l.qty = numv();
    else l.unit = t.value;
    save(); later(render); return;
  }
  if (t.dataset.ing) {
    const i = state.ingredients.find(x => x.id === t.dataset.ing); if (!i) return;
    const f = t.dataset.if;
    const next = { ...i, [f]: f === 'packUnit' ? t.value : numv() };
    if (f === 'yieldPct' && !(next.yieldPct > 0)) next.yieldPct = 100;
    if (f === 'packPrice' && next.packPrice > 0) delete next.needsPrice;
    recordPriceChange(i, next); Object.assign(i, next);
    save(); later(render); return;
  }
  if (t.dataset.prephave) { const v = numv(); state.prepOnHand = { ...(state.prepOnHand || {}) }; if (v > 0) state.prepOnHand[t.dataset.prephave] = v; else delete state.prepOnHand[t.dataset.prephave]; save(); later(render); return; }
  if (t.dataset.onhand) { const v = numv(); state.onHand = { ...(state.onHand || {}) }; if (v > 0) state.onHand[t.dataset.onhand] = v; else delete state.onHand[t.dataset.onhand]; save(); later(render); return; }
  if (t.dataset.sold) { const r = state.recipes.find(x => x.id === t.dataset.sold); if (r) { r.sold = Math.max(0, Math.round(numv())); save(); later(render); } return; }
  if (t.dataset.sect != null) {
    const v = numv(); const m = { ...(state.settings.sectionTargets || {}) };
    if (v > 0 && v < 100) m[t.dataset.sect] = v; else delete m[t.dataset.sect];
    state.settings.sectionTargets = m; ui.sectOpen = true; save(); later(render); return;
  }
  if (t.dataset.set) {
    const k = t.dataset.set;
    state.settings[k] = ['targetPct', 'priceStep', 'orderDays', 'orderSafety', 'prepDays', 'overPct'].includes(k) ? Math.max(0, numv()) : t.value;
    if (k === 'targetPct' && !(state.settings.targetPct > 0 && state.settings.targetPct < 100)) state.settings.targetPct = 30;
    save(); later(render); return;
  }
  if (t.dataset.im) {
    ui.impact[t.dataset.im] = t.dataset.im === 'value' ? numv() : t.value;
    if (t.dataset.im === 'scope' && t.value === 'category' && !ui.impact.category) ui.impact.category = state.ingredients.find(i => i.category)?.category || '';
    later(render); return;
  }
});

// Save before leaving, in case a debounce is pending.
window.addEventListener('pagehide', flush);

fromHash();
render();
document.getElementById('undo-btn')?.addEventListener('click', undo);
updateUndo();

// Offline support: only on a real https site, never in tests or when opened from a file.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// Press / to jump to the search box on the current tab, as on many sites.
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable], dialog'))) return;
  const box = document.querySelector('#view input[type=search], main input[type=search]');
  if (box) { e.preventDefault(); box.focus(); box.select(); }
});
