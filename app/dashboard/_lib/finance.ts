export const FINANCE_KEY = 'mizan.preview.finance.v1';

export type FinanceCategory = { id: string; name: string; color: string };
export type Expense = {
  id: string;
  date: string;
  title: string;
  categoryId: string;
  amount: number;
  sadaqah: boolean;
};
export type FinanceData = {
  categories: FinanceCategory[];
  expenses: Expense[];
  income?: Record<string, number>;
  charityCategoryId?: string;
  legacyIncome?: { salary: number; allowance: number };
  legacyImported?: boolean;
  balanceStart?: BalanceStart;
};

export const categoryColors = [
  'rose',
  'green',
  'blue',
  'gold',
  'purple',
  'teal',
  'coral',
  'slate',
] as const;
const defaultCategories = [
  ['Housing', 'coral'],
  ['Food', 'green'],
  ['Transport', 'blue'],
  ['Bills', 'gold'],
  ['Tech', 'teal'],
  ['Fitness', 'purple'],
  ['Charity', 'rose'],
  ['Personal', 'slate'],
];
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-'))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const isId = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= 200;
export const cents = (amount: number) => Math.round(amount * 100);
export const isMoney = (value: unknown, minimum = 0) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= minimum &&
  value <= 1_000_000 &&
  Math.abs(value * 100 - cents(value)) < 0.000001;
/**
 * The balance the person typed in ("what my bank shows today") and the day they typed it.
 * `counted` is what that day's entries already added or took away when it was saved, so
 * entries logged later on the same day still count once and earlier ones are not counted twice.
 */
export type BalanceStart = { date: string; amount: number; counted: number };

const isSignedMoney = (value: unknown) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  Math.abs(value) <= 10_000_000 &&
  Math.abs(value * 100 - cents(value)) < 0.000001;

export function isBalanceStart(value: unknown): value is BalanceStart {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    isCalendarDate((value as BalanceStart).date) &&
    isSignedMoney((value as BalanceStart).amount) &&
    isSignedMoney((value as BalanceStart).counted)
  );
}

function isCategory(value: unknown): value is FinanceCategory {
  return (
    isRecord(value) &&
    isId(value.id) &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    value.name.length <= 80 &&
    typeof value.color === 'string' &&
    categoryColors.includes(value.color as (typeof categoryColors)[number])
  );
}
function isExpense(value: unknown): value is Expense {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isCalendarDate(value.date) &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    isId(value.categoryId) &&
    isMoney(value.amount, 0.01) &&
    typeof value.sadaqah === 'boolean'
  );
}
export function readFinance(raw = localStorage.getItem(FINANCE_KEY)): FinanceData {
  if (raw === null)
    return {
      categories: defaultCategories.map(([name, color]) => ({
        id: `default:${name.toLowerCase()}`,
        name,
        color,
      })),
      expenses: [],
    };
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    !Array.isArray(value.categories) ||
    !Array.isArray(value.expenses) ||
    !value.categories.every(isCategory) ||
    !value.expenses.every(isExpense)
  )
    throw new Error('Invalid finance data');
  if (
    value.income !== undefined &&
    (!isRecord(value.income) ||
      !Object.entries(value.income).every(
        ([month, amount]) => isCalendarDate(`${month}-01`) && isMoney(amount)
      ))
  )
    throw new Error('Invalid monthly income');
  if (
    value.legacyIncome !== undefined &&
    (!isRecord(value.legacyIncome) ||
      !isMoney(value.legacyIncome.salary) ||
      !isMoney(value.legacyIncome.allowance))
  )
    throw new Error('Invalid legacy income');
  if (value.legacyImported !== undefined && typeof value.legacyImported !== 'boolean')
    throw new Error('Invalid finance data');
  if (value.balanceStart !== undefined && !isBalanceStart(value.balanceStart))
    throw new Error('Invalid balance');
  const data = value as FinanceData,
    categoryIds = data.categories.map(category => category.id),
    expenseIds = data.expenses.map(expense => expense.id);
  if (
    new Set(categoryIds).size !== categoryIds.length ||
    new Set(expenseIds).size !== expenseIds.length ||
    data.categories.some(
      category =>
        data.categories.filter(
          other =>
            other.name.trim().toLocaleLowerCase() === category.name.trim().toLocaleLowerCase()
        ).length > 1
    ) ||
    data.expenses.some(expense => !categoryIds.includes(expense.categoryId))
  )
    throw new Error('Invalid finance data');
  if (data.charityCategoryId !== undefined && !categoryIds.includes(data.charityCategoryId))
    throw new Error('Invalid Charity category');
  return data;
}

export function writeFinancialSnapshot(key: string, expected: string | null, raw: string) {
  function write() {
    if (localStorage.getItem(key) !== expected) return false;
    localStorage.setItem(key, raw);
    return true;
  }
  return navigator.locks ? navigator.locks.request(key, write) : Promise.resolve(write());
}
export function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
export function financeDays(month: string, today: string) {
  const current = today.slice(0, 7);
  if (month > current) return 0;
  if (month === current) return Number(today.slice(8));
  const end = new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`);
  end.setUTCDate(0);
  return end.getUTCDate();
}
