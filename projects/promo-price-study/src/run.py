"""Run the study: pick the model on weeks 111-135, test it on weeks 136-160, then price out a feature week for every product."""
import json
import pathlib

import numpy as np
import pandas as pd

import model as M

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPECS = {"month and trend": (), "month only": ("t",), "neither": ("t", *[f"mo_{k}" for k in range(2, 13)])}


def fit(w, b, brands, drop=()):
    orig = M.design
    M.design = lambda w_, b_, B_, season="month": orig(w_, b_, B_, season).drop(columns=list(drop), errors="ignore")
    try:
        return M.fit(w, b, brands), M.design
    finally:
        M.design = orig


def holdout(train, test, b, brands, drop):
    h, design = fit(train, b, brands, drop)
    X = design(test, b, brands)
    ok = X[h["cols"]].notna().all(axis=1) & X.index.get_level_values(0).isin(h["means"]["y"].index)
    pred, y = M.predict(h, X[ok]), test[f"q{b}"][ok].to_numpy()
    base = h["means"]["y"].reindex(X[ok].index.get_level_values(0)).to_numpy()
    return np.sqrt(((y - pred) ** 2).mean()), np.sqrt(((y - base) ** 2).mean()), pred, y, X[ok]


def feature_week(models, facts, brands, j):
    """One store, one week: product j gets its usual ad price and a feature ad. Returns dollars of gross margin against a normal week."""
    f, r = facts[j], facts[j]["ratio"]
    own = r ** models[j]["beta"][f"p{j}"] * np.exp(models[j]["beta"][f"f{j}"])
    own_gm = f["units0"] * own * f["price0"] * r * f["margin1"] - f["gm0"]
    others = {k: facts[k]["gm0"] * (r ** models[k]["beta"].get(f"p{j}", 0) * np.exp(models[k]["beta"].get(f"f{j}", 0)) - 1) for k in brands if k != j}
    after = sum(f["gm0"] * (np.exp(models[j]["beta"].get(f"f{j}_l{k}", 0)) - 1) for k in range(1, M.LAGS + 1))
    return dict(lift=own, own=own_gm, others=sum(others.values()), after=after, net=own_gm + sum(others.values()) + after, by=others)


def facts_for(d):
    """Per product: usual price, units and gross margin in a week without an ad, and how price and margin move in an ad week."""
    out = {}
    for b, g in d.groupby("brand"):
        n, a = g[g.feat == 0], g[g.feat == 1]
        per = n.groupby("store").agg(p=("shelf", "median"), u=("units", "mean"), gm=("gm", "mean"), m=("profit", "median")).join(a.groupby("store").agg(p1=("shelf", "median"), m1=("profit", "median")), how="inner")
        out[b] = dict(price0=per.p.mean(), units0=per.u.mean(), gm0=per.gm.mean(), margin0=per.m.mean() / 100, margin1=per.m1.mean() / 100, ratio=float((per.p1 / per.p).median()), ad_weeks=float(g.feat.mean()))
        out[b]["units0"] = out[b]["gm0"] / (out[b]["price0"] * out[b]["margin0"])   # keep price x units x margin equal to the gross margin in the data
    return out


def main():
    d = pd.read_csv(ROOT / "data/oj.csv")
    d["units"], d["shelf"] = d.oz / d["size"], d.price * d["size"]
    d["gm"] = d.oz * d.price * d.profit / 100
    w, brands = M.panel(d), sorted(d.brand.unique())
    names = d.drop_duplicates("brand").set_index("brand").name.to_dict()

    # 1. choose the seasonal controls on weeks 111-135, using weeks up to 110 only
    val = {s: np.mean([holdout(w[w.t <= 110], w[(w.t > 110) & (w.t <= 135)], b, brands, drop)[0] for b in brands]) for s, drop in SPECS.items()}
    spec = min(val, key=val.get)
    drop = SPECS[spec]

    # 2. test once on weeks 136-160
    test, ad_rows = [], []
    for b in brands:
        rmse, base, pred, y, X = holdout(w[w.t <= 135], w[w.t > 135], b, brands, drop)
        test.append(dict(product=names[b], model_error=rmse, baseline_error=base, rows=len(y)))
        ad = X[f"f{b}"].to_numpy() == 1
        if ad.sum() >= 20:
            ad_rows.append(dict(product=names[b], ad_weeks=int(ad.sum()), actual=float(np.exp(y[ad].mean() - y[~ad].mean())), predicted=float(np.exp(pred[ad].mean() - pred[~ad].mean()))))
    test = pd.DataFrame(test)

    # 3. final fit on everything, with a second fit that compares stores only within the same week
    models = {b: fit(w, b, brands, drop)[0] for b in brands}
    strict = {b: M.fit(w, b, brands, "week") for b in brands}
    facts = facts_for(d)
    coef = pd.DataFrame([dict(product=names[b], tier=d[d.brand == b].tier.iloc[0], price_response=models[b]["beta"][f"p{b}"], se=models[b]["se"][f"p{b}"], price_response_same_week=strict[b]["beta"].get(f"p{b}", np.nan),
                              ad_multiplier=np.exp(models[b]["beta"][f"f{b}"]), week_after=np.exp(models[b]["beta"][f"f{b}_l1"]) - 1, margin=facts[b]["margin0"], break_even=-1 / facts[b]["margin0"],
                              regular_price=facts[b]["price0"], ad_price_ratio=facts[b]["ratio"], margin_in_ad_week=facts[b]["margin1"], share_of_weeks_on_ad=facts[b]["ad_weeks"]) for b in brands])

    # 4. what a feature week is worth. Ads were chain-wide, so the range comes from redrawing weeks, not stores or rows.
    sims = {b: feature_week(models, facts, brands, b) for b in brands}
    other_specs = {s_: {b: feature_week({k: fit(w, k, brands, dr)[0] for k in brands}, facts, brands, b)["net"] for b in brands} for s_, dr in SPECS.items() if s_ != spec}
    rng, weeks, draws = np.random.default_rng(3), np.sort(w.index.get_level_values(1).unique()), {b: [] for b in brands}
    by_week, d_week = {t: g for t, g in w.groupby(level=1)}, {t: g for t, g in d.groupby("week")}
    for i in range(300):
        pick = rng.choice(weeks, len(weeks))
        wb = pd.concat([by_week[t].set_axis(pd.MultiIndex.from_arrays([by_week[t].index.get_level_values(0), np.full(len(by_week[t]), k)]), axis=0) for k, t in enumerate(pick)])   # a week drawn twice counts as two weeks
        db = pd.concat([d_week[t] for t in pick])
        mb, fb = {b: fit(wb, b, brands, drop)[0] for b in brands}, facts_for(db)
        for b in brands:
            if b not in fb:
                continue
            x = feature_week(mb, fb, brands, b)
            draws[b].append([x["lift"], x["own"], x["others"], x["after"], x["net"]])
    # the tempting way: redraw stores. Kept only to show how much too sure it looks.
    naive, by_store, d_store = {b: [] for b in brands}, {k: g for k, g in w.groupby(level=0)}, {k: g for k, g in d.groupby("store")}
    stores = np.array(list(by_store))
    for i in range(200):
        pick = rng.choice(stores, len(stores))
        wb = pd.concat([by_store[k].set_axis(pd.MultiIndex.from_arrays([np.full(len(by_store[k]), n), by_store[k].index.get_level_values(1)]), axis=0) for n, k in enumerate(pick)])
        db = pd.concat([d_store[k].assign(store=n) for n, k in enumerate(pick)])
        mb, fb = {b: fit(wb, b, brands, drop)[0] for b in brands}, facts_for(db)
        for b in brands:
            naive[b].append(feature_week(mb, fb, brands, b)["net"])
    pct = lambda b, i, q: float(np.percentile([x[i] for x in draws[b]], q))
    promo = pd.DataFrame([dict(product=names[b], ad_weeks=int(d[(d.brand == b) & (d.feat == 1)].week.nunique()), sales_multiple=sims[b]["lift"], own=sims[b]["own"], own_low=pct(b, 1, 2.5), own_high=pct(b, 1, 97.5),
                               other_products=sims[b]["others"], others_low=pct(b, 2, 2.5), others_high=pct(b, 2, 97.5), weeks_after=sims[b]["after"], net=sims[b]["net"], net_low=pct(b, 4, 2.5), net_high=pct(b, 4, 97.5), net_low_if_stores=float(np.percentile(naive[b], 2.5)), net_high_if_stores=float(np.percentile(naive[b], 97.5)),
                               same_sign_other_versions=all(np.sign(v[b]) == np.sign(sims[b]["net"]) for v in other_specs.values()), baseline_margin=facts[b]["gm0"],
                               biggest_loser=names[min(sims[b]["by"], key=sims[b]["by"].get)], biggest_loss=min(sims[b]["by"].values())) for b in brands])

    # 5. the same question with no model: category gross margin in weeks with more or fewer ads
    cat = d.groupby(["store", "week"]).agg(gm=("gm", "sum"), oz=("oz", "sum"), ads=("feat", "sum")).reset_index()
    for c in ("gm", "oz"):
        cat[c + "_index"] = cat[c] / cat.groupby("store")[c].transform("mean")
    raw = cat.groupby(cat.ads.clip(upper=4)).agg(store_weeks=("gm", "size"), gross_margin_index=("gm_index", "mean"), ounces_index=("oz_index", "mean")).reset_index().rename(columns={"ads": "products_on_ad"})

    out = ROOT / "results"
    out.mkdir(exist_ok=True)
    coef.round(4).to_csv(out / "price_response.csv", index=False)
    promo.round(2).to_csv(out / "feature_week.csv", index=False)
    test.round(4).to_csv(out / "holdout.csv", index=False)
    pd.DataFrame(ad_rows).round(3).to_csv(out / "holdout_ad_lift.csv", index=False)
    raw.round(4).to_csv(out / "category_by_ads.csv", index=False)
    cross = pd.DataFrame({names[j]: {names[k]: models[k]["beta"].get(f"p{j}", np.nan) if k != j else models[j]["beta"][f"p{j}"] for k in brands} for j in brands})
    cross.round(3).to_csv(out / "cross_price.csv")
    json.dump(dict(rows=len(d), stores=int(d.store.nunique()), weeks=int(d.week.nunique()), products=len(brands), spec=spec, validation={k: float(v) for k, v in val.items()},
                   beat_baseline=int((test.model_error < test.baseline_error).sum()), revenue=float((d.oz * d.price).sum()), gross_margin=float(d.gm.sum()),
                   pays=int((promo.net > 0).sum()), surely_pays=int((promo.net_low > 0).sum()), surely_loses=int((promo.net_high < 0).sum()), own_up=int((promo.own > 0).sum()), own_surely_up=int((promo.own_low > 0).sum()), looks_sure_if_stores=int(((promo.net_low_if_stores > 0) | (promo.net_high_if_stores < 0)).sum()), price_cut_pays=int((coef.price_response < coef.break_even).sum()), others_surely_down=int((promo.others_high < 0).sum())), open(out / "summary.json", "w"), indent=1)
    pd.set_option("display.width", 250)
    print(spec, {k: round(v, 3) for k, v in val.items()})
    print(coef.round(3).to_string()); print(promo.round(1).to_string()); print(test.round(3).to_string()); print(pd.DataFrame(ad_rows).round(2).to_string()); print(raw.round(3).to_string())


if __name__ == "__main__":
    main()
