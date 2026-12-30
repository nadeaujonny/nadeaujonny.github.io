---
layout: default
title: Three-Way Match – AP Exceptions Workbook in Excel
description: "An Excel workbook that matches 441 invoices to purchase orders and receipts with live formulas, ranks 63 exceptions by dollars, and catches a vendor that overbills by less than the tolerance. Checked line by line against SQL."
stack:
  - Excel
  - SQL
  - Python
  - openpyxl
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Three-Way Match – AP Exceptions Workbook in Excel</h1>

<blockquote>
  <p>Before a company pays an invoice, someone checks it against what was ordered and what arrived. This workbook does that for 441 invoices with plain Excel formulas, then lists the 63 that need a person, biggest dollars first. It also catches what a line-by-line match misses: a vendor that bills 1% to 2% over the agreed price every time, just under the limit that would flag it.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Download" text="<a href='/projects/three-way-match/excel/Three_Way_Match.xlsx'>Three_Way_Match.xlsx</a> · opens in Excel, no macros, made-up company and vendors" %}
</div>

<img src="/projects/three-way-match/assets/dashboard.png" alt="Dashboard tab: 378 of 441 invoices matched, 120,136 dollars in question, a bar chart of dollars at risk by problem, and a table showing how the price tolerance changes the result" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/three-way-match/assets/exceptions.png" alt="Exceptions tab: a ranked list with invoice, vendor, problem, dollars at risk and what to do about each one" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/three-way-match/assets/vendor-review.png" alt="Vendor review tab flagging one vendor for small steady overbilling and another for billing above the purchase order price" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/three-way-match/assets/accruals.png" alt="Accruals tab: 93,160 dollars of goods received with no invoice yet, by vendor and by age, the month-end entry, and the nine purchase order lines behind it" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Match:</strong> each invoice line gets one status: matched, price over PO, billed more than received, possible duplicate, no matching PO, not received or wrong vendor.</li>
    <li><strong>Partial shipments:</strong> earlier invoices on the same PO line are counted first, so two half deliveries billed separately pass, and a third bill for the same goods does not.</li>
    <li><strong>Duplicates that try to hide:</strong> an invoice sent again as 1041287 or 105-4819A still matches the original 104-1287 or 105-4819.</li>
    <li><strong>Work queue:</strong> exceptions sort themselves by dollars at risk, with a next step for each. Fix the cause and the row leaves the list.</li>
    <li><strong>Vendor review:</strong> compares each vendor's prices with the PO across every invoice.</li>
    <li><strong>Tolerance table:</strong> shows what a 0%, 1%, 2%, 3%, 5% or 10% price limit would flag, and how much overbilling it would let through.</li>
    <li><strong>Month-end accrual:</strong> lists goods that have arrived with no invoice yet, by vendor and by age, and writes the entry to book. Change the date on Settings and it restates for that month end.</li>
    <li><strong>AP aging and ten control checks</strong> that have to agree before anyone pays from the file.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>What it shows on the sample data</strong></summary>
  <div>
  <ul>
    <li>86% of invoices match on the first pass. $120,136 is in question on the rest.</li>
    <li>One vendor causes 35 of the 63 exceptions. That is a price list to fix once, not 35 invoices to argue about.</li>
    <li>$93,160 of goods have arrived with no invoice yet. About $60,000 of it came in the last week of December, which is normal. One $30,148 delivery has gone 59 days without a bill, and three small lines worth $3,156 have sat for over 90 days. Those four are the ones to chase: a lost invoice, or a receipt keyed to the wrong order.</li>
    <li>Another vendor never fails the 2% price check, yet billed $4,532 over PO prices. A 1% limit would flag those invoices, and the number of price flags would go from 33 to 88.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know it is right</strong></summary>
  <div>
  <p>The data has 63 planted problems with an answer key. I also had the same rules written in SQL. The key, the SQL and the workbook's own formulas give the same status for all 441 invoices, and the totals agree to the cent. The accrual is checked the same way: the workbook and a second SQL query agree on every purchase order line at three different month ends. The workbook has about 11,900 formulas and no pasted results, so changing the tolerance or the date on the Settings tab updates every sheet.</p>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/three-way-match">Data, SQL and source on GitHub</a>. Built with Claude.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>The company, vendors and invoices are made up, and the problems were planted, so the results show that the workbook finds them, not how common they are. There is no payments file, so every invoice counts as open. Tax, freight and currency are left out. A match over tens of thousands of lines belongs in a database, which is what the SQL version is for.</p>
  </div>
</details>
