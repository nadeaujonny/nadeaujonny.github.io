-- One row per order, with every version of "on time" side by side so nobody has to rebuild one in a report.
with last_day as (
    select max(delivered_at) as data_through from {{ ref('stg_orders') }}
),
joined as (
    select
        o.*, c.state as customer_state, s.ship_by, s.items, s.sellers, s.item_value, r.score as review_score, d.data_through,
        o.order_status not in ('canceled', 'unavailable') as is_live
    from {{ ref('stg_orders') }} o
    join {{ ref('stg_customers') }} c using (customer_id)
    left join {{ ref('int_order_shipping') }} s using (order_id)
    left join {{ ref('int_order_review') }} r using (order_id)
    cross join last_day d
)
select
    order_id, customer_state, order_status, purchased_at, shipped_at, delivered_at, ship_by, items, sellers, item_value, review_score,
    cast(promised_at as date) as promised_date,
    date_diff('day', cast(purchased_at as date), cast(delivered_at as date)) as days_to_deliver,
    date_diff('day', cast(delivered_at as date), cast(promised_at as date))  as days_early,

    -- 1. compares timestamps, so anything delivered during the promised day counts as late
    case when delivered_at is not null then delivered_at <= promised_at end as on_time_clock,
    -- 2. compares calendar days
    case when delivered_at is not null then cast(delivered_at as date) <= cast(promised_at as date) end as on_time_day,
    -- 3. calendar days, and a live order whose promised day has passed with no delivery counts as late
    case
        when not is_live then null
        when delivered_at is not null then cast(delivered_at as date) <= cast(promised_at as date)
        when cast(promised_at as date) < cast(data_through as date) then false
    end as on_time_all,
    -- 4. did the seller hand it to the carrier by the ship-by time?
    case when shipped_at is not null and ship_by is not null then shipped_at <= ship_by end as on_time_seller,
    -- 5. arrived within 10 days of purchase, whatever was promised
    case when delivered_at is not null then date_diff('day', cast(purchased_at as date), cast(delivered_at as date)) <= 10 end as on_time_ten_days
from joined
