---
layout: default
title: Partition Inequalities – Proofs for Partitions Separated by Parity
description: "A 14-page note proving two inequalities about integer partitions that a 2026 paper lists as open (known before only for unspecified large n), plus an explicit injection for one of its conjectures and the asymptotics its authors asked for. Every step checked by computer."
stack:
  - Python
  - SymPy
  - LaTeX
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Partition Inequalities – Proofs for Partitions Separated by Parity</h1>

<blockquote>
  <p>A November 2026 paper on integer partitions listed open problems: inequalities known only "for large n" with no explicit range, and conjectures checked by computer but not proved. I wrote an 18-page note that proves two of the open inequalities for every n ≥ 5, gives an explicit injection for one conjecture where the authors' own combinatorial attempts had stalled, and works out the asymptotics they asked for. Three of the conjectured statements were also proved a few days earlier by automated AI pipelines on GitHub. The note says so plainly, and the two inequalities are, as far as I can find, new.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Source" text="Note (PDF) and verification code: <a href='https://github.com/nadeaujonny/partitions-parity-bias'>github.com/nadeaujonny/partitions-parity-bias</a>" %}
</div>


<details open>
  <summary><strong>The Question</strong></summary>

  <div>

  <h3>Which kind of partition is more common?</h3>
  <ul>
    <li>A <strong>partition</strong> of n writes n as a sum of positive whole numbers, ignoring order: 5 = 3 + 1 + 1.</li>
    <li>George Andrews studied partitions where all the even parts sit below all the odd parts, or the other way round, with the parts on each side either distinct or unrestricted. That gives eight families.</li>
    <li>Analysts (Bringmann, Craig and Nazaroglu, 2025) ranked the eight families by size for <em>large enough</em> n, but their method gives no explicit starting point. Combinatorialists have been proving the inequalities one by one for explicit n.</li>
    <li>Alanazi, Kalita, Mahanta and Saikia (arXiv:2611.38934) listed two of these inequalities as still open, and stated several new conjectures.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>

  <table>
    <thead><tr><th>Statement</th><th>Result</th><th>Method</th><th>Priority</th></tr></thead>
    <tbody>
      <tr><td>p<sup>od</sup><sub>eu</sub>(n) &lt; p<sup>ou</sup><sub>ed</sub>(n), listed as open</td><td><strong>Proved for all n ≥ 5</strong></td><td>Andrews' formula (a sum over squares) against Gauss's identity (a sum over triangular numbers): triangular numbers are denser. Fully combinatorial: Gauss's identity via the Vandervelde–Fu–Tang bijection, and the one inequality between four values of p via an explicit injection added 2026-12-09 (partitions with no part 1 into partitions with no part 3). This answers Ballantine and Welch's request for a combinatorial proof</td><td>Also proved a day earlier by different explicit injections in an AI pipeline (FlareZ123/sniper); found 2026-12-09</td></tr>
      <tr><td>p<sup>ou</sup><sub>eu</sub>(n) &lt; p<sup>ed</sup><sub>ou</sub>(n), listed as open</td><td><strong>Proved for all n ≥ 5</strong></td><td>Same idea, with the numbers T<sub>a</sub> + 2T<sub>b</sub> and a lattice-point count</td><td>Also proved a day earlier by different explicit injections in an AI pipeline (FlareZ123/sniper); found 2026-12-09</td></tr>
      <tr><td>Conjecture 10.1 (odd n, Convention A)</td><td><strong>Proved for all odd n ≥ 17</strong> (added 2026-12-09)</td><td>The authors' own injection fails only on an explicit set of partitions; these are sent injectively into partitions it misses, via a conjugate-partition model. The authors' Remark 8.1 says they couldn't prove this case combinatorially</td><td>Statement proved by generating functions in an AI pipeline on 2026-12-01; this combinatorial proof is new as far as I know</td></tr>
      <tr><td>Conjecture 10.1 (even n)</td><td>Proved</td><td>An explicit injection in five cases, handling the case the authors' Remark 8.1 says they couldn't</td><td>Also proved by generating functions in an AI pipeline, 2 days earlier</td></tr>
      <tr><td>Conjecture 10.3 (both parts)</td><td>Proved, with the exact stated ranges</td><td>Counting bounds + log-concavity of p(n) and q(n) + a finite computation</td><td>Also proved in AI pipelines, a few days earlier</td></tr>
      <tr><td>Remark 10.6 (odd n analogue of 10.3(i), numerical in the paper)</td><td>Proved: holds exactly for odd n ≥ 61</td><td>Same method: a new counting bound + log-concavity of p(n) + exact values for odd n ≤ 8100</td><td>Also proved a few days earlier in an AI pipeline (FlareZ123/sniper), by another method</td></tr>
      <tr><td>Remark 10.6 (asymptotics)</td><td>Done</td><td>Ingham's Tauberian theorem + expansions of Ramanujan's σ(q)</td><td>Second ratio also done by an AI pipeline</td></tr>
    </tbody>
  </table>
  <p>With the two new proofs, every inequality in the Bringmann–Craig–Nazaroglu chain is now proved for explicit n.</p>

  </div>
</details>
<details>
  <summary><strong>Follow-up: Keith–Sagan open problems (Dec 2026)</strong></summary>

  <div>

  <p>Keith and Sagan's July 2026 paper on bijective proofs for parity-restricted partitions (arXiv:2607.03293) ends with open problems that ask for bijections.</p>
  <ul>
    <li><strong>§9.2 and Theorem 9.3: answered by existing work.</strong> A 2018 bijection of Li and Yang (arXiv:1802.00959), which the paper doesn't cite, already proves their Theorem 9.2. Reading Li and Yang's odd Ferrers graphs by rows and by columns gives the two maps Keith and Sagan ask for (D(n) → DO(n) and D(n) → A(n)). Explicit formulas, checked to be bijections for every n ≤ 70 (26,863 partitions); the code reproduces Li and Yang's own worked table.</li>
    <li><strong>Theorem 8.5 (Hemmer–Straub–Westrem): partial results.</strong> The third row of the standard Motzkin-path-to-tableau map is k − max(#U − #H) over prefixes (short proof). That reduces the problem to one bijection on lattice paths, solved here for k ≤ 2 and for paths with at most two flat steps, with an obstruction showing why larger k needs a different kind of map.</li>
  </ul>
  <p>Notes and code: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/keith-sagan-9.3">keith-sagan-9.3</a>, <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/keith-sagan-thm8.5">keith-sagan-thm8.5</a>.</p>
  <p><strong>Keith's double partitions (arXiv:2612.09320, Dec 6, 2026): open question answered.</strong> Keith compares double partitions (multisets of partitions) whose rough parts are distinct with those whose rough parts are odd. He observed that the first family is larger up to n = 1126, where the sign flips, and left open whether it ever flips back. It doesn't: the odd family is larger for every n ≥ 1126. The proof is computer-assisted: exact counts for n ≤ 12,000, then explicit generating-function bounds plus monotonicity over 26 ranges up to 2·10<sup>17</sup>, and a closed-form comparison beyond. No earlier answer found on GitHub (code and issue search, Dec 9). Code and proof: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/keith-double-partitions">keith-double-partitions</a>.</p>
  <p><strong>Periodic Harshad sequences (arXiv:2612.12178, Dec 7, 2026): gap closed.</strong> Peet et al. study chains where each number divided by its digit sum gives the previous one. They showed that a base-10 chain repeating with period 2 needs a starting number of at least 1,732 digits, and they found one with 6,145. The true minimum is exactly 1,867 digits; the smallest such number is now known explicitly. The lower bound is an exact digit-by-digit computer search, and the example is checked with exact integer arithmetic. The same method gives the first such chains, with their exact minima, in bases 12, 15, 21, 24 and 30 (100, 1,138, 121, 108 and 451 digits in that base). Done with Claude. Code: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/harshad-periodic">harshad-periodic</a>.</p>
  <p><strong>Du–Singh, missing vs present integers for k ≥ 2 (arXiv:2611.40580, Nov 30, 2026): partial answer.</strong> Du and Singh asked how partitions split by the parity of “missing integers” (values below the largest part occurring fewer than k times) and of present parts once k ≥ 2. Proved: exact generating functions for every k, and the present-part parity bias for every k ≥ 2 and n &gt; 19. From exact counts up to n = 20,000 plus a saddle-point heuristic (conjecture, not proof): for k = 2 the order of the four classes switches at n = 8,321; for k = 3 and 4 it settles; for odd k ≥ 5 it never settles, and the swaps arrive at a period in √n that the heuristic predicts to within 0.2%. The overpartition version (their second question) is done the same way. For odd k the present-part bias is proved for every n, and the missing-integer pair never settles for any k = 2–6. No earlier answer found (Dec 9). Done with Claude. Code and write-up: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/missing-integers-k">missing-integers-k</a>.</p>
  <p><strong>Overpartitions modulo powers of 2 (arXiv:2612.14686, Dec 2026): data on an open question.</strong> The paper studies the same overpartition parity bias M̄(n) modulo 8, 16 and 32 and asks whether the pattern M̄(2<sup>n+2<sup>k</sup></sup>) ≡ M̄(2<sup>n</sup>) (mod 2<sup>k+2</sup>), known for k = 1, 2, continues. Computing M̄(2<sup>n</sup>) exactly mod 64 up to n = 41 (2<sup>41</sup> ≈ 2.2 trillion; n = 37 confirmed on two machines) through an exact identity, M̄ = φ(−q)·Σ<sub>λ</sub> 4<sup>(number of part sizes)</sup>: the paper's mod-4 conjecture holds to n = 41 and the mod-32 pattern holds to n = 33. (Both have since been proved for every n ≥ 2 in the repository <a href="https://github.com/FlareZ123/sniper">FlareZ123/sniper</a>, December 10, 2026.) The mod-64 pattern fails at n = 19 and 20 (M̄(2<sup>19</sup>) ≡ 40 but M̄(2<sup>35</sup>) ≡ 8; M̄(2<sup>20</sup>) ≡ 6 but M̄(2<sup>36</sup>) ≡ 38) holds again at n = 21, and fails again at n = 22 and 23 (M̄(2<sup>22</sup>) ≡ 14 but M̄(2<sup>38</sup>) ≡ 46; M̄(2<sup>23</sup>) ≡ 24 but M̄(2<sup>39</sup>) ≡ 56), holds again at n = 24 (both ≡ 54), and fails at n = 25 (M̄(2<sup>25</sup>) ≡ 16 but M̄(2<sup>41</sup>) ≡ 48). So it keeps failing and recovering, with no sign of settling down. Evidence, not a proof. Done with Claude. Code and data: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/overpartition-2adic">overpartition-2adic</a>.</p>
  <p><strong>Periodic continued fractions of √m (arXiv:2612.09467, Dec 2026): open question answered.</strong> Yoshizaki studies expansions of √m as periodic continued fractions with arbitrary integer entries, and asks whether every √m that has such an expansion with period length ℓ also has one with no zero entries (proved there for ℓ ≤ 3). Yes, for every ℓ. The proof turns expansions into walks in the Farey graph, where zero entries are exactly the places a walk doubles back. The key step uses a symmetry that every Pell matrix has: it gives a reflection swapping the two ends of each shortest walk, which rules out the one bad case. Checked by computer in 20,130 cases. No earlier answer found (Dec 9); the paper's author has read the note and told us that another reader found a different proof independently at about the same time. Done with Claude. Proof and code: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/picf-nondegenerate">picf-nondegenerate</a>.</p>
  <p><strong>Cyclic-Colors Tower of Hanoi (arXiv:2612.09902, Dec 2026): more evidence for the authors' conjecture.</strong> Breuer and Gonen add a colour rule to the Tower of Hanoi (each move shifts a disk's colour by one mod 3, and disks stack only on matching colours), give recursive algorithms, and conjecture that they are optimal. Their own search checked this for up to 11 disks. An exhaustive search over all 3<sup>n</sup>·27 states confirms it for up to 19 disks and every final colour (n = 19 has about 3 × 10<sup>10</sup> states). Evidence, not a proof. Done with Claude. Code and data: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/cyclic-colors-hanoi">cyclic-colors-hanoi</a>.</p>
  <p><strong>Descent–maj–inv polynomials (arXiv:2612.10295, Dec 2026): computer check of a conjecture.</strong> Li and Zheng classify joint distributions of a generalised descent count and a Mahonian statistic on permutations, prove the coefficient sequences are symmetric and unimodal, and conjecture they are also log-concave. Checked exactly for every n ≤ 20 and every case: about 10.5 million polynomials, no failures. The tightest case is always the classical inversion distribution, which is known to be log-concave. Evidence, not a proof. Done with Claude. Code and data: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/descent-maj-inv-logconcave">descent-maj-inv-logconcave</a>.</p>
  <p><strong>Felke's ternary power permutation (Felke 2020; open question in arXiv:2612.14685): new conjectures from exact computation.</strong> Felke conjectured that a certain power map on GF(3<sup>n</sup>) is differentially 4-uniform (each output difference is hit at most 4 times). This holds for every odd n from 5 to 17. Its full differential spectrum also turns out to be identical to that of x<sup>(3<sup>n</sup>+7)/2</sup>, whose spectrum the new paper proves, even though the two maps are inequivalent. If that holds for all n, Felke's conjecture follows. The whole family (3<sup>n</sup>−1)/2 + 3<sup>k</sup> + 1 is also classified up to n = 17: 4-uniform for exactly five values of k and 6-uniform otherwise, with a short proof that 6 is always an upper bound. Done with Claude. Code and data: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/ternary-power-permutations">ternary-power-permutations</a>.</p>
  <p><strong>An irreducibility conjecture (arXiv:2612.15256, Dec 2026): settled for every m ≤ 47.</strong> The paper conjectures that x(x<sup>2</sup>+1)<sup>m</sup> + p<sup>k</sup> can never be factored over the rationals when p is a prime ≡ 3 (mod 4). It proves enough that, for each m, only finitely many (p, k) remain open. All 209,972 open cases for m ≤ 47 were checked, each with a certificate (factoring modulo small primes leaves no room for a factorisation over Z). So the conjecture holds for every m ≤ 47, every p and every k; before this it was settled for all k only when m ≤ 2. Done with Claude. Code and logs: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/gaussian-family-irreducibility">gaussian-family-irreducibility</a>.</p>
  <p><strong>Local antimagic total colourings of one-point unions of cycles (arXiv:2612.15117, Dec 2026): a conjectured complete answer.</strong> The paper asks for the local antimagic total chromatic number of graphs made by gluing cycles at one vertex. That number is the fewest distinct vertex "weights" over labellings of all vertices and edges with 1, 2, 3, …, where a vertex's weight is its label plus the labels of its edges and neighbouring vertices must differ. The exact optimum was found with a constraint solver for 242 connected and 88 disconnected cases, every labelling re-checked independently. Every case reaches the obvious lower bound: 2 colours when all cycles are even, 3 otherwise. Conjecture: this always holds, which would settle the problem. Evidence, not a proof. The same method settles 25 cases of an older open problem (Lau–Schaffer–Shiu 2023, Problem 5.1: several disjoint copies of one cycle). For example, two copies of C<sub>n</sub> for n = 3, 4, 5, 7, 8, 9, 11, 13 always reach the lower bound. Each of these comes with a labelling anyone can check. Done with Claude. Code, data and certificates: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/local-antimagic-total-cycles">local-antimagic-total-cycles</a>.</p>
  <p><strong>Nonbacktracking Kemeny constant (arXiv:2612.12817, Dec 2026): open problem settled for every number of independent cycles, for all large graphs.</strong> Li, Sun and Yang study how slowly a random walk that never immediately reverses spreads over a graph, measured by its Kemeny constant on directed edges, and ask which graphs make it largest for a given number of independent cycles (they solved two). <em>Three cycles:</em> for every graph with at least 10 vertices the unique maximizer is three cycles of near-equal length, each joined by one edge to a common centre, with value (55n² + 121n − 5 or −15)/(18(n + 2)). <em>Four cycles:</em> the answer changes with size, and short cycles turn out to matter. The four-cycle star wins from 13 to 31 vertices. Between 32 and 521 vertices the winners carry one or two triangles as "spacers" at branch vertices, alongside two or three long cycles (with an exact tie against the star at 33). From 524 vertices on, an H-shaped tree of four long cycles (two linked centres with two cycles each) takes over for good, with one last swap at 522/523. Every boundary is exact. The key step: every such graph is a fixed skeleton with paths of various lengths, and on each skeleton the constant is an exact quadratic polynomial in those lengths. Exact comparison of those polynomials (with strict-concavity bounds where a continuous relaxation is not enough) finishes the proofs. The same code reproduces the authors' own two-cycle theorem; the boundary cases were rechecked directly from the transition matrices. <em>Five cycles (added Dec 14):</em> solved for every size. From 15 vertices on, four shapes take turns: the five-cycle star (16–19 vertices), a chain of three triangles with a long cycle at each end (15 and 20–63), two triangles with three long cycles (64–202), and from 203 vertices on a "spaced dumbbell": two centres with two long cycles each, joined through a single triangle. <em>Any number of cycles c ≥ 4:</em> a short proof shows that two such centres joined by any chain of c − 4 small spacers reach growth constant (6c + 55)/12, more than any cycle star can. The reason is neat: both kinds of spacer let the walk through with the same probability, 2/3, so the order and type do not matter. <em>Six and seven cycles (added Dec 22):</em> solved for every size, by checking all 13,870 and 220,520 possible skeletons exactly. Reading the walk as an electrical circuit turns the problem into one where every skeleton has a single peak, so a case that took hours now takes a minute or two. The ending is the same each time: as the graph grows, a triangle is swapped for a long cycle, twice, until the spaced dumbbell takes over for good (from 211 vertices with six cycles, 236 with seven). <em>Eight cycles (added Dec 23):</em> solved for every size, by checking all 4,185,406 skeletons exactly on a home Linux box and cross-checking on a second machine. From 24 vertices up the same three shapes take turns, and the spaced dumbbell takes over for good at 266 vertices. A floating-point scan of all 92 million skeletons with nine cycles found nothing that grows faster than (6c + 55)/12, and the 20 that tie for first are exactly the predicted chains. <em>Every number of cycles (added Dec 22):</em> an 8-page proof by hand shows that for any fixed number of cycles from four up, the spaced dumbbell wins for all large graphs, with maximum about (6c + 55)/24 times the number of vertices. The key step is a sharp bound on the average electrical resistance between two random edges of the skeleton: at most c/4 − 5/24, reached only by the predicted chains. The proofs for three to eight cycles at every size are computer-assisted in exact arithmetic. None of this has been refereed yet. Two other groups posted on this problem on Dec 19–21: one has the three-cycle case checked in Lean, the other a general algorithm, the four-cycle table (it agrees with ours of Dec 10) and the electrical view; we found no earlier answer for five to eight cycles, though a third post, on Dec 22, announces a complete five-cycle classification (ours was published Dec 14; we have not been able to read theirs yet). Done with Claude. Proof for every c: <a href="https://github.com/nadeaujonny/partitions-parity-bias/blob/main/nb-kemeny-note/nb-kemeny-general.pdf">nb-kemeny-general.pdf</a>. Everything else: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/nb-kemeny-cyclomatic">nb-kemeny-cyclomatic</a>.</p>
  <p><strong>Same paper, its other open problem: how fast the maximum can grow.</strong> Li, Sun and Yang show the largest possible value on n vertices grows like n³, with leading constant between 1/648 and 9, and ask for the true constant. It is exactly 1/297. <em>The first proof is not ours:</em> it was posted on December 11, 2026 in the research repository <a href="https://github.com/FlareZ123/sniper">FlareZ123/sniper</a>. I found that only after finishing an independent proof on December 23, and an earlier version of this page wrongly presented the answer as new. The best shape is two dense clusters of n/3 vertices each, joined by a chain of small four-vertex cliques. My proof goes on to results I have not found elsewhere: the exact winner for every sufficiently large size (two complete clusters that differ by at most one vertex, joined by a chain of four-vertex cliques, about (n − 49)/12 of them) and with it the next term, n³/297 + 113n²/396 + O(n), the longest possible average travel time between two edges (8n³/297), the constants for graphs with no triangles (1/810) and with no four mutually connected vertices (1/486), and the constant when every vertex must have at least δ neighbours, which is (δ − 2)/(54δ(δ − 1)) for every δ ≥ 4. For small sizes the winner is still a conjecture: the complete graph up to 201 vertices, the two-cluster shape from 202 on. Not refereed. Done with Claude. For 5 ≤ δ ≤ 10 the proof uses a computer search whose roughly 117,000 cases are each re-checked in exact fractions. As a separate test, I had the bound computed for every connected graph on up to 10 vertices (87 million cases): no exception. Proof (19 pages): <a href="https://github.com/nadeaujonny/partitions-parity-bias/blob/main/nb-kemeny-note/nb-kemeny-cubic-sharp.pdf">nb-kemeny-cubic-sharp.pdf</a>. Code: <a href="https://github.com/nadeaujonny/partitions-parity-bias/tree/main/nb-kemeny-cubic">nb-kemeny-cubic</a>. The earlier results are in a 7-page note: <a href="https://github.com/nadeaujonny/partitions-parity-bias/blob/main/nb-kemeny-note/nb-kemeny.pdf">nb-kemeny.pdf</a>.</p>

  </div>
</details>
<details>
  <summary><strong>Verification</strong></summary>

  <div>

  <ul>
    <li><strong>Exact counts</strong> of every family for n ≤ 10,000, computed by a recurrence and validated against brute-force enumeration of all partitions for n ≤ 34.</li>
    <li><strong>The injection</strong> tested on every input for even n ≤ 92 (50,932 inputs at n = 92), and again straight from the definitions.</li>
    <li><strong>Each lemma</strong> of the two new proofs checked numerically to n = 4,000, plus a line-by-line self-audit with independent recounting code.</li>
    <li><strong>Asymptotic constants</strong> match exact values to 4–5 digits at n = 40,000; series expansions checked to 400 digits.</li>
    <li><strong>Not yet refereed.</strong> The note has been sent to the paper's corresponding author for comments.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>

  <h3>Project Facts</h3>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Picked the target, directed the work and reviewed the note; proofs, code and write-up produced with Claude (Anthropic), as the note states.</td></tr>
      <tr><th scope="row">Status</th><td>Note posted 2026-12-05 and sent to the authors. Keith–Sagan follow-up, the injective proof of the four-term lemma, and Theorem 1.6 (the odd case of Conjecture 10.1) posted 2026-12-09. All four of the paper's conjectured statements are now proved in the note. Next step: arXiv (math.CO) if it holds up.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Combinatorics:</strong> bijections and injections between partition families, q-series identities</li>
    <li><strong>Analysis:</strong> making "for large n" effective with explicit bounds, log-concavity and Tauberian asymptotics</li>
    <li><strong>Computer verification:</strong> exact arithmetic, brute-force cross-checks, high-precision numerics</li>
    <li><strong>Research integrity:</strong> searching beyond arXiv (GitHub issue trackers) for prior work and crediting it</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/partitions-parity-bias">github.com/nadeaujonny/partitions-parity-bias</a></p>

  </div>
</details>
