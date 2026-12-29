// Loads a tool's index.html and app.js into jsdom so its screens can be clicked through in Node.
// Needs: npm install jsdom
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function loadApp(appDir) {
  const html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8').replace(/<script[^>]*src="app.js"[^>]*><\/script>/, '');
  const dom = new JSDOM(html, { url: 'https://example.test/app/', pretendToBeVisual: true });
  const w = dom.window;
  const errors = [];
  w.addEventListener('error', e => errors.push(e.message));
  for (const k of ['window', 'document', 'localStorage', 'history', 'location', 'navigator', 'HTMLElement', 'Node', 'FormData', 'Event']) {
    try { Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch {}
  }
  globalThis.Blob = w.Blob;
  globalThis.CSS = w.CSS = { escape: (s) => String(s).replace(/["\\]/g, '\\$&') };
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function (v) { this.returnValue = v ?? this.returnValue; this.open = false; this.dispatchEvent(new w.Event('close')); };
  globalThis.confirm = w.confirm = () => true;
  // jsdom has no <form method="dialog">: a submit button there closes the dialog with its value, as browsers do.
  w.document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    const f = b?.closest('form[method="dialog"]');
    if (!b || !f || (b.getAttribute('type') || 'submit') !== 'submit') return;
    e.preventDefault();
    if (!b.hasAttribute('formnovalidate') && !f.checkValidity()) return;
    b.closest('dialog')?.close(b.value);
  }, true);
  globalThis.scrollTo = w.scrollTo = () => {};
  w.print = () => {};
  URL.createObjectURL = w.URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = w.URL.revokeObjectURL = () => {};
  const downloads = [];
  w.HTMLAnchorElement.prototype.click = function () { downloads.push(this.download); };
  w.HTMLElement.prototype.focus = function () {};
  w.File.prototype.text = function () { return new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(this); }); };
  await import(pathToFileURL(path.join(appDir, 'app.js')).href + '?t=' + Date.now());
  const view = w.document.querySelector('#view');
  const sleep = (ms = 15) => new Promise(r => setTimeout(r, ms));
  const tab = async (t) => { w.document.querySelector(`nav.tabs button[data-tab="${t}"]`).click(); await sleep(); };
  const button = (pred) => [...view.querySelectorAll('button')].find(pred);
  const fire = async (el, value, type = 'change') => { el.value = value; el.dispatchEvent(new w.Event(type, { bubbles: true })); await sleep(); };
  const submit = async (form) => { form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await sleep(); };
  const pickFile = (name, text) => {
    const fp = w.document.querySelector('#filepick');
    Object.defineProperty(fp, 'files', { value: [new w.File([text], name, { type: 'text/csv' })], configurable: true });
    fp.click = () => fp.onchange();
  };
  const suspicious = () => (view.innerHTML.replace(/value="[^"]*"/g, '').match(/.{30}(undefined|NaN|\[object).{30}/) || [null])[0];
  return { w, view, dlg: w.document.querySelector('#dlg'), errors, downloads, sleep, tab, button, fire, submit, pickFile, suspicious };
}
