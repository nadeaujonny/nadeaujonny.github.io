# Load Watch

Browser tool that checks each day of a table against its own history: a load that ran twice, halfway or not at all, a column gone blank, a change of units, new or missing labels, stale data.

Try it: https://nadeaujonny.github.io/projects/load-watch/app/  
Write-up: https://nadeaujonny.github.io/projects/load-watch/

- `app/core.js`: column profiling, daily facts and the checks, as plain functions with no page code
- `app/sample.js`: builds the made-up orders table and lists the problems planted in it
- `app/app.js`, `index.html`, `style.css`: the screens
- `tests/answer_key.py`: a second build of the daily facts and checks in Python (pandas, NumPy), run on 24 random tables
- `tests/core.test.mjs`: `node --test tests/core.test.mjs`

The sample orders are made up.
