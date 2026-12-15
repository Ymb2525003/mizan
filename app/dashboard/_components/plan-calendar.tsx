import { Plus } from 'lucide-react';
import { CalendarViewSwitch, PlanHeader } from './plan-parts';
import { addDays, formatDay, monday } from '../_lib/plan';
import type { PlanTools } from './plan-types';

/** Month calendar with the selected day's events and tasks. */
export default function CalendarView({
  tools,
  month,
  selected,
  selectDate,
  changeMonth,
}: {
  tools: PlanTools;
  month: string;
  selected: string;
  selectDate: (day: string) => void;
  changeMonth: (amount: number) => void;
}) {
  const { date, tasksOn, eventsOn, row, addTask, setEditor, openView } = tools;
  const days = Array.from({ length: 42 }, (_, index) => addDays(monday(month + '-01'), index));
  const tasks = tasksOn(selected);
  const events = eventsOn(selected);
  return (
    <section className="plan-page calendar-page">
      <PlanHeader
        label="Monthly planner"
        title={formatDay(month + '-01', { month: 'long', year: 'numeric' })}
      >
        <div className="plan-actions">
          <CalendarViewSwitch current="calendar" openView={openView} />
          <button className="plan-button" onClick={() => changeMonth(-1)}>
            Previous Month
          </button>
          <button className="plan-button" onClick={() => selectDate(date)}>
            Today
          </button>
          <button className="plan-button" onClick={() => changeMonth(1)}>
            Next Month
          </button>
        </div>
      </PlanHeader>
      <div className="calendar-layout">
        <section className="plan-calendar" aria-label="Month calendar">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
            <b key={day}>{day}</b>
          ))}
          {days.map(day => {
            const calendarEvents = eventsOn(day);
            const calendarTasks = tasksOn(day);
            const items = [
              ...calendarEvents.map(item => ({ ...item, task: false, done: false })),
              ...calendarTasks.map(item => ({ ...item, task: true })),
            ];
            return (
              <button
                className={day.slice(0, 7) !== month ? 'outside' : ''}
                aria-pressed={day === selected}
                aria-current={day === date ? 'date' : undefined}
                aria-label={`${formatDay(day)}, ${calendarEvents.length} events and ${calendarTasks.length} tasks${items.length ? ': ' + items.map(item => item.title).join(', ') : ''}`}
                key={day}
                onClick={() => selectDate(day)}
              >
                <strong>{Number(day.slice(8))}</strong>
                {items.slice(0, 3).map(item => (
                  <span
                    key={(item.task ? 'task-' : 'event-') + item.id}
                    className={'plan-chip' + (item.done ? ' calendar-done' : '')}
                    title={item.title}
                    data-category={item.task ? 'Work' : 'Personal'}
                  >
                    {item.title}
                  </span>
                ))}
                {items.length > 3 && <small>+{items.length - 3} more</small>}
              </button>
            );
          })}
        </section>
        <aside className="calendar-detail">
          <section>
            <p className="plan-eyebrow">{formatDay(selected)}</p>
            <h2>Important events</h2>
            {events.length ? (
              events.map(item => row(item, false))
            ) : (
              <p className="empty">No events on this date.</p>
            )}
            <button
              className="plan-button primary"
              onClick={() => setEditor({ kind: 'event', date: selected })}
            >
              <Plus size={14} aria-hidden="true" /> Add event
            </button>
          </section>
          <section>
            <h2>Weekly planner tasks</h2>
            {tasks.length ? (
              tasks.map(item => row(item, true))
            ) : (
              <p className="empty">No tasks on this date.</p>
            )}
            <button className="plan-button compact" onClick={() => addTask(selected)}>
              <Plus size={14} aria-hidden="true" /> Add task
            </button>
          </section>
        </aside>
      </div>
    </section>
  );
}
