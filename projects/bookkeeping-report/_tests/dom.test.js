// Clicks through the Bookkeeping Report in a simulated browser.
// Run: npm install jsdom && node --test projects/bookkeeping-report/_tests/dom.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { jsdom, load } = require('./dom-harness.js');
const APP = path.join(__dirname, '..', 'app');
const fixture = f => ({ name: f, data: fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8') });
const opts = { skip: jsdom ? false : 'jsdom is not installed (npm install jsdom)' };

test('sample data: every tab renders with no errors, and every form control has a label', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  for (const t of ['import', 'txns', 'rules', 'pl', 'cash', 'summary']) {
    const p = await a.tab(t);
    assert.ok(p.textContent.replace(/\s+/g, ' ').length > 200, t);
    assert.deepEqual(a.unlabeled(p), [], t);
  }
  assert.match(a.d.querySelector('#summary').textContent, /Harbor Bean/);
  assert.deepEqual(a.errors, []);
});

test('import a bank file and a PayPal file: fees split out, pending rows left out', opts, async () => {
  const a = load(APP); await a.ready;
  await a.pickFiles(a.d.querySelector('#fileInput'), [fixture('chase.csv'), fixture('paypal.csv')]);
  const list = a.d.querySelector('#fileList').textContent.replace(/\s+/g, ' ');
  assert.match(list, /PayPal activity CSV/);
  assert.match(list, /2 of them fees split out/);
  assert.match(list, /2 pending, failed or other-currency payments left out/);
  await a.tab('pl');
  assert.match(a.d.querySelector('#plTable').textContent, /Merchant & payment fees/);
  assert.deepEqual(a.errors, []);
});

test('a bank "Excel" download that is really an HTML table is read; a real old .xls gets a clear message', opts, async () => {
  const a = load(APP); await a.ready;
  const html = '<html><body><table><tr><th>Date</th><th>Description</th><th>Amount</th></tr><tr><td>12/01/2026</td><td>HOME DEPOT</td><td>-50.00</td></tr><tr><td>12/02/2026</td><td>CLIENT PAYMENT</td><td>900.00</td></tr></table></body></html>';
  await a.pickFiles(a.d.querySelector('#fileInput'), [{ name: 'statement.xls', data: html }]);
  assert.match(a.d.querySelector('#fileList').textContent, /2 transactions|2 rows|statement/);
  await a.pickFiles(a.d.querySelector('#fileInput'), [{ name: 'old.xls', data: Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]) }]);
  assert.match(a.d.querySelector('#toast').textContent, /older Excel file/);
  assert.deepEqual(a.errors, []);
});

test('changing a category, then Undo puts it back', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  await a.tab('txns');
  const sel = a.d.querySelector('#txTable select[data-cat]'), id = sel.dataset.cat, before = sel.value;
  assert.ok(a.d.querySelector('#btnUndo').disabled);
  await a.change(sel, 'Travel');
  assert.equal(a.d.querySelector(`#txTable select[data-cat="${id}"]`).value, 'Travel');
  a.d.querySelector('#btnUndo').click(); await a.sleep();
  assert.equal(a.d.querySelector(`#txTable select[data-cat="${id}"]`).value, before);
  assert.ok(a.d.querySelector('#btnUndo').disabled);
  assert.deepEqual(a.errors, []);
});

test('a rule limited to an amount range sorts only those payments', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  await a.tab('rules');
  a.d.querySelector('#btnAddRule').click(); await a.sleep();
  a.d.querySelector('#rValue').value = 'gusto';
  await a.change(a.d.querySelector('#rMin'), '4000');
  assert.match(a.d.querySelector('#rPreview').textContent, /Matches 24 transactions/);
  a.d.querySelector('#rCat').value = 'Payroll taxes';
  const ev = new a.w.Event('submit', { cancelable: true }); ev.submitter = a.d.querySelector('#ruleForm button[value=ok]');
  a.d.querySelector('#ruleForm').dispatchEvent(ev); await a.sleep();
  assert.match(a.d.querySelector('#rulesTable').textContent, /amount \$4,000 or more/);
  assert.deepEqual(a.errors, []);
});

test('Excel export is a real workbook with the expected sheets', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  await a.tab('summary');
  a.d.querySelector('#btnExportXL').click(); await a.sleep();
  const bytes = await a.blobBytes(a.downloads[a.downloads.length - 1]);
  assert.equal(bytes.slice(0, 2).toString(), 'PK');
  const text = bytes.toString('latin1');
  for (const s of ['Profit and loss', 'Cash flow', 'Transactions', 'Recurring charges']) assert.ok(text.includes(s), s);
  assert.deepEqual(a.errors, []);
});

test('bank upload CSV puts a split transaction back together, even when a filter shows only one part', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  const d = a.d;
  await a.tab('txns');
  const unc = d.querySelector('#fUncat'); unc.checked = true; unc.dispatchEvent(new a.w.Event('input')); await a.sleep();
  d.querySelector('[data-split]').click();
  const dlg = d.querySelector('#splitDialog');
  const total = d.querySelector('#splitHead').textContent.match(/-\$([\d,.]+)/)[1].replace(/,/g, '');
  const amt = dlg.querySelector('input[data-f=amount]'); amt.value = '-50'; amt.dispatchEvent(new a.w.Event('input'));
  const ev = new a.w.Event('submit', { cancelable: true }); ev.submitter = dlg.querySelector('button[value=ok]'); d.querySelector('#splitForm').dispatchEvent(ev); await a.sleep();
  unc.checked = false; unc.dispatchEvent(new a.w.Event('input'));
  const desc = d.querySelector('#splitHead').textContent.split(' · ')[1];
  await a.change(d.querySelector('#fSearch'), desc);
  const acct = [...d.querySelectorAll('#txTable tbody tr')].find(r => r.textContent.includes('part 1 of 2')).textContent.match(/Business \w+/)[0];
  await a.change(d.querySelector('#fAcct'), acct);
  await a.change(d.querySelector('#fCat'), 'Office supplies');
  let csv = ''; const C = a.w.SBCommon, orig = C.download; C.download = (n, data) => { csv = String(data); };
  d.querySelector('#btnExportBank').click(); C.download = orig;
  const line = csv.split(/\r?\n/).find(l => l.includes(desc)) || '';
  assert.ok(line.endsWith('-' + Number(total).toFixed(2)), line + ' should carry the whole ' + total);
  assert.deepEqual(a.errors.filter(e => !/navigation/.test(e)), []);
});

test('every button and link on every tab can be pressed with no script errors, with and without data', opts, async () => {
  for (const hash of ['#sample', '']) {
    const a = load(APP, hash); await a.ready;
    const skip = /clear|delete|remove|×|restore|back up/i;
    for (const tab of [...a.d.querySelectorAll('.tabs [role=tab]')]) {
      await a.tab(tab.dataset.tab);
      const panel = a.d.querySelector('#tab-' + tab.dataset.tab);
      const btns = [...panel.querySelectorAll('button, a[href="#"]')].filter(b => !skip.test(`${b.textContent} ${b.id} ${b.getAttribute('aria-label') || ''}`) && !b.closest('[hidden]'));
      for (const b of btns.slice(0, 60)) {
        b.click(); await a.sleep(2);
        for (const dl of a.d.querySelectorAll('dialog')) dl.open = false;
        if (panel.hidden) await a.tab(tab.dataset.tab);
      }
    }
    assert.deepEqual(a.errors.filter(e => !/navigation/.test(String(e))), [], hash || 'empty');
  }
});
