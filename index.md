---
layout: default
description: "Jonathan Nadeau — Data analyst and AI automation developer. 82 projects: internal ERP, BOM and test tools for a manufacturer, plus SQL, Python, R, Excel, Tableau, Power BI and ML analyses."
---

<section class="home-hero">
  <img class="home-hero-photo"
       src="assets/profile-headshot.jpg"
       alt="Jonathan Nadeau profile photo"
       width="180" height="180">
  <div class="home-hero-text">
    <h1>Jonathan Nadeau</h1>
    <p class="home-hero-role">Data Analyst &amp; AI Automation Developer</p>
    <p class="home-hero-tagline">I build AI-assisted tools that turn messy operational data into answers people use.</p>
    <div class="home-hero-actions">
      <a href="projects" class="btn btn-primary">View My Projects</a>
      <a href="#contact" class="btn">Contact Me</a>
    </div>
  </div>
</section>

---

## Portfolio Overview

82 projects across nine areas, from internal tools used daily at a manufacturer to course projects and independent research.

- **[Escape Communications – Professional Work](/projects/#escape-communications)** — 19 internal tools built for a defense and telecom electronics manufacturer: ERP dashboards and data-quality reports, BOM checking and live part sourcing, and engineering test and FPGA automation. Three more in progress.
- **[Operations &amp; Business Systems](/projects/#operations-projects)** — seventeen projects around purchasing, planning, scheduling, quality, finance, audit, pricing, system access, data quality and support: an MRP and capacity tool, a quote comparison that finds the cheapest award, a shop scheduler, a schedule risk checker, control charts and gauge studies, a payables audit tool, a user access review tool, a data migration checker, three Excel workbooks (three-way match, margin bridge and a 13-week cash forecast), a tested on-time delivery metric in dbt, a daily data load checker, an AI email reader with a safety net, a support ticket study, a grocery promotion study and a spare-parts forecasting study.
- **[Analytics Projects](/projects/#analytics-projects)** — 15 end-to-end projects in SQL, Excel, Tableau, Power BI, Python, R, Looker Studio and machine learning, covering sales, healthcare, supply chain, finance, retention, churn and experimentation.
- **[UCLA Extension Data Science](/projects/#ucla-data-science)** — three course projects (discount profitability, college cost vs. earnings, AI exposure and jobs) plus a coursework overview.
- **[Automated Systems](/projects/#automated-systems)** — three self-running pipelines: a paper-trading bot, a news-intelligence pipeline and a weather data pipeline.
- **[Math & Physics Research](/projects/#mathematical-research)** — found a 17-vertex counterexample to an open graph conjecture, smaller than the published one, confirmed by three programs and a Lean 4 proof; proved two partition inequalities a 2026 paper lists as open; independently reproduced the published records for the Thomson problem in a disk and showed a 2026 paper's claimed improvements were precision artifacts. New in December 2026: disproved a published remark on partition excedances (with a proof of infinitely many sign changes), found the exact least period of the Andrews–El Bachraoui functions, and raised the lower bound for the open (9, 23) case of triangle-regular graphs to 24 vertices.
- **[Research Checks](/projects/#research-checks)** — recomputed 39,206 test results from 6,338 published psychology papers; 10.9% disagree with their own p-value, plus a confidence-interval check across 36,161 papers; one flagged error has already been confirmed by its authors, with a journal correction requested; and 205 wrong answer keys found and corrected in eight physics and science benchmarks used to grade AI models, plus more in five math benchmarks and in MMLU-Pro, where 29 of those errors were carried over and 8 new ones added in conversion; its 29-language translation, MMLU-ProX, still has 87 of the 89 problems reported. All findings are published as one [dataset](/projects/benchmark-errata/): 2,928 problems in 24 benchmarks.
- **[Small Business Tools](/projects/#small-business-tools)** — thirteen free browser tools, [all on one page](/projects/business-tools/): bank statement PDFs to Excel with a balance check, a 13-week cash forecast, 1099 prep, a sales tax check, list matching, bookkeeping, food cost, seller profit, rent, subscriptions and freelance income.
- **[Games &amp; Media](/projects/#games-media)** — Track Master, a rhythm game for phone and PC with 64 songs, and Software Breakdowns, a one hundred fifty-one-episode podcast on how software really works.

**Data I've worked with**
- **Business and operations:** ERP orders, shipments, shortages and inventory; bills of materials and live DigiKey/Mouser part data; supply chain and procurement; retail and e-commerce sales (Superstore, Olist, 181K+ orders); 106,139 store-weeks of grocery scanner data; financial statements from SEC 10-K filings
- **Engineering and manufacturing:** about 19 years of failure, rework and production test records; FPGA build reports, VHDL testbench results and logic analyzer captures; embedded message definitions
- **IT support:** 141,712 updates on 24,918 ServiceNow tickets
- **Public and government:** College Scorecard; BLS wages, O*NET, AI exposure and Anthropic Economic Index usage; USAJobs listings; CDC chronic disease indicators; NWS weather observations; Nashville property records; healthcare records
- **Markets and media:** ten years of daily market prices; news sentiment; 59 RSS feeds from 42 outlets
- **Customers and experiments:** telecom churn, cohort retention and A/B test data
- **Other:** a 1,492-trim vehicle catalog; graph-theory conjectures; published Thomson-problem charge configurations; full texts of 6,338 published research papers

**Tools I've used**
- **Python:** pandas, NumPy, SciPy, statsmodels, scikit-learn, XGBoost, PyTorch, SHAP, FinBERT, Streamlit, openpyxl, pdfplumber, python-docx, tkinter
- **SQL and databases:** BigQuery, MySQL, Oracle, SQLite, DuckDB, dbt, Microsoft Access (ODBC)
- **BI and spreadsheets:** Excel (Power Query, pivot tables, dashboards, financial modeling), Power BI (DAX), Tableau, Looker Studio
- **R:** dplyr, ggplot2, regression, k-means
- **Engineering:** Vivado, GHDL, ModelSim, XSim, Wireshark
- **Other:** REST APIs, JavaScript, PDF.js, C, VBA, Lean 4, Hadoop/Spark, Ubuntu, Git and GitHub Pages
- **AI:** Claude, Claude Code, Claude Cowork, ChatGPT, Codex, Julius AI

## How I Build with AI

I build most of my tools with Claude Code, held to the same standard as any other engineering work:

- **Spec first:** every tool starts as a written spec of what its users asked for, its inputs, and what a correct result looks like.
- **Tests before trust:** automated tests ship with every tool (1,000+ on the ERP operations dashboard, 331 on the VHDL testbench runner), so AI-written code has to pass the same checks as anything else.
- **Verify against the source:** I check output against the source data and the real system, not just against what the code claims to do.
- **Sensitive data stays local:** export-controlled company data never goes to an AI service; the tools run on local machines.
- **Documented hand-off:** each tool ships with a plain-language user guide for the people who use it.

---

## My Timeline

### Data Analytics (October 2025 – Present)
- Google Data Analytics (October 2025 – January 2026) · 100% across all 9 courses
- Building GitHub Pages Analytics Portfolio (January 2026 – Present)
- [UCLA Extension Data Science](/projects/ucla-data-science/) (June 2026 – December 2026) · completed, 100% in all 5 courses
- Data Analyst &amp; Application Developer at Escape Communications (July 2026 – Present)

### Math Instruction (September 2023 – October 2025)
- Mr. J's Academy Private School Instructor (September 2023 – June 2025)
- Blue Train College Prep Mathematics Tutor and SAT Prep Specialist (June 2023 – February 2025)
- Torrance Unified School District Substitute Teacher (January 2024 – June 2024)
- Wyzant Mathematics Tutor (February 2024 – May 2025)
- CSULB Single Subject Teaching Credential in Mathematics Coursework 4.0 GPA (August 2024 – May 2025)
- Lab Technician at Escape Communications (Summer 2025)
- Student Teaching High School Math (August 2025 – October 2025)

### University of California, Santa Barbara (September 2018 – March 2023)
- Computer Engineering (September 2018 – March 2021)
  - CMPSC 16, 24, 32, 40 (C++); ECE courses (Circuit Analysis)
  - Linear Algebra; Differential Equations; Chemistry; Physics
- Mathematics, Minor in Secondary Math and Science Education (March 2021 – March 2023)
  - PSTAT, Pure Math, Pedagogy
  - Tutor at Kumon (Summer 2022)
  - UCSB Pre-Professional High School Algebra Tutoring (130 hours)
  - Major GPA: 3.5
  - 4x Dean's Honors
- Lab Technician at Escape Communications (Summers 2019–2023)

### South Torrance High School (September 2014 – June 2018)
- 4.4 weighted GPA
- AP scores: 5 AP Chemistry, 5 AP Calculus BC, 4 AP Computer Science A, 4 AP Physics Mechanics
- 1440 SAT
- 800 SAT Subject Test: Mathematics Level 2
- 790 SAT Subject Test: Chemistry
- Premier Club Soccer – ranked #2 in Southern California
- Varsity High School Soccer – CIF Finalists
- Connect Club Ambassador
- CSF School Club Tutor + private clients (Math, Spanish, English, Chemistry)
- Lab Technician at Escape Communications (Summers 2017, 2018)

---

## Education
- **Bachelor's Degree in Mathematics** -- UCSB  
- **Minor: Secondary Mathematics & Science Education** -- UCSB
- **Single Subject Teaching Credential Coursework (Mathematics)** -- CSULB (4.0 GPA)
- **Data Science** -- UCLA Extension (completed December 2026, 100% in all 5 courses) · [Coursework &amp; projects](/projects/ucla-data-science/)
- **Google Data Analytics** -- Coursera (completed January 2026, 100% in all 9 courses)

---

<h2 id="contact">Contact</h2>
- **Email:** [nadeau.jonny@gmail.com](mailto:nadeau.jonny@gmail.com)  
- **LinkedIn:** [linkedin.com/in/nadeau-jonathan](https://www.linkedin.com/in/nadeau-jonathan)  
- **GitHub:** [github.com/nadeaujonny](https://github.com/nadeaujonny)
- **Resume:** [Download Resume](/assets/Jonathan_Nadeau_Resume.pdf)
