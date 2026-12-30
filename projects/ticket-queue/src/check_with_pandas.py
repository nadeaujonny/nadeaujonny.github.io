"""Work the main results out again in pandas, without looking at the SQL, and stop if any differ."""
import pathlib

import numpy as np
import pandas as pd

from run import connect

ROOT = pathlib.Path(__file__).resolve().parent.parent
e = pd.read_csv(ROOT / "data/events.csv", parse_dates=["opened", "logged"]).sort_values(["ticket", "seq"])
con, bad = connect(), 0


def same(what, mine, sql):
    global bad
    mine, sql = np.asarray(mine, float), np.asarray(sql, float)
    ok = mine.shape == sql.shape and np.allclose(mine, sql, atol=1e-6, equal_nan=True)
    bad += not ok
    print("ok  " if ok else "DIFF", what, "" if ok else (mine, sql))


rows = []  # one ticket at a time, as a person reading the log would do it
for tid, g in e.groupby("ticket", sort=True):
    team, stays, state_h, solved, solver, now = None, [], {}, None, None, g.opened.iloc[0]
    state = "New"
    for s, t, at in zip(g.state, g.team, g.logged):
        if isinstance(t, str) and t != team:
            team = t
            stays.append((t, at))
        if solved is None:
            state_h[state] = state_h.get(state, 0) + max(0, (at - now).total_seconds() / 3600)
            state, now = s, at
            if s in ("Resolved", "Closed"):
                solved, solver = at, team
    rows.append(dict(ticket=tid, opened=g.opened.iloc[0], solved=solved, hours=(solved - g.opened.iloc[0]).total_seconds() / 3600, category=g.category.dropna().iloc[0] if g.category.notna().any() else None,
                     symptom=g.symptom.dropna().iloc[0] if g.symptom.notna().any() else None, first=stays[0][0] if stays else None, solver=solver, n=g.reassigned.max(), stays=stays, waits=state_h))
t = pd.DataFrame(rows)
sql = con.table("tickets").df().sort_values("ticket")
same("hours for every ticket", t.hours, sql.hours)
same("solving team for every ticket", t.solver.fillna("") == sql.solving_team.fillna("").values, np.ones(len(t)))
w = pd.DataFrame(t.waits.tolist()).fillna(0)
b = con.table("by_state").df().set_index("state")
same("hours by state", [w[s].sum() for s in b.index], b.hours)
g = t.groupby(t.n.clip(upper=5)).hours
b = con.table("by_handoffs").df()
same("handoffs", np.c_[g.size(), g.median(), g.quantile(.9)], b[["tickets", "median_hours", "p90_hours"]])
names = [[s[0] for s in x] for x in t.stays]
back = np.array([len(x) > len(set(x)) for x in names])
b = con.table("ping_pong").df().iloc[0]
same("sent back", [sum(len(x) > 1 for x in names), back.sum(), t.hours[back].median()], [b.moved, b.came_back, b.median_came_back])
u = w["Awaiting User Info"]
b = con.table("user_wait").df()
same("user wait limits", [[(u > d * 24).sum(), (u - d * 24).clip(lower=0).sum()] for d in b.days], b[["tickets_past_limit", "hours_removed"]])


def lookup(train, keys):
    """Most common solving team for each key with 10 or more past tickets."""
    out = {}
    for k, s in train.groupby(keys).solver:
        c = s.value_counts()
        if c.sum() >= 10:
            top = c[c == c.max()].index.max()
            out[k if isinstance(k, tuple) else (k,)] = (top, c.max() / c.sum())
    return out


cut = pd.Timestamp("2016-05-01")
past, new = t[(t.solved < cut) & t.solver.notna()], t[(t.opened >= cut) & t["first"].notna() & t.solver.notna()]
fine, coarse = lookup(past, ["category", "symptom"]), lookup(past, ["category"])
pick = [fine.get((c, s)) or coarse.get((c,)) or (None, 0) for c, s in zip(new.category, new.symptom)]
b = con.table("routing").df()
same("routing test", [[(new["first"] == new.solver).mean(), np.mean([(p if q >= k and p else f) == s for (p, q), f, s in zip(pick, new["first"], new.solver)])] for k in b.cut], b[["first_team_right", "with_rule_right"]])
p2 = t[[len(x) > 1 and x[1][1] <= s for x, s in zip(t.stays, t.solved)]].copy()
p2["next"] = [x[1][0] for x in p2.stays]
p2 = p2[p2.solver.notna()]
past = p2[(p2.solved < cut) & (p2.solver != p2["first"])]
fine, coarse, new = lookup(past, ["first", "category", "symptom"]), lookup(past, ["first", "category"]), p2[p2.opened >= cut]
pick = [fine.get((f, c, s)) or coarse.get((f, c)) or (None, 0) for f, c, s in zip(new["first"], new.category, new.symptom)]
b = con.table("second_step").df()
same("second step", [[len(new), (new.next == new.solver).mean(), np.mean([(p if q >= k and p else n) == s for (p, q), n, s in zip(pick, new.next, new.solver)])] for k in b.cut], b[["passed_on", "people_right", "with_rule_right"]])
raise SystemExit(bad > 0)
