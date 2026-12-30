// Economic nexus rules for sales tax, by state. Checked December 29, 2026 against three published tables:
// salestaxsolutions.us (2026 chart citing state sources), businessanywhere.io (Sales Tax Institute chart as of August 1, 2026)
// and taxcloud.com (September 2026). Where they disagree, "differ" says so and the stricter reading is used.
// amt: sales threshold. tx: order-count threshold. both: needs the two together.
// period: cp = this calendar year or last; p = last calendar year only (this year counts from January 1);
//         r12 = any 12 months; q4 = last four quarters, treated here as 12 months; ct = 12 months ending September 30.
// base: which sales count. mkt: do sales through Etsy, Amazon and the like count toward the threshold?
export const CHECKED = '2026-12-29';
const r = (name, amt, period, base, mkt, o = {}) => ({ name, amt, period, base, mkt, ...o });
export const RULES = {
  AL: r('Alabama', 250000, 'p', 'retail', false), AK: r('Alaska', 100000, 'cp', 'gross', true, { note: 'No state sales tax. Many cities and boroughs share one threshold and one filing system.' }),
  AZ: r('Arizona', 100000, 'cp', 'gross', false), AR: r('Arkansas', 100000, 'cp', 'taxable', false, { tx: 200 }), CA: r('California', 500000, 'cp', 'goods', true), CO: r('Colorado', 100000, 'cp', 'retail', false),
  CT: r('Connecticut', 100000, 'ct', 'retail', true, { tx: 200, both: true }), DC: r('District of Columbia', 100000, 'cp', 'retail', true, { tx: 200 }), FL: r('Florida', 100000, 'p', 'taxable', false), GA: r('Georgia', 100000, 'cp', 'retail', false, { tx: 200 }),
  HI: r('Hawaii', 100000, 'cp', 'gross', true, { tx: 200 }), ID: r('Idaho', 100000, 'cp', 'gross', true), IL: r('Illinois', 100000, 'r12', 'retail', false, { note: 'The 200-order test ended January 1, 2026.' }), IN: r('Indiana', 100000, 'cp', 'gross', false),
  IA: r('Iowa', 100000, 'cp', 'gross', true), KS: r('Kansas', 100000, 'cp', 'gross', true), KY: r('Kentucky', 100000, 'cp', 'gross', true, { note: 'The 200-order test ended August 1, 2026. If you passed 200 orders before then, ask whether you still owe for that time.', differ: 'One older table still lists the 200-order test.' }),
  LA: r('Louisiana', 100000, 'cp', 'gross', false, { differ: 'Sources differ on gross or retail sales.' }), ME: r('Maine', 100000, 'cp', 'gross', false), MD: r('Maryland', 100000, 'cp', 'gross', true, { tx: 200 }), MA: r('Massachusetts', 100000, 'cp', 'gross', false),
  MI: r('Michigan', 100000, 'p', 'gross', true, { tx: 200 }), MN: r('Minnesota', 100000, 'r12', 'retail', true, { tx: 200 }), MS: r('Mississippi', 250000, 'r12', 'gross', false), MO: r('Missouri', 100000, 'r12', 'taxable', true),
  NE: r('Nebraska', 100000, 'cp', 'retail', true, { tx: 200 }), NV: r('Nevada', 100000, 'cp', 'retail', true, { tx: 200 }), NJ: r('New Jersey', 100000, 'cp', 'gross', true, { tx: 200 }), NM: r('New Mexico', 100000, 'p', 'taxable', false),
  NY: r('New York', 500000, 'q4', 'goods', true, { tx: 101, both: true }), NC: r('North Carolina', 100000, 'cp', 'gross', true), ND: r('North Dakota', 100000, 'cp', 'taxable', false), OH: r('Ohio', 100000, 'cp', 'retail', true, { tx: 200 }), OK: r('Oklahoma', 100000, 'cp', 'taxable', false),
  PA: r('Pennsylvania', 100000, 'cp', 'gross', true, { differ: 'Sources differ on the period (last calendar year, or the last 12 months) and one gives no rule for marketplace sales, so both are counted here.' }),
  RI: r('Rhode Island', 100000, 'p', 'gross', true, { tx: 200 }), SC: r('South Carolina', 100000, 'cp', 'gross', true), SD: r('South Dakota', 100000, 'cp', 'gross', true), TN: r('Tennessee', 100000, 'r12', 'retail', false), TX: r('Texas', 500000, 'r12', 'gross', true),
  UT: r('Utah', 100000, 'cp', 'gross', false, { note: 'The 200-order test ended July 1, 2025.' }), VT: r('Vermont', 100000, 'q4', 'gross', true, { tx: 200 }), VA: r('Virginia', 100000, 'cp', 'retail', false, { tx: 200 }), WA: r('Washington', 100000, 'cp', 'gross', true),
  WV: r('West Virginia', 100000, 'cp', 'gross', true, { tx: 200 }), WI: r('Wisconsin', 100000, 'cp', 'gross', true), WY: r('Wyoming', 100000, 'cp', 'gross', false),
  DE: { name: 'Delaware', none: true }, MT: { name: 'Montana', none: true }, NH: { name: 'New Hampshire', none: true }, OR: { name: 'Oregon', none: true },
};
export const BASE = { gross: 'all sales, exempt ones included', retail: 'retail sales (not wholesale)', taxable: 'taxable sales only', goods: 'sales of physical goods' };
export const PERIOD = { cp: 'this calendar year or last', p: 'last calendar year', r12: 'any 12 months', q4: 'the last four quarters', ct: '12 months ending September 30' };
// column, row on the tile map
export const TILES = { AK: [0, 0], ME: [10, 0], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], WI: [6, 1], MI: [6, 2], NY: [8, 2], RI: [9, 2], MA: [10, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };
