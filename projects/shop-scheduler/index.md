---
layout: default
title: Shop Scheduler – What Runs Next on Every Machine
description: "A browser tool for production schedulers: finite-capacity scheduling with five dispatch rules, a machine-by-machine chart, overtime what-ifs and promise dates for new orders. Checked against a second simulator written in Python."
stack:
  - JavaScript
  - Python
  - Production scheduling
  - Simulation
  - SVG charts
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Shop Scheduler – What Runs Next on Every Machine</h1>

<blockquote>
  <p>A shop with 40 open jobs and 10 machines has to decide what each machine runs next. In the sample shop, running jobs in the order they arrived leaves 14 of them late, 89 days in total. Running the job with the earliest due date first cuts that to 7 jobs and 23 days with the same people and machines. Two more hours a day on the mill brings it to 3 jobs.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/shop-scheduler/app/'>Open Shop Scheduler</a> · runs in your browser with a made-up machine shop, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/shop-scheduler/assets/schedule.jpg" alt="Schedule screen: 7 of 40 jobs late, and a chart of what each of 10 machines runs over two weeks, with late jobs in red" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/shop-scheduler/assets/rules.jpg" alt="Five scheduling rules compared on the same shop: earliest due date gives 23 late days, first come first served gives 89" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/shop-scheduler/assets/capacity.jpg" alt="Capacity screen: how busy each work center is, days of waiting at each, and which added hours or machine would cut the most lateness" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/shop-scheduler/assets/new-order.jpg" alt="New order screen: a rushed order would finish January 8 and push four other jobs later" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Schedule:</strong> every job step on a real machine at a real time, inside shift hours and around weekends. Click a bar to follow one job through the shop and see where it waited.</li>
    <li><strong>Rules compared:</strong> earliest due date, critical ratio, least slack, shortest step first, and first come, first served, on the same jobs. The best rule depends on the shop, so it shows all five.</li>
    <li><strong>Capacity:</strong> how busy each work center is and how long jobs wait there. It tests two more hours a day and one more machine at every work center, and ranks them by late days saved.</li>
    <li><strong>Rush a job:</strong> move one job to the front of every line and see what it does to the others.</li>
    <li><strong>New order:</strong> drop a customer's request into the current schedule to get a finish date, and the names of the jobs it would push late.</li>
    <li><strong>Files:</strong> loads CSV or Excel and exports a dispatch list by machine.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the schedule is right</strong></summary>
  <div>
  <ul>
    <li><strong>Two simulators:</strong> the tool jumps from one event to the next. I had a second one built in Python that moves the clock 15 minutes at a time and looks at every machine on every step. On 120 random shops and all five rules, the two give the same start and finish for every one of 22,570 job steps.</li>
    <li><strong>Rules of the shop floor:</strong> a test checks that no machine runs two jobs at once, no step starts before the one before it ends, and nothing runs outside shift hours.</li>
    <li><strong>By hand:</strong> a 12-hour job and a 32-hour job on one 8-hour machine across a weekend, worked out on paper.</li>
    <li>7 tests in all, plus the Python answer key.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/shop-scheduler">Source code on GitHub</a>. Built with Claude from a written spec.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>A machine never waits for a more urgent job that is about to arrive, so this is a good schedule, not a proven best one. Setup time doesn't depend on what ran before. There are no breakdowns, material shortages or operators shared between machines. All work centers start at 7:00 on weekdays. The shop, its customers and its jobs are made up. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>
