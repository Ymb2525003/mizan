import 'server-only';
import { attachDatabasePool } from '@vercel/functions';
import { createDbHolder } from './mongo-holder';

/** One MongoDB connection for the whole server: login (005) and planner data (006) share it. */
function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value)
    throw new Error(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
  return value;
}

/**
 * The client is replaced if the driver ever closes it (see mongo-holder.ts, BUG-037).
 * On Vercel, attachDatabasePool keeps the instance alive just long enough to close idle
 * connections before it is suspended; @vercel/functions asks for maxIdleTimeMS > 0 and
 * minPoolSize 0 for MongoDB. Outside Vercel it does nothing.
 */
export const getDb = createDbHolder(
  () => ({ uri: required('MONGODB_URI'), dbName: process.env.MONGODB_DB?.trim() || 'mizan' }),
  { maxIdleTimeMS: 5000, minPoolSize: 0 },
  client => attachDatabasePool(client)
);
export { required };
