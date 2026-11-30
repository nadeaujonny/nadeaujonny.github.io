---
layout: default
title: "FPGA Logic Analyzer Capture Checker (Escape Communications)"
description: "A Windows tool that checks Vivado ILA waveform captures automatically."
stack:
  - Python
  - Vivado ILA
  - tkinter
  - PyInstaller
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>FPGA Logic Analyzer Capture Checker</h1>

<blockquote>
  <p>The FPGA engineer was confirming that messages came through a loopback intact by reading each 2,048-sample capture by eye. I built this on my own initiative to do it automatically.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Reading waveforms by eye is slow and easy to get wrong.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Opens the capture file directly and rebuilds every message from the handshake signals.</li>
    <li>13 named checks: structure, payload pattern, the design's own error flags and counters, and a word-by-word input-vs-output comparison when both sides were captured.</li>
    <li>Honest verdicts: an empty capture is INCONCLUSIVE, never PASS; every failure names the exact message, word and sample.</li>
    <li>Format assumptions kept in one place and sent to the engineer to confirm.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>Delivered as a command-line and a GUI exe with 9 synthetic sample captures and 11 test scenarios.</li>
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
      <tr><th scope="row">Timeline</th><td>Aug 11 – 12, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Delivered (v0.2.0)</td></tr>
    </tbody>
  </table>
  </div>
</details>
