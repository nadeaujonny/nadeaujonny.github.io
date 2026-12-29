"""Forecast methods for intermittent demand, vectorized over parts.

Every function takes y (parts x months, no missing values) and returns f with the same shape plus one
extra column: f[:, t] is the forecast of monthly demand made at the end of month t-1, using y[:, :t] only.
Columns before the method has enough history are NaN.
"""
import numpy as np


def zero(y):
    return np.zeros((y.shape[0], y.shape[1] + 1))


def naive(y):
    f = np.full((y.shape[0], y.shape[1] + 1), np.nan)
    f[:, 1:] = y
    return f


def moving_average(y, k):
    c = np.cumsum(np.hstack([np.zeros((len(y), 1)), y]), axis=1)
    f = np.full_like(c, np.nan)
    f[:, k:] = (c[:, k:] - c[:, :-k]) / k
    return f


def ses(y, a):
    """Simple exponential smoothing, started at the mean of the first 12 months."""
    n, m = y.shape
    f = np.full((n, m + 1), np.nan)
    level = y[:, :12].mean(1)
    f[:, 12] = level
    for t in range(12, m):
        level = level + a * (y[:, t] - level)
        f[:, t + 1] = level
    return f


def _start(y):
    """Size and gap estimates from the first 12 months; a part with no sales counts as one sale of 1 in 24."""
    s = y[:, :12]
    k = (s > 0).sum(1)
    size = np.where(k > 0, s.sum(1) / np.maximum(k, 1), 1.0)
    gap = np.where(k > 0, 12 / np.maximum(k, 1), 24.0)
    return size, gap


def croston(y, a, sba=False):
    """Croston (1972): smooth sale size and gap between sales separately, only when a sale happens.
    sba=True applies the Syntetos-Boylan correction for Croston's upward bias."""
    n, m = y.shape
    f = np.full((n, m + 1), np.nan)
    size, gap = _start(y)
    since = np.ones(n)
    adj = 1 - a / 2 if sba else 1.0
    f[:, 12] = adj * size / gap
    for t in range(12, m):
        hit = y[:, t] > 0
        size = np.where(hit, size + a * (y[:, t] - size), size)
        gap = np.where(hit, gap + a * (since - gap), gap)
        since = np.where(hit, 1, since + 1)
        f[:, t + 1] = adj * size / gap
    return f


def tsb(y, a, b):
    """Teunter-Syntetos-Babai: smooth the chance of a sale every month, so dead parts fade to zero."""
    n, m = y.shape
    f = np.full((n, m + 1), np.nan)
    size, gap = _start(y)
    p = 1 / gap
    f[:, 12] = p * size
    for t in range(12, m):
        hit = y[:, t] > 0
        p = p + b * (hit - p)
        size = np.where(hit, size + a * (y[:, t] - size), size)
        f[:, t + 1] = p * size
    return f


def demand_class(y):
    """Syntetos-Boylan classes from average gap between sales (ADI) and variability of sale size (CV2)."""
    k = (y > 0).sum(1)
    adi = np.where(k > 0, y.shape[1] / np.maximum(k, 1), np.inf)
    pos = np.where(y > 0, y, np.nan)
    with np.errstate(all="ignore"):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            cv2 = np.nan_to_num((np.nanstd(pos, axis=1) / np.nanmean(pos, axis=1)) ** 2)
    return np.select([(adi < 1.32) & (cv2 < .49), (adi >= 1.32) & (cv2 < .49), (adi < 1.32)],
                     ["smooth", "intermittent", "erratic"], "lumpy")


# ---- methods that learn from all parts at once ----

SALES_EDGES = np.array([0, 1, 2, 3, 4, 5, 6, 8, 10, 13, 17, 23, 32, 50])


def lookup_key(y, t):
    """Describe each part at the end of month t-1 by two things a planner can see: units sold in the last
    12 months (14 bands) and whether the last 3 months were empty, at or below pace, or above pace."""
    s12, s3 = y[:, t - 12:t].sum(1), y[:, t - 3:t].sum(1)
    band = np.searchsorted(SALES_EDGES, s12, side="right") - 1
    recent = np.where(s3 == 0, 0, np.where(4 * s3 > s12, 2, 1))
    return band * 3 + recent


def lookup_history(y, t, h, first=12):
    """Every past case known at the end of month t-1: a part's key, and what it sold in the h months after."""
    keys = np.concatenate([lookup_key(y, u) for u in range(first, t - h + 1)])
    sold = np.concatenate([y[:, u:u + h].sum(1) for u in range(first, t - h + 1)])
    return keys, sold


def lookup_targets(y, start, end, h, levels):
    """Stock target per level = that quantile of what parts with the same key went on to sell."""
    out = {p: [] for p in levels}
    for t in range(start, end):
        keys, sold = lookup_history(y, t, h)
        now = lookup_key(y, t)
        table = {k: np.sort(sold[keys == k]) for k in np.unique(now)}
        for p in levels:
            q = {k: (v[min(int(np.ceil(p * len(v) - 1e-9)), len(v)) - 1] if len(v) else 0.0) for k, v in table.items()}
            out[p].append(np.array([q[k] for k in now]))
    return {p: np.stack(v, 1) for p, v in out.items()}
