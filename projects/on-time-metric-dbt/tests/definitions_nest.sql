-- On time by the clock must also be on time by the day, and the stricter base can never raise the rate.
select order_id from {{ ref('fct_orders') }}
where (on_time_clock and not on_time_day) or (on_time_day is not null and on_time_all is not null and on_time_day <> on_time_all)
