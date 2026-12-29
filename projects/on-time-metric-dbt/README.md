# On-time delivery, five ways (dbt + DuckDB)

One metric, five defensible definitions, tested and documented in a small dbt project over 99,441 real marketplace orders.

- Dashboard: https://nadeaujonny.github.io/projects/on-time-metric-dbt/app/
- Write-up: https://nadeaujonny.github.io/projects/on-time-metric-dbt/

## Run it

```
pip install dbt-duckdb pandas
sh scripts/get_data.sh                 # downloads the public Olist tables into data/
dbt build --profiles-dir .             # builds every model and runs every test
python3 scripts/check_with_pandas.py   # rebuilds the headline numbers from the raw files, separately
python3 scripts/export_dashboard.py    # refreshes the dashboard's data
```

## Layout

- `models/staging`: typed copies of the source tables
- `models/intermediate`: one review per order, one ship-by date per order
- `models/marts`: `fct_orders` (all five definitions side by side), the comparison tables and a seller scorecard
- `models/marts/marts.yml`: column contract, tests, and a unit test for the edge cases
- `tests/`: totals that must tie to the source

Data: Olist, https://github.com/olist/work-at-olist-data (not stored here).
