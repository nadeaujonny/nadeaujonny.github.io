"""Draw the two charts on the project page from results/*.csv."""
import pathlib

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
INK, SOFT, GRID = "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "text.color": INK, "axes.edgecolor": GRID,
                     "xtick.color": SOFT, "ytick.color": SOFT, "axes.labelcolor": SOFT})


def frame(ax, title):
    for s in ("top", "right", "left"):
        ax.spines[s].set_visible(False)
    ax.tick_params(length=0)
    ax.set_title(title, loc="left", fontsize=13, fontweight="bold", color=INK, pad=14)


c = pd.read_csv(ROOT / "results/stock_vs_fill.csv")
fig, ax = plt.subplots(figsize=(9, 5.2), dpi=150)
ax.grid(color=GRID, lw=.8); ax.set_axisbelow(True)
style = {"SES": ("#b5b5b5", 1.4), "TSB": ("#b5b5b5", 1.4), "Moving average": ("#b5b5b5", 1.4),
         "Resampled history": ("#b5b5b5", 1.4), "Croston": ("#00b894", 2.2), "SBA": ("#00b894", 2.2), "Months of supply": ("#f47230", 2.4),
         "Similar-parts lookup": ("#257de0", 2.6)}
for name, (col, w) in style.items():
    d = c[c.policy == name].sort_values("fill")
    d = d[d.fill >= .6]
    ax.plot(d.fill * 100, d.stock / 1000, color=col, lw=w, solid_capstyle="round", zorder=3 if w > 2 else 2)
ax.set_xlim(60, 99); ax.set_ylim(0, 34)
ax.set_xlabel("Fill rate: share of units shipped from stock (%)"); ax.set_ylabel("Average stock on hand (thousand units)")
ax.annotate("Months of supply\n(rule of thumb)", (94.4, 23.87), (85.6, 26.5), color=INK, arrowprops=dict(arrowstyle="-", color=SOFT, lw=.8))
ax.annotate("Similar-parts\nlookup", (94.2, 16.67), (95.4, 10.5), color=INK, arrowprops=dict(arrowstyle="-", color=SOFT, lw=.8))
ax.annotate("Croston and SBA", (73.7, 6.56), (64, 10.4), color=INK, arrowprops=dict(arrowstyle="-", color=SOFT, lw=.8))
ax.annotate("Four other methods", (71.3, 4.98), (73.4, 2.0), color=SOFT, arrowprops=dict(arrowstyle="-", color=SOFT, lw=.8))
frame(ax, "The rule of thumb holds up to about 85% fill, then gets expensive")
fig.tight_layout(); fig.savefig(ROOT / "assets/stock-vs-fill.png"); plt.close(fig)

a = pd.read_csv(ROOT / "results/accuracy.csv", index_col=0).sort_values("mae", ascending=False)
fig, ax = plt.subplots(figsize=(9, 3.6), dpi=150)
b = ax.barh(a.index, a.mae, color=["#f47230" if i == "Always zero" else "#257de0" for i in a.index], height=.55)
for r, v in zip(b, a.mae):
    ax.text(v + .02, r.get_y() + r.get_height() / 2, f"{v:.2f}", va="center", color=INK)
ax.set_xticks([]); ax.spines["bottom"].set_visible(False); ax.tick_params(axis="y", colors=INK)
frame(ax, "Average 3-month error, in units (lower looks better)")
fig.tight_layout(); fig.savefig(ROOT / "assets/average-error.png")
