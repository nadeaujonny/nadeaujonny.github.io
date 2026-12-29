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
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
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
  function guessDateOrder(values) {
    let mdy = 0, dmy = 0;
    for (const v of values) {
      const m = String(v || '').trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
      if (!m) continue;
      if (+m[1] > 12 && +m[2] <= 12) dmy++;
      else if (+m[2] > 12 && +m[1] <= 12) mdy++;
    }
    return dmy > mdy ? 'DMY' : 'MDY';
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
  function dayDiff(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

  /* ---------------- Money ---------------- */

  /** Parse "$1,234.56", "(12.00)", "-12", "12.00-", "1.234,56" (decimal comma), "USD 5". Returns number or null. */
  function parseAmount(s, decimalComma) {
    if (s == null) return null;
    if (typeof s === 'number') return isFinite(s) ? s : null;
    let t = String(s).trim();
    if (!t) return null;
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); }
    if (/\b(CR)$/i.test(t)) { t = t.replace(/CR$/i, ''); }
    if (/\b(DR)$/i.test(t)) { neg = !neg; t = t.replace(/DR$/i, ''); }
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
  function fmtMoney(v, opts) {
    opts = opts || {};
    const cur = opts.currency || 'USD';
    const dec = opts.decimals != null ? opts.decimals : 2;
    const key = cur + dec;
    if (!fmtCache[key]) {
      try { fmtCache[key] = new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, minimumFractionDigits: dec, maximumFractionDigits: dec }); }
      catch (e) { fmtCache[key] = new Intl.NumberFormat(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
    }
    if (v == null || !isFinite(v)) return '';
    const r = fmtCache[key].format(Math.abs(v) < 0.005 ? 0 : v);
    return opts.parens && v < -0.004 ? '(' + fmtCache[key].format(-v) + ')' : r;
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

  /* ---------------- Download / storage ---------------- */
  function download(filename, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function readFileText(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); });
  }
  function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }
  function load(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch (e) { return null; } }

  return {
    parseCSV, detectDelimiter, toCSV, csvEscape,
    parseDate, guessDateOrder, monthKey, monthLabel, monthsBetween, shiftMonth, daysInMonth, addDays, dayDiff, MONTH_NAMES, pad,
    parseAmount, round2, fmtMoney, fmtPct, fmtShort,
    hashStr, uid, rng, escapeHTML, normHeader,
    barChart, hbarChart, lineChart, niceTicks,
    download, readFileText, store, load
  };
});
