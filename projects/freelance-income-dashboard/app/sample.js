// Sample data for a made-up tutor and part-time web designer. Generated relative to today so the
// dashboard always shows a current year. Names, amounts and businesses are invented.
import { iso, addDays, fromIso, nextInvoiceNumber } from './core.js';

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function sampleState(todayIso = iso(new Date())) {
  const rand = rng(20261229);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  let n = 0;
  const id = (p) => `${p}${(++n).toString(36)}`;
  const clients = [
    { id: 'c_rivera', name: 'Rivera family', note: 'Algebra 2 tutoring', rate: 60, terms: 7, color: '#2563eb' },
    { id: 'c_okafor', name: 'Okafor family', note: 'SAT math prep', rate: 75, terms: 7, color: '#9333ea' },
    { id: 'c_bakery', name: 'Lakeside Bakery', note: 'Website rebuild and upkeep', rate: 85, terms: 30, color: '#c2410c', retainerAmount: 150, retainerLabel: 'Website hosting and upkeep', retainerDay: 1, retainerStart: todayIso.slice(0, 7) },
    { id: 'c_dental', name: 'Greenway Dental', note: 'Monthly newsletter design', rate: 80, terms: 15, color: '#0891b2' },
    { id: 'c_platform', name: 'Online tutoring platform', note: 'Paid weekly by the platform, 25% fee', rate: 45, noInvoices: true, color: '#15803d' },
    { id: 'c_chen', name: 'Chen family', note: 'Chemistry, 10-hour packages', rate: 65, prepaid: true, color: '#db2777' },
  ];
  const time = [], invoices = [], payments = [], expenses = [];
  const today = fromIso(todayIso);
  const start = new Date(today.getFullYear() - 1, today.getMonth(), 1); // about 13 months back
  const inSchool = (d) => { const m = d.getMonth(); return m !== 6 && m !== 7; }; // no tutoring in July and August
  const satSeason = (d) => [1, 2, 3, 4, 8, 9, 10, 11].includes(d.getMonth());
  const bakeryBusy = (d) => { const k = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth(); return k >= 8 && k <= 10; };
  const holiday = (d) => (d.getMonth() === 11 && d.getDate() >= 22) || (d.getMonth() === 0 && d.getDate() <= 2);

  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const ds = iso(d), dow = d.getDay();
    if (holiday(d)) continue;
    if (inSchool(d) && (dow === 2 || dow === 4) && rand() > 0.08) time.push({ id: id('t'), date: ds, clientId: 'c_rivera', hours: 1, note: pick(['Quadratics', 'Logarithms', 'Test review', 'Homework help', 'Functions', 'Systems of equations']) });
    // prepaid: a 10-hour package bought whenever the balance runs low, one session most Mondays
    if (inSchool(d) && dow === 1 && (d.getDate() + d.getMonth()) % 5 !== 0) {
      const bought = payments.filter(p => p.clientId === 'c_chen').reduce((t, p) => t + p.packageHours, 0);
      const used = time.filter(t => t.clientId === 'c_chen').reduce((t, e) => t + e.hours, 0);
      if (bought - used < 1.25) payments.push({ id: id('p'), date: ds, clientId: 'c_chen', amount: 650, fee: 0, packageHours: 10, method: 'Venmo', note: '10-hour package' });
      time.push({ id: id('t'), date: ds, clientId: 'c_chen', hours: 1.25, note: ['Stoichiometry', 'Moles and molarity', 'Gas laws', 'Lab report help', 'Equilibrium'][d.getDate() % 5] });
    }
    if (satSeason(d) && dow === 6 && rand() > 0.1) time.push({ id: id('t'), date: ds, clientId: 'c_okafor', hours: 1.5, note: pick(['Practice test review', 'Geometry', 'Word problems', 'Timed section']) });
    if ([1, 3, 5].includes(dow) && rand() > 0.2) time.push({ id: id('t'), date: ds, clientId: 'c_platform', hours: pick([1, 1, 1.5, 2, 2.5]), note: 'Platform sessions' });
    if (bakeryBusy(d) && [1, 2, 3, 4].includes(dow) && rand() > 0.35) time.push({ id: id('t'), date: ds, clientId: 'c_bakery', hours: pick([1.5, 2, 2.5, 3]), note: pick(['Menu page', 'Online order form', 'Photo edits', 'Theme setup', 'Client call', 'Launch fixes']) });
    if (!bakeryBusy(d) && d.getDate() === 12) time.push({ id: id('t'), date: ds, clientId: 'c_bakery', hours: 1.5, note: 'Monthly updates' });
    if (d.getDate() === 20 || d.getDate() === 21) time.push({ id: id('t'), date: ds, clientId: 'c_dental', hours: 2.5, note: 'Newsletter layout' });
    if (dow === 5) time.push({ id: id('t'), date: ds, clientId: '', hours: pick([1, 1.5, 2]), note: 'Admin, scheduling, invoicing', billable: false });
    // platform pays every Tuesday for the previous week
    if (dow === 2) {
      const from = addDays(ds, -8), to = addDays(ds, -2);
      const hrs = time.filter(t => t.clientId === 'c_platform' && t.date >= from && t.date <= to).reduce((s, t) => s + t.hours, 0);
      if (hrs > 0) payments.push({ id: id('p'), date: ds, clientId: 'c_platform', amount: hrs * 60, fee: hrs * 15, method: 'Platform payout', note: `Week of ${from}` });
    }
    if (d.getDate() === 3) {
      expenses.push({ id: id('e'), date: ds, category: 'Software', amount: 15.99, note: 'Design software', monthly: true });
      expenses.push({ id: id('e'), date: ds, category: 'Phone & internet', amount: 35, note: 'Business share of phone' });
    }
    if (d.getDate() === 9) expenses.push({ id: id('e'), date: ds, category: 'Software', amount: 12, note: 'Web hosting', monthly: true });
    if (d.getDate() === 15 && rand() > 0.6) expenses.push({ id: id('e'), date: ds, category: 'Supplies', amount: Math.round((15 + rand() * 40) * 100) / 100, note: pick(['Workbooks', 'Printer ink', 'Whiteboard markers', 'SAT prep book']) });
  }
  expenses.push({ id: id('e'), date: iso(new Date(start.getFullYear(), start.getMonth() + 3, 6)), category: 'Advertising', amount: 120, note: 'Flyers for tutoring' });

  // Monthly invoices on the 1st for last month's work, for clients that get invoices.
  const months = [];
  for (let d = new Date(start.getFullYear(), start.getMonth() + 1, 1); d <= today; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(new Date(d));
  for (const first of months) {
    const issue = iso(first);
    const prevFrom = iso(new Date(first.getFullYear(), first.getMonth() - 1, 1));
    const prevTo = addDays(issue, -1);
    for (const c of clients.filter(c => !c.noInvoices && !c.prepaid)) {
      const entries = time.filter(t => t.clientId === c.id && t.date >= prevFrom && t.date <= prevTo && t.billable !== false);
      if (!entries.length) continue;
      const inv = {
        id: id('i'), number: nextInvoiceNumber(invoices), clientId: c.id, issueDate: issue, dueDate: addDays(issue, c.terms), status: 'sent',
        items: entries.map(e => ({ desc: `${e.date} – ${e.note}`, qty: e.hours, rate: c.rate })), note: '',
      };
      invoices.push(inv);
      for (const e of entries) e.invoiceId = inv.id;
      const amount = inv.items.reduce((s, it) => s + it.qty * it.rate, 0);
      const delay = c.id === 'c_bakery' ? 22 + Math.floor(rand() * 25) : c.id === 'c_dental' ? 8 + Math.floor(rand() * 10) : 2 + Math.floor(rand() * 6);
      const payDate = addDays(issue, delay);
      const isLatestBakery = c.id === 'c_bakery' && first.getTime() === months[months.length - 2]?.getTime();
      if (isLatestBakery) continue; // left unpaid, so it shows as overdue
      if (payDate > todayIso) continue; // not paid yet
      const card = c.id === 'c_bakery';
      if (c.id === 'c_okafor' && first.getMonth() === 10) {
        // one invoice paid in two parts
        payments.push({ id: id('p'), date: payDate, clientId: c.id, invoiceId: inv.id, amount: Math.round(amount / 2 * 100) / 100, fee: 0, method: 'Zelle', note: 'Part payment' });
        const p2 = addDays(payDate, 14);
        if (p2 <= todayIso) payments.push({ id: id('p'), date: p2, clientId: c.id, invoiceId: inv.id, amount: Math.round(amount / 2 * 100) / 100, fee: 0, method: 'Zelle', note: '' });
        continue;
      }
      payments.push({ id: id('p'), date: payDate, clientId: c.id, invoiceId: inv.id, amount, fee: card ? Math.round((amount * 0.029 + 0.3) * 100) / 100 : 0, method: card ? 'Card' : pick(['Zelle', 'Venmo', 'Check']), note: '' });
    }
  }
  payments.sort((a, b) => a.date.localeCompare(b.date));
  return {
    version: 1,
    settings: { currency: 'USD', taxMode: 'flat', taxPct: 25, incomeTaxPct: 12, stateTaxPct: 0, terms: 14, period: 'ytd', businessName: 'Your Name Tutoring & Design', businessDetails: 'you@example.com', invoicePrefix: 'INV-', weeklyGoal: 20 },
    clients, time, invoices, payments, expenses,
    taxPayments: [],
  };
}
