// Builds app/sample.js: a made-up company's ERP access as of January 4, 2027, with known problems planted in it, and tests/truth.json listing them.
import fs from 'node:fs';
let s = 404; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), AS = Date.UTC(2027, 0, 4) / 864e5, iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
const ROLES = {
  'AP Clerk': ['Invoice: enter', 'Invoice: view', 'Vendor: view'], 'AP Supervisor': ['Invoice: approve', 'Payment: propose', 'Vendor: view'], 'Treasury': ['Payment: release', 'Bank reconciliation: view'],
  'Vendor Master': ['Vendor: create or edit', 'Vendor: edit bank details'], 'GL Accountant': ['Journal entry: post', 'Bank reconciliation: prepare', 'Period: view'], 'Controller': ['Journal entry: approve', 'Period: close*'],
  'Buyer': ['Purchase order: create', 'Vendor: view', 'Item: view'], 'Purchasing Manager': ['Purchase order: approve', 'Vendor: view'], 'Receiving': ['Goods receipt: post', 'Item: view'],
  'Warehouse Lead': ['Inventory: adjust', 'Inventory: transfer', 'Cycle count: enter'], 'Inventory Control': ['Cycle count: post', 'Inventory: view'], 'Cost Accountant': ['Item: edit cost', 'Inventory: view'],
  'Sales Rep': ['Sales order: enter', 'Customer: view'], 'Sales Manager': ['Price: override', 'Sales order: release credit hold'], 'Credit Analyst': ['Customer: edit credit limit', 'Customer: view'],
  'AR Clerk': ['Cash receipt: post', 'Credit memo: issue', 'Customer: view'], 'Customer Service': ['Sales order: enter', 'Return: authorize'], 'Payroll Clerk': ['Payroll: edit pay rate', 'Employee: view'],
  'Payroll Manager': ['Payroll: run'], 'HR Generalist': ['Employee: create', 'Employee: edit'], 'Production Planner': ['Work order: create', 'Work order: release', 'Item: view'], 'Shop Floor': ['Work order: report labor'],
  'Engineer': ['Item: create', 'BOM: edit'], 'Quality': ['Inspection: record', 'Nonconformance: disposition'], 'IT Admin': ['User: create*', 'Role: assign*', 'System: configure*'], 'Report Viewer': ['Reports: run'],
  'Purchasing Superuser': ['Purchase order: create', 'Purchase order: approve', 'Goods receipt: post', 'Vendor: view'], 'AP Backup': ['Invoice: enter', 'Payment: release'] };
const RULES = [['Vendor: create or edit', 'Payment: release', 'Set up a vendor and pay it'], ['Vendor: edit bank details', 'Payment: release', "Change a vendor's bank account and pay it"], ['Purchase order: create', 'Purchase order: approve', 'Approve your own purchase'],
  ['Purchase order: create', 'Goods receipt: post', 'Order goods and record that they arrived'], ['Invoice: enter', 'Payment: release', 'Enter an invoice and pay it'], ['Goods receipt: post', 'Invoice: enter', 'Receive goods and enter the bill for them'],
  ['Customer: edit credit limit', 'Sales order: release credit hold', "Raise a customer's credit limit and release their held orders"], ['Sales order: enter', 'Credit memo: issue', 'Enter an order and credit it back'], ['Inventory: adjust', 'Cycle count: post', 'Adjust stock and post the count that would catch it'],
  ['Journal entry: post', 'Journal entry: approve', 'Post a journal entry and approve it'], ['Payroll: edit pay rate', 'Payroll: run', 'Change a pay rate and run payroll'], ['Employee: create', 'Payroll: run', 'Add an employee and pay them'], ['Item: edit cost', 'Inventory: adjust', 'Change an item cost and adjust its stock'],
  ['Bank reconciliation: prepare', 'Payment: release', 'Release payments and reconcile the bank account']];
// department, manager, [role, headcount]...
const DEPTS = [['Finance', 'Helen Marsh', ['AP Clerk', 6], ['AP Supervisor', 2], ['Treasury', 2], ['Vendor Master', 2], ['GL Accountant', 5], ['Controller', 1], ['Cost Accountant', 2], ['AR Clerk', 5], ['Credit Analyst', 2]],
  ['Purchasing', 'Omar Reyes', ['Buyer', 9], ['Purchasing Manager', 2]], ['Warehouse', 'Dana Whitlock', ['Receiving', 8], ['Warehouse Lead', 5], ['Inventory Control', 3]], ['Sales', 'Priya Nair', ['Sales Rep', 18], ['Sales Manager', 3]],
  ['Customer Service', 'Luis Ortega', ['Customer Service', 11]], ['HR', 'Grace Lindqvist', ['HR Generalist', 3], ['Payroll Clerk', 2], ['Payroll Manager', 1]], ['Production', 'Tom Baranski', ['Production Planner', 6], ['Shop Floor', 34]],
  ['Engineering', 'Anika Shah', ['Engineer', 12]], ['Quality', 'Robert Finch', ['Quality', 7]], ['IT', 'Marcus Lee', ['IT Admin', 4]]];
const FIRST = ['Aaron', 'Bella', 'Carlos', 'Dee', 'Elena', 'Farid', 'Gwen', 'Hank', 'Ines', 'Jamal', 'Kira', 'Leo', 'Mina', 'Noel', 'Opal', 'Pablo', 'Quinn', 'Rosa', 'Sunil', 'Tess', 'Uma', 'Victor', 'Wendy', 'Xavier', 'Yara', 'Zane'];
const LAST = ['Abbott', 'Bauer', 'Castell', 'Dorsey', 'Eklund', 'Fontaine', 'Garza', 'Holt', 'Ibarra', 'Jansen', 'Kowal', 'Lund', 'Maddox', 'Novak', 'Okoro', 'Pruitt', 'Quist', 'Rahman', 'Sato', 'Tran', 'Ulrich', 'Voss', 'Wendt', 'Yoder', 'Zamora'];
const users = [], access = [], truth = { twoRole: [], toxic: [], leavers: [], dormant: [], generic: [], unusual: [], notFlagged: [] }, names = new Set();
const person = (dept, manager) => { let name; do name = `${pick(FIRST)} ${pick(LAST)}`; while (names.has(name)); names.add(name); const [f, l] = name.toLowerCase().split(' '); const u = { user: f[0] + l + (names.size % 7 === 0 ? int(2, 9) : ''), name, department: dept, manager, status: 'Active', last_login: iso(AS - int(0, 20)) }; users.push(u); return u; };
const give = (u, role, daysAgo = int(120, 1500)) => access.push({ user: u.user, role, granted_on: iso(AS - daysAgo) });
const by = {};
for (const [dept, manager, ...jobs] of DEPTS) for (const [role, n] of jobs) for (let i = 0; i < n; i++) { const u = person(dept, manager); give(u, role); if (rnd() < .45) give(u, 'Report Viewer'); (by[role] ??= []).push(u); }
const fresh = (role, k = 0) => by[role].filter(u => !u.tag)[k], tag = (u, t) => { u.tag = t; truth[t].push(u.user); return u; };
// two roles that should not sit with one person
for (const [have, add, n] of [['Buyer', 'Receiving', 3], ['Warehouse Lead', 'Inventory Control', 2], ['GL Accountant', 'Controller', 1], ['Payroll Clerk', 'Payroll Manager', 1], ['Sales Manager', 'Credit Analyst', 1], ['Cost Accountant', 'Warehouse Lead', 1], ['AR Clerk', 'Customer Service', 2]])
  for (let i = 0; i < n; i++) give(tag(fresh(have), 'twoRole'), add, int(30, 400));
const three = tag(fresh('Treasury'), 'twoRole'); give(three, 'Vendor Master', 200); give(three, 'AP Clerk', 90);          // one removal clears three conflicts
// old roles that break a rule by themselves
for (let i = 0; i < 4; i++) give(tag(fresh('Buyer'), 'toxic'), 'Purchasing Superuser', int(900, 2000));
for (let i = 0; i < 3; i++) give(tag(fresh('AP Clerk'), 'toxic'), 'AP Backup', int(600, 1500));
// people who have left
for (const role of ['Sales Rep', 'Shop Floor', 'Shop Floor', 'Customer Service', 'Engineer', 'Receiving']) { const u = tag(fresh(role), 'leavers'); u.status = 'Terminated'; u.last_login = iso(AS - int(25, 300)); }
access.push({ user: 'jpruitt-old', role: 'GL Accountant', granted_on: iso(AS - 1900) }); truth.leavers.push('jpruitt-old');
// accounts nobody has used
for (const role of ['Shop Floor', 'Shop Floor', 'Shop Floor', 'Sales Rep', 'Sales Rep', 'Quality', 'Engineer', 'Customer Service']) tag(fresh(role), 'dormant').last_login = iso(AS - int(95, 420));
for (const role of ['Shop Floor', 'Production Planner']) tag(fresh(role), 'dormant').last_login = '';
const newHire = person('Sales', 'Priya Nair'); newHire.last_login = ''; give(newHire, 'Sales Rep', 9); truth.notFlagged.push(newHire.user);   // started last week: not a finding
// shared accounts
for (const [user, name, dept, role] of [['WHSE-SCAN1', 'Warehouse scanner 1', 'Warehouse', 'Receiving'], ['temp-ap', 'Temp AP', 'Finance', 'AP Clerk'], ['svc_reports', 'Reports service account', 'IT', 'Report Viewer']]) { users.push({ user, name, department: dept, manager: '', status: 'Active', last_login: iso(AS - int(0, 3)) }); access.push({ user, role, granted_on: iso(AS - int(300, 900)) }); truth.generic.push(user); }
// a role from another department
for (const [have, add] of [['Engineer', 'AP Clerk'], ['Sales Rep', 'Warehouse Lead'], ['Quality', 'Buyer'], ['Shop Floor', 'GL Accountant'], ['Customer Service', 'Engineer']]) { const u = tag(fresh(have), 'unusual'); give(u, add, int(200, 900)); truth.unusual[truth.unusual.length - 1] = `${u.user}|${add}`; }
const roles = Object.entries(ROLES).flatMap(([role, ps]) => ps.map(p => ({ role, permission: p.replace('*', ''), privileged: p.endsWith('*') ? 'Y' : '' })));
const rules = RULES.map(([permission_a, permission_b, risk]) => ({ permission_a, permission_b, risk }));
users.forEach(u => delete u.tag); users.sort((a, b) => a.user < b.user ? -1 : 1); access.sort((a, b) => a.user < b.user ? -1 : a.user > b.user ? 1 : a.role < b.role ? -1 : 1);
const line = (a) => '[\n' + a.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]';
fs.writeFileSync(new URL('../app/sample.js', import.meta.url), `// A made-up company's ERP access from tests/make_sample.mjs. No real people, roles or systems.\nexport default {\n asOf: '${iso(AS)}',\n users: ${line(users)},\n access: ${line(access)},\n roles: ${line(roles)},\n rules: ${line(rules)}\n};\n`);
fs.writeFileSync(new URL('./truth.json', import.meta.url), JSON.stringify(truth));
console.log(users.length, 'users', access.length, 'assignments', Object.keys(ROLES).length, 'roles', rules.length, 'rules', Object.fromEntries(Object.entries(truth).map(([k, v]) => [k, v.length])));
