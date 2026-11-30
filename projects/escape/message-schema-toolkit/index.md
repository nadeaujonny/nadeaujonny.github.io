---
layout: default
title: "Embedded Message Schema Toolkit (Escape Communications)"
description: "A toolkit that reads C/C++ message definitions and decodes, encodes, tests and generates Wireshark dissectors for them."
stack:
  - Python
  - C/C++
  - CMake
  - Wireshark
  - sockets
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Embedded Message Schema Toolkit</h1>

<blockquote>
  <p>An embedded software engineer's messages are defined as C/C++ structs. Instead of asking anyone to rewrite them as a schema, this toolkit reads the headers directly and works out the exact byte layout of every message.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Debugging message traffic meant reading raw hex by hand.</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>A header parser that computes exact byte layouts (types, arrays, nested structs, enums).</li>
    <li>Decode bytes to named fields, encode fields to exact bytes, and generate good and deliberately broken test messages.</li>
    <li>Send and receive on localhost, a diagnostics console, and a generated Wireshark plugin so captures show field names instead of hex.</li>
    <li>Delivered as a source bundle that carries its own tests.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>About 14,200 lines of source and 732 tests; 177 logged design decisions.</li>
    <li>Built and tested entirely on a fictional protocol: no real headers or messages were ever given to an AI tool. Setup against the real headers is done by hand at work.</li>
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
      <tr><th scope="row">Users</th><td>Embedded software engineer</td></tr>
      <tr><th scope="row">Timeline</th><td>Oct 14 – 19, 2026</td></tr>
      <tr><th scope="row">Status</th><td>Built and tested; local setup at work pending</td></tr>
    </tbody>
  </table>
  </div>
</details>
