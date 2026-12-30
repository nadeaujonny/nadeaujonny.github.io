---
layout: default
title: Cash Forecast Model – 13 Weeks, a Credit Line and Four Scenarios in Excel
description: "An Excel workbook that forecasts cash week by week for 13 weeks from open invoices, open bills, new sales and scheduled payments, with a credit line and four scenarios side by side. Checked against Python for seven sets of inputs."
stack:
  - Excel
  - Financial modeling
  - Python
  - pandas
  - openpyxl
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Cash Forecast Model – 13 Weeks, a Credit Line and Four Scenarios in Excel</h1>

<blockquote>
  <p>The sample company gets through the next 13 weeks by borrowing $157,805 of its $350,000 credit line in week 1 and paying it back by week 4. If customers pay 10 days slower, the line is used up and cash sits below the $150,000 minimum for four weeks, by as much as $46,617. Stretching the bills that can wait by one week closes that gap.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Download" text="<a href='/projects/cash-forecast-13-week/excel/Cash_Forecast_13_Week.xlsx'>Cash_Forecast_13_Week.xlsx</a> · opens in Excel, no macros, made-up company and numbers" %}
</div>

<img src="/projects/cash-forecast-13-week/assets/forecast.png" alt="Forecast tab: cash at the start, collections, payments, credit line and cash at the end for each of 13 weeks, with a chart of cash against the minimum" width="1272" height="865" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/cash-forecast-13-week/assets/compare.png" alt="Compare tab: four scenarios with lowest cash, most borrowed, weeks short of the minimum and largest shortfall. Only the slower customers scenario falls short." width="1282" height="616" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/cash-forecast-13-week/assets/inputs.png" alt="Inputs tab: starting cash, minimum, credit line, the four scenarios, weekly sales, collection timing and scheduled payments, all in yellow cells" width="1265" height="758" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Open invoices:</strong> 192 invoices, $1.9 million. Each is expected on its due date plus the number of days that customer usually pays late. Disputed invoices are left out.</li>
    <li><strong>Open bills:</strong> 130 bills, $697,000, paid the week they fall due. Bills on hold are left out.</li>
    <li><strong>New sales and purchases:</strong> each week's sales are collected over the following weeks, and the purchases behind them are paid a few weeks after.</li>
    <li><strong>Scheduled payments:</strong> payroll every two weeks, rent and taxes on their day of the month, and a one-time equipment deposit.</li>
    <li><strong>Credit line:</strong> borrows only what is needed to stay at the minimum, up to the limit, repays as soon as there is spare cash, and charges interest.</li>
    <li><strong>Four scenarios at once:</strong> all four are worked out side by side, so the comparison is live. Change an input and every scenario moves.</li>
    <li><strong>Actuals:</strong> type what really came in and went out as each week closes, and it shows how far off the forecast was.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>What the sample shows</strong></summary>
  <div>
  <ul>
    <li><strong>Timing is the risk, not profit.</strong> In the base case the company ends the 13 weeks with $255,952, more than the $180,000 it started with. The trouble is week 1, when $366,617 goes out and $238,812 comes in.</li>
    <li><strong>Ten days is enough to break it.</strong> Customers paying 10 days slower uses the whole credit line and still leaves cash $46,617 under the minimum.</li>
    <li><strong>A 20% drop in sales barely shows.</strong> Cash at the end of week 13 is $253,843 against $255,952 in the base case. Purchases fall a few weeks before collections do, so the damage lands after the forecast ends. A 13-week view can't see that.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>Every result is a formula.</strong> 4,227 of them, with no errors. Python writes the inputs and the layout, and nothing else.</li>
    <li><strong>A second build in Python:</strong> the whole forecast was written again in pandas. I changed the workbook's inputs seven different ways (start date, cash, credit line, scenarios, timing, payment schedule, disputed invoices), recalculated, and compared every line of every scenario. All 6,384 results match to the cent.</li>
    <li><strong>The check can fail:</strong> nudging one input in the Python version by a tenth of a percent produced a $2,984 gap, so the comparison is not passing by accident.</li>
    <li><strong>A Checks tab with 28 lines:</strong> invoices and bills all land in a week, after the forecast, or in the left-out pile. Cash and the credit line tie from start to end. The seventh set of inputs planted two mistakes on purpose, and the tab flagged both.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/cash-forecast-13-week">Workbook, build script and check on GitHub</a>. Built with Claude. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>The company and every number are made up.</li>
    <li>I recalculated and tested it in LibreOffice. It uses only long-standing Excel functions, but I have not opened it in Excel itself.</li>
    <li>Weekly buckets hide timing inside a week. A payroll on Friday and a customer payment the next Monday look fine here and are not.</li>
    <li>Customers are assumed to pay as late as they usually do. One large customer paying a month late is a scenario to add by hand.</li>
    <li>No inventory build, no income tax, one currency.</li>
    <li>This is the finance-team version, built as a spreadsheet model. For a small business owner there is a simpler browser tool, <a href="/projects/cash-forecast/">Cash Forecast</a>.</li>
  </ul>
  </div>
</details>
