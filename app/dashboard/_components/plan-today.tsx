import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { PlanHeader } from './plan-parts';
import { formatDay } from '../_lib/plan';
import type { PlanTools } from './plan-types';

/** Today: progress and the day's tasks and events. */
export default function TodayView({
  tools,
  greetingName,
  banner,
  checklist,
}: {
  tools: PlanTools;
  greetingName: string;
  banner?: ReactNode;
  checklist?: (addTask: () => void) => ReactNode;
}) {
  const { date, tasksOn, dayRows, row, addTask } = tools;
  const tasks = tasksOn(date);
  const complete = tasks.filter(item => item.done).length;
  const percent = tasks.length ? Math.round((complete / tasks.length) * 100) : 0;
  const items = dayRows(date);
  const hours = new Date().getHours();
  const greeting = hours < 12 ? 'Good morning' : hours < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <section className="plan-page today-page">
      {banner}
      <PlanHeader label="Today" title={formatDay(date)}>
        <button className="plan-button primary" onClick={() => addTask(date)}>
          <Plus size={14} aria-hidden="true" /> Add task
        </button>
      </PlanHeader>
      {greetingName.trim() && (
        <p className="today-greeting">
          {greeting}, {greetingName.trim()}
        </p>
      )}
      {checklist?.(() => addTask(date, true))}
      <section className="plan-progress">
        <b>
          {complete} of {tasks.length} tasks completed
        </b>
        <span>{percent}%</span>
        <i
          role="progressbar"
          aria-label="Today's task completion"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <em style={{ width: percent + '%' }} />
        </i>
        <small>
          <span>Completed: {complete}</span>
          <span>Remaining: {tasks.length - complete}</span>
        </small>
      </section>
      <section className="plan-list">
        {items.length ? (
          items.map(item => row(item, item.task))
        ) : (
          <div className="empty empty-action">
            <p>Today lists the tasks and events planned for this date.</p>
            <button
              type="button"
              className="plan-button compact"
              onClick={() => addTask(date, true)}
            >
              Plan your first task
            </button>
          </div>
        )}
      </section>
    </section>
  );
}
