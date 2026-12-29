---
layout: default
title: On-Time Delivery, Five Ways – A Tested Metric in dbt
description: "The same 99,441 real orders give an on-time rate of 93.2%, 91.9%, 91.6%, 90.9% or 51.7% depending on the definition. A dbt and DuckDB project that builds all five, tests them, and shows which one to use for what."
stack:
  - dbt
  - SQL
  - DuckDB
  - Data modeling
  - Python
  - JavaScript
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>On-Time Delivery, Five Ways – A Tested Metric in dbt</h1>

<blockquote>
  <p>Ask three departments for the on-time rate and you get three numbers. On the same 99,441 real orders I got 93.2%, 91.9%, 91.6%, 90.9% and 51.7%, each from a definition someone could defend. This dbt project builds all five side by side, tests them, and works out which one answers which question.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/on-time-metric-dbt/app/'>Open the dashboard</a> · switch the definition and watch the headline, trend and states change" %}
</div>

<img src="/projects/on-time-metric-dbt/assets/dashboard.jpg" alt="Dashboard with five on-time definitions as buttons, the monthly trend, on-time rate by state, and a chart of bad reviews climbing from about 10 percent when on time to about 80 percent at a week late" width="1200" height="1100" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>What I found</strong></summary>
  <div>
  <ul>
    <li><strong>One of the five is a bug.</strong> The promised date is stored as midnight at the start of that day. Comparing it with a delivery time marks 1,292 orders late that arrived on the right day. Their buyers weren't upset: 12% left a bad review, against 62% for orders that were truly late.</li>
    <li><strong>Most late orders were not the seller's fault.</strong> In 72% of late deliveries the seller had handed the package over on time and the carrier was late.</li>
    <li><strong>So the wrong metric punishes the wrong sellers.</strong> Of the 62 sellers in the worst tenth for delivery, 38 are not in the worst tenth for shipping, the part they control.</li>
    <li><strong>Keeping the promise matters more than speed.</strong> Orders that took over 10 days but arrived when promised got bad reviews 11% of the time. Quick orders that still missed their date got them 25% of the time.</li>
    <li><strong>The damage builds fast.</strong> One day late brings 20% bad reviews, three days 50%, and a week over 70%.</li>
  </ul>
  <table>
    <thead><tr><th>Definition</th><th>Rate</th><th>Use it for</th></tr></thead>
    <tbody>
      <tr><td>Delivered by the promised day</td><td>93.2%</td><td>Comparing carriers and regions</td></tr>
      <tr><td>Delivered by the promise, to the second</td><td>91.9%</td><td>Nothing. It is the bug above.</td></tr>
      <tr><td>Promised day, counting orders with no delivery on record</td><td>91.6%</td><td>The customer service level</td></tr>
      <tr><td>Seller shipped by the ship-by time</td><td>90.9%</td><td>Judging sellers</td></tr>
      <tr><td>Delivered within 10 days</td><td>51.7%</td><td>A speed goal, kept apart from reliability</td></tr>
    </tbody>
  </table>
  </div>
</details>

<details>
  <summary><strong>How it is built</strong></summary>
  <div>
  <ul>
    <li><strong>Staging:</strong> five source tables, typed and renamed, nothing else.</li>
    <li><strong>Intermediate:</strong> one review per order (the latest, since some orders have several) and one ship-by date per order.</li>
    <li><strong>Marts:</strong> <code>fct_orders</code> holds all five definitions as columns, so a report picks one instead of rewriting it. Smaller tables sit on top: by month, by state, late causes, reviews by days late, and a seller scorecard.</li>
    <li><strong>Documentation in the code:</strong> each definition has a written meaning and a note on when to use it, stored next to the column.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>31 data tests:</strong> keys are unique, references exist, every source order appears once, and item value ties to the raw file to the cent.</li>
    <li><strong>A unit test for the edges:</strong> delivered on the promised afternoon, ten minutes past midnight the next day, never delivered, not due yet, and canceled.</li>
    <li><strong>A column contract:</strong> the build fails if a column in <code>fct_orders</code> changes type.</li>
    <li><strong>A second calculation:</strong> a pandas script rebuilds every headline number from the raw files without using the SQL. All five definitions match on counts, rates and review shares.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/on-time-metric-dbt">Source code on GitHub</a>. Built with Claude.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>Reviews show what late orders go along with, not proof of cause. The data is a public sample from Olist that ends in 2018, and the promised dates are generous: the median order arrives 12 days early. I used the same source in my <a href="/projects/tableau-olist-ops-cx/">Tableau dashboard</a>, which reports the late rate by promised day (6.8%); this project is about how that number is defined.</p>
  </div>
</details>
