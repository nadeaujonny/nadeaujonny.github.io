"""Make the made-up open invoices and open bills the workbook starts from. Nothing here is real.

It plays the last 13 weeks forward: invoices go out each week, customers pay on their terms plus however late each one usually is,
bills come in and are paid when due. Whatever is still unpaid on the first day of the forecast is the open list.
Run: python3 src/make_data.py"""
import csv
import datetime as dt
import pathlib
import random

ROOT = pathlib.Path(__file__).resolve().parent.parent
rng, START = random.Random(13), dt.date(2027, 1, 4)          # week 1 starts Monday January 4, 2027
# customer, days it usually pays late, terms, share of sales
CUSTOMERS = [("Alder Retail Group", 4, 45, 18), ("Brightwater Stores", 12, 30, 14), ("Calloway Outfitters", 0, 30, 5), ("Dunmore Hardware", 21, 30, 4), ("Eastfield Co-op", -2, 30, 4), ("Fenwick & Sons", 9, 45, 8),
             ("Garrison Supply", 16, 30, 5), ("Hollis Home Centers", 6, 60, 20), ("Inverness Trading", 28, 30, 3), ("Juniper Markets", 3, 30, 7), ("Kestrel Wholesale", 11, 45, 8), ("Larkspur Garden", 7, 30, 4)]
# vendor, terms, can its bills wait a week if cash is tight
VENDORS = [("Pioneer Mills", 30, ""), ("Ridgeway Plastics", 30, "Y"), ("Summit Carton", 35, "Y"), ("Tamarack Freight", 21, ""), ("Underhill Chemical", 30, ""), ("Vantage Labels", 35, "Y"), ("Westlake Pallet", 30, "Y"),
           ("Yarrow Packaging", 30, "Y"), ("Zephyr Logistics", 21, ""), ("Anchor Tool Rental", 30, "Y"), ("Bristol Staffing", 21, ""), ("Cobalt Software", 35, "Y"), ("Dover Maintenance", 30, "Y"), ("Ember Energy", 30, "")]

ar, ap, n, m = [], [], 5100, 800
for back in range(13 * 7, 0, -1):
    sent = START - dt.timedelta(days=back)
    if sent.weekday() > 4:
        continue
    sold = 0
    while sold < 235000 / 5 * rng.uniform(.8, 1.2):                              # about $235,000 of sales a week
        name, late, terms, _ = rng.choices(CUSTOMERS, [c[3] for c in CUSTOMERS])[0]
        amount = round(rng.lognormvariate(9.1, 0.5), 2)
        sold, n = sold + amount, n + rng.randint(1, 6)
        paid_on = sent + dt.timedelta(days=terms + late + rng.randint(-3, 3) + (rng.randint(8, 30) if rng.random() < .1 else 0))   # one in ten runs later than usual
        if paid_on >= START:
            ar.append([name, f"S-{n}", sent.isoformat(), (sent + dt.timedelta(days=terms)).isoformat(), amount, ""])
    bought = 0
    while bought < 235000 * .62 / 5 * rng.uniform(.8, 1.2):                      # purchases run at 62% of sales
        name, terms, wait = rng.choice(VENDORS)
        amount = round(rng.lognormvariate(8.5, 0.6), 2)
        bought, m = bought + amount, m + rng.randint(1, 30)
        due = sent + dt.timedelta(days=terms)
        if due >= START - dt.timedelta(days=3):                                   # bills due since the last Friday payment run are still open
            ap.append([name, f"{name[:3].upper()}-{m}", due.isoformat(), amount, wait, ""])
for i in rng.sample(range(len(ar)), 3):
    ar[i][5] = "Y"                                           # in dispute: left out of the forecast
for i in rng.sample(range(len(ap)), 2):
    ap[i][5] = "Y"                                           # on hold: not paid until released
ar.sort(key=lambda r: (r[3], r[1])); ap.sort(key=lambda r: (r[2], r[1]))

for name, head, rows in (("open_invoices", ["customer", "invoice", "invoice_date", "due_date", "amount", "disputed"], ar), ("open_bills", ["vendor", "bill", "due_date", "amount", "can_wait", "on_hold"], ap),
                         ("customers", ["customer", "usual_days_late"], [[c[0], c[1]] for c in CUSTOMERS])):
    with open(ROOT / f"data/{name}.csv", "w", newline="") as f:
        csv.writer(f).writerows([head] + rows)
print(len(ar), "open invoices", round(sum(r[4] for r in ar)), "|", len(ap), "open bills", round(sum(r[3] for r in ap)))
