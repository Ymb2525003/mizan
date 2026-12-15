import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_KEY } from '../../app/dashboard/_lib/plan';
import { THEME_KEY } from '../../app/dashboard/_lib/settings';
import type { StoredSection } from '../../app/_lib/planner-keys';
import {
  forgetAccount,
  openAccount,
  pushSection,
  SYNC_BACKUP_KEY,
  unsentSections,
} from '../../app/dashboard/_lib/sync';

/**
 * The sync code runs as in the browser: localStorage is an in-memory copy, and fetch talks to a
 * small stand-in for PUT /api/planner with the same rules as app/api/planner/route.ts
 * (save on the expected version, otherwise 409 with the account's current copy).
 */
class Storage {
  data = new Map<string, string>();
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.data.set(key, String(value));
  removeItem = (key: string) => void this.data.delete(key);
}

class Server {
  sections = new Map<string, StoredSection>();
  offline = false;
  status = 0; // answer with this status instead of saving
  loseNextAnswer = false; // save, then drop the answer (reload or lost connection, BUG-038)
  during?: () => void; // runs while the request is on its way
  set(key: string, value: string | null, version: number) {
    this.sections.set(key, { value, version });
  }
  snapshot = () => Object.fromEntries(this.sections);
  fetch = async (_url: string, init: { body: string }) => {
    this.during?.();
    if (this.offline) throw new TypeError('Failed to fetch');
    if (this.status) return Response.json({ error: 'no' }, { status: this.status });
    const { key, value, baseVersion } = JSON.parse(init.body);
    const current = this.sections.get(key) ?? { value: null, version: 0 };
    if (baseVersion !== current.version) return Response.json({ current }, { status: 409 });
    this.set(key, value, current.version + 1);
    if (this.loseNextAnswer) {
      this.loseNextAnswer = false;
      throw new TypeError('Connection lost');
    }
    return Response.json({ version: current.version + 1 });
  };
}

let store: Storage;
let server: Server;
beforeEach(() => {
  store = new Storage();
  server = new Server();
  Object.assign(globalThis, { localStorage: store, fetch: server.fetch });
});
const local = (key = PLAN_KEY) => store.getItem(key);
const edit = (value: string, key = PLAN_KEY) => store.setItem(key, value);

test('a change is sent once, and the account confirms its new version', async () => {
  openAccount('ana', server.snapshot());
  edit('A');
  assert.equal(await pushSection(PLAN_KEY), 'saved');
  assert.deepEqual(server.sections.get(PLAN_KEY), { value: 'A', version: 1 });
  assert.equal(await pushSection(PLAN_KEY), 'unchanged');
  assert.deepEqual(unsentSections(), []);
});

test('data from before accounts is imported into an empty account, not lost', async () => {
  edit('old browser plan');
  const result = openAccount('ana', server.snapshot());
  assert.deepEqual(result.imported, [PLAN_KEY]);
  assert.equal(local(), 'old browser plan');
  assert.equal(await pushSection(PLAN_KEY), 'saved');
  assert.equal(server.sections.get(PLAN_KEY)?.value, 'old browser plan');
});

test('when the browser and the account disagree on a first visit, the account wins and the browser copy is backed up', () => {
  edit('browser copy');
  server.set(PLAN_KEY, 'account copy', 3);
  const result = openAccount('ana', server.snapshot());
  assert.deepEqual(result.kept, [PLAN_KEY]);
  assert.equal(local(), 'account copy');
  const [backup] = JSON.parse(local(SYNC_BACKUP_KEY)!);
  assert.equal(backup.stores[PLAN_KEY], 'browser copy');
});

test('the backup list keeps only the newest five copies', () => {
  for (let i = 0; i < 7; i++) {
    // Each round: a first visit (no sync record) where browser and account disagree.
    const backups = local(SYNC_BACKUP_KEY);
    store.data.clear();
    if (backups) store.setItem(SYNC_BACKUP_KEY, backups);
    edit('browser ' + i);
    server.set(PLAN_KEY, 'account ' + i, i + 1);
    openAccount('ana', server.snapshot());
  }
  const backups = JSON.parse(local(SYNC_BACKUP_KEY)!);
  assert.equal(backups.length, 5);
  assert.equal(backups[0].stores[PLAN_KEY], 'browser 6');
  assert.equal(backups[4].stores[PLAN_KEY], 'browser 2');
});

test("another account's planner is removed from this browser, never imported", () => {
  openAccount('ana', server.snapshot());
  edit("ana's plan");
  const result = openAccount('ben', new Server().snapshot());
  assert.deepEqual(result.imported, []);
  assert.equal(local(), null);
});

test('after sign-out, a planner written back by an old tab is not imported into the next account (BUG-043)', () => {
  openAccount('ana', server.snapshot());
  edit('dark', THEME_KEY);
  forgetAccount();
  assert.equal(local(THEME_KEY), 'dark', 'the theme stays for the sign-in page');
  edit("ana's plan, written back by a tab left open");
  const result = openAccount('ben', new Server().snapshot());
  assert.equal(result.imported.includes(PLAN_KEY), false);
  assert.equal(local(), null);
});

test('a change not sent before the tab closed is sent on the next visit', async () => {
  openAccount('ana', server.snapshot());
  edit('typed, then tab closed');
  const result = openAccount('ana', server.snapshot());
  assert.deepEqual(result.pending, [PLAN_KEY]);
  assert.equal(local(), 'typed, then tab closed');
  assert.equal(await pushSection(PLAN_KEY), 'saved');
});

test('a save whose answer was lost is recognised as our own, and the next change goes on top (BUG-038)', async () => {
  openAccount('ana', server.snapshot());
  edit('A');
  server.loseNextAnswer = true;
  assert.equal(await pushSection(PLAN_KEY), 'offline');
  assert.deepEqual(server.sections.get(PLAN_KEY), { value: 'A', version: 1 });
  edit('B');
  assert.equal(await pushSection(PLAN_KEY), 'saved');
  assert.deepEqual(server.sections.get(PLAN_KEY), { value: 'B', version: 2 });
});

test('a reload after a lost answer keeps the newer change instead of treating it as another device (BUG-038)', async () => {
  openAccount('ana', server.snapshot());
  edit('A');
  server.loseNextAnswer = true;
  await pushSection(PLAN_KEY);
  edit('B');
  const result = openAccount('ana', server.snapshot()); // the reload
  assert.deepEqual(result.pending, [PLAN_KEY]);
  assert.deepEqual(result.kept, []);
  assert.equal(local(), 'B');
  assert.equal(await pushSection(PLAN_KEY), 'saved');
  assert.deepEqual(server.sections.get(PLAN_KEY), { value: 'B', version: 2 });
});

test('a change made on another device is not overwritten', async () => {
  openAccount('ana', server.snapshot());
  server.set(PLAN_KEY, 'from the phone', 1);
  edit('from this laptop');
  assert.equal(await pushSection(PLAN_KEY), 'conflict');
  assert.equal(server.sections.get(PLAN_KEY)?.value, 'from the phone');
});

test('another tab that already sent the very same text counts as saved', async () => {
  openAccount('ana', server.snapshot());
  server.set(PLAN_KEY, 'same', 1);
  edit('same');
  assert.equal(await pushSection(PLAN_KEY), 'saved');
  assert.equal(await pushSection(PLAN_KEY), 'unchanged');
});

test('offline, server errors and a full account keep the change for later; refusals are reported', async () => {
  openAccount('ana', server.snapshot());
  edit('A');
  server.offline = true;
  assert.equal(await pushSection(PLAN_KEY), 'offline');
  server.offline = false;
  server.status = 503;
  assert.equal(await pushSection(PLAN_KEY), 'offline');
  server.status = 400;
  assert.equal(await pushSection(PLAN_KEY), 'refused');
  server.status = 413; // account full (5 MB) or section too large
  assert.equal(await pushSection(PLAN_KEY), 'full');
  assert.deepEqual(unsentSections(), [PLAN_KEY]);
  server.status = 0;
  assert.equal(await pushSection(PLAN_KEY), 'saved');
});

test('an answer that arrives after sign-out is not recorded for the old account', async () => {
  openAccount('ana', server.snapshot());
  edit('A');
  server.during = () => forgetAccount();
  assert.equal(await pushSection(PLAN_KEY), 'refused');
});
