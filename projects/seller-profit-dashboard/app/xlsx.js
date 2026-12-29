// Reads the first sheet of an Excel .xlsx file into rows of text, with no library.
// An .xlsx file is a zip of XML files; the browser's own DecompressionStream unzips it.
// Dates come out as YYYY-MM-DD and numbers as plain digits, so the CSV code can read them.

export function isXlsx(bytes) {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

async function inflate(data) {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([data]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

// zip directory -> { name: () => Promise<string> }
function readZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('This Excel file looks damaged.');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = {};
  const dec = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files[name] = async () => {
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const raw = bytes.subarray(start, start + size);
      if (method === 0) return dec.decode(raw);
      if (method === 8) return dec.decode(await inflate(raw));
      throw new Error('This Excel file uses a kind of compression the tool can’t read. Save it as CSV instead.');
    };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}="([^"]*)"`)); return m ? unxml(m[1]) : null; };
const textOf = (xml) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => unxml(m[1])).join('');

const DATE_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57]);
function dateStyles(stylesXml) {
  if (!stylesXml) return new Set();
  const custom = {};
  for (const m of stylesXml.matchAll(/<numFmt\b[^>]*>/g)) custom[+attr(m[0], 'numFmtId')] = attr(m[0], 'formatCode') || '';
  const isDateFmt = (id) => DATE_IDS.has(id) || (custom[id] !== undefined && /[dmy]/i.test(custom[id].replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/^[#0.,%]+$/.test(custom[id]));
  const xfs = (stylesXml.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/) || [''])[0];
  const out = new Set();
  [...xfs.matchAll(/<xf\b[^>]*>/g)].forEach((m, i) => { if (isDateFmt(+attr(m[0], 'numFmtId'))) out.add(i); });
  return out;
}
function serialToISO(n) {
  const d = new Date(Math.round((n - 25569) * 86400000)); // Excel's day 0 is 1899-12-30
  return d.toISOString().slice(0, 10);
}
const colIndex = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

export async function readXlsx(bytes) {
  const files = readZip(bytes);
  const get = async (n) => files[n] ? files[n]() : null;
  const wb = await get('xl/workbook.xml');
  if (!wb) throw new Error('This doesn’t look like an Excel workbook.');
  const rels = (await get('xl/_rels/workbook.xml.rels')) || '';
  const relTarget = {};
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) relTarget[attr(m[0], 'Id')] = attr(m[0], 'Target');
  const sheets = [...wb.matchAll(/<sheet\b[^>]*>/g)].map(m => {
    let t = relTarget[attr(m[0], 'r:id')] || '';
    t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    return { name: attr(m[0], 'name'), path: t };
  });
  const shared = [];
  const ss = await get('xl/sharedStrings.xml');
  if (ss) for (const m of ss.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')));
  const dates = dateStyles(await get('xl/styles.xml'));
  for (const sh of sheets) {
    const xml = await get(sh.path);
    if (!xml) continue;
    const rows = [];
    for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const tag = '<c' + cm[1] + '>', body = cm[2] || '';
        const ref = attr(tag, 'r'), t = attr(tag, 't'), s = +(attr(tag, 's') || 0);
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let val = '';
        if (t === 's') val = shared[+v] ?? '';
        else if (t === 'inlineStr') val = textOf(body);
        else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
        else if (v !== undefined) val = t === 'str' || t === 'e' ? unxml(v) : (dates.has(s) && isFinite(+v) ? serialToISO(+v) : String(+v));
        row[ref ? colIndex(ref) : row.length] = val;
      }
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
      if (row.some(x => x !== '')) rows.push(row);
    }
    if (rows.length) return { rows, sheet: sh.name, sheetCount: sheets.length };
  }
  return { rows: [], sheet: null, sheetCount: sheets.length };
}
