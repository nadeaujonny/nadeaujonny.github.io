#!/bin/sh
# Downloads the public Olist tables from the company's own repository into data/ (not stored here).
set -e
cd "$(dirname "$0")/.." && mkdir -p data
for f in orders order_items order_payments order_reviews customers sellers; do
  curl -fsSL -o "data/$f.csv" "https://raw.githubusercontent.com/olist/work-at-olist-data/master/datasets/olist_${f}_dataset.csv"
done
