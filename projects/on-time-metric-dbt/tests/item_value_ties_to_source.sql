-- Item value in the fact table equals the raw order lines to the cent.
select a.v as raw_value, b.v as fact_value
from (select sum(cast(price as decimal(12, 2))) v from {{ source('olist', 'order_items') }}) a, (select sum(item_value) v from {{ ref('fct_orders') }}) b
where a.v <> b.v
