---
layout: default
title: "Protocol Command Documentation Generator (Escape Communications)"
description: "A command-line tool that turns protocol command JSON definitions into Word and HTML documentation."
stack:
  - Python
  - python-docx
  - HTML
  - argparse
  - pytest
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Protocol Command Documentation Generator</h1>

<blockquote>
  <p>The company's protocol commands are defined in JSON files that already generate C++ code. Their Word documentation was being made by hand. This tool generates it from the same JSON, so the documentation can't drift from the code.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Hand-made interface documents fall out of date as soon as the definitions change.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>Reads one command file or a whole folder (in a user-defined order) and writes Command and Response field tables with byte length, offset, name, type and description.</li>
    <li>Matches the stakeholder's hand-made sample exactly.</li>
    <li>v6 adds a self-contained HTML page with a linked command list.</li>
    <li>Strict schema validation with errors that explain themselves; a self-bootstrapping launcher for Windows and Linux.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>In use: documentation generated for all four command sets (dozens of commands).</li>
    <li>527 tests; an independent checker verified the generated documents.</li>
    <li>A hash check caught an accidental overwrite of a reference file; a checked-in manifest then caught a second.</li>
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
      <tr><th scope="row">Users</th><td>The IT and server deployment engineer who owns the definitions</td></tr>
      <tr><th scope="row">Timeline</th><td>Aug – Nov 2026</td></tr>
      <tr><th scope="row">Status</th><td>In use (v6)</td></tr>
    </tbody>
  </table>
  </div>
</details>
