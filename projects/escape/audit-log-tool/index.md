---
layout: default
title: "Inventory Audit Log Tool (Escape Communications)"
description: "A Windows tool that merges periodic physical-inventory count workbooks into one running audit log."
stack:
  - Python
  - openpyxl
  - tkinter
  - PyInstaller
  - pytest
  - python-docx
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Inventory Audit Log Tool</h1>

<blockquote>
  <p>The company counts its physical inventory periodically, one small workbook per count. Leadership wanted the history of every part across audits on one sheet.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>The audit log is a quality record: it can't be left half-written, overwritten by accident, or merged in the wrong order.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Validates every input first, builds the merged result in memory, and shows a confirmation listing each file, its date and the column it will land in.</li>
    <li>Only then writes the log, in place, with an atomic replace.</li>
    <li>One row per part, one column per count (oldest on the left), plus an estimated-current-count column.</li>
    <li>A one-file Windows app and a step-by-step user manual.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>161 tests, including acceptance tests against the packaged exe.</li>
    <li>13 requirement decisions agreed with the requester and recorded.</li>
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
      <tr><th scope="row">Users</th><td>Inventory auditors, VP of Engineering, quality auditors</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug – Oct 2026</td></tr>
      <tr><th scope="row">Status</th><td>v0.3.1 deployed; v0.4.0 staged</td></tr>
    </tbody>
  </table>
  </div>
</details>
