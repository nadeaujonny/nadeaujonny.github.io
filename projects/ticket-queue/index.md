---
layout: default
title: Ticket Queue Study – Where Support Tickets Lose Time
description: "141,712 updates on 24,918 real ServiceNow tickets, in DuckDB SQL: where the open hours go, what passing a ticket on costs, and a routing idea that was tested on later tickets and failed."
stack:
  - SQL
  - DuckDB
  - Python
  - pandas
  - matplotlib
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Ticket Queue Study – Where Support Tickets Lose Time</h1>

<blockquote>
  <p>This study follows every update on 24,918 real IT support tickets from one company's ServiceNow system. More than a third were solved within an hour. The 5% that took over four weeks hold 56% of all the open hours. The best target is not faster work or smarter routing. It is tickets sitting idle while they wait for a reply from the user.</p>
</blockquote>

<div>
{% include tech-badges.html %}
</div>

<img src="/projects/ticket-queue/assets/concentration.png" alt="Bar chart: 37 percent of tickets were solved within an hour and hold 0.1 percent of open hours, while the 5 percent that took over four weeks hold 56 percent" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/ticket-queue/assets/where-time-goes.png" alt="Bar chart of open time by state: assigned to a team 34 percent, waiting on the user 30 percent, new and not picked up 27 percent, waiting on a vendor 7 percent, known problem 2 percent" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 10px">
<img src="/projects/ticket-queue/assets/routing.png" alt="Bar chart: people pick the solving team 67 percent of the time on the first step and 66 percent on the second, a lookup table 53 and 36 percent" loading="lazy" style="width:100%;height:auto;border-radius:6px;margin:0 0 1.5em">

<details open>
  <summary><strong>What I found</strong></summary>
  <div>
  <ul>
    <li><strong>Waiting on the user is 30% of all open time.</strong> 2,374 tickets waited more than five days for a reply. Closing a ticket after five days of waiting, with an easy way to reopen it, would take out about 20% of all open hours.</li>
    <li><strong>Another 27% is spent as New,</strong> before anyone marks the ticket as picked up.</li>
    <li><strong>Each handoff goes with a longer wait.</strong> The middle ticket took 25 minutes when it was never passed on, 36 hours when passed once and 97 hours when passed twice. This is not only because hard problems move more: among 61 kinds of problem with enough of both, 55 took longer when passed on.</li>
    <li><strong>2,629 tickets came back</strong> to a team that already had them. Half of those took more than a week.</li>
    <li><strong>One category stands out.</strong> Category 34 is 2% of tickets and 16% of open hours.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>The idea that failed</strong></summary>
  <div>
  <p>A third of tickets start with a team that doesn't solve them, so a routing table looked like the obvious fix: send each kind of problem to the team that usually solves it. I had one built from tickets solved before May 2016 and tested on the 7,735 opened after. It picked the right team 53% of the time. The people doing it got 67%. Using the table only where past tickets strongly agreed moved the total by less than one point.</p>
  <p>I also tried an easier version, for tickets the first team had already decided to pass on. People were right 66% of the time and the table 36%. The category and symptom fields don't hold what the dispatcher knows from the call. I would not build this tool, and I would look at the waiting rule first.</p>
  </div>
</details>

<details>
  <summary><strong>How I know the numbers are right</strong></summary>
  <div>
  <p>The SQL uses window functions to turn the update log into tickets, waits and team moves. A second script works through each ticket in pandas without the SQL. The hours and solving team match for every ticket, and so do the handoff, waiting and routing results. The copy of the data I used was split into two files, so the script checks that the rebuilt log has the 24,918 tickets that the source lists.</p>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/ticket-queue">SQL and source on GitHub</a>. Built with Claude.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>Hours are clock hours, nights and weekends included. The log doesn't give working hours.</li>
    <li>It is one company, mostly from March to May 2016, and names are coded, so I can't say what Category 34 is.</li>
    <li>The team that solves a ticket is partly the result of where people sent it. That gives people an edge in the routing test.</li>
    <li>The 20% is arithmetic on past waits. Some users would reopen their tickets, so the real saving would be smaller.</li>
  </ul>
  <p>Data: Amaral, Fantinato and Peres, <a href="https://doi.org/10.24432/C57S4H">Incident management process enriched event log</a>, UCI Machine Learning Repository, CC BY 4.0.</p>
  </div>
</details>
