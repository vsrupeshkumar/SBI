# Saath / साथ

A working life-cover continuity planner built for an SBI Life IdeationX 3.0 concept. This independent prototype has no SBI Life affiliation or operational insurer integration.

## Run

Node 24.22 or later is required for built-in SQLite. Install with `npm ci`, then `npm run dev`. The server binds to `0.0.0.0:3000`. For production assets, run `npm run build` then `npm start`. For HTTPS hosting, set `SECURE_COOKIE=1`. Set `PORT` or `DB_PATH` as needed. The optional `CODEX_PREVIEW_HOST` is an exact Vite host allowlist entry.

PDF downloads need Python 3 with ReportLab on the server and the DejaVu Sans and DejaVu Sans Bold TrueType fonts. Install the Python dependencies with `python3 -m pip install -r server/requirements.txt` in an active virtual environment. On Debian or Ubuntu, `fonts-dejavu-core` provides the fonts at `/usr/share/fonts/truetype/dejavu`. The text option is available even if the PDF renderer is unavailable.

## Job switch check

The root and `/#switch` open an English and Hindi life insurance example. Compare the current job, days between cover periods and the next job. Dates mean the inclusive last and first insured days. Adjacent or overlapping periods remove the hypothetical break. Blank dates show uncertainty. Benefits are hypothetical amounts payable upon death. The illustration assumes full payout and excludes delays and other financial obligations. Each bill runs for the number of months entered. The total counts only months whose full cumulative cost fits within the stated savings and assumed life benefits.

My numbers begins without any sample money. Its inputs remain separate from the household planner and clear on leaving the experience. Ask HR prepares two messages without sending anything. The personal debit check subtracts essentials first, counts only prospective funds clearing strictly before the debit, and directs the user to confirm an already due payment before retrying. Dates for today's check follow Indian Standard Time.

Open `/pitch.html` for the two-screen interactive pitch and `/#pilot` to run a voluntary, randomized comprehension exercise. Both the job change and pilot tools work without household API access. The pilot exports only local results, with no demo responses preloaded. See `docs/PILOT.md` for the protocol and `docs/PITCH.md` for the spoken pitch. The website is a rehearsal aid. The competition specifies a PowerPoint or video for submission.

## Try the household sample at /#overview

1. In Overview, move the June–August slider and compare the lines under Income or Reserve.
2. Select a 40% drop and choose **Explore scenario**. The example has an August shortfall of ₹1,200.
3. Choose **Preview adjusted plan** to increase April savings from ₹1,914 to ₹3,114. Check August in the calendar and switch back with **Show original plan**.
4. Choose **Export plan** from the planner to download the selected scenario as a one-page PDF or a detailed text file. Other pages export the baseline. The PDF leaves out the nickname and city. Both formats contain financial information.

## Implemented

- Editable household profile and 12-month income forecast, validated on client and server.
- Deterministic premium set-aside planning with a 20% disposable-income cap and repair of early funding deficits.
- June–August income-reduction simulation, unfunded-month reporting and transparent fixed-contribution comparison.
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

Stress testing keeps the baseline plan, reduces June–August income, and caps contributions by the reduced capacity. Opening earmarked reserve plus that month's contribution funds the premium; any shortfall is explicitly recorded. It is never silently treated as paid or cleared by a later surplus. Actual payment order/dates and policy grace periods are not modelled. No interest, inflation, tax or investment assumptions are applied. Deficits in household expenses themselves are outside the model.

The optional pre-monsoon adjustment allocates extra savings from January to May, using months with the most unused capacity first. It never goes beyond a shortfall, the monthly limit, or the annual premium target. Any residual gap stays visible. Previewing or exporting the adjustment does not change household inputs. This is a full-year planning exercise and assumes the selected saving months are still ahead.

The invariant is opening reserve + total contributions − (total premiums − recorded shortfall) = closing reserve.

## Deployment and remaining limits

This is a single-instance, session-scoped prototype, not a production insurance platform. There is no user sign-in, cross-device recovery, bank connection, policy verification, insurer notification, claim filing or payment movement. Clearing cookies loses access to that browser's saved plan. Anonymous rows do not yet have expiry/cleanup; production needs explicit retention, deletion, consent, account recovery, rate limits, encrypted storage/backups, monitoring and a licensed insurer partnership where applicable. Do not enter sensitive identifiers or documents.

The private Cloud preview is configured to restart on wake. No public deployment, repository push or competition submission was performed.

Research and suggested pitch: `docs/RESEARCH.md` and `docs/PITCH.md`.

## Payday check and research comparison

Open `/#payday` or choose **Check payday against due date** from the overview. This full-year preview reads the saved household. It has separate timing inputs and uses the baseline income forecast without a monsoon reduction. Changes survive in-app navigation until refresh. The CSV is a standalone export containing financial data. The calendar, PDF and saved household are unchanged.

The calculation in `src/payday.ts` treats one payday per month as the time the household can set aside savings. Each payday can be independently delayed up to the selected number of calendar days. The check uses the latest arrival for every month, clips day 29–31 to month-end when necessary and excludes same-day deposits. The due date is user-supplied and fixed by day of month in this preview. No historical payments, holidays or grace periods are inferred.

The optimizer preserves the annual savings target, minimizes extra cash needed at the start, then minimizes rupees shifted earlier. A negative margin is cumulative through a deadline. Do not sum the margins. A later positive margin does not resolve a past missed deadline. A plan needing a top-up assumes the stated amount is available in January.

For the paper and protocol comparison, open `/methods.html`. The simulated benchmark is at `/payday-benchmark.csv`. Run `npm run --silent benchmark` to emit the CSV and cross-check all 58,621 date settings. See `docs/COMPETITIVE-RESEARCH.md` for the algorithm, proof and limitations.
