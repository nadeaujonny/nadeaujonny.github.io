"""Make data/sales.csv: a year of budget and actual sales for a made-up outdoor gear company, one row per month, product and channel."""
import csv
import pathlib
import random

R = random.Random(41)
ROOT = pathlib.Path(__file__).resolve().parent.parent
CATS = {"Packs": (["Day Pack 18", "Day Pack 26", "Trail Pack 38", "Trail Pack 52", "Summit Pack 65", "Hip Pack", "Kids Pack", "Travel Duffel"], (55, 240), .50),
        "Shelters": (["Solo Tent", "Two-Person Tent", "Four-Person Tent", "Tarp 9x9", "Bivy Sack", "Camp Shade", "Hammock Set"], (70, 420), .56),
        "Cookware": (["Pot Set", "Pan Set", "Kettle", "Mug Pair", "Camp Stove", "Stove Mini", "Utensil Roll", "Cooler 20"], (18, 160), .58),
        "Lighting": (["Headlamp 300", "Headlamp Pro", "Lantern Small", "Lantern Large", "String Lights", "Bike Light"], (22, 85), .46)}
CHANNELS = {"Big retail": (1.0, .22), "Independent shops": (.45, .12), "Online direct": (.35, .05)}
SEASON = [.7, .75, .95, 1.15, 1.3, 1.35, 1.25, 1.1, .9, .85, .95, .9]

rows, n = [], 100
for cat, (names, (lo, hi), cost) in CATS.items():
    for name in names:
        n += 1
        price = round(R.uniform(lo, hi)) - .05
        unit = round(price * cost * R.uniform(.9, 1.1), 2)
        size = R.uniform(1800, 5200) / price ** .55 * 1.6
        for ch, (w, disc) in CHANNELS.items():
            tilt = R.uniform(.8, 1.25)
            for m in range(1, 13):
                bu = max(4, round(size * w * tilt * SEASON[m - 1]))
                grow = {"Big retail": 1.06 if m < 7 else 1.21, "Independent shops": .96, "Online direct": .94}[ch]
                au = max(3, round(bu * grow * R.gauss(1, .07)))
                al = round(price * (1.03 if cat == "Packs" and m >= 4 else 1), 2)
                ad = disc + R.choice([-.005, 0, 0, .005])
                if ch == "Big retail" and cat == "Shelters" and m >= 8:
                    ad = .31 + R.choice([-.01, 0, .01])
                ac = round(unit * (1.045 if cat == "Cookware" and m >= 7 else 1) * R.uniform(.995, 1.005), 2)
                bl, bd, bc = price, disc, unit
                if name == "Headlamp Pro":      # launched in June without a budget
                    bu, bl, bd, bc = 0, "", "", ""
                    if m < 6: continue
                if name == "Stove Mini" and m >= 9:  # dropped in September
                    au, al, ad, ac = 0, "", "", ""
                rows.append([m, f"FH-{n}", name, cat, ch, bu, bl, bd, bc, au, al, ad if ad == "" else round(ad, 3), ac])
rows.sort(key=lambda r: (r[0], r[1], r[4]))
with open(ROOT / "data/sales.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow("month sku product category channel budget_units budget_list budget_discount budget_cost actual_units actual_list actual_discount actual_cost".split())
    w.writerows(rows)
print(len(rows), "rows")
