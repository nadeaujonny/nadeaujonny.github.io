---
layout: default
title: Planner Workbench – MRP, Shortages and Clear-to-Build
description: "A browser tool for buyers and planners: MRP netting, expedite and push-out messages, clear-to-build, supplier scorecards, and a rerun of the whole plan that shows which late part is worth chasing first. Checked against a second engine written in Python."
stack:
  - JavaScript
  - Python
  - MRP
  - SVG charts
  - Node test runner
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Planner Workbench – MRP, Shortages and Clear-to-Build</h1>

<blockquote>
  <p>A buyer with 40 late lines needs to know which call to make first. This tool nets demand against stock and open orders, then reruns the whole plan once for every part that is holding up work, to see what getting it sooner would change. In the sample company, chasing a single $27.50 display part puts $34,220 of customer orders back on time. The next four parts on the list put back nothing, because something else is late right behind them.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/planner-workbench/app/'>Open Planner Workbench</a> · runs in your browser with a made-up manufacturer, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/planner-workbench/assets/today.jpg" alt="Today screen: 12 customer orders at risk, 49 of 89 work orders clear to build, and a ranked list of parts worth chasing with the revenue each would put back on time" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/planner-workbench/assets/clear-to-build.jpg" alt="Clear to build screen listing held work orders, the parts each is waiting on, the purchase order and the date it lands" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/planner-workbench/assets/capacity.jpg" alt="Capacity screen: hours of work per week for three work centers, with overloaded weeks in red" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/planner-workbench/assets/part.jpg" alt="Part view for a display, with a step chart of projected stock dropping below zero in January" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/planner-workbench/assets/chase.jpg" alt="Chase list for one supplier with a ready-to-copy email asking for dates on each line" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Parts worth chasing first:</strong> the plan is rerun as if each late part landed today, and parts are ranked by the revenue that comes back on time. Type another date to test what a supplier offers you.</li>
    <li><strong>Orders to place:</strong> new buys and work orders with a release date, sized by minimum and multiple. Anything already behind its lead time is flagged.</li>
    <li><strong>Orders to move:</strong> which open orders to expedite, push out or cancel. A part that would run out is kept apart from one that only dips into safety stock.</li>
    <li><strong>Clear to build:</strong> stock and incoming orders are handed out to work orders by start date. Each held order lists what it is waiting on, which PO covers it and when it lands.</li>
    <li><strong>Capacity:</strong> hours of work per work center per week against the hours it has. Click an overloaded week to see its jobs, how far over it is, and the nearest week with room.</li>
    <li><strong>Customer orders:</strong> the earliest realistic ship date for each, traced back to the purchase or schedule date that causes any delay.</li>
    <li><strong>Suppliers:</strong> on-time rate, days late and rejects over 12 months, plus a chase list written as an email to copy.</li>
    <li><strong>Supplier date updates:</strong> load the file that the <a href="/projects/ack-reader/">Acknowledgment Reader</a> writes from supplier emails and the plan reruns with the new dates. In the sample, 18 replies take late orders from 12 to 11 and total days late from 114 to 82.</li>
    <li><strong>Your own data:</strong> load CSV or Excel files from an ERP export, and save the whole plan to one file to reopen later. Rows with unknown parts or bad dates are listed instead of being dropped quietly. Every screen exports back to CSV.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How the planning works</strong></summary>
  <div>
  <ul>
    <li><strong>Netting:</strong> parts are planned level by level down the bill of materials. Each day's need uses stock first, then open orders, and only then a new order.</li>
    <li><strong>Two views of the same data:</strong> the order messages assume dates can move, as MRP does. Clear-to-build assumes they can't, and uses the promise dates as they stand. A planner needs both: what to ask for, and what happens if the answer is no.</li>
    <li><strong>Past-due lines:</strong> a purchase order whose date has passed with no new promise is assumed to land a week from today. That guess is a setting.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <ul>
    <li><strong>Two engines:</strong> I had the same rules built a second time in Python, in a different style: a day-by-day calendar walk, with every unit of stock tracked as its own token. Both ran on 400 random small factories and agreed on all 3,525 planned orders, 2,873 messages, and every build and ship date.</li>
    <li><strong>Chase list:</strong> a test reruns the plan for every purchased part and checks both that each saving is right and that no helpful part was left off.</li>
    <li><strong>Other tests:</strong> a scorecard worked by hand, bad input rows, a bill of materials that loops back on itself, two orders sharing one number, lot sizes and CSV files with quotes and formulas. The capacity screen is tested to place every hour of work once. 15 tests in all, plus the Python answer key.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/planner-workbench">Source code on GitHub</a>. Built with Claude from a written spec.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <p>Lead times are fixed calendar days. The capacity screen shows where a week is overloaded, but it does not reschedule the work for you. Hours are spread evenly across each job, which is a simplification. The company, parts, suppliers and orders in the sample are made up. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>
