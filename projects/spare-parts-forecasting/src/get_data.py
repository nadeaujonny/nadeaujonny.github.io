"""Download the car parts demand data and save it as data/carparts.csv.

Source: the `carparts` data set in the R package expsmooth (GPL-3), from
Hyndman, Koehler, Ord and Snyder, "Forecasting with Exponential Smoothing" (Springer, 2008).
The data is not copied into this repository. Needs: pip install rdata numpy pandas
"""
import pathlib
import urllib.request

import numpy as np
import pandas as pd
import rdata.parser as rp

URL = "https://raw.githubusercontent.com/cran/expsmooth/master/data/carparts.rda"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data"
MONTHS, PARTS = 51, 2674
R_NA_INT = -2147483648  # how R stores a missing integer; read literally it looks like huge negative sales


def objects(root):
    """Walk every R object in the file."""
    stack, seen = [root], set()
    while stack:
        o = stack.pop()
        if not isinstance(o, rp.RObject) or id(o) in seen:
            continue
        seen.add(id(o))
        yield o
        stack.extend([o.value] if isinstance(o.value, rp.RObject) else
                     list(o.value) if isinstance(o.value, (list, tuple)) else [])
        stack.append(o.attributes)


def main():
    OUT.mkdir(exist_ok=True)
    raw = OUT / "carparts.rda"
    if not raw.exists():
        urllib.request.urlretrieve(URL, raw)
    found = [(o.info.type.name, o.value) for o in objects(rp.parse_file(raw).object)
             if o.info.type.name in ("INT", "STR")]
    values = next(v for t, v in found if t == "INT" and len(v) == MONTHS * PARTS)
    ids = next(v for t, v in found if t == "STR" and len(v) == PARTS)
    y = np.asarray(values, dtype=float).reshape(PARTS, MONTHS)
    y[y == R_NA_INT] = np.nan
    if np.nanmin(y) < 0:
        raise SystemExit("negative sales left after cleaning: check the missing-value code")
    df = pd.DataFrame(y, index=[x.value.decode() for x in ids],
                      columns=pd.period_range("1998-01", periods=MONTHS, freq="M").astype(str))
    df.index.name = "part"
    df.to_csv(OUT / "carparts.csv")
    print(f"{PARTS} parts x {MONTHS} months; {int(np.isnan(y).any(1).sum())} parts have missing months")


if __name__ == "__main__":
    main()
