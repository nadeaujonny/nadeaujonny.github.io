---
layout: default
title: "Failure Analysis Search Tool (Escape Communications)"
description: "A read-only internal web app that makes about 19 years of hardware failure records searchable by field and by component."
stack:
  - Python
  - Streamlit
  - pandas
  - scikit-learn (TF-IDF)
  - Bugzilla REST API
  - Claude Code
---

<a href="/projects/#escape-communications" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Failure Analysis Search Tool</h1>

<blockquote>
  <p>About 19 years of hardware failure and rework records lived in a bug tracker, and the component involved was usually buried in free text. This app makes them searchable by tracker fields and by component reference designator.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html text="Internal tool built for Escape Communications, a defense and telecom electronics manufacturer. Described with permission: no internal data, screenshots, part numbers, program names or file paths." %}
</div>

<details open>
  <summary><strong>The Problem</strong></summary>
  <div>
  <p>Engineers testing a board couldn't easily answer "has this component failed before, and what fixed it?"</p>
  </div>
</details>

<details open>
  <summary><strong>What I Built</strong></summary>
  <div>
  <ul>
    <li>A pipeline that extracts the full history through the tracker's REST API and normalizes it.</li>
    <li>Pulls reference designators out of free text, with collision analysis that filtered out a common prefix that produced mostly false matches.</li>
    <li>A read-only Streamlit app on the internal network: users open it in a browser with nothing to install.</li>
    <li>A non-technical user guide with a "what to trust" section, a maintainer runbook, and an IT handoff package.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Results &amp; Verification</strong></summary>
  <div>
  <ul>
    <li>4,038 records and 2,245 reference designators made searchable.</li>
    <li>In use since July 28, 2026; handed to IT for an always-on server.</li>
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
      <tr><th scope="row">Users</th><td>Lab technician, hardware engineers</td></tr>
      <tr><th scope="row">Timeline</th><td>Jul – Aug 2026</td></tr>
      <tr><th scope="row">Status</th><td>In use</td></tr>
    </tbody>
  </table>
  </div>
</details>
