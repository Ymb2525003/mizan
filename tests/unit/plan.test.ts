import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  monday,
  readPlan,
  repeatingBetween,
  repeatsOn,
  tasksOnDay,
  type Task,
} from '../../app/dashboard/_lib/plan';

const task = (extra: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Read',
  date: '2026-12-14', // a Monday
  time: '',
  tag: 'Personal',
  description: '',
  done: false,
  ...extra,
});

test('addDays crosses month, year and leap-day boundaries', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('monday returns the Monday of the same week, also for a Sunday', () => {
  assert.equal(monday('2026-12-14'), '2026-12-14');
  assert.equal(monday('2026-12-20'), '2026-12-14');
  assert.equal(monday('2027-01-01'), '2026-12-28');
});

test('a single task shows on its own day only', () => {
  assert.equal(repeatsOn(task(), '2026-12-14'), true);
  assert.equal(repeatsOn(task(), '2026-12-15'), false);
});

test('a daily task starts on its date and stops after "until"', () => {
  const daily = task({ repeat: { every: 'daily', until: '2026-12-16' } });
  assert.equal(repeatsOn(daily, '2026-12-13'), false);
  assert.equal(repeatsOn(daily, '2026-12-14'), true);
  assert.equal(repeatsOn(daily, '2026-12-16'), true);
  assert.equal(repeatsOn(daily, '2026-12-17'), false);
});

test('a skipped day ("only this one" removed) is not shown', () => {
  const daily = task({ repeat: { every: 'daily', skip: ['2026-12-15'] } });
  assert.equal(repeatsOn(daily, '2026-12-15'), false);
  assert.equal(repeatsOn(daily, '2026-12-16'), true);
});

test('weekdays skips Saturday and Sunday; weekly keeps the first weekday', () => {
  const weekdays = task({ repeat: { every: 'weekdays' } });
  assert.deepEqual(
    ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'].map(d => repeatsOn(weekdays, d)),
    [true, false, false, true]
  );
  const weekly = task({ repeat: { every: 'weekly' } });
  assert.equal(repeatsOn(weekly, '2026-12-21'), true);
  assert.equal(repeatsOn(weekly, '2026-12-22'), false);
});

test('each day of a repeating task has its own id and its own tick', () => {
  const daily = task({ repeat: { every: 'daily', done: ['2026-12-15'] } });
  const [monday14] = tasksOnDay([daily], '2026-12-14');
  const [tuesday15] = tasksOnDay([daily], '2026-12-15');
  assert.equal(monday14.id, 't1@2026-12-14');
  assert.equal(monday14.series, 't1');
  assert.equal(monday14.done, false);
  assert.equal(tuesday15.done, true);
});

test('repeatingBetween lists repeating days only, in the range, inclusive', () => {
  const weekly = task({ repeat: { every: 'weekly' } });
  const single = task({ id: 't2' });
  const days = repeatingBetween([weekly, single], '2026-12-14', '2027-01-04').map(t => t.date);
  assert.deepEqual(days, ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04']);
});

test('readPlan refuses saved data it cannot trust instead of guessing', () => {
  assert.deepEqual(readPlan(null).tasks, []);
  const plan = (tasks: unknown[]) =>
    JSON.stringify({ v: 1, tasks, events: [], habits: [], avoidance: [] });
  assert.equal(readPlan(plan([task({ repeat: { every: 'daily' } })])).tasks.length, 1);
  assert.throws(() => readPlan(plan([{ ...task(), repeat: { every: 'monthly' } }])));
  assert.throws(() => readPlan(plan([{ ...task(), repeat: { every: 'daily', until: '15/12' } }])));
  assert.throws(() => readPlan(JSON.stringify({ v: 2, tasks: [] })));
});
