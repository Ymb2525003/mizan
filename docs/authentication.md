# Mizan authentication

Mizan uses Google sign-in through NextAuth. The server verifies the session before it shows the account dashboard. The session uses Google's stable account ID with an eight-hour lifetime. The OAuth flow requires PKCE, state, nonce, and a verified Google email address.

## Local setup

1. In Google Auth Platform, configure the consent screen and create a **Web application** OAuth client. Add your Google account to the test users if the app is in testing mode. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server)
2. Register `http://localhost:35561/api/auth/callback/google` as an authorized redirect URI. The scheme, host, and port must match `NEXTAUTH_URL`.
3. Copy [.env.example](../.env.example) to `.env.local`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the web client. Generate `NEXTAUTH_SECRET` with the command below and save the output directly in `.env.local`.
4. Run `npm run dev` and open `http://localhost:35561`.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

For a deployed environment, use its canonical HTTPS origin as `NEXTAUTH_URL` and register that origin's `/api/auth/callback/google` URL. Store secrets in the deployment environment.

## Verification

Run `npm run build`, then `npm run test:auth` for browser tests of the server-side dashboard guard and logout. The suite uses synthetic sessions. With the real OAuth client configured, verify that Google redirects back to the account dashboard, reloading preserves the session, cancelling sign-in shows a retry message, and signing out returns the browser to the sign-in page.

Run `npm test` for the local planner preview suite. To open the preview manually, set `MIZAN_PREVIEW_MODE=1` with all four authentication variables unset. The signed-in dashboard shows the account and sign-out control. Account-owned planner records and migration are scoped to milestone 006.
