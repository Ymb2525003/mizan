# Changelog

## Unreleased

### Weekly review: change questions on a past week (2026-12-21, BUG-058)
- On a past week you can now **Add question**, **Edit** and **Remove** questions, as on this week.
- A change on a past week applies to that week only. This week and your other weeks keep their questions.
- Removing a question from a past week deletes its rating and note for that week; the week's rating updates.

### Expenses: Balance card removed (2026-12-21, GAP-004)
- The Balance card was confusing, so it is gone. Expenses shows **Left from income** as before. Debts no longer change anything on Expenses.

### Expenses: bank-style Balance card (2026-12-21, GAP-004, since removed)
- Expenses has a new **Balance** card next to **Left from income** (which is unchanged). It works like a bank account: money you borrow or get paid back is added; money you lend or pay back is taken away, as well as what you spend.
- Tap Balance → **Set my balance**: type what your bank shows today. From then on Balance carries from month to month (each month starts where the last one ended and adds its income). Set it again any time it doesn't match your bank; **Stop carrying over** goes back to this month only.
- The line under Balance says how much of it you still owe, and how much is owed to you.
- Until you set it, Balance shows this month only: what's left from income plus this month's debts.

### Weekly review: fill in a skipped week (2026-12-21, BUG-056)
- A week you skipped can still be opened and filled in later: rate, add notes and complete it.
- Last week is always listed under **Past reviews**, marked “Skipped” until you fill it in.
- Earlier reviews can be changed too, then saved with **Update review**.

### Long titles shown in full (2026-12-16, BUG-055)
- Long task and event titles are no longer cut after two lines with “…” on Today, Week, Tasks, Work & projects and the Calendar day list; the whole title wraps. Notes under a task still show two lines.
- A long habit name no longer makes the Habits “Longest streak” card very tall.

### Habits: same delete button for habits to avoid (2026-12-16)
- Habits to avoid now use the same bin icon and spacing as positive habits (they had a different ⌫-style icon, with no gap next to Edit). Owner request; no change to how it works.

### Expenses: edit on a phone, newest first (2026-12-15, BUG-054)
- On a phone, each expense shows its amount and **Edit** and Delete buttons on screen. No more swiping the table sideways.
- On the same day, the expense you logged last is at the top. Older days are still below newer days.

### Screen time and Expenses fixes (2026-12-15, BUG-049 to BUG-053)
- Deleting an app that has minutes today now asks whether to keep or clear today’s minutes. Kept minutes stay listed on Today, so they can still be changed or cleared (before, they were stuck in today’s total).
- On an earlier day, every app now has ×: it clears that day’s minutes, or, when the app has none that day, stops tracking it (as on Today).
- iPhone: the Expenses **Date** and Screen time **Phone off at** fields no longer stick out of their cards.
- Screen time: “Back to today” sits on its own full row under the day arrows; the chart’s minutes label stays readable on the limit line; the bedtime note is left-aligned.

### Screen time: type the minutes (2026-12-15, BUG-048)
- The minutes next to each app can now be typed (tap the number), today and on earlier days, instead of tapping ± five minutes at a time.
- On an earlier day, × clears an app's minutes for that day only. Today and other days are not changed.

### Getting-started checklist (2026-12-15, milestone 011 part B)
- Today shows **Get started with Mizan**: five small first steps (add a task, check in a habit, log an expense, make a task repeat, try dark mode). Each ticks itself when you really do it; **Show me** opens the right place. Dark mode already on counts as done.
- **Hide** removes it on every device; Settings → Getting started → **Show getting-started checklist** brings it back with its ticks.
- When all five are done, a “You’re all set!” card appears; **Close** removes it.
- Accounts that already had data get the checklist only after they take the welcome tour.
- Fix: an account whose tasks were only in the newer planner section was shown the full welcome instead of the NEW bar (BUG-047).

### Screen time: fill in a missed day (2026-12-15, BUG-046)
- In Screen time you can now go back to an earlier day and log its minutes: use ‹ › next to the day in **Social apps**, or tap a bar in **Last 7 days**. **Back to today** returns. Today’s ring and limit are not changed.

### Welcome cards (2026-12-15, milestone 011 part A)
- A new account sees five short welcome cards the first time it opens the planner: what Mizan is, planning, habits, life areas and saving to the account. Skip, Back and Next on every card; swipe on a phone, ← → keys and Esc on a computer. The cards end on Today and are not shown again, on any device.
- Accounts that already had tasks, events, habits or money entries get a small NEW bar on Today instead: **Show me** opens the cards, **×** hides the bar for good.
- Settings has a new **Getting started** card with **Replay welcome**.
- The welcome is downloaded only when it is shown, so the planner opens as fast as before; the sign-in page is unchanged.

### Updates (2026-12-15)
- Library updates: Next.js 16.5 and five other small updates (#19), `@vercel/functions` 4 (#22, needs Node.js 22 or newer; the live site uses 26). Both checked on the live site.
- CI now runs on Node.js 26, the same version as the live site (it was 22).
- TypeScript 7 and ESLint 10 are on hold: `typescript-eslint` does not support TypeScript 7 yet, and Next.js's lint add-ons support ESLint up to 9. Dependabot was told to ignore those major versions (#20, #21).

### Planner screen split (2026-12-15)
- The Plan screens are now one file each (`plan-today`, `plan-week`, `plan-calendar`, `plan-tasks`, `plan-habits`), with the task row (`plan-row`), the dialogs (`plan-editor`) and shared types (`plan-types`) in their own files. `plan-workspace.tsx` went from 1,556 to 564 lines and keeps the state, saving and the command search.
- No change to how the app works: the moved code is the same apart from spacing, and every browser test passes.

### Phone sign-in (2026-12-15)
- On phones the sign-in form starts on the first screen: the picture at the top is now a short banner (brand, headline, a small scale). Before, the email box started about 900 px down, below the first screen on every phone.
- Desktop and tablet are unchanged.

### Storage safety (2026-12-15)
- Each account holds at most about 5 MB (5 million characters) in all. A change that would go over is kept in the browser and the planner says "Your account is full"; deleting old entries frees space and the change is saved within a minute. Making something smaller or clearing it is always allowed.
- At most 5 new accounts an hour from one network (failed attempts count). A 6th attempt gets "too many requests" (429), as expected.
- Each saved section now stores its size, so the total is one quick database query; sections saved earlier are measured in the same query.
- New `npm run test:integration` (3 tests against a real MongoDB), also in CI.

### Project clean-up (2026-12-15)
- New README: what Mizan is, a screenshot, how to run it and the checks.
- The project is named `mizan` (it was `planning-system`) and has a description. Licence: all rights reserved (`UNLICENSED`, no LICENSE file), the owner's choice; it can be opened up later.
- `CODEX.md` merged into `AGENTS.md`.
- New screenshots go in pull requests, not the repository (rule in `AGENTS.md`). Existing screenshots stay, because the progress records link to them.
- The original standalone planner (`legacy/`) and its 9 tests were removed. It was never part of the live site; it stays in Git history. The Import legacy buttons keep their own tests.

### Code quality (2026-12-15)
- 13 unit tests for account sync: import, another account's data, backups, unsent changes, lost answers (BUG-038), sign-out (BUG-043), conflicts and errors. 36 unit tests in all.
- Dependabot proposes library and CI action updates.
- The original standalone planner moved to `legacy/`.
- Code formatted with Prettier; CI now checks formatting.
- New fast unit tests (`npm run test:unit`, about a second) for dates, repeating tasks, quick add, streaks, money and debts.
- Quick add, habit streaks and small planner parts moved into their own files. No change to how the app works.

### Speed (2026-12-15)
- The owner moved the Vercel function region from Washington, D.C. (iad1) to Singapore (sin1), next to the database: sign-in to dashboard 4.4 s to 1.0 s.

### Repeating tasks (milestone 010, 2026-12-14)
- New: a task can repeat every day, every weekday (Mon–Fri) or every week, with an optional end date. It is saved once and shows on every day it repeats, with a small repeat mark.
- New: each day of a repeating task is ticked on its own.
- New: editing or deleting a repeating task asks whether to change only that day or all of them.

### Sign-in page label (2026-12-10)
- Fix: the vertical "LIFE, IN ORDER" label on the sign-in page is no longer cut off (BUG-044).

### Launch stabilization (2026-12-10)
- Fix: a change no longer disappears when the page is reloaded while it is being saved (BUG-038).
- New: Settings → Account → **Change password** and **Delete account** (GAP-002). Deleting needs the password and removes the account and all its planner data.
- Fix: a reset request takes about as long whether or not the email has an account (BUG-039).
- Fix: form mistakes move the cursor to the first field to fix (BUG-040).
- Fix: expense category cards keep name and buttons on one line at every width (BUG-041).
- Fix: phones held sideways use the phone tab bar (BUG-042).
- Fix: after sign-out, a tab left open can no longer pass old data to the next account in that browser (BUG-043).
- New: Mizan-styled "page not found" page.
- Tests: `next-account.spec.js`, `next-launch.spec.js`, new sync and sign-in tests; two unreliable tests fixed (ENV-009, ENV-010).

### Live test report (2026-12-10)
- Full live-site test recorded in `docs/progress/LIVE-TEST-2026-12-10.md`; milestone 008 marked Complete.

### Fix: "This page couldn't load" on the live site (BUG-037)
- Signed-in pages no longer break for good after one failed database connection. Mizan now replaces the broken connection, so the next page load works.
- If the database cannot be reached for a moment, you see a friendly "We couldn't load this page. Your saved plans are safe." page with a **Try again** button, instead of a bare error.
- Database connections are closed properly when Vercel pauses the site (`attachDatabasePool`).
- New test `tests/next-db-recovery.spec.js`.

### Forgot password - milestone 009
- "Forgot password?" now emails a link to choose a new password. The link works once, for 1 hour.
- After a new password is saved, every device is signed out.
- The owner sets up a Gmail App password once (DEPLOY.md Part 2b).

### Put Mizan online - milestone 008 (in progress)
- New step-by-step guide `docs/DEPLOY.md`: free MongoDB Atlas database, Vercel project, the three settings, checks on the live site, fixes for common problems, release checklist.
- Milestone 007 marked Complete (PR #8 merged).
- Security: the MongoDB database driver is updated to 7.10.0, which fixes a published critical flaw. GitHub checks now stop on any known serious security hole.
- The sign-in page now correctly says your planner is saved to your account (it still said "this browser only").
- Settings: "Reset preview data" is now "Erase all my data".
- "Forgot password?" now says honestly that a forgotten password cannot be recovered yet.

### Accessibility and phones/tablets - milestone 007
- Checked every area and the sign-in page at small phone (320), phone (390), phone sideways (844×390), tablet (768 and 1024) and desktop sizes: no sideways scrolling and no automatic accessibility (axe, WCAG 2.2 AA) problems.
- Buttons and fields are at least 44px tall on touch screens, so they are easier to tap.
- On phones, the item you move to with the keyboard is no longer hidden behind the bottom menu bar.
- The Settings "Import legacy weekly review" toggle is bigger and shows a focus ring.
- Fixed the cause of the random Projects and Screen Time test timeouts (ENV-006).
- Tests: 94 new checks in `tests/next-responsive.spec.js`.

### Planner data saved to your account - milestone 006
- All planner areas (Plan, Work, Fitness, Spirituality, Screen Time, Expenses, Debt, Weekly review, Settings and theme) are saved to the signed-in account in MongoDB, so the same data opens on every device.
- The first time you open your account in a browser that already has planner data, that data is moved into your account. If the account already had different data, the account copy is shown and the browser copy is kept as a backup you can download.
- Changes are sent within about 1.5 seconds. Offline changes stay in the browser and are sent on the next visit. A newer change from another device is never overwritten; you are asked to reload instead.
- Sign out removes the planner copy from the browser once it is saved; another account in the same browser starts with its own data.
- Settings text now says data is saved to your account.
- Tests: 8 new account-sync tests; every signed-in test gets its own new account.

### Real login - milestone 005
- Real accounts with email and password (Better Auth). Accounts and sessions are stored in MongoDB.
- Sign-in page: Create an account mode (name, email, password of 8+ characters), clear error messages, Remember me works, buttons show progress.
- Removed the demo login, the "Open planner preview" link and the Google button (Google login moved to LATER.md).
- `/dashboard` needs a signed-in account; signed-out visitors go back to sign-in. Signed-in visitors to `/` go straight to the planner.
- Sidebar and phone All areas sheet show your name and email with a Sign out button.
- Sign-in attempts are rate limited (counts kept in MongoDB); requests from other sites are refused.
- New `.env.example`; CI starts a MongoDB service; tests sign in a shared test account once (`tests/auth.setup.js`) and use the `mizan_test` database.

### Front-end full fix (PR #4) - milestone 004 complete
- Sign-in: 3D balance scale with floating app cards; follows the saved theme (light by default), not the device setting.
- Settings: Download backup and Restore from backup (confirm first; only Mizan keys restored).
- Phone search in the All areas sheet; phone text at least 12px; 44px delete targets on touch screens.
- Fitness on the shared button look with a delete dialog; trash icons on Expenses and Debt.
- One focus outline colour; one muted-text colour per theme; 30 unused CSS classes and the old green global button removed.
- Full Playwright suite: 159 passed on a fresh build.

### Front-end final
- Review-skill fixes: security headers (no framing, nosniff, referrer policy), sign-in form posts instead of GET, Forgot password shows its own note, sign-in focus ring restored, email spellcheck off, theme colour for phones, no tap delay, 30 unused style rules removed.
- Every form uses the shared inline error (no browser bubble); the message names the field, focus moves to it and it gets aria-invalid.
- Tasks and Screen time explain themselves when empty ("Add first task", "Track your first app"); Tasks filters stay hidden until the first task.
- Settings no longer has a hydration error (fixed currency list incl. SLE and SLL).
- Every dialog is a native modal: named, focus kept inside (Tab wraps), Escape closes, focus returns to the opener; the phone All areas sheet too.
- Habits and Expenses tables at 390px scroll in their own box with a "Swipe sideways" hint.
- Unknown ?view= opens the nearest area (screen -> Screen time) or Today, and the address is replaced.
- Added a tab icon (no more favicon 404); fixed phone tab bar and calendar contrast; command button names match their visible text.
- Removed unused task-editor, calendar-editor and habit-editor; added a sweep test of all 13 areas x desktop/phone x light/dark (axe, console, overflow).
- Today, Work tasks, Spirituality practices and the Expenses ledger say what they are for when empty and offer a first action.
- Calendar has a Month / Week switch; one lucide icon style across the app (worship emoji kept).
- Sign-in page follows the device dark setting; the Show password button is a full tap target (Lighthouse accessibility 100).
- Name and title fields have length limits; a routine with no exercise marks and focuses the exercise field.
- Removed unused habit-preview, planner-agenda and preview-data.
- Weekly review has an always-visible Past reviews list (week, completed or draft, rating, Open); a new week starts every Monday.

### Front-end polish

- Tasks quick-add shows an inline error under the box instead of the browser bubble.
- Removed the diagonal background line in both themes.
- Calendar chips keep their truncation but show the full title on hover and in the day button's accessible name.
- Debt: "You owe" uses a neutral colour; "Money I gave" is now "Lent" / "Total lent" (and "lent" on each person).
- Habits: the "Avoid / leave bad habits" card has a light red tint.
- The tab title follows the area ("Today · Mizan", "Debt · Mizan"); a "Skip to content" link is the first Tab stop and jumps to the main content.
- BUG-010: the Events, Habits and Tasks specs now use the Plan workspace views; legacy habit/task import tests removed with the feature.

### Front-end top 5 fixes

- Each dashboard area has its own address (`/dashboard?view=<area>`); Back, Forward and refresh keep the area.
- The search dialog lists every area and filters as you type; its button shows Ctrl K (or ⌘K on Mac).
- Work & projects, Habits, Debt and Fitness show a purpose line and an in-place add button when empty; Fitness hides the trend badge until two weigh-ins.
- Expense, task/event, debt and habit forms show inline field errors instead of browser validation bubbles.
- Sidebar, phone tabs, More sheet and search use lucide-react icons.

### Legacy financial import

- Added an import review for original Settings JSON exports, with record counts and financial totals before confirmation.
- Preserved category, expense, debt and payment identifiers. Legacy salary and allowance supply a default income, and a saved month keeps its own amount. Previously recorded Sadaqah expenses can be skipped in the review.
- Serialized cooperating preview tab saves with Web Locks where available, and retained the stale-snapshot check in all browsers.

### Debt dashboard and payments

- Restored the four debt summary cards, compact balance entry, person cards and net balance. Payables and receivables are calculated separately in cents.
- Added paid and received payments, editable payment history, overpayment validation and confirmed deletion. Settled balances retain their histories.

### Expenses dashboard

- Restored the monthly entry form, four summary cards, per-month income, category cards and colours, and the searchable expense ledger.
- Restored category reassignment on deletion and added compact editing dialogs. Existing categories and manual charity records keep their saved IDs. Opted-in Sadaqah contributes once to the ledger, Charity and monthly totals.

### Life Areas verification

- Added Playwright coverage for all four dashboards at desktop, tablet and phone widths in both themes, including scoped axe scans and synthetic captures.
- Included visible Fitness measurements in their accessible names and exposed full Sadaqah calendar dates and amounts as descriptions. Hydration uses the current date when recorded and refreshes the dashboard after a day change.

### Screen Time dashboard

- Restored the daily usage ring and allowance, the bedtime fields, app meters and five-minute controls, and the seven-day chart with a current-limit reference line.
- Retained logged minutes when an app is removed. New rollover records carry per-app usage alongside the existing daily totals.

### Spirituality dashboard and Sadaqah

- Restored the saved prayer schedule and countdown, categorized practices, Quran daily and Khatam progress, and the Monday-to-Sunday Sadaqah tracker.
- Retained prior prayer completion and Quran counts by date. An opted-in monetary deed appears in Expenses under the deed’s existing ID. Editing or deleting the deed updates the same ledger entry.

### Fitness & Energy dashboard

- Restored the fitness focus, goals and weigh-in dialogs, summary cards, weight trend, hydration logging and seven-day history. Existing workout routines and sessions remain accessible below the dashboard.
- Added optional health fields to the existing validated Fitness store. Custom tracker removal keeps recorded values in history.

### Reflect restoration

- Restored the weekly statistics cards, original default questions, compact rating and notes panels, and a selector for previously recorded weeks.
- Restored compact Settings cards and both appearance modes. The command palette opens over Reflect and returns focus after Escape.
- Moved legacy review import into Settings and added a scoped preview JSON export and confirmed preview reset.

### Work & Projects dashboard

- Restored the project and task summary cards, deadline and milestone progress, and compact project dialogs. Work tasks now use the Tasks page's existing edit, completion, and deletion actions.
- Kept the existing browser storage keys and project records. Projects may now be saved without a deadline.

### Weekly Habits redesign (2026-12-02)

- Added native date checkboxes in both weekly tables, green positive check-ins, pink avoidance check-ins, and muted upcoming days.
- Added habit type editing with dated check-in history retained when a habit moves between tables.
- Limited new habits to the six requested categories and kept existing category values available when editing saved habits.

### Development tooling (2026-12-02)

- Added GitHub Actions verification and Playwright failure artifacts.
- Added an automated accessibility check for sign-in and increased contrast on muted sign-in text and the preview link.

### Avoidance Habits reference refinement (2026-12-02)

- Aligned the weekday and streak columns, tightened the rows, and matched the delete icon and inline add form to the dark reference.

### Light and dark Plan reference pass (2026-12-02)

- Applied the original paper and obsidian palettes, local Manrope typography, balance mark, sidebar states, card spacing, and responsive controls to the five Plan views.
- Restored in-place task and event dialogs, a selected-date Calendar panel, grouped Tasks with quick add and filters, and weekly positive and avoidance habit matrices.
- Added Plan command search and desktop and phone browser coverage for shared records, form controls, and check-ins.

### Today task overflow correction (2026-11-30)

- Kept long task titles and descriptions inside Today and Calendar detail rows while retaining the complete text in the editor.
- Added a desktop screenshot and desktop/phone browser regression coverage; build, lint, typecheck and all seven focused dashboard tests reported passing.

### Week card sizing refinement (2026-11-30)

- Changed the Week card grid according to available content width, reduced oversized Week typography and controls, and kept long descriptions inside their card.
- Added a 1351 × 651 synthetic screenshot and tested four desktop/phone widths. Build, lint, typecheck and all six focused browser tests passed.

### Week card overflow correction (2026-11-30)

- Contained long task titles and descriptions inside their Week card without hiding the edit or delete controls. Adjusted day headings and Add buttons at intermediate desktop widths so they do not overlap.
- Added a 1587 × 703 synthetic long-text screenshot and a desktop/phone browser regression test. Lint, typecheck, build, and the focused 6-test dashboard suite pass.

### Dark visual correction checkpoint (2026-11-29)

- Matched the supplied dark Week planner and Settings screenshots with the original HTML's obsidian palette, Manrope typography, wider sidebar, pink active states, glass cards, appearance switch, and responsive week cards.
- Added a preview-only Settings screen with editable profile fields and currency selection. Theme and Settings use new `mizan.preview.theme.v1` and `mizan.preview.settings.v1` keys; no legacy or existing Plan data is migrated or merged.
- Week task rows now open the task editor, event rows open the calendar editor, and the Tasks badge reflects the unified Plan store rather than sample data.
- Browser inspection covered desktop and phone layouts, theme switching, and a Week-to-task edit path. Lint, typecheck, and production build pass. The full browser suite was attempted but older isolated-editor tests assume editors appear before menu navigation; the dedicated runner also encountered the known local-port issue.

### ZIP parity follow-up (2026-11-30)

- Confirmed Week behavior against the ZIP's `planner.js`: both Add controls open the task form, day arrows collapse/expand items, and the sidebar badge counts unfinished tasks due today or earlier.
- Replaced the phone's scrolling menu with the original app's bottom tabs and All areas dialog. Updated navigation icons to consistent outlined SVGs.
- Added four reproducible desktop/phone screenshots under `docs/progress/screenshots/2026-11-30/`, generated with synthetic entries in a fresh browser context.
- The unified Plan store now blocks edits when saved data is malformed or changes in another tab, preventing silent replacement. The focused dashboard/Plan/Settings browser suite passes 5/5 after correcting a date-dependent test. Lint, typecheck and build pass. The older full E2E suite still needs navigation-aware test updates (BUG-010).
- Pushed the checkpoint with its four synthetic screenshots to `origin/codex/dark-plan-reference` at `4699234` and verified the remote hash. The local production preview is available on port 3000 for review during this session.

### Changed

- Rebuilt the active Next.js Plan slice around a single, deliberately separate `mizan.preview.plan.v1` workspace. Today, Week planner, Calendar, Tasks and Habits now share created tasks and events; habits retain separate positive and avoidance check-ins. The workspace never reads, merges, or overwrites `lifepulse.*` or the older isolated preview keys.
- Restored the original demo-sign-in behaviour in the Next entry: a valid email and password opens the local preview, password visibility and remember-me controls are present, and the screen explicitly says that production and Google sign-in are not connected.
- Replaced the generic Next sign-in card with the legacy-inspired asymmetric planning desk: warm paper composition, balance mark, indexed story panel, and compact sign-in form. The preview remains validation-only and explicitly does not create a session or alter planner data.
- Replaced the long stacked sample dashboard overview with a compact, focused Today desk and active view navigation. Existing isolated editors now mount only when selected; no legacy `lifepulse.*` data is read, changed, or merged. Added an optional dark-maroon desk treatment.
- Corrected the roadmap priority after the visual/product-parity regression: debt and settings migration are deferred until the legacy visual shell is restored and reviewed.

### Added

- Added an isolated Finance editor with named colour categories, category reassignment on confirmed deletion, strict two-decimal MYR expenses, monthly navigation, search/category filters, reload safety, and manual sadaqah-copy labelling. It does not read, modify, or synchronize legacy or spirituality data.
- Persistent milestone workflow, progress records, and reusable progress-management skill.
- Mizan balance-mark SVG logo.
- Began milestone 002 by adding ESLint and TypeScript development dependencies; checks are not configured yet.
- Revised the roadmap for the requested Next.js, Node.js, and MongoDB stack and a staged migration.
- Added an initial Next.js shell, build, lint, and TypeScript scripts; the legacy app remains separate while migration is in progress.
- Verified the Next.js 16, React 19, and TypeScript 6 foundation with lint, type checks, and a production build.
- Migrated the validation-only Mizan entry experience to an accessible React page, with clear no-session/no-data-change messaging.
- Added a production-server-backed Next.js regression test and parallelized independent browser tests.
- Added a responsive, read-only `/dashboard` planner shell composed from isolated dashboard, agenda, habit-preview, and typed preview-data modules.
- Added dashboard E2E coverage for accessible navigation, phone layout, and preservation of legacy browser storage.
- Added an isolated local task editor with scheduling, categories, completion and confirmed deletion; legacy data is not overwritten.
- Added explicit import of task copies from a version 2 legacy JSON export, rejecting invalid input and keeping original task fields, plus a stale-storage check.
- Added an isolated calendar-event editor with month navigation, date/time scheduling, edit and confirmed deletion, strict stored-data validation, and event regression coverage.
- Added isolated positive and avoidance-habit editors with local-date daily check-ins, edit and confirmed deletion, strict stored-data validation, explicit version-2 legacy JSON copy-import, and regression coverage.
- Added an isolated weekly-review editor with editable questions, weekly drafts, 1–10 ratings, notes, completion history, strict stored-data validation, and idempotent version-2 legacy-copy import.

- Added an isolated work/projects editor with project CRUD, due dates, tags, milestone add/check-off/removal, confirmed project deletion, strict stored-data validation, and phone coverage. It does not import, modify, or synchronize legacy projects.
- Added an isolated fitness editor with routines, editable exercise templates and sets, completed-set workout history, weekly goals, confirmed deletion, strict validation, stale-write protection, and phone coverage. It does not import, modify, or synchronize legacy fitness data.
- Added an isolated spirituality editor with timed practices/prayer completion, local-day reset, Quran page and daily-goal controls, dated sadaqah/good-deed logging, confirmed deletion, strict validation, stale-write protection, reload and phone coverage. It does not import, modify, synchronize legacy data, or add entries to the legacy finance ledger.
- Added an isolated Screen Time editor with named apps logged in five-minute steps, daily limits, bedtime, seven-day dated history, local-day rollover, confirmed deletion, strict and future-date validation, and stale-write protection. It does not import, modify or synchronize legacy data.

### Changed

- Renamed the user-facing application brand from LifePulse to Mizan.
- Preserved existing `lifepulse.*` browser-storage keys and provider hook names to avoid losing existing local data or breaking integrations during the rebrand.
- Added Mizan branding coverage to the sign-in and dashboard end-to-end test.
- Expanded roadmap entries with explicit requirements and implementation tasks.
- Added modular-architecture work to the roadmap after code review identified the single-file application as maintainability debt.

### Delivery

- Focused entry and Plan browser verification reports four passing cases, including a desktop interaction path from task creation through Today, Week planner and Calendar, legacy-storage preservation, and phone navigation. The interactive preview was also inspected at the narrow in-app-browser viewport.
- Created local commit `ebec7a58b5d7a497275d3eb63902181960dc5b75` (`feat: establish Mizan identity and progress workflow`).
- Configured the supplied GitHub origin and verified milestone 001 commits on `origin/master` at `415d61b`.
- Completed local verification for milestone 002: the legacy Playwright suite passes 9 of 9 tests using the installed Chrome executable.
- Completed local verification for milestone 003: all 10 Playwright tests reported passing, including the new Next.js entry flow.
- Pushed and verified milestone 003 at `034cb23` on `origin/master`.
- Milestone 004 is in progress; its first read-only shell slice passes lint, typecheck, production build, and all 12 browser tests. Fixed the navigation landmark label and worked around ENV-003 with port 35575.
- Task slice passes lint, typecheck, production build and all 14 browser tests; legacy data migration and cross-tab conflicts remain open.
- Task export-import slice passes lint, typecheck, production build and all 15 browser tests. It does not synchronize legacy changes or guarantee atomic cross-tab writes.
- Calendar-event slice passes lint, typecheck and a production build. Its initial two browser tests passed in the 17-test run; subsequent review fixes added stricter storage validation, legacy-compatible event ordering and a navigation assertion. A clean post-fix suite rerun is blocked by the local port issue recorded in ENV-003.
- Weekly-review slice passes local static checks and its save/update browser test; an accessibility-label collision discovered by import coverage was corrected. The host cutoff prevents a final post-fix full-suite report.
- Corrected stale and ambiguous dashboard, task, and review browser assertions. Lint, typecheck, and production build pass; all 23 individual Playwright tests reported passing on port 35633, but the runner did not exit and was interrupted, so a clean suite exit remains unverified.
- Replaced the Playwright web-server command's Windows `npx` wrapper with Next's direct Node entry point, so Playwright owns the server process it starts.
- Hardened isolated task storage and legacy-copy import validation against duplicate IDs, invalid calendar dates, invalid times, and blank identifiers/titles; malformed values remain untouched.
- Rebuilt and reran the fresh 24-test browser suite on port 35642: every individual test reported passing, but the command host again did not emit a terminal summary or exit code.
- Verified the Work & Projects slice with lint, typecheck, a production build, and three focused browser tests. The full browser regression command reported 18 Next.js tests passing before host cutoff; the separate legacy command reported all 9 legacy tests passing. Neither runner invocation returned a terminal summary or exit code.
- Verified the Fitness slice with lint, typecheck, and a production build. Its four focused browser tests each reported passing on port 35657, but the runner did not return a terminal summary or exit code (ENV-004/ENV-005).
- Verified the Spirituality slice with lint, typecheck, and a production build. Its four focused browser tests each reported passing on port 35663, but the runner did not return a terminal summary or exit code (ENV-004/ENV-005).
- Verified the Screen Time slice with lint, typecheck and a production build. Its six focused browser cases were started on port 35672 but the runner emitted no individual completion results or terminal exit (ENV-004/ENV-005), so browser verification remains incomplete.
- Hardened Spirituality sadaqah validation so missing dates and manually altered future dates are rejected without replacing stored data. Lint, typecheck, and a production build pass; all six focused Spirituality tests explicitly reported passing on port 35667, but the runner again did not return a terminal summary or exit code (ENV-004/ENV-005).
- Resolved the Playwright shutdown/transport verification issue by running a bounded, separately started Next server and allowing Playwright to reuse it outside `CI` mode. The final JSON full-suite report has 43 expected, 0 unexpected, and 0 skipped results; no Node or Chrome process remained.
- Fixed Screen Time daily-limit keyboard entry by retaining a draft input until validation, and scoped the task test's date locator after the Sadaqah editor introduced a second Date field.
