---
layout: default
title: Paper Checks – Do Published Results Match Their Own Numbers?
description: "An automated p-value consistency screen of 3,216 open-access psychology papers (19,060 reported test results), hand review of every serious flag, and a reproduction of one flagged paper from the authors' posted data."
stack:
  - Python
  - pandas
  - SciPy
  - lxml
  - NCBI E-utilities
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Paper Checks – Do Published Results Match Their Own Numbers?</h1>

<blockquote>
  <p>Peer reviewers rarely re-run the arithmetic. I built a screen that pulls every reported test result (t, F, r, χ², z) out of 3,216 open-access psychology papers, recomputes each p-value, and flags results reported as significant that don't compute that way. 11% of 19,060 results disagreed with their own p-value. Reading every serious flag by hand cut 64 alarms down to one paper worth a full check: its main experiment reproduced exactly from the authors' data, but the anxiety finding in its abstract does not hold up on the paper's own numbers.</p>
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
    <li><strong>Only papers that share data.</strong> The pool was every 2025–26 open-access paper in these journals that links to the Open Science Framework, so a flagged result could be checked against raw data.</li>
  </ul>

  </div>
</details>

<details>
  <summary><strong>Method</strong></summary>

  <div>

  <h3>1. Collect the papers</h3>
  <p>Full texts of 3,216 papers from PubMed Central through NCBI's E-utilities API (about 530 MB of XML).</p>

  <h3>2. Extract and recompute</h3>
  <p>Regular expressions pull every APA-style result with its reported p-value from the article body. Each p is recomputed with SciPy. A result counts as consistent if any rounding of the printed statistic and p-value could make them agree, so a correctly rounded "p = .050" is not flagged.</p>

  <h3>3. Remove the usual false alarms</h3>
  <p>Results are skipped when the nearby text mentions one-tailed tests, corrections (Greenhouse–Geisser, Bonferroni and others) or equivalence tests. χ² fit indices from factor analyses and p-values in scientific notation are also skipped. The first version misread "p = 1.2 × 10⁻⁶" as "p = 1"; fixing that removed dozens of fake flags.</p>

  <h3>4. Test the checker</h3>
  <p>Hand-built cases with known answers, including the tricky ones: a borderline p = .050 that is actually right, and a one-tailed test that only looks wrong.</p>

  <h3>5. Read every serious flag by hand</h3>
  <p>A flag is a result reported as significant (p ≤ .05) that recomputes to p ≥ .10. Each one was read in context and checked against the paper's other numbers: effect sizes, confidence intervals and power.</p>

  <h3>6. Reproduce from the authors' data</h3>
  <p>For flags that touch a headline claim, re-run the analysis from the posted data.</p>

  </div>
</details>

<details>
  <summary><strong>Results</strong></summary>

  <div>

  <table>
    <thead><tr><th>Journal</th><th>Results</th><th>Papers</th><th>Inconsistent</th></tr></thead>
    <tbody>
      <tr><td>Scientific Reports</td><td>7,135</td><td>514</td><td>11.8%</td></tr>
      <tr><td>PLOS One</td><td>6,352</td><td>478</td><td>11.1%</td></tr>
      <tr><td>Frontiers in Psychology</td><td>4,028</td><td>327</td><td>10.4%</td></tr>
      <tr><td>BMC Psychology</td><td>1,144</td><td>91</td><td>9.1%</td></tr>
      <tr><td>Royal Society Open Science</td><td>401</td><td>32</td><td>7.7%</td></tr>
      <tr><td><strong>All</strong></td><td><strong>19,060</strong></td><td><strong>1,442</strong></td><td><strong>11.0%</strong></td></tr>
    </tbody>
  </table>

  <h3>From 64 flags to one finding</h3>
  <ul>
    <li><strong>64 serious flags in 35 papers</strong> after the automatic filters.</li>
    <li><strong>Most were harmless slips:</strong> a t-value copied from the standard-error column, swapped degrees of freedom, or a p-value typo in a sentence that concludes "not significant" anyway. The effect sizes confirmed the paper's conclusion each time.</li>
    <li><strong>One convincing alarm was false:</strong> the authors' posted R output showed the p-value was right and only the degrees of freedom in the text were a typo.</li>
    <li><strong>One paper's data could not be checked:</strong> its data statement promised public data on publication, but the project is still private.</li>
  </ul>

  <h3>The one that held up: startle and anxiety (Scientific Reports, 2025)</h3>
  <ul>
    <li><strong>The main experiment reproduces exactly</strong> from the authors' posted data: difficulty F(1,33) = 123.02 (reported 123), interaction F = 9.77 (9.8), follow-up t(33) = −2.96 (−2.96), with matching effect sizes.</li>
    <li><strong>The anxiety results do not add up.</strong> Three effects are reported as significant, but their F-values give p = .135, .123 and .063. The paper's own power figures agree with the F-values, not the printed p-values.</li>
    <li><strong>They also miss the paper's own bar.</strong> The Methods set α = .007 for these exploratory tests, so two of them would fail even at the printed p-values.</li>
    <li><strong>The abstract relies on them:</strong> "higher trait-anxiety was associated with lower task performance."</li>
  </ul>
  <p>The posted data doesn't include anxiety scores, so only the authors can say which printed number is wrong. The full note is <a href="https://github.com/nadeaujonny/paper-checks/blob/main/startle-fnirs-2025/NOTES.md">on GitHub</a>.</p>

  <h3>Honest framing</h3>
  <p>Nothing here suggests misconduct. An 11% inconsistency rate matches the roughly 10% that the statcheck project found across about 258,000 p-values in psychology journals (Nuijten et al., 2016), and nearly all of it is typos. The point of the project is the funnel: cheap automated screening, then careful human checking, so that the rare result that matters gets found without accusing anyone over a typo. The per-paper flag list is not published for that reason.</p>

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
      <tr><th scope="row">Status</th><td>Round 1 screened and one paper reproduced on 2026-12-03. Authors to be contacted; more rounds (older papers, checks of reported means) planned.</td></tr>
      <tr><th scope="row">Compute</th><td>A laptop and a 2-core cloud workspace</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Data acquisition at scale:</strong> 3,216 full-text documents through a public API, parsed from XML</li>
    <li><strong>Text extraction:</strong> regular expressions robust to real-world formatting (Unicode minus signs, scientific notation, comma decimals)</li>
    <li><strong>Statistics:</strong> t, F, χ² and correlation tests, rounding intervals, observed power, repeated-measures ANOVA and generalized η²</li>
    <li><strong>Skepticism about my own output:</strong> reading flags by hand and discarding a convincing false alarm</li>
    <li><strong>Reproducibility:</strong> re-running a published analysis from raw data and documenting every difference</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/paper-checks">github.com/nadeaujonny/paper-checks</a></p>

  </div>
</details>
