import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carriedBalance, debtsOwedAt, lastDay, moneyMoved } from '../../app/dashboard/_lib/balance';
import { debtMoneyInMonth, type Debt } from '../../app/dashboard/_lib/debt';
import { readFinance } from '../../app/dashboard/_lib/finance';

const debt = (extra: Partial<Debt> = {}): Debt => ({
  id: 'd1',
  person: 'Ali',
  borrowed: 0,
  given: 0,
  date: '2026-12-05',
  note: '',
  payments: [],
  ...extra,
});
const expense = (date: string, amount: number) => ({ date, amount });
const noIncome = () => undefined;

test('lastDay gives the last calendar day, leap years included', () => {
  assert.equal(lastDay('2026-12'), '2026-12-31');
  assert.equal(lastDay('2028-02'), '2028-02-29');
  assert.equal(lastDay('2027-02'), '2027-02-28');
});

test('debt money in a month: borrowing and money back add, lending and repaying take away', () => {
  const debts = [
    debt({
      borrowed: 100,
      payments: [{ id: 'p1', direction: 'paid', amount: 30, date: '2027-01-02', note: '' }],
    }),
    debt({
      id: 'd2',
      given: 50,
      date: '2026-12-08',
      payments: [{ id: 'p2', direction: 'received', amount: 20, date: '2026-12-09', note: '' }],
    }),
  ];
  assert.deepEqual(debtMoneyInMonth(debts, '2026-12'), {
    borrowed: 10000,
    lent: 5000,
    received: 2000,
    repaid: 0,
    net: 7000,
  });
  assert.equal(debtMoneyInMonth(debts, '2027-01').net, -3000);
});

test('money moved counts expenses, debts and repayments inside the dates only', () => {
  const debts = [
    debt({
      borrowed: 20,
      payments: [{ id: 'p1', direction: 'paid', amount: 5, date: '2026-12-20', note: '' }],
    }),
  ];
  const expenses = [expense('2026-12-04', 1), expense('2026-12-05', 2.5), expense('2027-01-01', 9)];
  assert.equal(moneyMoved(expenses, debts, '2026-12-05', '2026-12-31'), 2000 - 250 - 500);
  assert.equal(moneyMoved(expenses, debts, '2026-12-06', '2026-12-19'), 0);
});

test('no balance before it is set, or in months before the day it was set', () => {
  assert.equal(carriedBalance(undefined, '2026-12', noIncome, [], []), undefined);
  const start = { date: '2026-12-10', amount: 40, counted: 0 };
  assert.equal(carriedBalance(start, '2026-11', noIncome, [], []), undefined);
});

test('the bank example: 40 set, borrow 20, spend 30, pay back 20, then next month income', () => {
  const start = { date: '2026-12-10', amount: 40, counted: 0 };
  const debts = [
    debt({
      borrowed: 20,
      date: '2026-12-11',
      payments: [{ id: 'p1', direction: 'paid', amount: 20, date: '2026-12-20', note: '' }],
    }),
  ];
  const expenses = [expense('2026-12-12', 30)];
  // Income is in cents. December's income is already inside the 40 typed on 10 December, so it is not added.
  const income = (month: string) => ({ '2026-12': 50000, '2027-01': 100000 })[month];
  assert.deepEqual(carriedBalance(start, '2026-12', income, expenses, debts), {
    opening: 4000,
    closing: 1000,
    change: -3000,
    startMonth: '2026-12',
  });
  assert.deepEqual(carriedBalance(start, '2027-01', income, expenses, debts), {
    opening: 1000,
    closing: 101000,
    change: 100000,
    startMonth: '2026-12',
  });
  // A month with no income or entries carries the balance on unchanged.
  assert.equal(carriedBalance(start, '2027-02', income, expenses, debts)?.closing, 101000);
});

test('debts across months: borrow in one month, repay in the next, totals stay right', () => {
  const start = { date: '2026-11-10', amount: 500, counted: 0 };
  const debts = [
    debt({
      borrowed: 50,
      date: '2026-11-20',
      payments: [{ id: 'p1', direction: 'paid', amount: 50, date: '2026-12-05', note: '' }],
    }),
  ];
  const expenses = [expense('2026-11-15', 120), expense('2026-12-10', 351.4)];
  const income = (month: string) => (month === '2026-12' ? 100000 : undefined);
  assert.equal(carriedBalance(start, '2026-11', income, expenses, debts)?.closing, 43000);
  const december = carriedBalance(start, '2026-12', income, expenses, debts);
  assert.equal(december?.opening, 43000);
  assert.equal(december?.closing, 43000 + 100000 - 35140 - 5000);
});

test('entries logged earlier on the day the balance is set are not counted twice', () => {
  const expenses = [expense('2026-12-10', 15), expense('2026-12-10', 5)];
  // When the balance was saved, the 15 lunch was already logged (counted −15); the 5 came later.
  const start = { date: '2026-12-10', amount: 100, counted: -15 };
  assert.equal(carriedBalance(start, '2026-12', noIncome, expenses, [])?.closing, 9500);
});

test('what is still owed is worked out at the end of a given day', () => {
  const debts = [
    debt({
      borrowed: 100,
      payments: [{ id: 'p1', direction: 'paid', amount: 40, date: '2027-01-03', note: '' }],
    }),
    debt({ id: 'd2', given: 30, date: '2026-12-20' }),
    debt({ id: 'd3', borrowed: 10, date: '2027-02-01' }),
  ];
  assert.deepEqual(debtsOwedAt(debts, '2026-12-31'), { owe: 10000, owed: 3000 });
  assert.deepEqual(debtsOwedAt(debts, '2027-01-31'), { owe: 6000, owed: 3000 });
  assert.deepEqual(debtsOwedAt(debts, '2026-12-04'), { owe: 0, owed: 0 });
});

test('finance data keeps a valid set balance and rejects a broken one', () => {
  const data = (balanceStart: unknown) =>
    JSON.stringify({ categories: [], expenses: [], balanceStart });
  assert.deepEqual(
    readFinance(data({ date: '2026-12-10', amount: -12.5, counted: 3 })).balanceStart,
    {
      date: '2026-12-10',
      amount: -12.5,
      counted: 3,
    }
  );
  for (const broken of [
    { date: '2026-13-01', amount: 1, counted: 0 },
    { date: '2026-12-10', amount: 1.001, counted: 0 },
    { date: '2026-12-10', amount: '40', counted: 0 },
    { date: '2026-12-10', amount: 40 },
    [],
  ])
    assert.throws(() => readFinance(data(broken)), /Invalid balance/);
});
