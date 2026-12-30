---
layout: default
title: "1099 Prep – Who Needs a 1099 and Whose W-9 Is Missing"
description: "A free browser tool for small businesses: load the year’s payments and see which contractors need a 1099-NEC or 1099-MISC under the 2026 $2,000 threshold, who still owes a W-9, and why everyone else is off the list."
stack:
  - JavaScript
  - Excel export
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>1099 Prep – Who Needs a Form, and Whose W-9 Is Missing</h1>

<blockquote>
  <p>Every January, small businesses work out which contractors get a 1099, usually from memory and a bank statement. For payments made in 2026 the main threshold went from $600 to $2,000, so last year’s list is wrong. This tool builds the new one from a payments export and gives the reason for every name on it.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/1099-prep/app/?sample'>Open it with a sample café</a> or <a href='/projects/1099-prep/app/'>start with your own</a> · nothing is uploaded, and tax IDs are never saved" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/1099-prep/app/?sample"><img src="/projects/1099-prep/screenshot-overview.jpg" alt="Counts of who is ready to file, who needs a W-9, who is close to the line and who needs no form, above two payments with no name to look up" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/1099-prep/app/?sample"><img src="/projects/1099-prep/screenshot-detail.jpg" alt="A contractor paid $3,190 across two spellings of his name, opened to show each payment and how it was made" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>The rule sounds simple and isn’t. Card and PayPal payments don’t count, because the processor reports them. Corporations are exempt, unless they are law firms or doctors. A contractor paid under two spellings can slip under the line twice. And a form can’t go out without a W-9, which is much easier to get before the work is paid for than in the last week of January.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Reads what you have:</strong> the QuickBooks “Transaction List by Vendor” report, Xero, a bank download, or any list with a date, a name and an amount. In QuickBooks files, bills are left out so the bill and its payment aren’t both counted.</li>
    <li><strong>Sorts everyone into lists:</strong> ready to file (with the form and box number), needs a W-9, close to the line, or no form needed, each with a one-sentence reason.</li>
    <li><strong>Takes out card and payment app payments</strong>, and any single payment can be counted or left out by hand.</li>
    <li><strong>Finds the gaps:</strong> checks with no payee, and names that look like the same person, with a button to combine them.</li>
    <li><strong>Writes the W-9 request</strong> for each person you still need one from. It asks them not to email their tax ID.</li>
    <li><strong>Excel workbook and filing list</strong>, with every payment behind the totals. Tax IDs show only the last four digits unless you choose otherwise.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>The rules it uses</strong></summary>
  <div>
<ul>
    <li>From the <a href="https://www.irs.gov/pub/irs-prior/i1099mec--2026.pdf">IRS instructions for Forms 1099-MISC and 1099-NEC</a>, 2026 revision: $2,000 for services, rent, medical and other income, $600 for gross proceeds paid to an attorney, $10 for royalties. Payments made in 2025 use $600.</li>
    <li>Corporations are exempt except for attorney’s fees, attorney proceeds and medical payments.</li>
    <li>Forms 1099-NEC for 2026 are due February 1, 2027, because January 31 is a Sunday.</li>
    <li>What a payment was for is guessed from its category and name, shown with a dashed outline, and yours to change.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>17 automated tests</strong> check amounts right at each threshold and a cent below, every exemption, both tax years, QuickBooks grouping, bank wording like “Zelle payment to”, refunds, merged names and tax ID formats.</li>
    <li><strong>The sample café</strong> has known answers: three people to file for, two W-9s to chase, one $160 short of the line, and a law firm that is a corporation but still needs a form. The test fails if the tool’s lists differ.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<ul>
    <li>It sorts records. It doesn’t file anything, and it isn’t tax advice.</li>
    <li>State filing rules aren’t covered, and payments to people outside the US are sent to a tax preparer instead of being decided here.</li>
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
    <li><strong>Tax IDs are held in memory only. The choices it remembers between visits never include them.</strong></li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/1099-prep">projects/1099-prep</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
