---
layout: default
title: "Do Expensive Colleges Pay Off? – College Scorecard EDA (UCLA Extension)"
description: "Individual project for UCLA Extension COM SCI X 450.2: exploratory analysis in R of cost, net price, earnings and debt at 1,546 U.S. four-year colleges from the Department of Education's College Scorecard."
stack:
  - R
  - base R graphics
  - Linear regression
  - College Scorecard
---

<a href="/projects/#ucla-data-science" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Do Expensive Colleges Pay Off? – College Scorecard EDA</h1>

<blockquote>
  <p>Using the U.S. Department of Education's College Scorecard, I compared what 1,546 four-year colleges charge with what their former students earn. Expensive colleges do pay off more, but mostly at the very top and along a curve, not a straight line. Who a college enrolls matters about as much as what it charges, and for-profit colleges fall short on every measure.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Course" text="Individual project, COM SCI X 450.2 Exploratory Data Analysis and Visualization, UCLA Extension (Fall 2026). Part of the <a href='/projects/ucla-data-science/'>UCLA Extension Data Science Certificate</a>." %}
</div>

<details open>
  <summary><strong>Data &amp; Cleaning</strong></summary>
  <div>
  <p>The most recent institution-level Scorecard file has 6,273 colleges and 3,308 variables. Earnings come from linking federal student aid records to tax records.</p>
  <table>
    <thead><tr><th scope="col">Step</th><th scope="col">Colleges left</th></tr></thead>
    <tbody>
      <tr><td>Raw file</td><td>6,273</td></tr>
      <tr><td>Mainly award bachelor's degrees</td><td>1,947</td></tr>
      <tr><td>50 states + DC</td><td>1,901</td></tr>
      <tr><td>Drop rows missing any variable used</td><td>1,562</td></tr>
      <tr><td>Drop colleges reporting 0% or 100% completion</td><td>1,546</td></tr>
    </tbody>
  </table>
  <ul>
    <li><strong>Privacy-suppressed codes:</strong> debt was coded "PS" at 156 colleges, so R read the column as text. Converted to numbers; the codes became missing values.</li>
    <li><strong>Split column:</strong> net price was stored in separate public and private columns. Combined into one.</li>
    <li><strong>Missing data wasn't random:</strong> colleges missing earnings had a median of 112 undergraduates vs. 1,746 for the rest, so the sample leans toward larger colleges.</li>
    <li><strong>Dropped a broken variable:</strong> "% of former students not working" was 50–90% at the typical college in 7 northeastern states, which isn't believable.</li>
    <li><strong>New variable:</strong> debt as a % of one year's earnings.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>Sticker Price vs. What Students Pay</strong></summary>
  <div>
  <figure style="margin: 20px 0;">
    <img src="images/02_sticker_vs_net_price.png" alt="Bar chart of sticker price vs. net price by school type" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Grants cut the average price by 53% at private nonprofits, 42% at publics and only 23% at for-profits. After aid, for-profits are the most expensive type ($28.3K vs. $25.1K private nonprofit and $14.9K public).
      <span style="display:block; margin-top:4px;"><a href="images/02_sticker_vs_net_price.png">Open full-size</a></span>
    </figcaption>
  </figure>
  </div>
</details>

<details open>
  <summary><strong>Cost vs. Earnings: Fixing the Model</strong></summary>
  <div>
  <figure style="margin: 20px 0;">
    <img src="images/03_cost_vs_earnings.png" alt="Scatter plot of cost vs. earnings by school type with straight-line and smoothed fits" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      r = 0.48. Earnings stay fairly flat up to about $50K in cost, then climb. A straight line gives R² = 0.23 and U-shaped residuals, so it is the wrong model.
      <span style="display:block; margin-top:4px;"><a href="images/03_cost_vs_earnings.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <figure style="margin: 20px 0;">
    <img src="images/04_cost_squared_fit.png" alt="Regression of earnings on cost squared" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Predicted earnings = 47.76 + 0.00401 × cost² (both in $ thousands), R² = 0.26, better than the straight line (0.23) or a log model (0.21). Going from $20K to $40K in cost adds about $4.8K in predicted earnings; $60K to $80K adds about $11.2K.
      <span style="display:block; margin-top:4px;"><a href="images/04_cost_squared_fit.png">Open full-size</a></span>
    </figcaption>
  </figure>
  </div>
</details>

<details>
  <summary><strong>Who Enrolls, and Debt</strong></summary>
  <div>
  <figure style="margin: 20px 0;">
    <img src="images/05_pell_share_vs_earnings.png" alt="Scatter plot of Pell grant share vs. earnings with median and cut-off lines" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Pell share vs. earnings: r = −0.48, as strong as cost. Of colleges with 25% or fewer Pell students, 76% beat the median ($54.3K); of those over 50%, only 19% do.
      <span style="display:block; margin-top:4px;"><a href="images/05_pell_share_vs_earnings.png">Open full-size</a></span>
    </figcaption>
  </figure>
  <figure style="margin: 20px 0;">
    <img src="images/06_debt_vs_earnings.png" alt="Debt compared with earnings by school type" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Median debt-to-earnings: public 39%, private nonprofit 45%, for-profit 62%. Debt above half a year's pay: 14% of publics, 31% of private nonprofits, 69% of for-profits.
      <span style="display:block; margin-top:4px;"><a href="images/06_debt_vs_earnings.png">Open full-size</a></span>
    </figcaption>
  </figure>
  </div>
</details>

<details open>
  <summary><strong>Findings</strong></summary>
  <div>
  <ol>
    <li><strong>Sticker price is misleading.</strong> After grants, private nonprofits cost about $10K more per year than publics, not $28K more.</li>
    <li><strong>Expensive colleges pay off more, but mostly at the top.</strong> Earnings rise along a curve.</li>
    <li><strong>Who a college enrolls matters about as much as its price</strong> (Pell share r = −0.48 vs. cost r = 0.48).</li>
    <li><strong>For-profits fall short across the board:</strong> highest net price, lowest completion (33%), lowest earnings ($40K) and the heaviest debt relative to pay.</li>
  </ol>
  </div>
</details>

<details>
  <summary><strong>Limitations &amp; Next Step</strong></summary>
  <div>
  <ul>
    <li>Associative, not causal: selective, expensive colleges enroll students who would likely earn more anywhere.</li>
    <li>Earnings only cover students who received federal aid, and some chains report one number for every campus.</li>
    <li>Very small colleges are underrepresented, there are only 64 for-profits, and each college counts equally regardless of size.</li>
    <li><strong>Next step:</strong> a multiple regression with cost and Pell share together, to see how much of the cost payoff remains once student mix is accounted for.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Files</strong></summary>
  <div>
  <ul>
    <li><a href="code/project_college_scorecard.R">R script</a>: cleaning, summary statistics, regression and every chart</li>
    <li>Data: <a href="https://collegescorecard.ed.gov/data/">College Scorecard, U.S. Department of Education</a> (Most-Recent-Cohorts-Institution.csv)</li>
  </ul>
  </div>
</details>
