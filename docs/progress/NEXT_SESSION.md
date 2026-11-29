# Next session

1. Read `AGENTS.md`, `CODEX.md`, and all `docs/progress/` records.
2. Inspect repository status and `origin/master`.
3. Continue the visual/product-parity correction before debt or settings: the requested Plan slice now shares tasks/events across Today, Week planner and Calendar in `mizan.preview.plan.v1`, while positive and avoidance habits share its check-ins. Compare its compact rows, icons, typography and responsive behavior against the legacy views at desktop and phone sizes without changing legacy files or browser data. Do not implicitly import older `mizan.preview.tasks/events/habits` records; the user must choose any copy/migration.
4. Browser verification is now clean: use a bounded PowerShell lifecycle that starts Next directly on a dedicated port, removes `CI`, runs the Node Playwright CLI with the installed Chrome path, then stops the exact server PID. The 2026-11-27 JSON report records 43 expected, 0 unexpected, 0 skipped; ENV-004/ENV-005 are resolved. Screen Time is isolated at `mizan.preview.screen-time.v1` and its six focused tests pass. Task, event, habit, review, project, fitness, spirituality and Screen Time copies do not synchronize with legacy data and have non-atomic cross-tab stale checks.
5. After planner feature migration, implement production authentication and a verified MongoDB/browser-data migration.

6. Do not declare milestone 004 complete or push it: visual parity remains under review, debt and settings remain deferred, and the full uncommitted milestone work still needs its normal delivery review and commit/push sequence once those slices are complete.
