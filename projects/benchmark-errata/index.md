---
layout: default
title: Benchmark Errata – 2,928 Hand-Checked Errors in 24 AI Benchmarks
description: "A published dataset of every answer-key problem found in an audit of 24 public LLM evaluation benchmarks (MMLU, MMLU-Pro, CMMLU, ArabicMMLU, IndoMMLU, EXAMS and others): 2,928 problems, 2,061 of which change how a model is scored, with error rates by benchmark section and how the errors spread into translated and derived benchmarks."
stack:
  - Python
  - pandas
  - matplotlib
  - Hugging Face
  - Git
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Benchmark Errata – 2,928 Hand-Checked Errors in 24 AI Benchmarks</h1>

<blockquote>
  <p>AI models are ranked on multiple-choice benchmarks, and a model that gives the right answer to a question with a wrong key is marked wrong. Over two weeks I audited 24 public benchmarks question by question, reported each set of findings to its maintainers, and then merged everything into one clean table: <strong>2,928 problems, 2,061 of which change how a model is scored</strong>. The table is published as a dataset so that anyone can drop or re-key those items.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Dataset" text="<a href='https://huggingface.co/datasets/jonnynadeau/benchmark-errata'>huggingface.co/datasets/jonnynadeau/benchmark-errata</a> (CSV, CC BY 4.0); audit notes and code: <a href='https://github.com/nadeaujonny/physics-benchmark-audit'>github.com/nadeaujonny/physics-benchmark-audit</a>" %}
</div>

<details open>
  <summary><strong>The Question</strong></summary>
  <p>How often is a published benchmark's answer key wrong, where are the errors concentrated, and do they survive when a benchmark is translated or rebuilt into a new one?</p>
</details>

<details open>
  <summary><strong>The Data</strong></summary>
  <ul>
    <li>About 100 audit files in 25 different layouts, one or more per benchmark, merged into one schema: benchmark, item id, subject, category, whether it affects scoring, the keyed answer, the correct answer, the reason, and the GitHub issue where it was reported.</li>
    <li>Six categories: wrong key (1,716), no correct option (239), two or more correct options (106), unanswerable or flawed (202), doubtful (93), and other defects such as garbled or untranslated text (572).</li>
    <li>A first merge silently lost 66 rows: several benchmarks number their questions separately within each subject file, so item 5 in chemistry and item 5 in law collided. Checking the merged counts against each audit's own totals caught it; ids now carry their file or subject.</li>
  </ul>
</details>

<details open>
  <summary><strong>Error Rates</strong></summary>
  <p>Where a section was read in full or sampled at random, the error rate can be estimated with a confidence interval. Of 26 sections read in full, 22 have 1–9% scoring errors and three exceed 20%. Pooled over all 30,754 questions read in full, 4.7% score wrongly.</p>
  <img src="/projects/benchmark-errata/error_rates.png" alt="Dot plot of scoring-error rates with 95% intervals for 33 benchmark sections; most fully read sections fall between 1% and 9%, while ABench-Physics (23%), ArabicMMLU's EXAMS-derived humanities (28%) and EXAMS Bulgarian physics and chemistry (60%) are far higher." style="max-width:100%">
  <p><em>Each row is a benchmark section, read question by question (filled) or checked on a seeded random sample (open); n in brackets. Bars are Wilson 95% intervals. MMLU counts only problems not already flagged by MMLU-Redux 2.0.</em></p>
  <ul>
    <li><strong>The worst cases are broken data, not hard questions.</strong> In EXAMS's Bulgarian physics and chemistry papers the key matches the right answer about as often as chance (60% wrong): the answer column was shifted in extraction. The Arabic EXAMS items imported into ArabicMMLU carry the same wrong keys.</li>
    <li><strong>The big English benchmarks are cleaner but not clean.</strong> MMLU still has about 1.2% scoring errors beyond those the MMLU-Redux re-annotation already flagged, and CMMLU 2.0%.</li>
  </ul>
</details>

<details open>
  <summary><strong>How Errors Spread</strong></summary>
  <ul>
    <li><strong>MMLU → MMMLU and Global-MMLU:</strong> all 141 MMLU problems are still in OpenAI's MMMLU (14 languages) and Cohere's Global-MMLU (42 languages) with the same keys. Reported as <a href="https://github.com/openai/simple-evals/issues/143">simple-evals #143</a>.</li>
    <li><strong>TheoremQA and SciBench → MMLU-Pro → MMLU-ProX:</strong> 29 wrong source keys survived into MMLU-Pro, which added 8 of its own; 87 of 89 known MMLU-Pro problems are still in all 29 languages of MMLU-ProX.</li>
    <li><strong>An AI-judge audit as a check:</strong> the Jais 3 "verified" benchmarks, filtered by three LLM judges, removed 181 of our 205 ArabicMMLU errors (88%) but only 2 of 87 in MMLU-ProX.</li>
  </ul>
</details>

<details open>
  <summary><strong>Using It</strong></summary>
  <p>Filter the dataset to <code>affects_scoring == True</code> for a benchmark and drop or re-key those items before scoring. The counts are lower bounds: most benchmarks were sampled, not read in full.</p>
</details>
