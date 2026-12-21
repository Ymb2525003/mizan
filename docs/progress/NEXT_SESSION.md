# Next session

**Past-week questions (2026-12-21, BUG-058):** on a past week, question changes go into that week's draft only (`shownDraft()` copies every shown answer first). Questions added on a past week are stored with `archived: true` because draft keys must exist in `questions`. `skipped` means no draft key at all (`Object.hasOwn`), not an empty draft.

**Balance card removed (2026-12-21):** PR #38 was reverted at the owner’s request (too confusing); `balance.ts`, `debtMoneyInMonth`, `DEBT_CHANGED` and `isBalanceStart` are gone. Old data may still hold `balanceStart`; `readFinance` ignores unknown fields, so it is harmless. The note below is history only.

**Balance card (2026-12-21, GAP-004, removed):** money maths for Balance is in `app/dashboard/_lib/balance.ts` (cents; unit tested). `balanceStart.counted` is the money already logged on the set day when it was saved; keep subtracting it, or same-day entries count twice. Income of the month the balance was set in is not added (the typed number already includes it). Any page that saves debts must dispatch `DEBT_CHANGED` (views stay mounted, so `storage` events from the same tab never arrive). Tests find the card by `getByRole('button', { name: /^Balance/ })`; the Debt page has its own “You owe” cards.

**Weekly review (2026-12-21, BUG-056):** every week is editable. A past week with no draft and no saved review is “skipped”: it shows the active questions, and the first answer stores all of them in `drafts[week]` (otherwise the other questions would disappear, because past weeks list only their own answers). Question add/edit/remove is still current-week only.

**Long titles (2026-12-16, BUG-055):** row titles (`.plan-row-main span`) must not be clamped; only notes (`small`) are. Calendar month chips are one line on purpose. Atlas is the free cluster (M0, 512 MB in total), confirmed by the owner.

**Expenses ledger (2026-12-15, BUG-054):** on phones (max-width 700px) the ledger rows are CSS grids, not table rows, so the markup carries explicit `role` attributes; keep them if you change the table. Same-day order is the position in `saved.expenses` (newest appended last), so do not re-sort that array when saving.

**Screen time deletes (2026-12-15, BUG-049/050):** on Today, `shownApps` also lists `removedApps` that still have minutes (marked “No longer tracked”); `adjustApp` edits them in `removedApps` and drops them at 0. On earlier days the × clears minutes, or opens the delete dialog when the app has 0 minutes that day. The delete dialog has two buttons only when the app has minutes today. iOS date/time field fix (BUG-051) is inside `@supports (-webkit-touch-callout: none)`; check it on a real iPhone.

**Screen time typed minutes (2026-12-15, BUG-048):** the minutes are an `<input type="number">` keyed by day, app and value, so it resets after every change; tests find it by label (`<app> minutes today` / `<app> minutes on <day>`), not by the text `0m`.

**Screen time past days (2026-12-15, BUG-046):** an earlier day is edited with `changePastMinutes` (it keeps `totals[day]` equal to the sum of `appHistory[day]`, which `readScreenTime` checks). Days that only have a total show it as an “Other” app.

**Milestone 011 is Complete** (PRs #28, #30; checked live 2026-12-15). The checklist is on when `max(list.start ?? tour, list.shown)` is later than `max(hidden, closed)`; a tick is a time in `list.done`. Test accounts from `tests/fixtures.js` have `{"tour":1}`, so the checklist shows on their Today: name progress bars (`getByRole('progressbar', { name: … })`). `Food` is a default expense category, so a test cannot add it again.

**Updates (2026-12-15):** CI uses Node.js 26 like the live site. Dependabot ignores TypeScript 7 and ESLint 10 (see CHANGELOG); to try them again later, comment `@dependabot unignore typescript` or `@dependabot unignore eslint` on a Dependabot pull request, or open the PR by hand, once `typescript-eslint` and `eslint-config-next` support them.

**Planner screen split (2026-12-15):** each Plan screen has its own file (`app/dashboard/_components/plan-today.tsx`, `plan-week.tsx`, `plan-calendar.tsx`, `plan-tasks.tsx`, `plan-habits.tsx`); shared helpers come in through `tools` (type `PlanTools` in `plan-types.ts`). Keep state in `plan-workspace.tsx` so views keep their place when you switch. The review's four pull requests are done; next larger file is `finance-editor.tsx`.

**Phone sign-in (2026-12-15):** at 760 px and below the sign-in story is a short banner so the form is on the first screen; `tests/next-entry.spec.js` checks 390×844, 375×667 and 360×640. Watch: two planner tests (`next-dashboard` Plan controls, `next-spirituality` Sadaqah) can fail under heavy local load with 4 workers. 

**Storage safety (2026-12-15):** an account holds at most `MAX_ACCOUNT_LENGTH` (5 million characters) in all, and `/sign-up/email` allows 5 an hour per network. Browser tests turn rate limits off, so the sign-up rule is tested only in `npm run test:integration` (needs `MONGODB_URI`). Next: the phone sign-in form, then splitting `plan-workspace.tsx`.

**Clean-up (2026-12-15):** the project now has a README; licence is all rights reserved (`UNLICENSED`). Put new screenshots in pull requests, not the repository. Done since, one pull request each: (1) storage safety: a 5 MB total per account (store each section's size when saved; sections saved earlier get theirs worked out in the same query) and at most 5 sign-ups an hour per network; the owner adds an Atlas storage alert at 80% if the plan offers it; (2) sign-in form visible on phones without scrolling (the email field starts at about 904 px on a 390×844 phone); (3) split `plan-workspace.tsx` into one file per view. The owner confirmed the free Atlas cluster (M0) on 2026-12-16.

**Code quality (2026-12-15):** run `npm run format` before committing (CI runs `format:check`) and `npm run test:unit` for the fast logic tests in `tests/unit` (Playwright ignores that folder); `tests/unit/sync.test.ts` shows how to test code that uses localStorage and fetch. Dependabot opens update pull requests: merge them only when CI passes. The original standalone planner was removed from the repository (it is still in Git history before the clean-up pull request); the Import legacy buttons are covered by their own tests. Put new pure logic in `app/dashboard/_lib` and give it a unit test. Next refactor, when those screens are next changed: split `finance-editor.tsx` into one component per view (`plan-workspace.tsx` is done). The live site's functions must stay in Singapore (`sin1`, next to Atlas); check with the `x-vercel-id` header.

**Milestone 010 (repeating tasks) is In review** on branch `claude/repeating-tasks`. Mark it Complete (10 of 10) when CI passes, its PR is merged and the owner has tried it on the live site. Repeat rules live on the task (`repeat` in `app/dashboard/_lib/plan.ts`); any new place that lists tasks must use `tasksOnDay` or `repeatingBetween`, not `plan.tasks` directly, or repeating tasks show only on their first day.

**Post-launch QA (2026-12-10):** BUG-044 is fixed and live (PR #16); sign-in speed was fixed by the Singapore region (2026-12-15). Long titles were checked and fixed (BUG-055). One full suite run had 2 failures that were not kept; watch for repeats.

**Launch stabilization (2026-12-10) is merged (PR #13) and verified on the live site**: all live-test bugs fixed (BUG-038 to BUG-043, SEC-002, GAP-002, ENV-009/010); see LIVE-TEST-2026-12-10.md section 6. All 9 milestones are Complete. Still open: the owner's choice of Vercel function region (speed); reset emails land in Spam (consider a sending service with its own domain). Rule: always get the database through `getDb()` each time; never keep a `Db` or `MongoClient` in a module variable.

**Milestone 009 (password reset by email) is In review** on branch `claude/milestone-009-password-reset`; mark it Complete when its PR is merged and the live reset email check in DEPLOY.md Part 4 passes. Emails go through `app/_lib/mail.ts`; tests read them from the `mail_outbox` collection.

**Milestone 008 (deploy on Vercel) is Complete** (live at https://mizan-two-gamma.vercel.app). Older note: Milestones 001 to 007 are Complete. The owner follows `docs/DEPLOY.md` in a browser (no local machine). When the live checks in DEPLOY.md Part 4 pass, record the live address (not the secrets) in PROGRESS.md and mark 008 Complete (8 of 8). If something fails, ask for the Vercel build or runtime log lines and use the troubleshooting table. Login works only on the address in `BETTER_AUTH_URL`, not on preview deployment addresses.

Pre-release review done (SEC-001 and BUG-036 fixed). Before inviting many people, the owner should decide on GAP-001 (password reset by email) and GAP-002 (change password, delete account); both are in LATER.md.

Earlier note: Milestones 005 (login) and 006 (data per account) are Complete. Keep `tests/next-responsive.spec.js` passing when changing layout: it checks 320, 844×390, 768 and 1024 widths, 44px tap targets on touch phones and focus above the phone tab bar.

How 006 works: the planner still reads and writes its browser copy (localStorage), and `app/dashboard/_components/planner-sync.tsx` with `app/dashboard/_lib/sync.ts` keeps that copy in step with MongoDB (`app/_lib/planner-store.ts`, `app/api/planner/route.ts`). New planner sections must be added to `PLANNER_KEYS` in `app/_lib/planner-keys.ts` or they stay in the browser only. Each signed-in test gets its own new account through `tests/fixtures.js`; when running one spec file, also pass `tests/auth.setup.js`.

To run it locally you need `.env.local` (copy `.env.example`): `MONGODB_URI`, `BETTER_AUTH_SECRET` (32+ random characters), `BETTER_AUTH_URL=http://127.0.0.1:35561`. Tests read `MONGODB_URI` from `.env.local` too and use the separate `mizan_test` database.

**Milestone 004 is complete (PR #4 merged, 2026-12-04).** The front end is frozen. Next: milestone 005 (real login), then 006 (MongoDB Atlas per-user storage), then data import, then 008 (deploy on Vercel). Always run `npm.cmd run build` before `npm.cmd test`: Playwright serves the last production build.

**Front-end final (feat/frontend-final):** front end frozen after this PR. Full Playwright run 151 passed, 0 failed, incl. tests/next-sweep.spec.js (13 areas x desktop/phone x light/dark). Scorecard: docs/work/scorecard.md. Next: backend (milestones 005 auth, 006 database).

**Front-end polish (from FRONTEND-FIX-PLAN.md):** done - top 5 fixes, the smaller polish list and the nine BUG-010 tests (full Playwright run 83 passed, 0 failed).

The preview now offers **Import legacy expenses** and **Import legacy debt** at the bottom of the relevant dashboards. In the original planner, open Settings and select **Copy data as JSON**. Use the same currency in both planners, paste the export, review the totals, skip Sadaqah expenses already logged in the preview, and confirm each section separately. The original export and other planner records remain available. There can be one successful legacy import per section in a browser profile.

Continue milestone 004 with the nine older Events, Habits and Tasks tests in BUG-010. The Reflect restoration and financial import checkpoints are included in the consolidated project. Production authentication and per-user database storage follow in 005 and 006.

The Mizan CI workflow runs lint, production build, type checking, and Playwright. Check the `playwright-failures` artifact for screenshots and traces while addressing BUG-010. Run the sign-in accessibility check locally with `npm test -- tests/next-accessibility.spec.js` after `npm run build`.

The optional local `mizan-mongodb` Codex MCP server uses the `preconfigured` connection to the development container `mizan-mongodb-dev` on loopback port 37017. Start it with `docker start mizan-mongodb-dev` if needed. A live read verified the synthetic `mizan_dev.setup_checks` fixture with database write tools disabled. The application's authentication and MongoDB persistence remain scoped to milestones 005 and 006.

## Reflect checkpoint handoff

Check Weekly Review and Settings on the Next.js dashboard. To bring over original review answers, choose **Copy data as JSON** in the original planner, then open **Settings → Your data → Import legacy weekly review** in the preview and paste the export. The import will keep newer preview answers and preserve the legacy source. Track remaining suite regressions under BUG-010. Production authentication and cross-device ownership remain planned in 005 and 006.

## Continue after the Plan reference checkpoint

The four Life Areas dashboards have been restored from the original implementation and supplied references. The shared theme, layout and accessibility checks are in `tests/next-life-areas.spec.js`. Screen Time keeps removed apps' usage in history and retains existing daily totals. The Work panel and Tasks share Plan records. Fitness adds optional health fields, and Spirituality projects opted-in monetary deeds into Expenses. The broader milestone remains open for BUG-010, debt and full settings parity, and the standalone data import design.

Use the [synthetic desktop and phone captures](screenshots/2026-12-02/README.md) when reviewing changes to the five Plan views. The earlier isolated-editor browser tests still need navigation or updated coverage under BUG-010. The supplied screenshots are local references. The light Today screenshot is `plan-08-today-light.png`. Client data stores remain separate.

Use the dedicated avoidance Habits captures to review the dark reference alignment. Keep weekday columns evenly spaced on desktop and the table horizontally scrollable within the card on phones.

The weekly redesign uses native date checkboxes. Upcoming dates in the displayed week can be checked and stay visually muted when unchecked. Week completion and current streak are measured through today. When editing a habit's type, preserve its dated check-ins as it moves to the other table.

## Plan-only design and interaction brief

Work in the existing Mizan project at `C:\Users\HP\OneDrive\المستندات\ChatGPT\planning system`. Focus this pass on Today, Week planner, Calendar, Tasks, and Habits. Keep other menu sections and backend work out of scope.

Before editing, read `AGENTS.md` and every file in `docs/progress/`. Inspect Git status and the running app. Preserve existing files, uncommitted work, and all legacy and Next.js browser data. Keep their stores separate and use isolated browser data for testing.

Compare the current Plan UI, buttons, and interactions with `LifePulse-source.zip`, the original `index.html` and `planner.js`, `Mizan-artifact.html`, and the screenshots in `docs/reference/legacy-screenshots/`. Use the following screenshots as the dark design target, including their spacing, typography, card layout, and control states:

| View | Screenshot references |
| --- | --- |
| Today | [Empty state](../reference/legacy-screenshots/plan-01-today-empty.png), [Add task dialog](../reference/legacy-screenshots/plan-02-today-add-task.png), [Task row](../reference/legacy-screenshots/plan-03-today-with-task.png) |
| Week planner | [Weekly grid](../reference/legacy-screenshots/plan-04-week-planner.png) |
| Calendar | [Month grid and selected-date panel](../reference/legacy-screenshots/plan-05-calendar.png) |
| Tasks | [Filters, quick add, and grouped list](../reference/legacy-screenshots/plan-06-tasks.png) |
| Habits | [Positive habits](../reference/legacy-screenshots/02-habits.png), [Avoidance habits](../reference/legacy-screenshots/plan-07-habits-to-avoid.png), [Additional avoidance reference](../reference/legacy-screenshots/03-habits-to-avoid.png) |

List the specific UI and button differences before changing the app. Fix them in a focused sequence. Check long text, spacing, typography, responsive layouts, and every visible Plan control. Test the five views together at desktop and mobile widths, including creating, editing, completing, and deleting tasks and events, plus positive and avoidance habit check-ins.

Run applicable checks, capture updated screenshots, and show a working local preview. Update the progress records, commit with a Conventional Commit, push to the configured GitHub branch, and verify the push. Report the fixes, remaining work, and how to open the preview.

## Existing checkpoint notes

1. Read `AGENTS.md` and all `docs/progress/` records; inspect Git status and `origin/codex/dark-plan-reference`.
2. Review the 2026-11-30 dark Week/Settings checkpoint and four committed screenshots against the supplied screenshots and ZIP. Desktop and phone were inspected; remaining Plan details, demo profile, and preview-only currency behavior still need work.
   The user's later Week overflow screenshot is addressed by BUG-012; inspect `2026-11-30-week-fix.png` and keep the six-test responsive regression coverage when changing card typography or row layout.
   The Today description overflow is addressed by BUG-013; inspect `2026-11-30-today-fix.png` and preserve long-text row coverage at desktop and phone widths.
3. Keep `lifepulse.*`, older isolated preview stores, and the new `mizan.preview.plan.v1`, `mizan.preview.theme.v1`, and `mizan.preview.settings.v1` keys separate. No data migration or synchronization has been approved.
4. Update older isolated-editor E2E tests to navigate into their section before asserting on forms or alerts (BUG-010). Run the complete suite using a verified server; the local port issue ENV-003 recurred on 2026-11-29.
5. Continue milestone 004 visual and behavior parity before debt or full settings migration. Authentication and MongoDB follow a verified planner migration. Do not mark 004 complete until review, all applicable checks, docs, commit, push, and remote verification succeed.
