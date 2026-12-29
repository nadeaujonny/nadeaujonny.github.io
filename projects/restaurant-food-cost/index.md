---
layout: default
title: Plate Cost – Restaurant Food Cost Calculator
description: "Plate Cost: a free browser tool for restaurants. Enter supplier prices, build recipes and prep batches, and see plate cost, food cost percentage, margin and menu engineering for every dish. Data stays on the user's device."
stack:
  - JavaScript
  - SVG charts
  - Node test runner
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Plate Cost – Restaurant Food Cost Calculator</h1>

<blockquote>
  <p>Enter what you pay your suppliers, build each dish from its ingredients, and see what every plate costs, its food cost percentage and how much it earns. Change one price and every dish that uses it updates. A menu engineering chart shows which dishes are your stars and which are dragging the menu down.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/restaurant-food-cost/app/'>Open Plate Cost</a> · runs in your browser with a sample bistro menu, nothing to install, no sign-up" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/restaurant-food-cost/assets/menu.jpg" alt="Plate Cost menu view: plate cost, food cost percentage, margin and suggested price for eight sample dishes, with one dish flagged over target" width="1280" height="657" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/restaurant-food-cost/assets/menu-engineering.jpg" alt="Menu engineering chart placing each dish as a star, plowhorse, puzzle or dog by popularity and margin" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/restaurant-food-cost/assets/actual-cost.jpg" alt="Actual cost tab with sample data: a chart of actual against theoretical food cost for two inventory counts, and a table with the gap in points and dollars, logged waste and prime cost" width="1280" height="760" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/restaurant-food-cost/assets/catering.jpg" alt="Catering quote for an office lunch of 40: four dishes with portions per guest, food cost per guest, price per guest at a 28% target, and the start of the shopping list" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
  <p>Food is usually a restaurant's biggest cost after labor, and most independent owners track it in a spreadsheet that falls out of date the week a supplier raises prices. The hard parts are the conversions and the layers: a case of potatoes bought by the pound loses a fifth to peeling, a burger uses a sauce made in two-quart batches, and the sauce uses mayonnaise bought by the gallon. When beef goes up 10%, the owner wants to know right away which dishes slipped past their target and what price brings them back.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Ingredients at the price you pay:</strong> pack size, pack price and yield (the share left after trimming or cooking loss), with a small yield-test calculator that turns before and after weights into the yield %. Optional weight per cup and weight per each let a recipe use cups or "half a lime" for something bought by the pound. A filter lists ingredients that no recipe uses, for tidying up.</li>
    <li><strong>Recipes and prep batches:</strong> dishes are built from ingredients and from prep recipes (sauces, doughs, batters), which can use other prep recipes. Circular recipes are caught and reported instead of hanging the page. Searching for an ingredient finds every dish that uses it, even inside a sauce.</li>
    <li><strong>Plate cost, food cost % and margin</strong> for every dish, with a cost breakdown bar, a flag on anything over the target food cost, and the menu price that would bring it back to target, rounded up to the nearest 25 cents, a half dollar, or a .95 or .99 ending. Each dish also shows what plates going out a little heavy would cost in a year at current sales. A summary by menu section shows which sections earn the margin. Each menu section can have its own target, since drinks and desserts usually run lower than mains.</li>
    <li><strong>Menu engineering:</strong> enter units sold, or import the POS product mix report as a CSV, and each dish is placed as a Star, Plowhorse, Puzzle or Dog using the Kasavana and Smith method, on a chart of popularity against margin, with what to do about each group. It can look at one menu section at a time, so mains are not judged against sides.</li>
    <li><strong>Price changes:</strong> try "what if beef goes up 12%", "what if all dairy goes up 8%" or "what if one supplier raises everything 5%" before it happens, see the change per plate and per month at current sales, then apply it. Old prices are kept in each ingredient's history, with a small chart of cost per unit that ignores changes of pack size. Each dish also shows how its plate cost has moved across the price changes on record.</li>
    <li><strong>Compare suppliers:</strong> keep other suppliers' quotes on each ingredient, even in different pack sizes or units, and it compares them per usable ounce or item after yield. The Prices tab lists where another supplier is cheaper and what switching would save per month at current sales; one click switches and keeps the old supplier as a quote.</li>
    <li><strong>Usage from sales:</strong> from units sold, it works out how much of each ingredient the menu goes through per week or month, how many cases that means after yield loss, and which few ingredients make up most of the food bill.</li>
    <li><strong>Order guide:</strong> type what's on the shelf and it works out what to order to cover the next few days of sales, plus a safety margin, in whole cases and grouped by supplier, with a printable order sheet. Each supplier's order can be copied as text to paste into an email or message to the rep. A par level on an ingredient keeps slow-moving items topped up, and pars can come in with a price list.</li>
    <li><strong>Prep list:</strong> how much of each sauce, dough and other prep recipe the next day or two of sales need, with what is already made taken off. Sauces inside other sauces are followed, and the list prints with a checkbox per item.</li>
    <li><strong>Actual vs theoretical:</strong> enter an inventory count (opening stock, purchases, closing stock and food sales) and it compares what food really cost with what the recipes say it should have cost, in points and dollars. That gap is where waste, over-portioning and missed price rises show up. Add the period's labor cost and it also shows prime cost, food plus labor as a share of sales. A chart tracks actual against theoretical across counts.</li>
    <li><strong>Waste log:</strong> note what gets thrown out (a spoiled case, an over-prepped batch, a dropped plate) and why. Each entry is costed at today's prices, the month's total is split by reason, and the waste logged inside an inventory count's dates shows next to that count's gap.</li>
    <li><strong>Catering quotes:</strong> pick dishes and portions per guest for a party or office lunch and get the food cost per guest, a price per guest at your target food cost, and a shopping list in whole cases. Quotes are saved, can be duplicated, and print as a prep and shopping sheet. Add flat charges like staff or delivery and a service charge, then print a client quote that shows prices only, or copy it as text for an email.</li>
    <li><strong>Allergens:</strong> mark the nine major US allergens on ingredients and every dish shows what it contains, including through sauces and doughs. A printable allergen chart covers the whole menu.</li>
    <li><strong>Recipe cards:</strong> print any dish or batch scaled to any number of portions, with amounts converted to sensible units (16 tbsp becomes 1 cup) and the cost of the batch. Every card can also print at once, one per page, for the kitchen binder.</li>
    <li><strong>Recipe import:</strong> bring recipes in from a spreadsheet, one row per ingredient line. Names are matched to the ingredient list ignoring capitals and punctuation, lines that name a sauce link to that prep recipe, and anything new is added with a "needs price" flag so the costs never look finished when they aren't. A template CSV is one click away. Recipes also export in the same layout, so a spreadsheet copy can be edited and brought back in.</li>
    <li><strong>Supplier price lists:</strong> import a CSV order guide, or paste rows straight from a spreadsheet. It recognizes common column names and pack sizes like <code>50 lb</code> or <code>6 x 1 gal</code>, shows a preview with any rows it couldn't read, and updates matching ingredients while recording the old price. Distributor shorthand like <code>4/5 lb</code> (four 5 lb packs) and decimal commas are understood, a blank or unreadable price never overwrites a good one, and a price from a different supplier is kept as a quote to compare rather than switching who you buy from.</li>
    <li><strong>Your data stays on your device:</strong> everything is saved in the browser. Undo (or Ctrl+Z) takes back the last 30 changes, and / jumps to the search box. Backups download as a file and can be opened on another computer. Menu reports export as CSV, and the menu view prints cleanly. It also works offline once opened, and can be added to a phone's home screen like an app. The data tab shows how much of the browser's storage it is using.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
  <ul>
    <li><strong>Units:</strong> every quantity is converted to grams, milliliters or a count. Moving between weight and volume uses the ingredient's weight per cup; moving between count and weight uses its weight per each. If a conversion isn't possible, that line shows a plain-language error and the rest of the dish is still costed.</li>
    <li><strong>Costing:</strong> the usable cost of an ingredient is pack price ÷ pack size ÷ yield. A prep recipe's cost per unit is its batch cost ÷ batch size, so a dish that uses 1.5 fl oz of sauce pays exactly for 1.5 fl oz.</li>
    <li><strong>Menu engineering:</strong> a dish is popular when its share of plates sold is at least 70% of an even share (1 ÷ number of dishes), and profitable when its margin per plate is at least the sales-weighted average margin.</li>
    <li><strong>Price impact:</strong> the what-if runs the whole costing again on a copy of the menu with the new prices and compares every dish, so a change to an ingredient buried inside a sauce still shows up on the plates that use the sauce. It can raise one ingredient, a category, everything from one supplier, or the whole list.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it's built</strong></summary>
  <div>
  <ul>
    <li><strong>Plain JavaScript modules</strong> with no framework, no build step and no server. The costing engine (<code>core.js</code>) has no browser code in it, so it is tested directly in Node.</li>
    <li><strong>Offline:</strong> a small service worker keeps a copy of the app's files, fetching fresh ones whenever the network is there, and a web app manifest lets it be installed to a home screen.</li>
    <li><strong>Tests:</strong> 48 core tests and 36 screen tests with Node's built-in test runner cover unit conversion, fractions like "1 1/2", yields, nested prep recipes, circular recipes, menu engineering classes, price impact, CSV parsing with quotes and semicolons, formula-injection guarding on export, and importing and merging a supplier price list, allergen roll-up, recipe scaling, the actual-versus-theoretical gap, recipe and sales import, supplier quotes across different units, the order guide, waste costing, catering quotes, and a check that ingredient usage adds up to exactly the menu's theoretical cost. A second suite (<code>dom.test.mjs</code>) loads the real page in a simulated browser and clicks through every screen: changing a price, editing a recipe, scaling a recipe card, applying a what-if, adding an inventory count, importing a price list and recipes, switching to a cheaper supplier, the order guide, the waste log, a catering quote, pressing Enter in a dialog, a hostile backup file that tries to inject markup, undoing a cleared menu and reloading saved data. An axe-core accessibility scan of every tab and the main dialogs reports no problems, and the text colors meet the WCAG AA contrast ratio of 4.5 to 1 in both light and dark mode. A load test with 450 ingredients draws every screen in about a quarter second or less in the simulated browser.</li>
    <li><strong>Charts</strong> are hand-drawn SVG, so they follow the light or dark theme and print sharply.</li>
    <li><strong>Built with Claude</strong> from a written spec, with the expected costs for the sample menu worked out by hand before the code ran.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/restaurant-food-cost">Source code on GitHub</a></p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>Plate cost is the theoretical cost of the recipe as written. Actual food cost also includes waste, comps, theft and over-portioning, which only an inventory count shows. The sample menu's prices are made up for the demo, not real supplier quotes.</p>
  </div>
</details>
