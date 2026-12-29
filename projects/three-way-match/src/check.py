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
    sys.exit(bool(bad or len(diff) or amt > .005))
