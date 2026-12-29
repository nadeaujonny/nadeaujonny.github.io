select 1 from (select sum(orders) n from {{ ref('on_time_by_month') }}) a, (select count(*) n from {{ ref('fct_orders') }}) b where a.n <> b.n
