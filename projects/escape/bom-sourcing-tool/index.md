---
layout: default
title: "BOM Sourcing Tool (Escape Communications)"
description: "A Windows tool that sources a bill of materials live against the DigiKey and Mouser APIs and writes a sourcing workbook."
stack:
  - Python
  - DigiKey API
  - Mouser API
  - openpyxl
  - tkinter
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>BOM Sourcing Tool</h1>

<blockquote>
  <p>BOM in, sourcing workbook out: is any part a redesign risk, what will this build cost, and when will short parts restock? Both distributors are always shown side by side.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Vendor web-tool exports only carried single-unit pricing, so real quantity pricing was invisible.</p>
  <p>Reporting "out of stock" when a part is really "not found", or quoting a reel price against a small need, sends people chasing the wrong problem.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Live lookups through the official DigiKey and Mouser APIs, with real price-break tiers.</li>
    <li>Handles both BOM layouts in use (the first loader accepted only 2 of 8 boards).</li>
    <li>Every skipped row is accounted for, not silently dropped.</li>
    <li>Suggests one substitute candidate for resistors and capacitors in deficit, labeled only as a candidate.</li>
    <li>It plans and reports; it never places orders.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Same-day check: 221 of 221 Mouser prices exact.</li>
    <li>Using real price breaks corrected one estimate on three lines from $1,637 to $647.</li>
    <li>1,210 automated tests; deployed and in use.</li>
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
      <tr><th scope="row">Timeline</th><td>Jul – Aug 2026</td></tr>
      <tr><th scope="row">Status</th><td>Deployed and in use</td></tr>
    </tbody>
  </table>
  </div>
</details>
