export const FINANCE_KEY = 'mizan.preview.finance.v1';

export type FinanceCategory = { id: string; name: string; color: string };
export type Expense = { id: string; date: string; title: string; categoryId: string; amount: number; sadaqah: boolean };
export type FinanceData = { categories: FinanceCategory[]; expenses: Expense[] };

export const categoryColors = ['rose', 'green', 'blue', 'gold', 'purple', 'teal', 'coral', 'slate'] as const;
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function isCalendarDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
const isId = (value: unknown) => typeof value === 'string' && value.length > 0 && value.length <= 200;
const isAmount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1_000_000 && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
function isCategory(value: unknown): value is FinanceCategory {
  return isRecord(value) && isId(value.id) && typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 80 && typeof value.color === 'string' && categoryColors.includes(value.color as (typeof categoryColors)[number]);
}
function isExpense(value: unknown): value is Expense {
  return isRecord(value) && isId(value.id) && isCalendarDate(value.date) && typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= 200 && isId(value.categoryId) && isAmount(value.amount) && typeof value.sadaqah === 'boolean';
}
export function readFinance(): FinanceData {
  const raw = localStorage.getItem(FINANCE_KEY);
  if (raw === null) return { categories: [], expenses: [] };
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || !Array.isArray(value.categories) || !Array.isArray(value.expenses) || !value.categories.every(isCategory) || !value.expenses.every(isExpense)) throw new Error('Invalid finance data');
  const data = value as FinanceData, categoryIds = data.categories.map((category) => category.id), expenseIds = data.expenses.map((expense) => expense.id);
  if (new Set(categoryIds).size !== categoryIds.length || new Set(expenseIds).size !== expenseIds.length || data.categories.some((category) => data.categories.filter((other) => other.name.trim().toLocaleLowerCase() === category.name.trim().toLocaleLowerCase()).length > 1) || data.expenses.some((expense) => !categoryIds.includes(expense.categoryId))) throw new Error('Invalid finance data');
  return data;
}
export function localMonth(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; }
export function shiftMonth(month: string, offset: number) { const [year, monthNumber] = month.split('-').map(Number); const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1)); return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`; }
