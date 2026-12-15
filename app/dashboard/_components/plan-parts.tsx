import type { ReactNode } from 'react';
import { categories } from '../_lib/quick-add';
import type { View } from './dashboard-shell';

export function PlanHeader({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="plan-header">
      <div>
        <p>{label}</p>
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function CategorySelect({
  value,
  label = 'Category',
  options = categories,
}: {
  value: string;
  label?: string;
  options?: string[];
}) {
  return (
    <select name="category" aria-label={label} defaultValue={value}>
      {options.map(category => (
        <option key={category}>{category}</option>
      ))}
      {!options.includes(value) && <option>{value}</option>}
    </select>
  );
}

export function CategoryChip({ category }: { category: string }) {
  return (
    <span className="plan-chip" data-category={category}>
      {category}
    </span>
  );
}

export function Trash() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 4h18M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M5 7v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7" />
    </svg>
  );
}

/** Month / Week switch shared by the Calendar and Week planner. */
export function CalendarViewSwitch({
  current,
  openView,
}: {
  current: 'calendar' | 'week';
  openView: (view: View) => void;
}) {
  return (
    <div className="task-filters" role="group" aria-label="Calendar view">
      {(
        [
          ['calendar', 'Month'],
          ['week', 'Week'],
        ] as const
      ).map(([target, label]) => (
        <button
          key={target}
          type="button"
          aria-pressed={current === target}
          onClick={() => {
            if (current !== target) openView(target);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
