/* common.js - CSV, date, money and chart helpers shared by the small-business tools.
   Plain JavaScript, no dependencies. Works in the browser (window.SBCommon) and in Node (module.exports). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SBCommon = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- CSV ---------------- */

  function detectDelimiter(text) {
    const sample = text.split(/\r?\n/).slice(0, 20).join('\n');
    const cands = [',', ';', '\t', '|'];
    let best = ',', bestScore = -1;
    for (const d of cands) {
      const counts = sample.split('\n').filter(l => l.trim()).map(l => countOutsideQuotes(l, d));
      if (!counts.length) continue;
      const nonzero = counts.filter(c => c > 0);
      if (!nonzero.length) continue;
      // prefer the delimiter that appears most consistently
      const mode = modeOf(nonzero);
      const score = nonzero.filter(c => c === mode).length * 10 + mode;
      if (score > bestScore) { bestScore = score; best = d; }
    }
    return best;
  }
  function countOutsideQuotes(line, d) {
    let n = 0, q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') q = !q;
      else if (c === d && !q) n++;
    }
    return n;
  }
  function modeOf(arr) {
    const m = new Map(); let best = arr[0], bc = 0;
    for (const v of arr) { const c = (m.get(v) || 0) + 1; m.set(v, c); if (c > bc) { bc = c; best = v; } }
    return best;
  }

  /** RFC 4180 parser. Returns array of rows (arrays of strings). Handles quotes, escaped quotes, CRLF, BOM. */
  function parseCSV(text, delimiter) {
    if (text == null) return [];
    text = String(text);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const d = delimiter || detectDelimiter(text);
    const rows = [];
    let row = [], field = '', i = 0, q = false;
    const n = text.length;
    while (i < n) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"' && field.trim() === '') { q = true; field = ''; i++; continue; }
      if (c === d) { row.push(field); field = ''; i++; continue; }
      if (c === '\r' && text[i + 1] === '\n') { i++; continue; }
      if (c === '\n' || c === '\r') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.map(r => r.map(s => s.trim())).filter(r => r.some(s => s !== ''));
  }

  function csvEscape(v) {
    if (v == null) return '';
    let s = String(v);
    // Guard against spreadsheet formula injection for text cells.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^[-+]?\d*\.?\d+$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows) { return rows.map(r => r.map(csvEscape).join(',')).join('\r\n') + '\r\n'; }

  /* ---------------- Dates ---------------- */

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function validYMD(y, m, d) {
    if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1)) return false;
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return d <= dim;
  }
  function fixYear(y) { y = Number(y); if (y < 100) y += y < 70 ? 2000 : 1900; return y; }

  /** Parse a date string. order: 'MDY' (default) or 'DMY' for ambiguous slashed dates. Returns 'YYYY-MM-DD' or null. */
  function parseDate(s, order) {
    if (s == null) return null;
    s = String(s).trim().replace(/^"|"$/g, '');
    if (!s) return null;
    // a leading weekday ("Monday, January 5, 2026", "Mon 05/01/2026") says nothing the rest doesn't
    s = s.replace(/^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|sday|urday)?\.?,?\s+/i, '');
    let m;
    // ISO / YYYY-MM-DD / YYYY/MM/DD, optional time
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s].*)?$/))) {
      const y = +m[1], mo = +m[2], d = +m[3];
      return validYMD(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
    }
    // YYYYMMDD
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) {
      const y = +m[1], mo = +m[2], d = +m[3];
      return validYMD(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
    }
    // A/B/YYYY or A-B-YY etc, optional time
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})(?:\s.*)?$/))) {
      let a = +m[1], b = +m[2]; const y = fixYear(m[3]);
      let mo, d;
      if (order === 'DMY') { d = a; mo = b; } else { mo = a; d = b; }
      if (mo > 12 && d <= 12) { const t = mo; mo = d; d = t; }
      return validYMD(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
    }
    // 12 Jan 2026, 12-Jan-26, Jan 12, 2026, January 12 2026
    if ((m = s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,9})\.?[\s\-,]+(\d{2,4})$/))) {
      const mo = MONTHS[m[2].toLowerCase().slice(0, m[2].toLowerCase().startsWith('sept') ? 4 : 3)];
      const y = fixYear(m[3]), d = +m[1];
      return mo && validYMD(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
    }
    if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{2,4})$/))) {
      const mo = MONTHS[m[1].toLowerCase().slice(0, 3)];
      const y = fixYear(m[3]), d = +m[2];
      return mo && validYMD(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
    }
    return null;
  }

  /** Look at many date strings and decide whether slashed dates are MDY or DMY. */
  function guessDateOrder(values, opts) {
    let mdy = 0, dmy = 0;
    for (const v of values) {
      const m = String(v || '').trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
      if (!m) continue;
      if (+m[1] > 12 && +m[2] <= 12) dmy++;
      else if (+m[2] > 12 && +m[1] <= 12) mdy++;
    }
    if (dmy !== mdy) return dmy > mdy ? 'DMY' : 'MDY';
    // nothing decides it (every day so far is 12 or under): dots are a European habit, and otherwise the reading that
    // packs the dates closer together wins, since a statement covers a run of nearby days (01/02, 01/03, 01/05 is
    // early January, not February to May)
    const ds = values.map(v => String(v || '').trim().match(/^(\d{1,2})([-\/.])(\d{1,2})[-\/.](\d{2,4})/)).filter(Boolean);
    if (!ds.length) return 'MDY';
    if (ds.filter(m => m[2] === '.').length * 2 > ds.length) return 'DMY';
    // lease starts mostly fall on the 1st: in a rent roll the part that keeps reading 1 is the day
    const ones1 = ds.filter(m => +m[1] === 1).length, ones2 = ds.filter(m => +m[3] === 1).length;
    if (opts && opts.firstOfMonth && ds.length >= 3 && ones1 >= ds.length * 0.6 && ones2 < ds.length * 0.3) return 'DMY';
    if (opts && opts.firstOfMonth && ds.length >= 3 && ones2 >= ds.length * 0.6 && ones1 < ds.length * 0.3) return 'MDY';
    const spread = order => {
      const days = ds.map(m => { const iso = parseDate(m[0], order); return iso ? Date.parse(iso) / 864e5 : null; }).filter(x => x != null);
      if (days.length < 2) return Infinity;
      let gaps = 0; for (let i = 1; i < days.length; i++) gaps += Math.abs(days[i] - days[i - 1]);
      return gaps;
    };
    return spread('DMY') < spread('MDY') ? 'DMY' : 'MDY';
  }

  function monthKey(iso) { return iso.slice(0, 7); }
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthLabel(key, withYear) {
    const [y, m] = key.split('-');
    return MONTH_NAMES[+m - 1] + (withYear ? ' ' + y : '');
  }
  function monthsBetween(startKey, endKey) {
    const out = [];
    let [y, m] = startKey.split('-').map(Number);
    const [ey, em] = endKey.split('-').map(Number);
    let guard = 0;
    while ((y < ey || (y === ey && m <= em)) && guard++ < 1200) {
      out.push(`${y}-${pad(m)}`);
      m++; if (m > 12) { m = 1; y++; }
    }
    return out;
  }
  function shiftMonth(key, n) {
    let [y, m] = key.split('-').map(Number);
    const t = y * 12 + (m - 1) + n;
    return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`;
  }
  function daysInMonth(key) { const [y, m] = key.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function addDays(iso, n) {
    const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  /** Today's date on the user's own clock (toISOString would give UTC, a day ahead in the evening in the Americas). */
  function localToday(d) { d = d || new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function dayDiff(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

  /* ---------------- Money ---------------- */

  /** Parse "$1,234.56", "(12.00)", "-12", "12.00-", "1.234,56" (decimal comma), "USD 5". Returns number or null. */
  function parseAmount(s, decimalComma) {
    if (s == null) return null;
    if (typeof s === 'number') return isFinite(s) ? s : null;
    let t = String(s).replace(/[\u2212\u2012\u2013\u2014\uFE63\uFF0D]/g, "-").replace(/[\u00A0\u202F]/g, " ").trim();
    if (!t) return null;
    // any currency sign ($(12.00), ₹1,234.50) and Swiss 1'234.50 group marks come off first
    t = t.replace(/\p{Sc}/gu, '').replace(/(\d)['\u2019](?=\d{3})/g, '$1').trim();
    if (!t) return null;
    // Swiss and German whole amounts: "125.-" or "125,-" is 125, not minus 125
    // the separator before the dash stands for the decimals, so every other mark in front is a group mark
    { const w = /^([-+(]?\s*)(\d[\d.,' ]*)[.,]-$/.exec(t); if (w) t = w[1] + w[2].replace(/\D/g, ''); }
    let neg = false;
    if (/^-?\(.*\)$/.test(t)) { neg = true; t = t.replace(/^-/, '').slice(1, -1); }
    if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); }
    if (/(^|[\d\s.,)])CR$/i.test(t)) { t = t.replace(/CR$/i, ''); }
    if (/(^|[\d\s.,)])DR$/i.test(t)) { neg = !neg; t = t.replace(/DR$/i, ''); }
    t = t.replace(/[A-Za-z$€£¥\s\u00a0]/g, '');
    if (t.startsWith('-')) { neg = !neg; t = t.slice(1); }
    if (t.startsWith('+')) t = t.slice(1);
    if (!t) return null;
    if (decimalComma === undefined) {
      // auto: "1.234,56" or "12,5" -> decimal comma
      decimalComma = /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t) || /^\d+,\d{1,2}$/.test(t);
    }
    if (decimalComma) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
    if (!/^\d*\.?\d+$/.test(t) && !/^\d+\.$/.test(t)) return null;
    const v = parseFloat(t);
    if (!isFinite(v)) return null;
    return neg ? -v : v;
  }
  function round2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  const fmtCache = {};
  // the currency amounts are shown in; the tools let the owner pick it
  let defaultCurrency = 'USD';
  function setCurrency(code) { defaultCurrency = /^[A-Z]{3}$/.test(code || '') ? code : 'USD'; }
  const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'NZD', 'MXN', 'CHF', 'JPY', 'INR', 'ZAR', 'SGD'];
  function fmtMoney(v, opts) {
    opts = opts || {};
    const cur = opts.currency || defaultCurrency;
    const dec = cur === 'JPY' ? 0 : opts.decimals != null ? opts.decimals : 2;
    const key = cur + dec;
    if (!fmtCache[key]) {
      try { fmtCache[key] = new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, minimumFractionDigits: dec, maximumFractionDigits: dec }); }
      catch (e) { fmtCache[key] = new Intl.NumberFormat(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
    }
    if (v == null || !isFinite(v)) return '';
    const half = 0.5 * Math.pow(10, -dec); // anything that rounds to zero shows as 0, never -$0 or (¥0)
    const r = fmtCache[key].format(Math.abs(v) < half ? 0 : v);
    return opts.parens && v <= -half ? '(' + fmtCache[key].format(-v) + ')' : r;
  }
  function fmtPct(v, dec) { if (v == null || !isFinite(v)) return '–'; return (v * 100).toFixed(dec == null ? 1 : dec) + '%'; }
  function fmtShort(v) {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'k';
    return String(Math.round(v));
  }

  /* ---------------- Misc ---------------- */

  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36);
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  /** Deterministic PRNG (mulberry32) for sample data. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function escapeHTML(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function normHeader(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9#]+/g, ' ').trim(); }

  /* ---------------- SVG charts ---------------- */
  // Small dependency-free charts. Colors come from CSS custom properties so they follow light/dark mode.

  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    const e = (typeof document !== 'undefined') ? document.createElementNS(NS, tag) : null;
    if (!e) return null;
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceTicks(min, max, count) {
    if (min === max) { max = min + 1; }
    const span = max - min;
    const step0 = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return ticks;
  }

  function ensureTip(container) {
    let tip = container.querySelector('.chart-tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; tip.hidden = true; container.appendChild(tip); }
    return tip;
  }
  function showTip(container, tip, html, evt) {
    tip.innerHTML = html; tip.hidden = false;
    const r = container.getBoundingClientRect();
    const x = (evt.touches ? evt.touches[0].clientX : evt.clientX) - r.left;
    const y = (evt.touches ? evt.touches[0].clientY : evt.clientY) - r.top;
    const w = tip.offsetWidth;
    tip.style.left = Math.max(4, Math.min(r.width - w - 4, x - w / 2)) + 'px';
    tip.style.top = Math.max(0, y - tip.offsetHeight - 12) + 'px';
  }

  /**
   * Bar chart with optional line overlay.
   * cfg: { labels:[], bars:[{name, values:[], cls}], line:{name, values:[], cls}, stacked:bool, height, fmt, tipTitle:fn(i) }
   */
  function barChart(container, cfg) {
    container.innerHTML = '';
    container.classList.add('chart');
    const W = Math.max(280, container.clientWidth || 640), H = cfg.height || 260;
    const m = { l: 52, r: 10, t: 12, b: 34 };
    const fmt = cfg.fmt || fmtShort;
    const n = cfg.labels.length;
    let lo = 0, hi = 0;
    const bars = cfg.bars || [];
    for (let i = 0; i < n; i++) {
      if (cfg.stacked) {
        let pos = 0, neg = 0;
        for (const b of bars) { const v = b.values[i] || 0; if (v >= 0) pos += v; else neg += v; }
        hi = Math.max(hi, pos); lo = Math.min(lo, neg);
      } else for (const b of bars) { const v = b.values[i] || 0; hi = Math.max(hi, v); lo = Math.min(lo, v); }
      if (cfg.line) { const v = cfg.line.values[i]; if (v != null) { hi = Math.max(hi, v); lo = Math.min(lo, v); } }
    }
    const ticks = niceTicks(lo, hi, 4);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const ph = H - m.t - m.b, pw = W - m.l - m.r;
    const Y = v => m.t + ph - (v - y0) / (y1 - y0) * ph;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', height: H, role: 'img', 'aria-label': cfg.aria || 'Chart' }, container);
    for (const t of ticks) {
      el('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: t === 0 ? 'axis zero' : 'grid' }, svg);
      const tx = el('text', { x: m.l - 6, y: Y(t) + 4, 'text-anchor': 'end', class: 'tick' }, svg); tx.textContent = fmt(t);
    }
    const band = pw / Math.max(1, n);
    const groupW = band * 0.72;
    const every = Math.ceil(n / Math.max(1, Math.floor(pw / 46)));
    const tip = ensureTip(container);
    for (let i = 0; i < n; i++) {
      const x0 = m.l + band * i + (band - groupW) / 2;
      if (cfg.stacked) {
        let pos = 0, neg = 0;
        for (const b of bars) {
          const v = b.values[i] || 0;
          const base = v >= 0 ? pos : neg;
          const top = base + v;
          el('rect', { x: x0, width: groupW, y: Math.min(Y(base), Y(top)), height: Math.abs(Y(base) - Y(top)), class: 'bar ' + (b.cls || '') }, svg);
          if (v >= 0) pos = top; else neg = top;
        }
      } else {
        const bw = groupW / Math.max(1, bars.length);
        bars.forEach((b, j) => {
          const v = b.values[i] || 0;
          el('rect', { x: x0 + j * bw, width: Math.max(1, bw - 1), y: Math.min(Y(0), Y(v)), height: Math.abs(Y(0) - Y(v)), class: 'bar ' + (b.cls || '') }, svg);
        });
      }
      if (i % every === 0) {
        const tx = el('text', { x: m.l + band * i + band / 2, y: H - m.b + 16, 'text-anchor': 'middle', class: 'tick' }, svg);
        tx.textContent = cfg.labels[i];
      }
      // hover target
      const hit = el('rect', { x: m.l + band * i, width: band, y: m.t, height: ph, class: 'hit' }, svg);
      const handler = evt => {
        let html = '<strong>' + escapeHTML(cfg.tipTitle ? cfg.tipTitle(i) : cfg.labels[i]) + '</strong>';
        for (const b of bars) html += `<div><span class="sw ${b.cls || ''}"></span>${escapeHTML(b.name)}: ${fmtMoney(b.values[i] || 0, { decimals: 0 })}</div>`;
        if (cfg.line && cfg.line.values[i] != null) html += `<div><span class="sw ${cfg.line.cls || ''}"></span>${escapeHTML(cfg.line.name)}: ${fmtMoney(cfg.line.values[i], { decimals: 0 })}</div>`;
        showTip(container, tip, html, evt);
      };
      hit.addEventListener('mousemove', handler);
      hit.addEventListener('touchstart', handler, { passive: true });
      hit.addEventListener('mouseleave', () => { tip.hidden = true; });
    }
    if (cfg.line) {
      const pts = [];
      cfg.line.values.forEach((v, i) => { if (v != null) pts.push([m.l + band * i + band / 2, Y(v)]); });
      if (pts.length) {
        el('polyline', { points: pts.map(p => p.join(',')).join(' '), class: 'line ' + (cfg.line.cls || ''), fill: 'none' }, svg);
        for (const p of pts) el('circle', { cx: p[0], cy: p[1], r: 3, class: 'dot ' + (cfg.line.cls || '') }, svg);
      }
    }
    legend(container, bars.map(b => ({ name: b.name, cls: b.cls })).concat(cfg.line ? [{ name: cfg.line.name, cls: cfg.line.cls, line: true }] : []));
    return svg;
  }

  function legend(container, items) {
    if (!items.length) return;
    const lg = document.createElement('div'); lg.className = 'chart-legend';
    lg.innerHTML = items.map(it => `<span><i class="sw ${it.cls || ''}${it.line ? ' ln' : ''}"></i>${escapeHTML(it.name)}</span>`).join('');
    container.appendChild(lg);
  }

  /** Horizontal bars: items [{label, value, cls}] sorted as given. */
  function hbarChart(container, items, cfg) {
    cfg = cfg || {};
    container.innerHTML = '';
    container.classList.add('chart');
    const total = items.reduce((s, it) => s + Math.abs(it.value), 0) || 1;
    const max = Math.max(1, ...items.map(it => Math.abs(it.value)));
    const wrap = document.createElement('div'); wrap.className = 'hbars';
    wrap.innerHTML = items.map(it => `
      <div class="hbar-row" title="${escapeHTML(it.label)}">
        <div class="hbar-label">${escapeHTML(it.label)}</div>
        <div class="hbar-track"><div class="hbar-fill ${it.cls || ''}" style="width:${(Math.abs(it.value) / max * 100).toFixed(2)}%"></div></div>
        <div class="hbar-val">${fmtMoney(it.value, { decimals: 0 })} <small>${fmtPct(Math.abs(it.value) / total, 0)}</small></div>
      </div>`).join('') || '<p class="muted">Nothing to show yet.</p>';
    container.appendChild(wrap);
  }

  /** Line chart: series [{name, values, cls}] over labels. */
  function lineChart(container, cfg) {
    container.innerHTML = '';
    container.classList.add('chart');
    const W = Math.max(280, container.clientWidth || 640), H = cfg.height || 220;
    const m = { l: 56, r: 12, t: 12, b: 34 };
    const n = cfg.labels.length;
    let lo = Infinity, hi = -Infinity;
    for (const s of cfg.series) for (const v of s.values) if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    if (cfg.includeZero !== false) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    const ticks = niceTicks(lo, hi, 4);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const ph = H - m.t - m.b, pw = W - m.l - m.r;
    const X = i => m.l + (n <= 1 ? pw / 2 : pw * i / (n - 1));
    const Y = v => m.t + ph - (v - y0) / (y1 - y0 || 1) * ph;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', height: H, role: 'img', 'aria-label': cfg.aria || 'Line chart' }, container);
    const fmt = cfg.fmt || fmtShort;
    for (const t of ticks) {
      el('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: t === 0 ? 'axis zero' : 'grid' }, svg);
      const tx = el('text', { x: m.l - 6, y: Y(t) + 4, 'text-anchor': 'end', class: 'tick' }, svg); tx.textContent = fmt(t);
    }
    const every = Math.ceil(n / Math.max(1, Math.floor(pw / 46)));
    for (let i = 0; i < n; i += every) {
      const tx = el('text', { x: X(i), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tick' }, svg); tx.textContent = cfg.labels[i];
    }
    for (const s of cfg.series) {
      const pts = s.values.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean);
      if (cfg.area && pts.length) {
        el('polygon', { points: `${pts[0][0]},${Y(Math.max(y0, 0))} ` + pts.map(p => p.join(',')).join(' ') + ` ${pts[pts.length - 1][0]},${Y(Math.max(y0, 0))}`, class: 'area ' + (s.cls || '') }, svg);
      }
      el('polyline', { points: pts.map(p => p.join(',')).join(' '), class: 'line ' + (s.cls || ''), fill: 'none' }, svg);
    }
    const tip = ensureTip(container);
    const step = n <= 1 ? pw : pw / (n - 1);
    for (let i = 0; i < n; i++) {
      const hit = el('rect', { x: X(i) - step / 2, width: step, y: m.t, height: ph, class: 'hit' }, svg);
      const handler = evt => {
        let html = '<strong>' + escapeHTML(cfg.tipTitle ? cfg.tipTitle(i) : cfg.labels[i]) + '</strong>';
        for (const s of cfg.series) if (s.values[i] != null) html += `<div><span class="sw ${s.cls || ''}"></span>${escapeHTML(s.name)}: ${fmtMoney(s.values[i], { decimals: 0 })}</div>`;
        showTip(container, tip, html, evt);
      };
      hit.addEventListener('mousemove', handler);
      hit.addEventListener('touchstart', handler, { passive: true });
      hit.addEventListener('mouseleave', () => { tip.hidden = true; });
    }
    legend(container, cfg.series.map(s => ({ name: s.name, cls: s.cls, line: true })));
  }

  /* ---------------- Excel (.xlsx) writer ---------------- */
  // A small store-only ZIP plus the minimum SpreadsheetML parts Excel, Numbers and Google Sheets accept.
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(str) { return new TextEncoder().encode(str); }
  function zipStore(files) {
    const parts = [], central = [];
    let offset = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const f of files) {
      const name = utf8(f.name), data = typeof f.data === 'string' ? utf8(f.data) : f.data, crc = crc32(data);
      const local = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(local), name, data);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), name);
      offset += local.length + name.length + data.length;
    }
    const cdSize = central.reduce((s, a) => s + a.length, 0);
    const end = new Uint8Array([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(offset), u16(0)));
    const all = parts.concat(central, [end]);
    const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
    let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }
  function xmlEsc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  /**
   * sheets: [{ name, rows: [[cell]], widths?: [chars], boldRows?: Set(rowIndex) }]. A cell is a string, a number, or
   * { v, money: true, bold: true }. Row 0 is bold and frozen. Returns a Uint8Array .xlsx file.
   */
  function toXLSX(sheets) {
    const sheetXml = sh => {
      const rows = sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((c, ci) => {
        if (c == null || c === '') return '';
        const o = typeof c === 'object' ? c : { v: c };
        const ref = colName(ci) + (ri + 1);
        const bold = o.bold || ri === 0 || (sh.boldRows && sh.boldRows.has(ri));
        if (typeof o.v === 'number' && isFinite(o.v)) {
          const st = o.money ? (bold ? 4 : 2) : (bold ? 3 : 0);
          return `<c r="${ref}"${st ? ` s="${st}"` : ''}><v>${o.v}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"${bold ? ' s="1"' : ''}><is><t xml:space="preserve">${xmlEsc(o.v)}</t></is></c>`;
      }).join('') + '</row>').join('');
      const cols = sh.widths ? '<cols>' + sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>' : '';
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rows}</sheetData></worksheet>`;
    };
    const safe = n => String(n).replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31) || 'Sheet';
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sh, i) => `<sheet name="${xmlEsc(safe(sh.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;[Red](#,##0.00)"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` }
    ].concat(sheets.map((sh, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(sh) })));
    return zipStore(files);
  }
  const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  /** Turn CSV-style rows (strings) into xlsx cells: numeric strings become money numbers. */
  function rowsToCells(rows) {
    return rows.map(r => r.map(c => (typeof c === 'string' && /^-?\d+\.\d+$/.test(c.trim())) ? { v: Number(c), money: /\.\d{2}$/.test(c) } : c));
  }

  /**
   * An amount search typed in a search box: ">500", "<20", ">=100", "=12.99", "100-250", or a plain number with cents
   * like "12.99". Returns a test on the size of an amount (sign ignored), or null when the text isn't an amount search.
   */
  function amountQuery(q) {
    const m = String(q || '').replace(/[$,\s]/g, '').match(/^(?:([<>]=?|=)(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)|(\d+\.\d{2}))$/);
    if (!m) return null;
    if (m[1]) { const v = +m[2], op = m[1]; return a => { a = Math.abs(a); return op === '>' ? a > v : op === '>=' ? a >= v : op === '<' ? a < v : op === '<=' ? a <= v : Math.abs(a - v) < 0.005; }; }
    if (m[3]) { const lo = Math.min(+m[3], +m[4]), hi = Math.max(+m[3], +m[4]); return a => { a = Math.abs(a); return a >= lo - 0.005 && a <= hi + 0.005; }; }
    const v = +m[5]; return a => Math.abs(Math.abs(a) - v) < 0.005;
  }

  /* ---------------- Bank statement files (OFX/QFX/QBO and QIF) ---------------- */
  /** 'ofx', 'qif' or 'csv' from the start of a file's text. */
  function statementKind(text) {
    const head = String(text || '').slice(0, 2000);
    if (/OFXHEADER|<OFX>/i.test(head)) return 'ofx';
    if (/^\s*!Type:/im.test(head)) return 'qif';
    return 'csv';
  }
  /** Plain list of { date, amount, desc, memo } from an OFX/QFX/QBO or QIF statement (money in positive). */
  function readStatement(text) {
    text = String(text || '');
    const kind = statementKind(text), out = [];
    const ent = s => String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    if (kind === 'ofx') {
      const tag = (b, t) => { const m = b.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
      const day = v => { const m = String(v || '').match(/^(\d{4})(\d{2})(\d{2})/); return m ? parseDate(`${m[1]}-${m[2]}-${m[3]}`) : null; };
      for (const b of text.split(/<STMTTRN>/i).slice(1).map(x => x.split(/<\/STMTTRN>/i)[0])) {
        const date = day(tag(b, 'DTPOSTED')) || day(tag(b, 'DTUSER')), amount = parseAmount(tag(b, 'TRNAMT'));
        if (!date || amount == null) continue;
        const name = ent(tag(b, 'NAME') || tag(b, 'PAYEE')), memo = ent(tag(b, 'MEMO'));
        out.push({ date, amount: round2(amount), desc: (name || memo || '').replace(/\s+/g, ' ').trim(), memo: memo !== name ? memo : '' });
      }
    } else if (kind === 'qif') {
      const lines = text.split(/\r?\n/);
      const order = guessDateOrder(lines.filter(l => l[0] === 'D').map(l => l.slice(1).replace(/'\s*/, '/').replace(/\s+/g, '')));
      let cur = {};
      const flush = () => {
        if (cur.D && cur.T != null) {
          const date = parseDate(cur.D.replace(/'\s*/, '/').replace(/\s+/g, ''), order), amount = parseAmount(cur.T);
          if (date && amount != null) out.push({ date, amount: round2(amount), desc: (cur.P || cur.M || '').replace(/\s+/g, ' ').trim(), memo: cur.M && cur.M !== cur.P ? cur.M : '' });
        }
        cur = {};
      };
      for (const raw of lines) {
        const line = raw.trimEnd(); if (!line) continue;
        if (line[0] === '^') { flush(); continue; }
        if (line[0] === '!') continue;
        const k = line[0], v = line.slice(1).trim();
        if (k === 'T' || k === 'U') { if (cur.T == null) cur.T = v; } else if ('DPM'.includes(k) && !(k in cur)) cur[k] = v;
      }
      flush();
    }
    return out;
  }

  /* ---------------- Reading .xlsx (first sheet) ---------------- */
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
      return new Uint8Array(await out.arrayBuffer());
    }
    if (typeof require === 'function') return new Uint8Array(require('zlib').inflateRawSync(bytes));
    throw new Error('This browser cannot open .xlsx files; save the sheet as CSV.');
  }
  /** Files inside a zip: { name: Uint8Array }, only the names asked for (or all). */
  async function unzip(buf, want) {
    const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let eocd = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Not a zip file');
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder(), out = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (want && !want(name)) continue;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = b.subarray(start, start + csize);
      if (method === 0) out[name] = data; else if (method === 8) out[name] = await inflateRaw(data);
    }
    return out;
  }
  function xmlText(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&'); }
  function isDateFormat(id, code) {
    // 18-21 and 45-47 are time-only formats (h:mm, mm:ss): those cells aren't dates
    if ((id >= 14 && id <= 17) || id === 22) return true;
    if (!code) return false;
    const c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
    if (/h/i.test(c) && !/[dy]/i.test(c)) return false;
    return /[dy]/i.test(c) || /m/i.test(c) && !/0/.test(c);
  }
  /**
   * Rows of the first worksheet of an .xlsx file as strings (dates as YYYY-MM-DD, numbers as plain digits).
   * Enough for bank and accounting exports; formulas use their saved values.
   */
  async function readXLSX(buf) {
    const files = await unzip(buf, n => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(n));
    const dec = new TextDecoder(), get = n => files[n] ? dec.decode(files[n]) : '';
    const wb = get('xl/workbook.xml'), rels = get('xl/_rels/workbook.xml.rels');
    const d1904 = /<workbookPr\b[^>]*\bdate1904="(1|true)"/.test(wb); // older Mac Excel and Numbers count days from 1904
    let sheetPath = '';
    const first = wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/) || wb.match(/<sheet\b[^>]*\bid="([^"]+)"/);
    if (first) { const r = rels.match(new RegExp('<Relationship\\b[^>]*Id="' + first[1] + '"[^>]*Target="([^"]+)"')) || rels.match(new RegExp('<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="' + first[1] + '"')); if (r) sheetPath = 'xl/' + r[1].replace(/^\/?xl\//, '').replace(/^\.\//, ''); }
    if (!files[sheetPath]) sheetPath = Object.keys(files).filter(n => /^xl\/worksheets\//.test(n)).sort()[0];
    if (!sheetPath) throw new Error('No worksheet found');
    // <si/> is an empty string; phonetic guides (<rPh>) aren't part of the text
    const shared = [...get('xl/sharedStrings.xml').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => xmlText([...(m[1] || '').replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(t => t[1] || '').join('')));
    const styles = get('xl/styles.xml');
    const custom = {}; for (const m of styles.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) custom[m[1]] = xmlText(m[2]);
    const xfs = ((styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/) || [])[1] || '').match(/<xf\b[^>]*>/g) || [];
    const dateStyle = xfs.map(x => { const id = +((x.match(/numFmtId="(\d+)"/) || [])[1] || 0); return isDateFormat(id, custom[id]); });
    const colNum = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
    const rows = [];
    const sheet = get(sheetPath);
    for (const rm of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const rIdx = +((rm[1].match(/\br="(\d+)"/) || [])[1] || rows.length + 1) - 1;
      const row = [];
      let auto = 0;
      for (const cm of (rm[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const a = cm[1], body = cm[2] || '';
        const ref = (a.match(/\br="([A-Z]+)\d*"/) || [])[1];
        const ci = ref ? colNum(ref) : auto; auto = ci + 1;
        const t = (a.match(/\bt="(\w+)"/) || [])[1] || 'n', st = +((a.match(/\bs="(\d+)"/) || [])[1] || 0);
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let val = '';
        if (t === 's') val = shared[+v] || '';
        else if (t === 'inlineStr') val = xmlText([...body.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(x => x[1] || '').join(''));
        else if (t === 'str' || t === 'e') val = v != null ? xmlText(v) : '';
        else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
        else if (v != null && v !== '') {
          const num = Number(v);
          if (dateStyle[st] && num >= 1 && num < 2958466) { const serial = d1904 ? num + 1462 : (num < 60 ? num + 1 : num); const d = new Date(Math.round((serial - 25569) * 86400000)); val = d.toISOString().slice(0, 10); }
          else val = isFinite(num) ? String(Math.round(num * 1e6) / 1e6) : v;
        }
        row[ci] = val;
      }
      for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = '';
      rows[rIdx] = row;
    }
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    return rows;
  }
  /** Plain CSV text (no formula guard) for rows read from a spreadsheet, so they import like a CSV download. */
  function rowsToPlainCSV(rows) { return rows.map(r => r.map(v => { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n') + '\r\n'; }

  /* ---------------- Download / storage ---------------- */
  function download(filename, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  // Many banks' "Excel" downloads are really an HTML table or tab-separated text saved as .xls. Turn those into CSV
  // text; a real old binary .xls (or anything else) gives null.
  function legacyXlsToCSV(buf) { try { return legacyXls(buf); } catch (e) { return null; } }
  function legacyXls(buf) {
    const b = new Uint8Array(buf);
    if (b.length >= 4 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) return null;
    let text = new TextDecoder('utf-8').decode(b).replace(/^\uFEFF/, '');
    if (/\u0000/.test(text.slice(0, 2000))) text = new TextDecoder('utf-16le').decode(b).replace(/^\uFEFF/, '');
    if (/<table/i.test(text) && !/urn:schemas-microsoft-com:office:spreadsheet/i.test(text.slice(0, 2000))) {
      const dec = t => t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim();
      const rows = [];
      for (const tr of text.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
        const cells = (tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || []).map(dec);
        if (cells.some(c => c !== '')) rows.push(cells);
      }
      return rows.length ? rowsToPlainCSV(rows) : null;
    }
    if (/<\?xml[\s\S]{0,400}urn:schemas-microsoft-com:office:spreadsheet/i.test(text)) {
      // Excel 2003 "XML Spreadsheet"
      const rows = [];
      for (const row of text.match(/<(?:ss:)?Row[\s\S]*?<\/(?:ss:)?Row>/gi) || []) {
        const cells = [];
        for (const c of row.match(/<(?:ss:)?Cell\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:ss:)?Cell>)/gi) || []) {
          const idx = /(?:ss:)?Index="(\d+)"/i.exec(c);
          if (idx) while (cells.length < +idx[1] - 1) cells.push('');
          const d = /<(?:ss:)?Data[^>]*>([\s\S]*?)<\/(?:ss:)?Data>/i.exec(c);
          if (d && /Type="DateTime"/i.test(d[0])) { cells.push(d[1].trim().slice(0, 10)); continue; }
          cells.push(d ? d[1].replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim() : '');
        }
        if (cells.some(x => x !== '')) rows.push(cells);
      }
      return rows.length ? rowsToPlainCSV(rows) : null;
    }
    if (/[\t,;]/.test(text.split(/\r?\n/, 1)[0] || '') && !/[\u0000-\u0008]/.test(text.slice(0, 2000))) return text;
    return null;
  }

  function readFileText(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); });
  }
  function readFileBuffer(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(file); });
  }
  // When the data no longer fits, the older saved copy is removed too: otherwise reopening the page would quietly bring
  // back an out-of-date version and look like the latest
  function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { try { localStorage.removeItem(key); } catch (x) { } return false; } }
  function load(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch (e) { return null; } }

  return {
    parseCSV, detectDelimiter, toCSV, csvEscape,
    parseDate, guessDateOrder, monthKey, monthLabel, monthsBetween, shiftMonth, daysInMonth, addDays, dayDiff, localToday, MONTH_NAMES, pad,
    parseAmount, round2, fmtMoney, setCurrency, CURRENCIES, fmtPct, fmtShort,
    hashStr, uid, rng, escapeHTML, normHeader,
    barChart, hbarChart, lineChart, niceTicks, toXLSX, rowsToCells, XLSX_TYPE, crc32,
    amountQuery, statementKind, readStatement, readXLSX, rowsToPlainCSV, unzip,
    download, readFileText, readFileBuffer, store, load, legacyXlsToCSV
  };
});
