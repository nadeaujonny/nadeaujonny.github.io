select
    review_id,
    order_id,
    cast(review_score as integer)              as score,
    cast(review_answer_timestamp as timestamp) as answered_at
from {{ source('olist', 'order_reviews') }}
