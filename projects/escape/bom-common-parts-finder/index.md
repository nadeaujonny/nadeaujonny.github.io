---
layout: default
title: "BOM Common Parts Finder (Escape Communications)"
description: "A Windows tool that finds parts shared across multiple bills of materials."
stack:
  - Python
  - openpyxl
  - tkinter
  - PyInstaller
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>BOM Common Parts Finder</h1>

<blockquote>
  <p>Which parts show up on more than one board? Knowing that helps with combined buying and stocking. This tool reads two or more BOMs and lists every shared part with its quantity on each board.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Comparing BOMs by hand across many boards is slow and easy to get wrong.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Finds headers by name (never by position) and refuses unclear inputs with a message that names the file, sheet, row and value.</li>
    <li>Handles not-installed lines correctly before grouping, so a part that's only installed on one board isn't counted as common.</li>
    <li>Never decides two manufacturer spellings are the same company; it shows both.</li>
    <li>Reproduces the requester's output template exactly.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>530 of 845 parts shared across 10 BOMs.</li>
    <li>121 tests; built in one day.</li>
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
      <tr><th scope="row">Timeline</th><td>Aug 2026</td></tr>
      <tr><th scope="row">Status</th><td>Built; awaiting first real job</td></tr>
    </tbody>
  </table>
  </div>
</details>
