import 'server-only';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { waitUntil } from '@vercel/functions';
import type { Db } from 'mongodb';
import { getDb, required } from './db';
import { canSendMail, resetPasswordMail, sendMail } from './mail';
import { deletePlanner } from './planner-store';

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
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      // Milestone 009: "Forgot password?" emails a one-time link that works for 1 hour.
      // Offered only when email is set up (see mail.ts). A new password signs out every other device.
      ...(canSendMail() && {
        resetPasswordTokenExpiresIn: 60 * 60,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({
          user,
          url,
        }: {
          user: { name: string; email: string };
          url: string;
        }) => {
          await sendMail(resetPasswordMail(user.name, user.email, url));
        },
      }),
    },
    // Settings → Delete account (GAP-002). Better Auth checks the password, removes the user, its
    // sign-in record and every session; then the planner data goes (no session can save any more).
    user: {
      deleteUser: {
        enabled: true,
        afterDelete: async user => {
          await deletePlanner(user.id);
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async ctx => {
        // Better Auth would also accept a recent sign-in instead of the password; Mizan always asks for it.
        if (
          ctx.path === '/delete-user' &&
          (typeof ctx.body?.password !== 'string' || !ctx.body.password)
        )
          throw new APIError('BAD_REQUEST', {
            message: 'Enter your password to delete your account.',
          });
      }),
    },
    // The reset email is sent after the answer (BUG-039), so the answer takes as long whether or not
    // the email has an account. waitUntil keeps the function running on Vercel until it is sent.
    advanced: { backgroundTasks: { handler: waitUntil } },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    // Counts are kept in MongoDB so limits hold across server instances. Only the browser test server turns them off.
    rateLimit: {
      enabled: process.env.MIZAN_AUTH_RATE_LIMIT !== 'off',
      storage: 'database',
      customRules: {
        '/delete-user': { window: 10, max: 3 },
        // At most 5 new accounts an hour from one network (friends on the same Wi-Fi share one address),
        // so a script cannot fill the free database with accounts. Failed attempts count too.
        '/sign-up/email': { window: 60 * 60, max: 5 },
      },
    },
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
