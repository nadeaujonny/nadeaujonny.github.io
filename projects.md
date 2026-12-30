---
layout: default
title: Projects
permalink: /projects/
description: "82 projects by Jonathan Nadeau: internal ERP, BOM and engineering test tools built at Escape Communications, purchasing, planning and ERP data tools, small business tools, UCLA data science coursework, automated pipelines, math and physics research, published-research checks, analytics in SQL, Python, R, Excel, Tableau and Power BI, a browser game and a podcast."
---

<a href="/" class="back-to-projects btn" aria-label="Back to homepage">&larr; Back to Homepage</a>

<h1 style="text-align: center;">Projects</h1>

<h2 class="projects-section-heading" id="escape-communications">Escape Communications – Professional Work</h2>

<p class="escape-intro">Internal tools I've built since July 2026 as Data Analyst &amp; Application Developer at Escape Communications, a defense and telecom electronics manufacturer in Torrance. Each one started from a real request, was planned in Claude and built with Claude Code from written work orders, tested against answer keys worked out before the code ran, and shipped as an offline Windows tool with a user guide. Data stays local; tools for controlled programs were built and tested on synthetic data only.</p>

<h3 class="escape-group-heading">ERP, Operations &amp; Reporting</h3>

<div class="grid">
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/pedyn-dashboard/" aria-label="Open Escape Communications project: Operations Dashboard over a 20-Year-Old ERP">
      <div class="project-card-content">
        <h2>Python · pandas · HTML/JS</h2>
        <h3>Operations Dashboard over a 20-Year-Old ERP</h3>
        <p>A read-only, offline, 11-page operations dashboard over the company's Access-based ERP: open orders, shipments, shortages and changes in one place. Nine releases in under two weeks; 1,053 automated tests.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/erp-health-report/" aria-label="Open Escape Communications project: ERP Health & Insight Report">
      <div class="project-card-content">
        <h2>Python · SQL (ODBC) · Excel</h2>
        <h3>ERP Health &amp; Insight Report</h3>
        <p>Audits a copy of the ERP database and writes a 10-sheet Excel report of 76 data-quality and operational checks across 11 domains. 1,179 tests; verified cell by cell.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/shortage-report-to-excel/" aria-label="Open Escape Communications project: Shortage Report to Excel">
      <div class="project-card-content">
        <h2>Python · pdfplumber · openpyxl</h2>
        <h3>Shortage Report to Excel</h3>
        <p>Turns the ERP's material-shortage PDF into a checked Excel workbook, now with PO numbers and promised dates pulled from the database. Replaced about 600 hand-typed values per report.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/iso-9001-data-capture/" aria-label="Open Escape Communications project: ISO 9001 Management Review Data Capture">
      <div class="project-card-content">
        <h2>Python · SQL (ODBC) · Excel</h2>
        <h3>ISO 9001 Management Review Data Capture</h3>
        <p>Rebuilds the six ISO 9001 management-review workbooks straight from the ERP database, matching four years of historical reports and highlighting every cell that needs human judgment.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/audit-log-tool/" aria-label="Open Escape Communications project: Inventory Audit Log Tool">
      <div class="project-card-content">
        <h2>Python · openpyxl · tkinter</h2>
        <h3>Inventory Audit Log Tool</h3>
        <p>Merges each physical-inventory count workbook into one running audit log with a column per count, written atomically so the quality record is never half-written or silently overwritten.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
</div>
<h3 class="escape-group-heading">BOM, Parts &amp; Purchasing</h3>

<div class="grid">
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/bom-checker/" aria-label="Open Escape Communications project: BOM Checker">
      <div class="project-card-content">
        <h2>Python · openpyxl · pytest</h2>
        <h3>BOM Checker</h3>
        <p>Flags 12 kinds of defects in schematic bill-of-materials exports (duplicates, missing fields, quantity and designator mismatches, part-number spec checks) without ever changing the BOM. 436 tests.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/bom-sourcing-tool/" aria-label="Open Escape Communications project: BOM Sourcing Tool">
      <div class="project-card-content">
        <h2>Python · REST APIs · Excel</h2>
        <h3>BOM Sourcing Tool</h3>
        <p>Looks up every BOM part live at DigiKey and Mouser and answers three questions: redesign risk, estimated build cost and restock timing. 1,210 tests; prices verified exact on a same-day check.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/eol-finder/" aria-label="Open Escape Communications project: End-of-Life Parts Finder & Impact Analyzer">
      <div class="project-card-content">
        <h2>Python · REST APIs · SQLite</h2>
        <h3>End-of-Life Parts Finder &amp; Impact Analyzer</h3>
        <p>Checks every purchased part's lifecycle status at Mouser and DigiKey and lists the ones going end-of-life, with what they affect. Scanned 1,265 parts and flagged 112.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/bom-inventory-check/" aria-label="Open Escape Communications project: BOM to ERP Inventory Check">
      <div class="project-card-content">
        <h2>Python · SQL · Excel</h2>
        <h3>BOM to ERP Inventory Check</h3>
        <p>Matches each BOM line to the ERP and reports stock two independent ways, side by side, so disagreements in the inventory records are visible instead of hidden.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/bom-common-parts-finder/" aria-label="Open Escape Communications project: BOM Common Parts Finder">
      <div class="project-card-content">
        <h2>Python · openpyxl</h2>
        <h3>BOM Common Parts Finder</h3>
        <p>Finds the parts shared across two or more boards' BOMs, in the requester's exact template. Built in one day: 530 of 845 parts shared across 10 BOMs.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/temp-range-checker/" aria-label="Open Escape Communications project: BOM Operating Temperature Range Checker">
      <div class="project-card-content">
        <h2>Python · REST APIs · pdfplumber</h2>
        <h3>BOM Operating Temperature Range Checker</h3>
        <p>Checks every part on a BOM against a required temperature range using distributor APIs and the manufacturer's own datasheet, with the basis and source of every answer.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
</div>
<h3 class="escape-group-heading">Engineering, Test &amp; Lab Tools</h3>

<div class="grid">
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/failure-analysis-search/" aria-label="Open Escape Communications project: Failure Analysis Search Tool">
      <div class="project-card-content">
        <h2>Python · Streamlit · TF-IDF</h2>
        <h3>Failure Analysis Search Tool</h3>
        <p>Makes about 19 years of hardware failure and rework records searchable, including by component reference designator, which before only existed as free text. In use since July 2026.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/test-log-report-tool/" aria-label="Open Escape Communications project: Production Test Log Report Tool">
      <div class="project-card-content">
        <h2>Python · Word/Excel output</h2>
        <h3>Production Test Log Report Tool</h3>
        <p>Turns about 19 years of messy production test-station logs into Word or Excel reports for any board or date range. 359,910 records reconciled; largest report cut from about 150 s to 14 s.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/protocol-doc-generator/" aria-label="Open Escape Communications project: Protocol Command Documentation Generator">
      <div class="project-card-content">
        <h2>Python · python-docx · HTML</h2>
        <h3>Protocol Command Documentation Generator</h3>
        <p>Generates the Word (and HTML) interface documentation for internal protocol commands from the same JSON that generates the C++ code, so the docs can't drift from the code. In use.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/register-doc-generator/" aria-label="Open Escape Communications project: FPGA Register Map Documentation Generator">
      <div class="project-card-content">
        <h2>Python · python-docx · HTML</h2>
        <h3>FPGA Register Map Documentation Generator</h3>
        <p>Turns a folder of FPGA control-register JSON descriptions into one Word document (and an HTML page) of generics, registers and interrupts tables, matching the engineer's hand-made format.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/vivado-report-reader/" aria-label="Open Escape Communications project: FPGA Build Report Reader">
      <div class="project-card-content">
        <h2>Python · tkinter</h2>
        <h3>FPGA Build Report Reader</h3>
        <p>Reads a whole Vivado FPGA build folder (timing, DRC, logs, routing, utilization) and returns one page with a verdict: CLEAN, NEEDS ATTENTION, FAILED or INCOMPLETE.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/testbench-regression-runner/" aria-label="Open Escape Communications project: Testbench Regression Runner">
      <div class="project-card-content">
        <h2>Python · GHDL · ModelSim · XSim</h2>
        <h3>Testbench Regression Runner</h3>
        <p>Runs every VHDL testbench in a project in one batch and returns one results table with a plain-English explanation of each result and what changed since the last run.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/ila-waveform-checker/" aria-label="Open Escape Communications project: FPGA Logic Analyzer Capture Checker">
      <div class="project-card-content">
        <h2>Python (standard library)</h2>
        <h3>FPGA Logic Analyzer Capture Checker</h3>
        <p>Reads an on-chip logic analyzer capture of an FPGA message loopback, rebuilds the message stream, runs 13 named checks and returns PASS, FAIL or INCONCLUSIVE instead of reading the waveform by eye.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
  <div class="col-6">
    <a class="project-card-link system-card escape-card" href="/projects/escape/message-schema-toolkit/" aria-label="Open Escape Communications project: Embedded Message Schema Toolkit">
      <div class="project-card-content">
        <h2>Python · C/C++ headers · Wireshark</h2>
        <h3>Embedded Message Schema Toolkit</h3>
        <p>Reads the C/C++ headers that define an embedded system's messages and uses them to decode, encode, generate test cases, send and receive, and generate a Wireshark dissector. 732 tests, built on a fictional protocol.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>
</div>

<h3 class="escape-group-heading">In progress</h3>
<ul class="escape-in-progress">
  <li><strong>ERP front-end redesign:</strong> Editing the VBA code and form layouts of the company's Access ERP front end from a change list written by two daily users, then compiling a new front end over the existing database.</li>
  <li><strong>HDL Translator:</strong> Translates synthesizable VHDL to Verilog and proves each translation by simulation plus a structural check. 293 tests; beat the best-known free translator on verified translations in benchmarking.</li>
  <li><strong>Company website redesign:</strong> Stage 1 design previews for the company's public site.</li>
</ul>

<h2 class="projects-section-heading" id="operations-projects">Operations &amp; Business Systems</h2>

<p class="escape-intro">Personal projects built around everyday work in purchasing, planning, scheduling, quality, finance, audit, pricing, system access, support and reporting. They use public or made-up data and are separate from my work at Escape.</p>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #071a33 0%, #1d4f91 55%, #3f7fca 100%);" href="/projects/planner-workbench/" aria-label="Open Operations and Business Systems project: Planner Workbench">
      <div class="project-card-content">
        <h2>JavaScript · Python · MRP</h2>
        <h3>Planner Workbench – MRP &amp; Clear-to-Build</h3>
        <p>What to order, what to expedite and which work orders can build. Reruns the whole plan for each late part to show which call to a supplier is worth making first. Matched a second engine in Python on 400 test factories.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #0a1c33 0%, #1757ac 55%, #257de0 100%);" href="/projects/on-time-metric-dbt/" aria-label="Open Operations and Business Systems project: On-Time Delivery, Five Ways">
      <div class="project-card-content">
        <h2>dbt · SQL · DuckDB</h2>
        <h3>On-Time Delivery, Five Ways</h3>
        <p>The same 99,441 real orders are 93% or 52% on time depending on the definition. Five tested definitions side by side, one of them a common date bug, and a dashboard to switch between them.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #04211c 0%, #0f6b5c 55%, #1b9c86 100%);" href="/projects/erp-load-check/" aria-label="Open Operations and Business Systems project: ERP Load Check">
      <div class="project-card-content">
        <h2>JavaScript · Data validation</h2>
        <h3>ERP Load Check – Data Migration Validator</h3>
        <p>Maps legacy exports to load templates, cleans values, holds rows that would load wrong, finds duplicate vendors, and reconciles row counts and dollar totals to the old system.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #1c0f2b 0%, #6b3fa0 55%, #9163cc 100%);" href="/projects/ack-reader/" aria-label="Open Operations and Business Systems project: Acknowledgment Reader">
      <div class="project-card-content">
        <h2>Claude · AI evaluation · JavaScript</h2>
        <h3>Acknowledgment Reader – AI with a Safety Net</h3>
        <p>AI reads supplier emails; code checks every date against the email and the order before it is applied. Tested by damaging 1,736 correct readings on purpose and on 480 fresh emails.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #0b1a0f 0%, #1f5c33 55%, #2f8a4e 100%);" href="/projects/three-way-match/" aria-label="Open Operations and Business Systems project: Three-Way Match">
      <div class="project-card-content">
        <h2>Excel · SQL</h2>
        <h3>Three-Way Match – AP Exceptions Workbook</h3>
        <p>Matches 441 invoices to orders and receipts with live formulas, ranks the 63 exceptions by dollars, and catches a vendor that overbills just under the limit. Agrees with SQL on every invoice.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2b1405 0%, #8a3d10 55%, #d0641f 100%);" href="/projects/spare-parts-forecasting/" aria-label="Open Operations and Business Systems project: Forecasting Spare Parts">
      <div class="project-card-content">
        <h2>Python · JavaScript · Backtesting</h2>
        <h3>Forecasting Spare Parts</h3>
        <p>Eight forecasting methods against a planner's rule of thumb on 2,509 real car parts, scored by the stock each one needs. The simple rule holds up to 85% fill; above that a lookup across similar parts needs far less. Includes a tool that runs the same test on your own parts.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>


  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #04202a 0%, #0e6e83 55%, #2a9db5 100%);" href="/projects/schedule-risk/" aria-label="Open Operations and Business Systems project: Schedule Risk Checker">
      <div class="project-card-content">
        <h2>JavaScript · Critical path · Simulation</h2>
        <h3>Schedule Risk Checker – Likely Finish Dates</h3>
        <p>Runs the rest of a project 5,000 times to show which date is safe to promise and which tasks drive it. Adds a two-week look ahead and a status report. Dates and slack match a second engine in Python on 300 test projects.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #1d0f33 0%, #6b3fa0 55%, #9468cc 100%);" href="/projects/inspection-workbench/" aria-label="Open Operations and Business Systems project: Inspection Workbench">
      <div class="project-card-content">
        <h2>JavaScript · Statistics · SPC</h2>
        <h3>Inspection Workbench – Control Charts &amp; Gauge Studies</h3>
        <p>Tells a gauge problem from a process problem. Control charts, capability and gauge studies in the order they should be worked, checked against scipy and statsmodels.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #0b1d38 0%, #1f3864 55%, #44689f 100%);" href="/projects/margin-bridge/" aria-label="Open Operations and Business Systems project: Margin Bridge">
      <div class="project-card-content">
        <h2>Excel · SQL · Variance analysis</h2>
        <h3>Margin Bridge – Budget vs Actual in Excel</h3>
        <p>Sales beat budget by $373,493 but margin by only $22,483. Splits the gap into volume, mix, price, discount and cost with live formulas, and drafts a note for each line worth explaining.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #3a1505 0%, #a8431a 55%, #d9561b 100%);" href="/projects/ticket-queue/" aria-label="Open Operations and Business Systems project: Ticket Queue Study">
      <div class="project-card-content">
        <h2>SQL · DuckDB · pandas</h2>
        <h3>Ticket Queue Study – Where Support Tickets Lose Time</h3>
        <p>141,712 updates on 24,918 real ServiceNow tickets. Waiting on the user is 30% of open time, and a routing table that looked like the obvious fix lost to the people it would replace.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2b1a05 0%, #7a4b0c 55%, #a86a14 100%);" href="/projects/quote-compare/" aria-label="Open Operations and Business Systems project: Quote Compare">
      <div class="project-card-content">
        <h2>JavaScript · Optimization · Sourcing</h2>
        <h3>Quote Compare – Landed Cost and the Best Award</h3>
        <p>Taking the lowest unit price on 26 parts costs $41,150 and leaves 17 lines late. Counting minimums, duty, freight and delivery dates, the best award is $33,241 with one late line. Matches a mixed-integer solver on 250 cases.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #10142e 0%, #34418f 55%, #5a69c4 100%);" href="/projects/shop-scheduler/" aria-label="Open Operations and Business Systems project: Shop Scheduler">
      <div class="project-card-content">
        <h2>JavaScript · Scheduling · Simulation</h2>
        <h3>Shop Scheduler – Which Job Runs Next</h3>
        <p>40 jobs on 10 machines. Running them in the order they arrived finishes 14 late. Earliest due date first cuts that to 7, and two more hours a day on one machine cuts it to 3. Every step matches a second simulator on 120 shops.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2a0a24 0%, #7a2a6a 55%, #a8478f 100%);" href="/projects/payables-audit/" aria-label="Open Operations and Business Systems project: Payables Audit">
      <div class="project-card-content">
        <h2>JavaScript · SciPy · Audit sampling</h2>
        <h3>Payables Audit – Double Payments, Split Purchases and an Audit Sample</h3>
        <p>Found 31 of 34 planted double payments in 3,565 payments and flagged none that weren’t planted. Also split purchases, amounts just under the approval limit, and a dollar-weighted audit sample. Matches Python on 40 random ledgers.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #0f1f0a 0%, #3f6212 55%, #5f8f1f 100%);" href="/projects/cash-forecast-13-week/" aria-label="Open Operations and Business Systems project: Cash Forecast Model">
      <div class="project-card-content">
        <h2>Excel · Financial modeling · Python</h2>
        <h3>Cash Forecast Model – 13 Weeks, a Credit Line and Four Scenarios in Excel</h3>
        <p>The sample company borrows $157,805 in week 1 and repays by week 4. If customers pay 10 days slower, the credit line runs out. 4,227 live formulas, four scenarios side by side, matched to Python to the cent.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2e070b 0%, #8f1d2c 55%, #c2414f 100%);" href="/projects/promo-price-study/" aria-label="Open Operations and Business Systems project: Feature Ads and Price Cuts">
      <div class="project-card-content">
        <h2>Python · Regression · Bootstrap</h2>
        <h3>Feature Ads and Price Cuts – Who Pays for a Promotion</h3>
        <p>106,139 store-weeks of real grocery scanner data. An ad multiplies a product’s sales up to five times, the other products lose much of it back, and the net effect can’t be told from zero. Counting rows would have hidden that.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2a1206 0%, #9a3412 55%, #c2571f 100%);" href="/projects/access-review/" aria-label="Open Operations and Business Systems project: Access Review">
      <div class="project-card-content">
        <h2>JavaScript · Access control · ERP</h2>
        <h3>Access Review – Who Can Do What</h3>
        <p>19 people in the sample company can do something that should take two, like set up a vendor and pay it. Finds all 25 conflicts, the fewest role removals that clear them, and the accounts of people who left. Matches Python on 60 test companies.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #06231e 0%, #0f6a5b 55%, #2a9a86 100%);" href="/projects/load-watch/" aria-label="Open Operations and Business Systems project: Load Watch">
      <div class="project-card-content">
        <h2>JavaScript · pandas · Data quality</h2>
        <h3>Load Watch – Is Today’s Data Right?</h3>
        <p>Checks each day of a table against its own history. Caught seven of eight planted problems, from a file loaded twice to amounts arriving in cents, and raised a false alarm on 25 of 2,700 clean days it had never seen.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="automated-systems">Automated Systems</h2>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card botbought-card" href="/projects/bot-bought/" aria-label="Open Automated Systems project: Bot Bought – Automated Paper-Trading System">
      <div class="project-card-content">
        <h2>Python · SQL · FinBERT</h2>
        <h3>Bot Bought – Automated Paper-Trading System</h3>
        <p>Tested whether a dip-buying rule can beat the S&P 500 using a Monte Carlo null baseline, an A/B test of a news-sentiment filter, and a power analysis. Paper trading only.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card newsbot-card" href="/projects/newsbot/" aria-label="Open Automated Systems project: Newsbot – Self-Hosted News-Intelligence Pipeline">
      <div class="project-card-content">
        <h2>Python · SQLite · Ubuntu</h2>
        <h3>Newsbot – Self-Hosted News-Intelligence Pipeline</h3>
        <p>What's the biggest story today, measured by how many outlets cover it rather than by one editor's choice? Collects 59 RSS feeds from 42 outlets every 15 minutes into SQLite, with deduplication, feed-health monitoring, and verified backups. Ranking in development.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card wxbot-card" href="/projects/wxbot/" aria-label="Open Automated Systems project: wxbot – Automated Weather Data Pipeline">
      <div class="project-card-content">
        <h2>Python · SQLite · NWS API</h2>
        <h3>wxbot – Automated Weather Data Pipeline</h3>
        <p>Where is the weather actually unusual today, not just hot? Designed to compare live station reports against 1991–2020 normals, with a data-quality layer and an NWS forecast-accuracy scorecard. In development.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="mathematical-research">Math &amp; Physics Research</h2>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/wowii-graph-conjectures/" aria-label="Open Mathematical Research project: Counterexample Search – Open Graph Conjectures">
      <div class="project-card-content">
        <h2>C · Python · Lean 4</h2>
        <h3>Counterexample Search – Open Graph Conjectures</h3>
        <p>Exhaustive and heuristic search on six "open" conjectures from Written on the Wall II. Found a 17-vertex counterexample to Conjecture 72, smaller than the published 31-vertex one, and proved by computer that no smaller one exists. Follow-up lemmas on Conjectures 189 and 199.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card thomson-card" href="/projects/disk-thomson/" aria-label="Open Math and Physics Research project: Thomson Problem in a Disk">
      <div class="project-card-content">
        <h2>Python · NumPy · SciPy · Numba</h2>
        <h3>Thomson Problem in a Disk – Checking Published Records</h3>
        <p>How do N equal charges arrange themselves in a disk to minimize their energy? Independently reproduced every published record from N = 15 to 100 and showed all four improvements claimed in a 2026 paper were precision artifacts. Caught and retracted a false positive of my own. Every energy re-checked in 40-digit arithmetic.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/partitions-parity-bias/" aria-label="Open Math and Physics Research project: Partition Inequalities">
      <div class="project-card-content">
        <h2>Python · SymPy · Lean 4 · LaTeX</h2>
        <h3>Partition Inequalities – Proofs for Partitions Separated by Parity</h3>
        <p>An 18-page note proving two partition inequalities a 2026 paper lists as open, now for every n ≥ 5 (an AI pipeline posted other proofs a day earlier), plus explicit injections and asymptotics for the paper's conjectures, all computer-checked. The page also has follow-ups, including a Lean-verified resistance bound.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/min-modulus/" aria-label="Open Math and Physics Research project: Minimum Modulus Conjecture">
      <div class="project-card-content">
        <h2>C · Python</h2>
        <h3>Minimum Modulus Conjecture – Exhaustive Check for n = 8</h3>
        <p>Exhaustive search settling a 2026 number-theory conjecture for n = 8, one step past what the paper certified, and showing the extremal set is unique up to affine maps for every n ≤ 8.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/excedance-parity/" aria-label="Open Math and Physics Research project: Excedance Parity of Partitions">
      <div class="project-card-content">
        <h2>Python · q-series · LaTeX</h2>
        <h3>Excedance Parity of Partitions – A Published Remark Disproved</h3>
        <p>A 2026 Andrews–Hopkins paper suggested an even-minus-odd partition count stays positive from n = 12. It turns negative at n = 28, and a 9-page note proves it changes sign infinitely often, with an exact asymptotic formula (circle method) that locates every sign change.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card thomson-card" href="/projects/gk-least-period/" aria-label="Open Math and Physics Research project: Least Period of the Andrews–El Bachraoui Functions">
      <div class="project-card-content">
        <h2>Python · q-series · LaTeX</h2>
        <h3>Least Period of Two-Color Partition Functions</h3>
        <p>A December 2026 paper proved these partition functions are periodic but left their least period open. A 6-page note finds it exactly and proves it for every k, using a new q-series identity (for k = 11: 1,385,670 instead of 29,099,070).</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/triangle-regular-graphs/" aria-label="Open Math and Physics Research project: Triangle-Regular Graphs">
      <div class="project-card-content">
        <h2>C · Python · LaTeX</h2>
        <h3>Triangle-Regular Graphs – (8, 17) Check and (9, 23) Bounds</h3>
        <p>A 5-page note with an independent check of the 15-vertex (8, 17) graph, smallest and unique, first proved by Cole Dexter in November 2026. New: any (9, 23) example needs at least 24 vertices (up from 18), and no abelian Cayley graph is (8, 17).</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="research-checks">Research Checks</h2>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/paper-checks/" aria-label="Open Research Checks project: Paper Checks – Do Published Results Match Their Own Numbers?">
      <div class="project-card-content">
        <h2>Python · SciPy · NCBI API</h2>
        <h3>Paper Checks – Do Published Results Match Their Own Numbers?</h3>
        <p>Recomputed 39,206 reported test results from 6,338 open-access psychology papers: 10.9% disagree with their own p-value. Hand review cut the flags to a handful of real findings; one has already led authors to confirm an error and request a correction.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card thomson-card" href="/projects/physics-benchmark-audit/" aria-label="Open Research Checks project: Physics Benchmark Audit">
      <div class="project-card-content">
        <h2>Python · SymPy · pandas</h2>
        <h3>Physics Benchmark Audit – Wrong Answer Keys in AI Test Sets</h3>
        <p>Screened eight physics and science benchmarks used to grade AI models (about 11,000 problems) and confirmed 205 wrong answer keys, each corrected by hand. UGPhysics and UGMathBench have since released corrected versions. Follow-ups covered math benchmarks, CMMLU and MMLU-Pro. All reported to the maintainers.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card wowii-card" href="/projects/benchmark-errata/" aria-label="Open Research Checks project: Benchmark Errata">
      <div class="project-card-content">
        <h2>Python · pandas · Hugging Face</h2>
        <h3>Benchmark Errata – 2,928 Hand-Checked Errors in 24 AI Benchmarks</h3>
        <p>Merged every finding of the benchmark audits into one published dataset: 2,928 problems in 24 AI evaluation benchmarks, 2,058 of which change how a model is scored. Error rates by section (most 1–9%, three above 20%), and how the errors carry into translated benchmarks such as OpenAI's MMMLU and Cohere's Global-MMLU.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="ucla-data-science">UCLA Extension Data Science</h2>

<p class="escape-intro">Five-course program (June – December 2026) covering Excel, Python, SQL, R, big data and machine learning, completed with 100% in all five courses. Course projects below; the full course list, homework topics and the optional machine learning final project are on the program page.</p>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-data-science/" aria-label="Open UCLA Extension Data Science coursework overview">
      <div class="project-card-content">
        <h2>Python · R · SQL · Excel · ML</h2>
        <h3>Coursework Overview</h3>
        <p>All five courses: data science fundamentals, intro to data science, big data management (Hadoop, Spark, NoSQL), EDA and visualization in R, and machine learning in Python through XGBoost, PyTorch and CNNs.</p>
        <div class="project-card-cta">Open overview →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-superstore-discount-threshold/" aria-label="Open UCLA project: Where Discounting Stops Paying – Superstore Discount Threshold">
      <div class="project-card-content">
        <h2>Python · Excel · ANOVA</h2>
        <h3>Where Discounting Stops Paying</h3>
        <p>Profit threshold analysis of 9,994 retail order lines: average profit turns negative above a 20% discount, and the 13.9% of lines past it give back −$135K of $286K total profit. Verified in Python and Excel.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-college-scorecard/" aria-label="Open UCLA project: Do Expensive Colleges Pay Off? – College Scorecard EDA">
      <div class="project-card-content">
        <h2>R · Regression</h2>
        <h3>Do Expensive Colleges Pay Off?</h3>
        <p>College Scorecard EDA of 1,546 four-year colleges: sticker vs. net price, a curved cost–earnings relationship fixed with a squared term, and why who a college enrolls matters as much as what it charges.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card ucla-card" href="/projects/ucla-ai-and-jobs/" aria-label="Open UCLA project: AI and Jobs – Who's Exposed, Who's Paid, and Who's Using It">
      <div class="project-card-content">
        <h2>R · Logistic regression · k-means</h2>
        <h3>AI and Jobs: Who's Exposed, Who's Paid, and Who's Using It</h3>
        <p>Group project I led on data and analysis: AI exposure, BLS wages, Anthropic Economic Index usage and O*NET education merged for 750 occupations. Exposed jobs pay more because they need degrees; over half show no AI use yet.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="analytics-projects">Analytics Projects</h2>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link sql-card sql-ecommerce-card" href="/projects/sql-ecommerce-analysis/" aria-label="Open SQL project: E-commerce Business Optimization Analysis">
      <div class="project-card-content">
        <h2>SQL</h2>
        <h3>E-commerce Business Optimization Analysis</h3>
        <p>Multi-dimensional SQL analysis of 181K+ e-commerce orders in BigQuery – examining revenue, profit, margins, returns, and lost revenue across products, brands, categories, customers, trends, and distribution centers.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link sql-card" href="/projects/sql-housing-data-cleaning-project/" aria-label="Open SQL project: Nashville Housing Data Cleaning & Transformation">
      <div class="project-card-content">
        <h2>SQL</h2>
        <h3>Nashville Housing Data Cleaning & Transformation</h3>
        <p>End-to-end data cleaning in MySQL – DDL, DML, string functions, type conversions, deduplication, views, indexes, and stored procedures on 56,000+ property records.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link excel-card" href="/projects/excel-superstore-analysis/" aria-label="Open Excel project: Sales Dashboard – Superstore Dataset">
      <div class="project-card-content">
        <h2>Excel</h2>
        <h3>Sales Dashboard – Superstore Dataset</h3>
        <p>Interactive dashboard showcasing KPI development, Power Query cleaning, pivot analysis, and executive-ready visuals.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link tableau-card" href="/projects/tableau-olist-ops-cx/" aria-label="Open Tableau project: Marketplace Ops & Customer Experience (Olist)">
      <div class="project-card-content">
        <h2>Tableau</h2>
        <h3>Marketplace Ops & Customer Experience (Olist)</h3>
        <p>Built an interactive multi-dashboard Tableau Public report focused on fulfillment performance, delivery delays, and customer review drivers using a multi-table marketplace dataset.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link powerbi-card" href="/projects/power-bi-healthcare-analytics/" aria-label="Open Power BI project: Healthcare Analytics Dashboard">
      <div class="project-card-content">
        <h2>Power BI</h2>
        <h3>Healthcare Analytics Dashboard</h3>
        <p>Multi-dashboard healthcare BI portfolio project featuring advanced DAX, Power Query, and executive-ready insights.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link python-card" href="/projects/python-financial-analysis/" aria-label="Open Python project: Financial Analysis">
      <div class="project-card-content">
        <h2>Python</h2>
        <h3>Financial Analysis</h3>
        <p>Analyzing 10 years of financial market data using Python for time series analysis, risk metrics, and forecasting.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link r-card" href="/projects/r-ab-testing-simulated/" aria-label="Open R project: A/B Testing & Experimentation">
      <div class="project-card-content">
        <h2>R</h2>
        <h3>A/B Testing & Experimentation</h3>
        <p>Comprehensive A/B testing analysis workflow demonstrating statistical testing, power analysis, regression adjustment, and quality assurance using simulated SaaS onboarding data.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link looker-card" href="/projects/cohort-retention-looker-studio/" aria-label="Open Looker Studio project: Cohort Retention Analysis">
      <div class="project-card-content">
        <h2>Looker Studio</h2>
        <h3>Cohort Retention Analysis</h3>
        <p>End-to-end cohort retention analysis using BigQuery SQL and an interactive Looker Studio dashboard – covering retention matrices, revenue retention, acquisition channels, lifecycle segmentation, and cumulative LTV.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link julius-card" href="/projects/julius-ai-health-analysis/" aria-label="Open Julius AI project: Health Data Analysis">
      <div class="project-card-content">
        <h2>Julius AI</h2>
        <h3>Health Data Analysis</h3>
        <p>AI-powered analysis of the CDC's U.S. Chronic Disease Indicators dataset using Julius AI – exploring diabetes trends, asthma disparities, cardiovascular correlations, and more through natural language prompts.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link pipeline-card" href="/projects/analyst-jobs-api-pipeline/" aria-label="Open API Pipeline project: Federal Job Market Analytics Pipeline">
      <div class="project-card-content">
        <h2>API Pipeline</h2>
        <h3>Federal Job Market Analytics Pipeline</h3>
        <p>Automated ETL pipeline that collects federal job postings daily from the USAJobs API, stores them in SQLite, and visualizes insights through an interactive Streamlit dashboard.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link supplychain-card" href="/projects/supply-chain-oracle-powerbi/" aria-label="Open Supply Chain project: Demand Forecasting, Inventory Optimization & MRP Simulation">
      <div class="project-card-content">
        <h2>Oracle SQL · Excel · Power BI</h2>
        <h3>Supply Chain Demand Forecasting, Inventory Optimization & MRP Simulation</h3>
        <p>End-to-end automated supply chain analytics – Oracle stored procedures, MRP net requirements simulation, ABC/XYZ classification, demand forecasting, and a six-page Power BI dashboard with scheduled refresh and data alerts.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link ml-card" href="/projects/ml-churn-prediction/" aria-label="Open ML project: Customer Churn Prediction">
      <div class="project-card-content">
        <h2>Machine Learning</h2>
        <h3>Customer Churn Prediction</h3>
        <p>End-to-end ML pipeline – 5 classification models compared head-to-head, SHAP explainability, hyperparameter tuning, and an interactive Streamlit app for real-time churn risk scoring with 0.83 AUC and 79% recall.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link fpa-card" href="/projects/skechers-fpa-model/" aria-label="Open Excel project: FP&A Financial Model – Skechers U.S.A.">
      <div class="project-card-content">
        <h2>Excel</h2>
        <h3>FP&A Financial Model – Skechers U.S.A.</h3>
        <p>3-statement financial model built from SEC 10-K filings – 5 years of historical data with 3-year forward projections, segment-level revenue modeling, working capital forecasting via DSO/DIO/DPO, variance analysis, scenario planning with sensitivity tables, and a KPI dashboard with model integrity checks.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link college-card" href="/projects/college-match-finder/" aria-label="Open Python project: College Match Finder">
      <div class="project-card-content">
        <h2>Python · Streamlit</h2>
        <h3>College Match Finder</h3>
        <p>Interactive Streamlit app using U.S. Department of Education College Scorecard data – weighted multi-criteria scoring, distance filtering, acceptance likelihood badges, side-by-side comparison, and exportable reports.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link car-card" href="/projects/car-catalog/" aria-label="Open Car Catalog project: Structured vehicle specs dataset">
      <div class="project-card-content">
        <h2>JavaScript · JSON</h2>
        <h3>Car Catalog</h3>
        <p>Structured dataset of 1,492 vehicle trims across ~40 fields per row, every value individually sourced and cited under a manufacturer-only policy.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="small-business-tools">Small Business Tools</h2>

<p>Thirteen free tools that run in the browser and never upload a file. <a href="/projects/business-tools/">See them all on one page</a>, grouped by the job they do.</p>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2a062d 0%, #86198f 55%, #c259cc 100%);" href="/projects/customer-check/" aria-label="Open Small Business Tools project: Customer Check – Which Customers Stopped Buying">
      <div class="project-card-content">
        <h2>JavaScript · Customer analysis · Node tests</h2>
        <h3>Customer Check – Which Customers Stopped Buying</h3>
        <p>Load a sales list and see which regulars have gone quiet, judged against each customer’s own ordering rhythm, ranked by what they were worth. Also who is buying less, who is new, and how much rests on the biggest account.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #04142b 0%, #1d4e89 55%, #5b8fd1 100%);" href="/projects/loan-check/" aria-label="Open Small Business Tools project: Loan Check – What a Loan or Cash Advance Really Costs">
      <div class="project-card-content">
        <h2>JavaScript · Finance math · Node tests</h2>
        <h3>Loan Check – What a Loan or Cash Advance Really Costs</h3>
        <p>Type in a loan offer or a merchant cash advance and get the real yearly rate and the cost in dollars. A factor rate of 1.38 turns out to be about 150% a year. Compares four offers and has Excel recheck the math.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #04142b 0%, #1d4e89 55%, #3b82c4 100%);" href="/projects/statement-converter/" aria-label="Open Small Business Tools project: Statement Converter – Bank PDF to Excel">
      <div class="project-card-content">
        <h2>JavaScript · PDF.js · Node tests</h2>
        <h3>Statement Converter – Bank PDF to Excel</h3>
        <p>PDF bank and card statements, scanned paper ones included, to Excel, CSV or OFX, with no template per bank. Every statement is proved: opening balance plus transactions must equal the closing balance to the cent, and if it doesn’t, the tool says where it went wrong. Tested on 79 real layouts.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #03211d 0%, #0b4f48 55%, #2a8f7f 100%);" href="/projects/cash-forecast/" aria-label="Open Small Business Tools project: Cash Forecast – 13 Weeks for a Small Business">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Excel formulas</h2>
        <h3>Cash Forecast – 13 Weeks for a Small Business</h3>
        <p>Open invoices, bills and payroll in, bank balance week by week out, with each customer’s usual lateness built in. Shows the week cash runs short and the single invoice or bill that would fix it, and exports a working Excel model.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #241003 0%, #7a3b12 55%, #b8692f 100%);" href="/projects/1099-prep/" aria-label="Open Small Business Tools project: 1099 Prep – Who Needs a Form">
      <div class="project-card-content">
        <h2>JavaScript · Tax rules · Node tests</h2>
        <h3>1099 Prep – Who Needs a Form</h3>
        <p>A year of payments sorted into who needs a 1099 under the new $2,000 threshold, who still owes a W-9, and why everyone else is off the list. Leaves out card payments, catches double names and checks with no payee.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #1a0b2b 0%, #5b2a86 55%, #8e5bc0 100%);" href="/projects/sales-tax-check/" aria-label="Open Small Business Tools project: Sales Tax Check – States an Online Shop Has Reached">
      <div class="project-card-content">
        <h2>JavaScript · 51 rule sets · Node tests</h2>
        <h3>Sales Tax Check – States an Online Shop Has Reached</h3>
        <p>Shopify, Etsy and Amazon orders checked against every state’s economic nexus threshold: which are passed, on what date, and which come next, on a tile map. Rules cross-checked against three sources.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2b0614 0%, #9d174d 55%, #d1477c 100%);" href="/projects/list-match/" aria-label="Open Small Business Tools project: List Match – Compare Two Spreadsheets">
      <div class="project-card-content">
        <h2>JavaScript · Record matching</h2>
        <h3>List Match – Compare Two Spreadsheets</h3>
        <p>Bank against books, stock count against website. Finds what’s missing and what disagrees, matching through typos and late dates, and spots several payments that add up to one deposit.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #2a0f04 0%, #7c2d12 55%, #c2410c 100%);" href="/projects/restaurant-food-cost/" aria-label="Open Small Business Tools project: Plate Cost restaurant food cost calculator">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Node tests</h2>
        <h3>Plate Cost – Restaurant Food Cost Calculator</h3>
        <p>Supplier prices in, plate cost, food cost % and margin out for every dish, with nested prep recipes, yields, unit conversion, what-if price changes, supplier CSV import and a menu engineering chart. Runs in the browser; data stays on the device.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #03211d 0%, #0f5f57 55%, #14958a 100%);" href="/projects/seller-profit-dashboard/" aria-label="Open Small Business Tools project: Seller Profit Dashboard for Shopify and Etsy">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Node tests</h2>
        <h3>Seller Profit Dashboard – Shopify &amp; Etsy</h3>
        <p>Load a Shopify or Etsy order export and product costs, and see true profit per product after platform fees, payment fees, shipping labels, packaging and refunds, with reorder alerts. Runs in the browser; files never leave the computer.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #04152b 0%, #12407a 55%, #2f74c0 100%);" href="/projects/bookkeeping-report/" aria-label="Open Small Business Tools project: Bookkeeping Report, bank or QuickBooks CSV to monthly profit and loss">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Node tests</h2>
        <h3>Bookkeeping Report – Bank or QuickBooks CSV to P&amp;L</h3>
        <p>Drop in bank, credit card, PayPal, Stripe or QuickBooks exports (CSV, Excel or OFX) and get a categorized monthly profit and loss, a cash flow view, charts and a printable summary, with editable rules and transfers between accounts paired up. Runs in the browser; files never leave the computer.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #1a1033 0%, #3f2a78 55%, #6d4bd1 100%);" href="/projects/freelance-income-dashboard/" aria-label="Open Small Business Tools project: Freelance Ledger income dashboard for freelancers and tutors">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Node tests</h2>
        <h3>Freelance Ledger – Freelancer &amp; Tutor Income Dashboard</h3>
        <p>Hours, invoices, payments and expenses in one dashboard: real hourly rate after fees, income by client and month, overdue invoices with aging, one-click invoicing of unbilled time, Toggl/Clockify/PayPal imports and a tax set-aside guide. Data stays on the device.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #12103a 0%, #3730a3 55%, #6366f1 100%);" href="/projects/subscription-tracker/" aria-label="Open Small Business Tools project: Subscription Cost Tracker">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Node tests</h2>
        <h3>Subscription Cost Tracker</h3>
        <p>Reads any bank or card CSV and finds every subscription and recurring bill, with yearly cost, price rises, overlapping services, unused memberships, double charges and upcoming renewals. Runs in the browser; files never leave the computer.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card" style="--system-card-gradient: linear-gradient(135deg, #10200a 0%, #3a5a12 55%, #6a8f1f 100%);" href="/projects/rental-property-tracker/" aria-label="Open Small Business Tools project: Rental Property Tracker, rent roll, cash flow per unit and year-end summary">
      <div class="project-card-content">
        <h2>JavaScript · SVG · Node tests</h2>
        <h3>Rental Property Tracker – Rent Roll &amp; Cash Flow</h3>
        <p>Rent, expenses and cash flow per unit and property, occupancy and unpaid rent month by month, bank CSV import with rent matched to units, a 12-month estimate from the leases, and a year-end summary grouped under Schedule E line names. Runs in the browser; data stays on the device.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>

<h2 class="projects-section-heading" id="games-media">Games &amp; Media</h2>

<div class="grid">

  <div class="col-6">
    <a class="project-card-link system-card trackmaster-card" href="/projects/track-master/" aria-label="Open Games and Media project: Track Master rhythm game">
      <div class="project-card-content">
        <h2>JavaScript · WebGL · Python</h2>
        <h3>Track Master – Browser Rhythm Game</h3>
        <p>A four-lane rhythm game set on a running track, for phone and PC. 64 real recordings, all free to use, with charts made from the audio, three difficulty levels, and Performance, Survival and Practice modes. Live and playable.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

  <div class="col-6">
    <a class="project-card-link system-card podcast-card" href="/projects/software-breakdowns/" aria-label="Open Games and Media project: Software Breakdowns podcast">
      <div class="project-card-content">
        <h2>Research · Scriptwriting · Python</h2>
        <h3>Software Breakdowns – Podcast</h3>
        <p>One hundred fifty-one hour-long episodes on how software really works, from what a computer is to apps, games, cars, banks and space, each tracing one everyday action end to end. Full episodes and 453 short clips.</p>
        <div class="project-card-cta">Open project →</div>
      </div>
    </a>
  </div>

</div>
