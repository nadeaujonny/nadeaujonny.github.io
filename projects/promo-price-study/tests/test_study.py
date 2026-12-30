"""Run: python3 -m pytest -q   (from the project folder)"""
import pathlib
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))
import model as M
import run as R


def fake(seed=0, stores=40, weeks=110, own=-2.5, ad=0.6, cross=0.4, chain_shock=0.0, drop=None):
    """Three products with known answers. Ads and price cuts are chain-wide, as in the real data."""
    rng, rows = np.random.default_rng(seed), []
    adw = {b: rng.random(weeks) < 0.2 for b in (1, 2, 3)}
    cut = {b: rng.random(weeks) < 0.15 for b in (1, 2, 3)}             # some price cuts come with no ad
    depth = {b: np.where(adw[b], 0.8, np.where(cut[b], rng.uniform(0.75, 0.95, weeks), 1.0)) for b in (1, 2, 3)}
    shock = rng.normal(0, chain_shock, weeks)
    base = {s: rng.normal(8, 0.5, 3) for s in range(stores)}
    for s in range(stores):
        for t in range(weeks):
            if drop and (s, t) in drop:
                continue
            p = {b: 0.04 * depth[b][t] * np.exp(rng.normal(0, 0.03)) for b in (1, 2, 3)}
            for b in (1, 2, 3):
                lq = base[s][b - 1] + own * np.log(p[b]) + ad * adw[b][t] + sum(cross * np.log(p[k]) for k in (1, 2, 3) if k != b) + shock[t] + rng.normal(0, 0.2)
                rows.append(dict(store=s, brand=b, week=t + 40, oz=np.exp(lq), price=p[b], feat=int(adw[b][t]), deal=0, profit=30.0))
    return pd.DataFrame(rows)


def test_recovers_known_price_response_ad_effect_and_cross_effect():
    w = M.panel(fake())
    for b in (1, 2, 3):
        m = M.fit(w, b, [1, 2, 3])
        assert abs(m["beta"][f"p{b}"] + 2.5) < 0.15 and abs(m["beta"][f"f{b}"] - 0.6) < 0.06
        assert all(abs(m["beta"][f"p{k}"] - 0.4) < 0.15 for k in (1, 2, 3) if k != b)
        assert abs(m["beta"][f"f{b}_l1"]) < 0.05          # no pantry loading was built in, and none is found


def test_uncertainty_grows_when_all_stores_move_together():
    quiet, loud = M.fit(M.panel(fake(1)), 1, [1, 2, 3]), M.fit(M.panel(fake(1, chain_shock=0.3)), 1, [1, 2, 3])
    assert loud["se"]["f1"] > 3 * quiet["se"]["f1"]      # same rows, same stores: only weeks carry information about a chain-wide ad


def test_last_weeks_ad_is_blank_across_a_gap():
    w = M.panel(fake(2, stores=3, weeks=30, drop={(1, 10)}))
    assert np.isnan(w.loc[(1, 51), "f1_l1"]) and np.isnan(w.loc[(1, 52), "f1_l2"]) and not np.isnan(w.loc[(1, 52), "f1_l1"])
    assert np.isnan(w.loc[(0, 40), "f1_l1"]) and w.loc[(0, 45), "f1_l1"] == w.loc[(0, 44), "f1"]


def test_predictions_use_each_stores_own_baseline():
    w = M.panel(fake(3, stores=6, weeks=60))
    m = M.fit(w, 2, [1, 2, 3])
    X = M.design(w, 2, [1, 2, 3]).dropna()
    resid = w.loc[X.index, "q2"].to_numpy() - M.predict(m, X)
    assert abs(resid.mean()) < 1e-9 and all(abs(resid[X.index.get_level_values(0) == s].mean()) < 1e-9 for s in range(6))


def test_feature_week_by_hand():
    beta = lambda d: dict(beta=pd.Series(d))
    models = {1: beta({"p1": -2.0, "f1": np.log(1.5), "f1_l1": np.log(0.9), "f1_l2": 0.0}), 2: beta({"p2": -1.0, "p1": 1.0, "f1": np.log(0.8)})}
    facts = {1: dict(ratio=0.5, units0=100, price0=2.0, margin0=0.3, margin1=0.2, gm0=60.0), 2: dict(ratio=1, units0=50, price0=4.0, margin0=0.25, margin1=0.25, gm0=50.0)}
    x = R.feature_week(models, facts, [1, 2], 1)
    assert np.isclose(x["lift"], 0.5 ** -2 * 1.5)                           # 6 times the units
    assert np.isclose(x["own"], 100 * 6 * 2.0 * 0.5 * 0.2 - 60)             # 120 of margin against 60
    assert np.isclose(x["others"], 50 * (0.5 * 0.8 - 1))                    # the other product keeps 40% of its sales
    assert np.isclose(x["after"], 60 * (0.9 - 1)) and np.isclose(x["net"], 60 - 30 - 6)


def test_facts_hold_together():
    d = fake(4, stores=5, weeks=50)
    d["units"], d["shelf"], d["gm"] = d.oz / 64, d.price * 64, d.oz * d.price * d.profit / 100
    for f in R.facts_for(d).values():
        assert np.isclose(f["price0"] * f["units0"] * f["margin0"], f["gm0"]) and 0.75 < f["ratio"] < 0.85
