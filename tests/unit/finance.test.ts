import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cents,
  financeDays,
  isCalendarDate,
  isMoney,
  shiftMonth,
} from '../../app/dashboard/_lib/finance';

test('shiftMonth moves across year ends in both directions', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-03', -14), '2025-01');
});

test('financeDays counts days so far: 0 for a future month, today for this month, full length before', () => {
  assert.equal(financeDays('2027-01', '2026-12-15'), 0);
  assert.equal(financeDays('2026-12', '2026-12-15'), 15);
  assert.equal(financeDays('2026-11', '2026-12-15'), 30);
  assert.equal(financeDays('2028-02', '2028-03-01'), 29);
  assert.equal(financeDays('2026-02', '2026-03-01'), 28);
});

test('isCalendarDate accepts real dates only', () => {
  assert.equal(isCalendarDate('2028-02-29'), true);
  assert.equal(isCalendarDate('2026-02-29'), false);
  assert.equal(isCalendarDate('2026-13-01'), false);
  assert.equal(isCalendarDate('0000-01-01'), false);
  assert.equal(isCalendarDate('15/12/2026'), false);
});

test('money keeps whole cents and stays within limits', () => {
  assert.equal(cents(0.1) + cents(0.2), cents(0.3));
  assert.equal(isMoney(12.34), true);
  assert.equal(isMoney(12.345), false);
  assert.equal(isMoney(-1), false);
  assert.equal(isMoney(0, 0.01), false);
  assert.equal(isMoney(1_000_000.01), false);
  assert.equal(isMoney(Number.NaN), false);
});
