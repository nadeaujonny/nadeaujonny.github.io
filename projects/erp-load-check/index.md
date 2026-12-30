---
layout: default
title: ERP Load Check – Data Migration Validator
description: "A browser tool for ERP data migrations: map legacy exports to load templates, clean values, hold rows that would load wrong, find duplicate vendors, and export load files whose counts and dollar totals reconcile to the old system."
stack:
  - JavaScript
  - Data validation
  - Fuzzy matching
  - Reconciliation
  - Node test runner
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>ERP Load Check – Data Migration Validator</h1>

<blockquote>
  <p>When a company moves to a new system, the old data has to come along: vendors, items, bills of material and open orders, with 20 years of odd codes and duplicates in them. This tool takes the legacy exports, cleans what can be cleaned, holds back what would load wrong, and proves that every row and every dollar is accounted for before anyone presses load.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/erp-load-check/app/'>Open ERP Load Check</a> · runs in your browser with a made-up legacy export of 571 rows, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/erp-load-check/assets/summary.jpg" alt="Summary screen: 541 of 571 rows ready to load, 30 held, 2 codes to map, 4 possible duplicate vendors and 673 values cleaned" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/erp-load-check/assets/duplicates.jpg" alt="Possible duplicate vendors side by side with name, address and email, why they match, and buttons to keep either one" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/erp-load-check/assets/held-rows.jpg" alt="Held rows with the row number, the problem in plain words and a box to type the right value" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/erp-load-check/assets/reconcile.jpg" alt="Reconciliation screen: row counts that add up and control totals for on-hand value and open purchase order value, legacy against load" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Mapping:</strong> legacy columns like VEND_NO or QTY_OH are matched to the new fields by name, and any match can be changed from a list.</li>
    <li><strong>Cleaning:</strong> five date formats, Excel date serials, "$1,234.50", a trailing minus sign, ZIP codes that lost their leading zero, and everyday spellings such as EACH or Net 30. Every change is listed with before and after.</li>
    <li><strong>Codes:</strong> a legacy code with no match, like NET 90 or BX, becomes one question. One answer fixes every row that uses it.</li>
    <li><strong>Held rows:</strong> missing values, bad dates, text over the field limit, repeated keys, parts that point to a vendor that doesn't exist, and bills of material that loop back on themselves. Type the right value and the row is checked again at once.</li>
    <li><strong>Chain reactions:</strong> if a vendor is held, its items and orders wait too, because they would fail on load. Fix the vendor and they clear by themselves.</li>
    <li><strong>Duplicate vendors:</strong> compared on name, address and email. Keeping one moves the other's items and open orders to it. A person makes every merge decision.</li>
    <li><strong>Reconcile:</strong> each legacy row ends up loaded, held, merged or left behind on purpose, and the counts must add up. On-hand value and open order value are compared with the legacy file, read before any cleaning.</li>
    <li><strong>Trial loads:</strong> loading a newer extract keeps the column mapping, code translations and vendor merges, so the second trial load starts where the first one ended. Reads CSV and Excel, and saves the whole job to one file.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know it works</strong></summary>
  <div>
  <ul>
    <li><strong>Planted defects:</strong> the sample export has 30 defects and 4 duplicate vendors placed by a script, with an answer key. The tool finds all of them and flags nothing else.</li>
    <li><strong>A case that hides:</strong> two parts differ only in upper and lower case. They look different in the old file and collide once case is cleaned. The check runs after cleaning, so it catches that.</li>
    <li><strong>Other tests:</strong> merge chains (A into B, B into C), fixing a cause to release the rows behind it, typed changes showing up as a control total difference, and number and date formats from older systems. 10 tests in all.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/erp-load-check">Source code on GitHub</a>. Built with Claude from a written spec.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>The planted defects are kinds I thought of, so a perfect score on them is a floor, not a promise about someone's real data. The templates cover four common files and are a generic layout, not one vendor's format. Slashed dates are read as month first. The sample data is made up.</p>
  </div>
</details>
