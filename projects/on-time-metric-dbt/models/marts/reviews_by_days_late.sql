-- How fast do bad reviews climb once an order misses its day? Ends are grouped at 10 late and 12 early.
select
    greatest(least(-days_early, 10), -12) as days_late,
    count(*)                              as orders,
    round(avg((review_score <= {{ var('bad_review_max') }})::int), 4) as bad_review_rate
from {{ ref('fct_orders') }}
where days_early is not null
group by 1
order by 1
