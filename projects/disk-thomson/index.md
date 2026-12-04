---
layout: default
title: Thomson Problem in a Disk – Searching for Lower-Energy Charge Arrangements
description: "A search for the lowest-energy arrangements of N equal charges in a disk, checked against the published record table. It matched every record tried, found slightly lower arrangements at 18 sizes, and showed that three of four improvements claimed in a 2026 paper were the same arrangements relaxed more precisely."
stack:
  - Python
  - NumPy
  - SciPy
  - Numba
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Thomson Problem in a Disk – Searching for Lower-Energy Charge Arrangements</h1>

<blockquote>
  <p>Where should N equal charges sit inside a disk so that their total repulsion energy is as small as possible? A 2023 paper published the best-known arrangements for every N up to 330. My search matched every record it tried (N = 15–100) and found slightly lower arrangements at 18 sizes. It also showed that three of the four improvements claimed in a 2026 follow-up paper are the 2023 arrangements relaxed more precisely, not new ones. Every energy is checked by a separate program in 40-digit arithmetic, and anyone can re-check them in one command.</p>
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
    <li>Called a result new only if it is lower than the re-relaxed record <em>and</em> is a different arrangement (the sorted distances of inner charges from the centre differ).</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>

  <table style="table-layout: fixed; overflow-wrap: anywhere;">
    <thead>
      <tr><th scope="col">N</th><th scope="col">Charges on the rim</th><th scope="col">Energy</th><th scope="col">Lower than the record by</th></tr>
    </thead>
    <tbody>
      <tr><td>41</td><td>30</td><td>949.8515804042</td><td>2.4 × 10⁻⁹</td></tr>
      <tr><td>51</td><td>35</td><td>1523.2091960777</td><td>8.1 × 10⁻⁹</td></tr>
      <tr><td>54</td><td>36</td><td>1722.6842268868</td><td>6.7 × 10⁻⁸</td></tr>
      <tr><td>55</td><td>37</td><td>1791.9736685654</td><td>3.2 × 10⁻⁹</td></tr>
      <tr><td>58</td><td>38</td><td>2008.0682086172</td><td>6.2 × 10⁻⁹</td></tr>
      <tr><td>64</td><td>41</td><td>2478.9809738249</td><td>2.6 × 10⁻⁹</td></tr>
      <tr><td>65</td><td>42</td><td>2562.5684588530</td><td>2.1 × 10⁻⁹</td></tr>
      <tr><td>66</td><td>42</td><td>2647.4780506138</td><td>5.2 × 10⁻⁹</td></tr>
      <tr><td>71</td><td>44</td><td>3093.5795974017</td><td>2.1 × 10⁻⁸</td></tr>
      <tr><td>72</td><td>45</td><td>3187.0853661997</td><td>5.7 × 10⁻⁸</td></tr>
      <tr><td>76</td><td>47</td><td>3575.2077399575</td><td>1.3 × 10⁻⁸</td></tr>
      <tr><td>77</td><td>47</td><td>3675.7938152291</td><td>1.9 × 10⁻⁹</td></tr>
      <tr><td>82</td><td>49</td><td>4200.5465154753</td><td>4.5 × 10⁻⁸</td></tr>
      <tr><td>83</td><td>49</td><td>4309.8590222549</td><td>1.1 × 10⁻⁸</td></tr>
      <tr><td>85</td><td>50</td><td>4532.7613222110</td><td>1.2 × 10⁻⁷</td></tr>
      <tr><td>86</td><td>51</td><td>4646.3750800598</td><td>2.0 × 10⁻⁹</td></tr>
      <tr><td>89</td><td>52</td><td>4995.9138751611</td><td>9.6 × 10⁻⁹</td></tr>
      <tr><td>93</td><td>54</td><td>5482.1252667876</td><td>7.3 × 10⁻⁹</td></tr>
    </tbody>
  </table>

  <ul>
    <li><strong>Every record tried was matched</strong> (86 sizes), never worse by more than 2 × 10⁻¹¹, which is rounding level.</li>
    <li><strong>Checking the 2026 follow-up.</strong> Its lower energies at N = 60, 61 and 92 equal what you get by relaxing the 2023 coordinates more tightly. The published file is slightly under-converged, by up to 3 × 10⁻⁷ at N = 92. Its N = 99 arrangement is genuinely new and lower, and my search found it independently.</li>
  </ul>

  <h3>Honest framing</h3>
  <ul>
    <li><strong>The gains are tiny.</strong> They are a relative change of about 10⁻¹² to 4 × 10⁻¹¹: the energy landscape has many nearly equal minima, and these are slightly deeper neighbours of the published ones. They are the same size as the improvements published in 2026, but nobody's physics changes because of them.</li>
    <li><strong>"Best known" is not "proved optimal".</strong> Like the published table, these are the lowest arrangements found by search.</li>
    <li><strong>Work in progress.</strong> N = 101–200 is still being searched. This page and the repository will be updated.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Verification</strong></summary>

  <div>

  <ul>
    <li><strong>A separate checker</strong>, standard-library Python only, recomputes every energy in 40-digit decimal arithmetic from the coordinates exactly as written. It places rim charges exactly on the circle and confirms every other charge is strictly inside the disk. All numbers on this page come from it.</li>
    <li><strong>Calibration:</strong> the search reproduces the published energies to about 10 decimal places at every small N, and reproduces the 2026 paper's N = 99 value (6254.83029083).</li>
    <li><strong>Distinct arrangements:</strong> for each new minimum, the sorted distances of inner charges from the centre differ from the record's by 4 × 10⁻⁵ to 2.5 × 10⁻³, far above numerical noise.</li>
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
      <tr><th scope="row">Status</th><td>Started 2026-12-03. N = 15–100 done; N = 101–200 running.</td></tr>
      <tr><th scope="row">Compute</th><td>A laptop and a 2-core cloud workspace</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Numerical optimization:</strong> basin hopping, bound-constrained L-BFGS, and a high-precision polish</li>
    <li><strong>Fair benchmarking:</strong> comparing against published results on equal terms, not on extra decimal places</li>
    <li><strong>Checking published claims:</strong> separating genuinely new results from precision artifacts</li>
    <li><strong>Reproducibility:</strong> a one-command, dependency-free checker for every claim</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/disk-thomson">github.com/nadeaujonny/disk-thomson</a></p>

  </div>
</details>
