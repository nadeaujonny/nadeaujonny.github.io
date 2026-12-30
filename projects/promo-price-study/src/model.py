"""Demand model for each product: how its weekly sales respond to its own price and promotions, and to every other product's.

One regression per product, on log ounces sold, with a separate baseline for every store. Fitted by least squares after
subtracting each store's averages, so store differences (size, neighborhood) never enter.
"""
import numpy as np
import pandas as pd

LAGS = 2  # weeks of the product's own past feature ads kept in the model, to catch pantry loading


def panel(df):
    """Wide table: one row per store and week, with every product's log sales, log price, feature and deal flags."""
    w = df.pivot_table(index=["store", "week"], columns="brand", values=["oz", "price", "feat", "deal", "profit"])
    w = w.sort_index()
    out = pd.DataFrame(index=w.index)
    for b in sorted(df.brand.unique()):
        out[f"q{b}"], out[f"p{b}"] = np.log(w["oz"][b]), np.log(w["price"][b])
        out[f"f{b}"], out[f"d{b}"], out[f"m{b}"] = w["feat"][b], w["deal"][b], w["profit"][b] / 100
        for k in range(1, LAGS + 1):   # last week's and the week before's ad, only where those weeks are in the data
            prev = out[f"f{b}"].groupby(level=0).shift(k)
            gap = out.index.get_level_values(1) - pd.Series(out.index.get_level_values(1), index=out.index).groupby(level=0).shift(k)
            out[f"f{b}_l{k}"] = prev.where(gap == k)
    start = pd.Timestamp("1989-09-14")  # week 1 of the Dominick's calendar
    out["month"] = (start + pd.to_timedelta((out.index.get_level_values(1) - 1) * 7 + 3, unit="D")).month
    out["t"] = out.index.get_level_values(1)
    return out


def columns(b, brands):
    own = [f"p{b}", f"f{b}", f"d{b}"] + [f"f{b}_l{k}" for k in range(1, LAGS + 1)]
    cross = [f"p{k}" for k in brands if k != b] + [f"f{k}" for k in brands if k != b]
    return own + cross


def design(w, b, brands, season="month"):
    X = w[columns(b, brands)].copy()
    X["t"] = w.t
    if season == "month":
        X = X.join(pd.get_dummies(w.month, prefix="mo", dtype=float).reindex(columns=[f"mo_{k}" for k in range(2, 13)], fill_value=0.0))
    elif season == "week":   # one dummy per week: only differences between stores in the same week are left
        X = X.drop(columns="t").join(pd.get_dummies(w.t, prefix="wk", drop_first=True, dtype=float))
    return X


def fit(w, b, brands, season="month"):
    """Returns coefficients (Series), residual spread, and standard errors that allow for all stores moving together within a week.
    Ads and most price changes were chain-wide, so weeks, not rows or stores, are the independent observations."""
    X, y = design(w, b, brands, season), w[f"q{b}"]
    ok = X.notna().all(axis=1) & y.notna()
    X, y = X[ok], y[ok]
    store = X.index.get_level_values(0)
    Xd, yd = X - X.groupby(store).transform("mean"), y - y.groupby(store).transform("mean")
    keep = Xd.columns[Xd.std() > 1e-12]
    A = Xd[keep].to_numpy()
    beta, *_ = np.linalg.lstsq(A, yd.to_numpy(), rcond=None)
    resid = yd.to_numpy() - A @ beta
    bread = np.linalg.pinv(A.T @ A)
    meat = np.zeros_like(bread)
    week = X.index.get_level_values(1).to_numpy()
    for s in np.unique(week):                        # cluster by week
        g = A[week == s].T @ resid[week == s]
        meat += np.outer(g, g)
    G = len(np.unique(week))
    se = np.sqrt(np.diag(bread @ meat @ bread) * G / (G - 1))
    means = dict(y=y.groupby(store).mean(), X=X[keep].groupby(store).mean())
    return dict(beta=pd.Series(beta, keep), se=pd.Series(se, keep), sigma=resid.std(ddof=len(keep) + len(np.unique(store))), n=len(y), means=means, cols=list(keep))


def predict(model, X):
    """Log sales for rows of X (indexed by store, week), using each store's own baseline."""
    store = X.index.get_level_values(0)
    Xc = X[model["cols"]].to_numpy() - model["means"]["X"].reindex(store).to_numpy()
    return model["means"]["y"].reindex(store).to_numpy() + Xc @ model["beta"].to_numpy()
