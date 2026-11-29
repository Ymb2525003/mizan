# Progress

## Current

**Visual parity correction (active priority):** The initial Next migration regressed the product into a generic centered sign-in card and a long, stacked sample dashboard. This did not meet the required legacy design/product parity. The repair slice restores an asymmetric warm-paper entry composition, balance mark, compact sign-in desk, and a focused Today dashboard with active navigation; it removes the fake summary-card overview from the primary route. Existing isolated editors are available one at a time through navigation, retain their own storage, and do not touch `lifepulse.*`. Preview truth remains explicit: there is no production sign-in or sync. Further debt/settings work is deferred.

**Plan integration checkpoint:** The active Plan navigation now renders a unified new `mizan.preview.plan.v1` workspace for Today, Week planner, Calendar, Tasks and Habits. Tasks and events created there appear in all applicable Plan views, and both positive and avoidance habit check-ins remain available. This is a new, isolated workspace rather than a data migration: it does not inspect, merge or overwrite `lifepulse.*` or the pre-existing `mizan.preview.tasks.v1`, `mizan.preview.events.v1` and `mizan.preview.habits.v1` stores. Demo login remains explicitly local; Google and production authentication are not connected.

Finance/expenses is now an isolated `mizan.preview.finance.v1` slice: named colour categories, safe category reassignment on deletion, strict validated MYR ledger entries, month navigation, search/category filters and manual-only sadaqah copies. It preserves all `lifepulse.*` keys and never reads or synchronizes spirituality data. Its stale write check is deliberately non-atomic.

**004 — Planner feature migration** is in progress. The `/dashboard` overview remains a sample; separate local task and calendar-event editors support create, edit, date/time, confirmed deletion, and event month navigation. The isolated positive and avoidance-habit editor supports create, edit, confirmed deletion, and local-date daily check-ins. The weekly-review editor supports custom questions, local-week drafts with optional notes and 1–10 ratings, updateable completed reviews, and readable history. The isolated Work & Projects editor supports project CRUD, outcomes, due dates, tags, milestone add/check-off/removal, and confirmed deletion. The isolated Fitness editor supports routines, editable exercise templates and sets, completed-set workout history, a local weekly goal, confirmed deletion, and local-calendar dates. The isolated Spirituality editor supports timed practices and prayers with daily reset, Quran page/goal progress, dated sadaqah or good-deed entries, and confirmed deletion. Tasks use `mizan.preview.tasks.v1`; events use `mizan.preview.events.v1`; habits use `mizan.preview.habits.v1`; reviews use `mizan.preview.reviews.v1`; projects use `mizan.preview.projects.v1`; fitness uses `mizan.preview.fitness.v1`; spirituality uses `mizan.preview.spirituality.v1`. None synchronizes with legacy. All reject malformed stored data and use a stale-storage check, but that check is not an atomic concurrency guarantee. The legacy `index.html` planner and `lifepulse.*` data remain available. MongoDB and production authentication are not implemented.

## Completed

**001 — Governance and Mizan identity**: implemented, reviewed, tested, and pushed. GitHub `master` was verified at `415d61be036622f761dc359ab798fd8316970196`, which includes the implementation commit.

**002 — Next.js foundation and quality toolchain**: implemented and locally verified. The foundation uses Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, ESLint 9.39.5, and route-ready App Router conventions. `npm run lint`, `npm run typecheck`, and `npm run build` pass; the existing Playwright suite passes 9 of 9 tests when `PLAYWRIGHT_CHROME_PATH` targets the installed Chrome executable. The legacy `index.html` and `lifepulse.*` browser-storage keys are untouched.

**003 — Safe Next.js entry migration**: implemented and locally verified. The accessible React entry form validates required values and clearly states that it does not create a session or modify legacy planner data. The complete Playwright suite reports all 10 tests passing (one Next.js entry test and nine legacy tests); the execution host truncates final runner shutdown output after 30 seconds, but no test failure was reported.

## Upcoming

004 — Migrate the remaining legacy areas in behavior-preserving, isolated slices: (1) screen time (daily totals and limits), (2) finance/expenses (categories, ledger, monthly navigation), (3) debt (records, payments, balances), and (4) settings (profile, theme, currency, export/import). Spirituality is isolated and intentionally does not add sadaqah entries to the finance ledger until that ledger exists as a validated migration slice. Each slice must validate its own storage, preserve `lifepulse.*`, use confirmed deletion where legacy does, and add functional, reload, responsive and legacy-preservation tests. Do not introduce synchronization until the migration and atomic-conflict design is approved. Production authentication and MongoDB persistence follow planner migration.

## Repository synchronization

- Current branch: `master`.
- GitHub remote: `origin` points to `https://github.com/Ymb2525003/mizan.git`.
- Push status: milestones 001–003 are pushed and verified on `origin/master` at `034cb23e465b34838f5d66748b8a5f5d6efde335`.
- Verification: `npm run lint`, `npm run typecheck`, `npm run build`, and the complete 10-test Playwright suite report all tests passing. The legacy suite requires `PLAYWRIGHT_CHROME_PATH` to point to installed Chrome because Playwright's bundled Chromium is unavailable in this environment.
- Current 004 verification: `npm run lint`, `npm run typecheck`, and `npm run build` pass. A controlled Playwright lifecycle starts Next on a dedicated loopback port, removes `CI` so Playwright reuses that server, runs the Node Playwright CLI, and stops the exact server PID. The final 2026-11-27 JSON report recorded 43 expected, 0 unexpected, and 0 skipped results; no Node or Chrome process remained. It also confirms the six Screen Time cases. The default CI-mode server teardown is not used in this environment (ENV-004/ENV-005 resolved). Task, event, habit, review, project, fitness, spirituality, and Screen Time flows do not establish full legacy parity.

The Screen Time slice uses `mizan.preview.screen-time.v1` for named apps in five-minute increments, limits, bedtime, seven-day dated history, rollover and confirmed deletion. It rejects malformed or future-dated data, preserves legacy keys and does not synchronize legacy data. Its six focused tests passed with exit 0, and the final full JSON report recorded 43 expected results with none unexpected. Remaining legacy feature slices are finance/debt and settings. Screen time, spirituality, task, event, habit, review, project and fitness legacy synchronization and atomic cross-tab conflict handling remain unresolved before overall legacy replacement can be considered.

## Roadmap completion

3 of 8 milestones complete (37.5%).
