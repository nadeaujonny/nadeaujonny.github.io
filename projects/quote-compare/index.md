---
layout: default
title: Quote Compare – Landed Cost and the Best Award
description: "A browser tool for buyers: compares supplier quotes on landed cost with price breaks, minimums, duty, one-time charges, freight and lead times, then finds the cheapest award. Checked against a mixed-integer solver."
stack:
  - JavaScript
  - Python
  - Optimization
  - Sourcing
  - SVG charts
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Quote Compare – Landed Cost and the Best Award</h1>

<blockquote>
  <p>The lowest unit price is often not the cheapest quote. In the sample request for quote, taking the low price on all 26 parts costs $41,150 and leaves 17 lines late. Once minimums, duty, freight and delivery dates are counted, the best award costs $33,241 with one line late, and that line has no on-time quote from anyone.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/quote-compare/app/'>Open Quote Compare</a> · runs in your browser with a made-up request for quote, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/quote-compare/assets/award.jpg" alt="Award screen: a recommended award of 33,241 dollars across five suppliers, 7,909 dollars less than taking the lowest unit price, with a chart of total cost by number of suppliers allowed" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/quote-compare/assets/lines.jpg" alt="Line by line screen: landed cost of every quote for every part, with the awarded quote filled in and late quotes grayed out" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/quote-compare/assets/part.jpg" alt="One part's quotes side by side: quantity to buy, unit price, goods, duty, one-time charge, landed cost and arrival date" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/quote-compare/assets/negotiate.jpg" alt="Negotiate screen: for each line a supplier lost, the unit price that would tie the award and the cut needed" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Landed cost:</strong> rounds each quote up to its minimum and pack size, applies the right price break, and adds duty and one-time charges. If buying up to the next break is cheaper in total, it does that and says so.</li>
    <li><strong>Best award:</strong> one supplier per part, with freight counted once for each supplier used. It tries every combination of suppliers, so the answer is the true minimum for up to 15 suppliers.</li>
    <li><strong>What a rule costs:</strong> limit the number of suppliers, skip late quotes or use approved suppliers only, and see the price of each rule. In the sample, going from five suppliers to three costs $2,034, and approving one new supplier would save $4,873.</li>
    <li><strong>Your call:</strong> pick a supplier for a line or leave one out, and the rest of the award is worked out again around your choice.</li>
    <li><strong>Negotiate:</strong> for each line a supplier lost, the unit price that would tie the award. Lines that lost on delivery date are marked, because a price cut won't win those.</li>
    <li><strong>Files:</strong> loads CSV or Excel, takes the buy list from <a href="/projects/planner-workbench/">Planner Workbench</a>, and exports the award.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>A second solver:</strong> I had the cost rules written again in Python and the award found a different way, by a mixed-integer solver in SciPy. The two agree on the total for 250 random requests, at every supplier limit, with late quotes allowed and not.</li>
    <li><strong>By hand:</strong> minimums, pack sizes, duty and price breaks each have a worked example.</li>
    <li><strong>Price to win:</strong> every price it suggests is put back into the quote and checked to tie the award exactly.</li>
    <li>9 tests in all, plus the Python answer key.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/quote-compare">Source code on GitHub</a>. Built with Claude from a written spec.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>Each part goes to one supplier, so it won't split a line between two. Freight is one flat amount per supplier, not a rate by weight. Extra units bought to meet a minimum are counted as cost, with no credit for using them later. Quality history and payment terms are not priced in. The suppliers, parts and prices are made up. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>
