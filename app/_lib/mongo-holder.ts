import { MongoClient, type Db, type MongoClientOptions } from 'mongodb';

/**
 * Keeps one MongoDB client per server instance and replaces it when the driver closes it.
 *
 * Why (BUG-037): when a client's very first connection fails (a slow cold start, a network
 * blip, Atlas briefly unreachable), the driver closes the client's topology but keeps it, so
 * every later request on that instance fails at once with "MongoTopologyClosedError: Topology
 * is closed", even after the database is back. On Vercel that showed as "This page couldn't
 * load" until the instance was recycled. Here the closed client is forgotten (the driver's
 * `topologyClosed` event), so the next request builds a fresh one.
 */
export type DbConfig = { uri: string; dbName: string };

export function createDbHolder(
  config: () => DbConfig,
  options: MongoClientOptions = {},
  onCreate?: (client: MongoClient) => void
) {
  let current: { client: MongoClient; db: Db } | undefined;
  return function getDb(): Db {
    if (!current) {
      const { uri, dbName } = config();
      const client = new MongoClient(uri, options);
      const entry = { client, db: client.db(dbName) };
      client.once('topologyClosed', () => {
        if (current === entry) current = undefined;
      });
      onCreate?.(client);
      current = entry;
    }
    return current.db;
  };
}
