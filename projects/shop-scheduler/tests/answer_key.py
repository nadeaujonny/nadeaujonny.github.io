"""Answer key for the scheduler, written a different way: the clock moves in 15-minute steps and every machine is looked at on every step.

The JavaScript jumps from event to event. If both give every job step the same start and finish under every rule, the calendar math,
the queues and the rules are all doing the same thing. Run: python3 tests/answer_key.py   (writes answer_key.json)
"""
import datetime as dt
import json
import pathlib
import random

TICK, START = 0.25, 7
AS_OF = dt.date(2027, 1, 4)  # a Monday


def simulate(jobs, centers, rule, hot):
    w0 = AS_OF.weekday()
    state = [dict(j=j, i=i, at=0, ready=j["release_h"], left=sum(o[1] for o in j["ops"]), out=[]) for i, j in enumerate(jobs)]
    machines = {c: [None] * v["machines"] for c, v in centers.items()}
    waiting = {c: [] for c in centers}
    for s in state:
        waiting[s["j"]["ops"][0][0]].append(s)
    todo, k = sum(len(j["ops"]) for j in jobs), 0
    while todo:
        t = k * TICK
        d, h = int(t // 24), t % 24
        for c, v in centers.items():
            if (w0 + d) % 7 >= 5 or not START <= h < START + v["hours"]:
                continue
            for mi, cur in enumerate(machines[c]):          # free machines take work
                if cur is not None:
                    continue
                ready = [s for s in waiting[c] if s["ready"] <= t]
                if not ready:
                    break
                def rank(s):
                    j, o = s["j"], s["j"]["ops"][s["at"]]
                    steps = len(j["ops"]) - s["at"]
                    key = dict(EDD=j["due_h"], SPT=o[1], FIFO=s["ready"], CR=(j["due_h"] - t) / s["left"], SLACK=(j["due_h"] - t - s["left"]) / steps)[rule]
                    return (0 if j["job"] in hot else 1, key, s["ready"], s["i"])
                s = min(ready, key=rank)
                waiting[c].remove(s)
                machines[c][mi] = [s, s["j"]["ops"][s["at"]][1], t]
            for mi, cur in enumerate(machines[c]):          # work one step
                if cur is None:
                    continue
                cur[1] -= TICK
                if cur[1] <= 1e-9:
                    s = cur[0]
                    s["out"].append([cur[2], t + TICK])
                    s["left"] -= s["j"]["ops"][s["at"]][1]
                    s["at"] += 1
                    s["ready"] = t + TICK
                    machines[c][mi] = None
                    todo -= 1
                    if s["at"] < len(s["j"]["ops"]):
                        waiting[s["j"]["ops"][s["at"]][0]].append(s)
        k += 1
    return {s["j"]["job"]: s["out"] for s in state}


rng, cases = random.Random(5), []
for _ in range(120):
    centers = {f"C{i}": dict(machines=rng.choice([1, 1, 2, 3]), hours=rng.choice([8, 8, 10, 16])) for i in range(rng.randint(2, 5))}
    parts = {f"P{i}": [(rng.choice(list(centers)), rng.choice([0, .25, .5, 1]), rng.choice([.05, .1, .25, .5])) for _ in range(rng.randint(1, 5))] for i in range(rng.randint(2, 6))}
    jobs = []
    for i in range(rng.randint(3, 22)):
        part, qty, rel = rng.choice(list(parts)), rng.choice([1, 5, 10, 25, 60]), rng.choice([0, 0, 0, 1, 3, 8])
        due = rel + rng.randint(1, 20)
        jobs.append(dict(job=f"J{i}", part=part, qty=qty, due=iso if (iso := (AS_OF + dt.timedelta(due)).isoformat()) else "", release=(AS_OF + dt.timedelta(rel)).isoformat(),
                         due_h=(due + 1) * 24, release_h=rel * 24, ops=[(c, max(TICK, round((su + ru * qty) / TICK) * TICK)) for c, su, ru in parts[part]]))
    hot = [j["job"] for j in jobs if rng.random() < .08]
    out = dict(jobs=[{k: j[k] for k in ("job", "part", "qty", "due", "release")} for j in jobs], centers=[dict(work_center=c, machines=v["machines"], hours_per_day=v["hours"]) for c, v in centers.items()],
               routings=[dict(part=p, step=10 * (i + 1), work_center=c, setup_hours=su, run_hours_each=ru) for p, ops in parts.items() for i, (c, su, ru) in enumerate(ops)], hot=hot, want={})
    for rule in ("EDD", "CR", "SLACK", "SPT", "FIFO"):
        out["want"][rule] = simulate(jobs, centers, rule, set(hot))
    cases.append(out)
pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(cases))
print(len(cases), "shops,", sum(len(j) for c in cases for j in c["want"]["EDD"].values()), "job steps per rule")
