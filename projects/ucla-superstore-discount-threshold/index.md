---
layout: default
title: "Where Discounting Stops Paying – Superstore Discount Threshold (UCLA Extension)"
description: "Final project for UCLA Extension COM SCI X 450.00: a profitability threshold analysis of 9,994 retail order lines in Python and Excel, with ANOVA, OLS regression and a discount-cap recommendation."
stack:
  - Python
  - pandas
  - matplotlib
  - SciPy
  - statsmodels
  - Excel
  - Power Query
  - Analysis ToolPak
---

<a href="/projects/#ucla-data-science" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Where Discounting Stops Paying – Superstore Discount Threshold</h1>

<blockquote>
  <p>At what discount level does an order line stop being profitable, and which products are being discounted past that point? Average profit per line is positive through the 20% discount tier and negative at every tier above it. 1,393 lines (13.9%) sit past that threshold and produce −$135,376 in profit, against $286,397 for the whole company.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Course" text="Final project, COM SCI X 450.00 Data Science Fundamentals, UCLA Extension (Summer 2026). Part of the <a href='/projects/ucla-data-science/'>UCLA Extension Data Science Certificate</a>." %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>
  <div>
  <ul>
    <li><strong>First instinct, rejected:</strong> "Do discounts increase profit enough to justify the margin hit?" is a causal question. The data has no random assignment and no counterfactual, so it can't answer it.</li>
    <li><strong>What the data can support:</strong> a descriptive threshold question. It is fully answerable with the data on hand and still leads to an action: a specific discount ceiling aimed at specific products.</li>
    <li><strong>Why it matters:</strong> discount policy is a lever a manager actually controls.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Data &amp; Preparation</strong></summary>
  <div>
  <ul>
    <li><strong>Dataset:</strong> Superstore (Kaggle), 9,994 U.S. retail order lines × 21 columns, 2014–2017. Profit ranges from −$6,600 to +$8,400; discount has 12 tiers from 0% to 80%.</li>
    <li><strong>Dates loaded as text:</strong> converted with <code>pd.to_datetime()</code>. Left as text, an alphabetical sort puts 1/5/2017 before 11/8/2016, silently.</li>
    <li><strong>Postal code loaded as an integer:</strong> cast to string. It is an identifier, not a quantity.</li>
    <li><strong>Missing values checked, not assumed:</strong> zero across all rows and columns. <code>Country</code> held one value throughout and was dropped.</li>
    <li><strong>1,871 loss-making lines kept:</strong> they are real transactions, not errors. Removing 18.7% of the data would have deleted the finding.</li>
    <li><strong>Unit of analysis:</strong> one row is one order line, not one order (9,994 lines across 5,009 orders; 49% of multi-line orders mix discount rates).</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>What the Data Shows</strong></summary>
  <div>

  <figure style="margin: 20px 0;">
    <img src="images/fig1_profit_by_tier.png" alt="Bar chart of mean profit per order line by discount tier, positive through 20% and negative above it" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Mean profit per order line by discount tier. Positive through 20%, negative at every tier above. Losses deepen through 50%, then partly recover.
      <span style="display:block; margin-top:4px;"><a href="images/fig1_profit_by_tier.png">Open full-size</a></span>
    </figcaption>
  </figure>

  <figure style="margin: 20px 0;">
    <img src="images/fig2_subcategory_split.png" alt="Profit above and below the 20% threshold within each product sub-category" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Splitting each sub-category above and below the threshold: the effect holds across the catalog, not just one product line.
      <span style="display:block; margin-top:4px;"><a href="images/fig2_subcategory_split.png">Open full-size</a></span>
    </figcaption>
  </figure>

  </div>
</details>

<details>
  <summary><strong>Testing the Difference</strong></summary>
  <div>
  <ul>
    <li><strong>One-way ANOVA</strong> across the 12 discount tiers in Python (<code>scipy.stats.f_oneway</code>), then reproduced independently in Excel's Analysis ToolPak. Both returned <strong>F = 59.63</strong> on 11 and 9,982 degrees of freedom.</li>
    <li><strong>OLS regression</strong> (statsmodels): Profit ~ Discount + Quantity + Sales. Discount coefficient −233.46, R² = 0.273.</li>
    <li><strong>Why the tier table carries the finding, not the coefficient:</strong> the residuals cluster by discount level instead of scattering. A straight line through a curve understates the effect.</li>
  </ul>

  <figure style="margin: 20px 0;">
    <img src="images/fig3_residuals.png" alt="Regression residuals clustering by discount level" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      Residuals cluster by discount tier, which shows the linear model is mis-specified for this shape.
      <span style="display:block; margin-top:4px;"><a href="images/fig3_residuals.png">Open full-size</a></span>
    </figcaption>
  </figure>

  <figure style="margin: 20px 0;">
    <img src="images/excel_fig1_data.png" alt="Excel workbook with the tier pivot and ANOVA layout used to verify the Python results" loading="lazy" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px;">
    <figcaption style="font-size: 0.95em; color: #555; margin-top: 8px;">
      The Excel verification workbook (Power Query load, PivotTables by tier and sub-category, ToolPak ANOVA).
      <span style="display:block; margin-top:4px;"><a href="images/excel_fig1_data.png">Open full-size</a></span>
    </figcaption>
  </figure>
  </div>
</details>

<details open>
  <summary><strong>Findings &amp; Recommendations</strong></summary>
  <div>
  <table>
    <tbody>
      <tr><th scope="row">20%</th><td>The threshold. Average profit per line is positive at or below 20% and negative at every tier above it.</td></tr>
      <tr><th scope="row">13.9%</th><td>Share of order lines discounted past the threshold (1,393 of 9,994).</td></tr>
      <tr><th scope="row">−$135,376</th><td>Total profit from those lines, equal to about 47% of the $286,397 the company earns overall.</td></tr>
    </tbody>
  </table>
  <ol>
    <li><strong>Cap standard discounting at 20%.</strong> Approvals above it should be an exception with a named owner, not a default.</li>
    <li><strong>Start with four sub-categories.</strong> Binders (37.2% average discount), Machines (30.6%), Tables (26.1%) and Bookcases (21.1%) are the only ones averaging above the threshold. Tables and Bookcases lose money overall.</li>
    <li><strong>Run a pricing test before scaling.</strong> This analysis shows association, not cause. A controlled test on one sub-category would show whether volume holds at a lower discount.</li>
  </ol>
  </div>
</details>

<details>
  <summary><strong>Limitations</strong></summary>
  <div>
  <ul>
    <li><strong>Selection, not assignment:</strong> nobody randomized which products got discounted; slow movers and low-margin items are likely candidates.</li>
    <li><strong>Thin tiers:</strong> the 45% tier has 11 lines and the 32% tier has 27, so those means are unstable.</li>
    <li><strong>Unequal variances:</strong> group variances range from 3,690 to 299,707, which violates an ANOVA assumption. The effect size survives it; the exact p-value shouldn't be over-read.</li>
    <li><strong>Unexplained recovery</strong> at 60–80% discount. I have no established cause for it and haven't invented one.</li>
    <li><strong>No cost data:</strong> profit is supplied rather than derived from COGS, so the analysis can locate the loss but not explain where in the margin it starts.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Files</strong></summary>
  <div>
  <ul>
    <li><a href="code/superstore_discount_threshold.ipynb">Jupyter notebook</a>: audit, preparation, tier table, sub-category split, ANOVA, regression and charts</li>
    <li><a href="files/superstore_discount_threshold_slides.pdf">Presentation slides (PDF, 10 slides)</a></li>
    <li>Data: <a href="https://www.kaggle.com/datasets/vivek468/superstore-dataset-final">Superstore dataset (Kaggle)</a></li>
  </ul>
  </div>
</details>
