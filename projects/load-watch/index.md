---
layout: default
title: Load Watch – Is Today's Data Right?
description: "A browser tool that checks each day of a table against its own history and catches a load that ran twice, ran halfway or not at all, a column gone blank, a change of units, and new or missing labels. Scored on planted problems and on clean data it had never seen."
stack:
  - JavaScript
  - Python
  - pandas
  - Data quality
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Load Watch – Is Today's Data Right?</h1>

<blockquote>
  <p>A dashboard is only as good as last night's load. I planted eight problems in four months of made-up orders: a file loaded twice, a file loaded halfway, a column gone blank, amounts in cents, and more. The tool caught seven with no setup. On 30 clean tables it had never seen, it raised a false alarm on 25 of 2,700 days, about one every three or four months.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/load-watch/app/'>Open Load Watch</a> · runs in your browser with a made-up orders table, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/load-watch/assets/latest.jpg" alt="Latest load screen: the newest day looks normal, the data is two days old, and a chart of rows per day with the normal range for each weekday and the flagged days in red" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/load-watch/assets/history.jpg" alt="History screen: nine flagged days out of ninety checked, each with what was wrong in a sentence" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/load-watch/assets/day.jpg" alt="One day in detail: the average amount is 12,388 where it is usually about 130, which looks like a change of units" width="1280" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>No setup:</strong> load any table with a date on each row. It works out which columns are dates, numbers, labels and ids, and learns what is normal from the table's own past.</li>
    <li><strong>Weekdays against weekdays:</strong> a Sunday is compared with earlier Sundays. A check that compares with yesterday would raise an alarm every weekend.</li>
    <li><strong>Row count:</strong> no rows, too few, or too many, with the range that would have been normal.</li>
    <li><strong>Repeated ids:</strong> the sign of a file loaded twice.</li>
    <li><strong>Blanks:</strong> a column that is suddenly empty on many rows. A column that is always 70% blank is left alone.</li>
    <li><strong>Size of a number:</strong> a typical value 100 times too big is called out as a likely change of units. It uses the average of the middle 80% of rows, so one huge order can't set it off, and the allowance is wider on days with few rows.</li>
    <li><strong>Labels:</strong> a value never seen before, with a note when it looks like a known one typed differently ("west" for "West"), and a usual value that has gone missing.</li>
    <li><strong>Freshness:</strong> says when the newest data is older than it should be.</li>
    <li><strong>Holidays:</strong> set a day aside and it stops being flagged and stops dragging down what counts as normal.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>How it scored</strong></summary>
  <div>
  <ul>
    <li><strong>On the sample:</strong> seven of eight planted problems found. Thanksgiving and Christmas were flagged too, which is right: the drop is real, and a person has to say it was expected. No other day was flagged.</li>
    <li><strong>The one it missed:</strong> a file that lost 8% of its rows. That is inside the normal day-to-day swing, and no check on counts alone can see it. Catching it needs a count from the source system to compare with.</li>
    <li><strong>On data it had never seen:</strong> I settled the thresholds while looking at one sample, so its clean score proves little. The fair test is 30 other tables. With nothing wrong in them, 25 of 2,700 days were flagged. With the same problems planted, 208 of 210 were found.</li>
    <li><strong>Strict and relaxed:</strong> the sensitivity setting trades one for the other, and the History tab shows the count at each setting.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>On real data</strong></summary>
  <div>
  <p>Made-up data is tidy. I ran the same checks, unchanged, on 99,441 real orders from Olist, a Brazilian online marketplace (public data). Nothing is planted there, so there is no score, only what it flagged.</p>
  <ul>
    <li><strong>In the steady 18 months, 37 of 533 days were flagged</strong> at the normal setting and 17 at the relaxed one. That is far more than on the made-up tables.</li>
    <li><strong>About 15 are the Black Friday season of 2017.</strong> The day itself had 1,176 orders against a usual 138. A real event, and one a person would set aside.</li>
    <li><strong>Three are a real disruption:</strong> orders fell by half in the last week of May 2018, the week of Brazil's truck drivers' strike.</li>
    <li><strong>About a dozen are just busy days in a growing business.</strong> Orders tripled over the period, and a check built on the last eight weeks reads fast growth as "too many rows". That is the cost of needing no setup.</li>
    <li><strong>Real data changed the tool.</strong> My first version compared daily averages, and a handful of very large orders set it off nine times. It now uses the average of the middle 80% of rows, which cut that to three.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know the code is right</strong></summary>
  <div>
  <ul>
    <li><strong>A second build in Python:</strong> the daily facts and every check were written again with pandas and NumPy. On 24 random tables (17,830 rows) with trouble mixed in, the two agree on all 694 days judged and all 340 days flagged.</li>
    <li><strong>No looking ahead:</strong> a test removes every row after a given day and confirms that day's verdict does not change.</li>
    <li>5 tests in all, plus the Python answer key.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/load-watch">Code and tests on GitHub</a>. Built with Claude. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>The false alarm figure of 25 in 2,700 days is on made-up tables with steady weekly patterns. On the real orders it flagged 7% of days at the normal setting. Strong growth and seasons need the relaxed setting, or days set aside.</li>
    <li>It needs about five weeks of history before it can judge a day.</li>
    <li>It checks that a load looks like past loads. It can't tell whether the numbers are true.</li>
    <li>A change smaller than about 20% in the row count is not flagged.</li>
    <li>It reads a file you give it. In real use this belongs inside the pipeline, running after every load. The Python version in the tests is the start of that.</li>
  </ul>
  </div>
</details>
