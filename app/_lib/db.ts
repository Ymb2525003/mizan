import 'server-only';
import { MongoClient, type Db } from 'mongodb';

/** One MongoDB connection for the whole server: login (005) and planner data (006) share it. */
function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
  return value;
}

let db: Db | undefined;
export function getDb(): Db {
  db ??= new MongoClient(required('MONGODB_URI')).db(process.env.MONGODB_DB?.trim() || 'mizan');
  return db;
}
export { required };
