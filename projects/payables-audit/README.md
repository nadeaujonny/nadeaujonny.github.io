# Payables Audit

Browser tool for accounts payable and audit. Load a payments ledger and it lists possible double payments, split purchases, amounts just under the approval limit and odd patterns, then pulls a dollar-weighted audit sample and works out what the errors found mean.

Try it: https://nadeaujonny.github.io/projects/payables-audit/app/  
Write-up: https://nadeaujonny.github.io/projects/payables-audit/

- `app/core.js`: every test, as plain functions with no page code
- `app/app.js`, `index.html`, `style.css`: the screens
- `app/table.js`, `csv.js`: CSV and Excel reading, with no libraries
- `tests/answer_key.py`: a second build of every test in Python (pandas, SciPy), run on 40 random ledgers
- `tests/make_sample.mjs`: builds the made-up year of payments and `truth.json`, the list of problems planted in it
- `tests/core.test.mjs`: `node --test tests/core.test.mjs`

The sample vendors, people and payments are made up.
