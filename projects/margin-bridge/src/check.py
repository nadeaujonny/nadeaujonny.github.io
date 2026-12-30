"""Compare the workbook's own formulas with the same bridge written in SQL, for several periods.

The workbook is copied, the period on Settings is changed, LibreOffice recalculates it, and every cause is compared
in total, by category, by channel, by month and by line. Run: python3 src/check.py
"""
import pathlib
import sqlite3
import subprocess
import sys
import tempfile

import openpyxl
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
con = sqlite3.connect(":memory:")
pd.read_csv(ROOT / "data/sales.csv").to_sql("sales", con, index=False)
SQL = (ROOT / "src/bridge.sql").read_text()
CAUSES = ["volume", "mix", "list_price", "discount", "cost", "new_items", "dropped_items"]
bridge = lambda by, a, b: pd.read_sql(SQL, con, params=dict(by=by, first=a, last=b)).set_index("grp")

worst, cells = 0, 0
def compare(what, mine, theirs):
    global worst, cells
    for a, b in zip(mine, theirs, strict=True):
        cells += 1
        worst = max(worst, abs((a or 0) - b))
        if abs((a or 0) - b) > .005:
            print("DIFFERENT:", what, a, b)

with tempfile.TemporaryDirectory() as tmp:
    for a, b in ((10, 12), (1, 12), (7, 7), (3, 8), (6, 9)):
        wb = openpyxl.load_workbook(ROOT / "excel/Margin_Bridge.xlsx")
        wb["Settings"]["B5"], wb["Settings"]["B6"] = a, b
        src = pathlib.Path(tmp) / f"p{a}_{b}.xlsx"
        wb.save(src)
        subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", tmp + "/out", str(src)], check=True, capture_output=True)
        x = openpyxl.load_workbook(pathlib.Path(tmp) / "out" / src.name, data_only=True)
        s, t = x["Summary"], bridge("total", a, b).loc["Total"]
        compare("total", [s.cell(r, 2).value for r in range(12, 21)] + [s["B7"].value, s["C7"].value], [t.budget_margin, *t[CAUSES], t.actual_margin, t.budget_sales, t.actual_sales])
        for by, rows in (("category", range(24, 28)), ("channel", range(31, 34))):
            g = bridge(by, a, b)
            for r in rows:
                q = g.loc[s.cell(r, 1).value]
                compare(by, [s.cell(r, c).value for c in (2, 3, *range(7, 14))], [q.budget_margin, q.actual_margin, *q[CAUSES]])
        g, l = bridge("line", a, b), x["By Line"]
        for row in l.iter_rows(min_row=6, values_only=True):
            if row[4] in g.index:
                q = g.loc[row[4]]
                compare(row[4], row[5:14], [q.budget_margin, *q[CAUSES], q.actual_margin])
            else:
                compare(row[4], row[5:14], [0] * 9)
        g, m = bridge("month", 1, 12), x["Monthly"]
        for r, (_, q) in enumerate(g.iterrows(), 6):
            compare("month", [m.cell(r, c).value for c in range(2, 11)], [q.budget_sales, q.actual_sales, q.budget_margin, q.volume + q.mix, q.list_price, q.discount, q.cost, q.new_items + q.dropped_items, q.actual_margin])
        bad = [c.value for c in x["Checks"]["D"][5:12] if c.value != "OK"]
        print(f"months {a} to {b}:", "control checks OK" if not bad else bad)
        if bad: worst = 1
print(f"{cells:,} workbook results compared with SQL, largest gap ${worst:.6f}")
sys.exit(worst > .005)
