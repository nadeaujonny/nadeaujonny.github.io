"""Download the Dominick's orange juice scanner data and save it as data/oj.csv, one row per store, product and week.

Source: the `orangeJuice` data set in the R package bayesm (Rossi, GPL), from Dominick's Finer Foods store scanner records
released by the Kilts Center at the University of Chicago Booth School of Business. Described in Montgomery (1997).
The data is not copied into this repository. Needs: pip install rdata pandas numpy
"""
import pathlib
import urllib.request

import numpy as np
import pandas as pd
import rdata

URL = "https://raw.githubusercontent.com/cran/bayesm/master/data/orangeJuice.rda"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data"
PRODUCTS = {1: ("Tropicana Premium", 64, "Premium"), 2: ("Tropicana Premium", 96, "Premium"), 3: ("Florida's Natural", 64, "Premium"), 4: ("Tropicana", 64, "National"), 5: ("Minute Maid", 64, "National"),
            6: ("Minute Maid", 96, "National"), 7: ("Citrus Hill", 64, "National"), 8: ("Tree Fresh", 64, "Regional"), 9: ("Florida Gold", 64, "Regional"), 10: ("Dominick's", 64, "Store brand"), 11: ("Dominick's", 128, "Store brand")}


def main():
    OUT.mkdir(exist_ok=True)
    raw = OUT / "orangeJuice.rda"
    if not raw.exists():
        urllib.request.urlretrieve(URL, raw)
    yx = rdata.conversion.convert(rdata.parser.parse_file(raw))["orangeJuice"]["yx"]
    yx.columns = [str(c) for c in yx.columns]
    df = yx[["store", "brand", "week", "deal", "feat", "profit"]].astype({"store": int, "brand": int, "week": int, "deal": int, "feat": int})
    df["oz"] = np.exp(yx.logmove)                                   # ounces sold that week
    df["price"] = yx[[f"price{b}" for b in range(1, 12)]].to_numpy()[np.arange(len(yx)), yx.brand.to_numpy().astype(int) - 1]  # dollars per ounce
    df["name"] = df.brand.map(lambda b: f"{PRODUCTS[b][0]} {PRODUCTS[b][1]} oz")
    df["tier"] = df.brand.map(lambda b: PRODUCTS[b][2])
    df["size"] = df.brand.map(lambda b: PRODUCTS[b][1])
    assert len(df) == 106_139 and df.store.nunique() == 83 and not df.duplicated(["store", "brand", "week"]).any(), "this is not the whole data set"
    assert (df.price > 0).all() and df.profit.between(-100, 100).all()
    df.to_csv(OUT / "oj.csv", index=False)
    print(f"{len(df):,} rows, {df.store.nunique()} stores, {df.brand.nunique()} products, weeks {df.week.min()} to {df.week.max()}")


if __name__ == "__main__":
    main()
