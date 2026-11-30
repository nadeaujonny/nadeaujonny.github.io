---
layout: default
title: "ISO 9001 Management Review Data Capture (Escape Communications)"
description: "A read-only Windows tool that generates the six ISO 9001 clause 9.1 monitoring workbooks from an ERP database for the annual management review."
stack:
  - Python
  - SQL
  - pyodbc
  - openpyxl
  - tkinter
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>ISO 9001 Management Review Data Capture</h1>

<blockquote>
  <p>Each year the company's ISO 9001 management review is fed by six workbooks (on-time delivery, supplier evaluation, customer returns, yields, cost of goods sold and inventory) built by hand. I reverse-engineered the logic behind them to test whether they could be generated straight from the ERP.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Six reports, 20 workbooks and 16 tables of logic that lived only in past spreadsheets.</p>
  <p>Several metric definitions had changed over the years without being written down.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Reverse-engineered the calculation behind each historical report, then wrote a specification before any code.</li>
    <li>A read-only exe that queries the database and writes the six workbooks on the company's own templates, letterhead included.</li>
    <li>Cells that need human judgment are highlighted, never guessed.</li>
    <li>A metric-definitions register documenting 20+ metrics and how they changed.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Reproduced four years of historical reports exactly before trusting any new output.</li>
    <li>317 tests, 13 regression baselines and five build gates.</li>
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
      <tr><th scope="row">Users</th><td>The engineer who assembles the annual review; auditors as readers</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug 2026</td></tr>
      <tr><th scope="row">Status</th><td>Specified, built and validated (v0.20)</td></tr>
    </tbody>
  </table>
  </div>
</details>
