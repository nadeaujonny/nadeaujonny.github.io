# Three-way match workbook

An Excel workbook that matches invoices to purchase orders and receipts with live formulas, ranks the exceptions by dollars, and has a second answer in SQL to check it against.

- Workbook: `excel/Three_Way_Match.xlsx`
- Write-up: https://nadeaujonny.github.io/projects/three-way-match/

## Files

- `src/make_data.py`: makes the data and the answer key in `data/`
- `src/build_workbook.py`: writes the workbook (raw data plus about 11,900 formulas, no pasted results)
- `src/match.sql`: the same match in SQL
- `src/accrual.sql`: goods received with no invoice yet, by PO line, as of a date
- `src/check.py`: compares the answer key, the SQL and the workbook for every invoice, and the accrual for every PO line at three month ends

```
pip install openpyxl pandas
python3 src/make_data.py && python3 src/build_workbook.py
# open and save the workbook once in Excel or LibreOffice so the formulas calculate
python3 src/check.py
```
