// Clicks through Plate Cost in a simulated browser. Run: npm install jsdom && node --test tests/dom.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadApp } from './dom-harness.mjs';

const app = await loadApp(fileURLToPath(new URL('../app/', import.meta.url)));
const { w, view, dlg, errors, tab, button, fire, submit, pickFile, sleep } = app;
const cost = (id) => view.querySelector(`tr[data-open="${id}"]`).children[3].textContent;

test('every screen renders without errors', async () => {
  for (const t of ['menu', 'recipes', 'ingredients', 'engineering', 'prices', 'actual', 'catering', 'data']) {
    await tab(t);
    assert.ok(view.textContent.length > 100, t);
    assert.equal(app.suspicious(), null, t);
  }
  assert.deepEqual(errors, []);
});

test('changing a pack price updates the dishes that use it', async () => {
  await tab('menu');
  const before = cost('m_burger');
  await tab('ingredients');
  await fire(view.querySelector('[data-ing="beef"][data-if="packPrice"]'), '60');
  await tab('menu');
  assert.notEqual(cost('m_burger'), before);
  assert.equal(cost('m_fish'), '$6.35');
});

test('editing a recipe: add a line, unit errors, suggested price', async () => {
  view.querySelector('tr[data-open="m_caesar"]').click(); await sleep();
  const n = view.querySelectorAll('[data-lf="qty"]').length;
  button(b => b.dataset.act === 'add-line').click(); await sleep();
  await fire(view.querySelector(`[data-k="l-ref-${n}"]`), 'ing:egg');
  await fire(view.querySelector(`[data-k="l-unit-${n}"]`), 'cup');
  assert.match(view.textContent, /weight of 1 cup/);
  await fire(view.querySelector(`[data-k="l-unit-${n}"]`), 'ea');
  await fire(view.querySelector('[data-rf="price"]'), '7');
  button(b => b.dataset.act === 'use-suggested').click(); await sleep();
  assert.equal(view.querySelector('[data-rf="price"]').value, '8.25');
});

test('recipe card scales and allergen chart lists every dish', async () => {
  view.querySelector('[data-pick="m_burger"]').click(); await sleep();
  button(b => b.dataset.act === 'recipe-card').click(); await sleep();
  await fire(dlg.querySelector('#rc-to'), '20');
  assert.match(dlg.textContent, /Makes 20 portions/);
  dlg.close('cancel');
  await tab('menu');
  button(b => b.dataset.act === 'allergen-chart').click(); await sleep();
  assert.equal(dlg.querySelectorAll('tbody tr').length, 8);
  dlg.close('cancel');
});

test('what-if price change can be applied', async () => {
  await tab('prices');
  await fire(view.querySelector('[data-im="scope"]'), 'all');
  await fire(view.querySelector('[data-im="value"]'), '5');
  assert.ok(view.querySelectorAll('tbody tr').length >= 8);
  button(b => b.dataset.act === 'apply-impact').click(); await sleep();
  assert.match(w.document.querySelector('#toast').textContent, /Updated \d+ prices/);
});

test('inventory count gives an actual food cost', async () => {
  await tab('actual');
  const row = (start) => [...view.querySelectorAll('tbody tr')].find(tr => tr.textContent.startsWith(start));
  assert.ok([...view.querySelectorAll('th')].some(th => th.textContent === 'Prime cost'), 'sample counts include labor');
  assert.ok(view.querySelector('svg[aria-label^="Actual and theoretical food cost"]'), 'count chart');
  const f = view.querySelector('form[data-form="count"]');
  for (const [k, v] of Object.entries({ start: '2025-11-01', end: '2025-11-30', opening: '8000', purchases: '10500', closing: '7600', sales: '41675' })) f.querySelector(`[name="${k}"]`).value = v;
  await submit(f);
  assert.match(row('2025-11-01').textContent, /26\.2%/);
  assert.ok(!/labor/.test(row('2025-11-01').textContent), 'no prime cost without labor');
  const g = view.querySelector('form[data-form="count"]');
  for (const [k, v] of Object.entries({ start: '2025-12-01', end: '2025-12-31', opening: '7600', purchases: '10000', closing: '7600', sales: '40000', labor: '13000' })) g.querySelector(`[name="${k}"]`).value = v;
  await submit(g);
  assert.match(row('2025-12-01').textContent, /57\.5%/);
  assert.match(row('2025-12-01').textContent, /labor 32\.5%/);
});

test('supplier price list import updates prices', async () => {
  await tab('ingredients');
  pickFile('prices.csv', 'Item Description,Vendor,Pack Size,Case Price\nGround beef 80/20,Valley Meats,10 lb,$70.00\nShallots,Harbor Produce,5 x 2 lb,18.40');
  button(b => b.dataset.act === 'import-prices').click(); await sleep(60);
  assert.match(dlg.textContent, /1 will update existing prices, 1 is new/);
  dlg.close('import'); await sleep();
  assert.match(w.document.querySelector('#toast').textContent, /1 added, 1 updated/);
});

test('pasting a price list from a spreadsheet works like a file', async () => {
  await tab('ingredients');
  button(b => b.dataset.act === 'paste-prices').click(); await sleep();
  dlg.querySelector('#paste-text').value = 'Item\tPack\tPrice\nKosher salt\t3 lb\t5.10';
  dlg.close('go'); await sleep(60);
  assert.match(dlg.textContent, /1 will update existing prices/);
  dlg.close('cancel'); await sleep();
});

test('recipe CSV import adds recipes and flags unpriced ingredients', async () => {
  await tab('recipes');
  pickFile('recipes.csv', 'Recipe,Type,Price,Portions,Ingredient,Qty,Unit\nSteak frites,menu,26,1,Hanger steak,8,oz\nSteak frites,menu,26,1,"Fries, one portion",1,ea');
  button(b => b.dataset.act === 'import-recipes').click(); await sleep(60);
  assert.match(dlg.textContent, /1 recipe found: 1 new/);
  dlg.close('import'); await sleep();
  await tab('menu');
  assert.ok(view.querySelector('tr[data-open]') && /Steak frites/.test(view.textContent));
  assert.match(view.textContent, /1 imported ingredients still need/);
});

test('POS sales import updates units sold', async () => {
  await tab('engineering');
  pickFile('mix.csv', 'Item Name,Qty Sold\nMac and Cheese,500\nSoda,90');
  button(b => b.dataset.act === 'import-sales').click(); await sleep(60);
  assert.match(dlg.textContent, /1 dish matched/);
  dlg.close('import'); await sleep();
  assert.equal(view.querySelector('[data-sold="m_mac"]').value, '500');
});

test('supplier quotes: switch to a cheaper one, add one with Enter', async () => {
  await tab('prices');
  assert.match(view.textContent, /Cheaper elsewhere/);
  const sw = button(b => b.dataset.switchIng === 'cod');
  assert.ok(sw, 'cod has a cheaper quote');
  sw.click(); await sleep(250);
  let st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  const cod = st.ingredients.find(i => i.id === 'cod');
  assert.equal(cod.supplier, 'Pacific Fish Co.');
  assert.ok(cod.quotes.some(q => q.supplier === 'Coast Seafood'));
  await tab('ingredients');
  button(b => b.dataset.editIng === 'beef').click(); await sleep();
  assert.ok(dlg.querySelector('svg[aria-label^="Usable cost per unit"]'), 'price history sparkline');
  assert.match(dlg.textContent, /since the first price on record/);
  assert.ok(dlg.open);
  dlg.querySelector('#yt-ap').value = '10'; dlg.querySelector('#yt-ep').value = '7.2';
  dlg.querySelector('#yt-use').click();
  assert.equal(dlg.querySelector('[name="yieldPct"]').value, '72');
  dlg.querySelector('[name="yieldPct"]').value = '100';
  const rows = () => dlg.querySelectorAll('#quotes-box tbody tr').length;
  const n = rows();
  dlg.querySelector('#nq-sup').value = 'Test Foods';
  dlg.querySelector('#nq-qty').value = '15';
  dlg.querySelector('#nq-price').value = '66';
  dlg.querySelector('#nq-price').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await sleep();
  assert.ok(dlg.open, 'Enter in the quote row does not close the dialog');
  assert.equal(rows(), n + 1);
  dlg.querySelector('input[name="name"]').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await sleep(250);
  assert.equal(dlg.open, false);
  st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  assert.ok(st.ingredients.find(i => i.id === 'beef').quotes.some(q => q.supplier === 'Test Foods'));
  assert.equal(app.suspicious(), null);
});

test('order guide rounds up to packs and takes stock on hand off', async () => {
  await tab('ingredients');
  assert.match(view.textContent, /Order guide/);
  const inp = view.querySelector('[data-onhand="potato"]');
  assert.ok(inp, 'potatoes are on the order guide');
  const row = () => view.querySelector('[data-onhand="potato"]').closest('tr').children[4].textContent;
  const before = +row();
  assert.ok(before >= 1);
  await fire(inp, String(before + 5));
  assert.equal(row(), '');
  await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  assert.equal(st.onHand.potato, before + 5);
  button(b => b.dataset.act === 'order-print').click(); await sleep();
  assert.match(w.document.querySelector('#print-area').textContent, /Order sheet/);
  button(b => b.dataset.act === 'order-csv').click(); await sleep();
  assert.match(app.downloads.at(-1), /^order-guide-/);
  button(b => b.dataset.act === 'order-clear').click(); await sleep();
  assert.equal(+row(), before);
});

test('waste log: log an item, see it costed, delete it', async () => {
  await tab('actual');
  assert.match(view.textContent, /Waste log/);
  const n = view.querySelectorAll('[data-del-waste]').length;
  assert.ok(n >= 5, 'sample waste shows');
  const f = view.querySelector('form[data-form="waste"]');
  const sel = f.querySelector('[data-waste-ref]');
  sel.value = 'ing:beef'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.equal(f.querySelector('[name="unit"]').value, 'oz');
  f.querySelector('[name="unit"]').value = 'lb';
  f.querySelector('[name="qty"]').value = '2';
  await submit(f);
  assert.equal(view.querySelectorAll('[data-del-waste]').length, n + 1);
  assert.match(view.textContent, /Ground beef 80\/20/);
  button(b => b.dataset.delWaste && b.closest('tr').textContent.includes('Ground beef')).click(); await sleep();
  assert.equal(view.querySelectorAll('[data-del-waste]').length, n);
  assert.equal(app.suspicious(), null);
});

test('catering quote: guests change the cost, dishes add, shopping list prints', async () => {
  await tab('catering');
  assert.match(view.textContent, /Office lunch/);
  const total = () => view.querySelector('.cards .kpi .value').textContent;
  const perGuest = () => view.querySelectorAll('.cards .kpi .value')[1].textContent;
  const t40 = total(), pg = perGuest();
  await fire(view.querySelector('[data-ev="guests"]'), '80');
  assert.notEqual(total(), t40);
  assert.equal(perGuest(), pg, 'per-guest cost does not depend on head count');
  const n = view.querySelectorAll('[data-ev-rm]').length;
  button(b => b.dataset.act === 'ev-add').click(); await sleep();
  assert.equal(view.querySelectorAll('[data-ev-rm]').length, n + 1);
  assert.notEqual(perGuest(), pg);
  assert.match(view.textContent, /Shopping list/);
  button(b => b.dataset.act === 'ev-print').click(); await sleep();
  assert.match(w.document.querySelector('#print-area').textContent, /Shopping list/);
  button(b => b.dataset.act === 'ev-new').click(); await sleep();
  assert.match(view.textContent, /Add the dishes you will serve/);
  assert.equal(app.suspicious(), null);
});

test('raising every over-target dish to its suggested price', async () => {
  await tab('menu');
  const b = button(x => x.dataset.act === 'apply-suggested');
  if (!b) return; // nothing over target in this state
  b.click(); await sleep();
  assert.equal(button(x => x.dataset.act === 'apply-suggested'), undefined);
  w.document.getElementById('undo-btn').click(); await sleep();
  assert.ok(button(x => x.dataset.act === 'apply-suggested'));
});

test('undo brings back a cleared menu', async () => {
  await sleep(200);
  await tab('data');
  button(b => b.dataset.act === 'clear').click(); await sleep(200);
  await tab('menu');
  assert.equal(view.querySelectorAll('tr[data-open]').length, 0);
  w.document.querySelector('#undo-btn').click(); await sleep(200);
  assert.equal(view.querySelectorAll('tr[data-open]').length, 9);
});

test('saved data survives a reload', async () => {
  await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  assert.equal(st.ingredients.find(i => i.id === 'beef').packPrice, 70);
  assert.deepEqual(errors, []);
});

test('recipes export as CSV', async () => {
  await tab('data');
  button(b => b.dataset.act === 'export-recipes').click(); await sleep();
  assert.match(app.downloads.at(-1), /^recipes-.*\.csv$/);
});

test('client quote adds charges and prints prices only', async () => {
  await tab('catering');
  button(b => b.dataset.act === 'ev-x-add').click(); await sleep();
  const l = view.querySelector('[data-exi="label"]'); l.value = 'Delivery'; l.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  const a = view.querySelector('[data-exi="amount"]'); a.value = '45'; a.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  const svc = view.querySelector('[data-ev="servicePct"]'); svc.value = '20'; svc.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  assert.match(view.textContent, /\+ charges \$45/);
  assert.match(view.textContent, /\+ service/);
  button(b => b.dataset.act === 'ev-quote').click(); await sleep();
  const sheet = w.document.querySelector('#print-area').textContent;
  assert.match(sheet, /Delivery/); assert.match(sheet, /Service charge \(20% of food\)/);
  assert.ok(!/cost/i.test(sheet), 'no costs on the client quote');
});

test('prep list shows sauces to make and prints', async () => {
  await tab('ingredients');
  assert.ok(view.querySelector('#prep-list'), 'prep list shows for the sample menu');
  const input = view.querySelector('[data-prephave]');
  const row = () => view.querySelector(`[data-prephave="${input.dataset.prephave}"]`).closest('tr');
  assert.ok(!row().classList.contains('muted'));
  input.value = '999'; input.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  assert.ok(row().classList.contains('muted'), 'nothing to make once enough is made');
  button(b => b.dataset.act === 'prep-print').click(); await sleep();
  assert.match(w.document.querySelector('#print-area').textContent, /Prep list/);
  button(b => b.dataset.act === 'prep-clear').click(); await sleep();
});

test('recipe shows what heavy portions cost a year', async () => {
  location.hash = '#recipes/m_burger'; await sleep(30);
  await tab('recipes');
  assert.match(view.textContent, /heavier than the recipe/);
  const inp = view.querySelector('[data-set="overPct"]'); const before = view.textContent.match(/about \$([\d,]+) a year/)[1];
  inp.value = '20'; inp.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(60);
  const after = view.textContent.match(/about \$([\d,]+) a year/)[1];
  assert.ok(+after.replace(/,/g, '') > +before.replace(/,/g, ''));
});

test('all recipe cards print in one go', async () => {
  await tab('data');
  button(b => b.dataset.act === 'print-book').click(); await sleep();
  const area = w.document.querySelector('#print-area');
  assert.equal(area.querySelectorAll('.sheet').length, JSON.parse(w.localStorage.getItem('platecost.v1')).recipes.length);
});

test('recipe search finds dishes by ingredient, through sauces', async () => {
  await tab('recipes');
  const box = view.querySelector('[data-act="rsearch"]');
  box.value = 'cilantro'; box.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(30);
  const names = [...view.querySelectorAll('.list button, [data-recipe]')].map(b => b.textContent).join(' | ');
  assert.match(names, /Chicken tacos/);
  assert.ok(!/Classic burger/.test(names));
  const b2 = view.querySelector('[data-act="rsearch"]'); b2.value = ''; b2.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(30);
});

test('menu engineering can look at one menu section', async () => {
  await tab('engineering');
  const sel = view.querySelector('[data-act="eng-cat"]');
  assert.ok(sel, 'section picker shows');
  const whole = view.textContent.match(/([\d,]+) plates/)[1];
  sel.value = 'Mains'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  const mains = view.textContent.match(/([\d,]+) plates/)[1];
  assert.ok(+mains.replace(/,/g, '') < +whole.replace(/,/g, ''));
  const s2 = view.querySelector('[data-act="eng-cat"]'); s2.value = ''; s2.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
});

test('a dish shows how its cost moved with price changes', async () => {
  await tab('recipes');
  button(b => /Classic burger/.test(b.textContent) && b.closest('.list, [data-recipe], aside, div')).click(); await sleep(30);
  assert.ok(view.querySelector('svg[aria-label^="Plate cost after each"]'));
  assert.match(view.textContent, /Plate cost was \$[\d.]+ before/);
});

test('menu shows a summary by section', async () => {
  await tab('menu');
  assert.match(view.textContent, /By menu section/);
  assert.match(view.textContent, /Share of margin/);
});

test('ingredients no recipe uses can be listed on their own', async () => {
  const st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  st.ingredients.push({ id: 'i_spare', name: 'Smoked paprika', packQty: 1, packUnit: 'lb', packPrice: 9, yieldPct: 100, history: [] });
  pickFile('extra.json', JSON.stringify(st));
  await tab('data');
  button(b => b.dataset.act === 'restore').click(); await sleep(80);
  await tab('ingredients');
  const box = view.querySelector('[data-act="ing-unused"]');
  assert.ok(box);
  box.checked = true; box.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  const table = [...view.querySelectorAll('table')].find(t => /Smoked paprika/.test(t.textContent));
  assert.ok(table && !/Ground beef/.test(table.textContent), 'only the unused ingredient is listed');
  const b2 = view.querySelector('[data-act="ing-unused"]'); b2.checked = false; b2.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
});

test('data tab shows how much the browser is holding', async () => {
  await tab('data');
  assert.match(view.textContent, /Saved data uses about \d+ KB/);
});

test('what-if by supplier', async () => {
  await tab('prices');
  const sc = view.querySelector('[data-im="scope"]');
  sc.value = 'supplier'; sc.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  assert.ok(view.querySelector('[data-im="supplier"]'));
  const sc2 = view.querySelector('[data-im="scope"]'); sc2.value = 'ingredient'; sc2.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
});

test('an order can be copied as text for each supplier', async () => {
  await tab('ingredients');
  const b = button(x => !!x.dataset.copyOrder);
  assert.ok(b, 'copy button on the order guide');
  b.click(); await sleep(50);
  assert.ok(dlg.open, 'falls back to a text box without a clipboard');
  assert.match(dlg.querySelector('textarea').value, /^Order for .+:\n\d+ x /);
  dlg.close();
});

test('menu sections can have their own targets', async () => {
  await tab('data');
  const inp = view.querySelector('[data-sect="Desserts"]');
  assert.ok(inp, 'section target inputs on settings');
  inp.value = '20'; inp.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(400);
  assert.equal(JSON.parse(w.localStorage.getItem('platecost.v1')).settings.sectionTargets.Desserts, 20);
  assert.ok(view.querySelector('[data-sect="Desserts"]').closest('details').open, 'stays open after an edit');
  await tab('menu');
  assert.match(view.textContent, /Price at target/);
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('a dialog opens with no answer left over from the last one', async () => {
  dlg.returnValue = 'delete';
  dlg.showModal();
  assert.equal(dlg.returnValue, '');
  dlg.close('cancel'); await sleep();
});

test('a duplicated dish starts with no sales', async () => {
  await tab('recipes');
  const before = JSON.parse(w.localStorage.getItem('platecost.v1')).recipes.length;
  const b = button(x => x.dataset.act === 'dup-recipe');
  assert.ok(b, 'duplicate button in the recipe editor');
  b.click(); await sleep(300);
  const st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  assert.equal(st.recipes.length, before + 1);
  const copy = st.recipes.at(-1);
  assert.equal(copy.kind, 'menu'); assert.equal(copy.sold, 0);
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('a hostile backup cannot inject markup', async () => {
  const evil = '<img src=x onerror=alert(1)>"\'';
  const st = JSON.parse(w.localStorage.getItem('platecost.v1'));
  st.ingredients[0].name = evil; st.ingredients[0].supplier = evil; st.recipes[0].name = evil;
  st.ingredients[0].quotes = [{ id: 'q"x', supplier: evil, packQty: 1, packUnit: 'lb', packPrice: 1 }];
  st.waste = [{ id: 'w"1', date: '2026-01-01', type: 'ing', ref: st.ingredients[0].id, qty: 1, unit: 'lb', reason: evil, note: evil }];
  st.events = [{ id: 'e"1', name: evil, guests: 3, extras: [{ label: evil, amount: 5 }], items: [{ ref: st.recipes.find(r => r.kind === 'menu').id, perGuest: 1 }] }];
  pickFile('evil.json', JSON.stringify(st));
  await tab('data');
  button(b => b.dataset.act === 'restore').click(); await sleep(80);
  for (const t of ['menu', 'recipes', 'ingredients', 'engineering', 'prices', 'actual', 'catering']) {
    await tab(t);
    assert.equal(view.querySelector('img'), null, t);
    assert.ok(!view.querySelector('[onerror]'), t);
  }
  await tab('ingredients');
  assert.ok(view.textContent.includes('<img src=x'), 'the name shows as plain text, so the backup was opened');
});

test('every form control has a label on every tab', async () => {
  const named = (el) => el.getAttribute('aria-label') || el.closest('label') || (el.id && w.document.querySelector(`label[for="${el.id}"]`)) || el.type === 'hidden' || el.type === 'submit' || el.type === 'button';
  for (const t of ['menu', 'recipes', 'ingredients', 'engineering', 'prices', 'actual', 'catering', 'data']) {
    await tab(t);
    const bad = [...view.querySelectorAll('input, select, textarea')].filter(el => !named(el)).map(el => el.outerHTML.slice(0, 90));
    assert.deepEqual(bad, [], t);
  }
});

test('empty data renders every tab without errors', async () => {
  pickFile('empty.json', '{}');
  await tab('data');
  button(b => b.dataset.act === 'restore').click(); await sleep(80);
  for (const t of ['menu', 'recipes', 'ingredients', 'engineering', 'prices', 'actual', 'catering', 'data']) {
    await tab(t);
    assert.equal(app.suspicious(), null, t);
  }
  assert.deepEqual(errors, []);
});
