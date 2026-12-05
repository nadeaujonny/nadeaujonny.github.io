---
layout: default
title: Paper Checks – Do Published Results Match Their Own Numbers?
description: "An automated p-value consistency screen of 6,338 open-access psychology papers (39,206 reported test results), hand review of every serious flag, and a reproduction of one flagged paper from the authors' posted data."
stack:
  - Python
  - pandas
  - SciPy
  - lxml
  - R (lme4, mice)
  - NCBI E-utilities
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Paper Checks – Do Published Results Match Their Own Numbers?</h1>

<blockquote>
  <p>Peer reviewers rarely re-run the arithmetic. I built a screen that pulls every reported test result (t, F, r, χ², z) out of 6,338 open-access psychology papers, recomputes each p-value, and flags results reported as significant that don't compute that way. 10.9% of 39,206 results disagreed with their own p-value. Reading the serious flags by hand cut 108 alarms down to one paper worth a full check: its main experiment reproduced exactly from the authors' data, but the anxiety finding in its abstract does not hold up on the paper's own numbers.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Source" text="Code, tests and write-ups: <a href='https://github.com/nadeaujonny/paper-checks'>github.com/nadeaujonny/paper-checks</a>" %}
</div>


<details open>
  <summary><strong>The Question</strong></summary>

  <div>

  <h3>How often do published results disagree with themselves, and does it matter?</h3>
  <ul>
    <li><strong>A test result carries its own check.</strong> "t(28) = 2.20, p = .036" can be verified with one line of code: the t-value and degrees of freedom fix the p-value.</li>
    <li><strong>Where nobody re-runs the analysis.</strong> Top political science and economics journals now re-run authors' code before publishing, and a 2026 study found about 94% of those papers reproduce. Most journals don't, so I screened five large open-access ones: Scientific Reports, PLOS One, Frontiers in Psychology, BMC Psychology and Royal Society Open Science.</li>
    <li><strong>Only papers that share data.</strong> The pool was every 2023–26 open-access paper in these journals that links to the Open Science Framework (3,216 from 2025–26, then 3,122 from 2023–24), so a flagged result could be checked against raw data.</li>
  </ul>

  </div>
</details>

<details>
  <summary><strong>Method</strong></summary>

  <div>

  <h3>1. Collect the papers</h3>
  <p>Full texts of 6,338 papers from PubMed Central through NCBI's E-utilities API, in two rounds.</p>

  <h3>2. Extract and recompute</h3>
  <p>Regular expressions pull every APA-style result with its reported p-value from the article body. Each p is recomputed with SciPy. A result counts as consistent if any rounding of the printed statistic and p-value could make them agree, so a correctly rounded "p = .050" is not flagged.</p>

  <h3>3. Remove the usual false alarms</h3>
  <p>Results are skipped when the nearby text mentions one-tailed tests, corrections (Greenhouse–Geisser, Bonferroni and others) equivalence tests or permutation tests. χ² fit indices, p-values in scientific notation and meta-analyses (whose pooled effects use the number of studies as degrees of freedom) are also skipped. The first version misread "p = 1.2 × 10⁻⁶" as "p = 1"; fixing that removed dozens of fake flags.</p>

  <h3>4. Test the checker</h3>
  <p>Hand-built cases with known answers, including the tricky ones: a borderline p = .050 that is actually right, and a one-tailed test that only looks wrong.</p>

  <h3>5. Read every serious flag by hand</h3>
  <p>A flag is a result reported as significant (p ≤ .05) that recomputes to p ≥ .10. Each one was read in context and checked against the paper's other numbers: effect sizes, confidence intervals and power.</p>

  <h3>6. Reproduce from the authors' data</h3>
  <p>For flags that touch a reported finding, re-run the analysis from the posted data, in Python or with the authors' own R code.</p>

  </div>
</details>

<details>
  <summary><strong>Results</strong></summary>

  <div>

  <table>
    <thead><tr><th>Journal</th><th>Results</th><th>Papers</th><th>Inconsistent</th></tr></thead>
    <tbody>
      <tr><td>Scientific Reports</td><td>15,007</td><td>1,022</td><td>11.7%</td></tr>
      <tr><td>PLOS One</td><td>13,883</td><td>1,022</td><td>11.0%</td></tr>
      <tr><td>Frontiers in Psychology</td><td>8,258</td><td>665</td><td>9.9%</td></tr>
      <tr><td>BMC Psychology</td><td>1,442</td><td>125</td><td>8.9%</td></tr>
      <tr><td>Royal Society Open Science</td><td>616</td><td>62</td><td>8.0%</td></tr>
      <tr><td><strong>All</strong></td><td><strong>39,206</strong></td><td><strong>2,896</strong></td><td><strong>10.9%</strong></td></tr>
    </tbody>
  </table>
  <p>The rate was the same in both rounds: 10.8% for 2025–26 and 11.0% for 2023–24.</p>

  <h3>From 108 flags to one finding</h3>
  <ul>
    <li><strong>108 serious flags in 70 papers</strong> after the automatic filters.</li>
    <li><strong>Most were harmless slips:</strong> a t-value copied from the standard-error column, swapped degrees of freedom, or a p-value typo in a sentence that concludes "not significant" anyway. The effect sizes confirmed the paper's conclusion each time.</li>
    <li><strong>One convincing alarm was false:</strong> the authors' posted R output showed the p-value was right and only the degrees of freedom in the text were a typo.</li>
    <li><strong>Two could not be checked:</strong> one trial's data statement promised public data on publication, but the project is still private; another's data cannot be shared under Swedish law.</li>
  </ul>

  <h3>The one that held up: startle and anxiety (Scientific Reports, 2025)</h3>
  <ul>
    <li><strong>The main experiment reproduces exactly</strong> from the authors' posted data: difficulty F(1,33) = 123.02 (reported 123), interaction F = 9.77 (9.8), follow-up t(33) = −2.96 (−2.96), with matching effect sizes.</li>
    <li><strong>The anxiety results do not add up.</strong> Three effects are reported as significant, but their F-values give p = .135, .123 and .063. The paper's own power figures agree with the F-values, not the printed p-values.</li>
    <li><strong>They also miss the paper's own bar.</strong> The Methods set α = .007 for these exploratory tests, so two of them would fail even at the printed p-values.</li>
    <li><strong>The abstract relies on them:</strong> "higher trait-anxiety was associated with lower task performance."</li>
  </ul>
  <p>The posted data doesn't include anxiety scores, so only the authors can say which printed number is wrong; I emailed them the questions. The full note is <a href="https://github.com/nadeaujonny/paper-checks/blob/main/startle-fnirs-2025/NOTES.md">on GitHub</a>.</p>

  <h3>A flag that turned out fine: infant brain rhythms (Scientific Reports, 2024)</h3>
  <p>One flagged result in a study of 6-month-olds printed an F-value that couldn't give its p-value. The authors posted their data and R script, so I re-ran their models: every statistic matches, and the odd F-value had been copied from the next row of the output table. The finding stands. <a href="https://github.com/nadeaujonny/paper-checks/blob/main/infant-paf-2024/NOTES.md">Full note</a>.</p>

  <h3>First confirmed correction</h3>
  <p>The parenting-intervention trial flagged in round 1 printed a stress result whose F-value couldn't produce its p-value. I emailed the authors; the next day they checked their raw data, confirmed the F-value was a typo (the correct F gives p ≈ .04, so the finding stands), made their data public the same day, and are requesting a correction from the journal. I then re-ran their analysis from the raw data four ways (complete cases, their imputation procedure over 20 seeds, standard D2 pooling over 50 imputations, and a mixed model): the stress effect is significant every time (p = .003 to .013). A reporting error, fixed; a finding that holds. <a href="https://github.com/nadeaujonny/paper-checks/blob/main/parenting-rct-2026/NOTES.md">Full note</a>.</p>

  <h3>A sharper check: p-values versus confidence intervals</h3>
  <p>A 95% confidence interval that includes "no effect" can't come with p &lt; .05. A second checker compares the two for every "estimate, 95% CI, p" it finds, allowing for rounding. Across 36,161 papers, including 22,880 medical papers from JAMA Network Open, BMJ Open, PLOS Medicine, BMC Medicine, eClinicalMedicine and Lancet Regional Health – Americas, it read 20,295 estimates and flagged 21, about 1 in 1,000. Hand review found typos and false alarms in most of them and four real conflicts, where a paper calls a result significant although its own interval includes "no effect". The authors are being asked about each one before it is named here.</p>

  <h3>A third check: counts versus percentages</h3>
  <p>"34/120 (28.3%)" has to add up. A third checker recomputes every count-and-percentage pair in the abstract and main text, allowing for rounding and skipping survey-weighted and model-based figures. Across 3,543 papers it read 24,392 pairs: 4.6% can't be reproduced exactly, and 284 are off by a full percentage point or more. In a random sample of those, about three in four are plain copying slips, such as "5% (1/4)". These rarely change a conclusion, since the percentage usually agrees with the paper's other numbers and the count is the mistyped part, but they show how much unchecked arithmetic reaches print.</p>

  <h3>A second field: sports and exercise science</h3>
  <p>The same screen on 6,943 open-access sports-science papers (2024–26) found the same 11.0% inconsistency rate, but a bigger problem: only 13.7% of these papers report even one full test statistic, against 45.7% in the psychology pool. Most results in the field can't be checked from the paper at all. (The psychology pool was limited to papers that share data, so it likely overstates the gap, but not by a factor of three.)</p>

  <h3>Honest framing</h3>
  <p>Nothing here suggests misconduct. A 10.9% inconsistency rate matches the roughly 10% that the statcheck project found across about 258,000 p-values in psychology journals (Nuijten et al., 2016), and nearly all of it is typos. The point of the project is the funnel: cheap automated screening, then careful human checking, so that the rare result that matters gets found without accusing anyone over a typo. The per-paper flag list is not published for that reason.</p>

  </div>
</details>

<details>
  <summary><strong>Verification</strong></summary>

  <div>
  <ul>
    <li>Checker tested on hand-built cases with known answers before use.</li>
    <li>Published code re-run on the same papers to produce every number on this page.</li>
    <li>Every serious flag read in context; each conclusion checked against at least one other number in the paper.</li>
    <li>Reproduction compared line by line with the paper's reported statistics.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>

  <h3>Project Facts</h3>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the approach and targets, reviewed flags and write-ups; code written with Claude (Anthropic).</td></tr>
      <tr><th scope="row">Status</th><td>Five screening rounds (36,161 papers), three checks, two reproductions and one author-confirmed correction (December 2026).</td></tr>
      <tr><th scope="row">Compute</th><td>A laptop and a 2-core cloud workspace</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Data acquisition at scale:</strong> 6,338 full-text documents through a public API, parsed from XML</li>
    <li><strong>Text extraction:</strong> regular expressions robust to real-world formatting (Unicode minus signs, scientific notation, comma decimals, numbers split by stray spaces)</li>
    <li><strong>Statistics:</strong> t, F, χ² and correlation tests, rounding intervals, observed power, repeated-measures ANOVA and generalized η²</li>
    <li><strong>Skepticism about my own output:</strong> reading flags by hand and discarding a convincing false alarm</li>
    <li><strong>Reproducibility:</strong> re-running a published analysis from raw data and documenting every difference</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/paper-checks">github.com/nadeaujonny/paper-checks</a></p>

  </div>
</details>
