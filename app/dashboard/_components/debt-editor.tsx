'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { FinanceStat } from './finance-editor';
import LegacyFinanceDialog from './legacy-finance-dialog';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError, type FieldError } from './use-field-error';
import {
  DEBT_CHANGED,
  DEBT_KEY,
  debtBalance,
  readDebtData,
  repaymentProgress,
  validDebt,
  type Debt,
  type DebtPayment,
} from '../_lib/debt';
import { cents, isCalendarDate, isMoney, writeFinancialSnapshot } from '../_lib/finance';
import { legacyDebts } from '../_lib/legacy-finance';
import { localDate } from '../_lib/spirituality';
import './debt.css';

type DebtDialog =
  | { kind: 'edit-debt' | 'delete-debt'; debt: Debt }
  | { kind: 'import' }
  | { kind: 'payment'; debt: Debt; payment?: DebtPayment }
  | { kind: 'delete-payment'; debt: Debt; payment: DebtPayment };

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const shortDate = (date: string) => dateFormat.format(new Date(date + 'T00:00:00Z'));
const field = (fields: FormData, name: string) => String(fields.get(name) ?? '').trim();

function BalanceFields({
  currency,
  debt,
  error = null,
}: {
  currency: string;
  debt?: Debt;
  error?: FieldError;
}) {
  return (
    <>
      <label>
        Person
        <input
          name="person"
          aria-label="Person"
          required
          pattern={String.raw`.*\S.*`}
          maxLength={200}
          placeholder="e.g. Ahmad"
          defaultValue={debt?.person}
          data-error="Enter the person's name"
          data-initial-focus
          {...fieldProps(error, 'person')}
        />
        <FieldMessage error={error} name="person" />
      </label>
      <label>
        Borrowed ({currency})
        <input
          name="borrowed"
          type="number"
          min="0"
          max="1000000"
          step="0.01"
          inputMode="decimal"
          placeholder="0.00"
          defaultValue={debt?.borrowed}
          data-error="Enter a borrowed amount from 0 to 1,000,000"
          {...fieldProps(error, 'borrowed')}
        />
        <FieldMessage error={error} name="borrowed" />
      </label>
      <label>
        Lent ({currency})
        <input
          name="given"
          type="number"
          min="0"
          max="1000000"
          step="0.01"
          inputMode="decimal"
          placeholder="0.00"
          defaultValue={debt?.given}
          data-error="Enter a lent amount from 0 to 1,000,000"
          {...fieldProps(error, 'given')}
        />
        <FieldMessage error={error} name="given" />
      </label>
      <label>
        Note (optional)
        <input
          name="note"
          maxLength={1000}
          placeholder="What it was for"
          defaultValue={debt?.note}
        />
      </label>
    </>
  );
}

export default function DebtEditor({ currency }: { currency: string }) {
  const currencyLabel = currency === 'MYR' ? 'RM' : currency;
  const formatter = new Intl.NumberFormat('en-MY', { style: 'currency', currency });
  const money = (amount: number) =>
    (amount < 0 ? '-' : '') + formatter.format(Math.abs(amount) / 100);
  const [data, setData] = useState<ReturnType<typeof readDebtData>>();
  const snapshot = useRef<string | null>(null);
  const saving = useRef(false);
  const [dialog, setDialog] = useState<DebtDialog | null>(null);
  const [error, setError] = useState('');
  const { error: balanceError, check: checkBalance, clear: clearBalance } = useFieldError();
  const { error: dialogError, check: checkDialog, clear: clearDialog } = useFieldError();
  const balanceForm = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const initial = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(DEBT_KEY);
        const loaded = readDebtData(raw);
        snapshot.current = raw;
        setData(loaded);
      } catch {
        setError('Debt data could not be read. Reload to try again.');
      }
    }, 0);
    return () => window.clearTimeout(initial);
  }, []);

  function open(next: DebtDialog) {
    setDialog(next);
    setError('');
    setMessage('');
    clearDialog();
  }
  function close() {
    setDialog(null);
    setError('');
  }

  async function save(
    next: Debt[],
    success: string,
    legacyImported = data?.legacyImported ?? false
  ) {
    if (saving.current) return false;
    saving.current = true;
    try {
      const raw = JSON.stringify(legacyImported ? { debts: next, legacyImported } : next);
      if (!(await writeFinancialSnapshot(DEBT_KEY, snapshot.current, raw))) {
        setError('Debt changed in another tab. Reload before saving.');
        return false;
      }
      snapshot.current = raw;
      window.dispatchEvent(new Event(DEBT_CHANGED));
      setData({ debts: next, legacyImported });
      close();
      setMessage(success);
      return true;
    } catch {
      setError('Debt changes could not be saved. Check browser storage.');
      return false;
    } finally {
      saving.current = false;
    }
  }

  const feedback = error && (
    <p className="finance-feedback" role="alert">
      {error}
    </p>
  );
  const header = (
    <header className="plan-header">
      <div>
        <p>Financial · Debt</p>
        <h1 id="debt-heading">Money I owe</h1>
      </div>
    </header>
  );
  if (!data)
    return (
      <section className="plan-page finance-page" id="debt" aria-labelledby="debt-heading">
        {header}
        {feedback}
      </section>
    );
  const debts = data.debts;
  const cards = debts
    .map(debt => ({ debt, balance: debtBalance(debt) }))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  const payable = cards.reduce((sum, item) => sum + Math.max(0, item.balance), 0);
  const receivable = cards.reduce((sum, item) => sum + Math.max(0, -item.balance), 0);
  const borrowed = debts.reduce((sum, item) => sum + cents(item.borrowed), 0);
  const given = debts.reduce((sum, item) => sum + cents(item.given), 0);

  function update(debt: Debt, success: string) {
    return save(
      debts.map(item => (item.id === debt.id ? debt : item)),
      success
    );
  }

  async function saveBalance(event: FormEvent<HTMLFormElement>, debt?: Debt) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(debt ? checkDialog : checkBalance)(form)) return;
    const fields = new FormData(form);
    const date = debt ? field(fields, 'date') : localDate();
    const item = {
      id: debt?.id ?? crypto.randomUUID(),
      person: field(fields, 'person'),
      borrowed: Number(field(fields, 'borrowed')),
      given: Number(field(fields, 'given')),
      date,
      createdAt: debt?.createdAt ?? debt?.date ?? date,
      note: field(fields, 'note'),
      payments: debt?.payments ?? [],
    };
    if (!item.borrowed && !item.given) {
      (form.elements.namedItem('borrowed') as HTMLInputElement).setCustomValidity(
        'Enter a borrowed or lent amount above 0'
      );
      (debt ? checkDialog : checkBalance)(form);
      return;
    }
    if (!validDebt(item)) {
      setError('Enter a person, a valid date and a borrowed or given amount above zero.');
      return;
    }
    if (debt) await update(item, 'Balance updated.');
    else if (await save([...debts, item], 'Balance added.')) form.reset();
  }

  const paymentDialog = dialog?.kind === 'payment' ? dialog : null;
  const beforePayment = paymentDialog
    ? debtBalance(paymentDialog.debt, paymentDialog.payment?.id)
    : 0;
  const expectedDirection = beforePayment < 0 ? 'received' : 'paid';
  const direction = paymentDialog?.payment?.direction ?? expectedDirection;
  function savePayment(event: FormEvent<HTMLFormElement>, debt: Debt, payment?: DebtPayment) {
    event.preventDefault();
    if (!checkDialog(event.currentTarget)) return;
    const fields = new FormData(event.currentTarget);
    const amount = Number(field(fields, 'amount'));
    const date = field(fields, 'date');
    const note = field(fields, 'note');
    if (!isMoney(amount, 0.01) || !isCalendarDate(date) || note.length > 1000) {
      setError('Enter a valid date and payment amount above zero.');
      return;
    }
    const original = payment ? cents(payment.amount) : 0;
    const limit = direction === expectedDirection ? Math.abs(beforePayment) : 0;
    if (cents(amount) > Math.max(original, limit)) {
      (event.currentTarget.elements.namedItem('amount') as HTMLInputElement).setCustomValidity(
        'The payment exceeds the outstanding balance of ' + money(Math.abs(beforePayment)) + '.'
      );
      checkDialog(event.currentTarget);
      return;
    }
    const next: DebtPayment = {
      id: payment?.id ?? crypto.randomUUID(),
      amount,
      date,
      note,
      direction,
    };
    const payments = payment
      ? debt.payments.map(item => (item.id === payment.id ? next : item))
      : [...debt.payments, next];
    update({ ...debt, payments }, payment ? 'Payment updated.' : 'Payment recorded.');
  }

  const cancel = (
    <button type="button" className="plan-button" onClick={close}>
      Cancel
    </button>
  );
  return (
    <section className="plan-page finance-page debt-page" id="debt" aria-labelledby="debt-heading">
      {header}
      <section className="finance-grid finance-stats" aria-label="Debt totals">
        <div className="life-card finance-stat">
          <FinanceStat label="You owe" value={money(payable)} detail="still to pay back" icon="◉" />
        </div>
        <div className="life-card finance-stat">
          <FinanceStat
            label="They owe you"
            value={money(receivable)}
            detail="money you will receive"
            icon="↙"
            tone="good"
          />
        </div>
        <div className="life-card finance-stat">
          <FinanceStat
            label="Total borrowed"
            value={money(borrowed)}
            detail="across all people"
            icon="·"
          />
        </div>
        <div className="life-card finance-stat">
          <FinanceStat
            label="Total lent"
            value={money(given)}
            detail="across all people"
            icon="·"
            tone="good"
          />
        </div>
      </section>

      <form
        className="life-card finance-form debt-entry"
        aria-label="Add balance"
        noValidate
        ref={balanceForm}
        onSubmit={saveBalance}
        onInput={clearBalance}
      >
        <BalanceFields currency={currencyLabel} error={balanceError} />
        <button type="submit" className="plan-button primary">
          + Add balance
        </button>
      </form>
      {!dialog && feedback}
      <p role="status" className="sr-only">
        {message}
      </p>

      <section className="finance-grid debt-grid" aria-label="Balances">
        {cards.map(({ debt, balance }) => {
          const status = balance > 0 ? 'You owe' : balance < 0 ? 'They owe you' : 'Settled';
          const tone = balance > 0 ? 'bad' : 'good';
          const payments = debt.payments
            .slice()
            .reverse()
            .sort((a, b) => b.date.localeCompare(a.date));
          return (
            <article
              className="life-card debt-card"
              aria-label={debt.person + ' · ' + status}
              key={debt.id}
            >
              <header className="debt-person">
                <div className="debt-avatar" aria-hidden="true" data-tone={tone}>
                  {Array.from(debt.person.trim())[0].toUpperCase()}
                </div>
                <div>
                  <h2>{debt.person}</h2>
                  <p>
                    <time dateTime={debt.date}>{shortDate(debt.date)}</time>
                    {debt.note && ' · ' + debt.note}
                  </p>
                </div>
                <span className="life-badge debt-badge" data-tone={tone}>
                  {status}
                </span>
              </header>
              <div className="debt-balance">
                <strong data-tone={tone}>{money(balance)}</strong>
                <p>
                  borrowed {money(cents(debt.borrowed))} · lent {money(cents(debt.given))}
                </p>
              </div>
              <progress
                className="finance-progress"
                value={repaymentProgress(debt, balance)}
                max={100}
                aria-label={'Repayment progress for ' + debt.person}
              />
              <div className="finance-row-actions">
                {balance !== 0 && (
                  <button
                    type="button"
                    className="plan-button primary"
                    onClick={() => open({ kind: 'payment', debt })}
                  >
                    {balance > 0 ? 'Pay back' : 'Receive payment'}
                  </button>
                )}
                <button
                  type="button"
                  className="plan-button"
                  onClick={() => open({ kind: 'edit-debt', debt })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="plan-button finance-delete"
                  onClick={() => open({ kind: 'delete-debt', debt })}
                >
                  Delete
                </button>
              </div>
              {!!payments.length && (
                <section className="debt-history" aria-label={'Payments for ' + debt.person}>
                  <h3>Payments</h3>
                  <ul>
                    {payments.map(payment => (
                      <li key={payment.id}>
                        <time dateTime={payment.date}>{shortDate(payment.date)}</time>
                        <div>
                          <strong>{money(cents(payment.amount))}</strong>
                          <p>
                            {payment.direction === 'paid' ? 'Paid' : 'Received'}
                            {payment.note && ' · ' + payment.note}
                          </p>
                        </div>
                        <div className="finance-row-actions">
                          <button
                            type="button"
                            className="plan-button compact"
                            aria-label={'Edit payment of ' + money(cents(payment.amount))}
                            onClick={() => open({ kind: 'payment', debt, payment })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="plan-button compact finance-delete"
                            aria-label={'Delete payment of ' + money(cents(payment.amount))}
                            onClick={() => open({ kind: 'delete-payment', debt, payment })}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </article>
          );
        })}
        {!cards.length && (
          <div className="life-card finance-empty empty-action">
            <p>
              No balances yet. Keep track of money you borrowed or lent, and what is left to pay.
            </p>
            <button
              type="button"
              className="plan-button compact"
              onClick={() =>
                (
                  balanceForm.current?.elements.namedItem('person') as HTMLInputElement | null
                )?.focus()
              }
            >
              Add first balance
            </button>
          </div>
        )}
      </section>
      {!!cards.length && (
        <div className="life-card debt-net">
          <strong>Net debt balance</strong>
          <strong data-tone={payable > receivable ? 'bad' : 'good'}>
            {money(payable - receivable)}
          </strong>
        </div>
      )}
      <div className="finance-import-actions">
        <button
          type="button"
          className="plan-button compact"
          onClick={() => open({ kind: 'import' })}
        >
          Import legacy debt
        </button>
      </div>

      {dialog?.kind === 'import' && (
        <LegacyFinanceDialog
          title="Import legacy debt"
          close={close}
          imported={data.legacyImported}
          writeError={error}
          review={raw => legacyDebts(raw, currency, debts)}
          describe={preview => (
            <>
              <p>
                {preview.debtCount} {preview.debtCount === 1 ? 'balance' : 'balances'} ·{' '}
                {preview.paymentCount} {preview.paymentCount === 1 ? 'payment' : 'payments'}
              </p>
              <p>
                You owe {money(preview.owed)} · They owe you {money(preview.receivable)}
              </p>
            </>
          )}
          save={preview => save(preview.next, 'Legacy debt imported.', true)}
        />
      )}
      {dialog?.kind === 'edit-debt' && (
        <PlannerDialog title={'Edit debt · ' + dialog.debt.person} close={close}>
          <form
            noValidate
            onInput={clearDialog}
            onSubmit={event => saveBalance(event, dialog.debt)}
          >
            <div className="finance-dialog-body">
              <BalanceFields currency={currencyLabel} debt={dialog.debt} error={dialogError} />
              <label>
                Date
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={dialog.debt.date}
                  data-error="Choose the date of the balance"
                  {...fieldProps(dialogError, 'date')}
                />
                <FieldMessage error={dialogError} name="date" />
              </label>
              {feedback}
            </div>
            <footer>
              {cancel}
              <button type="submit" className="plan-button primary">
                Save balance
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {paymentDialog && (
        <PlannerDialog
          title={
            (paymentDialog.payment
              ? 'Edit payment'
              : direction === 'paid'
                ? 'Pay back'
                : 'Receive payment') +
            ' · ' +
            paymentDialog.debt.person
          }
          close={close}
        >
          <form
            noValidate
            onInput={clearDialog}
            onSubmit={event => savePayment(event, paymentDialog.debt, paymentDialog.payment)}
          >
            <div className="finance-dialog-body">
              <p>
                {beforePayment < 0 ? 'They owe you' : 'You owe'} {money(Math.abs(beforePayment))}{' '}
                before this payment.
              </p>
              {paymentDialog.payment && (
                <p>{direction === 'paid' ? 'Payment made' : 'Payment received'}</p>
              )}
              <label>
                Amount ({currencyLabel})
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  inputMode="decimal"
                  required
                  defaultValue={
                    paymentDialog.payment?.amount ??
                    Math.min(1_000_000, Math.abs(beforePayment) / 100)
                  }
                  data-error="Enter an amount above 0, up to 1,000,000"
                  data-initial-focus
                  {...fieldProps(dialogError, 'amount')}
                />
                <FieldMessage error={dialogError} name="amount" />
              </label>
              <label>
                Date
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={paymentDialog.payment?.date ?? localDate()}
                  data-error="Choose the payment date"
                  {...fieldProps(dialogError, 'date')}
                />
                <FieldMessage error={dialogError} name="date" />
              </label>
              <label>
                Note (optional)
                <input name="note" maxLength={1000} defaultValue={paymentDialog.payment?.note} />
              </label>
              {feedback}
            </div>
            <footer>
              {cancel}
              <button type="submit" className="plan-button primary">
                {paymentDialog.payment ? 'Save payment' : 'Record payment'}
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog?.kind === 'delete-debt' && (
        <PlannerDialog title={'Delete balance for ' + dialog.debt.person + '?'} close={close}>
          <div className="finance-dialog-body">
            <p>
              {dialog.debt.payments.length
                ? 'This removes the balance and all payments recorded for it.'
                : 'This removes the balance from Debt.'}
            </p>
            {feedback}
          </div>
          <footer>
            {cancel}
            <button
              type="button"
              className="plan-button finance-delete"
              onClick={() =>
                save(
                  debts.filter(item => item.id !== dialog.debt.id),
                  'Balance deleted.'
                )
              }
            >
              Confirm delete
            </button>
          </footer>
        </PlannerDialog>
      )}
      {dialog?.kind === 'delete-payment' && (
        <PlannerDialog title="Delete payment?" close={close}>
          <div className="finance-dialog-body">
            <p>The outstanding balance for {dialog.debt.person} will be recalculated.</p>
            {feedback}
          </div>
          <footer>
            {cancel}
            <button
              type="button"
              className="plan-button finance-delete"
              onClick={() =>
                update(
                  {
                    ...dialog.debt,
                    payments: dialog.debt.payments.filter(item => item.id !== dialog.payment.id),
                  },
                  'Payment deleted.'
                )
              }
            >
              Confirm delete
            </button>
          </footer>
        </PlannerDialog>
      )}
    </section>
  );
}
