---
layout: default
title: Margin Bridge – Budget vs Actual Workbook in Excel
description: "An Excel workbook that splits a gross margin variance into volume, mix, list price, discount, cost, new and dropped items, then drafts a note for every line worth explaining. Checked against SQL for five periods."
stack:
  - Excel
  - SQL
  - Python
  - openpyxl
  - Variance analysis
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Margin Bridge – Budget vs Actual Workbook in Excel</h1>

<blockquote>
  <p>In the sample company, fourth-quarter sales beat budget by $373,493. Gross margin beat it by only $22,483. This workbook shows where the rest went. Selling more units added $196,588, but deeper discounts took back $151,563, nearly all of it on tents and shelters sold to big retailers at 31% off instead of the budgeted 22%.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Download" text="<a href='/projects/margin-bridge/excel/Margin_Bridge.xlsx'>Margin_Bridge.xlsx</a> · opens in Excel, no macros, made-up company and products" %}
</div>

<img src="/projects/margin-bridge/assets/summary.png" alt="Summary tab: budget against actual, a table and bar chart of what helped and hurt gross margin, and the same causes by category and by channel" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/margin-bridge/assets/explain.png" alt="Explain tab: 34 product and channel lines ranked by size, each with its biggest cause and a draft note" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/margin-bridge/assets/discounts.png" alt="Discounts tab comparing budget and actual discounts by category and channel, with the margin a 25 percent cap would bring back" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Bridge:</strong> budget margin to actual margin in seven causes, in total, by category, by channel and for each of 87 product and channel lines.</li>
    <li><strong>Price split in two:</strong> list price changes and discounts are kept apart, because different people decide them.</li>
    <li><strong>New and dropped products:</strong> shown separately, so they don't get mistaken for good or bad mix.</li>
    <li><strong>What to explain:</strong> lines past a dollar and percent limit are ranked, with a draft note giving the biggest cause and the question to ask.</li>
    <li><strong>Discount cap test:</strong> type a cap and see the margin it would bring back, and how many units you could lose before it stops paying. A 25% cap here brings back $100,006, and pays off unless it costs more than 30% of those units.</li>
    <li><strong>Any period:</strong> change the first and last month and every tab follows. Seven control checks must agree.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know it is right</strong></summary>
  <div>
  <p>The same bridge is written in SQL. A script changes the period in the workbook, recalculates it, and compares every cause in total, by category, channel, month and line. Across five periods and 4,825 results, the two never differ by a cent. The workbook has about 15,700 formulas and no pasted results.</p>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/margin-bridge">Data, SQL and source on GitHub</a>. Built with Claude.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>The split between volume and mix depends on how fine the data is. Here it is by month, product and channel, and a coarser file would move dollars between the two. The draft notes say what moved, not why, so a person still has to ask. The discount test assumes the same units would have sold. I tested the workbook in LibreOffice, not in every version of Excel. The company and its numbers are made up.</p>
  </div>
</details>
