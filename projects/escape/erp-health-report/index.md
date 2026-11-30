---
layout: default
title: "ERP Health & Insight Report (Escape Communications)"
description: "A data-quality and operational audit of a 20-year-old Access ERP, delivered as a one-button Windows tool that writes a 10-sheet Excel report."
stack:
  - Python
  - SQL
  - pyodbc
  - Microsoft Access
  - openpyxl
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>ERP Health &amp; Insight Report</h1>

<blockquote>
  <p>The ERP had never been audited. This tool takes one input, a copy of the database, and produces one Excel workbook that describes the state of the data, the state of the operation, and things nobody previously had a way to see.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>About two decades of parts, purchasing, production, quality, service and sales records, with no foreign keys and no enforced integrity.</p>
  <p>Nobody knew which numbers in the system could be trusted.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>76 checks in 11 domains: parts and BOM structure, inventory, purchasing, cost, production, quality, service, change control, sales, traceability and cross-system links.</li>
    <li>Summarizes about 89,000 rows from 65 tables into a 10-sheet workbook.</li>
    <li>A one-window GUI with no options to get wrong: pick the copy, pick where to save, run.</li>
    <li>Refused to publish metrics the data couldn't support: when a field was almost never filled in, the report says so instead of computing a misleading rate.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Every figure verified with an independent cell-by-cell comparison (about 109,000 cells).</li>
    <li>Found that one long-quoted purchasing metric came from a definition error, and documented the correct definition.</li>
    <li>1,179 tests collected; 128 logged decisions; a review agenda of open questions for engineering leadership.</li>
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
      <tr><th scope="row">Users</th><td>Engineering leadership, hardware engineering, service, purchasing</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug 25 – Sep 8, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Built and acceptance-tested; leadership review pending</td></tr>
    </tbody>
  </table>
  </div>
</details>
