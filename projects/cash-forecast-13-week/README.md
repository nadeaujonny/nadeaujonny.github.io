# 13-Week Cash Forecast

Excel workbook: cash week by week for 13 weeks from open invoices, open bills, new sales and scheduled payments, with a credit line and four scenarios side by side.

Download: https://nadeaujonny.github.io/projects/cash-forecast-13-week/excel/Cash_Forecast_13_Week.xlsx  
Write-up: https://nadeaujonny.github.io/projects/cash-forecast-13-week/

- `excel/Cash_Forecast_13_Week.xlsx`: the workbook. Every result is a formula.
- `src/make_data.py`: makes the made-up open invoices and bills in `data/`
- `src/build_workbook.py`: writes the inputs, layout and formulas with openpyxl
- `src/check.py`: works the forecast out again in pandas and compares it with the recalculated workbook for seven sets of inputs

Run: `python3 src/make_data.py && python3 src/build_workbook.py`, recalculate in LibreOffice or Excel, then `cd src && python3 check.py`.

The company and all numbers are made up.
