// Loads the app's index.html in jsdom with its scripts inlined, so tests can click through it like a browser.
// Needs jsdom (npm install jsdom); tests skip themselves without it.
const fs = require('fs'), path = require('path');
let jsdom = null;
try { jsdom = require('jsdom'); } catch (e) { /* not installed */ }

function load(appDir, hash) {
  const { JSDOM, VirtualConsole } = jsdom;
  const html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  // downloads click a link to a blob; jsdom can't navigate there, and that's fine
  vc.on('jsdomError', e => { if (!/Not implemented: navigation/.test(e.message)) errors.push(e.stack || e.message); });
  vc.on('error', e => errors.push(String(e)));
  const inlined = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => `<script>${fs.readFileSync(path.join(appDir, src.split('?')[0]), 'utf8')}<\/script>`);
  const downloads = [];
  const dom = new JSDOM(inlined, {
    runScripts: 'dangerously', url: 'https://example.test/app/' + (hash || ''), pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      w.HTMLDialogElement.prototype.close = function () { this.open = false; };
      w.confirm = () => true; w.prompt = () => 'A note'; w.print = () => {}; w.scrollTo = () => {};
      w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.require = require;
      w.Element.prototype.scrollIntoView = function () {};
      w.URL.createObjectURL = b => { downloads.push(b); return 'blob:x'; }; w.URL.revokeObjectURL = () => {};
    }
  });
  const w = dom.window, d = w.document;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms == null ? 20 : ms));
  const tab = async name => { d.querySelector(`[role=tab][data-tab="${name}"]`).click(); await sleep(); return d.querySelector('#tab-' + name); };
  const pickFiles = async (input, files) => {
    Object.defineProperty(input, 'files', { value: files.map(f => new w.File([f.data], f.name)), configurable: true });
    input.dispatchEvent(new w.Event('change', { bubbles: true }));
    await sleep(400);
  };
  const change = async (el, value) => { el.value = value; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(); };
  const blobBytes = b => new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(Buffer.from(fr.result)); fr.readAsArrayBuffer(b); });
  // form controls a person can see but a screen reader couldn't name
  const unlabeled = root => [...root.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(el => {
    if (el.closest('[hidden]')) return false;
    if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title) return false;
    if (el.closest('label')) return false;
    if (el.id && root.ownerDocument.querySelector(`label[for="${el.id}"]`)) return false;
    return true;
  }).map(el => el.outerHTML.slice(0, 120));
  return { w, d, errors, downloads, sleep, tab, pickFiles, change, blobBytes, unlabeled, ready: sleep(300) };
}
module.exports = { jsdom, load };
