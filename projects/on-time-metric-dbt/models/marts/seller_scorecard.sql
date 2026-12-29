-- Sellers ranked two ways. Single-seller orders only, so a delay is never charged to the wrong seller.
with one_seller as (
    select order_id, any_value(seller_id) as seller_id
    from {{ ref('stg_order_items') }}
    group by order_id
    having count(distinct seller_id) = 1
),
rates as (
    select
        s.seller_id, d.state, count(*) as orders, round(sum(f.item_value), 2) as revenue,
        {{ share('f.on_time_day') }}    as delivered_on_time,
        {{ share('f.on_time_seller') }} as shipped_on_time,
        round(avg(f.review_score), 2)   as avg_review
    from one_seller s
    join {{ ref('fct_orders') }} f using (order_id)
    join {{ ref('stg_sellers') }} d using (seller_id)
    where f.delivered_at is not null
    group by 1, 2
    having count(*) >= {{ var('min_orders_to_rank') }}
)
select
    *,
    ntile(10) over (order by delivered_on_time, seller_id) = 1 as worst_tenth_delivered,
    ntile(10) over (order by shipped_on_time, seller_id) = 1   as worst_tenth_shipped
from rates
order by revenue desc
