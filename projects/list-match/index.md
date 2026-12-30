---
layout: default
title: "List Match – Compare Two Spreadsheets"
description: "A free browser tool that compares two lists, such as bank deposits and recorded payments or a stock count and a website, and shows what is missing, what does not agree, and several rows that add up to one."
stack:
  - JavaScript
  - Record matching
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>List Match – What’s in One List but Not the Other?</h1>

<blockquote>
  <p>Half of office work is comparing two lists: the bank against the books, the shelf against the website, last year’s customers against this year’s. A lookup formula handles the easy half. This tool also handles typos, dates a few days apart, and one deposit that covers three checks.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="Try <a href='/projects/list-match/app/?sample=bank'>bank and books</a>, try <a href='/projects/list-match/app/?sample=stock'>stock count and website</a>, or <a href='/projects/list-match/app/'>use your own files</a> · nothing is uploaded" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/list-match/app/?sample=bank"><img src="/projects/list-match/screenshot-overview.jpg" alt="Bank deposits compared with recorded payments: 40 matched, three missing on each side, and one pair that looks the same but is $90 apart" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/list-match/app/?sample=stock"><img src="/projects/list-match/screenshot-different.jpg" alt="A stock count compared with a website, with the quantities and prices that disagree highlighted" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>VLOOKUP needs an exact match. Real lists have “INV-0042” in one and “inv 42” in the other, a bank that posts two days later, and a customer spelled two ways. So people sort both lists, put them side by side and check by eye, and the mistakes that matter are the easiest to skim past.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Works out how to match.</strong> It looks at what is in the columns, not only their names, and picks an ID, amount and date, or names. You can change it.</li>
    <li><strong>Matches by ID</strong> through capitals, spaces, dashes and leading zeros, then highlights every cell that disagrees.</li>
    <li><strong>Matches money</strong> by amount within a few days, using the description to choose between equal amounts, and finds up to four rows that add up to one.</li>
    <li><strong>Matches names</strong> through typos, accents, word order, and Inc or LLC.</li>
    <li><strong>Points out near misses:</strong> same customer, same week, $90 apart.</li>
    <li><strong>Leaves you in charge.</strong> Undo any match, or tick rows on each side and join them. The Excel file keeps your changes.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it works</strong></summary>
  <div>
<ul>
    <li>For money, every possible pair within the date limit is scored on shared words and days apart, and the best are taken first.</li>
    <li>Rows that add up to one are only joined when exactly one combination works. If two different groups would fit, it leaves them for you.</li>
    <li>Names are compared word by word with an edit distance that treats two swapped letters as one mistake.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>13 automated tests</strong>, including 60 pairs of random lists to prove that no row is ever lost or used twice, and 10,000 rows on each side to keep it quick.</li>
    <li><strong>Planted problems.</strong> The bank sample hides two payments that never arrived, one paid $90 short, one deposit covering three payments and another covering two, and two deposits nobody recorded. The tool finds all of them and nothing else.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<p>Matching by amount or name is a good guess, not a certainty. Each match shows why it was made so it can be checked.</p>
  </div>
</details>

<details>
  <summary><strong>How it’s built</strong></summary>
  <div>
<ul>
    <li><strong>No server and no framework.</strong> Plain JavaScript modules. The logic sits in <code>core.js</code> with no page code, so the tests run the same file the browser does.</li>
    <li><strong>A small shared kit</strong> reads CSV and Excel files, handles dates and money, and writes real .xlsx workbooks with formulas, with no spreadsheet library.</li>
    <li><strong>Checked for accessibility</strong> with axe-core in light and dark mode, and usable on a phone. It opens offline after the first visit.</li>
    <li><strong>The matching engine has no page code and no libraries.</strong></li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/list-match">projects/list-match</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
