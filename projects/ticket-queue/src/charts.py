"""Draw the charts on the project page from results/*.csv."""
import pathlib

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
INK, SOFT, GRID, BLUE, GRAY, ORANGE = "#191919", "#666666", "#e6e6e6", "#257de0", "#b9c0c8", "#d9561b"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "text.color": INK, "axes.edgecolor": GRID, "xtick.color": SOFT, "ytick.color": INK})
read = lambda n: pd.read_csv(ROOT / f"results/{n}.csv")


def bars(ax, y, v, color, fmt, h=.38, **k):
    b = ax.barh(y, v, height=h, color=color, **k)
    for r, x in zip(b, v):
        ax.text(x + .006, r.get_y() + r.get_height() / 2, fmt.format(x), va="center", fontsize=10.5)


def done(fig, ax, title, name):
    for s in ax.spines.values():
        s.set_visible(False)
    ax.set_xticks([]); ax.tick_params(length=0)
    ax.set_title(title, loc="left", fontsize=13, fontweight="bold", pad=14)
    fig.tight_layout(); fig.savefig(ROOT / f"assets/{name}.png"); plt.close(fig)


d = read("by_length")[::-1].reset_index(drop=True)
fig, ax = plt.subplots(figsize=(9, 4.4), dpi=150)
bars(ax, d.index + .2, d.share_of_tickets, GRAY, "{:.0%}", label="Share of tickets"); bars(ax, d.index - .2, d.share_of_hours, BLUE, "{:.1%}", label="Share of all open hours")
ax.set_yticks(d.index, "Solved in " + d.solved_in.str.lower()); ax.legend(frameon=False, loc="upper right"); ax.set_xlim(0, .66)
done(fig, ax, "5% of tickets hold more than half of the open hours", "concentration")

d = read("by_state")[:5][::-1].reset_index(drop=True)
label = {"Active": "Assigned to a team", "Awaiting User Info": "Waiting on the user", "New": "New, not yet picked up", "Awaiting Vendor": "Waiting on a vendor", "Awaiting Problem": "Waiting on a known problem"}
fig, ax = plt.subplots(figsize=(9, 3.3), dpi=150)
bars(ax, d.index, d.share, [ORANGE if s in ("Awaiting User Info", "New") else GRAY for s in d.state], "{:.0%}", .58)
ax.set_yticks(d.index, [label[s] for s in d.state]); ax.set_xlim(0, .4)
done(fig, ax, "Most open time is spent waiting to start or waiting on the user", "where-time-goes")

a, b = read("routing"), read("second_step")
rows = [("First team the ticket goes to", a.first_team_right[0], a.with_rule_right[0]), ("Next team when it is passed on", b.people_right[0], b.with_rule_right[0])][::-1]
fig, ax = plt.subplots(figsize=(9, 3.4), dpi=150)
for i, (_, p, q) in enumerate(rows):
    bars(ax, [i + .2], [p], BLUE, "{:.0%}", label="People" if i else None); bars(ax, [i - .2], [q], GRAY, "{:.0%}", label="Lookup table from past tickets" if i else None)
ax.set_yticks(range(2), [r[0] for r in rows]); ax.legend(frameon=False, loc="center right"); ax.set_xlim(0, 1.15)
done(fig, ax, "How often each picks the team that solves it", "routing")
