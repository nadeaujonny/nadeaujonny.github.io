---
layout: default
title: "End-of-Life Parts Finder & Impact Analyzer (Escape Communications)"
description: "A Windows tool that checks part lifecycle status at Mouser and DigiKey and reports end-of-life parts and their impact."
stack:
  - Python
  - Mouser API
  - DigiKey API
  - SQLite
  - openpyxl
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>End-of-Life Parts Finder &amp; Impact Analyzer</h1>

<blockquote>
  <p>One question for a small electronics manufacturer: which of the parts we build with are going end-of-life, and what does that affect?</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Lifecycle notices arrive piecemeal; an obsolete part found late can force a board redesign.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Looks up every manufacturer part number at both distributors through their official APIs, with a local cache.</li>
    <li>Classifies each answer against a strict allow-list of healthy statuses, so anything unexpected gets flagged rather than passed.</li>
    <li>Writes an Excel workbook with both distributors' statuses verbatim, last-buy dates, affected products, stock and open orders.</li>
    <li>v2 (in progress) takes a BOM as input instead of the ERP.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Scanned 1,265 purchased parts and flagged 112 needing attention.</li>
    <li>782 tests at the v1 release (859 after the first v2 work order); 132 logged decisions.</li>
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
      <tr><th scope="row">Users</th><td>VP of Engineering; purchasing; hardware engineering</td></tr>
      <tr><th scope="row">Timeline</th><td>Oct 20 – 23, 2026</td></tr>
      <tr><th scope="row">Status</th><td>v1 released; v2 in progress</td></tr>
    </tbody>
  </table>
  </div>
</details>
