---
layout: default
title: "Loan Check – What a Loan or Cash Advance Really Costs"
description: "A free browser tool that turns any business loan or merchant cash advance offer into its real yearly rate and its cost in dollars, compares up to four offers, and shows what paying early would save."
stack:
  - JavaScript
  - Finance math
  - SVG
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Loan Check – What Does This Offer Really Cost?</h1>

<blockquote>
  <p>A cash advance says “factor rate 1.38”. A lender says “11.5%”, plus fees. A third gives only a weekly payment. They can’t be compared as written, and the one that sounds smallest can cost ten times the others. This puts them on one scale.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/loan-check/app/?sample'>See three offers for a sample café</a> or <a href='/projects/loan-check/app/'>type in your own</a> · nothing leaves your browser" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/loan-check/app/?sample"><img src="/projects/loan-check/screenshot-overview.jpg" alt="Three offers for the same $40,000: a bank loan at 13.4% a year, an online loan at 66% and a cash advance at 150%, with the cost of each in dollars" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/loan-check/app/?sample"><img src="/projects/loan-check/screenshot-compare.jpg" alt="The three offers side by side, with a chart of money paid back month by month against the cash received" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>Business lending doesn’t have to quote a yearly rate the way a mortgage does. A merchant cash advance quotes a factor rate, takes its payment every business day, and is over in six months, so a factor of 1.38 that sounds like 38% works out to roughly 150% a year. Fees come out before the money arrives. Owners sign because the daily number looks small and nobody showed them the comparison.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Takes the offer as written:</strong> an interest rate and a term, a factor rate with a fixed payment or a share of daily sales, or nothing but the payments.</li>
    <li><strong>Gives two answers for each:</strong> what it costs in dollars, and the yearly rate (APR) that makes it comparable with any other borrowing. Fees taken out up front are counted, because they are.</li>
    <li><strong>Compares up to four offers</strong> side by side and says in a sentence which costs least, which has the lowest rate, and which is easiest month to month. Those are often three different offers.</li>
    <li><strong>Shows the share of sales</strong> a daily payment would take, if you put in a month’s sales.</li>
    <li><strong>Works out paying early.</strong> A loan stops charging interest. Most cash advances still want the full amount, so paying early makes the rate worse, and the page says so.</li>
    <li><strong>Gives a yardstick:</strong> what the same cash over the same time would cost at your bank’s rate.</li>
    <li><strong>Lets Excel check it.</strong> The workbook lists every payment and recomputes each rate with Excel’s own IRR formula.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
<ul>
    <li>Every offer becomes the same thing: cash in hand today and a list of payments. The rate is the one that makes those payments worth exactly that cash, found by bisection, then multiplied by the number of payments in a year (12, 26, 52, or 252 business days).</li>
    <li>Loan payments are rounded to the cent as a lender would, and the last payment settles whatever is left.</li>
    <li>With a share of sales, the payment is that share of an average day, so slower sales stretch the advance out: the dollars stay the same and the yearly rate falls.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>12 automated tests.</strong> A plain 12% loan has to come back as 12.00%, and a ten-year loan’s payment is checked against a standard amortization table.</li>
    <li><strong>300 random offers</strong> are each checked the long way: discounting every payment at the rate found has to give back the cash received, to two cents.</li>
    <li><strong>Checked against a spreadsheet.</strong> LibreOffice recalculated the exported workbook, and its IRR gave the same three rates as the page (13.35%, 66.04%, 149.64%).</li>
    <li>Offers with something missing are tested to say what is missing, never to show a number.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<ul>
    <li>The rate is an estimate from what you type in. A lender’s own disclosure is the official figure, and a few states (California and New York among them) require one for business financing.</li>
    <li>A share-of-sales advance is worked out at steady sales. Real sales move, and so does how long it takes.</li>
    <li>It doesn’t know a contract’s other terms: personal guarantees, liens, or penalties. It is arithmetic, not advice on whether to borrow.</li>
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
    <li>The rate and schedule code has no page code and no libraries.</li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/loan-check">projects/loan-check</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
