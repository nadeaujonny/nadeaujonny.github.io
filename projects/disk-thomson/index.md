---
layout: default
title: Thomson Problem in a Disk – Checking Published Charge Arrangements
description: "An independent search for the lowest-energy arrangements of N equal charges in a disk. It reproduced every published record from N = 15 to 100, showed that all four improvements claimed in a 2026 paper are the 2023 arrangements relaxed more precisely, and caught and retracted a false positive of my own."
stack:
  - Python
  - NumPy
  - SciPy
  - Numba
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Thomson Problem in a Disk – Checking Published Charge Arrangements</h1>

<blockquote>
  <p>Where should N equal charges sit inside a disk so that their total repulsion energy is as small as possible? A 2023 paper published the best-known arrangements for every N up to 330, and a 2026 paper claimed to beat four of them. My independent search reproduced every record from N = 15 to 100 and showed that all four 2026 "improvements" are the 2023 arrangements relaxed more precisely. I first reported 18 improvements of my own; a stricter convergence check showed they were the same artifact, and I retracted them.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Source" text="Code, configurations and the checker: <a href='https://github.com/nadeaujonny/disk-thomson'>github.com/nadeaujonny/disk-thomson</a>" %}
</div>


<details open>
  <summary><strong>The Question</strong></summary>

  <div>

  <h3>Can a careful search beat a published table of physics records?</h3>
  <ul>
    <li><strong>The Thomson problem</strong> asks how N like charges arrange themselves to minimize their electrostatic energy, the sum of 1/distance over all pairs. On a sphere it dates back to 1904 and is still unsolved for most N.</li>
    <li><strong>In a disk</strong>, most charges crowd onto the rim and the rest form rings and defects inside. Amore and Zarate published the best-known arrangements in 2023. A single follow-up (September 2026) claimed lower energies at four sizes.</li>
    <li><strong>Records are easy to check.</strong> A claimed arrangement is a list of coordinates, and anyone can recompute its energy, so a result here doesn't rest on trust.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>

  <h3>1. A search that decides the rim count by itself</h3>
  <ul>
    <li>Basin hopping: kick a few charges, let the arrangement relax to the nearest minimum, keep the change if the energy drops (or sometimes even if it doesn't, to escape traps). Repeat hundreds of times per size.</li>
    <li>Each charge is written in polar form with its radius limited to [−1, 1]. The optimizer then pushes charges onto the rim on its own, so the number of rim charges is found rather than guessed.</li>
    <li>A first version that fixed the rim count in advance was ten times slower, because random starts kept pushing inner charges out of the disk. Diagnosing that was the main speed-up.</li>
  </ul>

  <h3>2. A fair comparison with the published table</h3>
  <ul>
    <li>Recomputed the energy of every published configuration from its coordinates.</li>
    <li>Relaxed each published arrangement further with the same code before comparing, so a "lower energy" can't just come from more decimal places of convergence.</li>
    <li>First version: relaxed each published arrangement further with the same quasi-Newton code before comparing. This turned out not to be enough (see the correction below).</li>
    <li>Final version: relax both sides to machine precision with Newton's method and the exact Hessian, then compare.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>

  <ul>
    <li><strong>Every published record was reproduced (N = 15–100, 86 sizes).</strong> The search found the same arrangement each time: the same number of rim charges and, after both are relaxed to a true minimum, the same energy (within 1.1 × 10⁻¹² where both converge fully).</li>
    <li><strong>The 2026 follow-up's four improvements are not new arrangements.</strong> Its lower energies at N = 60, 61, 92 and 99 are what you get by relaxing the 2023 coordinates further; the published files are slightly under-converged, by up to 3 × 10⁻⁷.</li>
    <li><strong>N = 70–200 from random starts:</strong> a separate search that used no published coordinates reached the record at 123 of 131 sizes and never beat a record once both sides were fully relaxed.</li>
  </ul>

  <h3>A correction</h3>
  <ul>
    <li><strong>What I first claimed:</strong> lower energies than the records at 18 sizes, by 2 × 10⁻⁹ to 1.2 × 10⁻⁷, published on this page and in the repository on 3 December 2026.</li>
    <li><strong>Why it was wrong:</strong> I compared my arrangements against published ones relaxed by a quasi-Newton optimizer that stops slightly short of the true minimum. On this very flat landscape, that leftover is the size of the "gains".</li>
    <li><strong>How I caught it:</strong> checking a second batch of apparent gains (N = 70–200), two arrangements that were identical to five decimals still differed in energy. Finishing both sides with Newton's method and the exact Hessian made every one of the 18 gains, and the 2026 paper's N = 99 result, disappear.</li>
    <li><strong>What changed:</strong> the repository and this page were corrected the same day, and the repository now includes the Newton finisher used for every comparison.</li>
  </ul>

  <h3>Honest framing</h3>
  <ul>
    <li><strong>No new records.</strong> The value here is independent confirmation of a published table and a clear explanation of the 2026 claims.</li>
    <li><strong>"Best known" is not "proved optimal".</strong> Like the published table, these are the lowest arrangements found by search.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Verification</strong></summary>

  <div>

  <ul>
    <li><strong>A separate checker</strong>, standard-library Python only, recomputes every energy in 40-digit decimal arithmetic from the coordinates exactly as written. It places rim charges exactly on the circle and confirms every other charge is strictly inside the disk. All numbers on this page come from it.</li>
    <li><strong>Converged comparisons:</strong> both configurations in every comparison are relaxed with Newton's method until the largest gradient component is below 10⁻⁹; the results table lists the remaining gradient on each side.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>

  <h3>Project Facts</h3>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the problem from a survey of checkable physics targets, directed the search and the comparison, reviewed the results; code written with Claude (Anthropic).</td></tr>
      <tr><th scope="row">Status</th><td>Started 2026-12-03. N = 15–100 reproduced; N = 70–200 random-start check done. Corrected 2026-12-04.</td></tr>
      <tr><th scope="row">Compute</th><td>A laptop and a 2-core cloud workspace</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Numerical optimization:</strong> basin hopping, bound-constrained L-BFGS, and Newton's method with an exact Hessian</li>
    <li><strong>Fair benchmarking:</strong> comparing against published results on equal terms, not on extra decimal places</li>
    <li><strong>Checking published claims, including my own:</strong> separating real results from precision artifacts, and retracting one of mine publicly</li>
    <li><strong>Reproducibility:</strong> a one-command, dependency-free checker for every claim</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/disk-thomson">github.com/nadeaujonny/disk-thomson</a></p>

  </div>
</details>
