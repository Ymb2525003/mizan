import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { TASK_KEY } from '../../app/dashboard/_lib/tasks';
import { HABIT_KEY } from '../../app/dashboard/_lib/habits';
import { FINANCE_KEY } from '../../app/dashboard/_lib/finance';
import { SETTINGS_KEY, THEME_KEY } from '../../app/dashboard/_lib/settings';
import type { StoredSection } from '../../app/_lib/planner-keys';
import { openAccount, pushSection, SYNC_BACKUP_KEY } from '../../app/dashboard/_lib/sync';
import { PLAN_KEY } from '../../app/dashboard/_lib/plan';
import {
  checklistOn,
  hasPlannerData,
  mergeWelcome,
  readWelcome,
  stepsDoneNow,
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
  const read = readWelcome('{"tour":"x","bar":2,"list":{"done":{"task":3,"nope":4}}}');
  assert.equal(read.tour, undefined);
  assert.equal(read.bar, 2);
  assert.deepEqual(read.list?.done, { task: 3 });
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

test('tasks, events and habits in the planner count as existing data (BUG-047)', () => {
  const plan = (data: object) => (key: string) =>
    key === PLAN_KEY
      ? JSON.stringify({ v: 1, tasks: [], events: [], habits: [], avoidance: [], ...data })
      : null;
  assert.equal(hasPlannerData(plan({})), false);
  assert.equal(hasPlannerData(plan({ tasks: [{ id: 't' }] })), true);
  assert.equal(hasPlannerData(plan({ events: [{ id: 'e' }] })), true);
  assert.equal(hasPlannerData(plan({ avoidance: [{ id: 'h' }] })), true);
});

test('checklist steps come from the planner data, and dark mode already on counts', () => {
  const data: Record<string, string> = {
    [PLAN_KEY]: JSON.stringify({
      v: 1,
      tasks: [{ id: 'a' }, { id: 'b', repeat: { every: 'weekly' } }],
      events: [],
      habits: [{ id: 'h', days: {} }],
      avoidance: [{ id: 'x', days: { '2026-12-15': true } }],
    }),
    [FINANCE_KEY]: '{"categories":[],"expenses":[]}',
    [THEME_KEY]: 'dark',
  };
  assert.deepEqual(
    stepsDoneNow(key => data[key] ?? null),
    ['task', 'habit', 'repeat', 'dark']
  );
  assert.deepEqual(
    stepsDoneNow(() => null),
    []
  );
  assert.deepEqual(
    stepsDoneNow(() => 'not json'),
    []
  );
});

test('the checklist is on after the cards or Show, and off after a later Hide or Close', () => {
  assert.equal(checklistOn({}), false);
  assert.equal(checklistOn({ tour: 5 }), true);
  assert.equal(checklistOn({ tour: 5, list: { start: 5, hidden: 6 } }), false);
  // A later replay of the cards does not bring a hidden checklist back.
  assert.equal(checklistOn({ tour: 9, list: { start: 5, hidden: 6 } }), false);
  assert.equal(checklistOn({ tour: 9, list: { start: 5, hidden: 6, shown: 7 } }), true);
  assert.equal(checklistOn({ list: { shown: 7, closed: 8 } }), false);
  assert.equal(checklistOn({ bar: 3 }), false);
  // Ticks and Hide from two devices merge.
  const merged = readWelcome(
    mergeWelcome('{"list":{"done":{"task":1},"hidden":4}}', '{"list":{"done":{"dark":2}}}')
  );
  assert.deepEqual(merged.list?.done, { task: 1, dark: 2 });
  assert.equal(merged.list?.hidden, 4);
});
