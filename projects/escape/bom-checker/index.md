---
layout: default
title: "BOM Checker (Escape Communications)"
description: "A Windows tool that checks bill-of-materials exports from a schematic tool and returns an annotated copy with every defect flagged."
stack:
  - Python
  - openpyxl
  - pandas
  - tkinter
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>BOM Checker</h1>

<blockquote>
  <p>Engineers export a BOM from the schematic tool before it goes to purchasing or production. This tool checks it and returns an annotated copy with every problem flagged. It reports problems; it never edits the BOM.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>A wrong quantity or a mismatched reference designator on a BOM turns into a wrong build or a wrong purchase.</p>
  <p>Checking by eye across thousands of rows misses things.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>12 defect checks plus 4 notes-only checks: duplicate part numbers, missing fields, quantity vs reference-designator count, designator integrity, and parametric checks.</li>
    <li>An offline manufacturer part-number decoder (12 rules) that compares a part's decoded value, tolerance and package against what the BOM says.</li>
    <li>Preserves the original workbook exactly and only adds flags.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Ran on 8 real boards (2,332 rows).</li>
    <li>9 of the 10 spec mismatches it raised were confirmed real against manufacturer datasheets.</li>
    <li>436 tests; 71 logged design decisions; v1 kept beside v2 for rollback.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Project Facts</strong></summary>
  <div>
  <table>
    <tbody>
      <tr><th scope="row">Employer</th><td>Escape Communications (Torrance, CA), as Data Analyst &amp; Application Developer</td></tr>
      <tr><th scope="row">My role</th><td>Sole developer. I scoped it with the requester, planned it in Claude, wrote the work orders, had Claude Code build each one, and reviewed and verified every result myself.</td></tr>
      <tr><th scope="row">Users</th><td>Hardware engineers who author BOMs</td></tr>
      <tr><th scope="row">Timeline</th><td>Jul 24 – Aug 4, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Shipped (v2)</td></tr>
    </tbody>
  </table>
  </div>
</details>
