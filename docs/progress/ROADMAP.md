# Mizan roadmap

Milestone 004 verification now has a pull request CI workflow for lint, production build, type checking, and Playwright, including the sign-in accessibility smoke test. The full browser suite passes (159 tests, including the light/dark, desktop/phone accessibility sweep); milestone 004 closed on 2026-12-04 with PR #4.

Target stack: Next.js with React and TypeScript on Node.js, with MongoDB for server-side persistence. The existing browser app and its local data remain available until features and a safe data migration are verified. Next.js route handlers are the initial Node.js backend; a separate server is not assumed.

| # | Milestone | Objectives and deliverables | Requirements and implementation tasks | Acceptance criteria and tests | Status |
| --- | --- | --- | --- | --- | --- |
| 001 | Governance and Mizan identity | Establish persistent milestone workflow; rename all user-facing branding to Mizan; add a scalable balance-mark logo; preserve existing local data keys for migration safety. | Create persistent instructions, skill, and five progress records; update title, sign-in, sidebar, copy, and test coverage; retain legacy storage keys. | Progress records and reusable skill exist; sign-in and sidebar display Mizan and logo; existing Playwright suite passes. | Complete |
| 002 | Next.js foundation and quality toolchain | Establish a buildable Next.js, Node.js and TypeScript foundation alongside the existing app. | Configure Next.js, lint, type checks, build and tests; preserve the legacy app during migration. | Development and production builds, lint, type checks, and relevant tests pass. | Complete |
| 003 | Safe Next.js entry migration | Port the Mizan welcome and authentication-entry interface without claiming a production session or changing legacy data. | Build an accessible React form with validation, an explicit migration notice, and a regression test; preserve standalone legacy access and `lifepulse.*` keys. | Entry validation and preview status are tested; legacy browser data is unchanged; lint, type, build, and full E2E checks pass. | Complete |
| 004 | Planner feature migration | Port planner features to modular Next.js components, one independently verified flow at a time. | **Priority correction:** restore visual and product parity with the legacy planning desk before adding debt/settings features. The Next entry must retain the asymmetric legacy composition, warm paper palette, balance mark, and compact sign-in copy; `/dashboard` now uses a shared new Plan preview workspace for Today, Week, Calendar, Tasks and Habits. Existing stores remain untouched until an explicit synchronization decision exists. | The visual shell is compared to the legacy UI at desktop and phone sizes; task/event changes appear across applicable Plan views; positive and avoidance check-ins work; preview/auth truth remains explicit; legacy storage is preserved; lint, type, build, visual/navigation and applicable regression tests pass. | Complete |
| 005 | Production authentication | Establish secure server-side identity and authorization. | Select and integrate an authentication provider; implement session and access controls and test failures. | Authentication and authorization flows pass security and integration tests. | Planned |
| 006 | MongoDB persistence and migration | Store user data in MongoDB and safely migrate legacy browser data. | Define per-user schemas and server-side data access; validate imports and provide recovery. | Persistence, isolation, migration and recovery tests pass against a test database. | Planned |
| 007 | Accessibility and responsive quality | Audit keyboard, screen-reader, color-contrast, reduced-motion, and phone/tablet behavior. | Audit all flows, remediate findings, add accessibility assertions, and test target viewports. | Audit findings resolved or documented; accessibility and responsive E2E checks pass. | Planned |
| 008 | Release readiness | Prepare production documentation, security review, deployment guidance, and release checklist. | Write deployment and operational documentation, scan for secrets/security gaps, and complete release verification. | Release checklist and deployment verification are complete. | Planned |

Reflect restoration (004) uses the original Weekly Review and Settings views. Acceptance covers live Monday–Sunday statistics, review autosave and history, non-destructive legacy review import, compact Preferences and Appearance, both themes, keyboard navigation, and viewport widths from 390 to 1440 pixels. Production identity and account-owned persistence remain in milestones 005 and 006.

Completion percentage is based only on milestones marked **Complete**: 4 of 8 (50%).

Milestone 004 checkpoint: finance/expenses is complete locally, but visual/product parity is the active correction. The supplied dark Week and Settings screens have an initial visual match, ZIP behavior corrections, desktop/phone screenshots, and a passing focused E2E suite. A later long-text Week overflow was corrected and covered at desktop and phone widths (BUG-012). Settings remains preview-only and the older full browser suite needs navigation-aware updates. Debt and full settings migration remain deferred until the legacy planning desk is restored and reviewed.

Week refinement checkpoint (2026-11-30): card columns now respond to the Plan content width, with smaller Week typography and a new 1351 × 651 long-text screenshot. Milestone 004 remains in progress.

Today refinement checkpoint (2026-11-30): shared task rows contain long descriptions without losing the full editable value; desktop/phone browser coverage and a synthetic after screenshot are available. Milestone 004 remains in progress.

Plan reference checkpoint (2026-12-02): match the supplied desktop dark references and light Today reference, extend the original light palette to the other Plan views, and verify task and event editing, navigation, quick add, and habit check-ins at desktop and phone widths. Deliver the production preview and synthetic screenshots. Milestone 004 remains in progress pending broader migration verification.

Avoidance Habits follow-up (2026-12-02): match the supplied matrix column positions, row spacing, delete control, and inline add form. Verify the desktop layout and phone scrolling alongside check-in and delete confirmation behavior.

Weekly Habits redesign (2026-12-02): distinguish positive and avoidance check-ins, expose seven independently editable dates per row, and preserve every dated check-in when a habit changes type. Verify category selection, keyboard focus, persistence, and the desktop and phone layouts.

Life Areas restoration (004): use the original planner and supplied screenshots to recover dashboard layouts and interactions. Restore Work & Projects first, including project dialogs, milestone progress, a responsive dashboard, and editing the same Work tasks as the Tasks page. Verify project persistence, task sharing, and responsive layout before continuing through Fitness & Energy, Spirituality, and Screen Time. Verify legacy preservation, cross-page behavior, and theme compatibility before closing 004.

Fitness & Energy checkpoint (004): restore data-driven stats, fitness focus, goal and weight dialogs, seven-day trends, hydration and daily tracker history. Preserve existing workout routines, sessions and weekly goals through the same preview store. Verify pre-existing data, date navigation, custom tracker history and responsive layouts.

Spirituality checkpoint (004): restore the saved prayer schedule, worship checklist, Quran progress and weekly Sadaqah dashboard. Allow an explicit opt-in to show the same good deed as a linked expense. Verify rollover, validation, currency, responsive layout, and finance totals, editing and deletion.

Screen Time checkpoint (004): restore the usage ring, daily limit and bedtime, per-app controls, and seven-day chart. Preserve previous aggregate totals and retain per-app records when a day rolls over or an app is removed. Verify daily limits, keyboard entry, rollover, persistence, and the four responsive widths.

Life Areas verification (004): review all four dashboards in both supported themes at 1440, 1024, 768 and 390 pixels. Run scoped axe scans at the desktop and phone widths and verify the full browser suite. Keep BUG-010 tracked separately from the Life Areas dashboard delivery.

Financial restoration (004) proceeds in three checkpoints. Restore Expenses, including monthly income and totals, category management, and the ledger. Verify date arithmetic, data preservation, linked Sadaqah, accessibility, and both themes at 390, 768, 1024 and 1440 pixels. Migrate Debt with the original dashboard and a two-way payment history, then verify independent payables and receivables and persisted settled balances. Finally, validate an explicit legacy JSON import that preserves IDs, separates currencies, and can be rerun safely.

The Expenses dashboard checkpoint was pushed and verified at `7271b2e`. The Debt checkpoint restores financial summaries and two-way payment history using browser storage pending the production authentication and persistence milestones.

The Debt checkpoint was pushed and verified at `9b0adbe`. The financial import checkpoint adds per-section JSON review and explicit confirmation. It reads exports from the original planner, keeps existing preview records, and leaves other legacy planner data outside the import.
