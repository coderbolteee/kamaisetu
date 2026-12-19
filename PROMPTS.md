# KamaiSetu (कमाईसेतु) build prompts

Tagline: "Har Kamai Ka Asli Hisaab." Setu means bridge: the bridge from the gross payout delivery apps show to the rider's real take-home profit.

## Agent instructions (read this first)

This file is the single source of the build. Do the 14 prompts below yourself, in order, starting at Prompt 1, without waiting for me to paste anything.

On the first run, add these rules to AGENTS.md (create it if needed) and keep them whenever AGENTS.md is updated:
1. Work through docs/PROMPTS.md in order, one prompt at a time.
2. After each prompt, run the build and tests and check its "Done when" line. Fix failures before continuing.
3. Then update docs/PROGRESS.md and make a Git commit named "Prompt N done".
4. When resuming (after a pause, a quota limit or a new run), read docs/PROGRESS.md and git status first, finish any half-done prompt and continue from there. Never start over or redo completed prompts.
5. If the same bug survives 3 attempts, log it in PROGRESS.md and continue with work that does not depend on it.
6. If something needs me (API keys, Supabase login, running SQL in the dashboard, GitHub or deployment approval), write exact instructions under BLOCKED in PROGRESS.md, skip to work that does not depend on it, and come back to it later.
7. Never delete the project, reset Git history, print or commit secrets, or deploy without my approval.
8. Never fake integrations with Zomato, Swiggy, Blinkit, Zepto or Rapido, and never claim access to their orders, demand or surge data.

docs/PROGRESS.md format: a table with one row per prompt (number, title, status: not started, in progress, passed or failed, date), then sections "Current step", "Next step", "Open bugs" and "BLOCKED". Keep it short and update it after every prompt.

When Prompt 14 passes and the final checklist at the end of this file is complete, write COMPLETE in docs/PROGRESS.md and stop. If something fails at any point, use the "If something breaks" section.

## Prompt 1: Rules and project setup

Act as a senior full-stack engineer, UI/UX designer, financial product architect and AI application developer.

We are building KamaiSetu (कमाईसेतु), tagline "Har Kamai Ka Asli Hisaab." Setu means bridge: the bridge from the gross payout shown by delivery apps to the rider's real take-home profit. It is a financial co-pilot for Indian gig workers on Zomato, Swiggy, Blinkit, Zepto, Rapido and independent delivery. It is not a basic calculator and not a mockup.

Problems it solves: (1) fuel or EV charging is not deducted from displayed earnings, (2) waiting outside restaurants and dark stores is unpaid, (3) empty return trips cost fuel and earn nothing, (4) maintenance and mobile data cut take-home pay, (5) earnings are split across apps, (6) riders cannot tell which platform, zone or shift pays best after costs, (7) riders have no organised monthly records.

Users: delivery partners and captains, India first. Hindi and English, more languages later, INR with Indian digit grouping, DD/MM/YYYY dates, IST.

Build order: (1) core: auth, onboarding, vehicle setup, screenshot upload with OCR, multi-platform dashboard, expenses, net profit; (2) Order Check, leak detector, EV simulator, PDF report; (3) heatmap, shift advisor, AI assistant, Hindi, daily summaries; (4) security, tests, privacy, deployment.

First inspect this folder and keep anything that already works. Then create AGENTS.md with these rules, to follow in every later task:
1. Stack: React + TypeScript + Vite, Tailwind CSS, Framer Motion, Recharts, Leaflet with OpenStreetMap, Lucide icons; Python FastAPI REST API; Supabase (PostgreSQL + Auth); Tesseract OCR (English and Hindi) behind a swappable interface; ReportLab.
2. All money maths lives in one tested backend engine. Store money as integer paise.
3. UI text comes from translation files (Hindi and English), never hard-coded.
4. Every button works, forms validate, data persists, charts use stored or clearly labelled demo data, and every screen has loading, empty and error states.
5. Secrets only in environment variables, never in frontend code. Provide .env.example files.
6. Never fake integrations with delivery platforms or claim access to their orders, demand or surge. Never auto-accept or reject orders.
7. Do not finish a task with failing tests or build errors.

Then write docs/ARCHITECTURE.md, scaffold /frontend and /backend, add a health endpoint that the frontend calls, and write README run steps with exact commands.

**Done when:** both servers start and the frontend shows the API is connected.

## Prompt 2: Database, login and privacy

Follow AGENTS.md. Create Supabase SQL migrations in /supabase/migrations for: users (linked to auth.users), rider_profiles, vehicle_details, platforms, earnings_records, uploaded_screenshots, expense_records, working_sessions, delivery_orders, location_zone_statistics, monthly_reports, user_preferences.

Include primary and foreign keys, timestamps, indexes, check constraints and Row Level Security so each user reads and writes only their own data. Zone statistics are readable only as aggregates. Do not store unnecessary personal data from screenshots.

Build Supabase Auth: register, login, logout, forgot and reset password, protected routes, profile page. FastAPI must verify the Supabase token and take the user id from it, never from the request body. Seed the platforms Zomato, Swiggy, Blinkit, Zepto, Rapido and Independent.

I will run the SQL files in the Supabase SQL Editor myself. List them in order under BLOCKED in docs/PROGRESS.md with exact steps, and continue with other work meanwhile.

**Done when:** two test accounts cannot see each other's records, even through direct API calls.

## Prompt 3: Design system and app shell

Follow AGENTS.md. Build the KamaiSetu design system, "The Rider's Meter": inspired by fare meters, odometers, lane markings and payout receipts, with a bridge motif for the brand (gross on one side, real earnings on the other). Rich, animated and premium, not minimal and not a college-project look, with money readable at a glance in sunlight.

- Logo and wordmark: कमाईसेतु with KamaiSetu beneath, tagline "Har Kamai Ka Asli Hisaab."
- Colors: navy #14213D (hero, navigation), green #20C997 (profit), red #E63946 (loss), amber #F4A261 (caution), light grey #F4F6F8, white. Status always has an icon and text too.
- Fonts: Anek Devanagari for headings and big figures, Mukta for body, tabular numerals.
- Lane-line dividers, receipt-style breakdowns, card sizes by importance, light and dark themes.
- Framer Motion, 150-300 ms for taps, reduced-motion support, smooth on low-end Android.
- Mobile first: bottom bar (Home, Earnings, raised Order Check, Insights, Profile). Desktop: sidebar. Every screen reachable on mobile.

Create reusable components (buttons, inputs, cards, money figure, status badge, chart wrapper, drawer, toast, skeleton, empty state) and routes for all screens: Landing, Login/Register, Onboarding, Dashboard, Earnings, Expenses, Order Check, Leak Detector, Heatmap, EV Simulator, Reports, AI Assistant, Profile and Settings.

**Done when:** all routes open and look right at 360 px and desktop widths.

## Prompt 4: Onboarding and calculation engine

Follow AGENTS.md. Build onboarding and editable settings: vehicle type (petrol bike, electric scooter, electric bike), petrol mileage km/l, petrol price per litre, electricity price per kWh, EV efficiency in km/kWh, daily working hours, daily km, monthly maintenance, monthly mobile data, working days per month (default 26), minimum desired hourly income, language.

Build the backend calculation engine with unit tests:
- Gross = sum of payout totals across platforms. Incentives and bonuses are parts of a total and never added twice.
- Petrol cost = work km / mileage x price. EV cost = (work km / km per kWh) x tariff.
- Maintenance and data are allocated as monthly amount / working days.
- Operating profit = gross - energy - maintenance - data - other expenses.
- Net hourly = profit / online hours (show a dash when hours are zero).
- Also expense percentage and daily and monthly profitability.
- Waiting time is never a cash expense; opportunity cost is shown separately.

Fuel price is configurable, with an optional live price provider. If unavailable, show the manual price and its last update date. Each record keeps the rates that applied when it was created.

**Done when:** tests pass, and ₹950 gross with ₹210 fuel, ₹50 maintenance and ₹10 data gives ₹680.

## Prompt 5: Earnings and screenshot OCR

Follow AGENTS.md. Build the multi-app earnings aggregator: screenshot upload for Zomato, Swiggy, Blinkit, Zepto and Rapido with real OCR (Tesseract, English and Hindi, behind one interface), connected end to end.

Extract platform, date, total earnings, incentives, bonuses, completed orders and other payout parts. Do not assume one screenshot layout. Show per-field confidence, and a review screen (image beside fields, stacked on mobile) with low-confidence fields highlighted. Save only after the user confirms. Animate a scan line while processing.

Detect duplicates using file and image hashes plus platform, date and amount. Validate file type and size, keep images private and delete them after confirmation unless the user chooses to keep them.

Add manual entry, earnings history, edit, delete with undo, duplicate entry, filters, daily, weekly and monthly totals and platform breakdown. Label records OCR, manual or edited. Totals recalculate instantly.

**Done when:** a real screenshot uploads, can be corrected and saved, and a second upload is flagged.

## Prompt 6: Expenses, dashboard and daily card

Follow AGENTS.md. Build expense entry (fuel, charging, maintenance, data, other) with edit, delete and undo. An actual fuel entry must not be counted on top of the estimated fuel cost for the same period: show which is used. Add work session entry: online hours, active hours, work km.

Build the dashboard with gross, total expenses, operating profit, net hourly income, expense percentage, idle time, best platform, and daily, weekly and monthly Recharts views. Signature animation: gross appears as a receipt, deductions tear off and the figure rolls down to real profit.

Add an in-app daily profit card with gross, platform earnings, fuel, maintenance, data, other costs, real profit, online hours, net hourly, idle time and best platform. Prepare a notification interface for a future authorised WhatsApp Business API and never claim a message was sent without it. If platform km are not tracked separately, label per-platform profit as an estimate.

Add a "Load demo data" button that creates 60 days of realistic records marked as demo, and a button that removes only demo data.

**Done when:** editing any record changes the dashboard immediately.

## Prompt 7: Order Profitability Advisor (hero feature)

Follow AGENTS.md. Build Order Check, the most prominent feature of KamaiSetu. A rider has seconds, so require only payout and pickup-to-drop distance. Prefill pickup distance, return distance, delivery duration, return duration, vehicle, efficiency, energy price and optional extra expense from profile and history, editable in an "Edit details" drawer.

Total distance = pickup + delivery + return.
Operating cost = total distance x cost per km (energy plus maintenance per km) + extras.
Profit = payout - operating cost.
Hourly profit = profit / total hours including return.

Green "Profitable": profit above zero and meets the hourly target. Yellow "Low profit": above zero but under target. Red "Loss-making": zero or below.

Show payout, distance, energy cost, profit, hourly income, return distance and a plain-language reason. Animate a meter needle. Large touch targets, number keypad, result visible without scrolling. State that results are estimates and that the app never accepts or rejects orders and never touches delivery apps. Allow saving the check to history.

**Done when:** tests cover green, yellow, red, zero profit and zero duration.

## Prompt 8: Dead-mile and waiting-time detector

Follow AGENTS.md. Track or manually enter online hours, active delivery hours (excluding waiting), restaurant waiting, dark-store waiting, travel without orders and empty return km. Validate that the parts do not exceed online hours.

Idle time = online - active. Idle % = idle / online x 100. Show total unpaid waiting time, empty return km, dead-mile fuel cost, active %, idle % and opportunity cost. Opportunity cost uses the rider's historical net hourly rate, or a clearly disclosed assumed rate, and is never treated as cash spent.

Show the shift as an animated road timeline with gaps highlighted, plus insights such as "You were online for 9 hours but delivering for 6.5", "Empty returns cost about ₹85 in fuel" and "Waiting was 28% of your online time", all computed from real data.

**Done when:** insights match hand calculations for one sample day.

## Prompt 9: Petrol vs EV simulator

Follow AGENTS.md. Compare current petrol vehicle, electric scooter, rented EV and owned EV. Inputs: monthly km, petrol mileage and price, EV efficiency, electricity price, monthly rental, maintenance, battery costs, and purchase price or down payment for an owned EV.

Calculate monthly petrol, charging, rental, maintenance and battery costs, total monthly operating cost, monthly and annual savings, and break-even months. If savings are zero or negative, say it does not break even. Add an animated comparison chart, two vehicles on parallel roads as costs add up, and a plain insight such as "An EV could cut your monthly costs by ₹2,500". Label every sample assumption.

**Done when:** both a saving case and a non-saving case display correctly.

## Prompt 10: Monthly PDF report

Follow AGENTS.md. Generate a professional ReportLab PDF with rider name, reporting period, platform-wise earnings, total gross earnings, incentives, bonuses, fuel or charging, maintenance, mobile data, other operating expenses, estimated operating profit, average net hourly income, total working hours and a monthly summary. Include this disclaimer exactly: "This report is generated from user-submitted earnings information and expense records. It is a self-reported financial summary and is not an independently verified salary slip, bank statement or income certificate."

Add period and section preview, download, report history, correct ₹ and Hindi rendering with embedded fonts, KamaiSetu branding with the tagline, and a demo-data watermark when demo records are included.

**Done when:** the PDF totals match the dashboard for the same month.

## Prompt 11: Heatmap and best shift advisor

Follow AGENTS.md. Build a Leaflet and OpenStreetMap heatmap of net profit, not demand, with zone-wise average earnings, delivery distance, fuel cost, waiting time, net hourly income and platform profitability. Filters: platform, morning, afternoon, evening, night, date, vehicle type. Compare time slots and show insights such as "Zone B earns about ₹35/hour more than Zone A" or "Waiting is higher in Zone C in the afternoon", only when the sample supports them.

Start with simulated zones for Indore (configurable), clearly labelled and never mixed with real observations. Add opt-in anonymised contribution with explicit consent, withdrawal and deletion. Store coarse zones, not exact locations. Show real zone statistics only with at least 20 observations from at least 5 riders. Never claim live competitor demand, orders or surge data.

**Done when:** filters work and a zone below the threshold shows no real statistics.

## Prompt 12: AI assistant and Hindi

Follow AGENTS.md. Build an AI assistant in Hindi, English and Hinglish. The backend computes figures from this user's stored records and sends the LLM only that structured summary; the LLM explains and must never invent numbers. If data is missing, say so. Put the LLM behind a swappable provider interface, keep the API key server-side and rate limit requests.

It must answer: how much did I really earn today, which app gave the highest net profit, how much did I spend on petrol this month, which shift was most profitable, is my hourly income enough, how can I cut costs, and should I consider an EV. Example: "Aaj kitna asli profit hua?" should reply with total earning, expenses and estimated profit using the user's real numbers. Add suggested question chips.

Then complete the Hindi translation of every screen, with a language toggle.

**Done when:** answers match the dashboard, and an empty account gets no made-up figures.

## Prompt 13: Landing page and polish

Follow AGENTS.md. Build the KamaiSetu landing page: the gross-versus-real-earnings problem, a live demo where visitors drag payout and distance, the seven modules, supported platforms (without implying any partnership), privacy promises, the tagline "Har Kamai Ka Asli Hisaab." and clear sign-up and demo buttons. Add a one-click demo account for judges with data in every module.

Then review every screen for consistent design, motion, accessibility, keyboard focus, contrast, mobile layout and load speed (lazy-load the map and charts). Fix every dead button and placeholder.

**Done when:** a new visitor can explore every feature without a delivery account.

## Prompt 14: Testing, security, deployment and final audit

Follow AGENTS.md. Finish the product.
1. Add unit, API and end-to-end tests for register, onboarding, upload, correction, dashboard, order check, report download and assistant.
2. Audit auth, Row Level Security, input validation, file uploads, CORS, rate limits, secrets and logs. Add data export and account deletion.
3. Optimise performance and error handling.
4. Prepare deployment: frontend on Vercel, FastAPI on Render with a Dockerfile that includes the OCR language packs, database and auth on Supabase. Write exact deployment steps and every environment variable. Do not deploy without my approval.
5. Make a checklist of every feature and rule in AGENTS.md, docs/ARCHITECTURE.md and the app's screens. Test each, mark pass or fail with evidence, fix failures and repeat until all pass. Report honestly anything that still needs my keys or manual action. Then write COMPLETE in docs/PROGRESS.md.

**Done when:** the full demo works from sign-up to PDF report on a phone and a laptop.

## If something breaks

Follow AGENTS.md. This is failing: [what I did, what I expected, what happened, full error]. Reproduce it, find the root cause, make the smallest fix, add a test for it and confirm nothing else broke. Then continue from where docs/PROGRESS.md says you stopped.

## Manual steps only the owner can do

When one of these is needed, list it under BLOCKED in docs/PROGRESS.md with exact instructions, and keep working on everything else.
1. Run the Supabase SQL migration files from Prompt 2, oldest first, in the Supabase SQL Editor.
2. Fill backend/.env and frontend/.env from the .env.example files: Supabase URL, public key and secret key, and the LLM API key. The secret key and LLM key go only in backend/.env, never in the frontend.
3. Create the GitHub repository and push, then approve any deployment to Vercel and Render.
4. Test the finished app myself on a phone and a laptop, in English and Hindi.

## Final completion checklist

Before writing COMPLETE, confirm and record each item in docs/PROGRESS.md:
1. All 14 prompts show passed, and nothing is left under BLOCKED.
2. The full flow works: sign-up, onboarding, screenshot upload and correction, dashboard, Order Check, leak detector, EV simulator, heatmap, PDF report, assistant, daily card.
3. Every calculation is covered by tests and matches hand-checked examples.
4. Two accounts cannot see each other's data.
5. No secrets are in the repository, and .env files are ignored by Git.
6. Hindi and English both work on every screen, on mobile and desktop.
7. README and docs/ARCHITECTURE.md contain exact run and deployment steps.
