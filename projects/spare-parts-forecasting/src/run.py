"""Run the whole study: choose settings on months 25-36, score on months 37-51, write results/."""
import json
import pathlib

import numpy as np
import pandas as pd

import inventory as inv
import methods as m

ROOT = pathlib.Path(__file__).resolve().parent.parent
VAL, TEST = 24, 36          # first month index of each window
H = inv.PROTECT             # total demand over the next 3 months, which is what a buyer has to cover
GRID = [.02, .05, .1, .15, .2, .3]


def ahead(y, h):
    """Total demand over months t..t+h-1, NaN when the window runs past the data."""
    c = np.cumsum(np.hstack([np.zeros((len(y), 1)), y]), axis=1)
    out = np.full(y.shape, np.nan)
    out[:, :y.shape[1] - h + 1] = c[:, h:] - c[:, :-h]
    return out


def scores(f, y, a, b, scale):
    t = range(a, b - H + 1)
    err = H * f[:, t] - ahead(y, H)[:, t]
    act = ahead(y, H)[:, t]
    return dict(mae=np.abs(err).mean(), rmsse=np.sqrt((err ** 2).mean(1) / scale).mean(),
                mse=(err ** 2).mean(), bias=err.sum() / act.sum())


def main():
    df = pd.read_csv(ROOT / "data" / "carparts.csv", index_col=0)
    full = df.dropna()
    y = full.to_numpy()
    n, T = y.shape
    scale = np.maximum((np.diff(y[:, :VAL], axis=1) ** 2).mean(1), 1 / 23) * H

    # settings chosen on the validation window only
    fam = {
        "SES": [((a,), lambda a: m.ses(y, a)) for a in GRID],
        "Croston": [((a,), lambda a: m.croston(y, a)) for a in GRID],
        "SBA": [((a,), lambda a: m.croston(y, a, True)) for a in GRID],
        "TSB": [((a, b), lambda a, b: m.tsb(y, a, b)) for a in GRID for b in GRID],
        "Moving average": [((k,), lambda k: m.moving_average(y, k)) for k in (3, 6, 12, 18, 24)],
    }
    F, picked = {"Always zero": m.zero(y), "Last month": m.naive(y)}, {}
    for name, opts in fam.items():
        best = min(opts, key=lambda o: scores(o[1](*o[0]), y, VAL, TEST, scale)["mse"])
        picked[name] = best[0]
        F[name] = best[1](*best[0])

    acc = pd.DataFrame({k: scores(f, y, TEST, T, scale) for k, f in F.items()}).T
    acc.index.name = "method"

    # stock simulation on the test window
    act = y[:, TEST:]
    cum_var = np.stack([y[:, :t].var(1, ddof=1) for t in range(TEST, T)], 1) * H
    P = [.5, .6, .7, .75, .8, .85, .9, .925, .95, .97, .98, .99, .995]
    rows, per_part = [], {}

    def record(policy, setting, S):
        d, s, st = inv.simulate(y, S, TEST)
        rows.append(dict(policy=policy, setting=setting, fill=s.sum() / d.sum(), stock=st.sum()))
        per_part[policy, setting] = (d, s, st)

    for name in ("Moving average", "SES", "Croston", "SBA", "TSB"):
        mean = H * F[name][:, TEST:T]
        for p in P:
            record(name, p, inv.nb_target(mean, cum_var, p))
    pmfs = [inv.empirical_pmf(y[:, t - 24:t], H).cumsum(1) for t in range(TEST, T)]
    for p in P:
        record("Resampled history", p, np.stack([(c < p - 1e-9).sum(1) for c in pmfs], 1).astype(float))
    for p, S in m.lookup_targets(y, TEST, T, H, P).items():
        record("Similar-parts lookup", p, S)
    ma12 = m.moving_average(y, 12)[:, TEST:T]
    for k in (2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24, 30):
        record("Months of supply", k, np.ceil(k * ma12 - 1e-9))
    curve = pd.DataFrame(rows)

    # stock needed to reach the same fill rate, with a bootstrap over parts for the gap to the rule of thumb
    def stock_at(pol, goal, w=None):
        pts = []
        for (q, s), (d, sh, st) in per_part.items():
            if q == pol:
                pts.append(((sh.sum() / d.sum(), st.sum()) if w is None else ((sh @ w) / (d @ w), st @ w)))
        pts.sort()
        fx, sx = zip(*pts)
        return np.interp(goal, fx, sx, left=np.nan, right=np.nan)

    goals = [.70, .80, .85, .90, .95]
    pols = list(dict.fromkeys(curve.policy))
    need = pd.DataFrame({g: {p: stock_at(p, g) for p in pols} for g in goals})
    rng = np.random.default_rng(7)
    boot = {(p, g): [] for p in pols for g in goals}
    for _ in range(1000):
        w = np.bincount(rng.integers(0, n, n), minlength=n)
        ref = {g: stock_at("Months of supply", g, w) for g in goals}
        for p in pols:
            for g in goals:
                boot[p, g].append(stock_at(p, g, w) / ref[g] - 1)
    ci = {f"{p}|{g}": [float(x) for x in np.nanpercentile(v, [2.5, 97.5])] for (p, g), v in boot.items()}

    cls = m.demand_class(y[:, :TEST])
    klass = pd.DataFrame({"class": cls, "units": act.sum(1), "sold_none": act.sum(1) == 0}).groupby("class").agg(
        parts=("units", "size"), units=("units", "sum"), sold_none=("sold_none", "mean"))
    # where the gain comes from: same fill rate overall, stock and fill by how fast a part sold beforehand
    def nearest(pol, goal):
        return min((k for k in per_part if k[0] == pol), key=lambda k: abs(per_part[k][1].sum() / per_part[k][0].sum() - goal))

    s12 = y[:, TEST - 12:TEST].sum(1)
    band = np.select([s12 == 0, s12 <= 2, s12 <= 6, s12 <= 20], ["0", "1-2", "3-6", "7-20"], "21+")
    pair = {q: nearest(q, .85) for q in ("Months of supply", "Similar-parts lookup")}
    bands = []
    for b in ("0", "1-2", "3-6", "7-20", "21+"):
        i = band == b
        row = dict(sold_last_12=b, parts=int(i.sum()), units=float(act[i].sum()))
        for q, k in pair.items():
            d, sh, st = per_part[k]
            tag = "rule" if q == "Months of supply" else "lookup"
            row[tag + "_fill"] = sh[i].sum() / d[i].sum(); row[tag + "_stock"] = st[i].sum()
        bands.append(row)
    bands = pd.DataFrame(bands)

    # does the result hold for other lead times?
    lead_rows = []
    for lead in (1, 2, 3, 4):
        def frontier(targets):
            pts = sorted((sh.sum() / d.sum(), st.sum()) for d, sh, st in
                         (inv.simulate(y, S, TEST, lead) for S in targets))
            return [float(np.interp(.85, *zip(*pts), left=np.nan, right=np.nan))][0]
        rule = frontier([np.ceil(k * ma12 - 1e-9) for k in (1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24, 30)])
        look = frontier(m.lookup_targets(y, TEST, T, lead + 1, P).values())
        lead_rows.append(dict(lead_months=lead, rule_stock=rule, lookup_stock=look, saving=1 - look / rule))
    leads = pd.DataFrame(lead_rows)

    # the same comparison on the tuning months, to show how much of the gain survived
    def val_frontier(targets, goal):
        pts = sorted((sh.sum() / d.sum(), st.sum()) for d, sh, st in (inv.simulate(y[:, :TEST], S, VAL) for S in targets))
        return float(np.interp(goal, *zip(*pts), left=np.nan, right=np.nan))
    v12 = m.moving_average(y, 12)[:, VAL:TEST]
    vr = [np.ceil(k * v12 - 1e-9) for k in (1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24, 30)]
    vl = list(m.lookup_targets(y[:, :TEST], VAL, TEST, H, P).values())
    tuning = {str(g): 1 - val_frontier(vl, g) / val_frontier(vr, g) for g in (.70, .80, .85)}
    print("saving on tuning months", tuning)

    # the finished lookup table, learned from all 51 months, as a planner would use it
    keys, sold = m.lookup_history(y, T, H)
    edges = list(m.SALES_EDGES.astype(int)) + [None]
    tab = []
    for k in range(3 * len(m.SALES_EDGES)):
        v = np.sort(sold[keys == k])
        if len(v) < 30:
            continue
        lo, hi = edges[k // 3], edges[k // 3 + 1]
        tab.append(dict(sold_last_12=f"{lo}+" if hi is None else str(lo) if hi - lo == 1 else f"{lo}-{hi - 1}",
                        last_3_months=["none", "at or below pace", "above pace"][k % 3], cases=len(v),
                        average_next_3=round(v.mean(), 2), no_sales=round((v == 0).mean(), 3),
                        **{f"stock_{int(p * 100)}": int(v[int(np.ceil(p * len(v) - 1e-9)) - 1]) for p in (.8, .9, .95)}))

    out = ROOT / "results"
    out.mkdir(exist_ok=True)
    acc.round(4).to_csv(out / "accuracy.csv")
    curve.round(4).to_csv(out / "stock_vs_fill.csv", index=False)
    need.round(0).to_csv(out / "stock_needed.csv")
    klass.to_csv(out / "classes.csv")
    bands.round(4).to_csv(out / "by_sales_band.csv", index=False)
    leads.round(4).to_csv(out / "by_lead_time.csv", index=False)
    pd.DataFrame(tab).to_csv(out / "lookup_table.csv", index=False)
    json.dump(dict(parts_total=len(df), parts_used=n, months=T, zero_share=float((y == 0).mean()), picked=picked,
                   test_units=float(act.sum()), counted_units=float(next(iter(per_part.values()))[0].sum()), ci=ci, tuning_saving=tuning, pair={k: list(v) for k, v in pair.items()}), open(out / "summary.json", "w"), indent=1)
    pd.set_option("display.width", 200)
    print(n, "parts; zero months", round((y == 0).mean(), 3), "picked", picked)
    print(acc.round(3)); print(curve.round(3).to_string()); print(need.round(0)); print(klass)
    print({k: [round(x, 3) for x in v] for k, v in ci.items()}); print(bands.round(3)); print(leads.round(3)); print(pd.DataFrame(tab).to_string())


if __name__ == "__main__":
    main()
