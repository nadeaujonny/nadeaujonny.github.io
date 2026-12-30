"""A second, separate build of every test in app/core.js, in Python. Makes 60 small random companies where conflicts are common,
works out the expected findings, and saves both to answer_key.json. Run: python3 tests/answer_key.py"""
import datetime as dt
import itertools
import json
import pathlib
import random
import re

GENERIC = re.compile(r"(^|[^a-z])(admin|administrator|test|temp|shared|generic|service|svc|training|kiosk|scanner)([^a-z]|$)", re.I)
AS_OF = dt.date(2027, 1, 4)


def company(rng):
    perms = [f"P{k}" for k in range(rng.randint(6, 12))]
    roles = {f"Role {chr(65 + k)}": set(rng.sample(perms, rng.randint(1, 4))) for k in range(rng.randint(4, 9))}
    rules = [rng.sample(perms, 2) for _ in range(rng.randint(2, 6))]
    depts, users, access = ["Finance", "Sales", "Plant", "IT"][: rng.randint(2, 4)], [], []
    home = {r: rng.choice(depts) for r in roles}                                  # each role mostly belongs to one department
    for k in range(rng.randint(15, 60)):
        dept = rng.choice(depts)
        name = rng.choice(["", "", "", "", "", "temp ", "Shared ", "svc_", "Training-"]) + f"user{k}"
        login = "" if rng.random() < .12 else (AS_OF - dt.timedelta(days=rng.choice([1, 5, 40, 89, 90, 91, 200, 700]))).isoformat()
        users.append(dict(user=name.strip().replace(" ", "."), name=name.strip(), department=dept, manager=rng.choice(["Ann", "Bo", "", "Cy"]), status=rng.choice(["Active"] * 8 + ["Terminated", "Leave"]), last_login=login))
        mine = [r for r in roles if home[r] == dept and rng.random() < .55] + [r for r in roles if rng.random() < .07]
        for r in dict.fromkeys(mine):
            access.append(dict(user=users[-1]["user"], role=r, granted_on="" if rng.random() < .1 else (AS_OF - dt.timedelta(days=rng.choice([3, 29, 30, 31, 200, 900]))).isoformat()))
    if rng.random() < .5:
        access.append(dict(user="ghost", role=rng.choice(list(roles)), granted_on=""))
    rows = [dict(role=r, permission=p, privileged="Y" if p == perms[0] else "") for r, ps in roles.items() for p in sorted(ps)]
    return dict(users=users, access=access, roles=rows, rules=[dict(permission_a=a, permission_b=b, risk=f"{a}+{b}") for a, b in rules])


def expect(c):
    roles = {}
    for r in c["roles"]:
        roles.setdefault(r["role"], set()).add(r["permission"])
    privileged = {r["permission"] for r in c["roles"] if r["privileged"] == "Y"}
    user = {u["user"]: u for u in c["users"]}
    held = {}
    for a in c["access"]:
        held.setdefault(a["user"], {})[a["role"]] = dt.date.fromisoformat(a["granted_on"]) if a["granted_on"] else None
    active = lambda u: u in user and user[u]["status"] == "Active"
    dept = lambda u: user[u]["department"] if u in user else ""
    out = dict(conflicts=[], toxic=[], fixes={}, leavers=sorted(u for u in held if not active(u)), dormant=[], generic=[], unusual=[], privileged=sorted(u for u, rs in held.items() if any(roles[r] & privileged for r in rs)))
    for u, rs in held.items():
        mine = []
        for n, rule in enumerate(c["rules"]):
            A, B = [{r for r in rs if rule[k] in roles[r]} for k in ("permission_a", "permission_b")]
            if A and B:
                mine.append((A, B)); out["conflicts"].append([u, n, bool(A & B)])
        if mine:
            peers = [p for p in held if p != u and dept(p) == dept(u)]
            common = {r: (sum(r in held[p] for p in peers) / len(peers) if peers else 0) for r in rs}
            best = None
            for size in range(1, len(rs) + 1):
                for gone in itertools.combinations(sorted(rs), size):
                    if all(A <= set(gone) or B <= set(gone) for A, B in mine):
                        cand = (round(sum(common[r] for r in gone), 9), -sum((rs[r] - dt.date(1970, 1, 1)).days if rs[r] else 0 for r in gone), "|".join(gone))
                        best = min(best, cand) if best else cand
                if best:
                    break
            out["fixes"][u] = best[2].split("|")
    for r, ps in roles.items():
        for n, rule in enumerate(c["rules"]):
            if rule["permission_a"] in ps and rule["permission_b"] in ps:
                out["toxic"].append([r, n, sum(r in rs for rs in held.values())])
    for u, rs in held.items():
        if not active(u):
            continue
        login = user[u]["last_login"]
        first = min((d for d in rs.values()), key=lambda d: d or dt.date.min)
        fresh = first is not None and all(rs.values()) and (AS_OF - min(rs.values())).days < 30
        if not login:
            if not fresh:
                out["dormant"].append([u, None])
        elif (AS_OF - dt.date.fromisoformat(login)).days > 90:
            out["dormant"].append([u, (AS_OF - dt.date.fromisoformat(login)).days])
        shared = bool(GENERIC.search(u) or GENERIC.search(user[u]["name"] or u))
        if shared or not user[u]["manager"]:
            out["generic"].append([u, shared, not user[u]["manager"]])
    for r in roles:
        H = [u for u, rs in held.items() if r in rs and active(u) and dept(u)]
        if len(H) < 5:
            continue
        count = {}
        for u in H:
            count[dept(u)] = count.get(dept(u), 0) + 1
        top = sorted(count, key=lambda d: (-count[d], d))[0]
        if count[top] / len(H) >= .6:
            out["unusual"] += [[u, r] for u in H if dept(u) != top and count[dept(u)] == 1]
    return out


def main():
    rng, cases = random.Random(7), []
    for _ in range(60):
        c = company(rng)
        cases.append(dict(company=c, expect=expect(c)))
    facts = dict(companies=len(cases), users=sum(len(x["company"]["users"]) for x in cases), assignments=sum(len(x["company"]["access"]) for x in cases), conflicts=sum(len(x["expect"]["conflicts"]) for x in cases),
                 people_to_fix=sum(len(x["expect"]["fixes"]) for x in cases), two_or_more_removals=sum(len(v) > 1 for x in cases for v in x["expect"]["fixes"].values()), toxic=sum(len(x["expect"]["toxic"]) for x in cases),
                 dormant=sum(len(x["expect"]["dormant"]) for x in cases), unusual=sum(len(x["expect"]["unusual"]) for x in cases), leavers=sum(len(x["expect"]["leavers"]) for x in cases))
    pathlib.Path(__file__).with_name("answer_key.json").write_text(json.dumps(dict(as_of=AS_OF.isoformat(), facts=facts, cases=cases), separators=(",", ":")))
    print(facts)


if __name__ == "__main__":
    main()
