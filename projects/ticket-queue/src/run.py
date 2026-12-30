"""Run the SQL in order and save each answer to results/."""
import pathlib

import duckdb

ROOT = pathlib.Path(__file__).resolve().parent.parent


def connect():
    con = duckdb.connect()
    con.execute(f"CREATE TABLE events AS SELECT * REPLACE (CAST(opened AS TIMESTAMP) AS opened, CAST(logged AS TIMESTAMP) AS logged) FROM read_csv('{ROOT}/data/events.csv')")
    for f in sorted((ROOT / "sql").glob("*.sql")):
        con.execute(f.read_text())
    return con


if __name__ == "__main__":
    con = connect()
    for t in ("by_state", "by_handoffs", "like_for_like", "ping_pong", "routing", "second_step", "reach", "by_length", "user_wait", "by_category"):
        con.execute(f"COPY {t} TO '{ROOT}/results/{t}.csv' (HEADER)")
        print(f"\n{t}\n{con.table(t).df().round(3).to_string(index=False)}")
