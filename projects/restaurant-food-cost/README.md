# Plate Cost

A restaurant food cost and menu margin calculator that runs entirely in the browser. Enter ingredients at the price you pay per pack, build recipes and prep batches from them, and see plate cost, food cost %, margin and a suggested menu price for every dish. Data is saved in the browser on the device; nothing is sent to a server.

- Live app: https://nadeaujonny.github.io/projects/restaurant-food-cost/app/
- Write-up: https://nadeaujonny.github.io/projects/restaurant-food-cost/

## What it does

- Costing with unit conversion (weight, volume, count, cups to grams per ingredient) and trim/cooking yield
- Prep recipes used inside dishes, costed through any depth
- Menu engineering (stars, plowhorses, puzzles, dogs) from units sold or a POS export
- What-if price changes for one ingredient, a category, a supplier or everything
- Order guide with par levels, prep list, and actual vs theoretical food cost from inventory counts
- Catering quotes, allergen chart, printable recipe cards, CSV import and export

## Layout

- `app/core.js`: the calculation engine (pure functions, no DOM)
- `app/app.js`: screens and event handling
- `app/sample.js`: the sample bistro menu
- `app/sw.js`, `app/manifest.webmanifest`: offline use and add to home screen
- `tests/`: Node tests for the engine and click-through tests in jsdom (see `tests/README.md`)

Plain JavaScript modules, no framework and no build step. To run locally, serve the folder with any static server, for example `python3 -m http.server`, and open `app/`.
