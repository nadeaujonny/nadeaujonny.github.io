# Forecasting spare parts

Which forecasting method should a parts buyer use when three out of four months have no sales? Eight methods and one planner's rule of thumb, tested on 2,509 real car parts, first on forecast error and then on what matters: how much stock each one needs to fill the same share of orders.

Write-up: https://nadeaujonny.github.io/projects/spare-parts-forecasting/

## Run it

```
pip install numpy scipy pandas matplotlib rdata pytest
python3 src/get_data.py     # downloads the data (not stored here)
python3 src/run.py          # about 20 seconds, writes results/
python3 src/charts.py       # writes assets/
python3 -m pytest tests     # needs no data
```

- `src/methods.py`: the forecast methods and the similar-parts lookup
- `src/inventory.py`: stock targets and the month-by-month stock simulation
- `src/run.py`: settings chosen on months 25-36, everything scored on months 37-51
- `results/lookup_table.csv`: the finished lookup table, usable from Excel

Data: `carparts` from the R package expsmooth (GPL-3), Hyndman, Koehler, Ord and Snyder, *Forecasting with Exponential Smoothing* (Springer, 2008).

## Stock Target Finder

`app/` is a browser tool built from the study: https://nadeaujonny.github.io/projects/spare-parts-forecasting/app/

- `app/core.js`: the lookup, the replay test and targets
- `tests/make_app_sample.py`: makes the sample stockroom and the answer key, using the study's own Python
- `tests/app.test.mjs`: `node --test tests/app.test.mjs`
