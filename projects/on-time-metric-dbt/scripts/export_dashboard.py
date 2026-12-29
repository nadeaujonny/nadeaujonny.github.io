"""Write the small results tables the dashboard page reads to app/data.js."""
import json
import duckdb

c = duckdb.connect("data/on_time.duckdb", read_only=True)
rows = lambda q: json.loads(c.sql(q).df().to_json(orient="records", date_format="iso"))
out = dict(
    definitions=rows("select * from on_time_by_definition order by sort_order"),
    months=rows("select strftime(month, '%Y-%m') as month, * exclude (month) from on_time_by_month where month between '2017-03-01' and '2018-08-01' order by 1"),
    states=rows("select * from on_time_by_state where orders >= 500 order by orders desc"),
    causes=rows("select * from late_order_causes"),
    reviews=rows("select * from reviews_by_days_late order by 1"),
    sellers=rows("select count(*) as ranked, sum(worst_tenth_delivered::int)::int as worst_delivered, sum((worst_tenth_delivered and not worst_tenth_shipped)::int)::int as not_worst_shipped from seller_scorecard")[0],
    same_day=rows("select count(*) as orders, round(avg((review_score <= 2)::int), 4) as bad from fct_orders where on_time_day and not on_time_clock")[0],
    padding=rows("select median(days_early) as days from fct_orders")[0]["days"],
)
open("app/data.js", "w").write("// Results of the dbt project, written by scripts/export_dashboard.py\nexport default " + json.dumps(out, separators=(",", ":")) + ";\n")
