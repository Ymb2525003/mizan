# Later updates

Ideas for Mizan that are wanted but not planned in a milestone yet. Move an item into ROADMAP.md when it is scheduled.

| Idea | Why later | Notes |
| --- | --- | --- |
| Google login | Owner chose email and password only for now (2026-12-09). | Better Auth supports Google: add `socialProviders.google` in `app/_lib/auth.ts`, a Google Cloud OAuth client, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and the button on the sign-in page. |
| Email address check (verification) | Needs an email sending service. | Better Auth `emailVerification`. |
| Reset emails out of Spam | Emails sent from a personal Gmail address land in Spam (seen 2026-12-10). | Send through a mail service with a verified domain (SPF/DKIM). |
