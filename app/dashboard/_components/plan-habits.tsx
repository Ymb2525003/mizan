import { Check, Diamond, Plus } from 'lucide-react';
import { CategoryChip, CategorySelect, PlanHeader, Trash } from './plan-parts';
import { FieldMessage, fieldProps, type FieldError } from './use-field-error';
import { streak } from '../_lib/quick-add';
import { formatDay } from '../_lib/plan';
import { habitCategories, type HabitKind } from './plan-types';
import type { PlanTools } from './plan-types';

/** Habits: weekly check-ins for positive habits and habits to avoid, with streaks. */
export default function HabitsView({
  tools,
  habitOffset,
  setHabitOffset,
  habitForms,
}: {
  tools: PlanTools;
  habitOffset: number;
  setHabitOffset: (offset: number) => void;
  habitForms: Record<
    HabitKind,
    { error: FieldError; check: (form: HTMLFormElement) => boolean; clear: () => void }
  >;
}) {
  const { plan, date, save, week, range, shortDate, setEditor } = tools;
  const days = week(habitOffset);
  const eligible = days.filter(day => day <= date);
  const possible = eligible.length * plan.habits.length;
  const checked = plan.habits.reduce(
    (count, habit) => count + eligible.filter(day => habit.days[day]).length,
    0
  );
  const todayCount = plan.habits.filter(habit => habit.days[date]).length;
  const longest = plan.habits.reduce<{ name: string; days: number }>(
    (best, habit) => {
      const days = streak(habit, date);
      return !best.name || days > best.days ? { name: habit.name, days } : best;
    },
    { name: '', days: 0 }
  );
  function matrix(kind: HabitKind) {
    const avoidance = kind === 'avoidance';
    const title = avoidance ? 'Avoid / leave bad habits' : 'Positive habits';
    const addLabel = avoidance ? 'Add habit to avoid' : 'Add habit';
    return (
      <section className={avoidance ? 'avoidance-habits' : 'positive-habits'} aria-label={title}>
        <div className="habit-card">
          <header className="habit-heading">
            <div>
              {avoidance && <p className="plan-eyebrow">Break the pattern</p>}
              <h2>{title}</h2>
              <p>
                {avoidance
                  ? 'Check a day when you successfully avoided the habit.'
                  : 'Check a day when you completed the habit.'}
              </p>
            </div>
            {avoidance && (
              <span className="plan-chip habit-score">
                {plan.avoidance.filter(habit => habit.days[date]).length}/{plan.avoidance.length}{' '}
                avoided today
              </span>
            )}
          </header>
          <div
            className="habit-scroll"
            tabIndex={0}
            role="region"
            aria-label={title + ' weekly check-ins'}
          >
            <table>
              {avoidance && (
                <colgroup>
                  <col className="habit-name-column" />
                  <col className="habit-day-column" span={7} />
                  <col className="habit-streak-column" />
                  <col />
                </colgroup>
              )}
              <thead>
                <tr>
                  <th scope="col">{avoidance ? 'Habit to avoid' : 'Habit'}</th>
                  {days.map(day => (
                    <th
                      scope="col"
                      className={day === date ? 'current' : day > date ? 'future' : undefined}
                      key={day}
                      aria-label={formatDay(day, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    >
                      <time dateTime={day} aria-current={day === date ? 'date' : undefined}>
                        {formatDay(day, { weekday: 'short' }).slice(0, 2)}
                        <br />
                        {Number(day.slice(8))}
                      </time>
                    </th>
                  ))}
                  <th scope="col">Streak</th>
                  <th scope="col">
                    <span className="plan-visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {plan[kind].map(habit => (
                  <tr key={habit.id}>
                    <th scope="row">
                      <strong>{habit.name}</strong>
                      <CategoryChip category={habit.tag} />
                    </th>
                    {days.map(day => (
                      <td key={day}>
                        <label
                          className={
                            'habit-cell' + (day === date ? ' current' : day > date ? ' future' : '')
                          }
                        >
                          <input
                            type="checkbox"
                            aria-label={
                              (avoidance ? 'Avoided ' : 'Completed ') +
                              habit.name +
                              ' on ' +
                              shortDate(day)
                            }
                            checked={Boolean(habit.days[day])}
                            onChange={event => {
                              const checked = event.currentTarget.checked;
                              const updated = { ...habit.days };
                              if (checked) updated[day] = true;
                              else delete updated[day];
                              save({
                                ...plan,
                                [kind]: plan[kind].map(item =>
                                  item.id === habit.id ? { ...item, days: updated } : item
                                ),
                              });
                            }}
                          />
                          <span aria-hidden="true">
                            <Check size={14} aria-hidden="true" />
                          </span>
                        </label>
                      </td>
                    ))}
                    <td>
                      <span className="habit-streak">
                        <span aria-hidden="true">
                          <Diamond size={12} aria-hidden="true" />
                        </span>
                        {streak(habit, date)}
                      </span>
                    </td>
                    <td>
                      <div className="habit-actions">
                        <button
                          className="plan-button compact"
                          id={`habit-edit-${kind}-${habit.id}`}
                          aria-label={'Edit ' + habit.name}
                          onClick={() => setEditor({ kind, item: habit })}
                        >
                          Edit
                        </button>
                        <button
                          className="plan-icon-button"
                          aria-label={'Delete ' + habit.name}
                          onClick={() =>
                            setEditor({
                              kind: 'delete',
                              collection: kind,
                              id: habit.id,
                              name: habit.name,
                            })
                          }
                        >
                          {avoidance ? (
                            <svg
                              className="habit-delete-icon"
                              aria-hidden="true"
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M7 4.5h11v11H7L1.5 10 7 4.5Z M9.5 7.5l5 5m0-5-5 5" />
                            </svg>
                          ) : (
                            <Trash />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!plan[kind].length && (
            <div className="empty empty-action">
              <p>
                {avoidance
                  ? 'Nothing to avoid yet. List a habit you want to leave and check each day you stay clear of it.'
                  : 'No habits yet. Add a small daily habit and check it off each day to build a streak.'}
              </p>
              <button
                type="button"
                className="plan-button compact"
                onClick={event =>
                  event.currentTarget
                    .closest('section')
                    ?.querySelector<HTMLInputElement>('.habit-form input[name="name"]')
                    ?.focus()
                }
              >
                {avoidance ? 'Add first habit to avoid' : 'Add first habit'}
              </button>
            </div>
          )}
        </div>
        <form
          className="habit-form"
          noValidate
          onInput={habitForms[kind].clear}
          onSubmit={event => {
            event.preventDefault();
            const form = event.currentTarget;
            if (!habitForms[kind].check(form)) return;
            const fields = new FormData(form);
            const name = String(fields.get('name')).trim();
            if (
              name &&
              save({
                ...plan,
                [kind]: [
                  ...plan[kind],
                  {
                    id: crypto.randomUUID(),
                    name,
                    tag: String(fields.get('category')),
                    days: {},
                  },
                ],
              })
            )
              form.reset();
          }}
        >
          <input
            name="name"
            maxLength={200}
            aria-label={avoidance ? 'Habit to avoid' : 'Habit name'}
            required
            pattern={String.raw`.*\S.*`}
            data-error={avoidance ? 'Enter a habit to avoid' : 'Enter a habit name'}
            placeholder={
              avoidance
                ? 'Habit to leave, e.g. Late-night scrolling'
                : 'New habit, e.g. Sleep by 11 PM'
            }
            {...fieldProps(habitForms[kind].error, 'name')}
          />
          <CategorySelect
            value="Work"
            label={avoidance ? 'Avoidance category' : 'Habit category'}
            options={habitCategories}
          />
          <button className={'plan-button' + (avoidance ? '' : ' primary')} type="submit">
            <Plus size={14} aria-hidden="true" /> {addLabel}
          </button>
          <FieldMessage error={habitForms[kind].error} name="name" />
        </form>
      </section>
    );
  }
  return (
    <section className="plan-page habits-page">
      <PlanHeader label="Habits" title="Habit matrix">
        <div className="plan-actions habit-week">
          <button
            className="week-collapse"
            aria-label="Previous habit week"
            onClick={() => setHabitOffset(habitOffset - 1)}
          >
            ‹
          </button>
          <b>{range(days)}</b>
          <button
            className="week-collapse"
            aria-label="Next habit week"
            disabled={habitOffset === 0}
            onClick={() => setHabitOffset(habitOffset + 1)}
          >
            ›
          </button>
        </div>
      </PlanHeader>
      <div className="habit-stats">
        <section>
          <p>Week completion</p>
          <b>{possible ? Math.round((checked / possible) * 100) + '%' : '—'}</b>
          <small>
            {checked} of {possible} check-ins
          </small>
        </section>
        <section>
          <p>Longest streak</p>
          <b>{longest.days} days</b>
          {longest.name && <small>{longest.name}</small>}
        </section>
        <section>
          <p>Today</p>
          <b>
            {todayCount}/{plan.habits.length}
          </b>
          <small>Habits checked</small>
        </section>
      </div>
      {matrix('habits')}
      {matrix('avoidance')}
    </section>
  );
}
