"""Compare three answers for every invoice: the planted key, the SQL version and the Excel workbook's own formulas."""
import collections
import pathlib
import sqlite3
import sys

import openpyxl
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
con = sqlite3.connect(":memory:")
for t in ("vendors", "po_lines", "receipts", "invoices"):
    pd.read_csv(ROOT / f"data/{t}.csv").to_sql(t, con, index=False)
sql = pd.read_sql((ROOT / "src/match.sql").read_text(), con).set_index("row")
key = pd.read_csv(ROOT / "data/answer_key.csv").set_index("row").problem
want = pd.Series("Matched", index=sql.index); want.update(key)
diff = sql.assign(planted=want).query("status != planted")
print("SQL against the key:", len(sql), "invoices,", len(diff), "differences"); print(diff.head(20).to_string() if len(diff) else "")
print(collections.Counter(sql.status))
book = next(iter((ROOT / "excel").glob("*.xlsx")), None)
if book:
    ws = openpyxl.load_workbook(book, data_only=True)["Match"]
    head = [c.value for c in ws[5]]
    rows = [r for r in ws.iter_rows(min_row=6, values_only=True) if r[0]]
    xl = pd.Series([r[head.index("Status")] for r in rows], index=range(1, len(rows) + 1))
    bad = (xl != sql.status).sum()
    amt = abs(sum(r[head.index("Amount")] for r in rows) - sql.amount.sum())
    print("Excel against SQL:", len(xl), "invoices,", bad, "differences; amount gap", round(amt, 2))
    # received, not yet billed: the workbook against accrual.sql, at the built-in date and at two earlier month ends
    import datetime, subprocess, tempfile
    sql[["status"]].reset_index().to_sql("status", con, index=False)
    wrong = 0
    with tempfile.TemporaryDirectory() as tmp:
        for as_of in ("2026-12-31", "2026-10-31", "2026-08-31"):
            wb = openpyxl.load_workbook(book)
            wb["Settings"]["B5"] = datetime.date.fromisoformat(as_of)
            src = pathlib.Path(tmp) / f"{as_of}.xlsx"; wb.save(src)
            subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", tmp + "/out", str(src)], check=True, capture_output=True)
            x = openpyxl.load_workbook(pathlib.Path(tmp) / "out" / src.name, data_only=True)
            want = pd.read_sql((ROOT / "src/accrual.sql").read_text(), con, params=dict(as_of=as_of))
            got = pd.DataFrame([r[8:14] for r in x["PO Lines"].iter_rows(min_row=6, values_only=True) if r[0]], columns=["received", "billed", "open_qty", "accrual", "last", "days"])
            gaps = sum(int((got[c].fillna(0).replace("", 0).astype(float) - want[c].fillna(0)).abs().max() > .005) for c in ("received", "billed", "open_qty", "accrual", "days"))
            ac = x["Accruals"]
            by_vendor = {r[0]: r[3] for r in ac.iter_rows(min_row=6, max_col=4, values_only=True) if r[0] and str(r[0]).startswith("V")}
            gaps += int(any(abs(by_vendor.get(v, 0) - t) > .005 for v, t in want.groupby("vendor").accrual.sum().items()))
            checks = [c.value for c in x["Checks"]["D"][5:15]]
            print(f"Accrual as of {as_of}: {int((want.accrual > 0).sum())} PO lines, ${want.accrual.sum():,.2f}; differences from SQL: {gaps}; control checks OK: {checks.count('OK')} of {len(checks)}")
            wrong += gaps + (checks.count("OK") != len(checks))
    sys.exit(bool(bad or len(diff) or amt > .005 or wrong))
