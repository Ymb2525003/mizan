import 'server-only';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { nextCookies } from 'better-auth/next-js';
import type { Db } from 'mongodb';
import { getDb, required } from './db';
import { canSendMail, resetPasswordMail, sendMail } from './mail';

/**
 * Real sign-in (milestone 005). Accounts and sessions live in MongoDB, the same database
 * milestone 006 uses for planner data. Created on first use so `next build` needs no secrets.
 */
function createAuth(db: Db) {
  const secret = required('BETTER_AUTH_SECRET');
  if (secret.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters.');
  return betterAuth({
    appName: 'Mizan',
    secret,
    baseURL: process.env.BETTER_AUTH_URL?.trim() || undefined,
    // Transactions need a replica set (Atlas has one, a plain local mongod does not), so they stay off.
    database: mongodbAdapter(db, { transaction: false }),
    // Email and password only, by the owner's choice: no Google or other outside sign-in.
    emailAndPassword: {
      enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true,
      // Milestone 009: "Forgot password?" emails a one-time link that works for 1 hour.
      // Offered only when email is set up (see mail.ts). A new password signs out every other device.
      ...(canSendMail() && {
        resetPasswordTokenExpiresIn: 60 * 60,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({ user, url }: { user: { name: string; email: string }; url: string }) => {
          await sendMail(resetPasswordMail(user.name, user.email, url));
        },
      }),
    },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    // Counts are kept in MongoDB so limits hold across server instances. Only the browser test server turns them off.
    rateLimit: { enabled: process.env.MIZAN_AUTH_RATE_LIMIT !== 'off', storage: 'database' },
    plugins: [nextCookies()],
  });
}

// Rebuilt when the database client is replaced (BUG-037), so it never keeps a closed client.
let current: { db: Db; auth: ReturnType<typeof createAuth> } | undefined;
export function getAuth() {
  const db = getDb();
  if (current?.db !== db) current = { db, auth: createAuth(db) };
  return current.auth;
}
