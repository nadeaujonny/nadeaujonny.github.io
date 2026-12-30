"""A second, separate build of the daily facts and the checks in app/core.js, in Python with pandas and NumPy.
Makes 24 small random tables with trouble mixed in, works out what every day should be flagged for, and saves both to answer_key.json.
Run: python3 tests/answer_key.py"""
import datetime as dt
import json
import pathlib
import random
import re

import numpy as np
import pandas as pd
from scipy import stats
from scipy.stats.mstats import winsorize

BLANK = re.compile(r"^(|null|na|n/a|nan|none|-)$", re.I)
START = dt.date(2026, 6, 1)


def table(rng):
    rows, n_id = [], 1000
    base = rng.choice([8, 14, 25])
    for d in range(rng.randint(45, 70)):
        date = START + dt.timedelta(days=d)
        n = max(0, round(base * (.45 if date.weekday() >= 5 else 1) * rng.uniform(.8, 1.2)))
        trouble = rng.choice(["", "", "", "", "", "", "", "half", "double", "blank", "cents", "label", "gone", "none", "neg"]) if d > 30 else ""
        today = []
        for _ in range(n):
            n_id += 1
            today.append([f"K{n_id}", date.isoformat(), rng.choice(["North", "North", "South", "East"]), rng.choice(["A", "B", "B", "B", "C"]) if rng.random() > .3 else "", round(rng.uniform(5, 80), 2), "" if rng.random() < .03 else rng.randint(1, 9)])
        if trouble == "half": today = today[: len(today) // 2]
        if trouble == "double": today = today + [list(r) for r in today]
        if trouble == "none": today = []
        for r in today:
            if trouble == "blank" and rng.random() < .5: r[5] = rng.choice(["", "NULL", "n/a"])
            if trouble == "cents": r[4] = round(r[4] * 100)
            if trouble == "label" and r[2] == "North": r[2] = rng.choice(["north", "NORTH ", "Nort"])
            if trouble == "gone" and r[2] == "North": r[2] = "South"
            if trouble == "neg" and rng.random() < .2: r[4] = -r[4]
        rows += today
    return rows


def usual(values):
    v = np.array([x for x in values if x is not None and not (isinstance(x, float) and np.isnan(x))], dtype=float)
    if len(v) < 4:
        return None
    mid = float(np.median(v))
    return mid, 1.4826 * float(np.median(np.abs(v - mid)))


def expect(rows, sens=4, weeks=8, floor=.2, null_jump=.05):
    d = pd.DataFrame(rows, columns=["id", "date", "region", "grade", "amount", "qty"]).astype(str)
    blank = d.apply(lambda col: col.str.strip().str.match(BLANK))
    d["day"] = pd.to_datetime(d.date).dt.date
    span = [d.day.min() + dt.timedelta(days=k) for k in range((d.day.max() - d.day.min()).days + 1)]
    facts = {}
    for day in span:
        g = d[d.day == day]
        f = dict(rows=len(g), repeats=int((g.id.value_counts() - 1).clip(lower=0).sum()) if len(g) else 0, blank={c: int(blank.loc[g.index, c].sum()) for c in ("id", "region", "grade", "amount", "qty")}, labels={}, num={})
        for c in ("region", "grade"):
            f["labels"][c] = g.loc[~blank.loc[g.index, c], c].str.strip().value_counts().to_dict()
        for c in ("amount", "qty"):
            v = pd.to_numeric(g.loc[~blank.loc[g.index, c], c]).to_numpy(dtype=float)
            f["num"][c] = dict(n=len(v), mid=float(stats.trim_mean(v, .1)) if len(v) else None, spread=(float(np.std(np.asarray(winsorize(v, limits=(.1, .1))), ddof=1)) if len(v) > 1 else 0.0) if len(v) else None, neg=int((v < 0).sum()))
        facts[day] = f
    out = []
    for i, day in enumerate(span):
        x, past = facts[day], [facts[span[j]] for j in range(i - 7, -1, -7)][:weeks]
        u = usual([p["rows"] for p in past])
        if not u:
            out.append(None); continue
        flags, (mid, spread) = [], u
        band = max(sens * spread, floor * mid)
        if x["rows"] == 0 and mid > 0: flags.append("missing")
        elif x["rows"] < mid - band: flags.append("low")
        elif x["rows"] > mid + band: flags.append("high")
        if x["rows"] == 0:
            out.append(flags); continue
        busy = [p for p in past if p["rows"] > 0]
        if x["repeats"] > 0: flags.append("repeat:id")
        for c in ("id", "region", "grade", "amount", "qty"):
            rates = [p["blank"][c] / p["rows"] for p in busy]
            u = usual(rates)
            if u and x["blank"][c] / x["rows"] > max(max(rates), u[0] + sens * u[1]) + null_jump: flags.append(f"blank:{c}")
        for c in ("amount", "qty"):
            me = x["num"][c]
            if not me["n"]: continue
            u = usual([p["num"][c]["mid"] for p in busy if p["num"][c]["n"]])
            if not u: continue
            spreads = [p["num"][c]["spread"] for p in busy if p["num"][c]["n"] > 1]
            typical = float(np.median(spreads)) if spreads else me["spread"]
            if abs(me["mid"] - u[0]) > max(sens * np.sqrt(u[1] ** 2 + (typical / .8) ** 2 / me["n"]), floor * abs(u[0])): flags.append(f"size:{c}")
            if me["neg"] > 0 and all(p["num"][c]["neg"] == 0 for p in busy): flags.append(f"negative:{c}")
        for c in ("region", "grade"):
            known = {}
            for p in (facts[span[j]] for j in range(i)):
                for v, n in p["labels"][c].items(): known[v] = known.get(v, 0) + n
            if not known: continue
            total, labeled = sum(known.values()), sum(x["labels"][c].values())
            flags += [f"new:{c}" for v in x["labels"][c] if v not in known]
            flags += [f"gone:{c}" for v, n in known.items() if v not in x["labels"][c] and labeled > 0 and n / total >= .05 and (1 - n / total) ** labeled < .001]
        out.append(sorted(flags))
    return dict(days=[[f["rows"], f["repeats"], f["blank"]["qty"], f["blank"]["grade"]] for f in facts.values()], flags=out)


def main():
    rng, cases = random.Random(5), []
    for _ in range(24):
        rows = table(rng)
        cases.append(dict(csv="\n".join(",".join(str(v) for v in r) for r in rows), expect=expect(rows)))
    flags = [f for c in cases for day in c["expect"]["flags"] if day for f in day]
    facts = dict(tables=len(cases), rows=sum(c["csv"].count("\n") + 1 for c in cases), days_judged=sum(sum(day is not None for day in c["expect"]["flags"]) for c in cases), days_flagged=sum(sum(bool(day) for day in c["expect"]["flags"]) for c in cases),
                 by_kind={k: sum(f.split(":")[0] == k for f in flags) for k in ("missing", "low", "high", "repeat", "blank", "size", "negative", "new", "gone")})
    pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(dict(facts=facts, cases=cases), separators=(",", ":")))
    print(facts)


if __name__ == "__main__":
    main()
