---
layout: default
title: Payables Audit – Double Payments, Split Purchases and an Audit Sample
description: "A browser tool for accounts payable and audit: finds possible double payments, split purchases, amounts just under the approval limit and odd patterns in a payments ledger, then pulls a dollar-weighted audit sample. Checked against Python and SciPy."
stack:
  - JavaScript
  - Python
  - SciPy
  - pandas
  - Audit sampling
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Payables Audit – Double Payments, Split Purchases and an Audit Sample</h1>

<blockquote>
  <p>I planted 34 double payments in a made-up year of 3,565 payments. The tool found 31 of them, worth $120,474, and flagged no pair that wasn't planted. The three it missed were re-billed weeks later under a new invoice number. A ledger alone can't show those, and the page says so.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/payables-audit/app/'>Open Payables Audit</a> · runs in your browser with a made-up year of payments, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/payables-audit/assets/findings.jpg" alt="Findings screen: 3,565 payments, 120,474 dollars of possible double payments in 29 groups, 19 possible split purchases, 47 payments just under the approval limit against 29 just over" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/payables-audit/assets/double.jpg" alt="Double payments screen: groups of invoices paid twice, labeled same invoice number, number keyed differently or under two vendors, each with a review status and a note" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/payables-audit/assets/limit.jpg" alt="Approval limit screen: a chart of payments by amount with a pile-up just under the 5,000 dollar limit, one person with 15 percent of their payments there against 2.9 percent for everyone else, and split purchases with their warning signs" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/payables-audit/assets/sample.jpg" alt="Audit sample screen: 147 payments to check, one pick every 50,071 dollars, and the likely and upper overstatement after two errors are entered" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Double payments:</strong> matches invoices the way a person would. INV-000123, inv 123 and INV-O123 are the same number. "Acme Supply" and "ACME SUPPLY INC." are the same vendor. It also catches a number that is one slip away (4417 and 4471, or 1001 and 1001A) and the same invoice paid under two vendor records.</li>
    <li><strong>What it leaves alone:</strong> rent and other fixed charges repeat every month at the same amount, and the tool does not call them duplicates. If a credit for the same amount already exists, the group is marked as caught.</li>
    <li><strong>Split purchases:</strong> invoices from one vendor within 3 days, each under the approval limit, adding up to more than it. Busy vendors produce these by chance, so each group shows its warning signs: same day, invoice numbers in a row, entered by one person, no PO.</li>
    <li><strong>Just under the limit:</strong> counts payments in the 5% under the limit against the 5% over, and tests whether one person has more than their share. In the sample one person has 15% of their payments there. Everyone else has 2.9%.</li>
    <li><strong>Patterns:</strong> leading digits (Benford's law), round thousands by vendor, weekend dates by person, and payments far above what a vendor usually bills.</li>
    <li><strong>Audit sample:</strong> picks payments so every dollar has the same chance, sized from the confidence you want and the misstatement you could accept. Type the correct amount for any payment that is wrong and it gives the likely overstatement and the upper limit.</li>
    <li><strong>Review:</strong> mark each group cleared or follow up, add a note, and download the findings as a spreadsheet. Work can be saved to a file and opened again later.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>What it found, and what it didn't</strong></summary>
  <div>
  <p>The sample year is made up, with known problems planted in it, so the results can be scored.</p>
  <ul>
    <li><strong>Double payments:</strong> 31 of 34 found, none flagged that wasn't planted. That includes 12 where the number was keyed differently and 5 paid under a second vendor record.</li>
    <li><strong>Split purchases:</strong> all 8 planted ones are among the 19 groups with three or more warning signs. The other 11 are ordinary invoices. The full list has 162 groups, which is why the signs matter.</li>
    <li><strong>Decimal slips:</strong> 3 of 6 found. The other three were at vendors whose invoices vary so much that ten times the usual amount is not unusual.</li>
    <li><strong>Benford's law:</strong> three spikes, and all three were fixed charges: a weekly $450 cleaning bill, a weekly $186.50 uniform service and $8,400 rent. It did not pick up the person keying amounts just under the limit. The direct test did.</li>
    <li><strong>One false alarm on round amounts:</strong> a software vendor that bills a flat $2,000 a month. A reviewer clears that in a minute, and the tool gives them the place to write why.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>A second build in Python:</strong> every test was written again with pandas and SciPy. On 40 random ledgers (5,242 rows) built so that coincidences are common, the two agree on all 208 duplicate groups, 418 split groups, every chance figure, and all 924 sample picks.</li>
    <li><strong>The statistics:</strong> the binomial, chi-square and Poisson figures are computed in the browser and match SciPy to five digits or better.</li>
    <li><strong>Audit sample:</strong> monetary unit sampling with a fixed interval and a random start. The upper limit is the Stringer bound. Sample size, picks, projected error and upper limit all match the Python build.</li>
    <li><strong>7 tests</strong>, including one that scores the tool against the planted problems, so the counts on this page can't drift from the code.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/payables-audit">Code and tests on GitHub</a>. Built with Claude. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>Planted problems in made-up data show the tests do what they were built to do. They do not show how often a flag is right on a real ledger. That depends on the company.</li>
    <li>Every finding is a reason to pull the paperwork. None is proof of an error or of fraud.</li>
    <li>A second payment with a new invoice number more than 14 days later is not caught. Neither is a duplicate of an amount the vendor bills three or more times, unless the invoice numbers nearly match.</li>
    <li>The split purchase signs depend on the ledger having entered_by and PO columns. Without them there are only two signs to go on.</li>
    <li>The audit sample measures overstatement only, and its sample size uses the standard published factors. A firm's own sampling policy comes first.</li>
    <li>It reads one file. It does not match payments to purchase orders or receipts. My <a href="/projects/three-way-match/">Three-Way Match</a> project does that in SQL.</li>
  </ul>
  </div>
</details>
