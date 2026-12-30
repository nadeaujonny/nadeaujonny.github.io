"""Draw the charts on the project page from results/*.csv."""
import pathlib

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
INK, SOFT, GRID, BLUE, ORANGE, GRAY = "#191919", "#666666", "#e6e6e6", "#257de0", "#d9561b", "#b9c0c8"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "text.color": INK, "axes.edgecolor": GRID, "xtick.color": SOFT, "ytick.color": INK})
p = pd.read_csv(ROOT / "results/feature_week.csv").sort_values("own").reset_index(drop=True)


def frame(ax, title):
    for s in ("top", "right", "left"):
        ax.spines[s].set_visible(False)
    ax.tick_params(length=0); ax.grid(axis="x", color=GRID, lw=.8); ax.set_axisbelow(True); ax.axvline(0, color=SOFT, lw=1)
    ax.set_title(title, loc="left", fontsize=13, fontweight="bold", pad=14)


fig, ax = plt.subplots(figsize=(9, 5.6), dpi=150)
ax.barh(p.index + .19, p.own, height=.36, color=BLUE, label="The advertised product")
ax.barh(p.index - .19, p.other_products, height=.36, color=ORANGE, label="All other orange juice in the store")
ax.set_yticks(p.index, p["product"]); ax.set_xlabel("Change in gross margin that week, dollars per store", color=SOFT)
ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(.4, -.13), ncol=2)
frame(ax, "An ad lifts the advertised product, and the others often lose")
fig.tight_layout(); fig.savefig(ROOT / "assets/own-vs-others.png"); plt.close(fig)

q = p.sort_values("net").reset_index(drop=True)
fig, ax = plt.subplots(figsize=(9, 5.6), dpi=150)
ax.hlines(q.index, q.net_low, q.net_high, color=GRAY, lw=7, label="Counting weeks as the evidence", capstyle="round")
ax.hlines(q.index, q.net_low_if_stores, q.net_high_if_stores, color=INK, lw=7, label="Counting stores as the evidence, which looks too sure", capstyle="butt")
ax.plot(q.net, q.index, "o", color="white", ms=4.5, zorder=3)
ax.set_yticks(q.index, q["product"]); ax.set_xlabel("Net change in the store's orange juice gross margin from one ad week, dollars", color=SOFT)
ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(.4, -.13), ncol=2)
frame(ax, "Same estimates, two ways of judging how sure they are")
fig.tight_layout(); fig.savefig(ROOT / "assets/how-sure.png"); plt.close(fig)

c = pd.read_csv(ROOT / "results/price_response.csv").sort_values("price_response").reset_index(drop=True)
fig, ax = plt.subplots(figsize=(9, 5.2), dpi=150)
ax.hlines(c.index, c.price_response - 1.96 * c.se, c.price_response + 1.96 * c.se, color=GRAY, lw=6, capstyle="round")
ax.plot(c.price_response, c.index, "o", color=BLUE, ms=7, label="Sales change for a 1% price change", zorder=3)
ax.plot(c.break_even, c.index, "|", color=ORANGE, ms=16, mew=3, label="Break-even: left of this, a price cut adds margin")
ax.set_yticks(c.index, c["product"]); ax.set_xlabel("Percent change in ounces sold when the price rises 1%", color=SOFT); ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(.4, -.13), ncol=1)
frame(ax, "For most products, a plain price cut loses money on that product")
ax.axvline(0, color="white", lw=0)
fig.tight_layout(); fig.savefig(ROOT / "assets/price-response.png")
