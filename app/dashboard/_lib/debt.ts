import { isCalendarDate, isMoney, cents } from './finance';

export const DEBT_KEY = 'mizan.preview.debt.v1';
/** Sent in this tab after debts are saved, so Expenses can update its Balance at once. */
export const DEBT_CHANGED = 'mizan:debt-changed';
export type PaymentDirection = 'paid' | 'received';
export type DebtPayment = {
  id: string;
  direction: PaymentDirection;
  amount: number;
  date: string;
  note: string;
};
export type Debt = {
  id: string;
  person: string;
  borrowed: number;
  given: number;
  date: string;
  createdAt?: string;
  note: string;
  payments: DebtPayment[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const validId = (id: unknown): id is string =>
  typeof id === 'string' && id.trim().length > 0 && id.length <= 200;
const validNote = (note: unknown): note is string =>
  typeof note === 'string' && note.length <= 1000;

function validPayment(value: unknown): value is DebtPayment {
  return (
    isRecord(value) &&
    validId(value.id) &&
    (value.direction === 'paid' || value.direction === 'received') &&
    isMoney(value.amount, 0.01) &&
    isCalendarDate(value.date) &&
    validNote(value.note)
  );
}

export function validDebt(value: unknown): value is Debt {
  return (
    isRecord(value) &&
    validId(value.id) &&
    typeof value.person === 'string' &&
    value.person.trim().length > 0 &&
    value.person.length <= 200 &&
    isMoney(value.borrowed) &&
    isMoney(value.given) &&
    (Number(value.borrowed) > 0 || Number(value.given) > 0) &&
    isCalendarDate(value.date) &&
    (value.createdAt === undefined || isCalendarDate(value.createdAt)) &&
    validNote(value.note) &&
    Array.isArray(value.payments) &&
    value.payments.every(validPayment) &&
    new Set(value.payments.map(payment => payment.id)).size === value.payments.length
  );
}

export function validateDebts(value: unknown): Debt[] {
  if (
    !Array.isArray(value) ||
    !value.every(validDebt) ||
    new Set(value.map(debt => debt.id)).size !== value.length
  ) {
    throw new Error('Invalid debt data');
  }
  return value;
}

export function readDebtData(raw: string | null) {
  const value: unknown = raw === null ? [] : JSON.parse(raw);
  if (isRecord(value) && value.legacyImported === true)
    return { debts: validateDebts(value.debts), legacyImported: true };
  return { debts: validateDebts(value), legacyImported: false };
}

export function debtBalance(debt: Debt, omitPayment?: string) {
  const principal = cents(debt.borrowed) - cents(debt.given);
  return debt.payments.reduce(
    (balance, payment) =>
      payment.id === omitPayment
        ? balance
        : balance + cents(payment.amount) * (payment.direction === 'paid' ? -1 : 1),
    principal
  );
}

export function repaymentProgress(debt: Debt, balance: number) {
  if (!balance) return 100;
  const principal = cents(debt.borrowed) - cents(debt.given);
  if (!principal || Math.sign(principal) !== Math.sign(balance)) return 0;
  return Math.max(0, (1 - Math.abs(balance / principal)) * 100);
}

/**
 * Money that moved because of debts in one month (YYYY-MM), in cents, like a bank account:
 * borrowing adds, lending takes away, a repayment you receive adds and one you make takes away.
 */
export function debtMoneyInMonth(debts: Debt[], month: string) {
  let borrowed = 0;
  let lent = 0;
  let received = 0;
  let repaid = 0;
  for (const debt of debts) {
    if (debt.date.startsWith(month)) {
      borrowed += cents(debt.borrowed);
      lent += cents(debt.given);
    }
    for (const payment of debt.payments)
      if (payment.date.startsWith(month)) {
        if (payment.direction === 'received') received += cents(payment.amount);
        else repaid += cents(payment.amount);
      }
  }
  return { borrowed, lent, received, repaid, net: borrowed - lent + received - repaid };
}
