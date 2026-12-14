---
layout: default
title: "UCLA Extension Data Science – Coursework & Projects"
description: "Jonathan Nadeau's UCLA Extension Data Science (June – December 2026): five courses covering Excel, Python, SQL, R, big data and machine learning, completed with 100% in every course, with three published projects."
stack:
  - Python
  - R
  - SQL
  - Excel
  - scikit-learn
  - XGBoost
  - PyTorch
  - Hadoop ecosystem
---

<a href="/projects/#ucla-data-science" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>UCLA Extension Data Science</h1>

<blockquote>
  <p>A five-course program (COM SCI X 450 series) taken June – December 2026, alongside my work at Escape Communications. Completed December 2026 with 100% in all five courses. Earlier, I completed Google Data Analytics (Coursera) with 100% across all nine courses.</p>
</blockquote>

<div>
{% include tech-badges.html %}
</div>

<h2>Projects</h2>

<div class="grid">
  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-superstore-discount-threshold/" aria-label="Open UCLA project: Where Discounting Stops Paying">
      <div class="project-card-content">
        <h2>450.00 · Python · Excel</h2>
        <h3>Where Discounting Stops Paying</h3>
        <p>Profit threshold analysis of 9,994 retail order lines: losses start above a 20% discount, and one line in seven is past it. ANOVA verified in two tools.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-college-scorecard/" aria-label="Open UCLA project: Do Expensive Colleges Pay Off?">
      <div class="project-card-content">
        <h2>450.2 · R</h2>
        <h3>Do Expensive Colleges Pay Off?</h3>
        <p>College Scorecard EDA of 1,546 four-year colleges: price vs. net price, a curved cost–earnings payoff, and why who enrolls matters as much as price.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-ai-and-jobs/" aria-label="Open UCLA project: AI and Jobs">
      <div class="project-card-content">
        <h2>450.2 · R · Group project</h2>
        <h3>AI and Jobs: Who's Exposed, Who's Paid, and Who's Using It</h3>
        <p>Four public datasets merged on occupation code for 750 jobs: exposed jobs pay more because they need degrees, but over half of jobs show no AI use yet.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
</div>

<h2>Courses</h2>

<details open>
  <summary><strong>COM SCI X 450.00 – Data Science Fundamentals</strong> (Summer 2026 · Complete, 100%)</summary>
  <div>
  <p>Analytical questions and hypotheses, data preparation, basic statistics and introductory modeling in Excel and Python, and communicating results.</p>
  <ul>
    <li>Weekly Excel and Jupyter work on a Shark Tank pitch dataset: cleaning and preparation in Excel, then pandas, SciPy hypothesis tests and seaborn/matplotlib charts in Python.</li>
    <li>Final project: <a href="/projects/ucla-superstore-discount-threshold/">Where Discounting Stops Paying</a>, analysis in Python independently reproduced in Excel (Power Query, PivotTables, Analysis ToolPak), with a 10-slide deck and recorded presentation.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>COM SCI X 450.1 – Introduction to Data Science</strong> (Summer 2026 · Complete, 100%)</summary>
  <div>
  <p>The data science process end to end: project goals, acquiring and cleaning data in Python, SQL and R, exploratory analysis, and introductory supervised and unsupervised learning.</p>
  <ul>
    <li><strong>SQL:</strong> business questions answered against a star-schema sales database and an Amazon product database in SQLite (joins, aggregation, filtering by date).</li>
    <li><strong>Python:</strong> core Python on Ames housing data; pandas EDA on UFO sighting reports; Excel macro workbooks.</li>
    <li><strong>Machine learning:</strong> logistic regression on UCI bank marketing data with feature selection and one-hot encoding; decision tree and random forest classifiers on Titanic survival.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>COM SCI X 450.3 – Big Data Management</strong> (Summer 2026 · Complete, 100%)</summary>
  <div>
  <p>Storage and processing when data outgrows one machine.</p>
  <ul>
    <li><strong>Hadoop core:</strong> HDFS, MapReduce and YARN, and the ecosystem around them: Hive, HBase, Sqoop, Flume, Kafka and Spark.</li>
    <li><strong>Architectures:</strong> NoSQL data store types, data warehouses, data lakes and lakehouses, big data processing patterns and software architectures, containers and cloud.</li>
    <li><strong>Governance and process:</strong> data governance, GDPR and U.S. privacy law, data strategy, the Team Data Science Process life cycle, and data science job roles.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>COM SCI X 450.2 – Exploratory Data Analysis and Visualization</strong> (Fall 2026 · Complete, 100%)</summary>
  <div>
  <p>The iterative EDA process in R: cleaning raw data, summary statistics, distributions, regression diagnostics and visualization for presentations.</p>
  <ul>
    <li>Homework on distributions, regression and model diagnostics, and a first pass at the College Scorecard.</li>
    <li>Weekly discussion analyses, including an interaction model of AI exposure × degree requirement on salary across 667 occupations, which became the prototype for the group project.</li>
    <li>Individual project: <a href="/projects/ucla-college-scorecard/">Do Expensive Colleges Pay Off?</a></li>
    <li>Group project: <a href="/projects/ucla-ai-and-jobs/">AI and Jobs</a>, which I led on data, analysis, slides and video.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>COM SCI X 450.4 – Machine Learning Using Python</strong> (Fall 2026 · Complete, 100%)</summary>
  <div>
  <p>Training, evaluating and improving models in Python, from linear models to neural networks. Nine homework notebooks, each built from the math up and checked against expected results:</p>
  <table>
    <thead><tr><th scope="col">HW</th><th scope="col">Topic</th></tr></thead>
    <tbody>
      <tr><td>0</td><td>Python, NumPy and pandas readiness</td></tr>
      <tr><td>1</td><td>Linear regression</td></tr>
      <tr><td>2</td><td>Logistic regression (breast cancer diagnosis)</td></tr>
      <tr><td>3</td><td>PCA and SVD (handwritten digits)</td></tr>
      <tr><td>4</td><td>Polynomial features and regularization</td></tr>
      <tr><td>5</td><td>Gini impurity, random forests and gradient boosting</td></tr>
      <tr><td>6</td><td>XGBoost classification</td></tr>
      <tr><td>7</td><td>Deep learning with PyTorch</td></tr>
      <tr><td>8</td><td>Convolutional neural networks for image classification</td></tr>
    </tbody>
  </table>
  <p><strong>Optional final project:</strong> which corporate occupations in Los Angeles offer the best mix of pay, growth, job security, AI resilience and hours for someone with my background, and whether a master's degree changes that. Plan: merge BLS wage and projection data, O*NET skills and AI exposure on occupation code; cluster occupations by skill profile with PCA and k-means; and model earnings from Census ACS microdata with gradient boosting.</p>
  </div>
</details>
