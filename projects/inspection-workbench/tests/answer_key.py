"""Answer key for the quality math, worked out with scipy and statsmodels instead of my own formulas.

Reads the sample data plus 60 random gauge studies and 60 random measurement sets, and writes answer_key.json.
core.test.mjs checks the JavaScript against it. Run: python3 tests/answer_key.py  (needs numpy, pandas, scipy, statsmodels)
"""
import json
import pathlib

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
from scipy import integrate, stats
from statsmodels.stats.anova import anova_lm
from statsmodels.stats.diagnostic import normal_ad

rng = np.random.default_rng(7)


def range_constants(n):
    """d2 and d3 by integrating the distribution of the range, instead of reading them from a table."""
    x = np.linspace(-8, 8, 3201)
    F = stats.norm.cdf(x)
    mean = integrate.simpson(1 - F**n - (1 - F) ** n, x=x)
    # E[range^2] = 2 * double integral over x < y of 1 - F(y)^n - (1-F(x))^n + (F(y)-F(x))^n
    Fx, Fy = np.meshgrid(F, F, indexing="ij")
    inner = np.triu(1 - Fy**n - (1 - Fx) ** n + np.clip(Fy - Fx, 0, 1) ** n)
    inner[np.diag_indices_from(inner)] /= 2  # the triangle's edge counts half
    second = 2 * np.trapezoid(np.trapezoid(inner, x, axis=1), x)
    return mean, np.sqrt(second - mean**2)


def study(df):
    """Crossed gauge study from a fitted two-way model."""
    p, o = df.part.nunique(), df.operator.nunique()
    t = len(df) // (p * o)
    full = anova_lm(smf.ols("value ~ C(part) * C(operator)", df).fit(), typ=2)
    pi = full.loc["C(part):C(operator)", "PR(>F)"]
    keep = pi <= 0.25
    tab = full if keep else anova_lm(smf.ols("value ~ C(part) + C(operator)", df).fit(), typ=2)
    ms = (tab.sum_sq / tab.df).to_dict()
    e = ms["Residual"]
    i = ms["C(part):C(operator)"] if keep else e
    vi = max(0, (i - e) / t)
    vo = max(0, (ms["C(operator)"] - i) / (p * t)) + vi
    vp = max(0, (ms["C(part)"] - i) / (o * t))
    vg = e + vo
    return dict(interactionP=pi, repeat=e**0.5, reproduce=vo**0.5, gauge=vg**0.5, part=vp**0.5, pctStudy=100 * (vg / (vg + vp)) ** 0.5)


# A widely published teaching data set: 10 parts, 3 people, 3 readings each
A = """.29 -.56 1.34 .47 -.80 .02 .59 -.31 2.26 -1.36 .41 -.68 1.17 .50 -.92 -.11 .75 -.20 1.99 -1.25 .64 -.58 1.27 .64 -.84 -.21 .66 -.17 2.01 -1.31
.08 -.47 1.19 .01 -.56 -.20 .47 -.63 1.80 -1.68 .25 -1.22 .94 1.03 -1.20 .22 .55 .08 2.12 -1.62 .07 -.68 1.34 .20 -1.28 .06 .83 -.34 2.19 -1.50
.04 -1.38 .88 .14 -1.46 -.29 .02 -.46 1.77 -1.49 -.11 -1.13 1.09 .20 -1.07 -.67 .01 -.56 1.45 -1.77 -.15 -.96 .67 .11 -1.45 -.49 .21 -.49 1.87 -2.16"""
known = pd.DataFrame([dict(part=i % 10 + 1, operator="ABC"[k], value=float(v)) for k, row in enumerate(A.splitlines()) for i, v in enumerate(row.split())])

studies = [known]
for _ in range(60):
    p, o, t = rng.integers(3, 11), rng.integers(2, 5), rng.integers(2, 4)
    P, O, I = rng.normal(0, rng.choice([0.2, 1, 3]), p), rng.normal(0, rng.choice([0, 0.5, 1]), o), rng.normal(0, rng.choice([0, 1]), (p, o))
    studies.append(pd.DataFrame([dict(part=a + 1, operator=f"op{b}", value=round(10 + P[a] + O[b] + I[a, b] + rng.normal(0, 0.5), 4)) for a in range(p) for b in range(o) for _ in range(t)]))

sets = []
for _ in range(60):
    kind, n = rng.integers(3), int(rng.integers(20, 300))
    v = np.round(rng.normal(5, 0.7, n) if kind == 0 else rng.gamma(2, 1, n) if kind == 1 else rng.uniform(0, 4, n), 4)
    lo, hi = float(np.round(v.mean() - 2.6, 3)), float(np.round(v.mean() + 2.1, 3))
    m, s = v.mean(), v.std(ddof=1)
    a2, p = normal_ad(v)
    sets.append(dict(values=v.tolist(), lower=lo, upper=hi, a2=a2, p=p, ppk=min(m - lo, hi - m) / (3 * s), out=stats.norm.cdf(lo, m, s) + stats.norm.sf(hi, m, s)))

out = dict(
    constants=[[n, *range_constants(n)] for n in range(2, 11)],
    normal=[[z, stats.norm.cdf(z)] for z in np.linspace(-7, 7, 57)],
    fTail=[[f, a, b, stats.f.sf(f, a, b)] for f in (0.1, 0.7, 1.3, 2.5, 9, 40) for a, b in ((1, 5), (4, 20), (18, 60), (9, 2))],
    studies=[dict(rows=d.to_dict("records"), key=study(d)) for d in studies],
    sets=sets,
)
pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(out, default=float))
print("published example:", {k: round(v, 5) for k, v in out["studies"][0]["key"].items()})
print("constants:", [[n, round(a, 3), round(b, 3)] for n, a, b in out["constants"]])
