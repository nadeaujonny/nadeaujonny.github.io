---
layout: default
title: "BOM to ERP Inventory Check (Escape Communications)"
description: "A Windows tool that matches BOM lines to an Access ERP and reports stock from both bin quantities and transaction history."
stack:
  - Python
  - SQL
  - Microsoft Access
  - openpyxl
  - tkinter
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>BOM to ERP Inventory Check</h1>

<blockquote>
  <p>Before a build, engineering needs to know what's already in stock. The ERP stores stock two ways (bin quantities and a transaction history), and they don't always agree. This tool reports both instead of picking one.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>BOM part numbers have to be matched to the ERP's own part numbers, sometimes by manufacturer number.</p>
  <p>Showing only one stock figure would hide record-keeping problems.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>A match ladder (company part number, then a second part number, then manufacturer part number) with the source of every match recorded.</li>
    <li>Ten appended columns: match type, source, description, bin quantity with a per-bin breakdown, transaction balance, stocked and inactive flags, and notes.</li>
    <li>Never leaves a cell blank on an unmatched row: "none in stock" and "not in the ERP" are kept distinct.</li>
    <li>A summary sheet that states coverage, agreement between the two stock figures, and every known data limitation.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Showed how often the two stock measures disagree and documented the causes for the system owners.</li>
    <li>Reads a copy of the database only; writes nothing to the ERP.</li>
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
      <tr><th scope="row">Users</th><td>Engineering</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug – Sep 2026</td></tr>
      <tr><th scope="row">Status</th><td>Built and packaged</td></tr>
    </tbody>
  </table>
  </div>
</details>
