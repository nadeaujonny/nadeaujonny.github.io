---
layout: default
title: "Production Test Log Report Tool (Escape Communications)"
description: "A Windows reporting tool over about 19 years of production test-station logs."
stack:
  - Python
  - python-docx
  - openpyxl
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Production Test Log Report Tool</h1>

<blockquote>
  <p>The lab technician needed the full test history of a board, but it was buried in about 19 years of messy test-station logs across 28 files. Before writing any report code, I characterized the whole corpus.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>469 MB of logs in two file families, with duplicates, embedded XML and inconsistent formats.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>A parser where every input line ends up as either a record or a quarantine entry with a reason code, so nothing can go missing unnoticed.</li>
    <li>Shape-based XML extraction that recovered 3.5 times more measurements than name-based extraction.</li>
    <li>Test-run grouping and verdict rules designed with the technician.</li>
    <li>Word and Excel output in one 17 MB offline exe, with a self-updating user guide.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>All 359,925 input lines reconciled (359,910 records plus 15 quarantined); 10,434 duplicates removed.</li>
    <li>False "incomplete" runs in an audit window cut from 52 to 4.</li>
    <li>Largest report cut from about 150 s to 14 s; Excel output 4 to 72 times faster than Word.</li>
    <li>397 tests and a 53-of-53 figure re-derivation audit.</li>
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
      <tr><th scope="row">Users</th><td>Lab technician</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug – Sep 2026</td></tr>
      <tr><th scope="row">Status</th><td>In the technician's hands</td></tr>
    </tbody>
  </table>
  </div>
</details>
