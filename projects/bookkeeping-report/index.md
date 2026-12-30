---
layout: default
title: Bookkeeping Report – Bank or QuickBooks CSV to Monthly P&L
description: "A browser tool for small business owners: drop in bank, credit card or QuickBooks CSV exports, sort transactions with editable rules, and get a monthly profit and loss, a cash flow view, charts and a printable summary. Files never leave the computer."
image: /projects/bookkeeping-report/screenshot.jpg
stack:
  - JavaScript
  - HTML/CSS
  - SVG charts
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Bookkeeping Report – Bank or QuickBooks CSV to Monthly P&amp;L</h1>

<blockquote>
  <p>Most small business owners already have their numbers: they're sitting in a bank download and a credit card download. What they don't have is the hour it takes to sort those rows into categories and add them up by month. This tool does that in the browser. Drop in the files, fix the few transactions it can't place, and get a monthly profit and loss, a cash flow view and a one-page summary to print or send to an accountant.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/bookkeeping-report/app/'>Open Bookkeeping Report</a> · or <a href='/projects/bookkeeping-report/app/#sample'>start with a sample year</a> · works on phone and PC, no sign-up" %}
{% include project-callout.html label="Private" text="Everything runs in your browser tab. Files are read on your own computer and are never uploaded. If you allow it, your rules and files are saved in this browser only. Back up writes everything to one file you can restore on another computer." %}
</div>

<div>
<img src="/projects/bookkeeping-report/screenshot.jpg" alt="The profit and loss tab with a made-up year of sample data: income, gross profit, expenses and net income, a monthly income and expenses chart, and a breakdown of where the money went" width="1230" height="555" loading="lazy" style="width:100%;height:auto;border-radius:8px;margin:0 0 1em;display:block">
<img src="/projects/bookkeeping-report/screenshot-phone.jpg" alt="The transactions tab on a phone: each transaction is a small card with its date, amount, description, category and buttons" width="500" height="900" loading="lazy" style="width:100%;max-width:300px;height:auto;border-radius:8px;margin:0 0 1em;display:block">
<p><small>Sample data, all made up. Screenshots from the live tool, on a laptop and on a phone.</small></p>
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Reads the files owners already have.</strong> Bank and card CSVs or Excel .xlsx files with one amount column or separate debit and credit columns, credit cards that list charges as positive numbers, files with a title block above the header, US or day-first dates, and amounts like <code>(45.00)</code>, <code>12.00-</code> or <code>1.234,56</code>. Bank "Excel" downloads that are really an HTML table, tab-separated text or an Excel 2003 XML file are read too. Exports from budgeting apps that hold several accounts in one file, with an Account column, keep each account apart. It also reads OFX, QFX and QBO statement files (the formats behind Quicken and QuickBooks bank downloads), QIF registers, and QuickBooks report exports such as <em>Transaction Detail by Account</em> and <em>General Ledger</em>, where the QuickBooks accounts become the categories and a transaction listed under both the bank account and the expense account is counted once.</li>
    <li><strong>Payment processors.</strong> PayPal, Stripe and Square downloads come in with each payment's gross as income, the processor's fee split out as a merchant fee and the sales tax split out as Sales tax collected, which stays out of income since it's owed to the state. Pending, failed and other-currency payments are left out, a Stripe refund is its own entry on its refund date, and the processor's payouts in the bank file are treated as transfers between accounts so the sales aren't counted twice (with a warning if a rule of yours still counts them as sales).</li>
    <li><strong>Sorts transactions with rules you can see.</strong> More than 100 built-in rules cover common merchants and bank wording. You add your own (for example, "description contains <code>green coffee</code>, money going out → Cost of goods sold", optionally only for an amount range or one account), see how many transactions each rule catches, and save the rules to a file for next month. A category picked by hand always wins, and Undo (or Ctrl+Z) takes back the last change to categories, rules, splits, budgets or notes. Uncategorized transactions that look alike are grouped, so one choice sorts a whole merchant at once and becomes a rule for next month's files. The search box takes words or an amount (>500, 12.99, 100-250), and any transaction can carry a note for your accountant that goes out with the CSV and Excel exports.</li>
    <li><strong>Any common currency.</strong> Amounts can be shown in dollars, euros, pounds or another common currency (only the symbol changes; nothing is converted).</li>
    <li><strong>Handles more than one account.</strong> Import checking and the credit card together. Card payments and transfers between the two are paired up and kept out of profit, and the same transaction exported twice is only counted once. Repeats are matched within one account, so two cards paying the same subscription on the same day stay as two charges, while next month's statement that overlaps the last one is recognised and its overlap counted once.</li>
    <li><strong>Monthly profit and loss.</strong> Income, cost of sales, gross profit, operating expenses and net income, month by month (or added up by quarter or year, in the exports too), with margins, each line as a share of income, a small trend line beside each row, and a stacked chart of the five biggest costs month by month. With more than a year of data it shows the latest 12 months and compares every line with the year before. Click any amount to see the transactions behind it.</li>
    <li><strong>Budget vs actual.</strong> Set a monthly budget for any line (or fill it from the period's averages) and the P&amp;L adds Budget and Difference columns, green where you did better and red where you didn't.</li>
    <li><strong>Split transactions.</strong> One card charge that was part supplies and part inventory can be split across categories; the parts always add back up to the charge.</li>
    <li><strong>Cash flow.</strong> Starting from an opening balance, it splits each month's change in cash into operating, investing (equipment) and financing (owner draws, loan payments, sales tax), so an owner can see why the bank balance moved even in a profitable month. It also says how many months of average costs the ending balance would cover.</li>
    <li><strong>Checks.</strong> It flags uncategorized transactions, transfers with no other side, and unusually large one-off items. When a bank file has a running balance column, the tool checks every day's amounts against it, so a missing or doubled transaction shows up with the dates around it, and it can fill in the opening balance from the file. Possible double charges (the same charge twice on one day in one account) and transactions dated after today (a sign the day and month were read the wrong way round) are flagged too, and each check's Show link lists just the transactions it means. A by-account table gives each account's money in, money out and closing balance for matching against its statement.</li>
    <li><strong>Who you paid most.</strong> The summary and the Excel file list the ten payees that took the most money on cost and expense lines, with their usual category and share of costs. Card and bank payments to the same vendor are grouped together.</li>
    <li><strong>Recurring charges.</strong> Software, insurance, phone and other charges that come back most months at a steady amount are listed with their usual amount and the monthly total, so forgotten subscriptions stand out. Payroll and loan payments are left out of this list.</li>
    <li><strong>Printable summary and exports.</strong> A one-page summary by quarter with written notes (best and weakest month, largest costs, the biggest changes from the year before, why cash moved), plus exports of the full P&amp;L and the categorized transactions as CSV, or as a formatted Excel workbook that also holds the monthly cash flow, recurring charges and top payees. A bank upload CSV (date, description, amount for one account) moves the cleaned-up transactions into QuickBooks Online or Xero. For sole proprietors, the summary can also total the year under Schedule C line names to hand to a tax preparer. You can add your own notes for the accountant to the summary before printing it.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
  <ol>
    <li><strong>Reading the file.</strong> A small CSV parser handles quoted fields, commas inside names, semicolon or tab separators and byte-order marks. The tool looks through the first rows for the header (so a QuickBooks title block is skipped), matches column names against the wording banks actually use ("Posting Date", "Withdrawals", "Money out"), and if a file has no header at all, picks the columns by what's in them.</li>
    <li><strong>Excel files.</strong> An .xlsx file is a zip of XML parts. The tool unzips it in the browser with the built-in decompression API, reads the first sheet and its shared strings, uses the cell styles to tell dates from plain numbers, and then treats the rows exactly like a CSV. Files saved by older Mac Excel or Numbers count dates from 1904; the reader checks the workbook setting and shifts those dates back so they land on the right day.</li>
    <li><strong>Getting the sign right.</strong> "Money in" is positive everywhere inside the tool. Credit card exports often list charges as positive, so if most amounts are positive and the payment rows are negative, the file is flipped. That guess is skipped for files with a running balance, a debit/credit type column or processor fees, which are never card exports. In a file with euro-style amounts (<code>-12,50</code>) the decimal comma is decided once for the whole file, so <code>1.500</code> reads as 1,500. Every guess can be changed per file, and the tool remembers the settings for that bank's file layout, so next month's download comes in right the first time.</li>
    <li><strong>Sorting.</strong> In order: a category picked by hand, then your rules top to bottom, then the category or account column in the file, then the built-in rules. Built-in rules only match at the start of a word, so "aws" doesn't catch "Lawson".</li>
    <li><strong>Reporting.</strong> Each category belongs to a group (income, cost of sales, operating expense, other, investing, financing or transfer). The report adds each group up by month on a cash basis; transfers are left out; the cash flow adds investing and financing back so the ending balance can be checked against the bank statement.</li>
  </ol>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
  <ul>
    <li><strong>A full made-up year.</strong> The sample is a fictional coffee roaster with a checking account (around 400 transactions) and a credit card (around 250), generated with a fixed seed. The test suite imports both and checks that the report's ending balance equals the bank file's own running-balance column to the cent, that every card payment pairs with its checking-side twin, and that the profit and loss identity holds.</li>
    <li><strong>Two routes, one answer.</strong> The same year is also written as a QuickBooks <em>Transaction Detail by Account</em> export. Read through the QuickBooks path, it gives the same net income, financing and change in cash as the bank files.</li>
    <li><strong>Real download layouts.</strong> Small made-up files in the column layouts of six common bank and card downloads (one signed amount, separate debit and credit columns, card exports where charges are positive, a summary block above the header row, and a file with no header at all) each read back with the right dates and signs.</li>
    <li><strong>Edge cases.</strong> Unit tests cover quoted CSV fields, separators, the common date formats, including invalid dates like February 30, bracketed and trailing-minus amounts, decimal commas, debit/credit columns, card sign detection, headerless files, duplicate files, rule order, OFX 1.x and 2.x statements, QIF registers, PayPal, Stripe and Square files with fees split out (including a PayPal running balance that moves by the net), Excel files, typographic minus signs, the running-balance check (a dropped row is found between the right two dates), recurring charges, quarter and year columns that add back to the months, and spreadsheet formula injection in exported CSVs. Fuzz tests also feed the parsers, the Excel reader and the balance check hundreds of random files to check nothing crashes or produces a non-number. Click-through tests also load the app in a simulated browser (jsdom), go through every tab with the sample data, check that every form control has a label, and try an import, an undo and an Excel export. Run them all with <code>npm install jsdom</code> and <code>node --test "projects/bookkeeping-report/_tests/*.test.js"</code>; without jsdom the click-through tests skip themselves. Newer cases: amounts with DR or CR stuck to the number (<code>125.00DR</code>), old Mac files that end lines with a bare carriage return, built-in rule words matched at the start of a word so "rent" doesn't fire on "current", and today's date read from the local clock so evening imports aren't flagged a day early. Latest: sales tax split out of processor sales (and taken back off when a sale is refunded), QuickBooks General Ledger rows listed under two accounts counted once, bank .xls downloads that are really HTML or tab text, day/month order when no date settles it, Swiss whole amounts like <code>125.-</code>, budgeting-app files that hold several accounts, and built-in rules that keep their ids when new ones are added.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Tech</strong></summary>
  <div>
  <ul>
    <li>Plain JavaScript, HTML and CSS with no libraries and no build step, so it loads fast and works offline once opened.</li>
    <li>Charts are drawn as SVG by a small charting module written for this tool, with tooltips and light and dark themes.</li>
    <li>Excel files are written in the browser by a small .xlsx writer (a store-only ZIP plus the SpreadsheetML parts), checked by opening the output with openpyxl in the tests.</li>
    <li>The import and report logic sits in its own module with no page code in it, so the same code runs in the browser and in Node's built-in test runner.</li>
    <li>Built with Claude Code. <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/bookkeeping-report">Source on GitHub</a>.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>It reports on a cash basis from what's in the files. It doesn't track invoices that haven't been paid, inventory on hand or depreciation.</li>
    <li>Not tax or accounting advice. The categories are a starting point for an owner's own records and for a conversation with an accountant.</li>
    <li>PDF statements aren't read here. The <a href="/projects/statement-converter/">Statement Converter</a> reads them, checks them against the statement's balance and passes them to this tool in one click.</li>
  </ul>
  </div>
</details>
