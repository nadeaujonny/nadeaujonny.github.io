# Ticket Queue Study

Where 24,918 real IT support tickets lost their time, and whether a routing table would have helped. DuckDB SQL, checked in pandas.

Write-up: https://nadeaujonny.github.io/projects/ticket-queue/

- `src/get_data.py`: downloads the log and rebuilds it (the data is not kept in this repository)
- `sql/01` to `05`: tickets, waits, routing test, second-step test, levers
- `src/run.py`: runs the SQL and saves `results/*.csv`
- `src/check_with_pandas.py`: works the main results out again without the SQL
- `src/charts.py`: draws the charts

Run: `pip install duckdb pandas matplotlib`, then `python3 src/get_data.py && python3 src/run.py && python3 src/check_with_pandas.py && python3 src/charts.py`

Data: Amaral, Fantinato and Peres (2018), Incident management process enriched event log, UCI Machine Learning Repository, https://doi.org/10.24432/C57S4H, CC BY 4.0. Changes: two halves joined, columns renamed, "?" read as blank.
