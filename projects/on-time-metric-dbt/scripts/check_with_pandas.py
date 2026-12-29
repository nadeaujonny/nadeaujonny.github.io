"""Rebuild the headline numbers from the raw CSVs in pandas, without looking at the SQL, and compare with the warehouse."""
import duckdb
import pandas as pd

o = pd.read_csv("data/orders.csv", parse_dates=["order_purchase_timestamp", "order_delivered_carrier_date", "order_delivered_customer_date", "order_estimated_delivery_date"])
i = pd.read_csv("data/order_items.csv", parse_dates=["shipping_limit_date"])
r = pd.read_csv("data/order_reviews.csv", parse_dates=["review_answer_timestamp"])
o = o.set_index("order_id")
o["ship_by"] = i.groupby("order_id").shipping_limit_date.max()
o["score"] = r.sort_values(["review_answer_timestamp", "review_id"], ascending=[False, True]).drop_duplicates("order_id").set_index("order_id").review_score
got, due, buy = o.order_delivered_customer_date, o.order_estimated_delivery_date, o.order_purchase_timestamp
day = lambda s: s.dt.normalize()
have = got.notna()
live = ~o.order_status.isin(["canceled", "unavailable"])
cases = {
    "on_time_clock": (got <= due)[have],
    "on_time_day": (day(got) <= day(due))[have],
    "on_time_all": (day(got) <= day(due))[live & (have | (day(due) < got.max().normalize()))],
    "on_time_seller": (o.order_delivered_carrier_date <= o.ship_by)[o.order_delivered_carrier_date.notna() & o.ship_by.notna()],
    "on_time_ten_days": ((day(got) - day(buy)).dt.days <= 10)[have],
}
w = duckdb.connect("data/on_time.duckdb", read_only=True).sql("select * from on_time_by_definition").df().set_index("definition")
for name, ok in cases.items():
    bad = (o.score <= 2)[o.score.notna()]
    on, late = bad[bad.index.isin(ok.index[ok])].mean(), bad[bad.index.isin(ok.index[~ok])].mean()
    mine = (len(ok), int((~ok).sum()), round(ok.mean(), 4), round(on, 4), round(late, 4))
    theirs = tuple(w.loc[name, ["orders_counted", "orders_late", "on_time_rate", "bad_reviews_when_on_time", "bad_reviews_when_late"]])
    assert all(abs(a - b) < 1.01e-4 for a, b in zip(mine, theirs)), (name, mine, theirs)
    print("match", name, mine)
