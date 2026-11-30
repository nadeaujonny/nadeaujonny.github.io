---
layout: default
title: "Shortage Report to Excel (Escape Communications)"
description: "A Windows tool that converts an ERP material-shortage PDF into a verified Excel workbook and joins open purchase-order data from the ERP database."
stack:
  - Python
  - pdfplumber
  - openpyxl
  - mdbtools
  - tkinter
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Shortage Report to Excel</h1>

<blockquote>
  <p>The shortage report only existed as a printed PDF. Copying it into Excel by hand was slow and error-prone, and generic PDF-to-text tools scrambled the columns. This tool reads the PDF by position, checks the math on every row, and adds which parts are already on order and when they're due.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>The spreadsheet feeds purchasing decisions, so a misplaced number is worse than no number.</p>
  <p>Descriptions run into number columns, contain negative-looking values, and rows split across pages.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Places every value by its x-coordinate under each page's own headers. No hard-coded positions, no guessing.</li>
    <li>Every line of the PDF is classified; nothing is silently dropped.</li>
    <li>Checks two arithmetic identities on every row and highlights failures in yellow with a plain-English reason. It never corrects a value.</li>
    <li>v1.1 adds a second input, a copy of the ERP database, and joins PO number, line ID and promised date for each open order. Ambiguous matches are left blank and flagged, never guessed.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Replaced about 600 hand-typed values per report.</li>
    <li>Matches a hand-built answer key exactly (0 differences) and the requester's approved workbook cell for cell.</li>
    <li>232 automated tests, including tests run against the packaged exe.</li>
    <li>Went from request to a tested, packaged, documented v1 in one day.</li>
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
      <tr><th scope="row">Users</th><td>VP of Engineering</td></tr>
      <tr><th scope="row">Timeline</th><td>Sep 30, 2026 (v1.0); Nov 18, 2026 (v1.1)</td></tr>
      <tr><th scope="row">Status</th><td>v1.1 built and tested</td></tr>
    </tbody>
  </table>
  </div>
</details>
