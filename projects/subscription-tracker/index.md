---
layout: default
title: Subscription Cost Tracker – Find Every Recurring Charge in a Bank File
description: "A free browser tool that reads a bank or card CSV and finds every subscription and recurring bill: what each costs a year, which prices went up, which look unused or overlap, double charges, and what renews next. Files never leave your computer."
stack:
  - JavaScript
  - HTML/CSS
  - SVG charts
  - Node test runner
  - Claude Code
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Subscription Cost Tracker – Find Every Recurring Charge in a Bank File</h1>

<blockquote>
  <p>Subscriptions are cheap one at a time and easy to forget. This tool reads the transaction file any bank lets you download, finds every charge that repeats, and adds them up per year. Then it points at the ones worth a second look: prices that went up, services that overlap, memberships you don't seem to use, double charges and yearly renewals coming up.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Use it" text="<a href='/projects/subscription-tracker/app/'>Open the Subscription Cost Tracker</a> · try it with sample data, no sign-up · your bank file stays on your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <a href="/projects/subscription-tracker/app/?sample"><img src="/projects/subscription-tracker/screenshot-overview.jpg" alt="Totals per year and the Worth a look cards: a double charge, an unused delivery membership and price rises" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
  <a href="/projects/subscription-tracker/app/?sample"><img src="/projects/subscription-tracker/screenshot-table.jpg" alt="The subscriptions table with one row opened to show every charge and the price step" width="1280" height="800" loading="lazy" style="width:100%;height:auto;border-radius:6px;border:1px solid #e3e7e4"></a>
</div>
<p><small>The sample bank account and its charges are made up.</small></p>

<details open>
  <summary><strong>The problem</strong></summary>
  <div>
  <p>A bank statement lists a year of charges in date order, mixed in with groceries and gas. A $9.99 charge every month doesn't stand out, a yearly renewal shows up once, and a price rise from $11.99 to $14.99 looks like any other line. Apps that find subscriptions usually want a login to the bank account. This one works from a file you download yourself, and the file is read in your browser only.</p>
  </div>
</details>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Reads any bank's CSV, Excel, OFX or QFX file:</strong> finds the date, description and amount columns on its own, including files with separate money-in and money-out columns, files with a summary block above the table, and files with no header row at all, and works out whether money going out is written as negative (most checking accounts) or positive (many credit cards). Several accounts can be loaded together.</li>
    <li><strong>Finds what repeats:</strong> weekly, every two weeks, monthly, every two or three months, twice a year and yearly, allowing for a missed month and for months of different lengths.</li>
    <li><strong>Knows about 130 common services</strong> by the way they show up on statements, from streaming and music to gyms, delivery memberships, software, phone and insurance, and still finds services it doesn't know if they charge the same amount on a steady schedule.</li>
    <li><strong>Separates bills from subscriptions:</strong> phone, internet, power and insurance change from month to month, so they get their own table with a typical amount and a range.</li>
    <li><strong>Worth a look:</strong> price rises with what they add per year (an intro offer that ends is called that, not a price rise), two or more services in the same category, a membership like DashPass or Uber One with no orders from that company lately, the same charge twice in a few days, the same service paid twice every month (two accounts, or a card and checking), new charges that may have started as free trials, and yearly renewals in the next six weeks.</li>
    <li><strong>Plan the cut:</strong> mark each one Keep or Cancel and see the yearly saving, then download a cancel list sorted by the date each one next charges; mark a false match “Not a subscription” to leave it out, change a category, or rename a charge whose bank name is unclear. Choices are saved in the browser.</li>
    <li><strong>Maybe recurring:</strong> charges of the exact same amount that don't follow a steady schedule are listed separately, along with known services charged only once months ago (likely a yearly plan, with the date it would renew), with a button to count one the tool missed. Each subscription also opens to show every charge behind it.</li>
    <li><strong>Coming up:</strong> the charges expected in the next 45 days, which can be saved as a calendar file, and charts of recurring spending by month and by category. Everything exports to CSV.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it decides something is a subscription</strong></summary>
  <div>
  <ul>
    <li><strong>Cleaning names:</strong> bank descriptions carry card-processor prefixes (SQ *, TST*, PAYPAL *), store numbers, phone numbers, dates, reference codes and city and state. Those are stripped so “SPOTIFY USA 877-778-1161 NY” and “Spotify USA New York” group together.</li>
    <li><strong>Steady timing:</strong> the gaps between charges have to fit one schedule, within a few days, for at least three in four gaps, and most gaps must be a single cycle. Monthly dates are worked out by calendar month, so a plan that bills on the 31st is expected on Feb 28.</li>
    <li><strong>Steady amounts:</strong> for a service it doesn't know, the amount has to repeat, though it may step up once in a price change. A shop where you happen to spend the same amount twice a year apart is not counted.</li>
    <li><strong>One name, several plans:</strong> Apple, Google and some gyms bill more than one thing under one name. When groups of amounts run side by side they are split into separate plans; when one group follows another on the same schedule, it's one plan whose price changed.</li>
    <li><strong>Leaves out</strong> transfers, rent paid by Zelle or Venmo, card payments, payroll, ATM and refunds.</li>
    <li><strong>Unused is a guess:</strong> a bank file can't show whether you watch a streaming service. The tool only says a membership looks unused when it's tied to spending you'd see in the file, like delivery orders, and there are none lately.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How it's built</strong></summary>
  <div>
  <ul>
    <li><strong>No server:</strong> plain JavaScript modules and no libraries. Excel .xlsx files are unzipped with the browser's own DecompressionStream and their XML read directly. A small service worker keeps the app's own files so it opens offline after the first visit. The file is read with the browser's File API and never uploaded; only Keep, Cancel and hide choices are kept, in local storage.</li>
    <li><strong>Tests:</strong> 35 Node tests cover name cleaning, column and sign detection for Chase, Capital One, Apple Card, American Express, Bank of America and Wells Fargo style layouts and OFX downloads, each schedule, price changes, split plans, bills, cancelled plans, every flag, the calendar file, overlapping exports of the same account, UK-style day-first dates, Revolut and Monzo exports, RBC-style Canadian and German-style headers, Excel .xlsx downloads (declined and reversed payments left out), and that regular shopping and transfers are never counted.</li>
    <li><strong>Sample data:</strong> a generator script makes two years of a made-up checking account with 23 recurring charges planted among about 1,000 ordinary purchases: price rises, an intro offer ending, a double charge, a cancelled service, a new one, a delivery membership that stopped being used, overlapping streaming services, two Apple plans and a gym's yearly fee, plus a yoga studio paid at odd times. The tracker finds all 22, puts the yoga studio under maybe recurring, and counts nothing else; a test checks that.</li>
  </ul>
  <p>Source: <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/subscription-tracker">projects/subscription-tracker</a> on GitHub.</p>
  </div>
</details>
