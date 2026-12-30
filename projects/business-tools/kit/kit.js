// Shared by the newer small business tools: reading files, dates and money, writing Excel, small page helpers.
// The first half has no page code, so the tests run it in Node.
import { isXlsx, readXlsx } from './xlsx-read.js';

// ---------- CSV ----------
export function detectDelimiter(text) {
  const line = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 12);
  let best = ',', top = 0;
  for (const d of [',', ';', '\t', '|']) {
    const counts = line.map(l => { let n = 0, q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === d && !q) n++; } return n; });
    const score = counts.filter(n => n > 0).length * 2 + Math.max(0, ...counts);
    if (counts.some(n => n) && score > top) { top = score; best = d; }
  }
  return best;
}
export function parseCSV(text, delim) {
  text = text.replace(/^\ufeff/, ''); const d = delim || detectDelimiter(text);
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell.trim() === '') { q = true; cell = ''; }
    else if (c === d) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell.trim()); cell = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell.trim()); if (row.some(x => x !== '')) rows.push(row);
  return rows;
}
// A cell that starts with = + - @ can run as a formula when the CSV is opened in Excel; real numbers are left alone.
const guard = (s) => /^[=+\-@\t\r]/.test(s) && !/^-?[\d.,]+$/.test(s) ? "'" + s : s;
export function toCSV(rows) {
  return rows.map(r => r.map(v => { const s = typeof v === 'number' ? String(v) : guard(String(v ?? '')); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n') + '\r\n';
}

// ---------- numbers and dates ----------
export const cents = (n) => Math.round((n + Number.EPSILON * Math.sign(n || 1)) * 100);
export const round2 = (n) => cents(n) / 100;
export const total = (list) => list.reduce((s, n) => s + cents(n), 0) / 100;
export function money(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v ?? '').trim(); if (!s) return null;
  let neg = /^\(.*\)$/.test(s) || /-\s*$/.test(s) || /^[^\d]*-/.test(s) || /\bDR$/i.test(s);
  s = s.replace(/[^\d.,]/g, ''); if (!/\d/.test(s)) return null;
  const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (c > p) s = /,\d{3}$/.test(s) && (p < 0 || s.indexOf(',') !== c) || (p < 0 && /^\d{1,3}(,\d{3})+$/.test(s)) ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s); return isFinite(n) ? (neg ? -n : n) : null;
}
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n) => String(n).padStart(2, '0');
const mk = (y, m, d) => { y = +y; if (y < 100) y += y < 70 ? 2000 : 1900; const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === +d && y > 1950 && y < 2100 ? `${y}-${pad(m)}-${pad(d)}` : null; };
export function date(v, dayFirst = false) {
  const s = String(v ?? '').trim(); let r;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return mk(r[1], +r[2], +r[3]);
  if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/))) return dayFirst ? mk(r[3], +r[2], +r[1]) || mk(r[3], +r[1], +r[2]) : mk(r[3], +r[1], +r[2]) || mk(r[3], +r[2], +r[1]);
  if ((r = s.match(/^([A-Za-z]{3,9})\.?[-\s]+(\d{1,2})(?:st|nd|rd|th)?,?[-\s]+(\d{4}|\d{2})\b/))) { const m = MON.indexOf(r[1].slice(0, 3).toLowerCase()); return m < 0 ? null : mk(r[3], m + 1, +r[2]); }
  if ((r = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})\.?[-,\s]+(\d{4}|\d{2})\b/))) { const m = MON.indexOf(r[2].slice(0, 3).toLowerCase()); return m < 0 ? null : mk(r[3], m + 1, +r[1]); }
  if (/^\d{8}$/.test(s)) return mk(s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8));
  if (/^[34]\d{4}(\.\d+)?$/.test(s)) return new Date(Math.round((+s - 25569) * 864e5)).toISOString().slice(0, 10); // Excel day number
  return null;
}
export const isDayFirst = (vals) => { let a = 0, b = 0; for (const v of vals) { const r = String(v ?? '').match(/^\s*(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/); if (r) { if (+r[1] > 12) a++; if (+r[2] > 12) b++; } } return a > 0 && b === 0; };
export const dayNo = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5;
export const fromDay = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (iso, n) => fromDay(dayNo(iso) + n);
export function addMonths(iso, n, anchor) { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(Math.min(anchor || d, last))}`; }
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const niceDate = (iso, year = true) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${MON[m - 1][0].toUpperCase() + MON[m - 1].slice(1)} ${d}${year ? ', ' + y : ''}`; };
export function usd(n, dec = 2) { if (n == null || !isFinite(n)) return '–'; const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); return (n < 0 && +s.replace(/,/g, '') !== 0 ? '-$' : '$') + s; }
export const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many || one + 's'}`;

// ---------- tables ----------
export const norm = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9#]+/g, ' ').trim();
// Finds the header row (QuickBooks puts a title above it) and names the columns.
// wants = { date: [/regex/, ...], amount: [...] }, tried in order; need = columns that must be there.
export function findTable(rows, wants, need = []) {
  let best = null;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const heads = rows[i].map(norm), cols = {}; const used = new Set();
    for (const [k, res] of Object.entries(wants)) for (const re of res) { const j = heads.findIndex((h, q) => h && !used.has(q) && re.test(h)); if (j >= 0) { cols[k] = j; used.add(j); break; } }
    const n = Object.keys(cols).length, has = need.every(k => cols[k] !== undefined);
    if (n >= 2 && (!best || (has && !best.has) || (has === best.has && n > best.n))) best = { row: i, cols, n, has, heads: rows[i] };
  }
  return best;
}
export function readRows(bytes) { // -> Promise<rows>
  if (isXlsx(bytes)) return readXlsx(bytes).then(r => r.rows);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return Promise.reject(new Error('This is an old-style .xls file. Open it in Excel and save it as .xlsx or CSV, then try again.'));
  if (bytes[0] === 0x25 && bytes[1] === 0x50) return Promise.reject(new Error('This is a PDF. For a bank statement, use the Statement Converter first, then bring in the spreadsheet it makes.'));
  let text = new TextDecoder('utf-8').decode(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = new TextDecoder('utf-16le').decode(bytes);
  else if (text.includes('\ufffd')) text = new TextDecoder('windows-1252').decode(bytes);
  return Promise.resolve(parseCSV(text));
}

// ---------- Excel ----------
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  for (const [name, body] of files) {
    const n = enc.encode(name), b = typeof body === 'string' ? enc.encode(body) : body, c = crc(b);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
    const d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint16(14, 0x21, true); d.setUint32(16, c, true); d.setUint32(20, b.length, true); d.setUint32(24, b.length, true); d.setUint16(28, n.length, true); d.setUint32(42, at, true);
    parts.push(new Uint8Array(h.buffer), n, b); dir.push(new Uint8Array(d.buffer), n); at += 30 + n.length + b.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of all) { out.set(x, p); p += x.length; } return out;
}
export const colName = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const x = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
// style names -> index in cellXfs below
const ST = { text: 0, head: 1, money: 2, date: 3, bold: 4, total: 5, pct: 6, title: 7, note: 8, input: 9, wrap: 10, good: 11, bad: 12, int: 13, inputPct: 14, inputDate: 15, headNum: 16 };
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]\\-#,##0.00"/><numFmt numFmtId="165" formatCode="mmm\\ d\\,\\ yyyy"/><numFmt numFmtId="166" formatCode="0.0%"/></numFmts><fonts count="7"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5B6670"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF1D4ED8"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFB42318"/><name val="Calibri"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A4D"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF9E5"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F4EA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE8E6"/></patternFill></fill></fills><borders count="2"><border/><border><top style="thin"><color rgb="FF1F3A4D"/></top></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="17"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf><xf fontId="2" applyFont="1"/><xf numFmtId="164" fontId="2" borderId="1" applyNumberFormat="1" applyFont="1" applyBorder="1"/><xf numFmtId="166" applyNumberFormat="1"/><xf fontId="3" applyFont="1"/><xf fontId="4" applyFont="1"/><xf numFmtId="164" fontId="5" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf fontId="2" fillId="4" applyFont="1" applyFill="1"/><xf fontId="6" fillId="5" applyFont="1" applyFill="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="166" fontId="5" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf numFmtId="165" fontId="5" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
// sheets: [{ name, widths: [..], freeze: rows, freezeCols, rows: [[cell...]] }]; a cell is a string, a number,
// or { v, s: style name, f: 'formula' } where v is the value Excel shows before it recalculates.
export function workbook(sheets) {
  const names = new Set(); const nm = (s) => { let n = String(s).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim() || 'Sheet', k = 2; const b = n; while (names.has(n.toLowerCase())) n = b.slice(0, 28) + ' ' + k++; names.add(n.toLowerCase()); return n; };
  const list = sheets.map(s => ({ ...s, name: nm(s.name) }));
  const cell = (c, r, i) => {
    if (c === null || c === undefined || c === '') return '';
    const o = typeof c === 'object' ? c : { v: c }, ref = colName(i) + (r + 1);
    let v = o.v, st = o.s ?? (typeof v === 'number' ? 'money' : 'text'); const s = ` s="${ST[st] ?? 0}"`;
    if (/date/i.test(st) && /^\d{4}-\d\d-\d\d$/.test(v)) v = dayNo(v) + 25569;
    if (o.f) return `<c r="${ref}"${s}${typeof v === 'string' ? ' t="str"' : ''}><f>${x(o.f)}</f>${v === undefined || v === null ? '' : `<v>${x(v)}</v>`}</c>`;
    if (v === undefined || v === null || v === '') return `<c r="${ref}"${s}/>`;
    return typeof v === 'number' ? `<c r="${ref}"${s}><v>${v}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  };
  const sheetXml = (s) => { const fr = s.freeze || 0, fc = s.freezeCols || 0; return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${fr || fc ? `<pane${fc ? ` xSplit="${fc}"` : ''}${fr ? ` ySplit="${fr}"` : ''} topLeftCell="${colName(fc)}${fr + 1}" activePane="${fr && fc ? 'bottomRight' : fr ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : ''}</sheetView></sheetViews>${s.widths ? `<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${s.rows.map((r, i) => `<row r="${i + 1}">${r.map((c, j) => cell(c, i, j)).join('')}</row>`).join('')}</sheetData>${s.filter ? `<autoFilter ref="${s.filter}"/>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="${s.landscape ? 'landscape' : 'portrait'}" fitToHeight="0"/></worksheet>`; };
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${list.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${list.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${list.some(s => s.filter) ? `<definedNames>${list.map((s, i) => s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(s.name.replace(/'/g, "''"))}'!${s.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : '').join('')}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${list.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...list.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}

// ---------- page helpers (browser only from here) ----------
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function download(name, body, type = 'text/csv;charset=utf-8') {
  const b = new Blob(typeof body === 'string' && /csv/.test(type) ? ['\ufeff', body] : [body], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say(`Saved ${name}`);
}
export const saveXlsx = (name, sheets) => download(name, workbook(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
let sayT; export function say(text, bad) { let t = $('#say'); if (!t) { t = document.createElement('div'); t.id = 'say'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = text; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(sayT); sayT = setTimeout(() => { t.className = ''; }, bad ? 7000 : 3200); }
export async function copyText(text, what = 'Copied') { try { await navigator.clipboard.writeText(text); say(what); } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); say(what); } }
export function dropZone(el, input, onFiles) {
  const go = (fs) => { const list = [...fs]; if (list.length) onFiles(list); };
  el.addEventListener('click', e => { if (e.target !== input) input.click(); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { go(input.files); input.value = ''; });
  for (const t of ['dragenter', 'dragover']) el.addEventListener(t, e => { e.preventDefault(); el.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) el.addEventListener(t, e => { e.preventDefault(); el.classList.remove('over'); });
  el.addEventListener('drop', e => go(e.dataTransfer.files));
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
}
export const readFile = async (f) => new Uint8Array(await f.arrayBuffer());
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window or full */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* */ } } };
// Lets a person correct which column is which when the guess is wrong.
export function askColumns({ rows, headRow, cols, fields, title = 'Which column is which?', note = '' }) {
  return new Promise(res => {
    const heads = rows[headRow] || [], d = document.createElement('dialog'); d.className = 'ask';
    const opts = (sel) => '<option value="">Not in this file</option>' + heads.map((h, i) => { const ex = rows.slice(headRow + 1).map(r => r[i]).find(v => v); return `<option value="${i}"${sel === i ? ' selected' : ''}>${esc(h || 'Column ' + colName(i))}${ex ? ' · ' + esc(String(ex).slice(0, 24)) : ''}</option>`; }).join('');
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(note)}</p><div class="fields">${fields.map(f => `<label>${esc(f.label)}${f.need ? '' : ' <small>optional</small>'}<select name="${f.key}">${opts(cols[f.key])}</select></label>`).join('')}</div><p class="err" role="alert"></p><menu><button value="no" class="btn">Cancel</button><button value="ok" class="btn primary">Use these columns</button></menu></form>`;
    document.body.append(d); d.showModal();
    d.addEventListener('close', () => { const ok = d.returnValue === 'ok'; const out = {}; for (const f of fields) { const v = $(`[name=${f.key}]`, d).value; if (v !== '') out[f.key] = +v; } d.remove(); res(ok ? out : null); });
    $('form', d).addEventListener('submit', e => { if (e.submitter?.value !== 'ok') return; const miss = fields.filter(f => f.need && $(`[name=${f.key}]`, d).value === ''); if (miss.length) { e.preventDefault(); $('.err', d).textContent = 'Still needed: ' + miss.map(m => m.label.toLowerCase()).join(', ') + '.'; } });
  });
}
// Transactions passed on by the Statement Converter, through this browser tab only
export function handedOver() {
  if (location.hash !== '#converted') return null;
  let f = null; try { f = JSON.parse(sessionStorage.getItem('converted-statements')); sessionStorage.removeItem('converted-statements'); } catch { }
  history.replaceState(null, '', location.pathname); return Array.isArray(f) && f.length ? f : null;
}
export function offline() { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); }
