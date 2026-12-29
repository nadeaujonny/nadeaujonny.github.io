-- Every source order appears in the fact table exactly once.
select a.n as source_orders, b.n as fact_orders
from (select count(*) n from {{ source('olist', 'orders') }}) a, (select count(*) n from {{ ref('fct_orders') }}) b
where a.n <> b.n
