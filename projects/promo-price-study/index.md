---
layout: default
title: Feature Ads and Price Cuts – Who Pays for a Promotion
description: "A pricing study on 106,139 store-weeks of real grocery scanner data: an ad multiplies a product's sales, the other products lose much of it back, and the net result is far less certain than the row count suggests."
stack:
  - Python
  - pandas
  - NumPy
  - Regression
  - Bootstrap
  - pytest
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Feature Ads and Price Cuts – Who Pays for a Promotion</h1>

<blockquote>
  <p>When a grocery chain advertised an orange juice, that product sold up to five times as much and earned more that week. For five products, including the four biggest sellers, the other juices on the shelf clearly lost margin that same week, often about as much as the advertised one gained. Whether the store came out ahead can't be told from this data, even with 106,139 rows, because every ad ran in all stores at once. That leaves only 12 to 39 ad weeks per product to learn from.</p>
</blockquote>

<div>
{% include tech-badges.html %}
</div>

<img src="/projects/promo-price-study/assets/own-vs-others.png" alt="Bar chart for 11 products: change in gross margin in an ad week for the advertised product and for all other orange juice. Tropicana 64 oz gains about 76 dollars per store and the others lose about 75." loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/promo-price-study/assets/how-sure.png" alt="Net effect of an ad week for each product with two ranges. Ranges based on stores are narrow and all miss zero. Ranges based on weeks are wide and all include zero." loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>What I found</strong></summary>
  <div>
  <ul>
    <li><strong>Ads work for the advertised product.</strong> An ad week with its usual price cut multiplied sales by 1.2 to 5.3. That product's gross margin went up for all 11 products, and clearly so for 8, even though the store's margin rate on it fell (from 29% to 15% on Tropicana Premium 64 oz).</li>
    <li><strong>Much of it comes from the next product over.</strong> For Tropicana 64 oz, the advertised product gained about $76 of gross margin per store and the other juices lost about $75. For Tropicana Premium 64 oz it was $58 gained and $77 lost. The loss to other products is clear for five products, all 64 oz cartons, including the four biggest sellers.</li>
    <li><strong>The net result is not known.</strong> For all 11 products, the range for the store's total orange juice margin includes zero.</li>
    <li><strong>Counting rows would have hidden that.</strong> If I had treated the 83 stores as separate evidence, all 11 results would have looked certain: six losses and five gains. The stores all saw the same ad in the same week, so they are one piece of evidence, not 83.</li>
    <li><strong>A price cut without an ad usually loses money on that product.</strong> With margins near 30%, sales have to rise 3% to 3.7% for each 1% cut just to break even. Only 3 of 11 products respond that strongly.</li>
    <li><strong>No clear stocking up.</strong> Sales the week after an ad ranged from 17% lower to 12% higher, with no pattern.</li>
  </ul>
  <img src="/projects/promo-price-study/assets/price-response.png" alt="For each product, how much sales change for a 1 percent price change, with a range, against the break-even point where a price cut starts to add margin. Three products are past break-even." loading="lazy" style="width:100%;height:auto;border-radius:6px">
  </div>
</details>

<details open>
  <summary><strong>What I would tell the pricing team</strong></summary>
  <div>
  <ul>
    <li>Judge a promotion by the whole category's margin that week, not by the advertised product's lift. The lift is real and still tells you little.</li>
    <li>Past data can't settle whether ads pay, because ads were never varied between stores. A test would: run the ad in two thirds of the stores and hold it out of the rest for a few cycles. Then the 83 stores become real evidence.</li>
    <li>Be careful with plain price cuts on products below break-even in the chart above.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How the study was done</strong></summary>
  <div>
  <ul>
    <li><strong>Data:</strong> weekly sales, prices, ads and gross margin for 11 orange juice products in 83 Dominick's stores around Chicago, June 1990 to October 1992. That is $31.8 million of sales. It is a public research data set.</li>
    <li><strong>Model:</strong> one regression per product on the log of ounces sold. Each uses that product's price and ad, every other product's price and ad, and a separate baseline for each store.</li>
    <li><strong>Choosing the model:</strong> three versions of the seasonal controls were compared on weeks 111 to 135, using only earlier weeks to fit. The winner was then tested once on weeks 136 to 160.</li>
    <li><strong>Test result:</strong> on those last 25 weeks the model beat a store-average guess for 10 of 11 products. Its predicted ad lift was within 25% of the real one for 7 of 11 products. It was far off for one: it predicted 6.7 times normal sales for Dominick's 64 oz and the real figure was 2.9.</li>
    <li><strong>Ranges:</strong> the whole analysis was repeated 300 times on redrawn sets of weeks.</li>
    <li><strong>Tests:</strong> the model recovers known answers from made-up data, and the ad-week arithmetic is checked by hand. 6 tests.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/promo-price-study">Code, tests and results on GitHub</a>. Built with Claude.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>This is past data, not an experiment. The chain chose when to advertise, and may have picked strong weeks.</li>
    <li>Two results are not believable as cause and effect: when Tree Fresh or Dominick's 128 oz was advertised, other products appeared to gain. Those two had 12 and 19 ad weeks, and I would not act on their rows.</li>
    <li>A stricter version that only compares stores within the same week gives weaker price responses for most products, so the true values may be smaller than shown.</li>
    <li>Gross margin is the chain's own accounting figure, which reflects average cost and not the cost of the next case.</li>
    <li>The data is from 1990 to 1992 and one category. The method carries over. The numbers don't.</li>
  </ul>
  <p>Data: Dominick's Finer Foods scanner data, James M. Kilts Center, University of Chicago Booth School of Business, from the R package bayesm.</p>
  </div>
</details>
