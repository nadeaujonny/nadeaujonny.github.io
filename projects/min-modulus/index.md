---
layout: default
title: Minimum Modulus Conjecture – Exhaustive Check for n = 8
description: "Exhaustive computer verification of Fonollosa's minimum-modulus conjecture (arXiv 2607.08366) for n = 8, one step past the range the paper certified, plus a proof by search that the known extremal set is unique (up to affine maps) for every n ≤ 8."
stack:
  - C
  - Python
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Minimum Modulus Conjecture – Exhaustive Check for n = 8</h1>

<blockquote>
  <p>A July 2026 paper by J. A. R. Fonollosa conjectures the smallest modulus N for which a set of n residues can have a "unique multiset sum", and certifies it by solver only up to n = 7. I wrote an exhaustive search that settles <strong>n = 8</strong> (no valid set below N = 248, as conjectured) and shows that for every n ≤ 8 the extremal set is <strong>unique up to affine maps</strong>, which the paper only observed from its searches.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Source" text="Code, results and checks: <a href='https://github.com/nadeaujonny/wowii-search/tree/main/fonollosa-min-modulus'>github.com/nadeaujonny/wowii-search</a> · reported to the author: <a href='https://github.com/jarfo/min-modulus/issues/1'>jarfo/min-modulus#1</a>" %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>

  <div>
  <ul>
    <li>A set A of n residues mod N is <strong>valid</strong> if adding up its n elements once each is the only way to reach that sum with n elements (repeats allowed).</li>
    <li>Conjecture (Fonollosa, arXiv 2607.08366): no n-set is valid when N &lt; 2ⁿ − 2^⌊log₂ n⌋. The paper proves the bound is reached and has solver certificates for n ≤ 7. The problem is also listed, as open, in Google DeepMind's Formal Conjectures repository.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>
  <table>
    <thead><tr><th>n</th><th>Minimum valid N</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td>2–7</td><td>2, 6, 12, 28, 60, 124</td><td>re-verified by an independent exhaustive method</td></tr>
      <tr><td><strong>8</strong></td><td><strong>248</strong></td><td><strong>new: exhaustive, no valid set for any N &lt; 248</strong></td></tr>
    </tbody>
  </table>
  <ul>
    <li><strong>Uniqueness:</strong> for every n ≤ 8, each valid set at the minimum is an affine image (x ↦ ux + c) of the super-increasing set {0, 1, 3, 7, …}.</li>
    <li><strong>Side observation:</strong> the valid moduli are not an interval; for n = 4, 5, 6 the minimum + 1 is never valid.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>
  <ul>
    <li>Reduced the search with two symmetries (validity is preserved by subsets and by affine maps), so each candidate set can be normalised to contain 0 and the smallest gcd step.</li>
    <li>Incremental validity test with bitsets of reachable sum differences; n = 8 took about 25 minutes on two laptop cores.</li>
    <li>Cross-checked against an independent Python brute force on 17 cases and against the plain (unreduced) search for small n.</li>
    <li>n = 9 would take about 100 hours with this method; a sharper reduction is needed.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the problem and directed the work; search code and checks written with Claude (Anthropic).</td></tr>
      <tr><th scope="row">Status</th><td>Completed 2026-11-30; code published and the author notified (no reply yet).</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>
  </div>
</details>
