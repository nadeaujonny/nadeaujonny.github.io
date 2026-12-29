// Clicks through Freelance Ledger in a simulated browser. Run: npm install jsdom && node --test tests/dom.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadApp } from './dom-harness.mjs';

const app = await loadApp(fileURLToPath(new URL('../app/', import.meta.url)));
const { w, view, dlg, errors, tab, button, fire, submit, pickFile, sleep } = app;
const toast = () => w.document.querySelector('#toast').textContent;

test('every screen and period renders without errors', async () => {
  for (const t of ['dashboard', 'time', 'invoices', 'payments', 'expenses', 'clients', 'taxes', 'data']) {
    await tab(t);
    assert.ok(view.textContent.length > 100, t);
    assert.equal(app.suspicious(), null, t);
  }
  await tab('dashboard');
  for (const p of ['month', 'quarter', '12m', 'lastyear', 'all', 'ytd']) { await fire(view.querySelector('[data-set="period"]'), p); assert.equal(app.suspicious(), null, p); }
  assert.deepEqual(errors, []);
});

test('log time, invoice it, get paid', async () => {
  await tab('time');
  const f = view.querySelector('form[data-form="time"]');
  f.querySelector('[name="clientId"]').value = 'c_rivera';
  f.querySelector('[name="hours"]').value = '1:45';
  await submit(f);
  assert.match(view.querySelector('tbody tr').textContent, /1\.75/);
  await tab('invoices');
  button(b => b.dataset.invoiceClient === 'c_rivera').click(); await sleep();
  assert.ok(dlg.open);
  dlg.close('save'); await sleep();
  assert.ok(!button(b => b.dataset.invoiceClient === 'c_rivera'), 'no unbilled time left');
  button(b => b.dataset.payInv).click(); await sleep();
  dlg.close('save'); await sleep();
  assert.match(toast(), /is paid/);
});

test('timer starts, persists and saves an entry', async () => {
  await tab('time');
  await submit(view.querySelector('form[data-form="timer"]'));
  assert.match(view.textContent, /Timer running/);
  button(b => b.dataset.act === 'timer-stop').click(); await sleep();
  assert.match(toast(), /Saved/);
});

test('overdue invoice reminder text', async () => {
  await tab('dashboard');
  button(b => b.dataset.remind).click(); await sleep();
  assert.match(dlg.querySelector('#rem-text').value, /friendly reminder that invoice INV-\d+/);
  dlg.close('cancel');
});

test('clients with records cannot be deleted, and the rate planner reacts', async () => {
  await tab('clients');
  button(b => b.dataset.editClient === 'c_rivera').click(); await sleep();
  dlg.close('delete'); await sleep();
  assert.match(toast(), /Archive it instead/);
  const before = view.querySelector('.summary .s').textContent;
  await fire(view.querySelector('[data-plan="hoursPerWeek"]'), '30');
  assert.notEqual(view.querySelector('.summary .s').textContent, before);
});

test('client statement prints with a balance', async () => {
  await tab('clients');
  button(b => b.dataset.statement === 'c_bakery').click(); await sleep();
  assert.match(w.document.querySelector('#print-area').textContent, /Statement[\s\S]*Lakeside Bakery[\s\S]*Balance due/);
});

test('tax modes and year summary', async () => {
  await tab('taxes');
  await fire(view.querySelector('[data-set="taxMode"]'), 'us');
  assert.match(view.textContent, /self-employment/);
  button(b => b.dataset.act === 'summary-csv').click(); await sleep();
  assert.ok(app.downloads.some(d => /income-summary-\d{4}\.csv/.test(d)));
});

test('CSV time import skips duplicates and bad rows', async () => {
  await tab('time');
  pickFile('clockify.csv', 'Project,Client,Description,Billable,Start Date,Duration (decimal)\nSite,New Co,Kickoff,Yes,12/20/2026,2\nSite,New Co,Kickoff,Yes,12/20/2026,2\nSite,X,Bad,Yes,never,1');
  button(b => b.dataset.act === 'import-time').click(); await sleep(60);
  assert.match(dlg.querySelector('#imp-prev').textContent, /2 new rows to add/);
  dlg.close('import'); await sleep();
  assert.match(toast(), /Imported 2 rows/);
  // The same file again adds nothing.
  pickFile('clockify.csv', 'Project,Client,Description,Billable,Start Date,Duration (decimal)\nSite,New Co,Kickoff,Yes,12/20/2026,2\nSite,New Co,Kickoff,Yes,12/20/2026,2');
  button(b => b.dataset.act === 'import-time').click(); await sleep(60);
  assert.match(dlg.querySelector('#imp-prev').textContent, /0 new rows to add, 2 duplicates skipped/);
  dlg.close('cancel'); await sleep();
  assert.deepEqual(errors, []);
});

test('logging miles adds a mileage expense at the chosen rate', async () => {
  await tab('expenses');
  const f = view.querySelector('form[data-form="miles"]');
  f.querySelector('[name="miles"]').value = '12.5';
  f.querySelector('[name="rate"]').value = '0.5';
  await submit(f);
  assert.match(view.querySelector('tbody tr').textContent, /Mileage12\.5 mi\$6\.25/);
  assert.equal(view.querySelector('form[data-form="miles"] [name="rate"]').value, '0.5');
});

test('undo brings back a deleted payment', async () => {
  await sleep(200);
  await tab('payments');
  const count = () => +view.textContent.match(/(\d+) payments ·/)[1];
  const n = count();
  button(b => b.dataset.editPay).click(); await sleep();
  dlg.close('delete'); await sleep(200);
  assert.equal(count(), n - 1);
  w.document.querySelector('#undo-btn').click(); await sleep(200);
  assert.equal(count(), n);
});

test('week view shows a timesheet and steps between weeks', async () => {
  await tab('time');
  button(b => b.dataset.act === 'time-view' && b.dataset.v === 'week').click(); await sleep(20);
  const t = view.querySelector('table.week');
  assert.ok(t, 'week table shown');
  assert.equal(t.querySelectorAll('thead th').length, 10);
  const label = view.textContent.match(/Week of ([^‹›]+?)›/)?.[1];
  button(b => b.dataset.act === 'week-step' && b.dataset.n === '-7').click(); await sleep(20);
  assert.notEqual(view.textContent.match(/Week of ([^‹›]+?)›/)?.[1], label);
  assert.ok(button(b => b.dataset.act === 'week-today'));
  button(b => b.dataset.act === 'week-csv').click(); await sleep();
  assert.match(app.downloads.at(-1), /^timesheet-/);
  button(b => b.dataset.act === 'week-today').click(); await sleep(20);
  button(b => b.dataset.act === 'time-view' && b.dataset.v === 'list').click(); await sleep(20);
  assert.equal(view.querySelector('table.week'), null);
});

test('a monthly retainer is offered once and invoiced in one click', async () => {
  await tab('invoices');
  assert.match(view.textContent, /Retainers to invoice/);
  assert.match(view.textContent, /Website hosting and upkeep/);
  const before = JSON.parse(w.localStorage.getItem('freelanceledger.v1')).invoices.length;
  button(b => b.dataset.retainer?.startsWith('c_bakery|')).click(); await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  assert.equal(st.invoices.length, before + 1);
  assert.equal(st.invoices.at(-1).items[0].rate, 150);
  assert.doesNotMatch(view.textContent, /Retainers to invoice/);
  await tab('clients');
  button(b => b.dataset.editClient === 'c_rivera').click(); await sleep();
  assert.ok(dlg.open);
  dlg.querySelector('[name="retainerAmount"]').value = '240';
  dlg.querySelector('[name="name"]').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await sleep(250);
  assert.equal(dlg.open, false, 'Enter saves the client');
  const c = JSON.parse(w.localStorage.getItem('freelanceledger.v1')).clients.find(x => x.id === 'c_rivera');
  assert.equal(c.retainerAmount, 240);
  await tab('invoices');
  assert.match(view.textContent, /Rivera family/);
  assert.match(view.textContent, /Retainers to invoice/);
});

test('prepaid packages: dashboard balance, a new package, renewal note', async () => {
  await tab('dashboard');
  assert.match(view.textContent, /Prepaid hours left/);
  const left = () => +view.textContent.match(/Chen family[^]*?([\d.]+) h left/)?.[1];
  const before = left();
  assert.ok(Number.isFinite(before));
  await tab('payments');
  const f = view.querySelector('form[data-form="pay"]');
  f.querySelector('[name="clientId"]').value = 'c_chen';
  f.querySelector('[name="amount"]').value = '650';
  f.querySelector('[name="packageHours"]').value = '10';
  await submit(f);
  assert.match(view.textContent, /10 h package/);
  await tab('dashboard');
  assert.equal(left(), before + 10);
  await tab('time');
  assert.match(view.textContent, /Prepaid/);
  assert.doesNotMatch(view.textContent.match(/Ready to invoice[^]*/)?.[0] || '', /Chen family/);
  w.document.querySelector('[data-renew]')?.click();
});

test('invoice cover note opens with the invoice details', async () => {
  await tab('invoices');
  button(b => b.dataset.noteInv).click(); await sleep();
  assert.ok(dlg.open);
  assert.match(dlg.querySelector('#rem-text').value, /Attached is invoice INV-/);
  dlg.close('cancel');
});

test('pasting time rows from a spreadsheet', async () => {
  await tab('time');
  button(b => b.dataset.act === 'paste-time').click(); await sleep();
  dlg.querySelector('#paste-text').value = 'Date\tClient\tHours\tDescription\n2026-03-02\tRivera family\t1:15\tPasted session';
  dlg.close('go'); await sleep(60);
  assert.match(dlg.textContent, /Pasted rows/);
  assert.match(dlg.querySelector('#imp-prev').textContent, /1 new row to add/);
  dlg.close('cancel'); await sleep();
});

test('copy last week adds the same sessions to this week, once', async () => {
  await tab('time');
  button(b => b.dataset.act === 'time-view' && b.dataset.v === 'week').click(); await sleep();
  const before = JSON.parse(w.localStorage.getItem('freelanceledger.v1')).time.length;
  button(b => b.dataset.act === 'week-step' && b.dataset.n === '7').click(); await sleep();
  button(b => b.dataset.act === 'week-copy').click(); await sleep(250);
  const after = JSON.parse(w.localStorage.getItem('freelanceledger.v1')).time.length;
  assert.ok(after > before, 'entries were added');
  assert.match(w.document.querySelector('#toast').textContent, /Copied \d+ (entry|entries) from last week/);
  button(b => b.dataset.act === 'week-copy').click(); await sleep(250);
  assert.match(w.document.querySelector('#toast').textContent, /Nothing new to copy/);
  button(b => b.dataset.act === 'week-today').click(); await sleep();
  button(b => b.dataset.act === 'time-view' && b.dataset.v === 'list').click(); await sleep();
});

test('session log for a client prints and downloads', async () => {
  await tab('clients');
  button(b => !!b.dataset.sessions).click(); await sleep();
  assert.match(dlg.textContent, /Sessions for/);
  dlg.querySelector('[name=from]').value = '2000-01-01';
  dlg.querySelector('[name=from]').dispatchEvent(new w.Event('change'));
  assert.match(dlg.querySelector('#sess-prev').textContent, /\d+ sessions?, [\d.,]+ hours/);
  dlg.close('csv'); await sleep();
  assert.match(app.downloads.at(-1), /^sessions-.*\.csv$/);
  button(b => !!b.dataset.sessions).click(); await sleep();
  dlg.close('print'); await sleep();
  assert.match(w.document.querySelector('#print-area').textContent, /Sessions/);
  assert.ok(!/\$/.test(w.document.querySelector('#print-area table').textContent), 'no amounts on the session log');
});

test('dashboard compares income with the same dates last year when there was any', async () => {
  await tab('dashboard');
  const sel = view.querySelector('select[data-set="period"]') || [...view.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === '12m'));
  const had = sel.value;
  sel.value = 'month'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(400);
  const txt = view.querySelector('.cards').textContent;
  assert.match(txt, /vs same dates last year/, 'sample data covers last December');
  const s1 = view.querySelector('select[data-set="period"]');
  s1.value = 'ytd'; s1.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(400);
  assert.ok(!/vs same dates last year/.test(view.querySelector('.cards').textContent), 'records do not cover all of last year');
  const sel2 = view.querySelector('select[data-set="period"]');
  sel2.value = 'all'; sel2.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(400);
  assert.ok(!/vs same dates last year/.test(view.querySelector('.cards').textContent));
  const s2 = [...view.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === '12m'));
  s2.value = had; s2.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(400);
});

test('a late fee can be added from the reminder, once', async () => {
  await tab('dashboard');
  button(b => !!b.dataset.remind).click(); await sleep();
  const before = dlg.querySelector('#rem-text').value;
  dlg.querySelector('#fee-add').click(); await sleep(30);
  assert.match(w.document.querySelector('#toast').textContent, /late fee/);
  assert.ok(dlg.open, 'the reminder opens again with the new balance');
  assert.notEqual(dlg.querySelector('#rem-text').value, before);
  assert.match(dlg.textContent, /already on this invoice/);
  dlg.close('cancel'); await sleep();
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('time entries can carry a project', async () => {
  await tab('time');
  const f = view.querySelector('form[data-form="time"]');
  f.querySelector('[name=hours]').value = '1'; f.querySelector('[name=project]').value = 'Spring newsletter'; f.querySelector('[name=note]').value = 'Layout';
  await submit(f);
  assert.match(view.querySelector('tbody').textContent, /Spring newsletter/);
  assert.ok([...view.querySelectorAll('#proj-list option')].some(o => o.value === 'Spring newsletter'));
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('a monthly expense offers the missing months', async () => {
  await tab('expenses');
  const f = view.querySelector('form[data-form="exp"]');
  const d = new Date(); d.setMonth(d.getMonth() - 3); d.setDate(1);
  f.querySelector('[name=date]').value = d.toISOString().slice(0, 10);
  f.querySelector('[name=category]').value = 'Software'; f.querySelector('[name=amount]').value = '9'; f.querySelector('[name=note]').value = 'Scheduling app';
  f.querySelector('[name=monthly]').checked = true;
  await submit(f);
  assert.match(view.textContent, /Monthly expenses to log/);
  button(b => b.dataset.act === 'exp-due-all').click(); await sleep();
  assert.match(w.document.querySelector('#toast').textContent, /Added 3 expenses/);
  assert.ok(!/Monthly expenses to log/.test(view.textContent));
  [...view.querySelectorAll('tbody tr')].find(tr => /Scheduling app/.test(tr.textContent)).querySelector('[data-monthly-off]').click(); await sleep();
  assert.ok(!view.querySelector('[data-monthly-off]') || ![...view.querySelectorAll('tbody tr')].some(tr => /Scheduling app/.test(tr.textContent) && tr.querySelector('[data-monthly-off]')));
});

test('clients show how long they take to pay', async () => {
  await tab('clients');
  assert.match(view.textContent, /pays in \d+ days/);
});

test('time list shows an hours-by-day heat map', async () => {
  await tab('time');
  const svg = view.querySelector('svg[aria-label^="Hours logged each day"]');
  assert.ok(svg);
  assert.ok(svg.querySelectorAll('rect').length > 150);
});

test('time list can be searched by note, project or client', async () => {
  await tab('time');
  const box = view.querySelector('[data-act="tsearch"]');
  box.value = 'molarity'; box.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(30);
  const rows = [...view.querySelectorAll('tbody tr')];
  assert.ok(rows.length > 0 && rows.every(tr => /molarity/i.test(tr.textContent)));
  const b2 = view.querySelector('[data-act="tsearch"]'); b2.value = ''; b2.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(30);
});

test('invoices can be searched by number, client or line', async () => {
  await tab('invoices');
  const box = view.querySelector('[data-act="isearch"]');
  box.value = 'INV-0037'; box.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(30);
  const rows = [...view.querySelectorAll('table tbody tr')].filter(tr => /INV-\d+/.test(tr.textContent));
  assert.ok(rows.length >= 1 && rows.every(tr => /INV-0037/.test(tr.textContent)));
  const b2 = view.querySelector('[data-act="isearch"]'); b2.value = ''; b2.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(30);
});

test('ticking entries invoices just those', async () => {
  await tab('time');
  const boxes = [...view.querySelectorAll('[data-pick]')];
  const first = boxes[0]; const cid = first.closest('tr').children[1].textContent;
  first.checked = true; first.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(30);
  assert.match(view.textContent, /1 entry selected/);
  button(b => b.dataset.act === 'pick-invoice').click(); await sleep(30);
  assert.ok(dlg.open, 'invoice dialog opens');
  assert.match(dlg.textContent, new RegExp(cid.split(' ')[0]));
  dlg.close('cancel'); await sleep();
  assert.ok(!/entry selected/.test(view.textContent));
});

test('data tab shows how much the browser is holding', async () => {
  await tab('data');
  assert.match(view.textContent, /Saved data uses about \d+ KB/);
});

test('an entry can be copied to today', async () => {
  await tab('time');
  const before = JSON.parse(w.localStorage.getItem('freelanceledger.v1')).time.length;
  button(b => !!b.dataset.editTime).click(); await sleep();
  dlg.close('copy'); await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  assert.equal(st.time.length, before + 1);
  const added = st.time.at(-1);
  const d = new Date(); assert.equal(added.date, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  assert.ok(!added.invoiceId);
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('client summary exports as CSV', async () => {
  await tab('data');
  button(b => b.dataset.act === 'exp-cli').click(); await sleep();
  assert.match(app.downloads.at(-1), /^clients-.*\.csv$/);
});

test('dashboard guesses when unpaid invoices will come in', async () => {
  await tab('dashboard');
  const p = view.querySelector('#cash-forecast');
  assert.ok(p, 'forecast line shows with sample invoices');
  assert.match(p.textContent, /in the next 30 days/);
});

test('time left uninvoiced for over a month is flagged', async () => {
  await tab('time');
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  const ub = st.time.filter(e => !e.invoiceId && e.billable !== false && e.clientId);
  const b = button(x => ub.some(e => e.id === x.dataset.editTime));
  assert.ok(b, 'an uninvoiced entry is on screen');
  b.click(); await sleep();
  const d = new Date(Date.now() - 45 * 864e5);
  dlg.querySelector('[name="date"]').value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  dlg.close('save'); await sleep(250);
  await tab('dashboard');
  assert.match(view.textContent, /oldest 4[4-6] days ago/);
  const thru = button(x => x.dataset.invoiceClient != null && !!x.dataset.to);
  assert.ok(thru, 'offers an invoice through the end of last month');
  thru.click(); await sleep();
  assert.ok(dlg.open);
  const n = dlg.querySelectorAll('[data-it][data-f="qty"]').length;
  assert.equal(n, 1, 'only last month\'s entry is on the invoice');
  dlg.close('cancel'); await sleep();
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('clients can be imported from a spreadsheet', async () => {
  await tab('clients');
  const st0 = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  const existing = st0.clients[0].name;
  pickFile('students.csv', `Student,Hourly rate,Email\nMaya Park,55,parent@example.com\n${existing},90,\n,,`);
  button(b => b.dataset.act === 'import-cli').click(); await sleep(60);
  assert.match(dlg.querySelector('#imp-prev').textContent, /1 new row to add, 1 duplicate skipped/);
  dlg.close('import'); await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  const m = st.clients.find(c => c.name === 'Maya Park');
  assert.equal(m.rate, 55); assert.equal(m.details, 'parent@example.com');
  assert.match(view.textContent, /Maya Park/);
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('a new client rate leaves time already logged at the old rate', async () => {
  await tab('clients');
  const st0 = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  const c = st0.clients.find(x => x.rate > 0 && st0.time.some(e => e.clientId === x.id && e.rate == null));
  assert.ok(c, 'a client with time at the client rate');
  const before = st0.time.filter(e => e.clientId === c.id && e.rate == null).length;
  [...view.querySelectorAll('tr')].find(tr => tr.textContent.includes(c.name)).querySelector('button').click(); await sleep();
  assert.ok(dlg.open);
  dlg.querySelector('[name="rate"]').value = String(c.rate + 10);
  dlg.close('save'); await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  assert.equal(st.clients.find(x => x.id === c.id).rate, c.rate + 10);
  const stamped = st.time.filter(e => e.clientId === c.id && e.rate === c.rate).length;
  assert.ok(stamped >= before, 'old entries keep the old rate');
  assert.match(w.document.querySelector('#toast').textContent, /keep the old rate|keeps the old rate/);
  w.document.querySelector('#undo-btn').click(); await sleep();
});

test('a duplicated invoice drops the late fee and retainer mark', async () => {
  const st0 = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  const inv = st0.invoices.filter(i => i.status !== 'void').sort((a, b) => b.issueDate.localeCompare(a.issueDate))[0];
  inv.items.push({ desc: 'Late fee', qty: 1, rate: 15, lateFee: true }); inv.retainerMonth = '2026-01';
  w.localStorage.setItem('freelanceledger.v1', JSON.stringify(st0));
  pickFile('b.json', JSON.stringify(st0));
  await tab('data');
  button(b => b.dataset.act === 'restore').click(); await sleep(300);
  await tab('invoices');
  const b = button(x => x.dataset.editInv === inv.id);
  assert.ok(b, 'invoice on screen');
  b.click(); await sleep();
  dlg.close('duplicate'); await sleep(60);
  assert.ok(dlg.open, 'copy opens');
  assert.ok(![...dlg.querySelectorAll('input')].some(i => i.value === 'Late fee'), 'no late fee line on the copy');
  dlg.close('save'); await sleep(250);
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  const copy = st.invoices.at(-1);
  assert.notEqual(copy.id, inv.id); assert.ok(!copy.retainerMonth); assert.ok(!copy.items.some(i => i.lateFee));
});

test('a dialog opens with no answer left over from the last one', async () => {
  dlg.returnValue = 'delete';
  dlg.showModal();
  assert.equal(dlg.returnValue, '');
  dlg.close('cancel'); await sleep();
});

test('expense import leaves out refunds', async () => {
  await tab('expenses');
  pickFile('card.csv', 'Date,Description,Amount\n12/02/2026,Adobe,-120.00\n12/05/2026,Adobe refund,120.00\n12/09/2026,Paper,-15.50');
  button(b => b.dataset.act === 'import-exp').click(); await sleep(60);
  const prev = dlg.querySelector('#imp-prev').textContent;
  assert.match(prev, /2 new rows to add/);
  assert.match(prev, /refund or deposit/);
  dlg.close('cancel'); await sleep();
});

test('a hostile backup cannot inject markup', async () => {
  const st = JSON.parse(w.localStorage.getItem('freelanceledger.v1'));
  st.clients[0].name = '<img src=x onerror=alert(1)>';
  st.clients[0].color = 'red" onmouseover="alert(1)';
  st.time[0].project = '<img src=x onerror=alert(2)>';
  st.time[0].note = '<img src=x onerror=alert(3)>';
  pickFile('evil.json', JSON.stringify(st));
  await tab('data');
  button(b => b.dataset.act === 'restore').click(); await sleep(80);
  await tab('dashboard');
  assert.equal(view.querySelector('img'), null);
  assert.ok(!view.innerHTML.includes('onmouseover'));
  await tab('clients');
  assert.equal(view.querySelector('img'), null);
  assert.ok(!view.innerHTML.includes('onmouseover'));
  for (const t of ['time', 'invoices', 'payments', 'expenses', 'taxes', 'data']) { await tab(t); assert.equal(view.querySelector('img'), null, t); }
  await tab('time');
  button(b => b.dataset.act === 'time-view' && b.dataset.v === 'week').click(); await sleep();
  assert.equal(view.querySelector('img'), null, 'week view');
  button(b => b.dataset.act === 'time-view' && b.dataset.v === 'list').click(); await sleep();
});

test.after(() => setTimeout(() => process.exit(0), 50));

test('every form control has a label on every tab', async () => {
  const named = (el) => el.getAttribute('aria-label') || el.closest('label') || (el.id && w.document.querySelector(`label[for="${el.id}"]`)) || el.type === 'hidden' || el.type === 'submit' || el.type === 'button';
  for (const t of ['dashboard', 'time', 'invoices', 'payments', 'expenses', 'clients', 'taxes', 'data']) {
    await tab(t);
    const bad = [...view.querySelectorAll('input, select, textarea')].filter(el => !named(el)).map(el => el.outerHTML.slice(0, 90));
    assert.deepEqual(bad, [], t);
  }
});

test('empty data renders every tab without errors', async () => {
  pickFile('empty.json', '{}');
  await tab('data');
  button(b => b.dataset.act === 'restore').click(); await sleep(80);
  for (const t of ['dashboard', 'time', 'invoices', 'payments', 'expenses', 'clients', 'taxes', 'data']) {
    await tab(t);
    assert.equal(app.suspicious(), null, t);
  }
  assert.deepEqual(errors, []);
});
