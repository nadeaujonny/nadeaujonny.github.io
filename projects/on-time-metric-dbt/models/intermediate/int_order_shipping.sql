-- One row per order: the latest ship-by date across its items, and its value.
select
    order_id,
    max(ship_by)              as ship_by,
    count(*)                  as items,
    count(distinct seller_id) as sellers,
    sum(price)                as item_value
from {{ ref('stg_order_items') }}
group by order_id
