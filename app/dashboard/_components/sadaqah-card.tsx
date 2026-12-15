'use client';

import { useId, useState, type FormEvent } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import { isCalendarDate, localDate, type SadaqahEntry } from '../_lib/spirituality';
import { Heart, Plus } from 'lucide-react';

const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const parse = (date: string) => new Date(`${date}T12:00:00`);
const short = (date: string) => dateLabel.format(parse(date));

export function sadaqahWeek(today: string, offset = 0) {
  const date = parse(today);
  const mondayDistance = (date.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date);
    day.setDate(day.getDate() - mondayDistance - offset * 7 + index);
    return localDate(day);
  });
}

export function sadaqahInWeek(entries: SadaqahEntry[], week: string[]) {
  return entries
    .filter(entry => entry.date >= week[0] && entry.date <= week[6])
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function sadaqahTotal(entries: SadaqahEntry[]) {
  return entries.reduce((sum, entry) => sum + entry.amount, 0);
}

type Props = {
  entries: SadaqahEntry[];
  today: string;
  money: Intl.NumberFormat;
  update: (entries: SadaqahEntry[]) => boolean;
};
type Draft = { date: string; amount: string; note: string; ledger: boolean };

export default function SadaqahCard({ entries, today, money, update }: Props) {
  const [offset, setOffset] = useState(0);
  const [draft, setDraft] = useState<Draft>({ date: today, amount: '', note: '', ledger: false });
  const [editing, setEditing] = useState<SadaqahEntry | null>(null);
  const [deleting, setDeleting] = useState<SadaqahEntry | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const calendarId = useId();
  const { error: fieldError, check, clear } = useFieldError();
  const dates = sadaqahWeek(today, offset);
  const entriesThisWeek = sadaqahInWeek(entries, dates);
  const lastDate = offset === 0 ? today : dates[6];
  const selected = draft.date;
  const canLink = Number(draft.amount) > 0;

  function navigate(next: number) {
    setOffset(next);
    setEditing(null);
    setDraft({ ...draft, date: next ? sadaqahWeek(today, next)[6] : today });
    setError('');
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!check(form)) return;
    const amount = Number(draft.amount);
    const note = draft.note.trim();
    if (!amount && !note) {
      (form.elements.namedItem('note') as HTMLInputElement).setCustomValidity(
        'Enter an amount or a note for the good deed'
      );
      check(form);
      return;
    }
    if (
      (!amount && !note) ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 1_000_000 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) >= 0.000001 ||
      !isCalendarDate(selected) ||
      selected > today
    ) {
      setError('Enter a valid amount or note, dated today or earlier.');
      return;
    }
    const ledger = canLink && draft.ledger;
    const entry: SadaqahEntry = {
      id: editing?.id ?? crypto.randomUUID(),
      date: selected,
      amount,
      note,
      ledger,
    };
    const next = editing
      ? entries.map(item => (item.id === entry.id ? entry : item))
      : [entry, ...entries];
    if (!update(next)) return;
    if (selected < dates[0] || selected > dates[6]) {
      const difference = Date.parse(sadaqahWeek(today)[0]) - Date.parse(sadaqahWeek(selected)[0]);
      setOffset(difference / 604_800_000);
    }
    setDraft({ date: selected, amount: '', note: '', ledger: false });
    setMessage(
      editing
        ? 'Good deed updated.'
        : ledger
          ? 'Sadaqah logged and included in Expenses.'
          : 'Good deed logged.'
    );
    setError('');
    setEditing(null);
  }

  function startEditing(entry: SadaqahEntry) {
    setEditing(entry);
    setDraft({
      date: entry.date,
      amount: entry.amount ? String(entry.amount) : '',
      note: entry.note,
      ledger: entry.ledger === true,
    });
    setError('');
  }

  return (
    <section className="life-card sadaqah-card" aria-labelledby="sadaqah-heading">
      <header className="life-title-line">
        <span aria-hidden="true">
          <Heart size={16} aria-hidden="true" />
        </span>
        <div>
          <h2 id="sadaqah-heading">Sadaqah this week</h2>
          <p>
            {short(dates[0])} – {short(dates[6])}
          </p>
        </div>
      </header>
      <div className="sadaqah-nav">
        <button
          className="plan-button compact"
          type="button"
          aria-label="Previous week"
          onClick={() => navigate(offset + 1)}
        >
          ‹
        </button>
        {offset > 0 && (
          <button className="plan-button compact" type="button" onClick={() => navigate(0)}>
            This week
          </button>
        )}
        <button
          className="plan-button compact"
          type="button"
          aria-label="Next week"
          disabled={!offset}
          onClick={() => navigate(offset - 1)}
        >
          ›
        </button>
      </div>
      <div className="sadaqah-week-total">
        <div>
          <span>Weekly total</span>
          <strong>{money.format(sadaqahTotal(entriesThisWeek))}</strong>
        </div>
        <div>
          <span>
            {entriesThisWeek.length} good {entriesThisWeek.length === 1 ? 'deed' : 'deeds'}
          </span>
          <span>{offset ? 'Completed week' : 'In progress'}</span>
        </div>
      </div>
      <div className="sadaqah-week-days">
        {dates.map(date => {
          const total = sadaqahTotal(entriesThisWeek.filter(entry => entry.date === date));
          const day = weekday.format(parse(date));
          const descriptionId = calendarId + date;
          return (
            <button
              className={total ? 'has-deeds' : undefined}
              key={date}
              type="button"
              aria-current={date === today ? 'date' : undefined}
              aria-pressed={date === selected}
              aria-describedby={descriptionId}
              disabled={date > today}
              onClick={() => setDraft({ ...draft, date })}
            >
              <span>{date === today ? 'Today' : day[0]}</span>
              <strong>
                {total
                  ? total.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 2 })
                  : '—'}
              </strong>
              <span id={descriptionId} hidden>
                {day}, {short(date)}: {money.format(total)}
              </span>
            </button>
          );
        })}
      </div>
      <form
        className="sadaqah-form life-fields"
        aria-labelledby="sadaqah-form-heading"
        onSubmit={save}
        noValidate
        onInput={clear}
      >
        <h3 id="sadaqah-form-heading">{editing ? 'Edit good deed' : 'Log a good deed'}</h3>
        {error && <p role="alert">{error}</p>}
        <div>
          <input
            name="amount"
            aria-label="Amount (optional)"
            type="number"
            min="0"
            max="1000000"
            step=".01"
            inputMode="decimal"
            placeholder={money.format(0)}
            data-error="Enter an amount from 0 to 1,000,000 with up to 2 decimals"
            value={draft.amount}
            onChange={event => setDraft({ ...draft, amount: event.target.value })}
            {...fieldProps(fieldError, 'amount')}
          />
          <input
            name="note"
            aria-label="Where or what (optional)"
            placeholder="Where or what"
            maxLength={300}
            value={draft.note}
            onChange={event => setDraft({ ...draft, note: event.target.value })}
            {...fieldProps(fieldError, 'note')}
          />
          <FieldMessage error={fieldError} name="amount" />
          <FieldMessage error={fieldError} name="note" />
        </div>
        <input
          name="date"
          aria-label="Date for good deed"
          required
          type="date"
          max={today}
          value={selected}
          data-error="Choose a date for the good deed, today or earlier"
          onChange={event => setDraft({ ...draft, date: event.target.value })}
          {...fieldProps(fieldError, 'date')}
        />
        <FieldMessage error={fieldError} name="date" />
        <label className="life-switch">
          <span>Also record in finance ledger</span>
          <input
            type="checkbox"
            role="switch"
            checked={canLink && draft.ledger}
            disabled={!canLink}
            onChange={event => setDraft({ ...draft, ledger: event.target.checked })}
          />
        </label>
        <button className="plan-button primary" type="submit">
          {editing ? (
            'Save good deed'
          ) : (
            <>
              <Plus size={14} aria-hidden="true" /> Log good deed
            </>
          )}
        </button>
        {editing && (
          <button
            className="plan-button"
            type="button"
            onClick={() => {
              setEditing(null);
              setDraft({ date: lastDate, amount: '', note: '', ledger: false });
              setError('');
            }}
          >
            Cancel editing
          </button>
        )}
      </form>
      {entriesThisWeek.length ? (
        <ul className="sadaqah-entries">
          {entriesThisWeek.map(entry => (
            <li key={entry.id}>
              <span>{short(entry.date)}</span>
              <button
                className="sadaqah-entry-title"
                type="button"
                aria-label={`Edit ${entry.note || 'good deed'}`}
                onClick={() => startEditing(entry)}
              >
                {entry.note || 'Good deed'}
              </button>
              <strong>{entry.amount ? money.format(entry.amount) : '—'}</strong>
              <button
                className="plan-icon-button"
                type="button"
                aria-label={`Delete ${entry.note || 'good deed'}`}
                onClick={() => setDeleting(entry)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>No good deeds logged for this week.</p>
      )}
      {message && (
        <p className="sr-only" role="status">
          {message}
        </p>
      )}
      {deleting && (
        <PlannerDialog title="Delete good deed?" close={() => setDeleting(null)}>
          <p className="plan-dialog-message">
            {deleting.ledger ? 'This also removes the linked expense.' : 'Delete this good deed?'}
          </p>
          <footer>
            <button className="plan-button" type="button" onClick={() => setDeleting(null)}>
              Cancel deletion
            </button>
            <button
              className="plan-button danger"
              type="button"
              onClick={() => {
                if (update(entries.filter(entry => entry.id !== deleting.id))) {
                  if (editing?.id === deleting.id) {
                    setEditing(null);
                    setDraft({ date: lastDate, amount: '', note: '', ledger: false });
                  }
                  setDeleting(null);
                } else setDeleting(null);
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
