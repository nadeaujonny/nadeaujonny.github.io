---
layout: default
title: Schedule Risk Checker – Critical Path and Likely Finish Dates
description: "A browser tool for project coordinators: critical path, 5,000 simulated runs of the remaining work, the tasks that drive the finish date, a two-week look ahead and a status report. Checked against a second engine written in Python."
stack:
  - JavaScript
  - Python
  - Critical path
  - Monte Carlo
  - SVG charts
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Schedule Risk Checker – Critical Path and Likely Finish Dates</h1>

<blockquote>
  <p>A normal project schedule gives one finish date, and it is usually too early. This tool runs the rest of the project 5,000 times with realistic task lengths. In the sample, a lab move planned for March 10 now shows March 22 on its critical path. Only about 4% of the runs finish by then. The date with 80% confidence is April 5, and the tool shows which tasks to work on to pull it in.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/schedule-risk/app/'>Open Schedule Risk Checker</a> · runs in your browser with a made-up 35-task project, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/schedule-risk/assets/finish.jpg" alt="Finish date screen: a histogram of simulated finish dates with the plan at March 10, the critical path date at March 22 and the 80 percent date at April 5" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/schedule-risk/assets/drivers.jpg" alt="Table of tasks ranked by how many days each could save, with how often each one decides the finish date" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/schedule-risk/assets/timeline.jpg" alt="Timeline of the project with finished work, open work, planned finish markers and today's line" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/schedule-risk/assets/report.jpg" alt="Status report written from the task list: finish date, progress, late tasks and where help would matter most" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>A date you can stand behind:</strong> pick how sure you need to be, or type a date and see the chance of making it.</li>
    <li><strong>What drives the date:</strong> how often each task sets the finish, and how many days you gain by holding it to its expected time. Tasks with slack that still set the date in many runs are called out, because a normal schedule hides them.</li>
    <li><strong>Try a change:</strong> click any task, edit its length or status, and the project reruns with the old and new date side by side.</li>
    <li><strong>Timeline:</strong> real dates for finished work, expected dates for the rest, and the original plan marked on every task.</li>
    <li><strong>Weekly work:</strong> a two-week look ahead by owner, and a status report to copy into an email.</li>
    <li><strong>Links and calendars:</strong> finish-to-start, start-to-start and finish-to-finish links with delays, weekends and holidays. Loads CSV or Excel.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>Dates and slack:</strong> I had the rules built a second time in Python, in a slower style. It finds slack by delaying each task until the finish moves. Both agree on every date and slack value in 300 random projects with 2,820 tasks, before and after status is added.</li>
    <li><strong>Simulation:</strong> compared with a separate one in numpy on 12 projects. The average, the middle and the 80% and 95% dates agree within sampling error.</li>
    <li><strong>Known cases:</strong> with no uncertainty, every run lands on the critical path date. With two equal paths, each decides the date half the time.</li>
    <li><strong>Bad lists:</strong> tasks that wait on each other in a circle, unknown links and dates out of order are explained in plain words.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/schedule-risk">Source code on GitHub</a>. Built with Claude from a written spec.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>The result is only as good as the low and high guesses. Tasks vary independently, so one cause that slows everything, such as a bad winter, would make the real range wider. It doesn't check whether one person is booked on two tasks at once. The project is made up. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>
