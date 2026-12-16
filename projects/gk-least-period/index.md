---
layout: default
title: Least Period of the Andrews–El Bachraoui Functions
description: "A 6-page note settling a question left open in a December 2026 paper: the exact least period of the two-color partition functions G_k, proved for every k, with a new q-series identity for the lower bound."
stack:
  - Python
  - q-series
  - LaTeX
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Least Period of the Andrews–El Bachraoui Functions</h1>

<blockquote>
  <p>A December 2026 paper by George Andrews and Mohamed El Bachraoui proved that a family of partition functions G<sub>k</sub> has periodic coefficients, and noted that the true (least) period can be smaller than the one they proved, without saying what it is. I found the exact least period from data, then <strong>proved it for every k</strong>.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Note" text="<a href='least-period-gk.pdf'>The least period of the Andrews–El Bachraoui functions G_k (PDF, 6 pages)</a> · <a href='verification-code.zip'>verification code (zip)</a>" %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>

  <div>
  <ul>
    <li>The functions G<sub>k</sub>(q) come from two-color partitions and are built by a simple recurrence. Andrews and El Bachraoui (arXiv:2612.08279) proved their coefficients repeat with period 2N<sub>k</sub>, where N<sub>k</sub> = lcm(1, 3, 5, …, 2k − 3).</li>
    <li>In their Remark 1 they point out that this need not be the smallest period. For k = 5 the coefficients repeat every 70 terms, not 210. They leave the least period open.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>
  <ul>
    <li><strong>Theorem:</strong> for every k ≥ 2 the least period is <strong>2 · lcm{ m odd : k − 1 ≤ m ≤ 2k − 3 }</strong>. For k = 5 that is 2 · lcm(5, 7) = 70, as in the paper.</li>
    <li>The gap from the paper's bound grows quickly: for k = 11 the least period is 1,385,670 against 29,099,070.</li>
    <li><strong>A q-series identity</strong> used for the lower bound, proved by a short q-binomial argument: Σ<sub>n≤M</sub> (−1)<sup>n</sup> q<sup>n²</sup> [M choose n]<sub>q</sub> / (−q; q)<sub>n</sub> = 1 / (−q; q)<sub>M</sub>.</li>
  </ul>
  <table>
    <thead><tr><th>k</th><th>Paper's period 2N<sub>k</sub></th><th>Least period</th></tr></thead>
    <tbody>
      <tr><td>5</td><td>210</td><td>70</td></tr>
      <tr><td>7</td><td>6,930</td><td>1,386</td></tr>
      <tr><td>9</td><td>90,090</td><td>12,870</td></tr>
      <tr><td>11</td><td>29,099,070</td><td>1,385,670</td></tr>
      <tr><td>12</td><td>29,099,070</td><td>9,699,690</td></tr>
    </tbody>
  </table>
  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>
  <ul>
    <li>Computed the coefficients exactly for k ≤ 12 and found the least period for each, which suggested the formula.</li>
    <li>Upper bound: tracked, through the recurrence, which poles at roots of unity are created and which cancel.</li>
    <li>Lower bound: the identity above shows that the pole at each primitive m-th root of unity with k − 1 ≤ m ≤ 2k − 3 really survives.</li>
    <li>A separate review re-checked the proof and the computations with its own code. The exact pole set (a stronger statement) is verified for k ≤ 18 and left as a conjecture.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the problem and directed the work; proofs, code and checks written with Claude (Anthropic), as the note says.</td></tr>
      <tr><th scope="row">Status</th><td>Note completed December 2026. Not yet submitted to a journal.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>
  </div>
</details>
