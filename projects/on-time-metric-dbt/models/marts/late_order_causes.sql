-- For orders that missed the promised day: had the seller already missed the ship-by time?
select
    case
        when on_time_seller is null then 'Unknown'
        when on_time_seller then 'Seller shipped on time, carrier was late'
        else 'Seller shipped late'
    end as cause,
    count(*) as late_orders,
    round(count(*) * 1.0 / sum(count(*)) over (), 4) as share_of_late,
    round(avg(-days_early), 1) as avg_days_late
from {{ ref('fct_orders') }}
where not on_time_day
group by 1
order by late_orders desc
