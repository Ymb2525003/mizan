import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { TASK_KEY } from '../../app/dashboard/_lib/tasks';
import { HABIT_KEY } from '../../app/dashboard/_lib/habits';
import { FINANCE_KEY } from '../../app/dashboard/_lib/finance';
import { SETTINGS_KEY, THEME_KEY } from '../../app/dashboard/_lib/settings';
import type { StoredSection } from '../../app/_lib/planner-keys';
import { openAccount, pushSection, SYNC_BACKUP_KEY } from '../../app/dashboard/_lib/sync';
import {
  hasPlannerData,
  mergeWelcome,
  readWelcome,
  WELCOME_KEY,
  welcomeStart,
} from '../../app/dashboard/_lib/welcome';

/** Milestone 011: the welcome record merges instead of conflicting, and new accounts are told apart. */
class Storage {
  data = new Map<string, string>();
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.data.set(key, String(value));
  removeItem = (key: string) => void this.data.delete(key);
}
let store: Storage;
let sections: Map<string, StoredSection>;
beforeEach(() => {
  store = new Storage();
  sections = new Map();
  const fetch = async (_url: string, init: { body: string }) => {
    const { key, value, baseVersion } = JSON.parse(init.body);
    const current = sections.get(key) ?? { value: null, version: 0 };
    if (baseVersion !== current.version) return Response.json({ current }, { status: 409 });
    sections.set(key, { value, version: current.version + 1 });
    return Response.json({ version: current.version + 1 });
  };
  Object.assign(globalThis, { localStorage: store, fetch });
});

test('two welcome copies merge to the later time of each field, in either order', () => {
  const a = JSON.stringify({ tour: 5 });
  const b = JSON.stringify({ bar: 7, tour: 3 });
  assert.equal(mergeWelcome(a, b), mergeWelcome(b, a));
  assert.deepEqual(JSON.parse(mergeWelcome(a, b)!), { bar: 7, tour: 5 });
  assert.equal(mergeWelcome(null, null), null);
  assert.deepEqual(JSON.parse(mergeWelcome('not json', a)!), { tour: 5 });
  assert.deepEqual(readWelcome('{"tour":"x","bar":2}'), { tour: undefined, bar: 2 });
});

test('only tasks, events, habits and money count as existing data', () => {
  const read = (data: Record<string, string>) => (key: string) => data[key] ?? null;
  assert.equal(hasPlannerData(read({})), false);
  assert.equal(
    hasPlannerData(read({ [SETTINGS_KEY]: '{"name":"A"}', [THEME_KEY]: 'dark', [TASK_KEY]: '[]' })),
    false
  );
  assert.equal(hasPlannerData(read({ [TASK_KEY]: '[{"id":"1"}]' })), true);
  assert.equal(hasPlannerData(read({ [HABIT_KEY]: '{"positive":[],"avoidance":[{}]}' })), true);
  assert.equal(hasPlannerData(read({ [FINANCE_KEY]: '{"categories":[{}],"expenses":[]}' })), false);
  assert.equal(
    hasPlannerData(read({ [FINANCE_KEY]: '{"expenses":[],"income":{"2026-12":5}}' })),
    true
  );
  assert.equal(welcomeStart({}, false), 'tour');
  assert.equal(welcomeStart({}, true), 'bar');
  assert.equal(welcomeStart({ bar: 1 }, true), null);
  assert.equal(welcomeStart({ tour: 1 }, false), null);
});

test('on a first visit the browser welcome copy merges with the account copy, no backup', async () => {
  sections.set(WELCOME_KEY, { value: '{"bar":4}', version: 2 });
  store.setItem(WELCOME_KEY, '{"tour":9}');
  openAccount('ana', Object.fromEntries(sections));
  assert.deepEqual(JSON.parse(store.getItem(WELCOME_KEY)!), { bar: 4, tour: 9 });
  assert.equal(store.getItem(SYNC_BACKUP_KEY), null);
  assert.equal(await pushSection(WELCOME_KEY), 'saved');
  assert.deepEqual(sections.get(WELCOME_KEY), { value: '{"bar":4,"tour":9}', version: 3 });
});

test('a welcome copy changed on another device merges instead of conflicting', async () => {
  openAccount('ana', {});
  store.setItem(WELCOME_KEY, '{"tour":1}');
  sections.set(WELCOME_KEY, { value: '{"bar":2}', version: 1 }); // the phone saved first
  assert.equal(await pushSection(WELCOME_KEY), 'saved');
  assert.deepEqual(sections.get(WELCOME_KEY), { value: '{"bar":2,"tour":1}', version: 2 });
  assert.equal(store.getItem(WELCOME_KEY), '{"bar":2,"tour":1}');
  // The account already holds everything this browser has: nothing more to send.
  sections.set(WELCOME_KEY, { value: '{"bar":2,"tour":8}', version: 3 });
  store.setItem(WELCOME_KEY, '{"bar":2,"tour":3}');
  assert.equal(await pushSection(WELCOME_KEY), 'saved');
  assert.equal(store.getItem(WELCOME_KEY), '{"bar":2,"tour":8}');
  assert.equal(sections.get(WELCOME_KEY)?.version, 3);
});
