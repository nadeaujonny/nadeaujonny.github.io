// Reads a table from a CSV or Excel (.xlsx) file in the browser or in Node. No libraries.
import { parseCsv } from './core.js';

const slug = (h) => String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const unesc = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const texts = (xml) => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => unesc(m[1])).join('');

async function unzip(buf) {
  const v = new DataView(buf), b = new Uint8Array(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('That is not a readable Excel file');
  const files = {}; let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), x = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.subarray(start, start + size);
    files[dec.decode(b.subarray(p + 46, p + 46 + n))] = async () => dec.decode(how === 0 ? data : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    p += 46 + n + x + c;
  }
  return files;
}
/** First sheet of a workbook as rows of text. Dates come back as YYYY-MM-DD. */
export async function readXlsx(buf) {
  const f = await unzip(buf), get = async (n) => f[n] ? f[n]() : '';
  const book = await get('xl/workbook.xml'), rels = await get('xl/_rels/workbook.xml.rels'), styles = await get('xl/styles.xml');
  const id = /<sheet\b[^>]*r:id="([^"]+)"/.exec(book)?.[1], rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => r.includes(`Id="${id}"`));
  const target = /Target="([^"]+)"/.exec(rel ?? '')?.[1] ?? 'worksheets/sheet1.xml', path = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
  const strings = [...(await get('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
  const custom = Object.fromEntries([...styles.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)].map(m => [m[1], unesc(m[2])]));
  const isDate = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? '').matchAll(/<xf\b[^>]*numFmtId="(\d+)"/g)].map(m => (+m[1] >= 14 && +m[1] <= 22) || (custom[m[1]] && /[dy]/i.test(custom[m[1]].replace(/"[^"]*"|\[[^\]]*\]/g, ''))));
  const base = /date1904="(1|true)"/.test(book) ? 24107 : 25569, out = [], sheet = await get(path);
  if (!sheet) throw new Error('No sheet found in that workbook');
  for (const r of sheet.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row = [];
    for (const m of (r[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)/.exec(m[1])?.[1], col = ref ? [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
      const type = /\bt="(\w+)"/.exec(m[1])?.[1], raw = /<v>([\s\S]*?)<\/v>/.exec(m[2] ?? '')?.[1], st = +(/\bs="(\d+)"/.exec(m[1])?.[1] ?? 0);
      let v = type === 's' ? strings[+raw] : type === 'inlineStr' ? texts(m[2] ?? '') : raw == null ? '' : unesc(raw);
      if ((!type || type === 'n') && raw != null && isDate[st]) v = new Date(Math.round((+raw - base) * 864e5)).toISOString().slice(0, 10);
      else if ((!type || type === 'n') && raw != null) v = String(+(+raw).toPrecision(15));
      while (row.length < col) row.push(''); row[col] = v;
    }
    if (row.some(x => String(x).trim())) out.push(row);
  }
  return out;
}
/** Any supported file as { head, rows }. keepNames leaves the column names as written. */
export async function readTable(file, keepNames = false) {
  if (/\.xls$/i.test(file.name)) throw new Error('Old .xls files are not supported. Save it as .xlsx or CSV first');
  if (!/\.xlsx$/i.test(file.name)) return parseCsv(await file.text());
  const [h = [], ...body] = await readXlsx(await file.arrayBuffer()), head = h.map(x => keepNames ? String(x).trim() : slug(x));
  return { head, rows: body.map(r => Object.fromEntries(head.map((k, i) => [k, String(r[i] ?? '').trim()]))) };
}
