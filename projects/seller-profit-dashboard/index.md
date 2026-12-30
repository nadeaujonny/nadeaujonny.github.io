---
layout: default
title: Seller Profit Dashboard – True Margin per Product for Shopify and Etsy
description: "A free browser tool for Shopify and Etsy sellers: load an order export and product costs, and see real profit per product after platform fees, payment fees, shipping labels, packaging and refunds, plus reorder alerts. Files never leave your computer."
stack:
  - JavaScript
  - HTML/CSS
  - SVG charts
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Seller Profit Dashboard – True Margin per Product for Shopify and Etsy</h1>

<blockquote>
  <p>Shopify and Etsy show sellers their sales. They don't show which products actually make money once the platform takes its cut, the card processor takes its cut, and the shipping label, the box and the refunds are paid for. This tool works that out per product from the files sellers can already download, and says what to reorder before it runs out.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/seller-profit-dashboard/app/'>Open the Seller Profit Dashboard</a> · try it with a sample shop, no sign-up · your files stay on your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/seller-profit-dashboard/app/?sample&amp;range=90"><img src="/projects/seller-profit-dashboard/screenshot-overview.jpg" alt="The last 90 days for a made-up shop: revenue, net profit, margin, fees, orders and repeat buyers, each compared with the 90 days before" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/seller-profit-dashboard/app/?sample"><img src="/projects/seller-profit-dashboard/screenshot-charts.jpg" alt="Where each dollar of sales goes, sales and profit by month, and profit by product with margins" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>The sample shop and its numbers are made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
  <p>A $9 candle and a $46 planter can both look like good sellers on a sales report. After a 6.5% transaction fee, 3% plus 25 cents for card processing, a $5 label, a box and the occasional broken item refunded, one of them may be earning a few cents. Small sellers usually find this out in a spreadsheet they rebuild every month, or never.</p>
  <p>The numbers needed are already in two places: the order export the platform gives you, and what each product costs you to make or buy. The dashboard joins the two.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Reads the real exports:</strong> Shopify's orders CSV (one row per line item, order totals on the first row only), Squarespace's orders CSV, which uses the same item columns, Etsy's Sold Order Items CSV (order shipping and tax repeated on every item row) plus, if you add it, Etsy's Sold Orders CSV for refunds and the card fees Etsy actually charged, a Shopify Payments transactions export for the card fee actually charged on each order, Etsy's monthly statement for each order's real postage label and Offsite Ads fee and the shop's Etsy Ads and subscription bills, or any CSV or Excel file with one row per item, where you pick the columns. Cancelled and voided orders are dropped, and several files can be combined.</li>
    <li><strong>Profit per product:</strong> revenue after discounts and refunds, without sales tax, minus platform and payment fees, product cost, shipping labels and packaging. Order-level money is split across the items in each order by value or by units, and heavy items can carry their own shipping cost. In the last 30 or 90 days views, the totals and each product's units are compared with the same number of days before.</li>
    <li><strong>Fee plans built in:</strong> Shopify Basic, Grow, Advanced and Plus with Shopify Payments, Shopify with an outside payment provider, and Etsy's transaction, processing, listing and Offsite Ads fees. Every rate can be edited, and a seller on both Shopify and Etsy gets a separate fee plan for each platform's orders.</li>
    <li><strong>Where each dollar goes:</strong> a breakdown of revenue into product cost, fees, shipping, packaging, fixed monthly costs and what's left, how many orders a month it takes to cover the fixed costs, plus sales and profit by month, and how many orders came from repeat buyers (counted from the file's email or buyer column, never shown).</li>
    <li><strong>Reorder alerts:</strong> from recent sales speed, stock on hand and supplier lead time, each product is marked out of stock, reorder now, reorder soon or OK, with a suggested order quantity.</li>
    <li><strong>Try a price change:</strong> a slider shows what raising or cutting every price would do to profit if the same units sold, and how many fewer (or more) units would earn today's profit.</li>
    <li><strong>Flags what needs attention:</strong> products losing money, margins under 15%, products with no cost entered, so the profit isn't quietly overstated, products whose refunds run well above the shop's rate, and files in different currencies that shouldn't be added together.</li>
    <li><strong>Discount codes:</strong> each code's orders, what it gave away, and the profit per order next to orders with no code.</li>
    <li><strong>Costs from Shopify:</strong> Shopify's product export already holds each variant's cost per item and inventory, so it can be loaded as the cost table. Products still without a cost can be filled in one step with a percent of their average price, as a starting estimate.</li>
    <li><strong>Exports:</strong> the product table, the reorder list, the cost table and a month-by-month summary (revenue, refunds, fees, product cost, labels, packaging, profit) for bookkeeping, as CSV.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How the numbers are worked out</strong></summary>
  <div>
  <ul>
    <li><strong>Fees per order:</strong> Shopify payment fees are charged on the order total, tax included, plus a fixed fee per order. Etsy's transaction fee is charged on items plus shipping, without tax; its processing fee on the full total; and a $0.20 listing fee is charged again each time a unit sells. Offsite Ads, if you use them, cost 12% or 15% of the order, capped at $100.</li>
    <li><strong>Splitting an order:</strong> an order's discount, shipping charged, fees, label and packaging are shared out across its items in proportion to their value (or units, if you choose). A product's profit is the sum of its shares across every order, so the product rows always add up to the shop total.</li>
    <li><strong>Refunds:</strong> Shopify's refunded amount includes tax, so only the item and shipping part is taken off revenue. Fees aren't returned on refunds, so they stay as a cost. Etsy's item file has no refunds, so the tool reads them, and the actual card fee per order, from the Sold Orders file when it's added.</li>
    <li><strong>Reorder point:</strong> units sold per day over the last 30 days (you can change the window), times lead time plus safety days. The suggested quantity covers the lead time, the safety stock and a month after the delivery arrives. Alerts always use the newest sales in the file, so looking at an old date range never hides a stock problem today.</li>
  </ul>
  <p>Default rates are the published US rates checked in December 2026 on Shopify's pricing page and Etsy's fee schedule. Rates differ by country and change over time, so the tool keeps them editable.</p>
  </div>
</details>

<details>
  <summary><strong>How it's built</strong></summary>
  <div>
  <ul>
    <li><strong>No server:</strong> plain JavaScript modules and no libraries. The CSV parser handles quoted fields, commas and line breaks inside fields, semicolon files and European number formats. Excel .xlsx files are unzipped with the browser's own DecompressionStream and their XML read directly, still with no library. A small service worker keeps the app's own files so it opens offline after the first visit. Files are read with the browser's File API and never uploaded; only the cost table and settings are kept, in the browser's local storage.</li>
    <li><strong>Charts:</strong> hand-built SVG that follows the system's light or dark mode, with tooltips on touch and mouse.</li>
    <li><strong>Tests:</strong> 34 Node tests check the parser, the Shopify and Etsy readers (including matching Etsy's item, order and statement files and Shopify Payments fees), each fee formula against hand-worked answers, the order-splitting math (product rows must add up to the total), refunds, per-unit shipping and the reorder math, day-first dates (13/03/2026), cost sheets saved from Excel, and one runs 150,000 orders to make sure big shops work.</li>
    <li><strong>Sample shops:</strong> a generator script makes a year of orders for a made-up candle and ceramics shop in both Shopify and Etsy formats, with a holiday peak, discount codes, refunds, a sold-out product and one product with no cost entered.</li>
  </ul>
  <p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/seller-profit-dashboard">projects/seller-profit-dashboard</a> on GitHub.</p>
  </div>
</details>
