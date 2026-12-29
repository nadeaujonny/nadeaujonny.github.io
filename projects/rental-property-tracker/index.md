---
layout: default
title: Rental Property Tracker – Rent Roll, Cash Flow per Unit and Year-End Summary
description: "A browser tool for small landlords: track rent, expenses and cash flow per unit and property, see occupancy and unpaid rent month by month, and get a year-end summary grouped under Schedule E line names. Data stays on the device."
image: /projects/rental-property-tracker/screenshot.jpg
stack:
  - JavaScript
  - HTML/CSS
  - SVG charts
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Rental Property Tracker – Rent Roll, Cash Flow per Unit and Year-End Summary</h1>

<blockquote>
  <p>A landlord with a duplex or a few small buildings usually keeps a spreadsheet that answers "did everyone pay?" and very little else. This tool keeps the same entries, rent in and bills out, and turns them into the answers a small landlord actually needs: which units are behind, how full the buildings were, what each unit really earns after the mortgage, and a year-end summary laid out the way the tax form asks for it.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/rental-property-tracker/app/'>Open Rental Property Tracker</a> · or <a href='/projects/rental-property-tracker/app/#sample'>start with a sample duplex and fourplex</a> · works on phone and PC, no sign-up" %}
{% include project-callout.html label="Private" text="Everything stays in your browser on your device. Nothing is uploaded; a backup file you download is the only copy outside the browser." %}
</div>

<div>
<img src="/projects/rental-property-tracker/screenshot.jpg" alt="The dashboard with a made-up duplex and fourplex: income, NOI, cash flow, occupancy and rent collected, unpaid-rent and late fee alerts, monthly cash flow by property and where the rent went" width="1230" height="670" loading="lazy" style="width:100%;height:auto;border-radius:8px;margin:0 0 1em;display:block">
<img src="/projects/rental-property-tracker/screenshot-rent-roll.jpg" alt="The rent roll: each unit with tenant, rent, lease end, occupancy, rent due and collected, and a month-by-month grid of paid, partly paid, unpaid and vacant months" width="1230" height="582" loading="lazy" style="width:100%;height:auto;border-radius:8px;margin:0 0 1em;display:block">
<img src="/projects/rental-property-tracker/screenshot-phone.jpg" alt="The properties and leases tab on a phone, with buttons wrapping onto two lines and each unit listed with its leases" width="500" height="900" loading="lazy" style="width:100%;max-width:300px;height:auto;border-radius:8px;margin:0 0 1em;display:block">
<p><small>Sample data, all made up. Screenshots from the live tool, on a laptop and on a phone.</small></p>
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Properties, units and leases.</strong> Each lease has a tenant label, dates, rent and deposit. Expected rent comes from the leases and is prorated by day when someone moves in or out mid-month.</li>
    <li><strong>Rent roll at a glance.</strong> A chart of rent due against rent collected each month, and a grid of every unit by month that shows paid, partly paid, unpaid and vacant months. Tap an unpaid month to record the payment. Unpaid rent and leases ending in the next 60 days show up on the dashboard.</li>
    <li><strong>Fast entry.</strong> Add rent and bills one at a time, record a whole month of rent for every leased unit in one step, repeat a bill every month, split a mortgage payment into interest, principal and escrow, generate a year of mortgage entries from the loan terms (fixed-rate amortization, checked against the standard payment formula), or import a bank download (CSV, Excel .xlsx, OFX, QFX, QBO or QIF, plus the HTML or tab-text .xls files some banks send): categories are guessed from the description, rent deposits are matched to units by tenant name or exact rent amount (in any of your properties, for a bank account shared between them), and anything that looks already recorded (same date and amount) is left unticked, so importing the same file twice doesn't double count. Mortgage payments are left unticked with a note to record them with the split tool, so principal and escrow aren't counted as interest.</li>
    <li><strong>Cash flow per unit and per property.</strong> Income, operating expenses, NOI, mortgage payments, improvements and cash flow, month by month. Costs for the whole building (insurance, taxes, the mortgage) are shared across units by rent or evenly, so each unit gets a real bottom line.</li>
    <li><strong>Unit detail.</strong> Tap a unit for its month-by-month rent due and paid, its own expenses, its share of building costs and the mortgage, its cash flow and its lease history. Each lease has a tenant ledger: rent charged (prorated for partial months), payments, late fees, a running balance and the deposit held, with a CSV download for a disagreement about what was paid. At move-out it builds a printable statement: deposit held, less unpaid rent and the deductions you list, and the refund or amount still owed.</li>
    <li><strong>Occupancy and collection.</strong> Occupancy is counted in leased unit-days, so a 45-day vacancy shows up as exactly that, along with the rent it cost at the unit's market rent. Collection rate compares rent recorded with rent due. Months that haven't started yet don't count as due, so the current year reads correctly in March, and income and NOI are compared with the same months of the year before when there are entries for it.</li>
    <li><strong>Cap rate and cash-on-cash.</strong> If you enter a property's value and the cash you put in, the dashboard adds cap rate (NOI over value) and cash-on-cash return (cash flow over cash invested) for each property and the portfolio. Both stay blank until you enter the numbers. Add the loan balance too and each property shows its equity and loan-to-value.</li>
    <li><strong>Year by year.</strong> Once there are two years of entries, the dashboard lists income, NOI, mortgage, improvements, cash flow and occupancy for each year side by side.</li>
    <li><strong>Next 12 months.</strong> An estimate built from the leases on file and the average cost of the last 12 months of entries: rent if only the signed leases hold, rent if every lease running today renews at its rent, and the cash flow range between them, with the leases that end with nothing signed after.</li>
    <li><strong>Year-end summary.</strong> Totals per property under the Schedule E line names (rents received, advertising, cleaning and maintenance, insurance, mortgage interest, repairs, taxes, utilities, depreciation and so on), plus what isn't on those lines but matters at tax time: principal paid, capital improvements and deposits. Print it, or export it as CSV or as an Excel workbook with the summary, each unit, rent paid by unit and month, the 12-month estimate and every entry on its own sheet.</li>
    <li><strong>Property statements.</strong> Pick a property and a month or quarter for a printable statement: rent due and paid by unit, every income and expense entry, mortgage and improvements, and the cash left for the owner. It's the report a property manager sends an owner each month.</li>
    <li><strong>Empty units.</strong> The dashboard notes any unit with no lease running today: how many days it has been empty, and whether the next lease is signed.</li>
    <li><strong>Lease renewals.</strong> Leases ending in the next 90 days get a Renew button that sets up the next lease with a percentage or fixed rent increase. <em>Lease dates to calendar</em> downloads an .ics file with every upcoming lease end and a reminder 60 days before it, for Google Calendar, Outlook or Apple Calendar. The rent roll also notes any unit leased more than 3% under the market rent you set, and what that gap adds up to over a year.</li>
    <li><strong>Late fees.</strong> If a lease has a late fee and grace days, the dashboard notes each month where rent wasn't fully recorded by the deadline and no late fee was entered, with a link to record the fee once the tenant pays it. Each rent payment counts toward the oldest month still owed, so a late payment for one month doesn't also make the next month look paid.</li>
    <li><strong>Turnover cost.</strong> For each move-out the rent roll shows how many days the unit sat empty, the rent that cost, and the cleaning, repairs and ads around the change of tenant, so the real price of a turnover is one number.</li>
    <li><strong>Rent receipts.</strong> Any rent, fee or deposit entry for a unit prints as a one-page receipt with the tenant, amount, month, unit, a receipt number and a signature line, for tenants who pay in cash or ask for proof. Rent and a deposit paid at signing, a few days before the lease starts, go on the new tenant's receipt and ledger.</li>
    <li><strong>Rent roll import.</strong> Set up many units at once from a rent roll CSV or Excel file (property, unit, tenant, lease dates, rent, deposit), the kind most property managers can export; importing again later only adds new leases.</li>
    <li><strong>Deposits on hand.</strong> The rent roll totals the security deposits on the leases running now, as a reminder that it's tenants' money to give back or account for at move-out, not income.</li>
    <li><strong>Backups and exports.</strong> Amounts can be shown in dollars, euros, pounds or another common currency. Undo (or Ctrl+Z) takes back the last change. Download a backup file and restore it on another device; export entries as CSV and import them back.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
  <ol>
    <li><strong>Every entry has a category, and every category has a kind:</strong> income, expense, loan principal, capital improvement or security deposit. Amounts are always entered as positive numbers; the kind decides whether money came in or went out, so there are no sign mistakes.</li>
    <li><strong>Expected rent</strong> for a unit in a month is each lease's rent times the share of the month it covers. A month is "paid" when rent entries for that unit cover what was due, "partly paid" when some came in, and "vacant" when no lease covers it.</li>
    <li><strong>NOI</strong> is income minus operating expenses, leaving out mortgage interest, depreciation, principal and improvements. <strong>Cash flow</strong> takes off the whole mortgage payment and improvements but ignores depreciation, which costs no cash. Security deposits are kept out of both because they belong to the tenant.</li>
    <li><strong>Escrow:</strong> money paid into the lender's escrow account counts as cash out but not as an expense; when the lender pays the tax or insurance bill from it, that bill is an expense on the year-end summary but isn't counted as cash a second time.</li>
    <li><strong>Sharing building costs:</strong> entries for the whole property are spread across its units in proportion to each unit's rent due that year (or evenly, or not at all), and the unit totals add back up to the property total. A unit that sits empty all period shares by its market rent for the same months, so it isn't let off lightly.</li>
  </ol>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
  <ul>
    <li><strong>A made-up year</strong> for a duplex and a fourplex, with a tenant who moves out in June and a new one who moves in on August 15, a late payment with a fee, a partial payment caught up the next month, an unpaid December, a new roof, deposits returned and taken, and monthly mortgage, utilities and management fees.</li>
    <li>The tests check that the vacancy comes out at exactly 45 days, that the October and December statuses and the $1,650 still owed are right, that each property's cash flow equals the sum of its entries, that unit cash flows add back up to the property under both sharing methods, that the Schedule E grouping matches the totals and NOI leaves out interest and depreciation, that day-prorated rent is right for mid-month moves, that overlapping leases are flagged, that an exported CSV imports back to the same entries, that a $300,000 loan at 6% over 30 years gives the textbook $1,798.65 payment and $1,500.00 first-month interest, and that escrow is counted once.</li>
    <li>Newer tests cover the tenant ledger (a mid-January move-in charged $850 of a $1,550 rent, a March shortfall carried as a $550 balance), late fee notices that respect the due day, grace days and fees already recorded, rent not counted as due for months that haven't started, the move-out statement's math, turnover cost matching the dashboard's vacancy loss, the lease calendar file's format, and OFX, QIF and Excel bank files. Latest: rent rolls exported from property software (property heading rows, title rows above the header, vacant and total rows), mortgage payments left for the split tool, rent from a tenant of another property matched to that property when one bank account serves several, and bank .xls downloads that are really tab text.</li>
    <li>Fuzz tests feed the importers, ledgers, late fee check and calendar hundreds of random files and leases to check nothing crashes and every total stays a real number. Click-through tests also load the app in a simulated browser (jsdom), go through every tab with the sample data, check that every form control has a label, and try an import, an undo and an Excel export. Run them all with <code>npm install jsdom</code> and <code>node --test "projects/rental-property-tracker/_tests/*.test.js"</code>; without jsdom the click-through tests skip themselves.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Tech</strong></summary>
  <div>
  <ul>
    <li>Plain JavaScript, HTML and CSS with no libraries and no build step. Charts are SVG, drawn by a small charting module shared with the <a href="/projects/bookkeeping-report/">Bookkeeping Report</a> tool.</li>
    <li>The rent roll, allocation and year-end logic sits in its own module with no page code, so the same code runs in the browser and in Node's built-in test runner.</li>
    <li>Data is kept in the browser's local storage; backups are plain JSON and are checked field by field when restored.</li>
    <li>Built with Claude Code. <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/rental-property-tracker">Source on GitHub</a>.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>Not tax or legal advice. The year-end summary groups your own entries under the form's line names; it doesn't work out depreciation, fair rental days or personal use, or decide what's deductible.</li>
    <li>Cash basis only: rent counts when it's received.</li>
    <li>Data lives in one browser. Use Back up to move it or keep a copy.</li>
  </ul>
  </div>
</details>
