import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight, Circle, Plus, Search, Square, Sun } from 'lucide-react';
import { PlanHeader } from './plan-parts';
import { FieldMessage, fieldProps, type FieldError } from './use-field-error';
import { categories, ordered } from '../_lib/quick-add';
import { addDays, formatDay, repeatingBetween, type ShownTask } from '../_lib/plan';
import { filters, REPEAT_AHEAD, REPEAT_PAST, type TaskFilter } from './plan-types';
import type { PlanTools } from './plan-types';

/** Tasks: quick add, filters, and the list grouped by overdue, today, upcoming and done. */
export default function TasksView({
  tools,
  filter,
  setFilter,
  area,
  setArea,
  showDone,
  setShowDone,
  quickAdd,
  quickForm,
  setCommandOpen,
}: {
  tools: PlanTools;
  filter: TaskFilter;
  setFilter: (filter: TaskFilter) => void;
  area: string;
  setArea: (area: string) => void;
  showDone: boolean;
  setShowDone: (show: boolean) => void;
  quickAdd: (value: string) => boolean;
  quickForm: { error: FieldError; check: (form: HTMLFormElement) => boolean; clear: () => void };
  setCommandOpen: (open: boolean) => void;
}) {
  const { plan, date, shortDate, row, addTask, openCount } = tools;
  const { error: quickError, check: checkQuick, clear: clearQuick } = quickForm;
  // Repeating tasks show their days from a week ago to two weeks ahead; missed days are not listed as overdue.
  const shown: ShownTask[] = [
    ...plan.tasks.filter(item => !item.repeat),
    ...repeatingBetween(plan.tasks, addDays(date, -REPEAT_PAST), addDays(date, REPEAT_AHEAD)),
  ];
  const tasks = ordered(
    shown.filter(
      item =>
        (area === 'All areas' || item.tag === area) &&
        (filter === 'all' ||
          (filter === 'focus' && item.focus) ||
          (filter === 'todo' && !item.done) ||
          (filter === 'done' && item.done))
    )
  );
  const overdue = tasks.filter(item => !item.series && !item.done && item.date < date);
  const current = tasks.filter(item => item.date === date);
  const completed = tasks.filter(item => item.done && item.date < date);
  const upcoming = new Map<string, ShownTask[]>();
  for (const item of tasks.filter(item => item.date > date)) {
    const group = upcoming.get(item.date);
    if (group) group.push(item);
    else upcoming.set(item.date, [item]);
  }
  const group = (label: string, caption: string, entries: ShownTask[], marker: ReactNode) =>
    entries.length > 0 && (
      <section>
        <h2 className="task-group">
          <span aria-hidden="true">{marker}</span>
          {label}
          <small>· {caption}</small>
          <output>{entries.length}</output>
        </h2>
        {entries.map(item => row(item, true, true))}
      </section>
    );
  const hasTasks = plan.tasks.length > 0;
  return (
    <section className="plan-page tasks-page">
      <PlanHeader label={openCount(plan.tasks) + ' open today and overdue'} title="Tasks">
        <div className="plan-actions">
          {hasTasks && (
            <div className="task-filters" role="group" aria-label="Task status">
              {filters.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <button className="plan-button primary" onClick={() => addTask(date, true)}>
            <Plus size={14} aria-hidden="true" /> New task
          </button>
        </div>
      </PlanHeader>
      {hasTasks && (
        <div className="task-areas" role="group" aria-label="Life area">
          {['All areas', ...categories].map(category => (
            <button
              key={category}
              className="plan-chip"
              data-category={category}
              aria-pressed={category === area}
              onClick={() => setArea(category)}
            >
              {category}
            </button>
          ))}
        </div>
      )}
      <form
        className="task-quick"
        noValidate
        onInput={clearQuick}
        onSubmit={event => {
          event.preventDefault();
          const form = event.currentTarget;
          const input = form.elements.namedItem('quick') as HTMLInputElement;
          if (!checkQuick(form)) return;
          if (quickAdd(input.value)) {
            form.reset();
            return;
          }
          input.setCustomValidity('Enter a task title.');
          checkQuick(form);
        }}
      >
        <button type="submit" aria-label="Save quick task">
          <Plus size={14} aria-hidden="true" />
        </button>
        <input
          name="quick"
          maxLength={200}
          aria-label="Add a task"
          placeholder="Add a task · try “Call bank @3pm 15m #money”"
          required
          pattern={String.raw`.*\S.*`}
          data-error="Enter a task title."
          autoComplete="off"
          {...fieldProps(quickError, 'quick')}
        />
        <button
          type="button"
          className="quick-command"
          aria-label="Open command search"
          onClick={() => setCommandOpen(true)}
        >
          <Search size={14} aria-hidden="true" />
        </button>
      </form>
      <FieldMessage error={quickError} name="quick" />
      <div className="plan-list">
        {!hasTasks ? (
          <div className="empty empty-action">
            <p>Tasks keep track of what you need to do and when.</p>
            <button
              type="button"
              className="plan-button compact"
              onClick={() => addTask(date, true)}
            >
              Add first task
            </button>
          </div>
        ) : (
          !tasks.length && <p className="empty">No tasks match.</p>
        )}
        {group(
          'Overdue',
          'move or finish these first',
          overdue,
          <Circle size={8} aria-hidden="true" />
        )}
        {group('Today', shortDate(date), current, <Sun size={14} aria-hidden="true" />)}
        {[...upcoming].map(([day, entries]) => (
          <div key={day}>
            {group(
              day === addDays(date, 1) ? 'Tomorrow' : formatDay(day, { weekday: 'long' }),
              shortDate(day),
              entries,
              <Square size={14} aria-hidden="true" />
            )}
          </div>
        ))}
        {completed.length > 0 && (
          <>
            <button
              className="task-group"
              aria-expanded={showDone}
              onClick={() => setShowDone(!showDone)}
            >
              <span aria-hidden="true">
                {showDone ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </span>
              Completed earlier<output>{completed.length}</output>
            </button>
            {showDone && completed.map(item => row(item, true, true))}
          </>
        )}
      </div>
    </section>
  );
}
