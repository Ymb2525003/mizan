import type { Dispatch, SetStateAction } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { CalendarViewSwitch, PlanHeader } from './plan-parts';
import { formatDay } from '../_lib/plan';
import type { PlanTools } from './plan-types';

/** Week planner: seven day columns that can be collapsed. */
export default function WeekView({
  tools,
  weekOffset,
  setWeekOffset,
  collapsedDays,
  setCollapsedDays,
}: {
  tools: PlanTools;
  weekOffset: number;
  setWeekOffset: (offset: number) => void;
  collapsedDays: Set<string>;
  setCollapsedDays: Dispatch<SetStateAction<Set<string>>>;
}) {
  const { date, week, range, shortDate, dayRows, row, addTask, openView } = tools;
  const days = week(weekOffset);
  return (
    <section className="plan-page week-page">
      <PlanHeader label="Weekly planner" title={range(days)}>
        <div className="plan-actions">
          <CalendarViewSwitch current="week" openView={openView} />
          <button className="plan-button" onClick={() => setWeekOffset(weekOffset - 1)}>
            Previous Week
          </button>
          <button className="plan-button" onClick={() => setWeekOffset(0)}>
            Today
          </button>
          <button className="plan-button" onClick={() => setWeekOffset(weekOffset + 1)}>
            Next Week
          </button>
        </div>
      </PlanHeader>
      <div className="week-grid">
        {days.map(day => {
          const collapsed = collapsedDays.has(day);
          const items = dayRows(day);
          return (
            <section className={'week-day' + (day === date ? ' current' : '')} key={day}>
              <header className="week-day-head">
                <button
                  className="week-collapse"
                  aria-expanded={!collapsed}
                  aria-label={(collapsed ? 'Show' : 'Hide') + ' tasks for ' + formatDay(day)}
                  onClick={() =>
                    setCollapsedDays(previous => {
                      const next = new Set(previous);
                      if (next.has(day)) next.delete(day);
                      else next.add(day);
                      return next;
                    })
                  }
                >
                  {collapsed ? (
                    <ChevronRight size={14} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={14} aria-hidden="true" />
                  )}
                </button>
                <h2>
                  {formatDay(day, { weekday: 'long' })} {shortDate(day)}
                </h2>
                <button
                  className="plan-button compact"
                  aria-label={'Add task on ' + formatDay(day)}
                  onClick={() => addTask(day)}
                >
                  <Plus size={14} aria-hidden="true" /> Add
                </button>
              </header>
              {!collapsed && (
                <div className="week-items">
                  {items.length ? (
                    items.map(item => row(item, item.task))
                  ) : (
                    <p className="empty">Nothing planned.</p>
                  )}
                </div>
              )}
              <button className="plan-button compact week-add-task" onClick={() => addTask(day)}>
                <Plus size={14} aria-hidden="true" /> Add task
              </button>
            </section>
          );
        })}
      </div>
    </section>
  );
}
