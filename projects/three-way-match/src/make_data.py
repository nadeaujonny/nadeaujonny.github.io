"""Make six months of purchase orders, receipts and invoices for a made-up distributor, with planted problems.

Writes data/*.csv and data/answer_key.csv (one row per planted exception). Same seed, same files.
"""
import csv
import datetime as dt
import pathlib
import random

R = random.Random(41)
D = pathlib.Path(__file__).resolve().parent.parent / "data"
START, AS_OF = dt.date(2026, 7, 1), dt.date(2026, 12, 31)
NAMES = ["Ardent Supply", "Bluffview Paper", "Calder Tools", "Driftwood Packaging", "Eastline Electric", "Fairmont Safety", "Greystone Janitorial",
         "Hartwell Lighting", "Inland Pallet", "Jarvis Industrial", "Kingsley Office", "Longmeadow Tape", "Midvale Hardware", "Norcross Labels",
         "Oakhurst Filters", "Prescott Hose", "Quill Ridge Print", "Rosedale Abrasives"]
STEEP, CREEP = "Jarvis Industrial", "Eastline Electric"   # one bills 4-8% high, one bills 1.2-1.9% high every time
vendors = [(f"V{101 + i}", n, R.choice([30, 30, 45, 60])) for i, n in enumerate(NAMES)]
weekday = lambda d: d + dt.timedelta(days=(7 - d.weekday()) if d.weekday() > 4 else 0)
po, rec, inv, key = [], [], [], []
n_po, n_rec, serial = 4001, 7001, {v[0]: R.randint(1000, 9000) for v in vendors}


def bill(v, p, line, date, qty, price, number=None):
    if number is None:
        serial[v] += R.randint(1, 9)
        number = f"{v[1:]}-{serial[v]}"
    inv.append([number, v, p, line, date, qty, round(price, 2)])
    return number


for _ in range(230):
    vid, name, terms = R.choices(vendors, weights=[3 if v[1] in (STEEP, CREEP) else 2 for v in vendors])[0]
    d = weekday(START + dt.timedelta(days=R.randint(0, 165)))
    for line in range(1, R.choice([1, 1, 2, 3]) + 1):
        qty, price = R.choice([10, 20, 25, 40, 50, 100, 120, 200]), round(R.uniform(4, 180), 2)
        po.append([n_po, line, vid, d, qty, price])
        got = weekday(d + dt.timedelta(days=R.randint(6, 30)))
        mult = 1 + R.uniform(.04, .08) if name == STEEP and R.random() < .8 else 1 + R.uniform(.012, .019) if name == CREEP else 1
        paid = round(price * mult, 2)
        why = "Price over PO" if paid > price * 1.02 else None
        roll = R.random()
        if got > AS_OF - dt.timedelta(days=3):
            continue
        split = roll < .10
        parts = [qty // 2, qty - qty // 2] if split else [qty]
        for k, q in enumerate(parts):
            when = weekday(got + dt.timedelta(days=12 * k))
            if when > AS_OF:
                continue
            short, billed, problem = q, q, why
            if .10 <= roll < .125:
                short, problem = q - max(1, q // 8), "Billed more than received"   # short shipment, billed in full
            elif .125 <= roll < .14:
                short, problem = 0, "Not received"
            if short:
                rec.append([n_rec, n_po, line, when, short]); n_rec += 1
            idate = weekday(when + dt.timedelta(days=R.randint(0, 6)))
            if idate > AS_OF:
                continue
            use_po = n_po
            if .14 <= roll < .152:
                use_po, problem = R.choice(["", n_po + 5000]), "No matching PO"
            num = bill(vid, use_po, line, idate, billed, paid)
            if problem:
                key.append([num, len(inv), problem])
            if .152 <= roll < .172:                                                   # sent again two weeks later
                again = weekday(idate + dt.timedelta(days=R.randint(8, 25)))
                if again <= AS_OF:
                    twist = R.choice([num, num.replace("-", ""), num + "A"])
                    bill(vid, n_po, line, again, billed, paid, twist)
                    key.append([twist, len(inv), "Possible duplicate"])
    n_po += 1

order = sorted(range(len(inv)), key=lambda i: (inv[i][4], i))                          # invoices arrive in date order
spot = {old + 1: new + 1 for new, old in enumerate(order)}
inv = [inv[i] for i in order]
key = sorted([[spot[i], num, why] for num, i, why in key])
D.mkdir(exist_ok=True)
for name, head, rows in [
    ("vendors", ["vendor", "name", "terms_days"], vendors), ("po_lines", ["po", "line", "vendor", "po_date", "qty", "unit_price"], po),
    ("receipts", ["receipt", "po", "line", "received", "qty"], sorted(rec, key=lambda r: (r[3], r[0]))),
    ("invoices", ["invoice", "vendor", "po", "line", "invoice_date", "qty", "unit_price"], inv), ("answer_key", ["row", "invoice", "problem"], key)]:
    with open(D / f"{name}.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(head); w.writerows(rows)
    print(name, len(rows))
