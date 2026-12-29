# Freelance Ledger

An income dashboard for freelancers and tutors that runs entirely in the browser. Track time, turn unbilled hours into invoices, record payments and expenses, and see real hourly rate, unpaid invoices and how much to set aside for tax. Data is saved in the browser on the device; nothing is sent to a server. Tax figures are a savings guide, not tax advice.

- Live app: https://nadeaujonny.github.io/projects/freelance-income-dashboard/app/
- Write-up: https://nadeaujonny.github.io/projects/freelance-income-dashboard/

## What it does

- Time tracking with a timer, weekly timesheet, projects and per-client rates
- Invoices from unbilled time (per entry, rate or project, with optional rounding steps), retainers, reminders and late fees
- Payments with platform fees, aging of unpaid invoices and a cash-in forecast
- Expenses, monthly subscriptions and mileage
- Tax set-aside (flat share or a rough US estimate) and a year summary
- Imports from Toggl, Clockify, Harvest, PayPal, Stripe, bank CSVs and client lists; CSV exports of every table

## Layout

- `app/core.js`: the calculation engine (pure functions, no DOM)
- `app/app.js`: screens and event handling
- `app/sample.js`: a year of sample data
- `app/sw.js`, `app/manifest.webmanifest`: offline use and add to home screen
- `tests/`: Node tests for the engine and click-through tests in jsdom (see `tests/README.md`)

Plain JavaScript modules, no framework and no build step. To run locally, serve the folder with any static server, for example `python3 -m http.server`, and open `app/`.
