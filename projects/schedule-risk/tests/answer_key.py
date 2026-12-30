"""Answer key for the schedule engine, written separately in Python.

Dates: walks a real calendar day by day, starting each task on the first morning its links allow.
Slack: delays one task at a time by 1, 2, 3... days until the project finish moves.
Simulation: numpy with its own random numbers, compared within sampling error.
Run: python3 tests/answer_key.py   (writes answer_key.json; needs numpy and scipy)
"""
import datetime as dt
import json
import pathlib
import random

import numpy as np
from scipy import stats

START = dt.date(2026, 11, 2)


def workdays(holidays, n=1500):
    out, d = [], START
    while len(out) < n:
        if d.weekday() < 5 and d not in holidays:
            out.append(d)
        d += dt.timedelta(1)
    return out


def walk(tasks, days, now=None, delay=None):
    """Repeat full sweeps over the list until no start date moves. Slow and simple on purpose."""
    first = lambda d: next(i for i, x in enumerate(days) if x >= d)
    s = {t["id"]: 0 for t in tasks}
    fixed = {}
    dur = {}
    for t in tasks:
        dur[t["id"]] = t["likely"]
        if now is not None and t["af"]:
            fixed[t["id"]] = (first(t["as"]), first(t["af"]) + 1)
        elif now is not None and t["as"]:
            fixed[t["id"]] = (first(t["as"]), now + t["left"])
    end = lambda i: fixed[i][1] if i in fixed else s[i] + dur[i]
    beg = lambda i: fixed[i][0] if i in fixed else s[i]
    while True:
        moved = False
        for t in tasks:
            i = t["id"]
            if i in fixed:
                continue
            want = max([0, now or 0] + [{"FS": end(p) + g, "SS": beg(p) + g, "FF": end(p) + g - dur[i]}[k] for p, k, g in t["links"]] + ([first(t["snet"])] if t["snet"] else []))
            if delay and delay[0] == i:
                want += delay[1]
            if want != s[i]:
                s[i], moved = want, True
        if not moved:
            return {t["id"]: (beg(t["id"]), end(t["id"])) for t in tasks}


def make(rng):
    hol = {START + dt.timedelta(rng.randrange(120)) for _ in range(4)}
    days, tasks, n = workdays(hol, 700), [], rng.randint(4, 14)
    for k in range(n):
        lk = rng.randint(1, 9)
        links = [(f"T{p}", rng.choice(["FS", "FS", "FS", "SS", "FF"]), rng.choice([0, 0, 0, 2, 3])) for p in rng.sample(range(k), min(k, rng.randint(0, 3)))]
        tasks.append(dict(id=f"T{k}", low=max(1, lk - rng.randint(0, 3)), likely=lk, high=lk + rng.randint(0, 8), links=links, snet=days[rng.randrange(25)] if rng.random() < 0.15 else None, **{"as": None, "af": None, "left": None}))
    plan, now = walk(tasks, days), rng.randint(3, 20)
    for t in tasks:  # give status to work that would have begun, in an order that makes sense
        b, e = plan[t["id"]]
        if all(next(x for x in tasks if x["id"] == p)["af"] for p, _, _ in t["links"]) and b < now:
            t["as"] = days[b]
            if e + 1 <= now:
                t["af"] = days[e if rng.random() < 0.4 else e - 1]
            else:
                t["left"] = rng.randint(1, 6)
    return hol, days, tasks, now


iso = lambda d: d.isoformat() if d else ""
cases, rng = [], random.Random(4)
while len(cases) < 300:
    hol, days, tasks, now = make(rng)
    out = dict(start=iso(START), holidays=[iso(d) for d in hol], asOf=iso(days[now]))
    out["tasks"] = [dict(id=t["id"], task=t["id"], low=t["low"], likely=t["likely"], high=t["high"], after=", ".join(p + (k if k != "FS" or g else "") + (f"+{g}" if g else "") for p, k, g in t["links"]), start_no_earlier=iso(t["snet"]), actual_start=iso(t["as"]), actual_finish=iso(t["af"]), days_left=t["left"] or "") for t in tasks]
    rng.shuffle(out["tasks"])
    for name, at in (("plan", None), ("status", now)):
        w = walk(tasks, days, at)
        end = max(e for _, e in w.values())
        slack = {}
        for t in tasks:
            if at is not None and t["as"]:
                continue
            k = 0
            while k < 80 and max(e for _, e in walk(tasks, days, at, (t["id"], k + 1)).values()) == end:
                k += 1
            slack[t["id"]] = k
        out[name] = dict(end=end, finish=iso(days[end - 1]), tasks={i: [iso(days[b]), iso(days[max(b, e - 1)])] for i, (b, e) in w.items()}, slack=slack)
    cases.append(out)

# simulation, from the plan, on 12 of the cases
R, gen = 40000, np.random.default_rng(3)
for c in cases[:12]:
    ts, S, E, D = {t["id"]: t for t in c["tasks"]}, {}, {}, {}
    days = workdays({dt.date.fromisoformat(h) for h in c["holidays"]}, 700)
    for k in range(len(ts)):
        t = ts[f"T{k}"]
        d = np.full(R, float(t["likely"])) if t["low"] == t["high"] else gen.triangular(t["low"], t["likely"], t["high"], R)
        s = np.full(R, 0.0 if not t["start_no_earlier"] else days.index(dt.date.fromisoformat(t["start_no_earlier"])))
        for p in filter(None, t["after"].split(", ")):
            ref, lag = (p.split("+") + ["0"])[:2]
            kind = ref[-2:] if ref[-2:] in ("FS", "SS", "FF") else "FS"
            q = ref.removesuffix(kind)
            s = np.maximum(s, {"FS": lambda: E[q], "SS": lambda: S[q], "FF": lambda: E[q] - d}[kind]() + float(lag))
        S[t["id"]], E[t["id"]], D[t["id"]] = s, s + d, d
    end = np.max(list(E.values()), axis=0)
    c["sim"] = dict(mean=end.mean(), sd=end.std(), p50=np.quantile(end, 0.5), p80=np.quantile(end, 0.8), p95=np.quantile(end, 0.95))

tri = [[u, a, b, c, stats.triang.ppf(u, (b - a) / (c - a), a, c - a)] for a, b, c in ((1, 2, 9), (3, 3, 5), (2, 8, 8)) for u in (0.01, 0.2, 0.5, 0.77, 0.99)]
pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(dict(cases=cases, triangle=tri)))
print(len(cases), "projects,", sum(len(c["tasks"]) for c in cases), "tasks")
