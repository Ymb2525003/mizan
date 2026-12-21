'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError, type FieldError } from './use-field-error';
import LegacyFinanceDialog from './legacy-finance-dialog';
import {
  categoryColors,
  cents,
  FINANCE_KEY,
  financeDays,
  isCalendarDate,
  isMoney,
  readFinance,
  shiftMonth,
  writeFinancialSnapshot,
  type Expense,
  type FinanceCategory,
  type FinanceData,
} from '../_lib/finance';
import { legacyExpenses } from '../_lib/legacy-finance';
import { DEBT_CHANGED, DEBT_KEY, debtMoneyInMonth, readDebtData, type Debt } from '../_lib/debt';
import { carriedBalance, debtsOwedAt, lastDay, moneyMoved } from '../_lib/balance';
import {
  localDate,
  readSpirituality,
  SADAQAH_CHANGED,
  SPIRITUALITY_KEY,
  type SadaqahEntry,
} from '../_lib/spirituality';
import './finance.css';
import {
  BookOpen,
  CalendarDays,
  Minus,
  Pencil,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';

const linkedCategory = { id: 'spirituality:sadaqah', name: 'Charity', color: 'rose' };
type LedgerExpense = Expense & { source?: 'spirituality' };
type FinanceDialog =
  | { kind: 'income' | 'import' | 'balance' }
  | { kind: 'category'; item?: FinanceCategory }
  | { kind: 'expense'; item: Expense }
  | { kind: 'delete-category'; item: FinanceCategory }
  | { kind: 'delete-expense'; item: Expense };

const monthFormat = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortMonthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const calendarDate = (date: string) => new Date(date + 'T00:00:00Z');
const totalCents = (expenses: Expense[]) =>
  expenses.reduce((total, item) => total + cents(item.amount), 0);

export function FinanceStat({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone?: 'good' | 'bad';
}) {
  return (
    <>
      <span className="finance-stat-label">
        {label}
        <span aria-hidden="true">{icon}</span>
      </span>
      <strong className="finance-stat-value" data-tone={tone}>
        {value}
      </strong>
      <span className="finance-stat-detail">{detail}</span>
    </>
  );
}

function ExpenseFields({
  date,
  item,
  categories,
  currency,
  categoryId,
  error,
}: {
  date: string;
  item?: Expense;
  categories: FinanceCategory[];
  currency: string;
  categoryId?: string;
  error: FieldError;
}) {
  return (
    <>
      <label>
        Date
        <input
          type="date"
          name="date"
          aria-label="Date"
          required
          defaultValue={item?.date ?? date}
          data-error="Choose the expense date"
          {...fieldProps(error, 'date')}
        />
        <FieldMessage error={error} name="date" />
      </label>
      <label>
        Description
        <input
          name="title"
          aria-label="Description"
          maxLength={200}
          required
          pattern={String.raw`.*\S.*`}
          placeholder="e.g. Groceries at Jaya Grocer"
          defaultValue={item?.title}
          data-error="Enter a description"
          data-initial-focus
          {...fieldProps(error, 'title')}
        />
        <FieldMessage error={error} name="title" />
      </label>
      <label>
        Category
        <select
          name="category"
          aria-label="Expense category"
          required
          defaultValue={item?.categoryId ?? categoryId ?? categories[0]?.id ?? ''}
          data-error="Choose a category"
          {...fieldProps(error, 'category')}
        >
          {!categories.length && <option value="">Choose a category</option>}
          {categories.map(category => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <FieldMessage error={error} name="category" />
      </label>
      <label>
        Amount ({currency})
        <input
          name="amount"
          aria-label={`Amount (${currency})`}
          type="number"
          min="0.01"
          max="1000000"
          step="0.01"
          inputMode="decimal"
          required
          placeholder="0.00"
          defaultValue={item?.amount}
          data-error="Enter an amount above 0, up to 1,000,000"
          {...fieldProps(error, 'amount')}
        />
        <FieldMessage error={error} name="amount" />
      </label>
    </>
  );
}

export default function FinanceEditor({
  currency,
  openSpirituality,
}: {
  currency: string;
  openSpirituality: () => void;
}) {
  const formatter = new Intl.NumberFormat('en-MY', { style: 'currency', currency });
  const money = (value: number) => formatter.format(value / 100);
  const currencyLabel = currency === 'MYR' ? 'RM' : currency;
  const [data, setData] = useState<FinanceData>();
  const snapshot = useRef<string | null>(null);
  const saving = useRef(false);
  const [today, setToday] = useState(localDate);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [linkedEntries, setLinkedEntries] = useState<SadaqahEntry[]>([]);
  const [linkedError, setLinkedError] = useState(false);
  const [debts, setDebts] = useState<Debt[] | null>([]);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [lastCategory, setLastCategory] = useState('');
  const [dialog, setDialog] = useState<FinanceDialog | null>(null);
  const [color, setColor] = useState<string>(categoryColors[0]);
  const [excludedLegacyExpenses, setExcludedLegacyExpenses] = useState<string[]>([]);
  const [error, setError] = useState('');
  const { error: quickError, check: checkQuick, clear: clearQuick } = useFieldError();
  const { error: dialogError, check: checkDialog, clear: clearDialog } = useFieldError();
  const [message, setMessage] = useState('');

  useEffect(() => {
    function refreshLinked() {
      try {
        setLinkedEntries(
          readSpirituality().sadaqah.filter(entry => entry.ledger && entry.amount > 0)
        );
        setLinkedError(false);
      } catch {
        setLinkedEntries([]);
        setLinkedError(true);
      }
    }
    // Debts are only read here (the Debt page owns them); unreadable debt data leaves them out.
    function refreshDebts() {
      try {
        setDebts(readDebtData(localStorage.getItem(DEBT_KEY)).debts);
      } catch {
        setDebts(null);
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === SPIRITUALITY_KEY || event.key === null) refreshLinked();
      if (event.key === DEBT_KEY || event.key === null) refreshDebts();
    }
    function refreshToday() {
      setToday(localDate());
    }
    const initial = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(FINANCE_KEY);
        const loaded = readFinance(raw);
        snapshot.current = raw;
        setData(loaded);
      } catch {
        setError('Finance data could not be read. Reload to try again.');
      }
      refreshLinked();
      refreshDebts();
      refreshToday();
    }, 0);
    const clock = window.setInterval(refreshToday, 60_000);
    window.addEventListener('focus', refreshToday);
    window.addEventListener('storage', onStorage);
    window.addEventListener(SADAQAH_CHANGED, refreshLinked);
    window.addEventListener(DEBT_CHANGED, refreshDebts);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(clock);
      window.removeEventListener('focus', refreshToday);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(SADAQAH_CHANGED, refreshLinked);
      window.removeEventListener(DEBT_CHANGED, refreshDebts);
    };
  }, []);

  async function persist(next: FinanceData, success: string) {
    if (saving.current) return false;
    saving.current = true;
    try {
      const raw = JSON.stringify(next);
      if (!(await writeFinancialSnapshot(FINANCE_KEY, snapshot.current, raw))) {
        setError('Finance changed in another tab. Reload before saving.');
        return false;
      }
      snapshot.current = raw;
      setData(next);
      setError('');
      setMessage(success);
      return true;
    } catch {
      setError('Finance changes could not be saved. Check browser storage.');
      return false;
    } finally {
      saving.current = false;
    }
  }

  function closeDialog() {
    setDialog(null);
    setError('');
    clearDialog();
  }
  function openDialog(next: FinanceDialog) {
    setError('');
    setMessage('');
    setDialog(next);
    clearDialog();
  }

  const currentMonth = today.slice(0, 7);
  const previousMonth = shiftMonth(month, -1);
  const monthLabel = monthFormat.format(calendarDate(month + '-01'));
  const quickDate = month === currentMonth ? today : month + '-01';

  if (!data)
    return (
      <section className="plan-page finance-page" aria-labelledby="finance-heading">
        <header className="plan-header">
          <div>
            <p>Financial · Expenses</p>
            <h1 id="finance-heading">{monthLabel}</h1>
          </div>
        </header>
        {error && <p role="alert">{error}</p>}
      </section>
    );

  const saved = data;
  const charity =
    saved.categories.find(category => category.id === saved.charityCategoryId) ??
    saved.categories.find(category => category.name.trim().toLowerCase() === 'charity');
  const projectedCategory = charity ?? linkedCategory;
  const categories =
    !charity && linkedEntries.length ? [...saved.categories, linkedCategory] : saved.categories;
  const categoriesById = new Map(categories.map(category => [category.id, category]));
  const expenses: LedgerExpense[] = [
    ...saved.expenses,
    ...linkedEntries.map((entry): LedgerExpense => ({
      id: entry.id,
      date: entry.date,
      title: entry.note ? 'Sadaqah · ' + entry.note : 'Sadaqah',
      categoryId: projectedCategory.id,
      amount: entry.amount,
      sadaqah: true,
      source: 'spirituality',
    })),
  ];
  const entryOrder = new Map(expenses.map((item, index) => [item, index]));
  const monthExpenses = expenses.filter(item => item.date.startsWith(month));
  const spent = totalCents(monthExpenses);
  const previousSpent = totalCents(expenses.filter(item => item.date.startsWith(previousMonth)));
  const comparison = previousSpent
    ? Math.round(((spent - previousSpent) / previousSpent) * 100)
    : null;
  const incomeFor = (target: string) => {
    const value = saved.income?.[target];
    return value !== undefined
      ? cents(value)
      : saved.legacyIncome
        ? cents(saved.legacyIncome.salary) + cents(saved.legacyIncome.allowance)
        : undefined;
  };
  const income = incomeFor(month);
  const remaining = income === undefined ? undefined : income - spent;
  // Balance, like a bank account. Once the person sets it ("what my bank shows today") it is
  // carried from month to month; before that it is this month's income, debts and spending.
  const debtList = debts ?? [];
  const balanceStart = saved.balanceStart;
  const carried = carriedBalance(balanceStart, month, incomeFor, expenses, debtList);
  const debtMoney = debtMoneyInMonth(debtList, month);
  const hasDebtMoney = Boolean(
    debtMoney.borrowed || debtMoney.lent || debtMoney.received || debtMoney.repaid
  );
  const balance = carried
    ? carried.closing
    : balanceStart || (income === undefined && !hasDebtMoney)
      ? undefined
      : (income ?? 0) - spent + debtMoney.net;
  const signed = (value: number) => (value < 0 ? '−' : '+') + money(Math.abs(value));
  const owedAt = debtsOwedAt(debtList, lastDay(month));
  const balanceDetail = [
    carried
      ? month === carried.startMonth
        ? 'Set to ' +
          money(carried.opening) +
          ' on ' +
          dateFormat.format(calendarDate(balanceStart!.date)) +
          (carried.change ? ' · ' + signed(carried.change) + ' since' : '')
        : money(carried.opening) +
          ' from ' +
          shortMonthFormat.format(calendarDate(previousMonth + '-01')) +
          (carried.change ? ' · ' + signed(carried.change) + ' this month' : '')
      : balanceStart
        ? 'Starts ' + dateFormat.format(calendarDate(balanceStart.date)) + ' · tap to change'
        : balance === undefined
          ? 'Tap to set what your bank shows'
          : [
              money(remaining ?? 0) + ' left',
              debtMoney.borrowed && '+ ' + money(debtMoney.borrowed) + ' borrowed',
              debtMoney.received && '+ ' + money(debtMoney.received) + ' paid back to you',
              debtMoney.lent && '− ' + money(debtMoney.lent) + ' lent',
              debtMoney.repaid && '− ' + money(debtMoney.repaid) + ' you paid back',
            ]
              .filter(Boolean)
              .join(' ') + ' · tap to set your balance',
    balance !== undefined && owedAt.owe > 0 && 'you still owe ' + money(owedAt.owe),
    balance !== undefined && owedAt.owed > 0 && money(owedAt.owed) + ' is owed to you',
    debts === null && 'debts could not be read',
  ]
    .filter(Boolean)
    .join(' · ');
  const days = financeDays(month, today);
  const categoryTotals = new Map<string, { count: number; total: number }>();
  for (const item of monthExpenses) {
    const stat = categoryTotals.get(item.categoryId) ?? { count: 0, total: 0 };
    stat.count++;
    stat.total += cents(item.amount);
    categoryTotals.set(item.categoryId, stat);
  }
  const categoryCards = categories
    .slice()
    .sort(
      (a, b) => (categoryTotals.get(b.id)?.total ?? 0) - (categoryTotals.get(a.id)?.total ?? 0)
    );
  const activeFilter = categoriesById.has(filter) ? filter : 'all';
  const search = query.trim().toLowerCase();
  const shown = monthExpenses
    .filter(
      item =>
        (activeFilter === 'all' || item.categoryId === activeFilter) &&
        (item.title.toLowerCase().includes(search) ||
          categoriesById.get(item.categoryId)?.name.toLowerCase().includes(search))
    )
    // Newest day first; on the same day the most recently logged entry goes on top.
    .sort((a, b) => b.date.localeCompare(a.date) || entryOrder.get(b)! - entryOrder.get(a)!);

  async function saveExpense(event: FormEvent<HTMLFormElement>, item?: Expense) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(item ? checkDialog : checkQuick)(form)) return;
    const fields = new FormData(form);
    const date = fields.get('date');
    const title = String(fields.get('title') ?? '').trim();
    const categoryId = String(fields.get('category') ?? '');
    const amount = Number(fields.get('amount'));
    if (
      !isCalendarDate(date) ||
      !title ||
      title.length > 200 ||
      !isMoney(amount, 0.01) ||
      !saved.categories.some(category => category.id === categoryId)
    ) {
      setError('Enter a valid date, description, category and amount.');
      return;
    }
    const expense = {
      id: item?.id ?? crypto.randomUUID(),
      date,
      title,
      categoryId,
      amount: cents(amount) / 100,
      sadaqah: item?.sadaqah ?? false,
    };
    const next = item
      ? saved.expenses.map(record => (record.id === item.id ? expense : record))
      : [...saved.expenses, expense];
    if (await persist({ ...saved, expenses: next }, item ? 'Expense updated.' : 'Expense added.')) {
      form.reset();
      if (!item) setLastCategory(categoryId);
      setMonth(date.slice(0, 7));
      setDialog(null);
    }
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>, item?: FinanceCategory) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!checkDialog(form)) return;
    const name = String(new FormData(form).get('name') ?? '').trim();
    if (!name || name.length > 80) {
      setError('Enter a category name.');
      return;
    }
    if (
      saved.categories.some(
        category =>
          category.id !== item?.id && category.name.trim().toLowerCase() === name.toLowerCase()
      )
    ) {
      (form.elements.namedItem('name') as HTMLInputElement).setCustomValidity(
        'Category names must be unique.'
      );
      checkDialog(form);
      return;
    }
    const category = { id: item?.id ?? crypto.randomUUID(), name, color };
    const next = item
      ? saved.categories.map(record => (record.id === item.id ? category : record))
      : [...saved.categories, category];
    const charityCategoryId =
      charity?.id ?? (name.toLowerCase() === 'charity' ? category.id : undefined);
    if (
      await persist(
        { ...saved, categories: next, charityCategoryId },
        item ? 'Category updated.' : 'Category added.'
      )
    )
      setDialog(null);
  }

  async function saveIncome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkDialog(event.currentTarget)) return;
    const amount = Number(new FormData(event.currentTarget).get('income'));
    if (!isMoney(amount)) {
      setError('Enter a valid monthly income.');
      return;
    }
    if (
      await persist(
        { ...saved, income: { ...saved.income, [month]: cents(amount) / 100 } },
        'Monthly income updated.'
      )
    )
      setDialog(null);
  }

  async function saveBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkDialog(event.currentTarget)) return;
    const amount = Number(new FormData(event.currentTarget).get('balance'));
    if (!Number.isFinite(amount) || Math.abs(amount) > 10_000_000) {
      setError('Enter the balance your bank shows.');
      return;
    }
    // Entries already logged today are inside the number the bank shows, so they are noted
    // here and not counted a second time.
    const counted = moneyMoved(expenses, debtList, today, today) / 100;
    if (
      await persist(
        { ...saved, balanceStart: { date: today, amount: cents(amount) / 100, counted } },
        'Balance set.'
      )
    )
      setDialog(null);
  }
  async function clearBalance() {
    const next = { ...saved };
    delete next.balanceStart;
    if (await persist(next, 'Balance no longer carried over.')) setDialog(null);
  }

  const deletingCategory = dialog?.kind === 'delete-category' ? dialog.item : undefined;
  const reassignment = deletingCategory
    ? saved.categories.filter(item => item.id !== deletingCategory.id)
    : [];
  const used = deletingCategory
    ? saved.expenses.filter(item => item.categoryId === deletingCategory.id).length
    : 0;
  async function deleteCategory(event: FormEvent<HTMLFormElement>, item: FinanceCategory) {
    event.preventDefault();
    if (!checkDialog(event.currentTarget)) return;
    const moveTo = new FormData(event.currentTarget).get('moveTo');
    if (used && !reassignment.some(category => category.id === moveTo)) {
      setError('Choose a category for these expenses.');
      return;
    }
    const next = saved.expenses.map(record =>
      record.categoryId === item.id && typeof moveTo === 'string'
        ? { ...record, categoryId: moveTo }
        : record
    );
    const charityCategoryId = charity?.id === item.id ? undefined : saved.charityCategoryId;
    if (
      await persist(
        { ...saved, categories: reassignment, expenses: next, charityCategoryId },
        'Category deleted.'
      )
    ) {
      if (filter === item.id) setFilter('all');
      setDialog(null);
    }
  }

  const feedback = error && (
    <p className="finance-feedback" role="alert">
      {error}
    </p>
  );
  const cancel = (
    <button type="button" className="plan-button" onClick={closeDialog}>
      Cancel
    </button>
  );
  return (
    <section className="plan-page finance-page" id="finance" aria-labelledby="finance-heading">
      <header className="plan-header">
        <div>
          <p>Financial · Expenses</p>
          <h1 id="finance-heading" aria-live="polite">
            {monthLabel}
          </h1>
        </div>
        <div className="plan-actions">
          <button
            type="button"
            className="plan-button compact"
            aria-label="Previous finance month"
            disabled={month === '0001-01'}
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            ‹ Previous
          </button>
          <button
            type="button"
            className="plan-button compact"
            onClick={() => {
              const now = localDate();
              setToday(now);
              setMonth(now.slice(0, 7));
            }}
          >
            This month
          </button>
          <button
            type="button"
            className="plan-button compact"
            aria-label="Next finance month"
            disabled={month === '9999-12'}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            Next ›
          </button>
        </div>
      </header>

      <form
        className="life-card finance-form finance-expense-entry"
        aria-label="Add expense"
        noValidate
        key={quickDate + ':' + saved.categories.map(category => category.id).join(',')}
        onSubmit={saveExpense}
        onInput={clearQuick}
      >
        <ExpenseFields
          error={quickError}
          date={quickDate}
          categories={saved.categories}
          currency={currencyLabel}
          categoryId={
            saved.categories.some(category => category.id === lastCategory)
              ? lastCategory
              : undefined
          }
        />
        <button type="submit" className="plan-button primary" disabled={!saved.categories.length}>
          + Add expense
        </button>
      </form>
      {!dialog && feedback}
      {linkedError && (
        <p className="finance-feedback" role="alert">
          Linked Sadaqah could not be read. Totals reflect the expenses available here.
        </p>
      )}
      <p role="status" className="sr-only">
        {message}
      </p>

      <section className="finance-grid finance-stats" aria-label="Monthly statistics">
        <div className="life-card finance-stat">
          <FinanceStat
            label="Spent this month"
            value={money(spent)}
            detail={
              monthExpenses.length +
              ' expense' +
              (monthExpenses.length === 1 ? '' : 's') +
              ' logged'
            }
            icon={<BookOpen size={16} aria-hidden="true" />}
          />
        </div>
        <button
          type="button"
          className="life-card finance-stat finance-income"
          onClick={() => openDialog({ kind: 'income' })}
        >
          <FinanceStat
            label="Left from income"
            value={remaining === undefined ? '—' : money(remaining)}
            detail={
              income === undefined
                ? 'Set monthly income'
                : 'of ' + money(income) + ' income · tap to edit'
            }
            icon={<Pencil size={16} aria-hidden="true" />}
            tone={remaining === undefined ? undefined : remaining >= 0 ? 'good' : 'bad'}
          />
        </button>
        <button
          type="button"
          className="life-card finance-stat finance-income"
          onClick={() => openDialog({ kind: 'balance' })}
        >
          <FinanceStat
            label="Balance"
            value={balance === undefined ? '—' : money(balance)}
            detail={balanceDetail}
            icon={<Wallet size={16} aria-hidden="true" />}
            tone={balance === undefined ? undefined : balance >= 0 ? 'good' : 'bad'}
          />
        </button>
        <div className="life-card finance-stat">
          <FinanceStat
            label="Daily average"
            value={days ? money(Math.round(spent / days)) : '—'}
            detail={days ? 'over ' + days + (days === 1 ? ' day' : ' days') : 'Month not started'}
            icon={<CalendarDays size={16} aria-hidden="true" />}
          />
        </div>
        <div className="life-card finance-stat">
          <FinanceStat
            label="Vs last month"
            value={comparison === null ? '—' : (comparison > 0 ? '+' : '') + comparison + '%'}
            detail={
              money(previousSpent) +
              ' in ' +
              shortMonthFormat.format(calendarDate(previousMonth + '-01'))
            }
            icon={
              comparison && comparison > 0 ? (
                <TrendingUp size={16} aria-hidden="true" />
              ) : comparison && comparison < 0 ? (
                <TrendingDown size={16} aria-hidden="true" />
              ) : (
                <Minus size={16} aria-hidden="true" />
              )
            }
            tone={
              comparison && comparison > 0
                ? 'bad'
                : comparison && comparison < 0
                  ? 'good'
                  : undefined
            }
          />
        </div>
      </section>

      <section className="finance-section" aria-labelledby="finance-categories">
        <div className="finance-section-heading">
          <div>
            <h2 id="finance-categories">Categories</h2>
            <p>Totals update automatically. Tap a category to filter the list.</p>
          </div>
          <button
            type="button"
            className="plan-button"
            onClick={() => {
              setColor(categoryColors[0]);
              openDialog({ kind: 'category' });
            }}
          >
            + Add category
          </button>
        </div>
        <div className="finance-grid finance-categories">
          {categoryCards.map(item => {
            const { count, total } = categoryTotals.get(item.id) ?? { count: 0, total: 0 };
            const percent = spent ? (total / spent) * 100 : 0;
            const selected = activeFilter === item.id;
            return (
              <article
                className="life-card finance-category"
                data-selected={selected}
                data-color={item.color}
                key={item.id}
              >
                <div className="finance-category-heading">
                  <button
                    type="button"
                    className="finance-category-filter"
                    aria-pressed={selected}
                    onClick={() => setFilter(selected ? 'all' : item.id)}
                  >
                    <span className="finance-dot" aria-hidden="true" />
                    {item.name}
                  </button>
                  {item !== linkedCategory && (
                    <div className="finance-row-actions">
                      <button
                        type="button"
                        className="plan-button compact"
                        aria-label={'Edit ' + item.name}
                        onClick={() => {
                          setColor(item.color);
                          openDialog({ kind: 'category', item });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="plan-button compact finance-delete"
                        aria-label={'Delete ' + item.name}
                        onClick={() => openDialog({ kind: 'delete-category', item })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
                <strong className="finance-category-amount">{money(total)}</strong>
                <progress
                  className="finance-progress"
                  value={percent}
                  max={100}
                  aria-label={item.name + ' share of monthly expenses'}
                />
                <p>
                  {count} {count === 1 ? 'item' : 'items'} · {Math.round(percent)}% of month
                </p>
              </article>
            );
          })}
          {!categoryCards.length && (
            <p className="life-card finance-empty">Add a category to start logging expenses.</p>
          )}
        </div>
      </section>

      <section className="finance-section" aria-labelledby="finance-ledger">
        <div className="finance-section-heading">
          <h2 id="finance-ledger">All expenses · {monthLabel}</h2>
          {activeFilter !== 'all' && (
            <button type="button" className="plan-button compact" onClick={() => setFilter('all')}>
              Clear filter
            </button>
          )}
        </div>
        <div className="life-card finance-ledger-card">
          <div className="finance-search-row">
            <label className="finance-search">
              <span aria-hidden="true">
                <Search size={16} aria-hidden="true" />
              </span>
              <input
                aria-label="Search expenses"
                type="search"
                placeholder="Search this month"
                value={query}
                onChange={event => setQuery(event.target.value)}
              />
            </label>
            <select
              aria-label="Filter by category"
              value={activeFilter}
              onChange={event => setFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div
            className="finance-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby="finance-ledger"
          >
            <table className="finance-table" role="table">
              <caption className="sr-only">Expense ledger for {monthLabel}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  {['Date', 'Description', 'Category', 'Amount', 'Actions'].map(heading => (
                    <th key={heading} scope="col" role="columnheader">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {shown.map(item => {
                  const category = categoriesById.get(item.categoryId);
                  return (
                    <tr key={(item.source ?? 'manual') + ':' + item.id} role="row">
                      <td role="cell">
                        <time dateTime={item.date}>
                          {dateFormat.format(calendarDate(item.date))}
                        </time>
                      </td>
                      <td role="cell">
                        {item.title}
                        {item.sadaqah && !item.source && (
                          <small className="life-badge">Sadaqah</small>
                        )}
                      </td>
                      <td role="cell">
                        <span className="finance-ledger-category" data-color={category?.color}>
                          <span className="finance-dot" aria-hidden="true" />
                          {category?.name}
                        </span>
                      </td>
                      <td role="cell">{money(cents(item.amount))}</td>
                      <td role="cell">
                        <div className="finance-row-actions">
                          {item.source ? (
                            <button
                              type="button"
                              className="plan-button compact"
                              onClick={openSpirituality}
                            >
                              Manage in Spirituality
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="plan-button compact"
                                aria-label={'Edit ' + item.title}
                                onClick={() => openDialog({ kind: 'expense', item })}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="plan-button compact finance-delete"
                                aria-label={'Delete ' + item.title}
                                onClick={() => openDialog({ kind: 'delete-expense', item })}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!shown.length && (
                  <tr role="row">
                    <td colSpan={5} className="finance-empty" role="cell">
                      {search || activeFilter !== 'all' ? (
                        'No expenses match this filter.'
                      ) : (
                        <span className="empty-action">
                          <span>Expenses you log this month show here.</span>{' '}
                          <button
                            type="button"
                            className="plan-button compact"
                            onClick={() =>
                              document
                                .querySelector<HTMLInputElement>('.finance-expense-entry input')
                                ?.focus()
                            }
                          >
                            Log first expense
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
              {!!shown.length && (
                <tfoot role="rowgroup">
                  <tr role="row">
                    <th colSpan={3} scope="row" role="rowheader">
                      Total · {shown.length} {shown.length === 1 ? 'item' : 'items'}
                    </th>
                    <td role="cell">{money(totalCents(shown))}</td>
                    <td role="cell" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </section>

      <div className="finance-import-actions">
        <button
          type="button"
          className="plan-button compact"
          onClick={() => {
            setExcludedLegacyExpenses([]);
            openDialog({ kind: 'import' });
          }}
        >
          Import legacy expenses
        </button>
      </div>

      {dialog?.kind === 'import' && (
        <LegacyFinanceDialog
          title="Import legacy expenses"
          close={closeDialog}
          imported={!!saved.legacyImported}
          writeError={error}
          review={raw => legacyExpenses(raw, currency, saved, snapshot.current === null)}
          describe={preview => {
            const skipped = preview.charityCopies.filter(expense =>
              excludedLegacyExpenses.includes(expense.id)
            );
            const count = preview.expenseCount - skipped.length;
            return (
              <>
                <p>
                  {count} {count === 1 ? 'expense' : 'expenses'} across {preview.categoryCount}{' '}
                  legacy categories · {money(preview.total - totalCents(skipped))} total
                </p>
                <p>
                  {money(preview.income)} legacy monthly income. Saved monthly overrides take
                  priority.
                </p>
                {!!preview.charityCopies.length && (
                  <fieldset className="finance-legacy-copies">
                    <legend>Legacy Sadaqah expenses</legend>
                    <p>Skip any donation already recorded in this preview.</p>
                    {preview.charityCopies.map(expense => (
                      <label key={expense.id}>
                        <input
                          type="checkbox"
                          checked={excludedLegacyExpenses.includes(expense.id)}
                          onChange={event => {
                            setExcludedLegacyExpenses(
                              event.target.checked
                                ? [...excludedLegacyExpenses, expense.id]
                                : excludedLegacyExpenses.filter(id => id !== expense.id)
                            );
                          }}
                        />{' '}
                        Skip {expense.title} · {expense.date} · {money(cents(expense.amount))}
                      </label>
                    ))}
                  </fieldset>
                )}
              </>
            );
          }}
          save={async preview => {
            const next = {
              ...preview.next,
              expenses: preview.next.expenses.filter(
                expense => !excludedLegacyExpenses.includes(expense.id)
              ),
            };
            if (await persist(next, 'Legacy expenses imported.')) setDialog(null);
          }}
        >
          <p>
            Review any legacy Sadaqah expenses if you have also logged those donations in this
            preview.
          </p>
        </LegacyFinanceDialog>
      )}

      {dialog?.kind === 'income' && (
        <PlannerDialog title={'Monthly income · ' + monthLabel} close={closeDialog}>
          <form noValidate onInput={clearDialog} onSubmit={saveIncome}>
            <div className="finance-dialog-body">
              <label>
                Income ({currencyLabel})
                <input
                  name="income"
                  type="number"
                  min="0"
                  max="1000000"
                  step="0.01"
                  inputMode="decimal"
                  defaultValue={income === undefined ? undefined : income / 100}
                  required
                  data-error="Enter a monthly income from 0 to 1,000,000"
                  data-initial-focus
                  {...fieldProps(dialogError, 'income')}
                />
                <FieldMessage error={dialogError} name="income" />
              </label>
              {feedback}
            </div>
            <footer>
              {cancel}
              <button type="submit" className="plan-button primary">
                Save income
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog?.kind === 'balance' && (
        <PlannerDialog title="Set my balance" close={closeDialog}>
          <form noValidate onInput={clearDialog} onSubmit={saveBalance}>
            <div className="finance-dialog-body">
              <p>
                Type what your bank shows today. Mizan carries it into the next months: each
                month&apos;s income and money you borrow or get back are added; what you spend, lend
                or pay back from today on is taken away.
              </p>
              <label>
                Balance today ({currencyLabel})
                <input
                  name="balance"
                  type="number"
                  min="-10000000"
                  max="10000000"
                  step="0.01"
                  inputMode="decimal"
                  defaultValue={
                    month === currentMonth && balance !== undefined ? balance / 100 : undefined
                  }
                  required
                  data-error="Enter the balance your bank shows"
                  data-initial-focus
                  {...fieldProps(dialogError, 'balance')}
                />
                <FieldMessage error={dialogError} name="balance" />
              </label>
              {feedback}
            </div>
            <footer>
              {balanceStart && (
                <button type="button" className="plan-button" onClick={clearBalance}>
                  Stop carrying over
                </button>
              )}
              {cancel}
              <button type="submit" className="plan-button primary">
                Save balance
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog?.kind === 'category' && (
        <PlannerDialog title={dialog.item ? 'Edit category' : 'Add category'} close={closeDialog}>
          <form
            noValidate
            onInput={clearDialog}
            onSubmit={event => saveCategory(event, dialog.item)}
          >
            <div className="finance-dialog-body">
              <label>
                Category name
                <input
                  name="name"
                  maxLength={80}
                  required
                  pattern={String.raw`.*\S.*`}
                  defaultValue={dialog.item?.name}
                  data-error="Enter a category name"
                  data-initial-focus
                  {...fieldProps(dialogError, 'name')}
                />
                <FieldMessage error={dialogError} name="name" />
              </label>
              <fieldset className="finance-palette">
                <legend>Colour</legend>
                <div>
                  {categoryColors.map(shade => (
                    <label key={shade} data-color={shade}>
                      <input
                        type="radio"
                        name="color"
                        value={shade}
                        checked={color === shade}
                        onChange={() => setColor(shade)}
                      />
                      <span className="sr-only">{shade}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {feedback}
            </div>
            <footer>
              {cancel}
              <button type="submit" className="plan-button primary">
                Save category
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog?.kind === 'expense' && (
        <PlannerDialog title="Edit expense" close={closeDialog}>
          <form
            noValidate
            onSubmit={event => saveExpense(event, dialog.item)}
            onInput={clearDialog}
          >
            <div className="finance-dialog-body">
              <ExpenseFields
                error={dialogError}
                date={quickDate}
                item={dialog.item}
                categories={saved.categories}
                currency={currencyLabel}
              />
              {feedback}
            </div>
            <footer>
              {cancel}
              <button type="submit" className="plan-button primary">
                Save expense
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog?.kind === 'delete-category' && (
        <PlannerDialog title={'Delete ' + dialog.item.name + '?'} close={closeDialog}>
          <form
            noValidate
            onInput={clearDialog}
            onSubmit={event => deleteCategory(event, dialog.item)}
          >
            <div className="finance-dialog-body">
              {used ? (
                reassignment.length ? (
                  <>
                    <p>
                      {used} {used === 1 ? 'expense uses' : 'expenses use'} this category.
                    </p>
                    <label>
                      Move its expenses to
                      <select
                        name="moveTo"
                        required
                        data-error="Choose a category for these expenses"
                        data-initial-focus
                        {...fieldProps(dialogError, 'moveTo')}
                      >
                        {reassignment.map(category => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                      <FieldMessage error={dialogError} name="moveTo" />
                    </label>
                  </>
                ) : (
                  <p>Create another category first so these expenses can be moved.</p>
                )
              ) : (
                <p>No saved expense transactions use this category.</p>
              )}
              {feedback}
            </div>
            <footer>
              {cancel}
              <button
                type="submit"
                className="plan-button finance-delete"
                disabled={used > 0 && !reassignment.length}
              >
                Confirm delete
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog?.kind === 'delete-expense' && (
        <PlannerDialog title="Delete expense?" close={closeDialog}>
          <div className="finance-dialog-body">
            <p>
              {dialog.item.title} · {money(cents(dialog.item.amount))}
            </p>
            {feedback}
          </div>
          <footer>
            {cancel}
            <button
              type="button"
              className="plan-button finance-delete"
              onClick={async () => {
                if (
                  await persist(
                    {
                      ...saved,
                      expenses: saved.expenses.filter(item => item.id !== dialog.item.id),
                    },
                    'Expense deleted.'
                  )
                )
                  setDialog(null);
              }}
            >
              Confirm delete
            </button>
          </footer>
        </PlannerDialog>
      )}
    </section>
  );
}
