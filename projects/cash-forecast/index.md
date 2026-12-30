---
layout: default
title: "Cash Forecast – 13 Weeks of Cash for a Small Business"
description: "A free browser tool that forecasts a small business’s bank balance for 13 weeks from open invoices, unpaid bills and regular payments, shows the week cash runs short, and names the single invoice or bill that would fix it."
stack:
  - JavaScript
  - SVG charts
  - Excel formulas
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Cash Forecast – Will There Be Enough in the Bank?</h1>

<blockquote>
  <p>A business can be profitable and still miss payroll, because customers pay late and rent doesn’t. A 13-week cash forecast is the standard way finance teams see that coming. This one takes ten minutes to set up, learns how late each customer really pays, and points to the one invoice or bill worth acting on.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/cash-forecast/app/?sample'>Open it with a sample print shop</a> or <a href='/projects/cash-forecast/app/'>start your own</a> · nothing is uploaded" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/cash-forecast/app/?sample"><img src="/projects/cash-forecast/screenshot-overview.jpg" alt="The forecast for a print shop: the bank account runs short in one week, and collecting one invoice sooner fixes it, above a chart of 13 weeks" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/cash-forecast/app/?sample"><img src="/projects/cash-forecast/screenshot-what-if.jpg" alt="A what-if with every customer paying two weeks later, drawn next to the original forecast" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>The sample print shop has $36,400 owed to it and $22,700 in bills, which looks comfortable. But its biggest customer usually pays a month late, and payroll, rent and an equipment bill all land first. On a profit and loss, nothing is wrong. In the bank, there is one week with not enough money, and it can be seen a month ahead.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Loads what QuickBooks or Xero already knows:</strong> the Open Invoices, A/R Aging Detail and Unpaid Bills reports, the Xero equivalents, or any list with a name, a due date and a balance. Payroll, rent, loans and taxes are one line each.</li>
    <li><strong>Learns how late customers pay.</strong> Give it a list of paid invoices and it uses each customer’s typical delay instead of the due date.</li>
    <li><strong>Names the fix.</strong> It tries moving every invoice and bill, one at a time, and shows the single moves that keep cash above your comfort level.</li>
    <li><strong>What if:</strong> everyone pays later, sales drop, or one customer never pays, drawn next to the original.</li>
    <li><strong>An Excel version that works.</strong> The export is a real model with formulas. Change a yellow cell and the forecast recalculates.</li>
    <li><strong>Cautious by default.</strong> Invoices more than 90 days late aren’t counted on, and it says so. It also points out when payroll or taxes haven’t been entered.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>The spreadsheet against the screen.</strong> I built 12 random businesses, stripped the saved values out of each exported workbook, had LibreOffice calculate every formula from nothing, and compared all 13 weekly balances with the tool. They agreed within a few cents.</li>
    <li><strong>13 automated tests</strong> cover pay schedules (including a rent due on the 31st), late and very old invoices, QuickBooks layouts, and that every move marked as a fix does keep cash above the line.</li>
    <li><strong>A mistake worth telling.</strong> An early version described only the first dip when cash fell twice. The chart showed the second, worse one, and the headline didn’t. It now reports the worst week, and a test holds it to that.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
<ul>
    <li>Each invoice is expected on its due date plus that customer’s usual delay. One that is already overdue is given at least another week.</li>
    <li>Lateness is the middle value of past invoices, so one disaster doesn’t skew it, and a customer needs at least two paid invoices to get their own number.</li>
    <li>Expected new sales are entered as a weekly figure with a cost share, kept separate from money already owed.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<p>It is only as good as the numbers in it, and new sales are your estimate. Update the bank balance and invoices once a week. It is a planning tool, not financial advice.</p>
  </div>
</details>

<details>
  <summary><strong>How it’s built</strong></summary>
  <div>
<ul>
    <li><strong>No server and no framework.</strong> Plain JavaScript modules. The logic sits in <code>core.js</code> with no page code, so the tests run the same file the browser does.</li>
    <li><strong>A small shared kit</strong> reads CSV and Excel files, handles dates and money, and writes real .xlsx workbooks with formulas, with no spreadsheet library.</li>
    <li><strong>Checked for accessibility</strong> with axe-core in light and dark mode, and usable on a phone. It opens offline after the first visit.</li>
    <li><strong>Numbers are saved in the browser and can be backed up to a file.</strong></li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/cash-forecast">projects/cash-forecast</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
