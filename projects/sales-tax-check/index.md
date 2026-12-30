---
layout: default
title: "Sales Tax Check – Which States an Online Shop Has Reached"
description: "A free browser tool for online sellers: load Shopify, Etsy or Amazon orders and see which states’ economic nexus thresholds the shop has passed, when, and which come next, using 2026 rules."
stack:
  - JavaScript
  - Tax rules as data
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Sales Tax Check – Which States Has Your Shop Reached?</h1>

<blockquote>
  <p>Sell enough into a state and it can require you to collect its sales tax, even if you’ve never set foot there. Every state sets its own line, and three of them (Utah, Illinois and Kentucky) changed theirs between July 2025 and August 2026. This tool adds up a shop’s orders by state and shows where it stands with each one.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/sales-tax-check/app/?sample'>Open it with a sample shop</a> or <a href='/projects/sales-tax-check/app/'>start with your own</a> · nothing is uploaded" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/sales-tax-check/app/?sample"><img src="/projects/sales-tax-check/screenshot-overview.jpg" alt="A tile map of the states colored by how close the shop is to each threshold, beside the details for Washington" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/sales-tax-check/app/?sample"><img src="/projects/sales-tax-check/screenshot-states.jpg" alt="The table of states that need attention, with the date each threshold was passed" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>All sample data is made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
<p>The usual line is $100,000 of sales in a year. In some states 200 orders is enough, so a shop selling $15 stickers can owe sales tax on $3,000 of sales. Some states count this year, some last year, some any 12 months. Some count what you sold through Etsy and Amazon, some don’t. Miss it, and the tax you should have collected comes out of your own pocket.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
<ul>
    <li><strong>Reads real exports:</strong> Shopify orders, Etsy Sold Orders, Amazon order reports, eBay, WooCommerce and Squarespace order files, or any CSV with a date, a state and an amount. Cancelled and foreign orders are left out, and orders with several items count once.</li>
    <li><strong>Checks every state</strong> against its own threshold, time period and rule on marketplace sales.</li>
    <li><strong>Gives the date you passed</strong>, what you’ve sold there since, and how much tax you collected on it.</li>
    <li><strong>Looks ahead:</strong> states where this year’s sales start the duty on January 1, states over 75%, and the date you’d pass at the pace of the last 90 days.</li>
    <li><strong>Explains itself.</strong> Click a state for the rule in plain words and how close each test is.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Where the rules come from</strong></summary>
  <div>
<ul>
    <li>I compared three published tables: <a href="https://www.salestaxsolutions.us/economic-nexus-thresholds-by-state/">Sales Tax Solutions</a>, which cites state sources, <a href="https://businessanywhere.io/economic-nexus-thresholds-by-state/">BusinessAnywhere</a>, based on the Sales Tax Institute chart, and <a href="https://taxcloud.com/blog/sales-tax-nexus-by-state/">TaxCloud</a>. Checked December 29, 2026.</li>
    <li>Where they disagree (Pennsylvania’s time period, for example), the tool uses the stricter reading and says so on that state.</li>
    <li>The rules sit in one <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/blob/main/projects/sales-tax-check/app/rules.js">readable file</a>, so a change in a state’s law is a one-line edit.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it was tested</strong></summary>
  <div>
<ul>
    <li><strong>16 automated tests</strong> check each kind of rule at the line and just under it: dollars only, dollars or orders, dollars and orders (New York, Connecticut), last year only (Florida), any 12 months across a new year, and Connecticut’s year ending in September.</li>
    <li>The Shopify, Amazon and WooCommerce readers are tested on orders with several items, cancellations and foreign addresses.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
<ul>
    <li>It can’t tell wholesale or exempt orders from retail ones, so in states that count only retail or taxable sales the real figure may be lower.</li>
    <li>New York and Vermont measure sales tax quarters. The tool uses the last 12 months, which can differ by a few weeks.</li>
    <li>It is a check, not tax advice. Confirm with the state before registering, or before deciding not to.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it’s built</strong></summary>
  <div>
<ul>
    <li><strong>No server and no framework.</strong> Plain JavaScript modules. The logic sits in <code>core.js</code> with no page code, so the tests run the same file the browser does.</li>
    <li><strong>A small shared kit</strong> reads CSV and Excel files, handles dates and money, and writes real .xlsx workbooks with formulas, with no spreadsheet library.</li>
    <li><strong>Checked for accessibility</strong> with axe-core in light and dark mode, and usable on a phone. It opens offline after the first visit.</li>
    <li><strong>State rules are data, separate from the code that applies them.</strong></li>
    <li>Built with Claude Code from a written spec.</li>
  </ul>
  </div>
</details>

<p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/sales-tax-check">projects/sales-tax-check</a> on GitHub. Part of the <a href="/projects/business-tools/">small business tools</a>.</p>
