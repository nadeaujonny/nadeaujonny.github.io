# Margin Bridge

An Excel workbook that explains why gross margin missed or beat budget: volume, mix, list price, discount, cost, new items and dropped items. All results are live formulas.

- Workbook: `excel/Margin_Bridge.xlsx`
- Write-up: https://nadeaujonny.github.io/projects/margin-bridge/

## Layout

- `src/make_data.py`: makes the sample year of budget and actual sales
- `src/build_workbook.py`: writes the workbook (raw data, formulas and layout only, no computed results)
- `src/bridge.sql`: the same bridge in SQL
- `src/check.py`: changes the period in the workbook, recalculates it in LibreOffice and compares every cause with the SQL

Run: `python3 src/make_data.py && python3 src/build_workbook.py`, open and save the file once so the formulas have values, then `python3 src/check.py`.
