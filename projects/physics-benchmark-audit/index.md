---
layout: default
title: Physics Benchmark Audit – Wrong Answer Keys in AI Test Sets
description: "An audit of eight public physics and science benchmarks used to grade AI models (UGPhysics, PHYSICS, PRISM-Physics, PhysReason, OlympiadBench, SciBench, TheoremQA, ABench-Physics): 205 answer keys confirmed wrong and corrected, 175 UGPhysics problems that carry another problem's worked solution, and estimated key-error rates from 4% to 22%. Reported to all maintainers."
stack:
  - Python
  - SymPy
  - pandas
  - scikit-learn
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Physics Benchmark Audit – Wrong Answer Keys in AI Test Sets</h1>

<blockquote>
  <p>AI labs report how well their models do on physics benchmarks, but a model graded against a wrong answer key is marked wrong for being right. I screened eight public physics and science benchmarks (about 11,000 problems) for answer keys that contradict their own worked solutions, their units, or the same problem in another benchmark. After hand-checking every flag: <strong>205 wrong answer keys</strong>, each with a correction, and <strong>175 UGPhysics problems whose worked solution belongs to a different problem</strong>. All eight maintainers have been notified.</p>
  <p><strong>Outcome:</strong> two benchmarks have been corrected and re-released because of this audit. On December 14, 2026 the HKUST team released <a href="https://huggingface.co/datasets/UGPhysics/ugphysics/tree/v1.1">UGPhysics v1.1</a>, which corrects all 57 answer keys reported here in both languages and replaces 179 reused solutions (<a href="https://github.com/YangLabHKUST/UGPhysics/issues/6#issuecomment-7700635058">their reply</a>), and <a href="https://huggingface.co/datasets/UGMathBench/ugmathbench/tree/v1.1">UGMathBench v1.1</a>, which fixes all 42 reported problems; they used the screening script from this project to confirm that no flags remain (<a href="https://github.com/YangLabHKUST/UGMathBench/issues/1#issuecomment-7700097946">their reply</a>). An MMLU-Redux annotator has confirmed the two astronomy problems he reviewed, and a fix has been requested there (<a href="https://github.com/aryopg/mmlu-redux/issues/9">issue #9</a>).</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Source" text="Corrections, tables and screening code: <a href='https://github.com/nadeaujonny/physics-benchmark-audit'>github.com/nadeaujonny/physics-benchmark-audit</a>" %}
</div>


<details open>
  <summary><strong>The Question</strong></summary>

  <div>

  <h3>How many of the "right answers" in AI physics benchmarks are actually right?</h3>
  <ul>
    <li><strong>Benchmarks grade models against an answer key.</strong> If the key is wrong, a correct model loses points and a model that copies the same mistake gains them.</li>
    <li><strong>The keys come from textbook solution manuals</strong> (largely the "Major American Universities Ph.D. Qualifying Questions" series), retyped and converted, which is where slips creep in.</li>
    <li><strong>Prior work sampled, nobody screened.</strong> A September 2026 Yale study (arXiv 2609.13009) re-graded 100-problem samples of several benchmarks. No one had screened whole benchmarks.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Method</strong></summary>

  <div>

  <h3>Cheap automatic screens, then a hand check of every flag</h3>
  <ul>
    <li><strong>Arithmetic:</strong> find every "expression = number" step in the worked solutions, evaluate it with SymPy, and flag mismatches over 2% that aren't unit conversions.</li>
    <li><strong>Key vs. own solution:</strong> a numeric key that never appears in the solution that supposedly produces it.</li>
    <li><strong>Duplicate solutions:</strong> group problems by identical solution text.</li>
    <li><strong>Units:</strong> assign each symbol its plausible dimensions and flag formula keys that can't be dimensionally consistent, or can't have the units of the quantity asked for. Reading the 182 UGPhysics flags of the second kind by hand found 13 more wrong keys. Checking that both sides of equation-form keys have the same units found 9 more, and the same check on PRISM-Physics' final equations found 2 more. Several were an intermediate step of the solution handed in as the answer.</li>
    <li><strong>Cross-benchmark:</strong> the three sets share source books, so I matched the same problem across benchmarks (357 PRISM pairs, then 648 UGPhysics–PHYSICS pairs) and compared answers. Disagreements point to errors, and agreements confirm corrections independently.</li>
    <li><strong>Key vs. its own solution, symbolically:</strong> evaluate each formula key and the last formulas of its worked solution at random values of the symbols. Where they disagree, the key has usually dropped a constant the solution keeps (μ₀, ħ, ε, 1/V). This found 11 more UGPhysics errors and 1 in PHYSICS.</li>
    <li><strong>Random samples</strong> (48 and 40 problems) worked by hand, to estimate error rates the screens can't see.</li>
    <li><strong>Every reported item was re-derived by hand.</strong> Most automatic flags are false alarms (unit conversions, natural units, constants the problem defines); only items that survived review are listed.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Results</strong></summary>

  <div>

  <table>
    <thead><tr><th>Benchmark</th><th>Problems</th><th>Wrong keys</th><th>Other findings</th><th>Key-error rate (random sample)</th></tr></thead>
    <tbody>
      <tr><td>UGPhysics (Xu et al. 2025), English</td><td>5,520</td><td>57</td><td>175 problems carry another problem's solution; 33 rely on a missing figure</td><td>2 of 46 (≈4%)</td></tr>
      <tr><td>PHYSICS (Zheng et al. 2025), English test set</td><td>1,000</td><td>16</td><td>16 unusable questions or keys</td><td>5 of 40 (12.5%, 95% CI 4–27%)</td></tr>
      <tr><td>PRISM-Physics (Zhao et al., ICLR 2026)</td><td>1,401</td><td>7</td><td>cause of 1 known error found</td><td>not sampled</td></tr>
      <tr><td>PhysReason (Zhang et al. 2025)</td><td>1,200</td><td>3</td><td>16 answers are leftover translation-prompt text ("You are a good translator."); 13 answers still in Chinese</td><td>0 of 18</td></tr>
      <tr><td>OlympiadBench, physics (He et al. 2024), English text-only and with images</td><td>692</td><td>2</td><td>1 wrong unit field; the rest agree with the official solutions</td><td>—</td></tr>
      <tr><td>SciBench (Wang et al., ICML 2024), college physics, chemistry and math</td><td>580</td><td>13</td><td>4 keys the grader can never match (a thousands comma or a Unicode minus sign); 1 answer in km with a unit field of m; swapped C<sub>V</sub>/C<sub>p</sub> keys; a 0.205 K temperature rise keyed as 205 K; in 3 wrong keys the LaTeX answer is right but the scored number is not</td><td>13 of 580 (≈2%), every set checked</td></tr>
      <tr><td>TheoremQA (Chen et al., EMNLP 2023), every physics, finance and math question without a figure, plus every text solution</td><td>636</td><td>22</td><td>5 physics, 2 finance, 15 math (e.g. a convex mirror keyed as magnifying 1.8×, a monthly loan payment keyed with the annual one, det of [[1,2,3],[4,5,6],[7,8,9]] keyed as −3); 4 contradict the dataset's own solution</td><td>5 of 131 physics; 15 of 424 math</td></tr>
      <tr><td>ABench-Physics (inclusionAI 2025), hard problems rewritten by DeepSeek-R1; best model 43%</td><td>400 (all checked)</td><td>85</td><td>54 ill-posed (missing or garbled data, inconsistent numbers, spliced questions); 15 groups of duplicates, 5 with conflicting keys; many errors come from the rewrite changing the problem but not the answer, e.g. "5 km below" keyed with the value 5 km above; in the dynamic set (a model must get all 4 number variants right), 39 of 100 problems have a wrong or ill-posed variant</td><td>85 of 390 judged (22%, 95% CI 18–26%)</td></tr>
    </tbody>
  </table>

  <h3>Typical errors</h3>
  <ul>
    <li><strong>Exponent slips:</strong> a magnetic moment of 8.64 × 10⁻²⁶ instead of 8.64 × 10²² A·m²; a radiated-energy ratio off by a factor of 10¹⁰.</li>
    <li><strong>Answering a different question:</strong> the hinge's acceleration given when the center of mass was asked; a total energy given for a minimum kinetic energy.</li>
    <li><strong>Lost physics:</strong> Stefan–Boltzmann with T¹ instead of T⁴; a dipole field falling off as 1/r² instead of 1/r³; electrostatic pressure doubled.</li>
    <li><strong>Pipeline leftovers:</strong> in PhysReason, 16 "answers" are the instruction given to the translation model, such as "You are a good translator.", so no model can match them.</li>
    <li><strong>Copied solutions:</strong> 87 UGPhysics wave-optics problems all carry the same Brewster-angle solution. UGPhysics' own grading model is shown the reference solution, so this reaches the grader.</li>
  </ul>

  <h3>What it means</h3>
  <ul>
    <li>On PHYSICS, the sample suggests roughly one key in eight is wrong, which matters when leaderboard gaps between models are a few points.</li>
    <li>None of the UGPhysics and PRISM errors overlaps the Yale audit's labels, so the two lists add up rather than repeat.</li>
    <li>UGPhysics' Chinese split carries exactly the same wrong keys, so each fix applies twice.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Follow-Ups: UGMathBench, OlympiadBench Math, AGIEval, MathOdyssey, TAL-SCQ5K, CMMLU, GAOKAO-Bench, SciEval, BLUEX, EXAMS, IndoMMLU, ChemBench, ArabicMMLU, C-Eval, BIG-bench, MMLU and MMLU-Pro</strong></summary>

  <div>

  <h3>Same checks on the lab's math benchmark (5,061 problems, 3 versions each)</h3>
  <ul>
    <li><strong>The keys hold up.</strong> The WeBWorK engine computed them, and 20 of 20 in a random sample were correct when recomputed.</li>
    <li><strong>The conversion does not.</strong> 42 problems can't be scored as correct by the benchmark's own rule-based grader. In 24 the key expects an answer the text no longer asks for: the blank was replaced by stray text such as <code>-3*R1+R3-3*R1+R3</code>, or a sub-question was dropped. 2 are Sage code with no question. In 5 a multiple-choice answer was dropped from the key. In 11 the multiple-choice key isn't one of the options shown to the model (key "SYMBIOSIS", options Competition / Predator-prey).</li>
    <li><strong>OlympiadBench math</strong> (1,914 text-only problems) came out nearly clean: every numeric key matches its own official solution, and 19 of 20 sampled keys re-solved correctly. It has one key broken by a lost exponent brace (<code>2^n +1 - 2</code> for 2<sup>n+1</sup> − 2), two questions that refer to a missing part (a), and four malformed keys. These were added to <a href="https://github.com/OpenBMB/OlympiadBench/issues/22">OlympiadBench #22</a>.</li>
    <li><strong>AGIEval AQuA-RAT</strong> (254 multiple-choice word problems, re-solved by hand): <strong>16 wrong labels</strong>, about 6%, and 4 of 30 in a random sample. In 12 of them the right answer is not among the five options at all, so no model can be marked correct. Most follow an arithmetic slip in the item's own rationale (e.g. 5265526 − 4169516 keyed as 1096061). Reported as <a href="https://github.com/ruixiangcui/AGIEval/issues/31">AGIEval #31</a>.</li>
    <li><strong>MathOdyssey</strong> (387 competition, high-school and college problems): every problem where the shipped model answers disagree with the key (228) was read and recomputed where needed. <strong>12 wrong keys</strong>, about 3%: e.g. a remainder mod 48 keyed as 48 (its own reasoning says 4), a continuous-compounding answer computed with annual compounding, and an ODE with x<sup>3</sup> solved as if it were x<sup>2</sup>. 15 more statements were garbled in conversion, mostly lost exponents (1991<sup>1992</sup> printed as 19911992), so the problem as written has a different answer or none. Reported as <a href="https://github.com/protagolabs/odyssey-math/issues/6">odyssey-math #6</a>.</li>
    <li><strong>TAL-SCQ5K</strong> (10,000 single-choice competition problems, English and Chinese): checking each key against the item's own worked analysis found <strong>8 wrong keys</strong> in the train splits, 7 of which contradict their own analysis (e.g. ducks and chickens totaling 30, keyed 39), plus the famously flawed 2005 Fujian gaokao item whose true answer (7) isn't among the options. Reported as <a href="https://github.com/math-eval/TAL-SCQ5K/issues/1">TAL-SCQ5K #1</a>, <a href="https://github.com/haonan-li/CMMLU/issues/97">CMMLU #97</a>.</li>
    <li><strong>CMMLU (Chinese MMLU), all 67 files</strong> (science, math, medical, technical, social-science, law, language, history and general knowledge; 11,582 questions, all read by hand, from physics, astronomy, mathematics, genetics, virology, anatomy and medicine to economics, management, psychology, education, sociology, public relations, law, Marxist theory, construction management, the civil-service exam, arts, religions and common sense): <strong>194 new wrong keys</strong>, about 1.7%, e.g. Cassini keyed as plunging into Jupiter, 0.8亿 keyed as 80000万, the Yongle Encyclopedia keyed as compiled in Sichuan, Japan keyed as the home of tea, Qi Baishi's famous tadpole painting keyed as showing frogs, vitamin K keyed as not fat-soluble, and conspicuous consumption credited to Baudrillard instead of Veblen, a law key relying on an offence abolished in 2015, and an elementary-Chinese file where 18 of 252 keys (7%) are wrong. Several contradict other items in the same file, and some options were mangled by a spreadsheet (fractions turned into dates, a timestamp into 2.00708E+13). Plus 87 flawed or doubtful items, and 1 wrong key and 6 flawed items among the 335 few-shot examples of the dev split. Reported as <a href="https://github.com/haonan-li/CMMLU/issues/97">CMMLU #97</a>.</li>
    <li><strong>GAOKAO-Bench</strong> (1,781 objective items from Chinese college-entrance exams): checking each key against the item's own published analysis (1,548 items) found <strong>1 wrong key</strong> (a 2022 English reading question keyed D where the item's own analysis and the passage give C) and 6 analyses whose final choice contradicts a correct key. Reported as <a href="https://github.com/OpenLMLab/GAOKAO-Bench/issues/44">GAOKAO-Bench #44</a>.</li>
    <li><strong>SciEval physics</strong> (164 questions in the validation split, each numeric one recomputed): <strong>9 wrong keys</strong> (about 5.5%), and in every one the right value is not among the four options, e.g. a kinetic-energy change keyed 375 J that is 187.5 J. 4 more are missing data. In SciEval's generated physics set (89 templates × 10 numeric variants), 11 of the 89 templates are keyed wrong in every item, 110 items in all, and 23 more cannot be answered from the data given (e.g. light deflection "according to General Relativity" keyed at the Newtonian half, and one question repeated word for word 10 times with 10 different keys, none right), and 1 template has a heat pump exhausting less heat than it takes in. Its scoring script also lowercases the key but not the model's answer, so a correctly written formula like C12H24O never counts as an exact match. Reported as <a href="https://github.com/OpenDFM/SciEval/issues/2">SciEval #2</a>.</li>
    <li><strong>BLUEX</strong> (Brazilian university entrance exams, UNICAMP and Fuvest 2018–2024): all 192 text-only math, physics and chemistry questions re-solved by hand. <strong>2 wrong keys</strong> (e.g. a 6% card-fee markup keyed V = P + 0.06 instead of V = P/0.94) and 3 extraction errors that make items unanswerable as printed (a lost square-root sign, a lost digit, three identical options). Reported as <a href="https://github.com/Portuguese-Benchmark-Datasets/BLUEX/issues/4">BLUEX #4</a>.</li>
    <li><strong>EXAMS</strong> (multilingual high-school exams, 16 languages): <strong>most Bulgarian physics and chemistry answer keys are wrong</strong>: at least 342 of the 573 test questions (57% and 63%), in whole exam papers keyed at chance level, apparently answer sheets attached to the wrong papers (e.g. "Which particles make up the nucleus?" keyed "proton and electron"). Also, in the file that links each question to its translations, <strong>most physics links into the Hungarian set point to a different question</strong> (26 of 40, 19 of 20 and 14 of 20 in hand-checked German, Spanish and Croatian samples). Re-solving all 349 German physics questions and comparing keys across 506 translation links found <strong>2 wrong keys</strong> (a French item keyed α where the German and Spanish versions correctly key γ; a Spanish item whose options lost the word "half"), 3 keys stored as "@", and several items broken in extraction. All 604 Vietnamese physics questions read by hand: <strong>20 more wrong keys</strong> (e.g. a buoy rising 10 times in 27 s keyed T = 2.7 s instead of 3 s; U-238 → Pb-206 keyed 6α + 2β− instead of 8α + 6β−), all in the practice-test items, while the official national-exam items are clean; all 307 Vietnamese chemistry questions: <strong>11 wrong keys</strong> (e.g. sodium dichromate keyed Na2SO4, H2NCH2COOH keyed alanine); a screen for identical questions keyed differently adds 9 more (Bulgarian, Italian, Arabic: e.g. pulsars keyed "white dwarfs"); the Arabic test set (found through ArabicMMLU, which copies it) has 133 wrong keys in 534 (25%), including 18 of the 24 grade-12 biology keys; a structural screen flags 53 of 19,736 test questions; all 442 Macedonian and Albanian physics/chemistry questions read: 6 more wrong keys (e.g. glass rubbed with silk keyed negative); Croatian and Serbian physics/chemistry and Hungarian physics (1,391 questions): 20 more (e.g. hair bleach keyed methyl ethanoate instead of hydrogen peroxide, in both the Croatian original and its Serbian translation); then the remaining Hungarian chemistry, Turkish, Italian, Spanish, French and German sets, so every physics and chemistry test question has now been read; Croatian, Serbian, Macedonian and Albanian biology (920 questions): 9 more (e.g. ovulation keyed to FSH instead of LH, starch digestion keyed to the mouth). 554 wrong test keys in all. Reported as <a href="https://github.com/mhardalov/exams-qa/issues/4">EXAMS #4</a>; details in <a href="https://github.com/nadeaujonny/physics-benchmark-audit/tree/main/exams"><code>exams/</code></a>.</li>
    <li><strong>C-Eval</strong> (Chinese multi-discipline benchmark; only the validation answers are public): 748 validation questions of 30 science, computing, engineering, medical, economics and accounting subjects read: <strong>12 problems</strong> still in the current release (5 wrong keys, 5 with no correct option, 1 with two correct, 1 wrong as printed), e.g. a vegetative-state item keyed "brainstem damaged" and a three-phase fault keyed as less severe than a single-phase one. Reported as <a href="https://github.com/hkust-nlp/ceval/issues/100">C-Eval #100</a>, <a href="https://github.com/aryopg/mmlu-redux/issues/9">MMLU-Redux #9</a>.</li>
    <li><strong>ArabicMMLU</strong> (school and university exams from Arabic-speaking countries): 2,547 questions read (all physics, math, natural science, computer science and non-Egyptian biology, plus every question copied from EXAMS): <strong>200 wrong or unanswerable keys</strong>. Its own questions are mostly sound (about 5% flawed, e.g. a voltmeter keyed as connected in series), but <strong>the 534 questions copied from the Arabic EXAMS test set have 133 wrong keys (25%)</strong>, including 18 of the 24 grade-12 biology items, fasting Ramadan keyed "recommended" and smoking keyed as a way to keep healthy. Reported as <a href="https://github.com/mbzuai-nlp/ArabicMMLU/issues/3">ArabicMMLU #3</a> and upstream on EXAMS #4.</li>
    <li><strong>MMLU</strong> (the most widely used knowledge benchmark): 6,825 test questions answered by hand and compared with MMLU-Redux 2.0, the published re-annotation. They cover physics, astronomy, chemistry, mathematics, statistics, electrical engineering, computer science, computer security, formal logic, econometrics, medical genetics and biology, plus every item Redux never sampled in virology, anatomy, college medicine, nutrition, clinical knowledge, professional medicine, macroeconomics, professional accounting, geography, prehistory, high-school and professional psychology, government, sociology, marketing and miscellaneous. <strong>136 problems Redux does not flag</strong> (58 wrong keys, 18 with no or two correct options; 13 wrong keys among the 66 virology items Redux never sampled). Examples: "ice slush makes water denser" keyed true, an NMR item keyed to the reverse of its own statement, 14 + (&minus;71) keyed 57, ozone destruction keyed as a biotic factor, a DES round subkey keyed 56 bits, three macroeconomics items keyed to say that easy money lowers net exports, systematic desensitization keyed as "existential therapy", and the Federal National Mortgage Association keyed as FEMA. Five Redux corrections also look wrong. In college chemistry, which Redux annotated in full, this independent pass found 22 of its 25 flags. Reported as <a href="https://github.com/aryopg/mmlu-redux/issues/9">MMLU-Redux #9</a>; the Redux maintainers have assigned the items to their subject annotators for review.</li>
    <li><strong>Multilingual MMLU</strong>: all 141 of these MMLU problems are still in OpenAI&rsquo;s MMMLU (14 languages, professional translators) and Cohere&rsquo;s Global-MMLU (42 languages) with the same keys, e.g. 8 &bull; (&minus;7) &bull; (&minus;1) keyed &minus;63 in every language. Five are in the 400-question Global-MMLU-Lite. Reported as <a href="https://github.com/openai/simple-evals/issues/143">simple-evals #143</a>.</li>
    <li><strong>All findings in one dataset:</strong> 2,928 problems in 24 benchmarks, 2,058 of which change scoring, published on Hugging Face with error rates by section. See <a href="/projects/benchmark-errata/">Benchmark Errata</a>.</li>
    <li><strong>MMLU-Pro</strong> (12,032 ten-option questions): the 1,139 questions it takes from TheoremQA and SciBench traced back to their sources. The conversion <strong>added 8 errors</strong> (4 keys pointing at the wrong option while the source key is right, e.g. a Lah number keyed 720 instead of 1800; 4 items whose options cannot answer the question, e.g. a probability question with the options 1&ndash;10), and <strong>29 of the 34 wrong source keys</strong> we had found are still wrong there, 23 with no correct option at all. Random samples of its 4,083 STEM-website items (462 questions read, covering every subject) found 16 more wrong or impossible keys (3.5%), 3 questions with two or more correct options (one has four working sort routines), several unanswerable questions and one pair of identical questions keyed differently. Computer science was worst (5 of 30) and biology clean. Reported as <a href="https://github.com/TIGER-AI-Lab/MMLU-Pro/issues/85">MMLU-Pro #85</a>.</li>
    <li><strong>MMLU-ProX</strong> (MMLU-Pro translated into 29 languages, 11,829 questions each): <strong>87 of the 89 problems</strong> we reported in MMLU-Pro are still there, unchanged apart from spacing, with the same key in every language. 52 of them are wrong keys or questions with no correct option. Its review fixed only a duplicate pair. Reported as <a href="https://github.com/weihao1115/MMLU-ProX/issues/5">MMLU-ProX #5</a>.</li>
    <li><strong>Checking an AI-judge audit:</strong> the Jais 3 paper (arXiv 2611.10224) publishes "verified" Arabic benchmarks, filtered by three LLM judges. Used as ground truth, our hand-checked errors show the filter caught <strong>181 of 205 (88%)</strong> in ArabicMMLU but only <strong>2 of 87</strong> in MMLU-ProX, missing mostly computational keys and questions with no correct option. <a href="https://github.com/nadeaujonny/physics-benchmark-audit/tree/main/jais3-verified">Comparison</a>; reported as <a href="https://github.com/ifm-ai/gen-eval-arabic/issues/2">gen-eval-arabic #2</a>.</li>
    <li><strong>BIG-bench physics tasks</strong> (Google's 200-task benchmark; repository now archived): every answer recomputed. In <code>physics_questions</code>, <strong>7 of 53</strong> keyed answers are wrong, e.g. a hare's nap keyed 22.1 h when the tortoise finishes the whole race in 16.7 h, and momentum at half the mass and triple the speed keyed 72 instead of 36. In the formula-choice task <code>physics</code>, <strong>24 of 229</strong> items have a second correct option or a keyed formula that does not fit (parallel-plate questions keyed to point-charge formulas). The repository is read-only, so these are recorded in the <a href="https://github.com/nadeaujonny/physics-benchmark-audit/tree/main/bigbench">audit repo</a>. Its BIG-Bench-Hard subset was re-checked too: our solvers reproduced the 50 geometric_shapes and 20 date_understanding key errors already reported in <a href="https://github.com/suzgunmirac/BIG-Bench-Hard/issues/20">BBH #20</a> (confirmed there), and 3,396 items in 14 other subtask files came back clean.</li>
    <li><strong>ChemBench</strong> (chemistry benchmark, Nature Chemistry 2025): a cross-model screen over the per-question results the repository ships for about 45 models flagged questions that nearly every strong model "gets wrong" in the same way. Ten turned out to be key errors not yet reported, e.g. GC retention time keyed to <em>decrease</em> with boiling point and cationic polymerisation of styrene keyed fastest in water. Reported as <a href="https://github.com/lamalab-org/chembench/issues/867">ChemBench #867</a>, <a href="https://github.com/mbzuai-nlp/ArabicMMLU/issues/3">ArabicMMLU #3</a>, <a href="https://github.com/hkust-nlp/ceval/issues/100">C-Eval #100</a>.</li>
    <li><strong>IndoMMLU</strong> (Indonesian school exams scraped from quiz sites): all 7,014 questions in twelve subjects read (physics, chemistry, science, biology, economics, geography, social studies, history, sociology, civics, arts, PE), with <strong>452 wrong or unanswerable keys</strong>. Physics had 24 wrong keys and 14 with no correct option (8%). Chemistry had 67 wrong keys and 17 with no correct option (12%; 38% of the grade-12 set). The other subjects ran 4–8%. Some identical questions carry different keys. Examples:
<ul>
<li>a wire cut in half and the halves put in parallel keyed 6 A instead of 2 A</li>
<li>CaCO3 keyed "calcium hydroxide"</li>
<li>Sipadan and Ligitan keyed to Singapore</li>
<li>"Indonesia is a state based on law" keyed to the wrong article of the constitution</li>
<li>the "goat song" keyed as satire instead of tragedy</li>
</ul>
Reported as <a href="https://github.com/fajri91/IndoMMLU/issues/1">IndoMMLU #1</a>.</li>
    <li>Reported as <a href="https://github.com/YangLabHKUST/UGMathBench/issues/1">UGMathBench #1</a>. Lists and code are in the repository's <a href="https://github.com/nadeaujonny/physics-benchmark-audit/tree/main/ugmathbench"><code>ugmathbench/</code></a> folder.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Reporting</strong></summary>

  <div>

  <ul>
    <li>Issues with every correction and its derivation, posted 2026-12-05: <a href="https://github.com/YangLabHKUST/UGPhysics/issues/6">UGPhysics #6</a>, <a href="https://github.com/Zhengsh123/PHYSICS/issues/3">PHYSICS #3</a>, <a href="https://github.com/Open-PRISM/PRISM-Physics-Code/issues/1">PRISM-Physics #1</a>, <a href="https://github.com/zhang-xinyu-1204/PhysReason/issues/5">PhysReason #5</a>, <a href="https://github.com/OpenBMB/OlympiadBench/issues/22">OlympiadBench #22</a>, <a href="https://github.com/mandyyyyii/scibench/issues/10">SciBench #10</a>, <a href="https://github.com/wenhuchen/TheoremQA/issues/6">TheoremQA #6</a>, <a href="https://github.com/inclusionAI/ABench/issues/2">ABench #2</a>, <a href="https://github.com/OpenDFM/SciEval/issues/2">SciEval #2</a>; math: <a href="https://github.com/YangLabHKUST/UGMathBench/issues/1">UGMathBench #1</a>, <a href="https://github.com/ruixiangcui/AGIEval/issues/31">AGIEval #31</a>, <a href="https://github.com/protagolabs/odyssey-math/issues/6">odyssey-math #6</a>, <a href="https://github.com/math-eval/TAL-SCQ5K/issues/1">TAL-SCQ5K #1</a>, <a href="https://github.com/haonan-li/CMMLU/issues/97">CMMLU #97</a>, <a href="https://github.com/OpenLMLab/GAOKAO-Bench/issues/44">GAOKAO-Bench #44</a>, <a href="https://github.com/Portuguese-Benchmark-Datasets/BLUEX/issues/4">BLUEX #4</a>, <a href="https://github.com/mhardalov/exams-qa/issues/4">EXAMS #4</a>, <a href="https://github.com/fajri91/IndoMMLU/issues/1">IndoMMLU #1</a>, <a href="https://github.com/lamalab-org/chembench/issues/867">ChemBench #867</a>.</li>
    <li>The issues were posted before this page and the repository were announced, so the maintainers heard first.</li>
  </ul>

  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>

  <h3>Project Facts</h3>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Chose the target from a survey of checkable physics problems, directed the screens, reviewed the findings and the reports; code and re-derivations done with Claude (Anthropic).</td></tr>
      <tr><th scope="row">Status</th><td>Started 2026-12-04. Reported to all five maintainers 2026-12-05 (PhysReason and OlympiadBench added the same day), with a follow-up on the UGPhysics–PHYSICS cross-check; UGMathBench (math), SciBench and TheoremQA added and reported the same day. UGPhysics v1.1 and UGMathBench v1.1, with the reported problems fixed, were released 2026-12-14; replies from the other maintainers are tracked in the issues above.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>

  <h3>Skills Demonstrated</h3>
  <ul>
    <li><strong>Data quality at scale:</strong> automatic screens tuned to a manageable false-alarm rate, then hand verification</li>
    <li><strong>Physics:</strong> undergraduate and qualifying-exam problems across mechanics, E&amp;M, optics, thermodynamics, quantum, atomic and solid-state physics</li>
    <li><strong>Record linkage:</strong> matching the same problem across three datasets by text similarity and shared numbers</li>
    <li><strong>Estimation:</strong> error rates with exact binomial intervals from random samples</li>
  </ul>

  <p>Source: <a href="https://github.com/nadeaujonny/physics-benchmark-audit">github.com/nadeaujonny/physics-benchmark-audit</a></p>

  </div>
</details>
