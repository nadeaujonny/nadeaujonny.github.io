---
layout: default
title: Triangle-Regular Graphs – Settling the (8, 17) Case
description: "A 4-page note answering an open case from a 2026 graph theory paper: an explicit 15-vertex graph where every vertex has degree 8 and lies in exactly 17 triangles, proved smallest and unique, plus new order bounds for the open (9, 23) case."
stack:
  - C
  - Python
  - LaTeX
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Triangle-Regular Graphs – Settling the (8, 17) Case</h1>

<blockquote>
  <p>A 2026 paper asked which pairs (r, t) allow a graph where every vertex has r neighbours and sits in exactly t triangles, and listed (8, 17) as one of the smallest unknown cases. I found such a graph on <strong>15 vertices</strong>, checked it by hand, and showed that 15 is the smallest possible size and that the graph is the <strong>only one</strong> of that size.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Note" text="<a href='triangle-regular-8-17.pdf'>A (8, 17) triangle-regular graph on 15 vertices, and order bounds for (9, 23) (PDF, 4 pages)</a> · <a href='verification-code.zip'>verification code (zip)</a>" %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>

  <div>
  <ul>
    <li>A graph has parameters (r, t) if every vertex has degree r and lies in exactly t triangles.</li>
    <li>Hak, Kozerenko, Lohvynov and Yarosh (arXiv:2602.23517) worked out which pairs exist for t ≤ 28 and named (8, 17), (9, 17), (9, 23) and (10, 23) as the smallest pairs still unknown.</li>
    <li>Searches restricted to symmetric graphs (circulants and abelian Cayley graphs) had not found an (8, 17) example.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>
  <ul>
    <li><strong>(8, 17) exists:</strong> an explicit 15-vertex graph (two 5-cliques joined by a matching, plus five more vertices tied to a 5-cycle), checked by hand.</li>
    <li><strong>Smallest and unique:</strong> no (8, 17) graph has fewer than 15 vertices (12 ruled out by hand), and an exhaustive search shows this graph is the only one on 15.</li>
    <li><strong>(9, 17) and beyond:</strong> taking the product with an edge settles (9, 17), and (r, 17) exists for every r ≥ 8.</li>
    <li><strong>(9, 23):</strong> still open, but any example needs at least 24 vertices and a multiple of 6 (18 ruled out by exhaustive search).</li>
    <li><strong>Why symmetric searches missed it:</strong> no abelian Cayley graph has parameters (8, 17), so the 15-vertex graph is another counterexample to a conjecture of Sheffield and Xi. The same holds for (9, 23), (9, 25) and (9, 26).</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>
  <ul>
    <li>Exhaustive search in C, organised by the possible shapes of a vertex's neighbourhood, with each case validated against brute force on small graphs.</li>
    <li>For (9, 23) on 18 vertices, searched the complement instead (8-regular, 5 triangles per vertex), which is far smaller.</li>
    <li>An exact decision procedure in Python for which parameters an abelian Cayley graph can have.</li>
    <li>A separate review re-proved the hand arguments and reproduced every search with its own code.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the problem and directed the work; construction, proofs and search code written with Claude (Anthropic), as the note says.</td></tr>
      <tr><th scope="row">Status</th><td>Note completed December 2026. Not yet submitted to a journal.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>
  </div>
</details>
