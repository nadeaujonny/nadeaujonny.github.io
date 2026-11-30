---
layout: default
title: "BOM Operating Temperature Range Checker (Escape Communications)"
description: "A Windows tool that checks each BOM part's rated operating temperature against a required range."
stack:
  - Python
  - DigiKey API
  - Mouser API
  - pdfplumber
  - openpyxl
  - PyInstaller
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>BOM Operating Temperature Range Checker</h1>

<blockquote>
  <p>Will every part on this board survive the temperatures it has to? A hardware engineer needed that answered for whole BOMs, and had seen a part's temperature rating change while its part number stayed the same.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Distributor listings and datasheets disagree, and ratings can be ambient, junction or case temperature.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Takes a BOM plus a required minimum and maximum.</li>
    <li>Looks up each part's range from distributor APIs and the manufacturer's datasheet.</li>
    <li>Appends the range, its basis (ambient, junction, case), pass or fail, and full provenance for every answer.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>13 work orders; 55 independent verification checks across six verifier scripts.</li>
    <li>Final exe, manual and checksums staged for the requesting engineer.</li>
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
      <tr><th scope="row">Users</th><td>A hardware engineer (runs it every couple of months)</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug 26 – Sep 1, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Complete and staged for handover</td></tr>
    </tbody>
  </table>
  </div>
</details>
