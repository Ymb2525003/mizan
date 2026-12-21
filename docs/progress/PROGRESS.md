# Progress

## Balance card removed (2026-12-21)

GAP-004 reverted (branch `claude/remove-balance`, revert of PR #38): the owner found the Balance card confusing. Expenses is back to “Left from income” only; the weekly review changes merged after it (PR #37, PR #39) are kept. Checks: see the pull request.

## Past-week questions (2026-12-21)

BUG-058, branch `claude/review-past-questions`: `weekly-review-editor.tsx` shows Add, Edit and Remove on past weeks too. On a past week they change only that week's draft (and, for Remove, its saved review); a question added there is stored `archived` so it never joins this week. A week counts as skipped only when it has no draft at all, so removing every question leaves it empty. Checks: see the pull request.

## Balance card (2026-12-21)

GAP-004, branch `claude/debt-card`: new `app/dashboard/_lib/balance.ts` (`carriedBalance`, `moneyMoved`, `debtsOwedAt`, `lastDay`) and `debtMoneyInMonth` in `debt.ts`. Finance data has an optional `balanceStart {date, amount, counted}` (validated in `readFinance`). The debt page now sends `DEBT_CHANGED` after a save so the Balance updates in the same tab (the views stay mounted). Owner chose this after two previews (a separate “You owe” card was rejected). Checks: see the pull request.

## Weekly review: skipped weeks (2026-12-21)

BUG-056, branch `claude/review-reopen`: `weekly-review-editor.tsx` no longer has a read-only mode for past weeks; `skipped` gives an empty past week the active questions, and `setAnswer` writes all of them on the first change. Last week is always in `pastWeeks`. Checks: lint, typecheck, format, build, full Playwright suite locally (304 passed, 2 skipped).

## Long titles (2026-12-16)

BUG-055, branch `claude/long-titles`: `.plan-row-main span` (titles) no longer uses a two-line clamp in `globals.css`; `.plan-row-main small` (notes) keeps it. `.habit-stats small` is clamped to two lines with a `title`. Checked with 200-character titles and a long link at 320, 390, 768, 1024 and 1440 px on Today, Week, Calendar, Tasks, Habits and Work & projects. Checks: see the pull request.

## Habit delete icon (2026-12-16)

Branch `claude/avoid-habit-mark`: `plan-habits.tsx` uses `Trash` for both lists; removed the custom avoid icon and its `.habit-delete-icon` and `gap: 0` rules from `globals.css`. Checked at 1440×900 and 390×844, light and dark. Checks: see the pull request.

## Expenses phone ledger and order (2026-12-15)

BUG-054, branch `claude/expenses-edit-order`: phone layout for `.finance-table` in `finance.css` (grid rows at max-width 700px, explicit table roles in `finance-editor.tsx`); same-day sort uses entry order (`entryOrder`). The finance swipe-hint check in `next-frontend-final.spec.js` was removed because the ledger no longer scrolls. Checks: lint, typecheck, format, build, full Playwright suite locally (303 passed, 2 skipped).

## Screen time and Expenses fixes (2026-12-15)

BUG-049 to BUG-053, branch `claude/screen-time-fixes`: deleted apps keep today’s minutes only by choice, and those minutes stay listed (`removedToday` and `adjustApp` in `screen-time-editor.tsx`); earlier days give × to every app; iOS date and time fields, the day switch, the chart label and the bedtime note fixed in `globals.css`. Checks: lint, typecheck, build, and Playwright for Screen time, Expenses and responsive (116 passed) locally; full suite in CI (see the pull request).

## Screen time typed minutes (2026-12-15)

BUG-048, branch `claude/screen-time-edit-minutes`: the minutes are a number box (`typeMinutes` in `screen-time-editor.tsx`, styles `.screen-minutes` in `globals.css`); it reuses `adjustApp`, so today and earlier days keep their existing limits and history rules. Earlier days get × (Clear) for apps with minutes. Milestone 011 marked Complete after the live check of PR #30. Checks: see the pull request.

## Getting-started checklist (2026-12-15, milestone 011 part B)

Branch `claude/getting-started`. New: `getting-started.tsx` + `getting-started.css` (checklist, all-set card, hidden note); rules in `app/dashboard/_lib/welcome.ts` (`CHECKLIST_STEPS`, `stepsDoneNow`, `checklistOn`); state in the same `mizan.preview.welcome.v1` record as times (`list.start`, `hidden`, `shown`, `closed`, `done.<step>`), so the merge across devices still works. `dashboard-shell.tsx` checks the data once a second while the list is on and records new ticks; Today shows it through a `todayChecklist` prop. Settings has **Show getting-started checklist**. Fixes BUG-047. Checked at 1440×900 and 390×844 in light and dark next to the mockup. Checks: see the pull request.

## Screen time past days (2026-12-15)

BUG-046, branch `claude/screen-time-past-days`: earlier days can be filled in. Logic in `app/dashboard/_lib/screen-time.ts` (`appsOnDay`, `changePastMinutes`, up to `PAST_DAYS` = 365 back), screen in `screen-time-editor.tsx`, styles in `globals.css`. Saved in the existing `totals` and `appHistory`, so no data change. Checks: see the pull request.

## Welcome cards (2026-12-15, milestone 011 part A)

Branch `claude/welcome-cards`, from the owner's brief and design canvas. New: `app/dashboard/_lib/welcome.ts` (state, merge, new-or-existing rule), `welcome-tour.tsx` + `welcome.css` (cards, loaded with `next/dynamic`), `welcome-bar.tsx` + `welcome-bar.css` (NEW bar), Settings **Replay welcome**. `mizan.preview.welcome.v1` added to `PLANNER_KEYS`; `sync.ts` merges it on the first visit and on a 409 instead of keeping a backup or reporting a conflict. Test accounts made by `tests/fixtures.js` start with the welcome seen (`test.use({ welcomeSeen: false })` turns that off). Checked at 320×568, 390×844, 844×390, 768, 1024 and 1440 in light and dark. Checks: see the pull request. Part B (checklist) is next.

## Updates (2026-12-15)

Merged Dependabot #19 (Next.js 16.5 and five others) and #22 (`@vercel/functions` 4) after testing each on the latest code (283 browser tests) and on the live site. #20 (TypeScript 7) and #21 (ESLint 10) held. CI moved to Node.js 26 (branch `claude/ci-node-26`).

## Planner screen split (2026-12-15)

DEBT-014, branch `claude/split-plan-workspace`: `plan-workspace.tsx` split into one file per Plan screen (1,556 → 564 lines; largest new file `plan-habits.tsx`, 327 lines). Each moved block was checked to match the original apart from spacing. Checks: format, lint, typecheck, 36 unit, 3 integration, build, 283 browser tests (2 workers, as in CI).

## Phone sign-in (2026-12-15)

BUG-045, branch `claude/phone-sign-in`: the phone sign-in form is on the first screen (email box from 904 px to 493 px). CSS only, in `app/sign-in-scene.css` (760 px and below); `DESIGN.md` updated. Checks: format, lint, typecheck, 36 unit, 3 integration, build, 283 browser tests (3 new) with 2 workers as in CI. With 4 workers locally, two planner tests (Habits, Sadaqah to Expenses) failed once each under load and passed 5 times out of 5 alone; not related to this change.

## Storage safety (2026-12-15)

GAP-003, branch `claude/storage-safety`: about 5 MB per account in all and 5 sign-ups an hour per network. Checks: format, lint, typecheck, 36 unit tests, 3 integration tests, build, 280 browser tests (one new). Owner, optional: an Atlas storage alert at 80% if the cluster's plan offers it. The Atlas plan (free M0 or other) is not yet confirmed, so no database size is stated here.

## Project clean-up (2026-12-15)

DEBT-013, branch `claude/repo-cleanup`: README, package renamed `mizan` with a description and licence `UNLICENSED` (all rights reserved, chosen as the reversible option), `CODEX.md` merged into `AGENTS.md`, screenshot rule, original standalone planner and its 9 browser tests removed (they ran in CI but tested code that is not on the live site). Next planned pull requests: storage safety (5 MB per account, 5 sign-ups an hour per network), phone sign-in form visible without scrolling, split `plan-workspace.tsx`.

## Code quality and speed (2026-12-15)

**Speed.** The live site's functions ran in Washington, D.C. (`iad1`) while MongoDB Atlas is in Singapore. The owner set the Vercel Function Region to Singapore (`sin1`) and redeployed. Measured from a US test machine (median): sign-in to dashboard on screen 4.4 s → 1.0 s, sign-in request 1.4 → 0.5 s, planner data 0.7 → 0.3 s, dashboard page 0.8 → 0.3 s, reset request about 1.2 → 0.3 s. The `x-vercel-id` response header shows the function region (second part). One test account from a broken script run, `qa-test-speed-…@example.com`, was left on the live database (harmless; delete in Atlas when convenient).

**Code quality, second part (same branch, DEBT-012).** 13 unit tests for `app/dashboard/_lib/sync.ts`, run against an in-memory localStorage and a stand-in for `PUT /api/planner` with the route's rules; undoing the BUG-038 fix (two places) or the BUG-043 fix, or breaking five other rules, each makes a test fail. Dependabot config added. `index.html` and `planner.js` moved to `legacy/` (logo path updated; `tests/planner.spec.js` 9 of 9 pass). Unit tests: 36 of 36.

**Code quality (branch `claude/code-quality`, DEBT-011).** Prettier added and run (formatting only, its commit is listed in `.git-blame-ignore-revs`); 23 unit tests with Node's test runner and tsx, each checked to fail when the rule it protects is broken, and run in UTC, Kuala Lumpur and Los Angeles time; quick add, streaks and small parts moved out of `plan-workspace.tsx` (1,695 → about 1,550 lines). Checks: format check, lint, typecheck, unit tests and build pass; full Playwright suite 288 passed, 0 failed.

## Repeating tasks (010)

Added on 2026-12-14 at the owner's request: tasks in the Weekly planner can repeat instead of being written again each week. The task form has **Repeat** (Does not repeat, Every day, Every weekday, Every week) and an optional **Until** date. A repeating task is one saved task with a `repeat` rule; the days it appears on are worked out when the planner is drawn (`tasksOnDay`, `repeatingBetween` in `app/dashboard/_lib/plan.ts`), so nothing is copied and older saved data still reads. Ticks are stored per day. Editing or deleting one day asks "Only this day" or "All of them"; changing only one day moves that day out of the series into its own task. The Tasks list shows repeating tasks from 7 days back to 14 days ahead and does not list missed days as overdue, so a daily task cannot pile up. Planner data needs no server change: the planner API stores the section's JSON as it is.

Also: three form handlers in `plan-workspace.tsx` (task/event dialog, habit edit, delete confirm) moved out of the render code into named functions, because the React hooks lint rule flagged them once the file changed.

Checks on 2026-12-14 (cloud): lint, typecheck and build pass. No MongoDB can run in this cloud session (Docker Hub is not reachable), so the browser suite, including the 6 new tests, runs in GitHub CI. First CI run: 287 passed, 1 failed (the new test's "Today" locator also matched the sidebar link; fixed). Second CI run (49210684117): 288 passed, 0 failed.

## Post-launch QA pass (2026-12-10)

A report-only gstack `/qa-only` pass on the live site, with one new QA Test account that was deleted afterwards, checked sign-in, sign-up, all 13 dashboard areas, data after reload, phone layout, the 404 page, password reset and account deletion: all passed, with 0 unexpected console errors. It found one cosmetic bug, BUG-044 (the sign-in page label "LIFE, IN ORDER" was cut off), fixed on branch `claude/fix-story-label`. Leads for later: sign-in took about 5 to 9 s to reach the dashboard (timed only roughly), and long task titles are shortened with "…".

Checks (cloud, MongoDB 8 in Docker): lint, typecheck and build pass. Full Playwright suite: three runs. The first had 2 failures that were not kept, because the next run overwrote them; the next two runs passed all 282.

## Launch stabilization (2026-12-10)

Reset email confirmed by the owner (arrived in Gmail Spam), so milestone 009 is Complete: 9 of 9 milestones. Live address: https://mizan-two-gamma.vercel.app.

Branch `claude/launch-stabilization`. Fixed every open bug from the live test: BUG-038 (reload during a save), BUG-039 (reset timing), BUG-040 (focus on form mistakes), BUG-041 (expense cards), BUG-042 (phone landscape), the plain 404 page, GAP-002 (change password, delete account), ENV-009 and ENV-010 (unreliable tests). A second independent review of the change found SEC-002 (empty password accepted by delete account in the first draft), BUG-043 (pre-existing: data left by an open tab after sign-out could be imported into the next account) and three sync edge cases; all fixed with tests.

Checks (cloud, MongoDB 8 in Docker): lint 0 problems, typecheck, build and `npm audit --omit=dev --audit-level=high` (0) pass. Full Playwright suite, three rounds: 281, 282 and 282 passed, 0 failed, 0 flaky (2.6–2.7 min). Merged as PR #13 and verified on the live site the same day (LIVE-TEST-2026-12-10.md section 6): suite against the live site 280 passed, 1 retried (test-tool timing), 0 failed; reload race 6 of 6 kept every change; change password and delete account work; reset timing even; WCAG 2.2 AA 0 problems; 0 server errors.

## Live test (2026-12-10)

Live address: **https://mizan-two-gamma.vercel.app** (Vercel Hobby, production from `master`). Full report: [LIVE-TEST-2026-12-10.md](LIVE-TEST-2026-12-10.md). After PR #11 (BUG-037) was deployed: 0 of 42 signed-in loads failed (twice), 48 of 48 parallel loads worked, idle checks passed. The project's suite run against the live site: 272 tests, 269 passed, 2 passed on retry, 1 failed (a test too strict for live timing, ENV-010). axe WCAG 2.2 AA: 0 problems in 52 scans. New open bugs: BUG-038 (should fix before sharing), BUG-039 to BUG-042 (can wait). Not yet checked live: the reset email arriving (009).

## Live-site server error fix (BUG-037)

2026-12-10. The live site showed "This page couldn't load" (ERROR 3914836991) after sign-in and at other times. Measured on https://mizan-two-gamma.vercel.app with a new QA account: every signed-in page load failed (42 of 42, HTTP 500, about 0.2 s), the planner API kept working, and only new server instances rendered the planner. The Vercel log line was `MongoTopologyClosedError: Topology is closed`. Root cause, confirmed in the driver source and reproduced locally: a MongoDB client whose first connection fails stays closed for good, and Mizan reused that one client. Fix: replace a closed client (`app/_lib/mongo-holder.ts`), rebuild Better Auth and the planner index for the new client, `attachDatabasePool`, and a friendly error page (`app/error.tsx`). End-to-end check on a local production build: database unreachable on the first request → friendly page; database back → Try again opens the planner, 5 of 5 reloads work. Full details and the live proof: `docs/progress/LIVE-TEST-2026-12-10.md`.

Checks on 2026-12-10 (cloud, MongoDB 8 in Docker): lint, typecheck, build and `npm audit --omit=dev --audit-level=high` (0 holes) pass. Playwright full suite: 273 passed, 0 failed, 0 flaky (3.0 min, includes the 2 new BUG-037 tests).

## Password reset by email (009)

Added on 2026-12-09 at the owner's request (GAP-001). "Forgot password?" on the sign-in page asks for the email and shows the same answer whether or not an account uses it. Better Auth makes a one-time token (1 hour) and `app/_lib/mail.ts` emails the link through Gmail SMTP (nodemailer, `GMAIL_USER` and an App password). The link opens `/reset-password`, where a new password is saved; every session of that account is then removed, so other devices are signed out. Better Auth limits reset requests to 3 per minute per address. If email is not set up, the feature is not offered and the honest "not available" note stays. The sign-in look is now a shared `AuthFrame` component used by both pages.

Known limit: if Gmail refuses to send (wrong App password), Better Auth logs the error but the page still says the link is on its way; DEPLOY.md tells the owner to check Vercel Logs. Email from a Gmail address may land in spam.

Checks on 2026-12-09: lint, typecheck and build pass in the cloud. No MongoDB can run in this cloud session, so the browser suite runs in GitHub CI. The first CI run: 269 passed, 2 failed; both failures were the new test's locator matching Next's hidden route announcer as a second alert, not the feature, and were fixed. Second CI run (48264954612): 271 passed, 0 failed, 0 flaky.

## Release readiness: deploy on Vercel (008)

Started 2026-12-09. Code review for Vercel: secrets are read only on the first request (`app/_lib/db.ts`, `app/_lib/auth.ts`), so the build needs none; the `planner_sections` index is created by the app; Better Auth creates its own collections; `proxy.ts` runs as Vercel middleware; the password-guessing limit stays on unless `MIZAN_AUTH_RATE_LIMIT=off` (tests only). No code changes were needed. Wrote `docs/DEPLOY.md`, a browser-only guide with troubleshooting and the release checklist.

Checks on 2026-12-09 (cloud): lint, typecheck and build pass, the build with no environment variables set (as on Vercel's first build). Secrets scan: only the placeholder in `.env.example`. Playwright not re-run: this change touches documentation only (267 tests passed on PR #8). Not yet done: the live-site checks, which need the owner's Atlas and Vercel accounts.

Pre-release review on 2026-12-09 (owner wants to share Mizan with friends): read the server code again (login, sessions, planner API, data store, proxy, security headers, sync). The account separation holds: every database read and write is filtered by the signed-in user's id, the planner API refuses other sites and unknown sections, and sign-out removes the account copy from the browser once it is saved. Found and fixed: a critical published flaw in the MongoDB driver (SEC-001, now 7.10.0, plus a CI check), and outdated text on the sign-in page and in Settings (BUG-036). Found and left open for the owner to decide: no password recovery (GAP-001), no change password or delete account (GAP-002). Lint, typecheck, build and `npm audit` (0 holes) pass in the cloud; the browser suite ran in GitHub CI (run 48259352093, MongoDB 8): 266 passed, 1 flaky (ENV-008, the original standalone planner, passed on retry), 0 failed.

## Accessibility and phones/tablets (007)

Audit on 2026-12-09 of the 13 planner areas and sign-in. Already good before this milestone: axe (WCAG 2.2 AA) clean at every size tried, no sideways scroll even at 320 wide, skip link, labelled menu, dialogs that keep and return focus, one h1 and a page title per area, reduced motion on sign-in and Settings, light and dark contrast. Found and fixed: small tap targets on touch screens (BUG-033), keyboard focus hidden by the phone tab bar (BUG-034), a 19px Settings toggle (BUG-035). Tablets keep the sidebar layout (768 and up); phones sideways (844×390) also use it and the sidebar scrolls. Screen-reader checks were automated (names, roles, headings, landmarks via axe); no manual VoiceOver/TalkBack pass was possible in the cloud.

Checks on 2026-12-09 (cloud, MongoDB 8 in Docker): lint, typecheck and build pass. Playwright full suite 267 tests; the only failure was the ENV-006 Projects timeout, whose cause was then fixed (75 of 75 repeated runs pass).

## Planner data in MongoDB (006)

Planner data now belongs to the account. MongoDB holds one document per account and planner section in `planner_sections` (the section's JSON text plus a version number). The dashboard page reads the account copy on the server, the browser copy is made to match it before any planner area opens, and later changes are sent through `PUT /api/planner` with the version they were based on, so an older device can never overwrite a newer change. The planner code itself was not rewritten: it still saves to its browser copy, which is now a per-account cache. Browser data from before accounts is imported once; differing data is kept as a backup. This closes DEBT-010.

Checks on 2026-12-09 (cloud, MongoDB 8 in Docker): lint, typecheck and build pass. Playwright full suite: 173 of 174 passed on the first run; the one failure was a Settings test still expecting the old "no signed-in account" text, updated and passing on re-run. The 8 new sync tests pass.

## Real login (005)

Mizan now has real accounts. Better Auth handles email and password; it stores users, sessions and rate-limit counts in MongoDB (database `mizan` by default). The server code is in `app/_lib/auth.ts`, the API at `app/api/auth/[...all]/route.ts`, and `proxy.ts` sends visitors without a session cookie back to `/`. The dashboard page also checks the session against the database, so a fake cookie does not work. Google sign-in was left out on the owner's request and is listed in `LATER.md`.

Planner entries still live in the browser (DEBT-010) until milestone 006.

Checks on 2026-12-09 (cloud, MongoDB 8 in Docker): lint, typecheck and build pass. Playwright: 7 new login tests pass; the full suite passed 164 to 165 of 166, and every failing test (ENV-006) passed when re-run alone.

## Financial import (004)

The original `lifepulse.os.v2` data remains in the original browser context. The preview imports a JSON export only after review and confirmation, independently for Expenses and Debt. Financial identifiers are retained, currency must match, and conflicting record IDs abort the import. Existing category names are preserved when an import adds a separate category with the same name. Legacy payments retain their original direction as repayments made by the user. No authentication or database changes were needed for the preview.

Existing monthly overrides take priority over the imported salary and allowance. The original export cannot identify corresponding Sadaqah deeds and expense copies by ID. The import review lets the user skip these expenses explicitly. Each financial section records its import on the same write as the records, which prevents a rerun from adding copies or restoring deleted entries.

Lint, type checking and the production build passed. All 25 focused Playwright tests passed, including financial calculations, Sadaqah synchronization, the import, duplicate prevention, Life Areas regressions, and both restored pages at 390, 768, 1024 and 1440 pixels. The [synthetic financial screenshots](screenshots/2026-12-03-finance/) capture the desktop light and phone dark layouts.

The full suite in an isolated build reported 63 passed and 12 failed. All financial checks passed. The failures are the previously tracked Events, Habits, Tasks and Weekly Review tests under BUG-010. The isolated run supersedes the shared-workspace run, whose artifacts were affected by overlapping build and test activity.

The combined publication check passed lint, type checking, the production build and all 24 focused Expenses, Debt and Reflect Playwright tests. The latest full run passed 71 of 80 tests. Nine older Events, Habits and Tasks tests remain open under BUG-010.

## Debt restoration (004)

Debt now persists balances and their nested payment histories in `mizan.preview.debt.v1`. Balances add signed cents, and outstanding payables and receivables roll up independently. Creating, editing or deleting payments recalculates the dashboard. The progress indicator starts at zero on an unpaid receivable. Debt stays independent from the ordinary expense ledger.

Lint, type checking and the production build passed. All five focused Debt tests passed. They cover partial and complete repayment, received payments, the independent summary totals, overpayment rejection, settled history, edits, confirmed deletion, stale and malformed data preservation, both themes at four widths, and desktop and phone axe scans.

## Expenses restoration (004)

Expenses now uses the original dashboard hierarchy and date rules. Monthly income is optional and stored by month in `mizan.preview.finance.v1`. Existing category and expense records use the same identifiers and remain readable. The restored defaults are only supplied when no preview finance store exists. Monthly and category totals add integer cents. Spirituality retains ownership of opted-in Sadaqah and the ledger projects each record once under Charity. Existing manual copies remain ordinary ledger entries with their original tag and IDs.

Lint, type checking and the production build passed. All 16 focused Playwright cases passed, covering Expenses, the linked Sadaqah flow and Life Areas regressions. Expenses checks covered light and dark at 390, 768, 1024 and 1440 pixels and ran scoped axe scans at 390 and 1440 pixels. The project has no separate unit test script.

**Weekly Habits redesign (2026-12-02).** Both matrices expose native date checkboxes with green positive and pink avoidance accents. The separate creation forms offer the six requested categories. Edit can rename, recategorize, or move a habit between matrices while retaining every dated check-in. The dark desktop and light phone examples passed scoped automated accessibility scans.

Production build, lint, type checking, and all 21 focused browser checks passed, including type changes and check-in persistence after reload. The full suite still hits the known older isolated-editor failures in BUG-010. The live redesign was verified at `http://localhost:3000/dashboard`.

**Development tooling (2026-12-02).** Added GitHub Actions for the existing lint, build, type, and browser checks. Playwright retains screenshots and traces on failure. The sign-in smoke test runs axe across WCAG 2.0 and 2.1 A/AA rules. The full browser suite remains tracked under BUG-010. The host skills `react-best-practices`, `web-design-guidelines`, and `next-dev-loop` were installed for subsequent Codex turns.

Lint, production build, and type checking passed locally. The entry page passed 24 automated axe rules with zero violations. The local MongoDB MCP read returned the synthetic fixture with write tools disabled. The full Playwright run still has failures against the earlier editor interfaces. No separate unit test runner is configured.

**Avoidance Habits reference follow-up (2026-12-02).** The desktop matrix now aligns all seven weekday centers with the supplied screenshot and uses the same 714-pixel panel height in the six-row comparison. The row delete icon, streak indicator, and inline add form follow the reference. The phone matrix scrolls within its card. The comparison uses synthetic data. The earlier isolated-editor failures remain tracked in BUG-010.

The production build, lint, type checking, and all 20 focused browser checks passed.

**Plan appearance and interaction checkpoint (2026-12-02).** Today, Week planner, Calendar, Tasks, and Habits now use the original palette and locally served Manrope. This pass adds in-place forms, the Calendar day panel, Tasks quick add and filters, and weekly positive and avoidance check-ins. The same preview store remains in use, including its malformed-data and competing-write guards. Updated captures use synthetic records in fresh browser contexts.

The focused Plan, entry, and original-planner browser run passed 19 tests. The full run surfaced 35 older isolated-editor cases that still expect editors to mount on dashboard entry, tracked in BUG-010. Three focused failures in that first run were resolved before the 19-test rerun. The project configures no separate unit or integration commands. The production preview runs at `http://127.0.0.1:45129/dashboard`.

## Current

**Life Areas verification (2026-12-03).** Lint, production build, type checking and all 30 targeted Playwright cases passed on the final implementation. All four dashboards were exercised in light and dark at 1440, 1024, 768 and 390 pixels. Scoped desktop and phone axe scans passed after accessibility fixes. Synthetic captures are in the `test-results/life-areas-verified` Playwright output. The repository-wide Playwright run reported 51 passes and 12 failures in the older Events, Habits, Tasks and Weekly Review suites, tracked under BUG-010. There are no separate unit or integration commands.

Screen Time now presents today's ring, current allowance, compact settings, app meters and a seven-day chart. Existing values and historical aggregates load under the same `mizan.preview.screen-time.v1` key. Removed apps retain their logged usage. New rollovers record dated per-app usage alongside totals. Earlier days retain their saved aggregates.

Screen Time verification: lint, production build, type checking and all seven focused Playwright tests passed. Checked keyboard entry, live limit and chart updates, settings persistence, date rollover and preservation of usage after an app is removed. The layout passed at 390, 768, 1024 and 1440 pixels.

Spirituality now has the original prayer status, worship categories, Quran progress and weekly Sadaqah layout. The legacy countdown used saved practice times, and the restored version follows the same approach. The optional JAKIM zone labels the schedule, and Settings supplies the location and currency. Optional date histories and linked-expense flags extend the existing Spirituality key. Expenses includes opted-in deeds directly from Spirituality, so saving, editing or deleting a deed requires one write. There is no legacy import and existing manual finance entries remain independent.

Spirituality and Expenses verification: lint, production build, type checking, and all 12 targeted Playwright tests passed. Covered daily rollover, retained history, invalid dates, explicit ledger opt-in, edit/delete consistency, and layout at 390, 768, 1024 and 1440 pixels. Reviewed light dashboard captures. Finance tests use current navigation and retain manual expense coverage.

Fitness & Energy now displays weight, water, custom trackers and hydration consistency. Check-ins and goals use the already saved weekly workout goal. Optional `health` fields are saved inside `mizan.preview.fitness.v1` when used. Existing Fitness records load without conversion. Fitness retains recorded values when a tracker is removed.

Fitness checkpoint verification: lint, production build, type checking, and 21 targeted Playwright tests passed. The browser run included the restored Fitness dashboard and existing workout workflows, Work & Projects, shared Plan views, and sign-in accessibility. Reviewed the light Fitness captures at desktop and phone widths.

The Life Areas restoration has started with Work & Projects. Its dashboard reads existing preview projects and derives open and overdue Work tasks from the shared Plan state. The project store now accepts a blank deadline alongside existing dates. There is no import or rewrite of existing preview or legacy records.

Lint, type checking and the production build passed. All 15 targeted Playwright tests passed, including project editing, milestone persistence, invalid data preservation, shared task edits and deletion, and layouts at 390, 768, 1024 and 1440 pixels. The full Playwright run at this checkpoint reproduced BUG-010 and reached its timeout before all specs ran.

### Earlier checkpoints

**Today row correction (2026-11-30):** The user showed a second overflow in Today. Shared Plan rows now constrain their text column, wrap and clamp visible task text, and keep the delete action clear. The full description remains in the edit form. A synthetic desktop capture is `docs/progress/screenshots/2026-11-30-today-fix.png`; a browser regression covers 1498 and 390 pixel widths. Build, lint and typecheck pass; all seven focused dashboard tests reported passing, though the runner again held its server teardown open after test completion. Milestone 004 remains in progress.

**Week card refinement (2026-11-30):** The user reported that the Monday description still crossed into Tuesday and Week text looked oversized. Week cards now choose two columns from their actual content width, while phone cards remain stacked. The Week heading, controls, task text, and empty state use smaller type. Long titles and descriptions wrap and clamp within the task row; the editor retains their full values. A fresh synthetic screenshot at 1351 × 651 is `docs/progress/screenshots/2026-11-30-week-fix.png`. Build, lint, typecheck and six focused browser tests passed, including 1918, 1587, 1351, and 390 pixel widths. The runner's Next server teardown still held the command open after all six tests passed. Milestone 004 remains in progress.

**Week overflow fix (2026-11-30):** A user screenshot exposed a long task description spanning adjacent Week cards and a crowded day heading/Add control. The Week row now contains and clamps long visible text, while the edit form retains the full value. A narrower four-column desktop size now uses smaller heading/action controls, and smaller desktop widths switch to two columns. The focused six-test dashboard suite passes, including long-content bounding checks at 1587 × 703 and 390 × 844. A synthetic after screenshot is in `docs/progress/screenshots/2026-11-30/week-long-text-desktop.png`. Milestone 004 remains in progress because the wider legacy-parity and old test-suite work is still open.

**2026-11-30 visual checkpoint:** The supplied dark screenshots and the ZIP's actual `planner.js` guide the Next Week planner and Settings view. The Week view uses a four-column desktop card grid and stacked phone cards; both Add controls open tasks, and collapse arrows work. The phone now uses the original bottom-tab and All areas pattern. The dark theme uses the original obsidian glass colors, pink selection, wider sidebar and outlined icons. Settings appearance/profile/currency controls persist only to separate preview keys. Currency is not yet connected to the isolated Finance editor; no legacy or prior preview data is imported. Malformed or concurrently changed unified Plan data cannot be silently replaced. This is a correction within milestone 004, not completion of 004. Desktop and phone screenshots are in `docs/progress/screenshots/2026-11-30/` and use synthetic data. Lint, typecheck, build and the focused 5-test E2E suite pass. The broader suite remains red because older tests target isolated editors on the initial dashboard instead of navigating to them.

**Visual parity correction (active priority):** The initial Next migration regressed the product into a generic centered sign-in card and a long, stacked sample dashboard. This did not meet the required legacy design/product parity. The repair slice restores an asymmetric warm-paper entry composition, balance mark, compact sign-in desk, and a focused Today dashboard with active navigation; it removes the fake summary-card overview from the primary route. Existing isolated editors are available one at a time through navigation, retain their own storage, and do not touch `lifepulse.*`. Preview truth remains explicit: there is no production sign-in or sync. Further debt/settings work is deferred.

**Plan integration checkpoint:** The active Plan navigation now renders a unified new `mizan.preview.plan.v1` workspace for Today, Week planner, Calendar, Tasks and Habits. Tasks and events created there appear in all applicable Plan views, and both positive and avoidance habit check-ins remain available. This is a new, isolated workspace rather than a data migration: it does not inspect, merge or overwrite `lifepulse.*` or the pre-existing `mizan.preview.tasks.v1`, `mizan.preview.events.v1` and `mizan.preview.habits.v1` stores. Demo login remains explicitly local; Google and production authentication are not connected.

Finance/expenses is now an isolated `mizan.preview.finance.v1` slice: named colour categories, safe category reassignment on deletion, strict validated MYR ledger entries, month navigation, search/category filters and manual-only sadaqah copies. It preserves all `lifepulse.*` keys and never reads or synchronizes spirituality data. Its stale write check is deliberately non-atomic.

**004 — Planner feature migration** is in progress. The `/dashboard` overview remains a sample; separate local task and calendar-event editors support create, edit, date/time, confirmed deletion, and event month navigation. The isolated positive and avoidance-habit editor supports create, edit, confirmed deletion, and local-date daily check-ins. The weekly-review editor supports custom questions, local-week drafts with optional notes and 1–10 ratings, updateable completed reviews, and readable history. The isolated Work & Projects editor supports project CRUD, outcomes, due dates, tags, milestone add/check-off/removal, and confirmed deletion. The isolated Fitness editor supports routines, editable exercise templates and sets, completed-set workout history, a local weekly goal, confirmed deletion, and local-calendar dates. The isolated Spirituality editor supports timed practices and prayers with daily reset, Quran page/goal progress, dated sadaqah or good-deed entries, and confirmed deletion. Tasks use `mizan.preview.tasks.v1`; events use `mizan.preview.events.v1`; habits use `mizan.preview.habits.v1`; reviews use `mizan.preview.reviews.v1`; projects use `mizan.preview.projects.v1`; fitness uses `mizan.preview.fitness.v1`; spirituality uses `mizan.preview.spirituality.v1`. None synchronizes with legacy. All reject malformed stored data and use a stale-storage check, but that check is not an atomic concurrency guarantee. The legacy `index.html` planner and `lifepulse.*` data remain available. MongoDB and production authentication are not implemented.

## Reflect restoration (004)

The Weekly Review checkpoint was pushed and verified at `1e62783`. The review uses the existing Plan, Fitness, Expenses, and linked Sadaqah records. It retains the original 40/40/20 weights for dated tasks, positive habits, and training, normalized across available categories. Deep focus uses completed focus tasks, and workout volume uses completed sets. Spending uses ledger entries and counts stable linked Sadaqah IDs once.

The existing review storage key now supports archived templates and optional question wording on weekly drafts. Past responses stay readable after editing or removing a question. Original version 2 review exports are imported from Settings → Your data. Existing answers win on conflicts and the source export is left intact.

Settings restores the compact Appearance, Profile, Preferences, Account, and Your data cards. Theme and profile retain their existing browser keys. The greeting name appears on Today and location stays separate from the saved prayer zone. This Next.js dashboard has a local preview profile. Production sign-in and server-owned storage remain roadmap work.

Lint, TypeScript and the production build passed. All 8 Reflect Playwright tests passed. Layout checks covered 1440, 1024, 768 and 390 pixels in both themes, with axe scans and captures at 1440 and 390 pixels. The full working-tree run passed 71 of 80 tests. The nine failures were the older standalone Events, Habits and Tasks cases tracked under BUG-010. This repository has no separate unit or integration command.

## Completed

**001 — Governance and Mizan identity**: implemented, reviewed, tested, and pushed. GitHub `master` was verified at `415d61be036622f761dc359ab798fd8316970196`, which includes the implementation commit.

**002 — Next.js foundation and quality toolchain**: implemented and locally verified. The foundation uses Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, ESLint 9.39.5, and route-ready App Router conventions. `npm run lint`, `npm run typecheck`, and `npm run build` pass; the existing Playwright suite passes 9 of 9 tests when `PLAYWRIGHT_CHROME_PATH` targets the installed Chrome executable. The legacy `index.html` and `lifepulse.*` browser-storage keys are untouched.

**003 — Safe Next.js entry migration**: implemented and locally verified. The accessible React entry form validates required values and clearly states that it does not create a session or modify legacy planner data. The complete Playwright suite reports all 10 tests passing (one Next.js entry test and nine legacy tests); the execution host truncates final runner shutdown output after 30 seconds, but no test failure was reported.

## Upcoming

004 — Remaining work includes the older browser-suite coverage in BUG-010, debt and full settings parity, and an explicit migration design for standalone data. The four Life Areas and linked preview Expenses retain their existing storage keys and validate saves. Production authentication and MongoDB persistence follow planner migration.

## Repository synchronization

- Current branch: `codex/dark-plan-reference`.
- GitHub remote: `origin` points to `https://github.com/Ymb2525003/mizan.git`.
- Push status: Work & Projects (`9a1feb5`), Fitness (`a86d48c`), Spirituality and linked Expenses (`e0458fa`), and Screen Time (`07a8110`) were each pushed and verified on `origin/codex/dark-plan-reference`. Milestone 004 remains in progress.
- Verification: `npm run lint`, `npm run typecheck`, `npm run build`, and the focused 5-test Plan/Settings Playwright suite pass. The older full browser suite still has stale navigation assumptions (BUG-010). Playwright requires `PLAYWRIGHT_CHROME_PATH` to point to installed Chrome because its bundled Chromium is unavailable in this environment.
- Current 004 verification: `npm run lint`, `npm run typecheck`, and `npm run build` pass. A controlled Playwright lifecycle starts Next on a dedicated loopback port, removes `CI` so Playwright reuses that server, runs the Node Playwright CLI, and stops the exact server PID. The final 2026-11-27 JSON report recorded 43 expected, 0 unexpected, and 0 skipped results; no Node or Chrome process remained. It also confirms the six Screen Time cases. The default CI-mode server teardown is not used in this environment (ENV-004/ENV-005 resolved). Task, event, habit, review, project, fitness, spirituality, and Screen Time flows do not establish full legacy parity.

The Screen Time slice uses `mizan.preview.screen-time.v1` for named apps in five-minute increments, limits, bedtime, seven-day dated history, rollover and confirmed deletion. It rejects malformed or future-dated data, preserves legacy keys and does not synchronize legacy data. Its six focused tests passed with exit 0, and the final full JSON report recorded 43 expected results with none unexpected. Remaining legacy feature slices are finance/debt and settings. Screen time, spirituality, task, event, habit, review, project and fitness legacy synchronization and atomic cross-tab conflict handling remain unresolved before overall legacy replacement can be considered.

## Roadmap completion

3 of 8 milestones complete (37.5%).
