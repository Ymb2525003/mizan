import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  debtBalance,
  repaymentProgress,
  validateDebts,
  type Debt,
} from '../../app/dashboard/_lib/debt';

const debt = (extra: Partial<Debt> = {}): Debt => ({
  id: 'd1',
  person: 'Ali',
  borrowed: 100,
  given: 0,
  date: '2026-12-01',
  note: '',
  payments: [],
  ...extra,
});

test('payments made lower what I owe; money received raises it (in cents)', () => {
  const owed = debt({
    payments: [
      { id: 'p1', direction: 'paid', amount: 30.1, date: '2026-12-02', note: '' },
      { id: 'p2', direction: 'received', amount: 0.2, date: '2026-12-03', note: '' },
    ],
  });
  assert.equal(debtBalance(owed), 7010);
  assert.equal(debtBalance(owed, 'p1'), 10020);
});

test('a debt given to someone counts the other way', () => {
  const lent = debt({
    borrowed: 0,
    given: 50,
    payments: [{ id: 'p1', direction: 'received', amount: 20, date: '2026-12-02', note: '' }],
  });
  assert.equal(debtBalance(lent), -3000);
  assert.equal(repaymentProgress(lent, debtBalance(lent)), 40);
});

test('progress is 100% when settled and 0% when overpaid past zero', () => {
  assert.equal(repaymentProgress(debt(), 0), 100);
  assert.equal(repaymentProgress(debt(), 5000), 50);
  assert.equal(repaymentProgress(debt(), -100), 0);
});

test('saved debts with a repeated id or an impossible date are refused', () => {
  assert.equal(validateDebts([debt()]).length, 1);
  assert.throws(() => validateDebts([debt(), debt()]));
  assert.throws(() => validateDebts([debt({ date: '2026-02-30' })]));
  assert.throws(() => validateDebts([debt({ borrowed: 0, given: 0 })]));
});
