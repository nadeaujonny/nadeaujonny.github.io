---
layout: default
title: Forecasting Spare Parts – What Works When Most Months Are Zero
description: "Eight forecasting methods and a planner's rule of thumb tested on 2,509 real car parts, scored by the stock each one needs to reach the same fill rate. Python, with a no-look-ahead backtest and an inventory simulation."
stack:
  - Python
  - JavaScript
  - NumPy
  - SciPy
  - pandas
  - pytest
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Forecasting Spare Parts – What Works When Most Months Are Zero</h1>

<blockquote>
  <p>A buyer has 2,509 parts, and three out of four months a given part sells nothing. How much of each should be on the shelf? I tested eight forecasting methods and the common "keep N months of supply" rule on real car-part sales. Up to about 85% fill, the simple rule was as good as anything. To fill 95% of units, a lookup table built from how similar parts behaved needed 33% less stock than the rule.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/spare-parts-forecasting/app/'>Open Stock Target Finder</a>, the study turned into a tool for your own parts · <a href='https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/spare-parts-forecasting'>Code, tests and results on GitHub</a> · <a href='/projects/spare-parts-forecasting/results/lookup_table.csv'>Finished lookup table (CSV)</a>" %}
</div>

<img src="/projects/spare-parts-forecasting/assets/stock-vs-fill.png" alt="Line chart of average stock on hand against fill rate. All methods sit close together up to about 85% fill, with Croston and SBA higher. Past 90% the months-of-supply rule climbs steeply while the similar-parts lookup stays lower." width="1350" height="780" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>The tool: Stock Target Finder</strong></summary>
  <div>
  <p>Load monthly usage for your parts from CSV or Excel. The tool replays both methods over your own last 12 months, picks the one that needed less stock for the fill rate you want, and gives a target and suggested order for every part. It runs in the browser, and files stay on your computer.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1em">
    <img src="/projects/spare-parts-forecasting/assets/app-stock.jpg" alt="Stock Target Finder listing parts with 24 months of usage, a stock target, stock on hand and a suggested order" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
    <img src="/projects/spare-parts-forecasting/assets/app-test.jpg" alt="Chart comparing stock needed at each fill rate for the two methods on the loaded history" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  </div>
  <p>The made-up stockroom it opens with is a useful warning. There the simple rule wins, needing 21% less stock than the lookup at 90% fill. The best method depends on the parts, so the tool tests before it recommends. Its results match the Python used in the study for three delivery times.</p>
  </div>
</details>

<details open>
  <summary><strong>What I found</strong></summary>
  <div>
  <ul>
    <li><strong>The usual error score points the wrong way.</strong> Forecasting zero for every part, every month, scored better on average error than last month's sales, Croston or SBA. A buyer who picked by that score would stock nothing. So I scored methods by the stock they need instead.</li>
    <li><strong>The simple rule holds up.</strong> At 80% and 85% fill, "N months of the last year's average" needed as little stock as the best statistical method, within the margin of error.</li>
    <li><strong>The textbook method did worse.</strong> Croston's method, designed for this kind of demand, needed 16% to 17% more stock than the rule at those levels. It only updates when a sale happens, so it never notices that a part has gone dead.</li>
    <li><strong>High service is where method pays.</strong> At 90% fill the lookup needed 13% less stock than the rule (95% range 4% to 21%). At 95% it needed 33% less (17% to 47%).</li>
    <li><strong>The rule's blind spot is quiet parts.</strong> 353 parts had sold nothing in the 12 months before the test, then sold 828 units during it. With both methods set near 85% overall, the rule filled 25% of demand on those parts and the lookup filled 67%.</li>
  </ul>
  <img src="/projects/spare-parts-forecasting/assets/average-error.png" alt="Bar chart of average 3-month error by method. Always forecasting zero scores 1.29 units, better than SBA at 1.33, Croston at 1.42 and last month at 1.75." width="1350" height="540" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <table>
    <thead><tr><th>Average stock needed (units)</th><th>80% fill</th><th>85%</th><th>90%</th><th>95%</th></tr></thead>
    <tbody>
      <tr><td>Months of supply (rule of thumb)</td><td>7,278</td><td>9,267</td><td>13,883</td><td>27,987</td></tr>
      <tr><td><strong>Similar-parts lookup</strong></td><td>7,330</td><td>9,107</td><td>12,147</td><td>18,685</td></tr>
      <tr><td>Resampled history</td><td>7,694</td><td>9,323</td><td>12,406</td><td>not reached</td></tr>
      <tr><td>Exponential smoothing</td><td>7,342</td><td>9,490</td><td>13,415</td><td>not reached</td></tr>
      <tr><td>Moving average, 18 months</td><td>7,249</td><td>9,300</td><td>14,016</td><td>not reached</td></tr>
      <tr><td>TSB</td><td>7,370</td><td>9,643</td><td>13,719</td><td>not reached</td></tr>
      <tr><td>Croston</td><td>8,477</td><td>10,807</td><td>14,799</td><td>not reached</td></tr>
      <tr><td>SBA (corrected Croston)</td><td>8,542</td><td>10,859</td><td>15,061</td><td>not reached</td></tr>
    </tbody>
  </table>
  <p>"Not reached" means the method stayed under 95% even at its highest setting, a 99.5% target per part.</p>
  </div>
</details>

<details>
  <summary><strong>How the lookup works</strong></summary>
  <div>
  <p>Each part's own history is too thin to learn from: a part that sold twice last year tells you almost nothing about next quarter. So the lookup borrows from the whole catalog. It describes a part by two things a planner can already see, units sold in the last 12 months and whether the last 3 months ran above or below that pace. Then it finds every past case that looked the same and checks what those parts sold over the next 3 months. The stock target for 90% is the amount that would have covered 90% of those cases.</p>
  <p>For example, a part that sold 8 or 9 units last year and is running above pace has 2,161 past cases. They averaged 2.1 units over the next quarter, and 5 on the shelf covered 90% of them. The whole model is a 36-row table that fits in a spreadsheet.</p>
  </div>
</details>

<details>
  <summary><strong>How the test was run</strong></summary>
  <div>
  <ul>
    <li><strong>Data:</strong> monthly sales of 2,674 car parts from January 1998 to March 2002, a public data set used in forecasting research. I kept the 2,509 parts with no missing months. R stores a missing whole number as -2,147,483,648, so reading the file naively gives negative trillions of sales. The loader converts those and stops if any negative is left.</li>
    <li><strong>No peeking:</strong> every forecast for a month uses only earlier months. A test scrambles the future and checks that no forecast changes.</li>
    <li><strong>Settings picked first:</strong> smoothing settings were chosen on months 25 to 36. Months 37 to 51 were kept for scoring.</li>
    <li><strong>Stock simulation:</strong> each part is replayed month by month. Review at month end, order up to the target, wait two months for delivery, and backorder what is short. The results count the 12 months after the first order could arrive.</li>
    <li><strong>Margin of error:</strong> the ranges come from redrawing the list of parts 1,000 times.</li>
    <li><strong>Tests:</strong> the fast simulation is checked against a slow longhand version part by part, Croston against a worked example, and the resampling against full enumeration. The tool has 6 tests of its own.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li><strong>The lookup looked much better during design.</strong> On the tuning months it beat the rule by 36% at 80% fill and 47% at 85%. On the held-out months that advantage was gone at those levels. The test numbers above are the ones to trust.</li>
    <li>The data has no prices, so stock is counted in units. A real buyer would weigh an engine block differently from a clip.</li>
    <li>Only complete histories were used, so new and discontinued parts are under-represented.</li>
    <li>The tool's sample stockroom is made up. The study itself uses real sales.</li>
    <li>With other delivery times (1, 3 and 4 months), the two stayed within 4% of each other at 85% fill. I did not repeat the 95% comparison for those.</li>
  </ul>
  <p>Built with Claude. Data: Hyndman, Koehler, Ord and Snyder, <em>Forecasting with Exponential Smoothing</em> (2008), from the R package expsmooth.</p>
  </div>
</details>
