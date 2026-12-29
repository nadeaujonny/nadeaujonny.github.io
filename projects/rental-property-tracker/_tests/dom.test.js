// Clicks through the Rental Property Tracker in a simulated browser.
// Run: npm install jsdom && node --test projects/rental-property-tracker/_tests/dom.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { jsdom, load } = require('./dom-harness.js');
const APP = path.join(__dirname, '..', 'app');
const opts = { skip: jsdom ? false : 'jsdom is not installed (npm install jsdom)' };
const bank = () => ({ name: 'bank.csv', data: fs.readFileSync(path.join(APP, 'samples', 'sample-rental-bank.csv'), 'utf8') });

test('sample data: every tab renders with no errors, and every form control has a label', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  for (const t of ['dash', 'roll', 'ledger', 'setup', 'statement', 'yearend']) {
    const p = await a.tab(t);
    assert.ok(p.textContent.replace(/\s+/g, ' ').length > 200, t);
    assert.deepEqual(a.unlabeled(p), [], t);
  }
  assert.match(a.d.querySelector('#yearend').textContent, /Rents received/);
  assert.deepEqual(a.errors, []);
});

test('the dashboard shows the 12-month estimate when today falls in the year shown', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  await a.tab('dash');
  const card = a.d.querySelector('#forecastCard');
  if (+a.d.querySelector('#year').value !== new Date().getFullYear()) return; // the sample year isn't this year
  assert.equal(card.hidden, false);
  assert.match(card.textContent, /If every lease renews/);
});

test('importing the same bank file twice adds nothing the second time', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  for (const expectAdded of [true, false]) {
    await a.pickFiles(a.d.querySelector('#importFile'), [bank()]);
    const dlg = a.d.querySelector('#importDlg');
    assert.ok(dlg.open);
    const ok = a.d.querySelector('#impOk');
    if (expectAdded) {
      assert.ok(!ok.disabled);
      const ev = new a.w.Event('submit', { cancelable: true }); ev.submitter = ok;
      a.d.querySelector('#importForm').dispatchEvent(ev); await a.sleep();
      assert.match(a.d.querySelector('#toast').textContent, /Added \d+ entries/);
    } else { assert.match(a.d.querySelector('#impInfo').textContent, /look already recorded/); assert.ok(ok.disabled); dlg.close(); }
  }
  assert.deepEqual(a.errors, []);
});

test('deleting an entry, then Undo brings it back', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  await a.tab('ledger');
  const count = () => a.d.querySelector('#ledgerSummary').textContent.match(/^(\d+) entries/)[1];
  const n = count();
  a.d.querySelector('#ledgerTable [data-del]').click(); await a.sleep();
  assert.equal(+count(), n - 1);
  a.d.querySelector('#btnUndo').click(); await a.sleep();
  assert.equal(count(), n);
  assert.deepEqual(a.errors, []);
});

test('Excel year-end export is a real workbook with the expected sheets', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  await a.tab('yearend');
  a.d.querySelector('#btnExportYEX').click(); await a.sleep();
  const bytes = await a.blobBytes(a.downloads[a.downloads.length - 1]);
  assert.equal(bytes.slice(0, 2).toString(), 'PK');
  const text = bytes.toString('latin1');
  for (const s of ['By unit', 'Rent by month', 'Entries']) assert.ok(text.includes(s), s);
  assert.deepEqual(a.errors, []);
});

test('bank files with separate Debit Amount and Credit Amount columns read both sides', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  const csv = 'Posting Date,Description,Debit Amount,Credit Amount,Balance\n12/02/2026,HOME DEPOT,212.40,,4787.60\n12/03/2026,ACME PROPERTY INSURANCE REFUND,,80.00,4867.60\n';
  await a.pickFiles(a.d.querySelector('#importFile'), [{ name: 'two-sided.csv', data: csv }]);
  const rows = [...a.d.querySelectorAll('#impTable tbody tr')].map(r => r.cells[2].textContent + ' ' + r.cells[3].textContent);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /212\.40/); assert.match(rows[0], /-|−|\(/);
  assert.doesNotMatch(rows[1], /-|−|\(/);
  a.d.querySelector('#importDlg').close();
  await a.pickFiles(a.d.querySelector('#importFile'), [{ name: 'notes.csv', data: 'Note,Value\nhello,1\n' }]);
  assert.match(a.d.querySelector('#toast').textContent, /date column/);
  assert.deepEqual(a.errors, []);
});

test('one bank account for two properties: a tenant of the other property is matched there', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  const csv = 'Date,Description,Amount\n11/03/2026,ZELLE FROM KOWALSKI,1795.00\n11/04/2026,HOME DEPOT,-50.00\n';
  a.d.querySelector('#importDlg').open = false;
  await a.pickFiles(a.d.querySelector('#importFile'), [{ name: 'shared.csv', data: csv }]);
  const prop = a.d.querySelector('#impProp').selectedOptions[0].textContent;
  const row = a.d.querySelector('#impTable tbody tr');
  const unit = row.querySelector('select[data-k=unitId]').selectedOptions[0].textContent;
  assert.match(unit, /Oak Court Fourplex · #2/);
  assert.match(prop, /Maple Street Duplex/);
  assert.deepEqual(a.errors, []);
});

test('a bank "Excel" download that is really tab-separated text is read', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  const tsv = 'Date\tDescription\tAmount\n12/02/2026\tHOME DEPOT\t-50.00\n';
  await a.pickFiles(a.d.querySelector('#importFile'), [{ name: 'bank.xls', data: tsv }]);
  const rows = [...a.d.querySelectorAll('#impTable tbody tr')];
  assert.equal(rows.length, 1);
  assert.match(rows[0].textContent, /HOME DEPOT/);
  assert.deepEqual(a.errors, []);
});

test('mortgage payments in a bank file are left unticked so they can be split', opts, async () => {
  const a = load(APP, '#sample'); await a.ready;
  const csv = 'Date,Description,Amount\n12/01/2026,ROCKET MORTGAGE PMT,-2400.00\n12/02/2026,HOME DEPOT,-50.00\n';
  await a.pickFiles(a.d.querySelector('#importFile'), [{ name: 'mort.csv', data: csv }]);
  const rows = [...a.d.querySelectorAll('#impTable tbody tr')];
  assert.equal(rows.length, 2);
  assert.equal(rows[0].querySelector('input[type=checkbox]').checked, false);
  assert.match(rows[0].textContent, /interest and principal/);
  assert.equal(rows[1].querySelector('input[type=checkbox]').checked, true);
  assert.deepEqual(a.unlabeled(a.d.querySelector('#importDlg')), []);
  assert.deepEqual(a.errors, []);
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
