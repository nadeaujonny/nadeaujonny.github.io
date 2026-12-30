---
layout: default
title: Inspection Workbench – Control Charts, Capability and Gauge Studies
description: "A browser tool for quality teams: control charts, process capability, gauge repeatability studies and reject rankings, put in the order a problem should be worked. Checked against scipy and statsmodels."
stack:
  - JavaScript
  - Python
  - Statistics
  - SPC
  - SVG charts
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Inspection Workbench – Control Charts, Capability and Gauge Studies</h1>

<blockquote>
  <p>When readings look bad, the problem can be the machine, the material or the gauge. This tool checks them in the right order. In the sample shop, a groove depth scores 1.22 against a goal of 1.33 and looks like a machine problem. The gauge study shows that 47% of that spread comes from the gauge and the people using it. With that taken out, the score is about 1.68, so the gauge should be fixed before anyone touches the machine.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/inspection-workbench/app/'>Open Inspection Workbench</a> · runs in your browser with a made-up machine shop, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/inspection-workbench/assets/overview.jpg" alt="Overview screen: four measured features, each with the first thing to do, a small trend, its capability score and how much of the tolerance the gauge uses" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/inspection-workbench/assets/chart.jpg" alt="Control chart for flange thickness: steady for 30 samples, then a jump above the upper limit at sample 31, where a new material lot was logged" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/inspection-workbench/assets/fit.jpg" alt="Histogram of groove depth against its limits, with one curve as measured and a narrower one with the gauge's scatter removed" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/inspection-workbench/assets/gauge.jpg" alt="Gauge study with every reading by part and operator, showing one person reading higher than another on the same parts" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>One next step per feature:</strong> fix the gauge, find what changed, re-center, reduce the spread, or leave it alone. Each comes with the reason.</li>
    <li><strong>Control charts:</strong> average and range charts, or single readings. Points in one drift are grouped as one event, next to any notes logged just before it. In the sample, flange thickness jumps at sample 31, where a new bar stock lot starts.</li>
    <li><strong>Fit to limits:</strong> Cp, Cpk, Pp and Ppk, with a likely range for Ppk, the expected share outside the limits, and a test of the bell shape these numbers depend on.</li>
    <li><strong>Gauge study:</strong> splits the spread into the gauge repeating itself, people reading differently and real part differences, then says which to work on.</li>
    <li><strong>Rejects two ways:</strong> ranked by pieces and by cost. In the sample, the most common reject is seventh by cost.</li>
    <li><strong>Your own data:</strong> loads CSV or Excel files. Rows it can't use are listed.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>Gauge studies:</strong> compared with statsmodels on 60 random studies and one published teaching example, matching to seven digits.</li>
    <li><strong>Capability and bell-shape test:</strong> compared with scipy and statsmodels on 60 random sets of readings, including lopsided ones.</li>
    <li><strong>Chart constants:</strong> the standard table values are checked by working them out again through numerical integration.</li>
    <li><strong>Signal rules:</strong> each has cases where it must and must not fire, and the false alarm rate is measured on 40,000 points of pure noise.</li>
    <li><strong>Known answer:</strong> the sample was built with a true part spread of 0.0095 mm on the groove. The raw readings show 0.0159, and the corrected figure is 0.0116. The correction gets much closer, but one 10-part study can't make it exact.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/inspection-workbench">Source code on GitHub</a>. Built with Claude from a written spec.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>Samples must be the same size, up to 10 readings. Gauge studies must be fully crossed, with every person measuring every part. There are no charts for pass/fail data. The shop, people and readings are made up. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>
