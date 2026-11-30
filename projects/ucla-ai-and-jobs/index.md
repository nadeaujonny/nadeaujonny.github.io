---
layout: default
title: "AI and Jobs: Who's Exposed, Who's Paid, and Who's Using It (UCLA Extension)"
description: "Group project for UCLA Extension COM SCI X 450.2: four public datasets merged on SOC occupation code to test whether the jobs most exposed to AI pay more, and whether AI is actually being used in them yet."
stack:
  - R
  - dplyr
  - ggplot2
  - Regression
  - Logistic regression
  - k-means
---

<a href="/projects/#ucla-data-science" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>AI and Jobs: Who's Exposed, Who's Paid, and Who's Using It</h1>

<blockquote>
  <p>Are the occupations most exposed to AI the higher-paying ones, and is AI actually being used in them yet? Across 750 U.S. occupations covering about 140 million workers: exposed jobs do pay more, mainly because they require degrees. But 54% of jobs show no AI use yet, and real use is concentrated in mid-wage office, tech and service work, not in the highest-paid professions.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Course" text="Final group project (team of four), COM SCI X 450.2 Exploratory Data Analysis and Visualization, UCLA Extension (Fall 2026). My part: pulling, cleaning and merging all four datasets, the annotated R analysis and every chart, the slide deck and each member's script, presenting the data section, and editing the recordings into the final video. Part of the <a href='/projects/ucla-data-science/'>UCLA Extension Data Science Certificate</a>." %}
</div>

<details open>
  <summary><strong>Data &amp; Merge</strong></summary>
  <div>
  <table>
    <thead><tr><th scope="col">Dataset</th><th scope="col">Source</th><th scope="col">Rows</th></tr></thead>
    <tbody>
      <tr><td>AI exposure scores (language-model, overall, image-generation)</td><td>Felten, Raj &amp; Seamans</td><td>800</td></tr>
      <tr><td>Median wage and employment</td><td>BLS OEWS, May 2025</td><td>830</td></tr>
      <tr><td>Observed AI usage by task</td><td>Anthropic Economic Index (2026)</td><td>756</td></tr>
      <tr><td>Education and Job Zone</td><td>O*NET 31.0, Dept. of Labor</td><td>798</td></tr>
    </tbody>
  </table>
  <ul>
    <li><strong>Code conversion:</strong> exposure scores use 2010 SOC codes and BLS uses 2018 codes. Converting through the BLS crosswalk raised matches from 673 to 772.</li>
    <li><strong>Roll-ups:</strong> task-level usage and O*NET codes were rolled up to 6-digit SOC before merging.</li>
    <li><strong>Joins:</strong> inner join of exposure and wages (772 jobs), then left joins for usage and education. 22 jobs missing a key variable were dropped, leaving <strong>750</strong>.</li>
    <li><strong>Judgment calls:</strong> used Job Zone for degree requirements (the education survey was missing for 129 jobs); treated zero AI use as a real zero, not missing; kept 44 very high-wage jobs (surgeons, radiologists) and used log wage in regressions.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>SQ1–SQ3: Exposure, Pay and Education</strong></summary>
  <div>
  <figure style="margin: 20px 0;">
    <img src="images/04_sq1_exposure_vs_wage.png" alt="Scatter plot of AI exposure vs. median wage with regression line" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      SQ1: more exposed jobs pay more, about +23% per point of exposure (log-wage regression, R² = 0.21; r = 0.46).
      <span style="display:block; margin-top:4px;"><a href="images/04_sq1_exposure_vs_wage.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <figure style="margin: 20px 0;">
    <img src="images/05_sq2_interaction.png" alt="Exposure vs. wage split by whether a degree is typical" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      SQ2: an interaction model shows the line is flat for jobs that don't need a degree. The pay gap is mostly about education.
      <span style="display:block; margin-top:4px;"><a href="images/05_sq2_interaction.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <p>SQ3: the most vs. least exposed jobs average $91K vs. $52K in pay, and 81% vs. 0% need a degree (both tests p &lt; 0.001).</p>
  </div>
</details>

<details open>
  <summary><strong>SQ4: Does Actual AI Use Match Exposure?</strong></summary>
  <div>
  <figure style="margin: 20px 0;">
    <img src="images/07_sq4_quadrants.png" alt="Quadrant chart of exposure vs. observed AI usage" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      54% of jobs show no AI use yet. 272 jobs are exposed and already using AI (68M workers); 103 are exposed on paper only.
      <span style="display:block; margin-top:4px;"><a href="images/07_sq4_quadrants.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <figure style="margin: 20px 0;">
    <img src="images/08_sq4_logistic.png" alt="Logistic regression curve of probability of any AI use by exposure" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Logistic regression: the odds of any AI use rise about 5× per point of exposure, from a 9% chance at low exposure to 87% at high exposure.
      <span style="display:block; margin-top:4px;"><a href="images/08_sq4_logistic.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <figure style="margin: 20px 0;">
    <img src="images/11_usage_by_major_group.png" alt="AI usage by major occupation group" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Computer &amp; math and office &amp; admin jobs use AI in about 1 in 3 tasks; production and transportation, under 1%.
      <span style="display:block; margin-top:4px;"><a href="images/11_usage_by_major_group.png">Open full-size</a></span>
    </figcaption>
  </figure>
  </div>
</details>

<details>
  <summary><strong>SQ5: Natural Groups of Jobs (k-means)</strong></summary>
  <div>
  <figure style="margin: 20px 0;">
    <img src="images/09_sq5_clusters.png" alt="k-means clusters of occupations by exposure, usage, wage and education" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Four clusters, chosen with an elbow plot.
      <span style="display:block; margin-top:4px;"><a href="images/09_sq5_clusters.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <table>
    <thead><tr><th scope="col">Cluster</th><th scope="col">Jobs</th><th scope="col">Workers</th><th scope="col">Median wage</th></tr></thead>
    <tbody>
      <tr><td>Hands-on, low exposure</td><td>366</td><td>66.5M</td><td>$48,745</td></tr>
      <tr><td>Exposed mid-wage jobs, light use</td><td>211</td><td>29.7M</td><td>$76,690</td></tr>
      <tr><td>AI in use now</td><td>111</td><td>36.1M</td><td>$77,440</td></tr>
      <tr><td>High-paid professionals, little use yet</td><td>62</td><td>7.9M</td><td>$148,750</td></tr>
    </tbody>
  </table>
  </div>
</details>

<details>
  <summary><strong>Conclusions &amp; Limitations</strong></summary>
  <div>
  <ul>
    <li>Exposure is mostly on paper so far: exposed jobs pay more, mainly because they need degrees, but over half of jobs show no AI use yet.</li>
    <li>Real use today is in mid-wage office, tech and service work.</li>
    <li><strong>Limitations:</strong> exposure is not job loss; usage data comes from one AI platform; 58 newer occupations had no exposure score after code conversion; one snapshot in time, so association, not cause.</li>
    <li><strong>Next steps:</strong> add BLS 2024–34 projections, track usage across later index releases, and weight models by employment.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Files &amp; Sources</strong></summary>
  <div>
  <ul>
    <li><a href="code/ai_and_jobs_analysis.R">R script</a>: raw data to every number and chart in the presentation, run top to bottom</li>
    <li>Felten, E., Raj, M., &amp; Seamans, R. (2021, 2023). AI Occupational Exposure (AIOE) data, <a href="https://github.com/AIOE-Data/AIOE">github.com/AIOE-Data/AIOE</a></li>
    <li>U.S. Bureau of Labor Statistics. Occupational Employment and Wage Statistics, May 2025; 2010-to-2018 SOC crosswalk</li>
    <li>Anthropic Economic Index (2025–2026), Hugging Face</li>
    <li>National Center for O*NET Development. O*NET 31.0 database</li>
  </ul>
  </div>
</details>
