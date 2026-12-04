---
layout: default
title: Counterexample Search – Open Graph Conjectures (Written on the Wall II)
description: "An exhaustive and heuristic computer search on six 'open' graph-theory conjectures. It found a 17-vertex counterexample to WOWII Conjecture 72, smaller than the published 31-vertex one, and proved by computer that no smaller counterexample exists."
stack:
  - C
  - Python
  - networkx
  - Lean 4
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Counterexample Search – Open Graph Conjectures (Written on the Wall II)</h1>

<blockquote>
  <p>A computer search on six graph-theory conjectures listed as open in Google DeepMind's Formal Conjectures repository. It found a 17-vertex counterexample to Conjecture 72, about half the size of the only published one (31 vertices), and a computer-assisted proof that no counterexample has fewer than 17 vertices. The counterexample was confirmed by three independent programs and by a Lean 4 + Mathlib proof against the official Formal Conjectures statement. The other five conjectures survived exhaustive checks on millions of graphs, and follow-up proofs rule out the most natural constructions for Conjectures 189 and 199.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Source" text="Code, counterexamples and the Lean file: <a href='https://github.com/nadeaujonny/wowii-search'>github.com/nadeaujonny/wowii-search</a>" %}
</div>


<details open>
  <summary><strong>The Question</strong></summary>

  <div>

  <h3>Can a systematic search break a conjecture that is still listed as open?</h3>
  <ul>
    <li><strong>Written on the Wall II</strong> is a list of conjectures produced around 2004 by Graffiti, a computer program that guesses inequalities between graph measurements. Many have never been settled.</li>
    <li><strong>Google DeepMind's Formal Conjectures repository</strong> states hundreds of open problems in Lean, a language in which proofs are checked by a computer. Six WOWII graph conjectures there were tagged "research open" on 2026-11-29: numbers 40, 72, 84, 133, 189 and 199.</li>
    <li><strong>A counterexample is a clean, checkable deliverable.</strong> One explicit graph settles the question. Anyone can verify it, and a proof checker can certify it.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>

  <h3>1. Exhaustive search on small graphs</h3>
  <ul>
    <li>Wrote a generator that lists every connected graph exactly once (no duplicates up to relabelling). Validated it against the known counts: 1, 1, 2, 6, 21, 112, 853, 11,117, 261,080.</li>
    <li>Checked all six conjectures on every connected graph up to 10 vertices: 11,716,571 graphs at 10 vertices alone.</li>
    <li>For Conjecture 133, proved that only graphs without 4-cycles can fail. That cut the search enough to cover all graphs up to 15 vertices (246 million candidate extensions).</li>
  </ul>

  <h3>2. Heuristic search on larger graphs</h3>
  <ul>
    <li>Simulated annealing on 11–14 vertices, minimizing each conjecture's <em>slack</em>: how far a graph is from breaking it.</li>
    <li>For Conjecture 72, it found a 13-vertex near-miss with slack 3/13, lower than anything seen up to 9 vertices.</li>
  </ul>

  <h3>3. From a near-miss to a family</h3>
  <ul>
    <li>Read the near-miss by hand: two cliques joined through a small gadget.</li>
    <li>Wrote the slack as a formula in the clique sizes. That gave a 19-vertex counterexample, then, with one more layer, a 17-vertex one.</li>
    <li>Generalized this into a "blow-up" scan: replacing a vertex by a clique of copies tests an infinite family at once. Ran it over every skeleton graph up to 10 vertices. Nothing smaller than 17 appeared.</li>
  </ul>

  <h3>4. Proving 17 is the minimum</h3>
  <ul>
    <li>Turned the conjecture's inequality into two necessary conditions that any counterexample on at most 16 vertices must meet: 2·tree &lt; 3·diameter − 1, plus a second inequality that uses the 16-vertex limit directly.</li>
    <li>Showed both conditions survive deleting a carefully chosen vertex, so every possible counterexample can be grown from a 5-vertex path one vertex at a time without leaving the class.</li>
    <li>That shrank the search space at 13 vertices from about 50 trillion connected graphs to 50,855. Generated the whole class up to 16 vertices (1.24 million graphs at the last level) in about 1.5 hours on 2 cores. None is a counterexample.</li>
  </ul>

  <h3>5. Follow-up: Conjectures 189 and 199 (December 2026)</h3>
  <ul>
    <li>Both say that a graph meeting a numerical condition has a Hamiltonian path (a route visiting every vertex once). Another researcher had already checked every graph up to 11 vertices, so more brute force would add little.</li>
    <li>Instead I asked why the blow-up searches never came close, and turned the pruning rules into proofs. <strong>For 189:</strong> any graph built from large cliques of identical vertices separated by a small cut set fails the condition. The counting argument fits in a paragraph. A computer search covers the remaining case, where some cut vertices only connect to other cut vertices, for cut sets up to 10.</li>
    <li><strong>For 199:</strong> in a split graph (a clique plus an independent set), having at least two more independent vertices than clique vertices forces a large induced tree, which breaks the condition. That is the simplest way a graph can lack a Hamiltonian path. Brute-force checks on about 40,000 split graphs agree. I then <strong>proved it formally in Lean 4 + Mathlib</strong>, using the exact definitions from Formal Conjectures. The proof has no gaps and uses only Lean's standard axioms. It passes the repository's own strict build and has been submitted to the Palomar registry of Lean-verified results (<a href='https://github.com/nadeaujonny/wowii-199-split-graphs'>code</a>).</li>
    <li><strong>Total domination (December 2026):</strong> checked about 20 more open Graffiti conjectures, on the total domination number, against every connected graph up to 10 vertices (11.7 million graphs). That's far beyond the 7-vertex check in the open Formal Conjectures pull request that adds them. All of them hold. The data also showed that the obvious reading of one symbol (λ) makes two of the conjectures fail on graphs with 8 and 10 vertices, which is evidence for the reading the pull request uses.</li>
    <li>Also extended 199 to 12 vertices for graphs whose largest induced tree has at most 4 vertices (2.5 million graphs), using the same grow-one-vertex-at-a-time trick as the 72 proof.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>

  <table style="table-layout: fixed; overflow-wrap: anywhere;">
    <thead>
      <tr><th scope="col">Conjecture</th><th scope="col">Result</th><th scope="col">Status elsewhere</th></tr>
    </thead>
    <tbody>
      <tr><td><strong>72</strong></td><td><strong>False: counterexamples on 17 and 19 vertices; 17 is the minimum (computer proof)</strong></td><td>Disproved by others in Oct 2026 with a 31-vertex graph; no minimum claimed. The 17-vertex result is now noted on the <a href="https://www.uhd.edu/academics/sciences/mathematics-statistics/wowii/index.html">official Written on the Wall II page</a> (Dec 2026)</td></tr>
      <tr><td>84</td><td>Holds for all graphs up to 11 vertices; reduced to graphs with a pendant vertex</td><td>Proved in a preprint by another author</td></tr>
      <tr><td>133</td><td>Holds for all graphs up to 15 vertices</td><td>Open; special cases proved by others</td></tr>
      <tr><td>40</td><td>Holds for all graphs up to 10 vertices</td><td>Open</td></tr>
      <tr><td>189</td><td>Holds up to 10 vertices; <strong>proof that the clique blow-up construction (the one that broke 72) can never work</strong></td><td>Open; checked to 11 vertices by another author</td></tr>
      <tr><td>199</td><td>Holds up to 10 vertices, and up to 12 for graphs whose induced trees have at most 4 vertices; <strong>split-graph lemma, proved in Lean</strong>, ruling out the simplest non-traceable construction</td><td>Open; checked to 11 vertices by another author, one case proved in Lean</td></tr>
    </tbody>
  </table>

  <h3>The Conjecture 72 counterexample</h3>
  <p>The conjecture says the largest induced tree in a connected graph has at least ⌈average eccentricity + (largest induced star) / 3⌉ vertices. The 17-vertex graph has a largest induced tree of 6, a largest star of 5 leaves, and eccentricities summing to 74. So the bound is ⌈74/17 + 5/3⌉ = ⌈6.02⌉ = 7, and 6 &lt; 7.</p>

  <h3>Honest framing</h3>
  <ul>
    <li><strong>Not the first disproof.</strong> I found the counterexample independently, then learned the conjecture had been refuted weeks earlier. What's new is the size: 17 vertices versus 31.</li>
    <li><strong>The minimality proof is computer-assisted.</strong> The argument is short, but the last step is an exhaustive search by my own code. It is cross-checked against known graph counts, an older independent checker and a brute force, but it has not been re-implemented by someone else.</li>
    <li><strong>"Open"</strong> means still listed as open in Formal Conjectures on 2026-12-03. The repository is busy: by then other people had public work on all four remaining conjectures, so the 189/199 results are partial progress, not resolutions.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Verification</strong></summary>

  <div>

  <ul>
    <li><strong>Three independent programs</strong> agree on both counterexamples: a networkx brute-force checker, a bitmask Python checker, and the C checker. The C checker was itself cross-checked against Python on every graph up to 7 vertices.</li>
    <li><strong>Lean 4 + Mathlib certificate.</strong> <code>CE72M.lean</code> proves the negation of the exact statement in Formal Conjectures, using that repository's own definitions. The key step projects any induced tree onto a 9-vertex skeleton, where Lean's kernel checks every case. No unproved steps (<code>sorry</code>) and no compiled shortcuts (<code>native_decide</code>); only Lean's three standard axioms. It adapts the method of the certificate for the 31-vertex graph.</li>
    <li><strong>Statement audit:</strong> compared each Lean statement with the original 2004 list. That resolved an ambiguous bracket in Conjecture 72 and an inequality sign lost in Conjecture 189's web page.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>

  <h3>Project Facts</h3>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose targets, directed the search, reviewed results and statements; code and Lean written with Claude (Anthropic).</td></tr>
      <tr><th scope="row">Status</th><td>Conjecture 72 counterexample found and verified 2026-11-30; minimum order 17 proved the same night; Mathlib-checked certificate 2026-12-01; lemmas on 189 and 199 and a Lean proof of the 199 lemma 2026-12-03; the 17-vertex result was added to the official Written on the Wall II page by its maintainer, Dec 2026.</td></tr>
      <tr><th scope="row">Compute</th><td>A laptop and a 2-core cloud workspace</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Search at scale:</strong> enumerating hundreds of millions of cases, with validation against known counts</li>
    <li><strong>Pruning by reasoning:</strong> using theory to cut a search space before spending compute (a 13-vertex search went from about 50 trillion graphs to 50,855)</li>
    <li><strong>Verification discipline:</strong> independent re-implementation, cross-checks, and formal proof</li>
    <li><strong>Checking prior work:</strong> literature and repository review before claiming novelty</li>
    <li><strong>Turning data into proofs:</strong> when a family kept failing in searches, proving why it must fail</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/wowii-search">github.com/nadeaujonny/wowii-search</a></p>

  </div>
</details>
