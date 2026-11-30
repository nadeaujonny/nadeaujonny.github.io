---
layout: default
title: "Operations Dashboard over a 20-Year-Old ERP (Escape Communications)"
description: "A read-only, offline, multi-page operations dashboard over an Access-based ERP, shipped as one Windows exe that serves pages to the user's own browser."
stack:
  - Python
  - pandas
  - XlsxWriter
  - HTML/JS/CSS
  - mdbtools
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Operations Dashboard over a 20-Year-Old ERP</h1>

<blockquote>
  <p>A double-click Windows tool that opens the company's ERP data read-only and serves an 11-page operations dashboard in the user's own browser: what is open, what is coming, what is short and what changed, with zero risk to the live system.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>The ERP (PEDYN, a Microsoft Access system in daily use for about 20 years) holds parts, BOMs, purchase orders, sales orders, work orders, stock and engineering changes.</p>
  <p>Leadership wanted one place to see the state of operations without anyone copying files, and without any chance of locking or changing the live database.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>One exe that starts a local web server on 127.0.0.1, opens the browser, and shuts itself down after the tab closes. No install, no network.</li>
    <li>11 pages built from 16 domain models (purchasing, receiving, sales, production, stock, engineering changes), with Excel export.</li>
    <li>Reads the Access backend with mdbtools so it never opens the database in a way that could lock it.</li>
    <li>A generated user guide (about 35 pages) built from the live code, so it can't drift.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Nine releases in under two weeks, from v1.0.0 to v1.5.3.</li>
    <li>1,053 automated tests; 164 logged design decisions.</li>
    <li>Proved read-only safety: ran against the real Access engine while 237 concurrent writes happened, with 0 errors.</li>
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
      <tr><th scope="row">Users</th><td>VP of Engineering (primary), purchasing and receiving, hardware engineering</td></tr>
      <tr><th scope="row">Timeline</th><td>Oct 7 – Oct 20, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Released (v1.5.3) and in use</td></tr>
    </tbody>
  </table>
  </div>
</details>
