import { cents, shiftMonth, type BalanceStart } from './finance';
import type { Debt } from './debt';

type Dated = { date: string; amount: number };

/** Money in (+) and out (−), in cents, from expenses and debts dated from `from` to `to`, both included. */
export function moneyMoved(expenses: Dated[], debts: Debt[], from: string, to: string) {
  const inRange = (date: string) => date >= from && date <= to;
  let total = 0;
  for (const expense of expenses) if (inRange(expense.date)) total -= cents(expense.amount);
  for (const debt of debts) {
    if (inRange(debt.date)) total += cents(debt.borrowed) - cents(debt.given);
    for (const payment of debt.payments)
      if (inRange(payment.date))
        total += cents(payment.amount) * (payment.direction === 'received' ? 1 : -1);
  }
  return total;
}

export const lastDay = (month: string) => {
  const end = new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`);
  end.setUTCDate(0);
  return end.toISOString().slice(0, 10);
};

/**
 * A bank-style balance carried from month to month, in cents. It starts from the balance
 * the person set; the income of each later month is added and every expense, debt and
 * repayment dated from that day on moves it. Months before the set day have no balance.
 */
export function carriedBalance(
  start: BalanceStart | undefined,
  month: string,
  incomeFor: (month: string) => number | undefined,
  expenses: Dated[],
  debts: Debt[]
) {
  if (!start) return undefined;
  const startMonth = start.date.slice(0, 7);
  if (month < startMonth) return undefined;
  const base = cents(start.amount) - cents(start.counted);
  const closingOf = (target: string) => {
    let total = base + moneyMoved(expenses, debts, start.date, lastDay(target));
    for (let next = shiftMonth(startMonth, 1); next <= target; next = shiftMonth(next, 1))
      total += incomeFor(next) ?? 0;
    return total;
  };
  const opening = month === startMonth ? cents(start.amount) : closingOf(shiftMonth(month, -1));
  const closing = closingOf(month);
  return { opening, closing, change: closing - opening, startMonth };
}

/** What you still owe and what is still owed to you at the end of a day, in cents. */
export function debtsOwedAt(debts: Debt[], day: string) {
  let owe = 0;
  let owed = 0;
  for (const debt of debts) {
    if (debt.date > day) continue;
    let balance = cents(debt.borrowed) - cents(debt.given);
    for (const payment of debt.payments)
      if (payment.date <= day)
        balance += cents(payment.amount) * (payment.direction === 'paid' ? -1 : 1);
    if (balance > 0) owe += balance;
    else owed -= balance;
  }
  return { owe, owed };
}
