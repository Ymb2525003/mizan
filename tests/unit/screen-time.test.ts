import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  appsOnDay,
  changePastMinutes,
  type ScreenTimeData,
} from '../../app/dashboard/_lib/screen-time';

// BUG-046: a missed day can be filled in later.
const base: ScreenTimeData = {
  day: '2026-12-15',
  limit: 60,
  bedtime: '22:30',
  apps: [
    { id: 'ig', name: 'Instagram', minutes: 10 },
    { id: 'yt', name: 'YouTube', minutes: 0 },
  ],
  totals: { '2026-12-13': 30, '2026-12-10': 20 },
  appHistory: {
    '2026-12-13': [
      { id: 'ig', name: 'Instagram', minutes: 20 },
      { id: 'tt', name: 'TikTok', minutes: 10 },
    ],
  },
};

test('an earlier day lists tracked apps, apps used then, and an unexplained total as Other', () => {
  assert.deepEqual(
    appsOnDay(base, '2026-12-13').map(app => [app.name, app.minutes]),
    [
      ['Instagram', 20],
      ['YouTube', 0],
      ['TikTok', 10],
    ]
  );
  assert.deepEqual(
    appsOnDay(base, '2026-12-10').map(app => [app.name, app.minutes]),
    [
      ['Instagram', 0],
      ['YouTube', 0],
      ['Other', 20],
    ]
  );
});

test('minutes added to a missed day update its total and keep today as it is', () => {
  const next = changePastMinutes(base, '2026-12-14', base.apps[1], 15);
  assert.equal(next.totals['2026-12-14'], 15);
  assert.deepEqual(next.appHistory?.['2026-12-14'], [{ id: 'yt', name: 'YouTube', minutes: 15 }]);
  assert.deepEqual(next.apps, base.apps);
  const edited = changePastMinutes(base, '2026-12-13', base.apps[0], -5);
  assert.equal(edited.totals['2026-12-13'], 25);
  const fromTotal = changePastMinutes(base, '2026-12-10', base.apps[0], 5);
  assert.equal(fromTotal.totals['2026-12-10'], 25);
  assert.equal(fromTotal.appHistory?.['2026-12-10']?.length, 2);
});

test('a day taken back to zero is removed; today, the future and a 24-hour day are refused', () => {
  const once = changePastMinutes(base, '2026-12-14', base.apps[1], 5);
  const back = changePastMinutes(once, '2026-12-14', base.apps[1], -5);
  assert.equal(back.totals['2026-12-14'], undefined);
  assert.equal(back.appHistory?.['2026-12-14'], undefined);
  assert.equal(changePastMinutes(base, '2026-12-15', base.apps[0], 5), base);
  assert.equal(changePastMinutes(base, '2026-12-16', base.apps[0], 5), base);
  const full = changePastMinutes(base, '2026-12-13', base.apps[1], 5000);
  assert.equal(full.totals['2026-12-13'], 1440);
});
