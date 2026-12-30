---
layout: default
title: "Statement Converter – Bank Statement PDF to Excel"
description: "A free browser tool that turns PDF bank and card statements, scans and photos included, into Excel, CSV or OFX, and proves each one by checking that opening balance plus transactions equals the closing balance."
stack:
  - JavaScript
  - PDF.js
  - Tesseract.js
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Statement Converter – Bank Statement PDF to Excel, Checked to the Cent</h1>

<blockquote>
  <p>Banks keep CSV downloads for a few months and PDFs for years. When the books are behind, someone ends up retyping statements. This tool reads the PDFs in the browser and then does what a careful bookkeeper does: it adds everything up and checks it against the closing balance the bank printed.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/statement-converter/app/?sample'>Open it with sample statements</a> or <a href='/projects/statement-converter/app/'>start with your own</a> · nothing is uploaded" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/statement-converter/app/?sample"><img src="/projects/statement-converter/screenshot-overview.jpg" alt="Three statements that each balance to the cent, above a table of transactions beside the statement page with the selected line highlighted" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/statement-converter/app/?sample"><img src="/projects/statement-converter/screenshot-fix.jpg" alt="One statement that does not balance: the tool names the date where the running balance stops matching and offers to flip the amount that would explain it" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/statement-converter/app/?sample"><img src="/projects/statement-converter/screenshot-scan.jpg" alt="A tilted scan of a paper statement, read by text recognition: 36 transactions that add up to the closing balance to the cent" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>Plenty of services convert statement PDFs. Most want the file uploaded, which means handing a stranger a year of bank records, and most hand back a spreadsheet with no way to know whether a line was missed or a deposit was read as a payment. A missed line doesn’t look like an error. It just makes the books wrong.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Reads statements from many banks</strong> without a template for each one: running balance columns, separate deposit and withdrawal columns, sections with unsigned amounts, checks listed several to a row, dates printed once a day, descriptions that wrap, newest-first lists, and several accounts in one PDF. Credit cards too.</li>
    <li><strong>Proves each statement.</strong> Opening balance plus everything found has to equal the printed closing balance, to the cent. Where the bank prints a running balance, every row is checked against it as well.</li>
    <li><strong>Says where it went wrong.</strong> If a statement doesn’t balance, it gives the amount, the date where the running balance stops matching, and the likely cause: an amount read the wrong way round, a line that was skipped, or one that shouldn’t be there.</li>
    <li><strong>Reads paper ones too.</strong> A scan, or phone photos of each page, is read by text recognition that runs in the browser like everything else. A scan can be misread at one size and read right at another, so if the first reading doesn’t add up to the closing balance it tries two more sizes and keeps the one that does.</li>
    <li><strong>Shows the page.</strong> Click any row and that line lights up on the original statement. Dates, descriptions and amounts can be corrected, and the check reruns.</li>
    <li><strong>Checks the months against each other:</strong> each statement should open where the last one closed. A missing month or a statement loaded twice is flagged.</li>
    <li><strong>Exports</strong> to Excel (with a balance check sheet that uses live formulas), CSV, the three-column CSV that QuickBooks Online and Xero import, and OFX. One click carries the transactions into the <a href="/projects/bookkeeping-report/">Bookkeeping Report</a> for a profit and loss, the <a href="/projects/subscription-tracker/">Subscription Tracker</a>, or <a href="/projects/list-match/">List Match</a> to compare them with your own records.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
<ul>
    <li><strong>From letters to lines.</strong> PDF.js gives scraps of text with positions. Scraps that touch are joined into words, words at the same height into lines.</li>
    <li><strong>Columns from the headings.</strong> Words like “Withdrawals” or “Paid out” set where each column sits, and each number goes to the nearest one. Headings stacked over two lines are put together first.</li>
    <li><strong>Several readings, one proof.</strong> When a statement doesn’t say whether an unsigned amount is money in or out, the tool reads the page several ways (by section, by sign, by wording) and keeps the reading that adds up to the closing balance. Remaining doubts are settled with the running balance.</li>
    <li><strong>Years.</strong> Most statements print 12/28 with no year. The statement period decides, including one that runs from December into January.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>Statements I didn’t write.</strong> I ran it on the anonymized bank statements in the test set of <a href="https://github.com/stoic-budget/stoic-budget">Stoic Budget</a>, an open-source project, which come with expected answers. Of 79 English-language statements with readable text, 62 matched the expected answers on every row. On the 51 that the tool itself marked as balancing, 2,099 of 2,104 rows matched. I used that set while building, so expect somewhat lower on a bank it has never seen.</li>
    <li><strong>Planted errors.</strong> It gives the right verdict on all 18 files of the <a href="https://github.com/SHUHANTIAN/us-bank-statement-samples">BalanceXL benchmark</a> (CC BY 4.0), including a closing balance one cent off, a flipped sign, a missing row and a corrupted running balance.</li>
    <li><strong>27 automated tests</strong> cover each layout, year ends, wrapped text, two accounts in one file and 300 pages of random text.</li>
    <li><strong>A bug the sample hid.</strong> Loading real files in a browser failed at first while the sample worked, because Chrome’s file objects now have a method with the same name as one of my fields. That is why the last test is always the real thing.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<ul>
    <li>Scans and photos are read by text recognition, which can misread a digit or miss a faint line. On the two scanned statements in the test set it got 28 of 28 and 33 of 33 transactions at its best size and a few wrong at others, so treat a scan that doesn’t balance as needing a look, and one that does as read right.</li>
    <li>Some layouts still defeat it. The balance check is there so you find out right away.</li>
    <li>Balancing isn’t absolute proof: two mistakes that cancel out would still balance on a statement with no running balance.</li>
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
    <li><strong>PDF.js by Mozilla (Apache 2.0) reads the PDF; everything after that is written for this tool.</strong></li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/statement-converter">projects/statement-converter</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
