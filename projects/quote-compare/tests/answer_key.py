"""Answer key for the award: the same costs written separately, and the award found by a mixed-integer solver instead of by trying every set.

Run: python3 tests/answer_key.py   (writes answer_key.json; needs numpy and scipy)
"""
import datetime as dt
import json
import math
import pathlib
import random

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

AS_OF = 20457  # 2026-01-04 as a day number


def round_up(q, mult):
    return math.ceil(q / mult - 1e-9) * mult if mult > 1 else q


def cost(q, qty, duty):
    """Cheapest way to buy at least qty from one quote."""
    start = round_up(max(qty, q["moq"], q["breaks"][0][0]), q["mult"])
    tries = [start] + [round_up(b, q["mult"]) for b, _ in q["breaks"] if b > start]
    best = None
    for n in tries:
        price = [p for b, p in q["breaks"] if b <= n][-1]
        if best is None or n * price < best[0] - 1e-9:
            best = (n * price, n)
    return best[0] * (1 + duty) + q["nre"], best[1]


def optimum(c, fixed, k):
    """min sum c[p,s] x[p,s] + sum fixed[s] y[s];  each part once;  x <= y;  at most k suppliers."""
    P, S = c.shape
    ok = np.isfinite(c)
    if not ok.any(axis=1).all():
        return None
    nx = P * S
    obj = np.concatenate([np.where(ok, c, 0).ravel(), fixed])
    cons, lo, hi = [], [], []
    for p in range(P):
        row = np.zeros(nx + S); row[p * S:(p + 1) * S] = 1; cons.append(row); lo.append(1); hi.append(1)
    for p in range(P):
        for s in range(S):
            row = np.zeros(nx + S); row[p * S + s] = 1; row[nx + s] = -1; cons.append(row); lo.append(-np.inf); hi.append(0)
    row = np.zeros(nx + S); row[nx:] = 1; cons.append(row); lo.append(0); hi.append(k)
    ub = np.concatenate([ok.ravel().astype(float), np.ones(S)])
    r = milp(obj, constraints=LinearConstraint(np.array(cons), lo, hi), integrality=np.ones(nx + S), bounds=Bounds(0, ub))
    return float(r.fun) if r.success else None


rng, cases = random.Random(11), []
while len(cases) < 250:
    P, S = rng.randint(2, 12), rng.randint(2, 7)
    sup = [dict(supplier=f"S{s}", freight=rng.choice([0, 25, 60, 150, 400]), duty_pct=rng.choice([0, 0, 0, 7.5, 25]), approved=rng.choice(["yes"] * 5 + ["no"])) for s in range(S)]
    demand, quotes, book = [], [], {}
    for p in range(P):
        qty = rng.choice([1, 7, 40, 125, 500, 2400])
        need = AS_OF + rng.choice([14, 30, 60, 120])
        demand.append(dict(part=f"P{p}", qty=qty, need_by=(dt.date(1970, 1, 1) + dt.timedelta(need)).isoformat()))
        base = rng.uniform(0.2, 90)
        for s in range(S):
            if rng.random() < 0.25:
                continue
            q = dict(moq=rng.choice([0, 0, 1, 50, 250, 1000]), mult=rng.choice([0, 1, 1, 10, 25, 100]), lead=rng.choice([3, 10, 21, 45, 70, 140]), nre=rng.choice([0, 0, 0, 150, 900]), breaks=[])
            price, at = base * rng.uniform(0.7, 1.4), rng.choice([0, 1, 10])
            for _ in range(rng.randint(1, 4)):
                q["breaks"].append((at, round(price, 4)))
                at, price = (at or 1) * rng.choice([2, 5, 10]), price * rng.uniform(0.75, 0.97)
            book[p, s] = q
            for b, pr in q["breaks"]:
                quotes.append(dict(supplier=f"S{s}", part=f"P{p}", break_qty=b, unit_price=pr, moq=q["moq"], multiple=q["mult"], lead_days=q["lead"], nre=q["nre"]))
    out = dict(demand=demand, quotes=quotes, suppliers=sup, want={})
    fixed = np.array([float(s["freight"]) for s in sup])
    for late in ("avoid", "allow"):
        c = np.full((P, S), np.inf)
        for p in range(P):
            live = {s: book[p, s] for s in range(S) if (p, s) in book and sup[s]["approved"] == "yes"}
            need = (dt.date.fromisoformat(demand[p]["need_by"]) - dt.date(1970, 1, 1)).days
            on_time = {s for s, q in live.items() if AS_OF + q["lead"] <= need}
            for s, q in live.items():
                if late == "allow" or s in on_time or not on_time:
                    c[p, s] = cost(q, demand[p]["qty"], sup[s]["duty_pct"] / 100)[0]
        keep = np.isfinite(c).any(axis=1)  # parts nobody can supply are reported, not priced
        out["want"][late] = dict(none=int((~keep).sum()), totals=[optimum(c[keep], fixed, k) if keep.any() else 0 for k in range(1, S + 1)])
    cases.append(out)
pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(cases))
print(len(cases), "RFQs,", sum(len(c["quotes"]) for c in cases), "quote rows")
