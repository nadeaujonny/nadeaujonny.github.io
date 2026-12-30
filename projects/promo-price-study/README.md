# Feature Ads and Price Cuts

Who pays for a grocery promotion? A study of 106,139 store-weeks of real orange juice scanner data: price response, ad lift, what the other products lose, and how sure any of it is.

Write-up: https://nadeaujonny.github.io/projects/promo-price-study/

- `src/get_data.py`: downloads the data (not kept in this repository) and reshapes it
- `src/model.py`: one demand regression per product, with a baseline for every store and errors grouped by week
- `src/run.py`: picks the model on weeks 111-135, tests it on weeks 136-160, prices out an ad week, and resamples weeks for the ranges
- `src/charts.py`: draws the charts
- `tests/test_study.py`: `python3 -m pytest -q`

Run: `pip install rdata pandas numpy matplotlib pytest`, then `python3 src/get_data.py && python3 src/run.py && python3 src/charts.py` (about 4 minutes).

Data: Dominick's Finer Foods scanner data, James M. Kilts Center, University of Chicago Booth School of Business, as packaged in the R package bayesm (`orangeJuice`). See Montgomery (1997), "Creating Micro-Marketing Pricing Strategies Using Supermarket Scanner Data", Marketing Science 16(4).
