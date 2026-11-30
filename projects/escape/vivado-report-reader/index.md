---
layout: default
title: "FPGA Build Report Reader (Escape Communications)"
description: "A read-only Windows tool that summarizes a Vivado FPGA build folder into one report with a verdict."
stack:
  - Python
  - tkinter
  - PyInstaller
  - Vivado
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>FPGA Build Report Reader</h1>

<blockquote>
  <p>To find out whether an FPGA build was good, the engineer had to open about six reports and scroll through logs that run to thousands of lines. This tool reads them all and returns one page, problems first.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Real build files contain design content that can't leave work, so the tool had to be fixed against files I never saw.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>A four-level verdict with every reason listed, and a nine-section report.</li>
    <li>Every log line classified, with an independent recount in testing; the tool's counts are shown next to Vivado's own and never adjusted to match.</li>
    <li>A waiver file for known warnings (errors can't be waived; waived items stay visible).</li>
    <li>A structure-only diagnostic mode whose output contains no design content, so it could be safely brought back from work to fix parser problems.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Real-build diagnostics drove two fix releases.</li>
    <li>149 tests on a 22-scenario synthetic corpus.</li>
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
      <tr><th scope="row">Users</th><td>FPGA engineer</td></tr>
      <tr><th scope="row">Timeline</th><td>Oct 13 – 14, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Delivered (v1.1.0)</td></tr>
    </tbody>
  </table>
  </div>
</details>
