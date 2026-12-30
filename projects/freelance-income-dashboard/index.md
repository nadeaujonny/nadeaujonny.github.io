---
layout: default
title: Freelance Ledger – Income Dashboard for Freelancers and Tutors
description: "Freelance Ledger: a free browser dashboard for freelancers and tutors. Log hours, invoices, payments and expenses, and see income by client and month, unpaid invoices, your real hourly rate and a tax set-aside estimate. Data stays on the user's device."
stack:
  - JavaScript
  - SVG charts
  - Node test runner
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Freelance Ledger – Income Dashboard for Freelancers and Tutors</h1>

<blockquote>
  <p>One place for the hours you work, the invoices you send and the money that comes in. It shows what you really earn per hour after platform fees and unpaid admin time, who still owes you and for how long, which client your income leans on, and how much to put aside for taxes.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/freelance-income-dashboard/app/'>Open Freelance Ledger</a> · runs in your browser with a year of sample data, nothing to install, no sign-up" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/freelance-income-dashboard/assets/dashboard.jpg" alt="Freelance Ledger dashboard with sample data: income after fees, hours, real hourly rate, unpaid invoices, income by month and by client" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/freelance-income-dashboard/assets/invoices.jpg" alt="Invoices tab with sample data: a monthly retainer ready to invoice, unbilled time by client with one-click invoices, and the invoice list with paid, open and overdue statuses" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
  <p>Freelancers and private tutors usually have income coming from several places at once: families who pay by Zelle, a business that pays invoices a month late, a tutoring platform that pays weekly and keeps a quarter of every session. Each source has its own app or none, so simple questions are hard to answer. What did I actually make per hour this year? Who owes me money? How much of this should I not spend because of taxes? Most people end up with a spreadsheet they stop updating in March.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Dashboard:</strong> income after fees, hours, real hourly rate, unpaid and overdue invoices, time not invoiced yet and a tax set-aside, for this month, quarter, year, the last 12 months or all time. A line under the cards projects the year's income at the current pace and compares it with your goal. Charts show income and hours by month, income by client and hours per week against a goal. Income is compared with the same dates last year when there is data for them. It also guesses how much of the unpaid money should arrive in the next 30 and 60 days, from how fast each client has paid before. Time that has gone more than a month without an invoice is flagged.</li>
    <li><strong>Real hourly rate:</strong> money received after fees divided by every hour logged, including unbilled admin time, overall and per client. A warning appears when one client is half or more of your income.</li>
    <li><strong>Time:</strong> a start/stop timer for live sessions that keeps running if the page is closed and can round up to 6 or 15 minutes, plus quick entry that understands <code>1.5</code>, <code>1:30</code> or <code>90m</code>, billable or not, with a per-entry rate or the client's default. A week view lays the hours out client by day and prints as a timesheet. A "Copy last week" button fills a regular weekly schedule in one tap, skipping sessions already logged. Entries can carry a project name, and invoices can list one line per entry, per rate or per project. A heat map shows hours by day over the last six months. The list can be searched by note, project or client. Any entry can be copied to today in one tap. Raising a client's rate applies from then on: time already logged keeps the rate it was logged at, unless you choose to bill open time at the new rate.</li>
    <li><strong>Invoices:</strong> turn a client's unbilled hours into an invoice in one click, edit items, discount and sales tax, print or save as PDF, and record full or part payments. Each client also gets a printable statement with a running balance, and each invoice has a short cover note ready to paste into your email. Status (open, part paid, overdue, paid) and an aging view (1–30, 31–60, 61–90, 90+ days late) come from the payments, so they can't drift out of date. It also shows how many days clients take to pay on average. The invoice list can be searched by number, client or line item. Tick entries in the time list to invoice just those. Each entry can be billed in steps such as 15 minutes, rounded up. For monthly billing, one click invoices everything through the end of last month and leaves this month's time for later.</li>
    <li><strong>Session logs:</strong> print or download a dated list of one client's sessions with your notes and no amounts, to send a parent or client. Prepaid clients see the hours left on their package.</li>
    <li><strong>Prepaid packages:</strong> for students who buy hours up front, record the package as a payment with the hours it buys. Sessions draw the balance down, the dashboard shows hours left, and when a package is nearly used up there's a renewal note ready to copy.</li>
    <li><strong>Monthly retainers:</strong> give a client a fixed monthly fee (website upkeep, a tutoring package) and each month the Invoices tab offers the invoice in one click, catching up on any month that was missed.</li>
    <li><strong>What should I charge?</strong> A rate planner works back from the money you want to keep each year, through tax set-aside, expenses, platform fees, weeks off and realistic billable hours, to the hourly rate you need, next to what you've actually been billing. It also shows what a rate rise of any size would add in a year at your recent hours.</li>
    <li><strong>Late payments:</strong> overdue invoices get a polite reminder message you can copy into your own email or text app. Nothing is sent from the page. If your terms allow it, one tap adds a late fee, as a percentage of the balance, to the invoice. The Clients tab shows how many days each client usually takes to pay.</li>
    <li><strong>Expenses and mileage:</strong> log expenses by category or import them from a bank CSV, and log trips in miles, with the IRS rate filled in from the date of the trip (it changed partway through 2026) or a rate of your own, so driving to students' homes is counted. Mark a subscription as monthly and the months you have not logged yet come up ready to add.</li>
    <li><strong>Platform work:</strong> clients paid through a platform are marked as such, so their hours count toward your real rate without showing up as unbilled.</li>
    <li><strong>Tax set-aside:</strong> a flat share of profit, or a rough US self-employed estimate (self-employment tax plus your chosen income and state rates), split into the four estimated-payment windows with their usual due dates, and a log of money already saved or paid. A printable year summary (income, fees, expenses by category, profit, income by client) gives whoever does your taxes the totals; in US mode each expense category also notes the Schedule C line it usually goes on, as a starting point for the preparer. It is labeled throughout as a savings guide, not tax advice.</li>
    <li><strong>Imports:</strong> time from Toggl Track, Clockify or Harvest exports, payments from PayPal or Stripe activity exports, and expenses from a bank CSV. Columns are matched automatically and can be changed, refunds and payouts are skipped, and rows that are already there are not added twice. You can also paste rows copied from a spreadsheet instead of choosing a file. A client list with rates can come in from a spreadsheet too. Refunds in a bank file are left out of expenses, and importing the same file twice adds nothing.</li>
    <li><strong>Your data stays on your device:</strong> everything is saved in the browser. Undo (or Ctrl+Z) takes back the last 30 changes and / jumps to the search box. Backup and restore work as a file, and every table exports as CSV, plus a per-client summary. It also works offline once opened, and can be added to a phone's home screen like an app. The data tab shows how much of the browser's storage it is using.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
  <ul>
    <li><strong>Cash basis:</strong> income counts on the day it is received, and fees are taken off before any rate is worked out. Invoices are amounts owed, not income, until a payment is recorded against them.</li>
    <li><strong>Invoice status</strong> is never stored; it is worked out from the invoice total, the payments linked to it and today's date every time the page draws.</li>
    <li><strong>Dates in imports:</strong> it reads ISO dates, US and European slash dates (deciding which from the values in the file, such as a 25 in the first position), and written dates like "Mar 7, 2026". Money in either <code>1,234.56</code> or <code>1.234,56</code> form is read correctly, and amounts in brackets count as negative.</li>
    <li><strong>US estimate:</strong> self-employment tax is 15.3% of 92.35% of profit; income tax is your chosen rate on profit less half of that; state tax is your chosen rate on profit. The Social Security part stops at the year's wage limit. It leaves out deductions and credits on purpose, so it tends to err on the high side.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it's built</strong></summary>
  <div>
  <ul>
    <li><strong>Plain JavaScript modules</strong> with no framework, no build step and no server. The money logic (<code>core.js</code>) has no browser code in it, so it runs under Node's built-in test runner.</li>
    <li><strong>Offline:</strong> a small service worker keeps a copy of the app's files, fetching fresh ones whenever the network is there, and a web app manifest lets it be installed to a home screen.</li>
    <li><strong>Tests:</strong> 45 core tests and 39 screen tests cover date and duration parsing, European number formats, invoice totals with discount and tax, every invoice status, aging buckets, days to pay, invoicing from unbilled time, income and rate summaries, both tax modes, the estimated-tax windows, Toggl, Clockify and PayPal style imports, duplicate skipping, the rate planner, reminder wording, timer rounding, the year summary, client statements, the yearly pace, the weekly timesheet, monthly retainers, prepaid package balances, Schedule C hints, invoice cover notes, the value of a rate rise, and checks that the generated sample year is consistent on several different dates. A second suite (<code>dom.test.mjs</code>) loads the real page in a simulated browser and clicks through every screen and period: logging time, invoicing it, recording the payment, the timer, reminders, the rate planner, tax modes, a CSV import with duplicates, the week view, invoicing a retainer, buying a prepaid package, pressing Enter to save a dialog, and a hostile backup file that tries to inject markup. An axe-core accessibility scan of every tab and the main dialogs reports no problems, and the text colors meet the WCAG AA contrast ratio of 4.5 to 1 in both light and dark mode. A load test with about 16,000 time entries (2.4 MB of data) draws every screen in under a tenth of a second each in the simulated browser.</li>
    <li><strong>Sample data</strong> is generated from a fixed seed relative to today, so the demo always shows a current year with a late-paying client, a part payment and a platform that keeps a fee.</li>
    <li><strong>Built with Claude</strong> from a written spec.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/freelance-income-dashboard">Source code on GitHub</a></p>
  </div>
</details>
