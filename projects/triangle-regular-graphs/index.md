---
layout: default
title: Triangle-Regular Graphs – An Independent (8, 17) Check and New (9, 23) Bounds
description: "A 5-page note on triangle-regular graphs: an independent check of the (8, 17) case, first settled by Cole Dexter in November 2026, plus a stronger lower bound for the open (9, 23) case and a result on abelian Cayley graphs."
stack:
  - C
  - Python
  - LaTeX
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Triangle-Regular Graphs – An Independent (8, 17) Check and New (9, 23) Bounds</h1>

<blockquote>
  <p>A 2026 paper asked which pairs (r, t) allow a graph where every vertex has r neighbours and sits in exactly t triangles, and listed (8, 17) and (9, 23) among the smallest unknown cases. I built a 15-vertex (8, 17) graph and showed it is the smallest and the only one of that size, then found that Cole Dexter had already proved this in a November 2026 preprint, so that part is an <strong>independent check</strong> of his result. What the note adds is a <strong>stronger lower bound for (9, 23)</strong>, which is still open, and a result on why symmetric searches miss (8, 17).</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Note" text="<a href='triangle-regular-8-17.pdf'>A (8, 17) triangle-regular graph on 15 vertices, and order bounds for (9, 23) (PDF, 5 pages)</a> · <a href='verification-code.zip'>verification code (zip)</a>" %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>

  <div>
  <ul>
    <li>A graph has parameters (r, t) if every vertex has degree r and lies in exactly t triangles.</li>
    <li>Hak, Kozerenko, Lohvynov and Yarosh (arXiv:2602.23517) worked out which pairs exist for t ≤ 28 and named (8, 17), (9, 17), (9, 23) and (10, 23) as the smallest pairs still unknown.</li>
    <li>Prior work: Cole Dexter's November 2026 preprint settles the least orders for (8, 17), (9, 17) and (10, 23) and shows any (9, 23) graph has at least 18 vertices. Examples for (9, 17) also appear in Holt and Royle's 2020 census of vertex-transitive graphs.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>
  <ul>
    <li><strong>(8, 17), independent check:</strong> an explicit 15-vertex graph (two 5-cliques joined by a matching, plus five more vertices tied to a 5-cycle), checked by hand, with proofs that 15 is the least order and that the graph is unique. Dexter proved both first.</li>
    <li><strong>(9, 23), new bound:</strong> still open, but any example needs at least 24 vertices and a multiple of 6 (18 ruled out by exhaustive search), up from Dexter's bound of 18.</li>
    <li><strong>Why symmetric searches missed (8, 17):</strong> no abelian Cayley graph has parameters (8, 17), so the 15-vertex graph is another counterexample to a conjecture of Sheffield and Xi (the icosahedron already refutes it). The same search rules out abelian Cayley graphs for (9, 23), (9, 25) and (9, 26).</li>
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
    <li>Lesson: the earlier preprint turned up only after the note was drafted, so a prior-work search now comes first.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the problem and directed the work; construction, proofs and search code written with Claude (Anthropic), as the note says.</td></tr>
      <tr><th scope="row">Status</th><td>Note revised December 16, 2026 to credit Dexter's earlier preprint. Not submitted to a journal.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>
  </div>
</details>
