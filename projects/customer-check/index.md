---
layout: default
title: "Customer Check – Which Customers Stopped Buying"
description: "A free browser tool that reads a sales list from QuickBooks or a shop, works out each customer’s usual ordering rhythm, and shows which regulars have gone quiet, who is buying less, who is new, and how much rests on a few names."
stack:
  - JavaScript
  - Customer analysis
  - SVG
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Customer Check – Who Stopped Buying?</h1>

<blockquote>
  <p>A regular who leaves doesn’t call to say so. The orders just stop, and in a list of sixty accounts nobody notices one missing until the year-end numbers are down. By then the customer has been buying from someone else for six months.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/customer-check/app/?sample'>See it with a sample coffee roaster</a> or <a href='/projects/customer-check/app/'>load your own sales list</a> · nothing is uploaded" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/customer-check/app/?sample"><img src="/projects/customer-check/screenshot-overview.jpg" alt="Eight regular customers gone quiet or overdue, worth $84,764 a year, each with a row of dots showing where their orders stopped" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/customer-check/app/?sample"><img src="/projects/customer-check/screenshot-months.jpg" alt="The call list above a chart of sales by month from returning and first-time customers, and how much of sales rests on the biggest accounts" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>Accounting software reports what was sold. It doesn’t report what wasn’t: the café that ordered every Tuesday for two years and hasn’t in seven weeks. Finding that by hand means knowing every customer’s habits, and comparing against “last month” doesn’t work, because a weekly account three weeks late is a problem and a quarterly account three weeks late isn’t.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Learns each customer’s rhythm:</strong> the usual number of days between their orders, from their own history.</li>
    <li><strong>Flags the ones who broke it.</strong> Late at one and a half times their usual gap, gone quiet at three times, with two weeks of grace so a weekly account isn’t flagged over a holiday.</li>
    <li><strong>Ranks the call list by what each account was worth in a year,</strong> so the first call is the one that matters most.</li>
    <li><strong>Shows it at a glance:</strong> a row of dots for every order in the last 18 months, and a red mark where the next one should have been.</li>
    <li><strong>Catches the quieter problem too:</strong> customers still ordering on time but spending 40% less than six months ago.</li>
    <li><strong>Answers the owner’s other questions:</strong> how many customers came back from last year, how much comes from first-time buyers each month, and how much of the business rests on the biggest account.</li>
    <li><strong>Reads real exports:</strong> QuickBooks “Sales by Customer Detail”, an invoice list, or shop orders. Payments, estimates and voided invoices are left out, and credit memos lower a customer’s spend without counting as an order.</li>
    <li><strong>Gets you started:</strong> a short check-in note to copy, and the whole list as an Excel workbook.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
<ul>
    <li>An order is one invoice, or one day when the file has no invoice numbers, so three lines on one invoice don’t look like three orders.</li>
    <li>The usual gap is the middle value of the gaps between orders, so one long break in the past doesn’t distort it. A rhythm needs at least three orders.</li>
    <li>Names that differ only in capitals, punctuation or “Inc” are treated as one customer.</li>
    <li>“Worth a year” for a customer who has stopped is what they spent in the twelve months up to their last order.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>15 automated tests</strong> cover on time, late and quiet at the exact thresholds, the grace period, credits, invoices with several lines, merged names, and each file layout.</li>
    <li><strong>Planted problems.</strong> The sample roaster has 72 accounts over two years with five regulars who stopped, three who are overdue, four who cut their orders in half and six new ones. The test requires the tool to find exactly those and nobody else.</li>
    <li>3,000 customers and 60,000 sales are analyzed in under three seconds.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<ul>
    <li>Seasonal customers can look quiet when they are only out of season. The dots make that easy to see, but the tool doesn’t know it.</li>
    <li>It needs history: a year or more of sales for a fair rhythm, and two years for the “came back from last year” figure.</li>
    <li>It sees what was invoiced, not why. The list says who to call; the call finds out the reason.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it’s built</strong></summary>
  <div>
<ul>
    <li><strong>No server and no framework.</strong> Plain JavaScript modules. The logic sits in <code>core.js</code> with no page code, so the tests run the same file the browser does.</li>
    <li><strong>A small shared kit</strong> reads CSV and Excel files, handles dates and money, and writes real .xlsx workbooks with formulas, with no spreadsheet library.</li>
    <li><strong>Checked for accessibility</strong> with axe-core in light and dark mode, and usable on a phone. It opens offline after the first visit.</li>
    <li>The analysis has no page code and no libraries.</li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/customer-check">projects/customer-check</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
