---
layout: default
title: "Testbench Regression Runner (Escape Communications)"
description: "A Windows tool that batch-runs VHDL testbenches across simulators and reports results with explanations."
stack:
  - Python
  - GHDL
  - ModelSim/Questa
  - Vivado XSim
  - tkinter
  - PyInstaller
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Testbench Regression Runner</h1>

<blockquote>
  <p>The FPGA engineer ports modules to new platforms and has to rerun every testbench after each change. Point this tool at a project and press Run.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Compiling, simulating and reading each transcript by hand after every change.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Finds sources and testbenches, works out compile order from the code's own dependencies, and finds an installed simulator.</li>
    <li>Each testbench gets exactly one result from eight ordered categories (COMPILE ERROR through PASS), plus the first error and a short explanation.</li>
    <li>Compares with the previous run: newly failing, newly passing, changed.</li>
    <li>Runs each simulation in a Windows Job Object so a timeout kills the whole process tree.</li>
    <li>Text, HTML, CSV and JSON reports.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>331 tests on synthetic practice corpora; built in two days.</li>
    <li>Real-world run on the engineer's testbenches still planned.</li>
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
      <tr><th scope="row">Timeline</th><td>Oct 19 – 20, 2026</td></tr>
      <tr><th scope="row">Status</th><td>v0.8.0 packaged; real-world run pending</td></tr>
    </tbody>
  </table>
  </div>
</details>
