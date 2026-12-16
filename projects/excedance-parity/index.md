---
layout: default
title: Excedance Parity of Partitions – A Published Remark Disproved
description: "A 9-page note showing that a remark in a 2026 Andrews–Hopkins paper is false: the even-minus-odd excedance count D(n) turns negative at n = 28 and changes sign infinitely often. Includes an exact asymptotic formula proved by the circle method."
stack:
  - Python
  - q-series
  - LaTeX
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Excedance Parity of Partitions – A Published Remark Disproved</h1>

<blockquote>
  <p>In an October 2026 paper, George Andrews and Brian Hopkins counted partitions by their number of "excedances" and remarked that computations suggest the even-minus-odd difference stays positive from n = 12 on. It doesn't. The difference turns negative at <strong>n = 28</strong>, and I proved it <strong>changes sign infinitely often</strong>, with an exact asymptotic formula that predicts where every sign change falls.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Note" text="<a href='excedance-parity.pdf'>The excedance parity of integer partitions changes sign infinitely often (PDF, 9 pages)</a> · <a href='verification-code.zip'>verification code (zip)</a>" %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>

  <div>
  <ul>
    <li>A <strong>partition</strong> of n writes n as a sum of positive whole numbers in decreasing order, like 7 = 3 + 2 + 2.</li>
    <li>An <strong>excedance</strong> of a partition λ₁ ≥ λ₂ ≥ … is a position i where λᵢ &gt; i. The idea comes from permutations, where it is a classic statistic.</li>
    <li>Let D(n) be the number of partitions of n with an even number of excedances minus the number with an odd number.</li>
    <li>Andrews and Hopkins (arXiv:2611.00435) listed D(n) for n ≤ 15 and wrote: "Computations suggest that the difference remains positive for n ≥ 12."</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>
  <ul>
    <li><strong>The remark fails:</strong> D(n) is positive exactly for 12 ≤ n ≤ 27, and D(28) = −18. The sign then flips in longer and longer blocks: changes at n = 28, 51, 81, 117, 161, 210, … (41 changes up to n = 6,000).</li>
    <li><strong>Infinitely many sign changes, proved:</strong> D(n) is positive for infinitely many n and negative for infinitely many n.</li>
    <li><strong>Exact asymptotics:</strong> D(n) = Re[ i√V · e<sup>2√(Vn)</sup> / (π n √(2 − 2i)) ] · (1 + O(n<sup>−1/4</sup>)), with V = π²/24 − 2iG and G Catalan's constant. The square roots of the sign-change points are spaced about 1.8345 apart, matching the data.</li>
    <li><strong>A new identity</strong> drives the proof: the generating function of D(n) equals −[z¹] (z; q)<sub>∞</sub>(−q/z; q)<sub>∞</sub>.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>
  <ul>
    <li>Computed D(n) four independent ways (brute-force enumeration, the Durfee-square generating function, the paper's Corollary 7, and the new identity); all agree and reproduce the paper's Table 1.</li>
    <li>Proof: the saddle-point method applied twice, first in z at z = ±i and then in q, with a full circle-method argument (complex saddle bounds near q = 1 plus a lattice-sum bound on the rest of the circle).</li>
    <li>A separate review re-derived the proof and repeated the computations with its own code; it found no errors.</li>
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
