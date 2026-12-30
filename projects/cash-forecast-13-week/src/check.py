"""Work the whole forecast out again in pandas and compare it with what the workbook's own formulas give.

The workbook is copied, its inputs are changed six different ways (the last one with two deliberate mistakes), LibreOffice recalculates each copy, and every line of every
scenario is compared with the Python version. Run: python3 src/check.py"""
import datetime as dt
import math
import pathlib
import subprocess
import sys
import tempfile

import openpyxl
import pandas as pd

import build_workbook as B

ROOT, I = B.ROOT, B.I
as_date = lambda v: v.date() if isinstance(v, dt.datetime) else v


def read_inputs(wb):
    """Read the inputs back out of the workbook, so the Python forecast starts from exactly what the formulas see."""
    ws, ar, ap = wb["Inputs"], wb["Open invoices"], wb["Open bills"]
    p = {k: ws[I[k]].value for k in ("start", "cash", "minimum", "limit", "drawn", "rate", "overdue", "cogs", "wait_share")}
    p["start"] = as_date(p["start"])
    p["scen"] = [[ws.cell(I["scen"] + s, c).value or 0 for c in (2, 3, 4)] for s in range(4)]
    for key in ("sales", "collect", "pay"):
        p[key] = [ws.cell(I[key], 3 + w).value or 0 for w in range(13)]
    p["recur"] = [[ws.cell(I["recur"] + k, c).value for c in range(1, 6)] for k in range(B.NREC)]
    late = {r[0].value: r[1].value or 0 for r in ar.iter_rows(min_row=B.AR0, max_row=B.AR0 + 29, min_col=14, max_col=15) if r[0].value}
    p["ar"] = pd.DataFrame([[r[0], as_date(r[3]), r[4], r[5] == "Y", late.get(r[0], 0)] for r in ar.iter_rows(min_row=B.AR0, max_col=6, values_only=True) if r[0]], columns=["customer", "due", "amount", "disputed", "late"])
    p["ap"] = pd.DataFrame([[as_date(r[2]), r[3], r[4] == "Y", r[5] == "Y"] for r in ap.iter_rows(min_row=B.AP0, max_col=6, values_only=True) if r[0]], columns=["due", "amount", "wait", "hold"])
    return p


def moved(curve, days):
    """The same shares, pushed later by a number of days. A part week is split between the two weeks it touches."""
    n, f = int(days // 7), days / 7 - days // 7
    at = lambda k: curve[k] if 0 <= k < len(curve) else 0
    return [(1 - f) * at(k - n) + f * at(k - n - 1) for k in range(13)]


def scheduled(p):
    out = [0.0] * 13
    for name, amount, often, first, dom in p["recur"]:
        for w in range(13):
            monday = p["start"] + dt.timedelta(days=7 * w)
            hit = {"Weekly": first is not None and w + 1 >= first, "Every 2 weeks": first is not None and w + 1 >= first and (w + 1 - first) % 2 == 0, "Once": w + 1 == first,
                   "Monthly": any((monday + dt.timedelta(days=d)).day == dom for d in range(7))}.get(often, False)
            out[w] += (amount or 0) if hit else 0
    return out


def forecast(p, s):
    delay, change, stretch = p["scen"][s]
    week = lambda d: min(14, (d - p["start"]).days // 7 + 1)
    ar, ap = p["ar"], p["ap"]
    expected = [due + dt.timedelta(days=late) for due, late in zip(ar.due, ar.late)]
    expected = [e if e >= p["start"] else p["start"] + dt.timedelta(days=p["overdue"]) for e in expected]
    ar_week = [0 if x else week(e + dt.timedelta(days=delay)) for e, x in zip(expected, ar.disputed)]
    ap_week = [0 if h else week(max(due, p["start"]) + dt.timedelta(days=stretch if w else 0)) for due, w, h in zip(ap.due, ap.wait, ap.hold)]
    sales = [v * (1 + change) for v in p["sales"]]
    collect, pay = moved(p["collect"], delay), [(1 - p["wait_share"]) * a + p["wait_share"] * b for a, b in zip(p["pay"], moved(p["pay"], stretch))]
    sched, out, cash, line = scheduled(p), {name: [] for name in B.LINES}, p["cash"], p["drawn"]
    for w in range(13):
        v = {"Cash at the start of the week": cash, "Collected on open invoices": float(ar.amount[[k == w + 1 for k in ar_week]].sum()), "Collected on new sales": sum(sales[i] * collect[w - i] for i in range(w + 1)),
             "Paid on open bills": float(ap.amount[[k == w + 1 for k in ap_week]].sum()), "Paid for new purchases": sum(sales[i] * p["cogs"] * pay[w - i] for i in range(w + 1)),
             "Payroll, rent and other scheduled payments": sched[w], "Interest on the credit line": line * p["rate"] * 7 / 365}
        v["Total collected"] = v["Collected on open invoices"] + v["Collected on new sales"]
        v["Total paid"] = v["Paid on open bills"] + v["Paid for new purchases"] + v["Payroll, rent and other scheduled payments"] + v["Interest on the credit line"]
        v["Net cash for the week"] = v["Total collected"] - v["Total paid"]
        before = v["Cash before using the credit line"] = cash + v["Net cash for the week"]
        borrow = v["Borrowed on the credit line"] = max(0, min(p["minimum"] - before, p["limit"] - line))
        repay = v["Repaid on the credit line"] = max(0, min(line, before - p["minimum"]))
        cash, line = before + borrow - repay, line + borrow - repay
        v.update({"Cash at the end of the week": cash, "Credit line balance": line, "Room left on the credit line": p["limit"] - line, "Short of the minimum": max(0, p["minimum"] - cash)})
        for name in B.LINES:
            out[name].append(v[name])
    return out


def change(wb, n):
    ws = wb["Inputs"]
    if n == 1:
        for k, v in dict(cash=90000, minimum=200000, limit=250000, drawn=0, rate=.11).items():
            ws[I[k]] = v
    if n == 2:
        for k, v in dict(start=dt.date(2027, 2, 1), overdue=3, cogs=.7, wait_share=1).items():
            ws[I[k]] = v
    if n == 3:
        for s, row in enumerate([(4, .1, 3), (17, -.35, 10), (21, 0, 14), (35, .05, 25)]):
            for c, v in zip((2, 3, 4), row):
                ws.cell(I["scen"] + s, c, v)
    if n == 4:
        for w, (a, b) in enumerate(zip([.1, .2, .3, .2, .1, .05] + [0] * 7, [.5, .5] + [0] * 11)):
            ws.cell(I["collect"], 3 + w, a); ws.cell(I["pay"], 3 + w, b)
        for k, row in {0: ("Payroll", 39000, "Weekly", 2, None), 1: ("Rent", 27500, "Monthly", None, 28), 7: ("Equipment", 95000, "Once", 13, None), 4: (None, None, None, None, None)}.items():
            for c, v in enumerate(row, 1):
                ws.cell(I["recur"] + k, c, v)
        ws[I["drawn"]], ws[I["cash"]] = 340000, 20000
    if n == 6:                          # two deliberate mistakes, to see the Checks sheet object
        ws[I["start"]] = dt.date(2027, 1, 5)
        ws.cell(I["pay"], 3 + 4, .45)
    if n == 5:
        ar, ap = wb["Open invoices"], wb["Open bills"]
        for r in range(B.AR0, B.AR0 + 60, 7):
            ar.cell(r, 6, "Y")
        for r in range(B.AP0, B.AP0 + 60, 5):
            ap.cell(r, 6, "Y"); ap.cell(r + 1, 5, "Y")
        for k, v in enumerate([30, -5, 0, 2, 45, 14, 7, 0, 3, 60, 1, 9]):
            ar.cell(B.AR0 + k, 15, v)


worst, cells, ok = 0.0, 0, True
with tempfile.TemporaryDirectory() as tmp:
    for n in range(7):
        wb = openpyxl.load_workbook(ROOT / "excel/Cash_Forecast_13_Week.xlsx")
        change(wb, n)
        src = pathlib.Path(tmp) / f"v{n}.xlsx"
        wb.save(src)
        subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", tmp + "/out", str(src)], check=True, capture_output=True)
        x, p = openpyxl.load_workbook(pathlib.Path(tmp) / "out" / src.name, data_only=True), read_inputs(wb)
        gap = 0.0
        for s in range(4):
            mine, b = forecast(p, s), B.S0 + s * B.S_H
            for name in B.LINES:
                for w in range(13):
                    cells += 1
                    gap = max(gap, abs((x["Scenarios"].cell(b + B.ROW[name], 3 + w).value or 0) - mine[name][w]))
            end, bal, short = mine["Cash at the end of the week"], mine["Credit line balance"], mine["Short of the minimum"]
            want = [min(end), end.index(min(end)) + 1, max(bal), sum(v > .005 for v in short), max(short), end[-1], sum(mine["Interest on the credit line"])]
            for c, v in enumerate(want, 2):
                cells += 1
                gap = max(gap, abs((x["Compare"].cell(5 + s, c).value or 0) - v))
        checks = [c.value for c in x["Checks"]["D"][4:] if c.value in ("OK", "CHECK")][:-1]          # the last one is the overall line
        flagged = checks.count("CHECK")
        fine = gap < .005 and flagged == (2 if n == 6 else 0)
        low = min(x["Scenarios"].cell(B.S0 + B.ROW["Cash at the end of the week"], 3 + w).value for w in range(13))
        print(f"inputs {n + 1}: base case low point ${low:,.0f}, largest gap ${gap:.6f}, Checks sheet: {checks.count('OK')} OK, {flagged} flagged{' (two mistakes were planted)' if n == 6 else ''}")
        worst, ok = max(worst, gap), ok and fine
print(f"{cells:,} workbook results compared with Python across 7 sets of inputs, largest gap ${worst:.6f}")
sys.exit(0 if ok else 1)
