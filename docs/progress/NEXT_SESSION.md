# Next session

1. Read `AGENTS.md`, `CODEX.md`, and all `docs/progress/` records; inspect Git status and `origin/codex/dark-plan-reference`.
2. Review the 2026-11-30 dark Week/Settings checkpoint and four committed screenshots against the supplied screenshots and ZIP. Desktop and phone were inspected; remaining Plan details, demo profile, and preview-only currency behavior still need work.
   The user's later Week overflow screenshot is addressed by BUG-012; inspect `2026-11-30-week-fix.png` and keep the six-test responsive regression coverage when changing card typography or row layout.
   The Today description overflow is addressed by BUG-013; inspect `2026-11-30-today-fix.png` and preserve long-text row coverage at desktop and phone widths.
3. Keep `lifepulse.*`, older isolated preview stores, and the new `mizan.preview.plan.v1`, `mizan.preview.theme.v1`, and `mizan.preview.settings.v1` keys separate. No data migration or synchronization has been approved.
4. Update older isolated-editor E2E tests to navigate into their section before asserting on forms or alerts (BUG-010). Run the complete suite using a verified server; the local port issue ENV-003 recurred on 2026-11-29.
5. Continue milestone 004 visual and behavior parity before debt or full settings migration. Authentication and MongoDB follow a verified planner migration. Do not mark 004 complete until review, all applicable checks, docs, commit, push, and remote verification succeed.
