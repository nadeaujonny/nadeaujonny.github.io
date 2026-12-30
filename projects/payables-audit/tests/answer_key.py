"""A second, separate build of every test in app/core.js, in Python with pandas and SciPy.
Makes 40 small random ledgers where coincidences are common, works out the expected findings, and saves both to answer_key.json.
Run: python3 tests/answer_key.py"""
import datetime as dt
import json
import math
import pathlib
import random
import re

import numpy as np
import pandas as pd
from scipy import stats
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

RANK = {"same": 3, "typo": 2, "vendor": 2, "amount": 1}
EXPANSION = {0.99: 1.9, 0.95: 1.6, 0.9: 1.5, 0.85: 1.4, 0.8: 1.3, 0.75: 1.25, 0.7: 1.2}


def clean_id(s):
    t = re.sub(r"[^A-Z0-9]", "", str(s).upper())
    return re.sub(r"^0+(?=.)", "", t)


def look_id(s):
    t = re.sub(r"^([A-Z]*?)[O0]+(?=\d)", r"\1", clean_id(s))
    t = re.sub(r"[IL]", "1", t.replace("O", "0"))
    return re.sub(r"^0+(?=.)", "", t)


def clean_vendor(s):
    t = re.sub(r"[^A-Z0-9 ]", " ", str(s).upper().replace("&", " AND "))
    t = re.sub(r"\b(THE|INC|INCORPORATED|LLC|LTD|CORP|CORPORATION|CO|COMPANY)\b", " ", t)
    return re.sub(r"\s+", " ", t).strip() or str(s).upper()


def osa(a, b):
    """Edit distance where swapping two neighbours counts as one step."""
    d = [[max(i, j) if 0 in (i, j) else 0 for j in range(len(b) + 1)] for i in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] != b[j - 1]))
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
    return d[-1][-1]


def similar(a, b):
    if a == b:
        return False
    long, short = (a, b) if len(a) >= len(b) else (b, a)
    if len(long) != len(short):
        if len(long) - len(short) <= 2 and (long.startswith(short) or long.endswith(short)):
            return True
        return osa(a, b) == 1
    if osa(a, b) != 1:
        return False
    diff = [k for k in range(len(a)) if a[k] != b[k]]
    return True if len(diff) == 2 else (diff[0] < len(a) - 1 and len(a) >= 4)


def read(rows):
    d = pd.DataFrame(rows, columns=["invoice", "vendor", "date", "amount", "entered_by", "po"])
    d["row"] = np.arange(len(d))
    d["cents"] = (d.amount * 100).round().astype(int)
    d["day"] = pd.to_datetime(d.date).map(lambda t: t.toordinal())
    d["look"], d["vkey"] = d.invoice.map(look_id), d.vendor.map(clean_vendor)
    return d[d.cents > 0].reset_index(drop=True), d[d.cents < 0].reset_index(drop=True)


def duplicates(items, credits, days=14, other_days=90):
    edges = []
    for _, g in items[items.look != ""].groupby(["vkey", "look", "cents"]):
        edges += [(g.index[0], k, "same") for k in g.index[1:]]
    for _, g in items.groupby(["vkey", "cents"]):
        recurring = g.look[g.look != ""].nunique() >= 3
        for a in g.index:
            for b in g.index:
                if a < b and (g.look[a] != g.look[b] or g.look[a] == "") and abs(g.day[a] - g.day[b]) <= days:
                    sim = bool(g.look[a]) and bool(g.look[b]) and similar(g.look[a], g.look[b])
                    if sim or not recurring:
                        edges.append((a, b, "typo" if sim else "amount"))
    for _, g in items[items.look.str.len() >= 4].groupby(["look", "cents"]):
        edges += [(a, b, "vendor") for a in g.index for b in g.index if a < b and g.vkey[a] != g.vkey[b] and abs(g.day[a] - g.day[b]) <= other_days]
    if not edges:
        return []
    n = len(items)
    _, label = connected_components(coo_matrix((np.ones(len(edges)), ([e[0] for e in edges], [e[1] for e in edges])), shape=(n, n)), directed=False)
    kind = {}
    for a, _, k in edges:
        kind[label[a]] = max(kind.get(label[a], k), k, key=RANK.get)
    used, out = set(), []
    for lab in sorted(kind, key=lambda l: np.flatnonzero(label == l)[0]):
        g = items[label == lab].sort_values(["day", "row"])
        first, reversed_ = g.iloc[0], 0
        for _, x in g.iloc[1:].iterrows():
            c = credits[(~credits.row.isin(used)) & (credits.cents == -x.cents) & (credits.vkey == x.vkey) & (credits.day >= first.day)]
            if len(c):
                used.add(c.row.iloc[0]); reversed_ += 1
        out.append(dict(rows=sorted(g.row.tolist()), kind=kind[lab], reversed=reversed_, two=bool(kind[lab] != "vendor" and g.vendor.str.upper().nunique() > 1),
                        exposure=round(float(first.amount) * max(0, len(g) - 1 - reversed_), 2)))
    return out


def splits(items, limit, skip, days=3):
    has_by, has_po = bool((items.entered_by != "").any()), bool((items.po != "").any())
    possible, out = 2 + has_by + has_po, []
    for _, g in items[(items.amount < limit) & ~items.row.isin(skip)].groupby("vkey"):
        g = g.sort_values(["day", "row"]).reset_index(drop=True)
        a = 0
        while a < len(g):
            w = g[(g.index >= a) & (g.day - g.day[a] <= days)]
            if len(w) >= 2 and w.amount.sum() >= limit and w.amount.max() >= limit / 2:
                nums = [max(re.findall(r"\d+", s), key=len, default=None) for s in w.invoice]
                signs = []
                if w.day.nunique() == 1:
                    signs.append("same day")
                if all(nums):
                    v = sorted(int(x) for x in nums)
                    if v[-1] - v[0] <= len(v) and len(set(v)) == len(v):
                        signs.append("numbers in a row")
                if has_by and w.entered_by.iloc[0] and w.entered_by.nunique() == 1:
                    signs.append("one person")
                if has_po and (w.po == "").all():
                    signs.append("no PO")
                out.append(dict(rows=sorted(w.row.tolist()), sum=round(float(w.amount.sum()), 2), signs=signs, strong=len(signs) >= min(3, possible)))
                a = w.index[-1] + 1
            else:
                a += 1
    return out


def unusual(pop, key, flag, alpha=.01):
    named, out = pop[pop[key] != ""], []
    groups = named.groupby(key)
    for name, g in groups:
        k, n, rest = int(flag[g.index].sum()), len(g), len(pop) - len(g)
        if k < 3 or rest == 0:
            continue
        p = (int(flag[pop.index].sum()) - k) / rest
        chance = min(1.0, float(stats.binom.sf(k - 1, n, p)) * groups.ngroups) if 0 < p < 1 else (0.0 if p <= 0 else 1.0)
        if chance < alpha:
            out.append(dict(name=name, k=k, n=n, chance=chance))
    return sorted(out, key=lambda r: r["chance"])


def benford(items):
    d = items[items.amount >= 10]
    two = d.cents.astype(str).str[:2].astype(int)
    n, res = len(d), {}
    for name, digits, obs in (("first", range(1, 10), two // 10), ("pair", range(10, 100), two)):
        e = np.array([math.log10(1 + 1 / k) for k in digits])
        c = np.array([(obs == k).sum() for k in digits])
        chi = float(((c - n * e) ** 2 / (n * e)).sum()) if n else 0.0
        z = np.sign(c / max(n, 1) - e) * np.maximum(0, np.abs(c / max(n, 1) - e) - 1 / (2 * max(n, 1))) / np.sqrt(e * (1 - e) / max(n, 1))
        res[name] = dict(chi=chi, mad=float(np.abs(c / max(n, 1) - e).mean()), p=float(stats.chi2.sf(chi, len(e) - 1)), counts=c.tolist(), z=z.round(6).tolist())
        if name == "pair":
            res["spikes"] = sorted(int(k) for k, zz, cc, ee in zip(digits, z, c, e) if zz > 3.3 and cc - n * ee >= 5)
    return res | dict(n=n)


def outliers(items, cut=3.5, min_count=8):
    out = []
    for _, g in items.groupby("vkey"):
        if len(g) < min_count:
            continue
        lg = np.log(g.amount.to_numpy())
        med = np.median(lg); mad = np.median(np.abs(lg - med)); times = g.amount.to_numpy() / math.exp(med)
        z = .6745 * (lg - med) / mad if mad > 0 else np.where(times >= 5, np.inf, 0)
        out += g.row[(z > cut) & (times >= 3)].tolist()
    return sorted(out)


def factor(conf, k=0):
    return float(stats.chi2.ppf(conf, 2 * (k + 1)) / 2)


def sample(items, conf, tolerable, expected, start, audited):
    book, room = float(items.amount.sum()), tolerable - expected * EXPANSION[conf]
    interval = room / factor(conf)
    key, rest = items[items.amount >= interval], items[items.amount < interval]
    cum = rest.amount.cumsum().to_numpy()
    points = start * interval + interval * np.arange(int(cum[-1] // interval) + 2) if len(cum) else []
    picks = rest.iloc[sorted({int(np.searchsorted(cum, p, side="right")) for p in points if p < cum[-1]})] if len(cum) else rest
    err = lambda g: (g.amount - g.row.map(lambda r: audited.get(r, np.nan)).fillna(g.amount)).to_numpy()
    key_err, taints = float(np.maximum(err(key), 0).sum()), sorted((t for t in np.maximum(err(picks), 0) / picks.amount.to_numpy() if t > 0), reverse=True)
    projected, basic = sum(t * interval for t in taints), factor(conf) * interval
    allowance = sum(t * interval * (factor(conf, k + 1) - factor(conf, k) - 1) for k, t in enumerate(taints))
    return dict(n=math.ceil(book / interval), interval=interval, key=sorted(key.row.tolist()), picks=sorted(picks.row.tolist()), projected=projected, basic=basic, allowance=allowance,
                upper=key_err + projected + basic + allowance, key_err=key_err)


def ledger(rng, n, limit):
    names = ["Acme Supply", "ACME SUPPLY INC.", "Acme Supply Co", "Birch & Lane", "Birch and Lane LLC", "Corvid Metals", "Corvid Metal", "Dune Freight", "The Elm Company", "Elm"]
    people, base, rows = ["Ana", "Bo", "Cy", ""], dt.date(2026, 3, 2), []
    amounts = [450.0, 1200.0, 2400.0, 2600.0, 3000.0, 4800.0, 4990.0, 5000.0, 5100.0, 7000.0, 12.5, 9.99]
    for _ in range(n):
        num = rng.choice([1001, 1002, 1010, 1100, 4417, 4471, 20031, 88, 7])
        inv = rng.choice([f"{num}", f"INV-{num}", f"INV-{num:06d}", f"inv{num}", f"{num}A", f"{num}-R", f"IN{num}".replace("0", "O", 1), f"{num}".replace("1", "l", 1), f"{num}{rng.randint(0, 9)}", ""])
        amt = rng.choice(amounts) if rng.random() < .55 else round(math.exp(rng.gauss(7.3, 1.1)), 2)
        if rng.random() < .04:
            amt = -amt
        rows.append([inv, rng.choice(names), (base + dt.timedelta(days=rng.randint(0, 110))).isoformat(), amt, rng.choice(people), rng.choice(["", "", "PO1"])])
    habits = rng.random() < .6                      # some ledgers have a person and two vendors that behave differently from the rest
    for k in range(n // 3 if habits else 0):
        day = base + dt.timedelta(days=rng.randint(0, 110))
        kind = rng.choice(["limit", "weekend", "round", "steady", "steady", "steady"])
        if kind == "limit":
            rows.append([f"L{k}", rng.choice(names), day.isoformat(), round(limit * rng.uniform(.951, .999), 2), "Cy", ""])
        elif kind == "weekend":
            rows.append([f"W{k}", rng.choice(names), (day + dt.timedelta(days=5 - day.weekday())).isoformat(), round(math.exp(rng.gauss(6, 1)), 2), "Bo", ""])
        elif kind == "round":
            rows.append([f"R{k}", "Fathom Consulting", day.isoformat(), rng.choice([1000.0, 2000.0, 3000.0, 1500.5]), "Ana", ""])
        else:
            rows.append([f"S{k}", "Gantry Utilities", day.isoformat(), round(rng.gauss(300, 12) * (rng.choice([9, 12, 30]) if rng.random() < .08 else 1), 2), "Ana", ""])
    rng.shuffle(rows)
    return rows


def main():
    rng, out = random.Random(11), []
    for t in range(40):
        limit = rng.choice([5000, 5000, 2500])
        rows = ledger(rng, rng.choice([30, 80, 150, 260]), limit)
        if t % 10 == 0:
            rows = [[r[0], r[1], r[2], r[3], "", ""] for r in rows]          # a ledger with no people and no PO numbers
        items, credits = read(rows)
        dup = duplicates(items, credits)
        skip = {r for g in dup if g["kind"] == "same" for r in items[items.row.isin(g["rows"])].sort_values(["day", "row"]).row.tolist()[1:]}
        around = items[(items.amount >= limit / 2) & (items.amount < limit * 1.5)]
        under = (items.amount >= limit * (1 - .05)) & (items.amount < limit)
        big = items[items.amount >= 1000]
        is_round = (items.cents >= 100000) & (items.cents % 100000 == 0)
        wk = items.day.map(lambda o: dt.date.fromordinal(o).weekday() >= 5)
        conf, tol = rng.choice([.95, .9, .8]), float(items.amount.sum()) * rng.choice([.05, .1, .3])
        exp_, start = tol * rng.choice([0, 0, .1]), rng.random()
        audited = {int(r): round(float(a) * rng.choice([0, .5, .9, 1.2]), 2) for r, a in zip(items.row, items.amount) if rng.random() < .06}
        out.append(dict(rows=rows, limit=limit, conf=conf, tolerable=tol, expected=exp_, start=start, audited=audited, expect=dict(
            dup=dup, splits=splits(items, limit, skip), below=int(under.sum()), above=int(((items.amount >= limit) & (items.amount < limit * 1.05)).sum()),
            near_people=unusual(around, "entered_by", under), near_vendors=unusual(around, "vkey", under), benford=benford(items),
            round=dict(count=int(is_round.sum()), vendors=unusual(big, "vkey", is_round)), weekend=dict(count=int(wk.sum()), people=unusual(items, "entered_by", wk)),
            outliers=outliers(items), sample=sample(items, conf, tol, exp_, start, audited))))
    facts = dict(ledgers=len(out), rows=sum(len(x["rows"]) for x in out), dup_groups=sum(len(x["expect"]["dup"]) for x in out), split_groups=sum(len(x["expect"]["splits"]) for x in out),
                 flagged_people=sum(len(x["expect"]["near_people"]) + len(x["expect"]["weekend"]["people"]) for x in out), outliers=sum(len(x["expect"]["outliers"]) for x in out),
                 kinds={k: sum(g["kind"] == k for x in out for g in x["expect"]["dup"]) for k in RANK}, reversed=sum(g["reversed"] for x in out for g in x["expect"]["dup"]),
                 sample_picks=sum(len(x["expect"]["sample"]["picks"]) + len(x["expect"]["sample"]["key"]) for x in out))
    pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(dict(facts=facts, ledgers=out), separators=(",", ":"), default=float))
    print(facts)


if __name__ == "__main__":
    main()
