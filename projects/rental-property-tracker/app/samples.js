/* samples.js - a made-up year for two small rental properties: a duplex and a fourplex.
   Every name, address and number here is invented. */
(function (root, factory) {
  const C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.SBCommon;
  const api = factory(C);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RentalSamples = api;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  function build(year) {
    year = year || 2026;
    const Y = m => `${year}-${C.pad(m)}`;
    const D = (m, d) => `${Y(m)}-${C.pad(d)}`;
    const properties = [
      { id: 'p1', name: 'Maple Street Duplex', value: 780000, invested: 205000, loan: 338000, units: [{ id: 'u1', name: 'Unit A', rent: 2150 }, { id: 'u2', name: 'Unit B', rent: 2195 }] },
      { id: 'p2', name: 'Oak Court Fourplex', value: 1050000, invested: 290000, loan: 565000, units: [{ id: 'u3', name: '#1', rent: 1695 }, { id: 'u4', name: '#2', rent: 1725 }, { id: 'u5', name: '#3', rent: 1795 }, { id: 'u6', name: '#4', rent: 1750 }] }
    ];
    const leases = [
      { id: 'l1', unitId: 'u1', tenant: 'Okafor', start: `${year - 1}-09-01`, end: `${year + 1}-08-31`, rent: 2150, deposit: 2150, dueDay: 1 },
      { id: 'l2', unitId: 'u2', tenant: 'Brandt', start: `${year - 2}-07-01`, end: D(6, 30), rent: 2050, deposit: 2050, dueDay: 1 },
      { id: 'l3', unitId: 'u2', tenant: 'Nguyen', start: D(8, 15), end: `${year + 1}-08-14`, rent: 2195, deposit: 2195, dueDay: 1 },
      { id: 'l4', unitId: 'u3', tenant: 'Haddad', start: `${year - 1}-03-01`, end: '', rent: 1695, deposit: 1700, dueDay: 1 },
      { id: 'l5', unitId: 'u4', tenant: 'Pereira', start: `${year - 1}-11-01`, end: D(10, 31), rent: 1725, deposit: 1725, dueDay: 1 },
      { id: 'l6', unitId: 'u4', tenant: 'Kowalski', start: D(11, 1), end: `${year + 1}-10-31`, rent: 1795, deposit: 1795, dueDay: 1 },
      { id: 'l7', unitId: 'u5', tenant: 'Santos', start: `${year - 3}-05-01`, end: '', rent: 1650, deposit: 1500, dueDay: 1, lateFee: 75, graceDays: 5 },
      { id: 'l8', unitId: 'u6', tenant: 'Ibrahim', start: `${year - 1}-06-01`, end: `${year + 1}-05-31`, rent: 1750, deposit: 1750, dueDay: 1 }
    ];
    const txns = [];
    let n = 0;
    const add = (date, propId, unitId, cat, amount, memo) => txns.push({ id: 's' + (n++), date, propId, unitId, cat, amount: Math.round(amount * 100) / 100, memo: memo || '' });
    // rent
    for (let m = 1; m <= 12; m++) {
      add(D(m, 1), 'p1', 'u1', 'rent', 2150, 'Rent - Okafor');
      if (m <= 6) add(D(m, 2), 'p1', 'u2', 'rent', 2050, 'Rent - Brandt');
      if (m === 8) add(D(8, 15), 'p1', 'u2', 'rent', Math.round(2195 * 17 / 31 * 100) / 100, 'Prorated rent - Nguyen');
      if (m >= 9) add(D(m, 1), 'p1', 'u2', 'rent', 2195, 'Rent - Nguyen');
      add(D(m, 1), 'p2', 'u3', 'rent', 1695, 'Rent - Haddad');
      if (m <= 10) add(D(m, 3), 'p2', 'u4', 'rent', 1725, 'Rent - Pereira');
      if (m >= 11) add(D(m, 1), 'p2', 'u4', 'rent', 1795, 'Rent - Kowalski');
      // #3 pays late in March, part of October, catches up in November, nothing yet for December
      if (m === 3) { add(D(3, 12), 'p2', 'u5', 'rent', 1650, 'Rent - Santos (late)'); add(D(3, 12), 'p2', 'u5', 'late_fee', 75, 'Late fee'); }
      else if (m === 10) add(D(10, 4), 'p2', 'u5', 'rent', 1000, 'Partial rent - Santos');
      else if (m === 11) add(D(11, 2), 'p2', 'u5', 'rent', 2300, 'Rent plus October balance - Santos');
      else if (m !== 12) add(D(m, 1), 'p2', 'u5', 'rent', 1650, 'Rent - Santos');
      add(D(m, 2), 'p2', 'u6', 'rent', 1750, 'Rent - Ibrahim');
      add(D(m, 28), 'p2', '', 'other_income', 120 + (m * 7) % 45, 'Laundry machines');
      // mortgages: interest falls and principal rises each month
      const i1 = 1455 - m * 3.2, i2 = 2410 - m * 5.1;
      add(D(m, 5), 'p1', '', 'mortgage_interest', i1, 'Mortgage - interest part');
      add(D(m, 5), 'p1', '', 'mortgage_principal', 2150 - i1, 'Mortgage - principal part');
      add(D(m, 5), 'p2', '', 'mortgage_interest', i2, 'Mortgage - interest part');
      add(D(m, 5), 'p2', '', 'mortgage_principal', 3600 - i2, 'Mortgage - principal part');
      add(D(m, 10), 'p1', '', 'cleaning', 120, 'Gardener');
      add(D(m, 12), 'p2', '', 'utilities', 395 + (m % 4) * 12, 'Water, sewer and trash');
      add(D(m, 6), 'p2', '', 'management', 0.08 * (1695 + 1725 + 1750 + (m === 12 ? 0 : 1650)), 'Management fee 8%');
      if (m % 3 === 0) add(D(m, 20), 'p2', '', 'supplies', 60 + m * 3, 'Light bulbs, filters, smoke alarm batteries');
    }
    add(D(2, 1), 'p1', '', 'insurance', 1640, 'Landlord policy, annual');
    add(D(1, 15), 'p2', '', 'insurance', 3280, 'Landlord policy, annual');
    add(D(4, 10), 'p1', '', 'taxes', 4120, 'Property tax, first installment');
    add(D(12, 10), 'p1', '', 'taxes', 4120, 'Property tax, second installment');
    add(D(4, 10), 'p2', '', 'taxes', 6450, 'Property tax, first installment');
    add(D(12, 10), 'p2', '', 'taxes', 6450, 'Property tax, second installment');
    add(D(3, 18), 'p1', 'u1', 'repairs', 1380, 'Water heater replaced');
    add(D(7, 3), 'p1', 'u2', 'cleaning', 450, 'Move-out cleaning');
    add(D(7, 9), 'p1', 'u2', 'repairs', 920, 'Paint and patch between tenants');
    add(D(7, 11), 'p1', 'u2', 'advertising', 59, 'Listing ad');
    add(D(7, 20), 'p1', 'u2', 'deposit_out', 1850, 'Deposit returned - Brandt (200 kept for damage)');
    add(D(8, 15), 'p1', 'u2', 'deposit_in', 2195, 'Deposit - Nguyen');
    add(D(4, 22), 'p2', 'u4', 'repairs', 260, 'Plumber - kitchen drain');
    add(D(11, 8), 'p2', 'u6', 'repairs', 540, 'HVAC service call');
    add(D(10, 28), 'p2', 'u4', 'cleaning', 380, 'Turnover cleaning');
    add(D(11, 20), 'p2', 'u4', 'deposit_out', 1725, 'Deposit returned - Pereira');
    add(D(11, 1), 'p2', 'u4', 'deposit_in', 1795, 'Deposit - Kowalski');
    add(D(9, 14), 'p2', '', 'capital', 14800, 'New roof');
    add(D(2, 27), 'p2', '', 'professional', 650, 'Tax preparer, prior year');
    add(D(5, 9), 'p1', '', 'auto_travel', 46.2, 'Mileage to property for inspections');
    add(D(12, 31), 'p1', '', 'depreciation', 12400, 'Depreciation (from your tax preparer)');
    add(D(12, 31), 'p2', '', 'depreciation', 18900, 'Depreciation (from your tax preparer)');
    txns.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    return { properties, leases, txns, year };
  }
  return { build };
});
