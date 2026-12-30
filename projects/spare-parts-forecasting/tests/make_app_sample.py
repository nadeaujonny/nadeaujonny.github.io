"""Make app/sample.js (a made-up maintenance stockroom) and tests/app_key.json (what the study's own Python gives on it)."""
import json
import pathlib
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
import inventory as inv
import methods as m

rng = np.random.default_rng(12)
KINDS = [("Filter", 6, 40), ("Belt", 15, 90), ("Bearing", 8, 220), ("Seal kit", 12, 160), ("Relay", 9, 75), ("Fuse", 1, 9), ("Sensor", 35, 420), ("Valve", 40, 600), ("Pump", 180, 1900), ("Hose", 14, 130), ("Coupling", 20, 240), ("Contactor", 45, 380)]
N, T = 420, 48
y, rows = np.zeros((N, T), int), []
for i in range(N):
    kind, lo, hi = KINDS[i % len(KINDS)]
    rate = np.exp(rng.normal(-1.1, 1.05))
    level = np.full(T, rate)
    u = rng.random()
    if u < .16:
        level[rng.integers(8, 44):] *= .08      # machine retired
    elif u < .28:
        level[:rng.integers(8, 40)] *= .1       # machine added
    size = 1 + (rng.random() < .3) * rng.integers(1, 4)
    y[i] = rng.poisson(level * rng.gamma(1.5, 1 / 1.5, T)) * size
    s12 = y[i, -12:].sum()
    rows.append(dict(part=f"{kind[:2].upper()}-{1000 + i}", description=f"{kind}, {rng.choice(['small', 'medium', 'large', 'heavy duty', 'metric', 'spare'])}", on_hand=int(rng.poisson(max(.4, s12 / 12 * rng.choice([.5, 2, 4, 9])))),
                     on_order=int(rng.random() < .15) * int(rng.integers(1, 5)), unit_cost=round(float(np.exp(rng.uniform(np.log(lo), np.log(hi)))), 2), y=y[i].tolist()))
labels = [f"{2023 + k // 12}-{k % 12 + 1:02d}" for k in range(T)]
(ROOT / "app/sample.js").write_text("// Made-up stockroom from tests/make_app_sample.py. No real parts or sales.\nexport default {\n labels: " + json.dumps(labels) + ",\n parts: [\n" + ",\n".join("  " + json.dumps(r) for r in rows) + "\n ]\n};\n")
P, K, key = [.5, .6, .7, .75, .8, .85, .9, .925, .95, .97, .98, .99], [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24], []
f = y.astype(float)
for lead in (1, 2, 3):
    h, start = lead + 1, T - 12 - lead - 1
    out = dict(lead=lead, now=m.lookup_key(f, T).tolist(), lookup=[], rule=[])
    for p, S in m.lookup_targets(f, start, T, h, P).items():
        d, s, st = inv.simulate(f, S, start, lead)
        out["lookup"].append([d.sum(), s.sum() / d.sum(), st.sum()])
    ma = m.moving_average(f, 12)[:, start:T]
    for k in K:
        d, s, st = inv.simulate(f, np.ceil(k * ma - 1e-9), start, lead)
        out["rule"].append([d.sum(), s.sum() / d.sum(), st.sum()])
    keys, sold = m.lookup_history(f, T, h)
    out["targets"] = {str(p): [float(np.sort(sold[keys == k])[min(int(np.ceil(p * (keys == k).sum() - 1e-9)), (keys == k).sum()) - 1]) if (keys == k).any() else 0 for k in out["now"]] for p in (.8, .9, .95)}
    key.append(out)
(ROOT / "tests/app_key.json").write_text(json.dumps(key))
print(N, "parts,", round((y == 0).mean(), 3), "of months are zero")
