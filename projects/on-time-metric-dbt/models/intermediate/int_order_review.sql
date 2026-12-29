-- One review per order. Some orders were reviewed more than once: keep the latest answer.
select order_id, score
from {{ ref('stg_reviews') }}
qualify row_number() over (partition by order_id order by answered_at desc, review_id) = 1
