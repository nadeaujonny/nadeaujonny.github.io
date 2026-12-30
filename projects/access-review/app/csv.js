// CSV reading and writing, and dates as whole day numbers.
export const day = (s) => {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s ?? '').trim()) || null;
  const us = m ? null : /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(String(s ?? '').trim());
  const [y, mo, d] = m ? [+m[1], +m[2], +m[3]] : us ? [us[3].length === 2 ? 2000 + +us[3] : +us[3], +us[1], +us[2]] : [0, 0, 0];
  const t = Date.UTC(y, mo - 1, d), back = new Date(t);
  return y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t / 864e5 : null;
};
export const iso = (n) => n == null ? '' : new Date(n * 864e5).toISOString().slice(0, 10);

// ---- CSV ----
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const t = text.replace(/^\uFEFF/, '');
  const first = t.slice(0, t.search(/\r?\n|$/)), sep = ['\t', ';', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  for (let i = 0; i <= t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else if (c === undefined) break; else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === undefined) { row.push(cell.replace(/\r$/, '')); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (q) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return { head, rows: rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}
export const toCsv = (head, rows) => [head, ...rows].map(r => r.map(v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; // keep spreadsheets from running it as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(',')).join('\r\n');

