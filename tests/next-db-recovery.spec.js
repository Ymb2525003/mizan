// BUG-037: on the live site, one failed first database connection left the shared MongoDB
// client closed for good ("MongoTopologyClosedError: Topology is closed"), so every signed-in
// page on that server instance showed "This page couldn't load". These tests recreate that:
// the database is unreachable for the first request, then comes back.
const net = require('net');
const { test, expect } = require('@playwright/test');
const { MongoClient } = require('mongodb');
const { createDbHolder } = require('../app/_lib/mongo-holder.ts');

const target = (() => {
  try {
    const url = new URL(process.env.MONGODB_URI || '');
    return url.protocol === 'mongodb:' && url.hostname
      ? { host: url.hostname, port: Number(url.port || 27017) }
      : null;
  } catch {
    return null;
  }
})();

/** A relay in front of the test database that refuses connections until `up` is true. */
async function startRelay() {
  const relay = { up: false, sockets: new Set() };
  relay.server = net.createServer(socket => {
    if (!relay.up) return socket.destroy();
    const upstream = net.connect(target.port, target.host);
    relay.sockets.add(socket).add(upstream);
    socket.pipe(upstream).pipe(socket);
    socket.on('error', () => upstream.destroy());
    upstream.on('error', () => socket.destroy());
  });
  await new Promise(resolve => relay.server.listen(0, '127.0.0.1', resolve));
  relay.uri = `mongodb://127.0.0.1:${relay.server.address().port}/?directConnection=true`;
  relay.stop = () => {
    for (const s of relay.sockets) s.destroy();
    relay.server.close();
  };
  return relay;
}

test.describe('database client recovers after a failed first connection (BUG-037)', () => {
  test.skip(!target, 'Needs MONGODB_URI as mongodb://host:port (as in CI).');
  const options = { serverSelectionTimeoutMS: 1000 };

  test('a plain driver client stays closed: the failure the live site had', async () => {
    const relay = await startRelay();
    const client = new MongoClient(relay.uri, options);
    try {
      await expect(client.db('mizan_test').command({ ping: 1 })).rejects.toThrow();
      relay.up = true;
      await expect(client.db('mizan_test').command({ ping: 1 })).rejects.toThrow(
        /Topology is closed/
      );
    } finally {
      await client.close().catch(() => {});
      relay.stop();
    }
  });

  test('Mizan replaces the closed client, so the next request works', async () => {
    const relay = await startRelay();
    const getDb = createDbHolder(() => ({ uri: relay.uri, dbName: 'mizan_test' }), options);
    const first = getDb();
    try {
      await expect(first.command({ ping: 1 })).rejects.toThrow();
      relay.up = true;
      const second = getDb();
      expect(second).not.toBe(first);
      await expect(second.command({ ping: 1 })).resolves.toMatchObject({ ok: 1 });
      expect(getDb()).toBe(second);
    } finally {
      await getDb()
        .client.close()
        .catch(() => {});
      relay.stop();
    }
  });
});
