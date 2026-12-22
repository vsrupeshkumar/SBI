# Saath / साथ

A working life-cover continuity planner built for an SBI Life IdeationX 3.0 concept. This independent prototype has no SBI Life affiliation or operational insurer integration.

## Start here

[Open the personal planner](https://saath-family-planner.recentgear1024.chatgpt.site/). Anyone with the link can see the welcome page and use **Job switch check**. Choose **Explore sample plan** to try the fictional household on GitHub Pages. Demo records do not transfer to an account.

1. Choose **Log in with ChatGPT** and then **Start my plan**. Enter a nickname, household estimates, monthly income and policy figures. Save on step three. Unsaved setup steps do not sync.
2. Return with the same account to see your plan. The overview tracks three milestones covering setup, a payment entry this year and the family checklist. Select a milestone to open the corresponding page.
3. For a facilitated study, open **Participant study**. Use a dedicated facilitator account without personal financial records and supervise the device. Each consenting session gets a random code and one assigned explanation, A (summary) or B (interactive). Resume an interrupted example or quiz from the participant table. The table belongs to that facilitator. It does not combine results across accounts. Stopping before submission deletes the unfinished entry. Only submitted scores and ratings appear in the results export.

The hosted Worker relies on Sites to authenticate visitors and inject the site-scoped account ID. Never expose this Worker behind a proxy that accepts identity headers from clients. D1 stores estimates, payment entries and study results. Use estimates only and avoid sensitive identifiers. The hosted planner supports text and CSV downloads. The standalone Node edition has separate session-based storage, history and PDF reports.

### Demand and growth

On the hosted Overview, expand **Help shape Saath Plus** to submit, update or remove an optional preference. A signed-in account can select one proposed feature and one price, including free only. Responses are self-selected and replace earlier choices. No checkout, invoice, notification or subscription is created. The service stores the account identifier, choice and update time separately from financial records. There is no public results endpoint.

With authorized database access, review aggregate counts using the following query. Avoid exporting account identifiers. Count responses as stated preferences only. Conversion requires actual subscription events and an eligible population.

```sql
SELECT feature, price, count(*) AS responses
FROM plus_interest
GROUP BY feature, price
ORDER BY feature, price;
```

Open [the revenue worksheet](docs/revenue.html) in a browser to change assumptions. For a target of ₹10 lakh per month at ₹199, the minimum is 5,026 paying accounts. If 1% of active accounts pay, that takes 502,600 active accounts. At 3% monthly churn, plan to replace about 151 paying accounts each month just to maintain that level. Real revenue needs a merchant account, billing, cancellation, refund and reconciliation flows.

### Capacity checks

Run `npm run benchmark:scale` with at least 1 GB of free temporary disk. It creates an isolated SQLite database with a million synthetic rows in each of three tables, checks the query plans, records 2,000 sequential reads per query after warmup and removes the temporary database. [Measured timings](docs/scale-results.json) exclude HTTP, authentication, concurrent users, writes and hosted D1 latency.

The study shows 25 sessions per page. **Calculate totals across all pages** aggregates one facilitator’s completed sessions in SQL. CSV export deliberately reads every page and assembles the file in browser memory. Concurrent edits can affect its contents. A production rollout still needs a separate staging load test with mixed reads and writes, hosted storage and throughput checks, and a bounded export job for large studies.

### Hosted build

Use a Sites checkout with a project-specific `.openai/hosting.json` and D1 binding `DB`. Run `npm run build:cloud`. Package the manifest, `dist/server` and the root `drizzle/` directory with its journal. Verify the live database contains `plans`, `participants` and `plus_interest` after deployment. The Worker serves the application bundle and uses the GitHub Pages site for public images, fonts and the offline shell.

## GitHub Pages demo

[Open Saath](https://vsrupeshkumar.github.io/SBI/) or jump to the [household dashboard](https://vsrupeshkumar.github.io/SBI/?demo=1#overview). Use sample data. The Pages build stores the household and tracker in session storage for the current tab. Reloading retains them. Use **Clear demo data** to erase those records. The language preference is separate. The Node deployment provides server history and PDF generation. The Pages build includes text reports and CSV downloads.

Build with `npm run build:pages` on Linux using Node 24 after `npm ci`. Serve the resulting `dist/` at `/SBI/` and set `PAGES_TEST_URL` to the directory URL including its trailing slash when running `npm run test:e2e -- pages.spec.ts`. Publish only the contents of this build, including `.nojekyll`, at the root of the `gh-pages` branch. Pushing source to `main` alone does not update the public demo. Run `npm run build` again before serving the Node version.

## Ask about your plan

On **Overview**, choose a question in **Ask about your plan**. Switch the panel between English and Hindi, choose a continuous income reduction period and adjust its percentage. The cash-flow chart shares those controls. This guided calculator runs in your browser without an external AI service.

- The first answer identifies the earliest missed premium and the total annual shortfall on the original schedule.
- The second finds the largest whole percentage drop that keeps all premiums funded. It searches a fixed schedule, so lower income can only reduce available deposits. A baseline shortfall and a fully funded 100% drop are handled separately.
- The third keeps the original deposits and adds unused capacity as late as each deadline permits. Capacity is 20% of positive income after expenses, rounded down. Any remaining amount must come from outside that budget. This is a hypothetical January–December forecast, including months that may have passed. It does not verify policy status, cover shortfalls in living expenses or change tracker entries.

Expand the monthly calculation to download a CSV with the proposed additions. Keep it private. The calendar button opens the original stressed schedule at the earliest shortfall. No proposed additions are applied.

## Compare two savings plans

From Overview or Premium planner, open **Compare two savings plans** (`/#compare`). A uses the household's planned deposits. B moves the latest deposits into earlier months, using the chosen fraction of spare capacity in each month. Both start with the same reserve and annual deposit target. Actual savings can differ after a shock. The comparison uses the January–December forecast and leaves tracker records and household settings alone.

Each of 21 schedules faces the same 780 cases, covering every continuous window and ten income reductions from 10% to 100%. The initial slider position maximises cases with no missed premium, breaking ties by lower combined gap, lower peak target and then smaller shift. These are equally weighted simulations. They cannot establish real-world odds or a causal effect on customers.

Select a duration and a cell to inspect a case. **Biggest risk of B** and **Biggest benefit of B** jump across durations when those cases exist. The monthly table and its CSV show the selected schedule. The case export covers all durations. Neither CSV includes names. Both contain financial figures, so keep them private.

## Track premiums as you go

Open `/#track` on the running server. Select a year and a first month. Verify the opening reserve, then record consecutive months through the current month in India. Enter whole rupees. Include money paid directly from income in both the amount added and the amount paid so the reserve stays accurate.

- The tracker keeps example and personal records separate for each year. Check the opening balance when starting a new year. Edit the first entry to correct it. Every correction must leave enough cash for all later recorded payments. Only the latest entry can be removed.
- The overview flags unpaid amounts for the current year. Expand **What if I clear all unpaid premiums?** to see the cash needed immediately and a revised forecast under the selected income reduction. This estimate leaves your records untouched. Confirm with your insurer whether a late payment is accepted and whether fees apply.
- To log a late payment, open the month when cash left the reserve. Enter its own premium payment separately. Under **Payments for earlier months**, allocate extra payments to the original bills in that year. For example, if you paid ₹1,200 for March and ₹400 for January in March, enter ₹1,200 in the main payment field and ₹400 against January. The March reserve falls by ₹1,600 before deposits. January’s balance stays unchanged. Correcting or removing the March payment updates January’s unpaid amount.
- The table shows total cash paid in each month. In the CSV, `payment_inr` covers that month’s premium and `paid_for_earlier_inr` covers prior bills. Their sum is `total_cash_paid_inr`. The `received_later_inr` column explains how the original bill was settled and must not be counted as another withdrawal. Payments cannot be allocated across tracker years.
- Saved entries retain the premium due when recorded. The remaining schedule uses the latest household figures and up to 20% of monthly income left after expenses. It minimises the largest planned deposit while funding as much as possible by each deadline. The income reduction slider tests a scenario without changing the household.
- The CSV distinguishes recorded figures from projections and contains financial amounts. Keep it private. Calendar reminders skip recorded months and past dates. Amounts are opt-in.

The English tracker uses self-reported data. It cannot verify coverage, send payments or check bank balances. Access depends on the browser session cookie. The server retains plaintext SQLite revisions, including corrected or removed entries. Use sample figures for demonstrations.

## How many bills can your family pay before a claim arrives?

On the job change page, expand **What if a claim takes longer?**. With Asha’s example and a six-month target, choose **Current job**. Change the workplace delay from zero to six. Savings cover the first four bills. The fifth bill is the first missed one, and the sixth brings the cash gap to ₹20,000. The eventual eligible benefit covers that amount. Now compare **Between jobs**. The same ₹20,000 remains missing because there is no workplace payout in that period.

- Change either delay using the menus, a grid cell or the arrow keys. **Use these delays in all periods** updates the calculator, ends any temporary cash preview and refreshes the offline family card. A test selection alone leaves the original assumptions intact.
- Each period has 169 combinations of personal and workplace delays from zero to twelve billing cycles. The grid groups equivalent delays beyond the chosen horizon and hides axes for absent benefits. The CSV includes every pair, even equivalent pairs. It identifies preview cash and hypothetical uncovered periods. Keep it private.
- Starting from saved figures? Open **Premium planner → Use household figures in a job change check**. Monthly expenses and the support duration (up to 120 months) carry into a separate draft. Include savings only if the family can use them. The premium reserve, debt, existing cover, personal identifiers and policy dates stay out of the copy. Add any debt payments under **Family bills**.
- In the guided check, enter a positive monthly saving and a future last insured day. **Deposit schedule** shows each payment through the earlier of reaching the target or the cover deadline. The last deposit is capped at the amount still needed. The calendar file contains dates and a private Saath reminder without names or amounts. The schedule and export show at most the first 120 deposits. Reimporting an updated plan may require removing earlier reminders in your calendar.

The calculation assumes full eligible payouts and constant bills for their specified durations. It takes the deepest cumulative deficit across the target months. The portion still uncovered after all eligible benefits is the final deficit. The rest is temporary cash needed while waiting. For multiple job periods, each total uses the worst applicable case because the periods are mutually exclusive. Delay scenarios are hypothetical and do not estimate claim likelihood or insurer processing times.

## Review a save

Open **Plan history** near the bottom of the household planner to watch a field, leave a private note or undo selected changes. A preview shows how the change affects the annual plan. [Review rules, developer rollback and project concepts](docs/REVISIONS.md) cover the details. The server stores revision history and notes in plaintext. Use sample data.

## Run

Node 24.22 or later is required for built-in SQLite. Install with `npm ci`, then `npm run dev`. The server binds to `0.0.0.0:3000`. For production assets, run `npm run build` then `npm start`. For HTTPS hosting, set `SECURE_COOKIE=1`. Set `PORT` or `DB_PATH` as needed. The optional `CODEX_PREVIEW_HOST` is an exact Vite host allowlist entry.

PDF downloads need Python 3 with ReportLab on the server and the DejaVu Sans and DejaVu Sans Bold TrueType fonts. Install the Python dependencies with `python3 -m pip install -r server/requirements.txt` in an active virtual environment. On Debian or Ubuntu, `fonts-dejavu-core` provides the fonts at `/usr/share/fonts/truetype/dejavu`. The text option is available even if the PDF renderer is unavailable.

## Guided check in 12 languages

Open `/#guide`, select **Start guided check** on the job-switch page or open `dist/Saath-guide.html` after building. English is the initial language. The guide also supports Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia and Urdu. **English meanings** adds a second line to the translated questions. Device fonts and native date controls vary. The detailed calculator supports English and Hindi. The household planner and study remain in English.

Try **My numbers**. Enter the last and first days of cover if confirmed. Add family expenses, savings and eligible life benefits. Set each payout delay in whole months. On the last step, change the number of months to protect. The target uses the largest shortfall among the applicable job stages. Missing dates keep a hypothetical period without workplace cover.

Monthly deposits start one calendar month from today in India. A deposit falls on the same day of each month or its last day in shorter months. The final covered day counts. The suggested monthly amount rounds up to whole rupees and is available when at least one deposit fits and the amount fits the input limit. The projection assumes no interest or withdrawals. It never changes current savings.

Only the guide language preference goes into local storage. **Save editable copy** embeds the active draft and language settings in an unencrypted file. Keep it private. The projected schedule updates when the file is reopened on another day. The example and personal inputs are separate.

## Offline demo and family target

After installing dependencies, run `npm run build:offline` to create `dist/Saath-offline.html`. Open it in a browser with JavaScript enabled. It includes the job-switch comparison, payout timing, debit check, HR drafts and family card. External references require connectivity. The normal production build generates both versions. The development server prepares the offline file on startup. Rebuild it after editing the offline components. Run `npm run test:offline` to exercise the standalone HTML with networking disabled.

Choose a target period, compare the job stages and use **Try the extra savings** to test a smaller cash buffer. The presentation, monthly ledger and family card recalculate with the preview and label the hypothetical increase. The original savings input stays unchanged. Keep the downloaded card private. See the [global winner sources, calculation and one-minute demo](docs/GLOBAL-WINNERS.md).

### Inspect a month and keep an editable copy

Select a comparison row to open its monthly balance chart. Use the arrows or drag across the chart to see the opening balance, incoming benefits, bills and closing balance. The chart initially selects the first shortfall or the final funded month. Negative balances include unpaid bills carried forward.

Expand **Prepare an offline family card**. **Download family card** creates a printable, script-free summary. **Save editable copy** creates a standalone HTML calculator containing the active scenario, selected period, language, expense target and hypothetical savings increase. Open that copy in a JavaScript-enabled browser, change the figures and save again. Edits do not overwrite earlier downloads. These files contain unencrypted personal data. Keep them private and only open interactive files you trust.

The editable calculator excludes the other draft, HR messages, premium debit check and household API data. While online, the browser downloads the empty calculator template and adds the scenario locally. A saved calculator can make another copy offline.

## Job switch check

The root and `/#switch` open an English and Hindi life insurance example. Compare the current job, days between cover periods and the next job. Dates mean the inclusive last and first insured days. Adjacent or overlapping periods remove the hypothetical break. Blank dates show uncertainty. Benefits are hypothetical amounts payable upon death. The illustration assumes full payout and excludes unlisted obligations. Each bill runs for the number of months entered.

Use **Add an expense** for any additional bill. Months are counted from the hypothetical death. Start month 3 and duration 1 mean a single bill in month 3. Expense schedules can extend to month 120. The live example uses the next 31 May and 15 June pair on the Indian calendar. The two HR drafts can be edited separately. Personal drafts include the relevant date when entered. Closing the dialog discards the changes. The comparison uses no insurer feed.

Choose **Current job** and set **Work cover wait** to 6 months. Asha’s ₹40,000 funds four full months. The family needs another ₹20,000 to pay through month 6. In **Check month by month**, month 7 credits ₹2,00,000 before bills and clears the arrears. Switching to **Between jobs** removes the workplace payout altogether.

Personal and workplace waits are independent hypothetical delays of 0–12 full months after death. Both default to immediate payment. A wait of N credits that benefit once before month N+1’s bills. The runway stops at the first missed bill. The largest cumulative deficit gives the minimum extra starting cash to avoid any missed payment. The remaining shortfall counts all assumed payouts, even beyond the last bill. These gaps overlap and must never be added. No penalties or borrowing costs are modeled.

My numbers begins without any sample money. Its inputs remain separate from the household planner and clear on leaving the experience. Ask HR prepares two messages without sending anything. The personal debit check subtracts essentials first, counts only prospective funds clearing strictly before the debit, and directs the user to confirm an already due payment before retrying. Dates for today's check follow Indian Standard Time.

Select **Present this scenario** to show the active calculation in the current language. The presentation slider updates the same preview in the calculator. Open `/pitch.html` to start a fresh example in presentation mode and `/#pilot` to run a voluntary, randomized comprehension exercise. Both the job change and pilot tools work without household API access. The pilot exports only local results, with no demo responses preloaded. See `docs/PILOT.md` for the protocol and `docs/PITCH.md` for the spoken pitch. The website is a rehearsal aid. The competition specifies a PowerPoint or video for submission.

## Try the household sample at /#overview

1. In Overview, select the income-drop period (June–August by default), move the percentage slider and compare the lines under Income or Reserve.
2. Select a 40% drop and choose **Explore scenario**. The example has an August shortfall of ₹1,200.
3. Choose **Preview adjusted plan** to increase April savings from ₹1,914 to ₹3,114. Check August in the calendar and switch back with **Show original plan**.
4. Choose **Export plan** from the planner to download the selected scenario as a one-page PDF or a detailed text file. Other pages export the baseline. The PDF leaves out the nickname and city. Both formats contain financial information.

## Implemented

- Editable household profile and 12-month income forecast, validated on client and server.
- Deterministic premium set-aside planning with a 20% disposable-income cap and repair of early funding deficits.
- Selectable income-reduction simulation from 0% to 100% across any contiguous months in the plan year, unfunded-month reporting and transparent fixed-contribution comparison.
- Self-reported nominee preparation checklist and a simple family-support estimate.
- PDF and text downloads generated from the saved profile and the selected scenario. Stale revisions are rejected.
- SQLite persistence with isolated opaque browser sessions, hashed session identifiers, HttpOnly/SameSite cookies, request verification and optimistic revision checks.
- Responsive dashboard with a two-sided family plan card, an interactive income and reserve chart, mobile month details, and a three-step household editor.
- In-app research sources, proposed pilot and honest integration boundaries.

## Savings calendar and family support

Select a month on the overview or open Calendar. The calendar shows targets for all 12 months. Select any month to see opening funds, set-aside, premium, any gap and closing funds. Use the arrow buttons or keyboard to move between months. The adjusted scenario can be opened from the planner. Reset to baseline returns to the saved estimates.

Add reminders downloads an iCalendar file with 12 private review events. Days 1–28 are available in every month. Dates are user-selected reminders, independent of actual payment dates. The file contains no names, and amounts require opt-in. Importing the file into a calendar is a separate action. Calendar clients control alarm support. The year applies to reminders only.

On Family checklist, try a different number of support years to see how it changes the need and gap. The preview is temporary. Saved inputs and exports stay unchanged.

## Card interaction

Move the pointer over the life cover card to tilt it. Click, tap, or use Enter or Space to turn it over and inspect the baseline funding details. The card uses the same household forecast as the planner. Reduced-motion mode switches faces immediately and disables tilt, animated amounts and chart drawing.

## Verify

`npm run build` runs strict TypeScript checking and builds frontend assets. `npm test` runs domain tests. With the app running, `npm run test:e2e` runs Chromium integration and browser flows, including desktop/mobile captures. Tests use `/usr/bin/chromium`; change the Playwright executable setting for another machine. `npm audit --omit=dev` audits production dependencies.

## Architecture

`src/domain.ts` owns the schema, calculation and text report. `src/main.tsx` manages navigation, saved state and the planner, checklist and research views. `src/components` contains the overview, cash flow chart and editor. `server/index.ts` owns session isolation, versioned persistence and report delivery. UI state does not determine server authorization. The same validated domain model drives browser calculations and server exports. SQLite updates require the current revision, so stale tabs cannot silently overwrite a newer plan.

The initial profile is explicitly labelled an illustrative family. Saving the household replaces the example with entered planning data and clears the sample checklist. Each new browser context gets its own copy. No name or other field supplied by a client chooses a database identity. Test data and runtime databases must not be committed or distributed.

## Financial model

Capacity in month i = floor(max(0, income_i − household expenses) × 0.20). The annual contribution target is the smaller of annual premiums and aggregate capacity. Start with proportional contributions, then shift later contributions into earlier spare capacity whenever a premium prefix would otherwise be unfunded. Annual contribution totals and monthly capacity limits remain unchanged. This is a deterministic planning heuristic, not financial advice or an actuarial model.

Stress testing keeps the baseline plan, reduces income for the selected months, and caps contributions by the reduced capacity. Opening earmarked reserve plus that month's contribution funds the premium; any shortfall is explicitly recorded. It is never silently treated as paid or cleared by a later surplus. Actual payment order/dates and policy grace periods are not modelled. No interest, inflation, tax or investment assumptions are applied. Deficits in household expenses themselves are outside the model.

The optional adjustment allocates extra savings only in months before the drop starts, using months with the most unused capacity first. It never goes beyond a shortfall, the monthly limit, or the annual premium target. Any residual gap stays visible. Previewing or exporting the adjustment does not change household inputs. This is a full-year planning exercise and assumes the selected saving months are still ahead.

The invariant is opening reserve + total contributions − (total premiums − recorded shortfall) = closing reserve.

## Deployment and remaining limits

The standalone Node deployment is a single-instance, session-scoped prototype. It has no account sign-in or cross-device recovery. No edition connects to banks, verifies policies, notifies insurers, files claims or moves money. Clearing cookies loses access to that browser's saved plan. Anonymous rows do not yet have expiry/cleanup; production needs explicit retention, deletion, consent, account recovery, rate limits, encrypted storage/backups, monitoring and a licensed insurer partnership where applicable. Do not enter sensitive identifiers or documents.

The private Cloud preview is configured to restart on wake. No public deployment, repository push or competition submission was performed.

Research and suggested pitch: `docs/RESEARCH.md` and `docs/PITCH.md`.

## Payday check and research comparison

Open `/#payday` or choose **Check payday against due date** from the overview. This full-year preview reads the saved household. It has separate timing inputs and uses the baseline income forecast without the simulated reduction. Changes survive in-app navigation until refresh. The CSV is a standalone export containing financial data. The calendar, PDF and saved household are unchanged.

The calculation in `src/payday.ts` treats one payday per month as the time the household can set aside savings. Each payday can be independently delayed up to the selected number of calendar days. The check uses the latest arrival for every month, clips day 29–31 to month-end when necessary and excludes same-day deposits. The due date is user-supplied and fixed by day of month in this preview. No historical payments, holidays or grace periods are inferred.

The optimizer preserves the annual savings target, minimizes extra cash needed at the start, then minimizes rupees shifted earlier. A negative margin is cumulative through a deadline. Do not sum the margins. A later positive margin does not resolve a past missed deadline. A plan needing a top-up assumes the stated amount is available in January.

For the paper and protocol comparison, open `/methods.html`. The simulated benchmark is at `/payday-benchmark.csv`. Run `npm run --silent benchmark` to emit the CSV and cross-check all 58,621 date settings. See `docs/COMPETITIVE-RESEARCH.md` for the algorithm, proof and limitations.
