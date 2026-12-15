import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { categories } from '../_lib/quick-add';
import type { Event, Habit, Plan, Repeat, ShownTask, Task } from '../_lib/plan';
import type { View } from './dashboard-shell';

/** Shared pieces of the Plan workspace (Today, Week, Calendar, Tasks, Habits and their dialogs). */
export const habitCategories = categories.filter(category => category !== 'Money');
export const filters = [
  ['all', 'All'],
  ['focus', 'Deep focus'],
  ['todo', 'To do'],
  ['done', 'Done'],
] as const;
export type HabitKind = 'habits' | 'avoidance';
export type RepeatChoice = 'never' | Repeat['every'];
export const repeatOptions: [RepeatChoice, string][] = [
  ['never', 'Does not repeat'],
  ['daily', 'Every day'],
  ['weekdays', 'Every weekday (Mon–Fri)'],
  ['weekly', 'Every week'],
];
/** How many days back and ahead the Tasks list and the Work panel show repeating tasks. */
export const REPEAT_PAST = 7;
export const REPEAT_AHEAD = 14;
export type Editor =
  // scope 'one': one day of a repeating task (item is that day); 'all': the whole repeating task (item is the saved task).
  | { kind: 'task'; date: string; item?: ShownTask; showDetails?: boolean; scope?: 'one' | 'all' }
  | { kind: 'repeat-scope'; action: 'edit' | 'delete'; item: ShownTask; showDetails: boolean }
  | { kind: 'event'; date: string; item?: Event }
  | { kind: HabitKind; item: Habit }
  | { kind: 'delete'; collection: keyof Omit<Plan, 'v'>; id: string; name: string };

export type TaskFilter = (typeof filters)[number][0];
export type DayRow = (ShownTask | Event) & { task: boolean; done?: boolean };

/** What every Plan view uses: the plan, today's date, saving, task rows and date helpers. */
export type PlanTools = {
  plan: Plan;
  date: string;
  save: (next: Plan) => boolean;
  row: (item: ShownTask | Event, task: boolean, detailed?: boolean) => ReactNode;
  dayRows: (day: string) => DayRow[];
  tasksOn: (day: string) => ShownTask[];
  eventsOn: (day: string) => Event[];
  week: (offset: number) => string[];
  shortDate: (day: string) => string;
  range: (days: string[]) => string;
  addTask: (day: string, showDetails?: boolean) => void;
  setEditor: Dispatch<SetStateAction<Editor | null>>;
  openView: (view: View) => void;
  openCount: (items: Task[]) => number;
};
