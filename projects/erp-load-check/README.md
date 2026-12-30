# ERP Load Check

A browser tool for ERP data migrations. It maps legacy CSV or Excel exports to load templates, cleans the values, holds back rows that would fail or load wrong, finds duplicate vendors, and exports load files that reconcile to the old system.

- Live tool: https://nadeaujonny.github.io/projects/erp-load-check/app/
- Write-up: https://nadeaujonny.github.io/projects/erp-load-check/

## Layout

- `app/core.js`: templates, cleaning rules, validation, duplicate matching and reconciliation (no browser code)
- `app/csv.js`: CSV and date helpers
- `app/table.js`: reads Excel files with no libraries
- `app/app.js`, `app/index.html`, `app/style.css`: the screens
- `app/sample.js`: a made-up legacy export with planted defects, from `tests/make_sample.mjs`
- `tests/answer_key.json`: every planted defect
- `tests/core.test.mjs`: `node --test tests/core.test.mjs`

To run locally: `python3 -m http.server` in this folder, then open `app/`.
