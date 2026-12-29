-- The headline number under each definition, and how well each one lines up with bad reviews.
{% set defs = [
    ('on_time_clock', 'Delivered by the promise, to the second'),
    ('on_time_day', 'Delivered by the promised day'),
    ('on_time_all', 'Promised day, counting orders with no delivery on record'),
    ('on_time_seller', 'Seller shipped by the ship-by time'),
    ('on_time_ten_days', 'Delivered within 10 days'),
] %}
{% for col, label in defs %}
select
    {{ loop.index }}  as sort_order,
    '{{ col }}'       as definition,
    '{{ label }}'     as label,
    count({{ col }})  as orders_counted,
    count(*) filter (where not {{ col }}) as orders_late,
    {{ share(col) }}  as on_time_rate,
    round(avg((review_score <= {{ var('bad_review_max') }})::int) filter (where {{ col }}), 4)     as bad_reviews_when_on_time,
    round(avg((review_score <= {{ var('bad_review_max') }})::int) filter (where not {{ col }}), 4) as bad_reviews_when_late
from {{ ref('fct_orders') }}
{% if not loop.last %}union all{% endif %}
{% endfor %}
order by sort_order
