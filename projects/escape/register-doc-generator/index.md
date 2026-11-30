---
layout: default
title: "FPGA Register Map Documentation Generator (Escape Communications)"
description: "A command-line tool that documents FPGA control-port registers from JSON descriptions."
stack:
  - Python
  - python-docx
  - HTML
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>FPGA Register Map Documentation Generator</h1>

<blockquote>
  <p>A sibling of the protocol documentation generator for FPGA control ports: each JSON register description becomes a set of Generics, Registers and Interrupts tables in one document.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Register documentation was assembled by hand from the same JSON that describes the hardware.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Reads a folder of JSON files and writes one landscape Word document and/or one self-contained HTML page.</li>
    <li>Copies the engineer's sample format exactly, including merged interrupt title rows.</li>
    <li>Reuses proven patterns from the protocol generator without sharing code, so each tool can change independently.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>319 tests; v1 delivered Nov 13, 2026 and v2 (HTML) packaged Nov 18.</li>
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
      <tr><th scope="row">Users</th><td>The engineer who requested it</td></tr>
      <tr><th scope="row">Timeline</th><td>Nov 2026</td></tr>
      <tr><th scope="row">Status</th><td>Delivered</td></tr>
    </tbody>
  </table>
  </div>
</details>
