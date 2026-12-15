import { debtBalance, validateDebts, type Debt, type DebtPayment } from './debt';
import {
  cents,
  isMoney,
  readFinance,
  type Expense,
  type FinanceCategory,
  type FinanceData,
} from './finance';

const colors = new Map([
  ['c1', 'coral'],
  ['c2', 'blue'],
  ['c3', 'green'],
  ['c4', 'purple'],
  ['c5', 'gold'],
  ['c6', 'teal'],
  ['c7', 'rose'],
  ['c8', 'slate'],
]);

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('The export has an invalid financial record.');
  return value as Record<string, unknown>;
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value))
    throw new Error('Use a JSON export from Settings in the original Mizan planner.');
  return value;
}

function string(value: unknown): string {
  if (typeof value !== 'string') throw new Error('The export contains an invalid text field.');
  return value;
}

function amount(value: unknown) {
  if (typeof value !== 'number' || !isMoney(value))
    throw new Error('The export contains an invalid monetary amount.');
  return value;
}

function parseExport(raw: string, currency: string) {
  if (raw.length > 8_000_000) throw new Error('This export is too large to import.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Paste the complete JSON from the original planner.');
  }
  const root = object(parsed);
  const settings = object(root.settings);
  if (settings.currency !== currency)
    throw new Error('Set Mizan to the same currency as the export before importing.');
  return root;
}

export function legacyExpenses(
  raw: string,
  currency: string,
  current: FinanceData,
  useLegacyCategories: boolean
) {
  const finance = object(parseExport(raw, currency).finance);
  const legacyCategoryIds = new Set<string>();
  const existingCategories = useLegacyCategories ? [] : current.categories;
  const usedNames = new Set(existingCategories.map(category => category.name.trim().toLowerCase()));
  const categories: FinanceCategory[] = list(finance.cats).map(value => {
    const category = object(value);
    const id = string(category.id);
    const name = string(category.name).trim();
    const color = colors.get(string(category.color));
    if (
      !id ||
      !name ||
      !color ||
      legacyCategoryIds.has(id) ||
      existingCategories.some(item => item.id === id)
    ) {
      throw new Error(
        'The export contains a category with invalid fields or a conflicting identifier.'
      );
    }
    legacyCategoryIds.add(id);
    let label = name;
    let suffix = 1;
    while (usedNames.has(label.toLowerCase())) {
      const addition = suffix === 1 ? ' (legacy)' : ' (legacy ' + suffix + ')';
      label = name.slice(0, 80 - addition.length) + addition;
      suffix++;
    }
    usedNames.add(label.toLowerCase());
    return { id, name: label, color };
  });
  const expenses: Expense[] = list(finance.expenses).map(value => {
    const record = object(value);
    const title = string(record.title).trim();
    const categoryId = string(record.cat);
    if (!legacyCategoryIds.has(categoryId))
      throw new Error('An exported expense refers to a missing category.');
    return {
      id: string(record.id),
      date: string(record.date),
      title,
      categoryId,
      amount: amount(record.amount),
      sadaqah: /^sadaqah · /i.test(title),
    };
  });
  const salary = amount(finance.salary ?? 0);
  const allowance = amount(finance.allowance ?? 0);
  const legacyIncome = { salary, allowance };
  const next = readFinance(
    JSON.stringify({
      ...current,
      categories: [...existingCategories, ...categories],
      expenses: [...current.expenses, ...expenses],
      legacyIncome,
      legacyImported: true,
    })
  );
  const total = expenses.reduce((sum, expense) => sum + cents(expense.amount), 0);
  return {
    next,
    categoryCount: categories.length,
    expenseCount: expenses.length,
    total,
    charityCopies: expenses.filter(expense => expense.sadaqah),
    income: cents(salary) + cents(allowance),
  };
}

export function legacyDebts(raw: string, currency: string, current: Debt[]) {
  const imported: Debt[] = list(parseExport(raw, currency).debts).map(value => {
    const debt = object(value);
    const payments: DebtPayment[] = list(debt.pays).map(value => {
      const payment = object(value);
      return {
        id: string(payment.id),
        date: string(payment.date),
        amount: amount(payment.amount),
        direction: 'paid',
        note: string(payment.note ?? ''),
      };
    });
    const date = string(debt.date);
    return {
      id: string(debt.id),
      person: string(debt.name).trim(),
      borrowed: amount(debt.amount),
      given: amount(debt.lent ?? 0),
      date,
      createdAt: date,
      note: string(debt.note ?? ''),
      payments,
    };
  });
  const next = validateDebts([...current, ...imported]);
  let owed = 0;
  let receivable = 0;
  let paymentCount = 0;
  for (const debt of imported) {
    const balance = debtBalance(debt);
    owed += Math.max(0, balance);
    receivable += Math.max(0, -balance);
    paymentCount += debt.payments.length;
  }
  return { next, debtCount: imported.length, paymentCount, owed, receivable };
}
