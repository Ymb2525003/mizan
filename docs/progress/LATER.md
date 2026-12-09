# Later updates

Ideas for Mizan that are wanted but not planned in a milestone yet. Move an item into ROADMAP.md when it is scheduled.

| Idea | Why later | Notes |
| --- | --- | --- |
| Google login | Owner chose email and password only for now (2026-12-09). | Better Auth supports Google: add `socialProviders.google` in `app/_lib/auth.ts`, a Google Cloud OAuth client, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and the button on the sign-in page. |
| Password reset by email (GAP-001, most important) | Needs an email sending service. Without it a forgotten password cannot be recovered. | Better Auth `sendResetPassword`; the "Forgot password?" note says it is not set up yet. |
| Email address check (verification) | Needs an email sending service. | Better Auth `emailVerification`. |
| Change password and delete account (GAP-002) | Not built yet; found in the pre-release review (2026-12-09). | Better Auth `changePassword` and `deleteUser`; buttons in Settings. Deleting must also remove the account's `planner_sections`. |
