"""Answer key for the planning engine: the same rules written separately in Python, as a day-by-day simulation.

Writes tests/reference_cases.json (random small factories plus the expected planned orders, reschedule
messages, clear-to-build dates and ship dates). core.test.mjs checks the JavaScript engine against it.
Run: python3 tests/reference_mrp.py
"""
import collections
import json
import math
import pathlib
import random

AS_OF, SLIP, TOL = 20000, 7, 7


def factory(rng):
    """Three layers: finished F*, sub-assemblies S*, bought parts B*."""
    parts, bom = {}, {}
    for i in range(rng.randint(3, 6)):
        parts[f"B{i}"] = dict(make=False)
    for i in range(rng.randint(1, 3)):
        parts[f"S{i}"] = dict(make=True)
        bom[f"S{i}"] = {b: rng.randint(1, 3) for b in rng.sample([p for p in parts if p[0] == "B"], 2)}
    for i in range(rng.randint(1, 2)):
        kids = rng.sample([p for p in parts if p[0] in "BS"], 3)
        parts[f"F{i}"] = dict(make=True)
        bom[f"F{i}"] = {k: rng.randint(1, 2) for k in kids}
    for p in parts.values():
        p.update(lead=rng.randint(1, 20), on_hand=rng.choice([0, 0, 5, 12, 30]), ss=rng.choice([0, 0, 0, 4]),
                 min=rng.choice([0, 0, 10, 25]), mult=rng.choice([0, 0, 5, 10]))
    make, buy = [p for p in parts if parts[p]["make"]], [p for p in parts if not parts[p]["make"]]
    orders = [dict(id=f"O{i}", part=rng.choice(make), qty=rng.randint(1, 15), due=AS_OF + rng.randint(-4, 60)) for i in range(rng.randint(2, 7))]
    wos = [dict(id=f"W{i:02}", part=rng.choice(make), qty=rng.randint(1, 20), due=AS_OF + rng.randint(-3, 50), issued=rng.random() < .2) for i in range(rng.randint(0, 6))]
    pos = [dict(id=f"P{i:02}", part=rng.choice(buy), qty=rng.randint(5, 40), due=AS_OF + rng.randint(-6, 60),
                promise=rng.choice([None, AS_OF + rng.randint(-3, 70)])) for i in range(rng.randint(0, 9))]
    return parts, bom, orders, wos, pos


def layers(parts, bom):
    depth = {}
    def down(p, d):
        if depth.get(p, -1) < d:
            depth[p] = d
            for k in bom.get(p, {}):
                down(k, d + 1)
    for p in parts:
        down(p, 0)
    return sorted(parts, key=lambda p: (depth[p], p))


def land(po):
    d = po["promise"] if po["promise"] is not None else po["due"]
    return AS_OF + SLIP if d < AS_OF else d


def solve_mrp(parts, bom, orders, wos, pos):
    want = collections.defaultdict(collections.Counter)      # part -> day -> quantity
    for o in orders:
        want[o["part"]][max(o["due"], AS_OF)] += o["qty"]
    for w in wos:
        if not w["issued"]:
            for k, q in bom[w["part"]].items():
                want[k][max(w["due"] - parts[w["part"]]["lead"], AS_OF)] += q * w["qty"]
    planned, moves = [], {}
    for name in layers(parts, bom):
        p = parts[name]
        queue = collections.deque(sorted([(land(x), 0, i, x) for i, x in enumerate(pos) if x["part"] == name] +
                                         [(max(x["due"], AS_OF), 1, i, x) for i, x in enumerate(wos) if x["part"] == name],
                                         key=lambda z: z[:3]))
        have, made = p["on_hand"], []
        for today in range(AS_OF, AS_OF + 200):               # walk the calendar
            if today not in want[name]:
                continue
            have -= want[name][today]
            while have < p["ss"]:
                empty = have < 0
                if queue:
                    when, _, _, x = queue.popleft()
                    have += x["qty"]
                    if when > today:
                        moves[x["id"]] = ["Expedite" if empty else "Watch", today]
                    elif today - when > TOL:
                        moves[x["id"]] = ["Push out", today]
                else:
                    lot = max(p["ss"] - have, p["min"])
                    if p["mult"]:
                        lot = math.ceil(lot / p["mult"]) * p["mult"]
                    have += lot
                    made.append((today, lot))
        for _, _, _, x in queue:
            moves[x["id"]] = ["Cancel or hold", None]
        for today, lot in made:
            planned.append([name, lot, today, today - p["lead"]])
            for k, q in bom.get(name, {}).items():
                want[k][max(today - p["lead"], AS_OF)] += q * lot
    return sorted(planned), moves


def solve_ctb(parts, bom, orders, wos, pos):
    """Every unit of supply is its own token, handed out one at a time."""
    bins = {p: [AS_OF] * parts[p]["on_hand"] for p in parts}
    for x in pos:
        bins[x["part"]] += [land(x)] * x["qty"]
    done = {}
    line = sorted(wos, key=lambda w: (w["due"] - parts[w["part"]]["lead"], w["id"]))

    def grab(part, n):
        for w in line:
            if w["part"] == part and w["id"] not in done:
                work(w)
        bins[part].sort()
        got, bins[part] = bins[part][:n], bins[part][n:]
        got += [AS_OF + parts[part]["lead"]] * (n - len(got))
        return max(got + [AS_OF])

    def work(w):
        done[w["id"]] = None
        lead = parts[w["part"]]["lead"]
        clear = AS_OF
        if not w["issued"]:
            for k, q in bom[w["part"]].items():
                clear = max(clear, grab(k, q * w["qty"]))
        end = max(w["due"], AS_OF) if w["issued"] else max(w["due"] - lead, clear) + lead
        done[w["id"]] = [clear, end]
        bins[w["part"]] += [end] * w["qty"]

    for w in line:
        if w["id"] not in done:
            work(w)
    ships = {o["id"]: grab(o["part"], o["qty"]) for o in sorted(orders, key=lambda o: (o["due"], o["id"]))}
    return done, ships


def main():
    rng = random.Random(11)
    cases = []
    for _ in range(400):
        f = factory(rng)
        planned, moves = solve_mrp(*f)
        wo, ship = solve_ctb(*f)
        parts, bom, orders, wos, pos = f
        cases.append(dict(parts=parts, bom=bom, orders=orders, wos=wos, pos=pos,
                          expect=dict(planned=planned, moves=moves, wo=wo, ship=ship)))
    out = pathlib.Path(__file__).with_name("reference_cases.json")
    out.write_text(json.dumps(cases, separators=(",", ":")))
    print(len(cases), "cases,", sum(len(c["expect"]["planned"]) for c in cases), "planned orders,",
          sum(len(c["expect"]["moves"]) for c in cases), "messages")


if __name__ == "__main__":
    main()
