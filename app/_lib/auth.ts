import 'server-only';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { nextCookies } from 'better-auth/next-js';
import { getDb, required } from './db';

/**
 * Real sign-in (milestone 005). Accounts and sessions live in MongoDB, the same database
 * milestone 006 uses for planner data. Created on first use so `next build` needs no secrets.
 */
function createAuth() {
  const secret = required('BETTER_AUTH_SECRET');
  if (secret.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters.');
  const db = getDb();
  return betterAuth({
    appName: 'Mizan',
    secret,
    baseURL: process.env.BETTER_AUTH_URL?.trim() || undefined,
    // Transactions need a replica set (Atlas has one, a plain local mongod does not), so they stay off.
    database: mongodbAdapter(db, { transaction: false }),
    // Email and password only, by the owner's choice: no Google or other outside sign-in.
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    // Counts are kept in MongoDB so limits hold across server instances. Only the browser test server turns them off.
    rateLimit: { enabled: process.env.MIZAN_AUTH_RATE_LIMIT !== 'off', storage: 'database' },
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  instance ??= createAuth();
  return instance;
}
