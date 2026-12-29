select
    date_trunc('month', promised_date) as month,
    count(*)                      as orders,
    {{ share('on_time_clock') }}    as on_time_clock,
    {{ share('on_time_day') }}      as on_time_day,
    {{ share('on_time_all') }}      as on_time_all,
    {{ share('on_time_seller') }}   as on_time_seller,
    {{ share('on_time_ten_days') }} as on_time_ten_days
from {{ ref('fct_orders') }}
group by 1
order by 1
