// Reads scans and photos. The text recognition (Tesseract, about 7 MB) is loaded from this site the first time a scan
// is opened and runs in this browser tab; the picture is never sent anywhere.
import { ocrItems } from './core.js';
const V = new URL('../../business-tools/vendor/tesseract/', import.meta.url).href;
let worker = null;
async function reader() {
  if (worker) return worker;
  const T = (await import(V + 'tesseract.esm.min.js')).default;
  worker = await T.createWorker('eng', 1, { workerPath: V + 'worker.min.js', corePath: V + 'tesseract-core-simd-lstm.wasm.js', langPath: V, gzip: true, workerBlobURL: false });
  await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  return worker;
}
// One picture of a page -> the words on it, as if the page were 612 points wide like a printed letter
export async function readPicture(canvas) {
  const w = await reader(), { data } = await w.recognize(canvas, {}, { text: false, tsv: true }), k = canvas.width / 612;
  return { width: 612, height: canvas.height / k, items: ocrItems(data.tsv, k) };
}

