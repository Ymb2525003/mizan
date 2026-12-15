/**
 * A repeating task is saved once: `date` is its first day and `repeat` says which later days it appears on.
 * Ticks are kept per day in `repeat.done`, and days removed with "Only this one" in `repeat.skip`.
 */
export type Repeat = {
  every: 'daily' | 'weekdays' | 'weekly';
  until?: string;
  skip?: string[];
  done?: string[];
};
export type Task = {
  id: string;
  title: string;
  date: string;
  time: string;
  tag: string;
  description: string;
  done: boolean;
  duration?: number;
  focus?: boolean;
  repeat?: Repeat;
};
/** A task as shown on one day. For a repeating task `series` is the saved task's id and `id` is `<series>@<date>`. Never saved. */
export type ShownTask = Task & { series?: string };
export type Event = { id: string; title: string; date: string; time: string; description: string };
export type Habit = { id: string; name: string; tag: string; days: Record<string, true> };
export type Plan = { v: 1; tasks: Task[]; events: Event[]; habits: Habit[]; avoidance: Habit[] };

export const PLAN_KEY = 'mizan.preview.plan.v1';

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const addDays = (date: string, amount: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + amount);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const monday = (date: string) => {
  const d = new Date(`${date}T12:00:00`);
  return addDays(date, -(d.getDay() + 6) % 7);
};
export const formatDay = (
  date: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'short', day: 'numeric' }
) => {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat('en-GB', options).format(parsed);
};

export const repeatLabels: Record<Repeat['every'], string> = {
  daily: 'every day',
  weekdays: 'every weekday (Mon–Fri)',
  weekly: 'every week',
};
const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay();

/** True when the task appears on `day`. */
export function repeatsOn(task: Task, day: string) {
  const rule = task.repeat;
  if (!rule) return task.date === day;
  if (day < task.date || (rule.until && day > rule.until) || rule.skip?.includes(day)) return false;
  const dayOfWeek = weekday(day);
  return (
    rule.every === 'daily' ||
    (rule.every === 'weekdays'
      ? dayOfWeek >= 1 && dayOfWeek <= 5
      : dayOfWeek === weekday(task.date))
  );
}

const occurrence = (task: Task, day: string): ShownTask => ({
  ...task,
  id: `${task.id}@${day}`,
  series: task.id,
  date: day,
  done: Boolean(task.repeat?.done?.includes(day)),
});

/** Every task shown on `day`, repeating ones included. */
export const tasksOnDay = (tasks: Task[], day: string): ShownTask[] =>
  tasks.flatMap(task =>
    !repeatsOn(task, day) ? [] : task.repeat ? [occurrence(task, day)] : [task]
  );

/** The days of repeating tasks from `from` to `to` (inclusive). Single tasks are not included. */
export function repeatingBetween(tasks: Task[], from: string, to: string): ShownTask[] {
  const series = tasks.filter(task => task.repeat);
  const shown: ShownTask[] = [];
  if (!series.length) return shown;
  for (let day = from; day <= to; day = addDays(day, 1))
    for (const task of series) if (repeatsOn(task, day)) shown.push(occurrence(task, day));
  return shown;
}

export const emptyPlan = (): Plan => ({ v: 1, tasks: [], events: [], habits: [], avoidance: [] });
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const validRepeat = (value: unknown) =>
  value === undefined ||
  (record(value) &&
    (value.every === 'daily' || value.every === 'weekdays' || value.every === 'weekly') &&
    (value.until === undefined || isDay(value.until)) &&
    [value.skip, value.done].every(
      days => days === undefined || (Array.isArray(days) && days.every(isDay))
    ));
const validTask = (value: unknown): value is Task =>
  record(value) &&
  validRepeat(value.repeat) &&
  typeof value.id === 'string' &&
  !!value.id &&
  typeof value.title === 'string' &&
  typeof value.date === 'string' &&
  typeof value.time === 'string' &&
  typeof value.tag === 'string' &&
  typeof value.description === 'string' &&
  typeof value.done === 'boolean' &&
  (value.duration === undefined ||
    (typeof value.duration === 'number' &&
      Number.isInteger(value.duration) &&
      value.duration >= 5 &&
      value.duration <= 600)) &&
  (value.focus === undefined || typeof value.focus === 'boolean');
const validEvent = (value: unknown): value is Event =>
  record(value) &&
  typeof value.id === 'string' &&
  !!value.id &&
  typeof value.title === 'string' &&
  typeof value.date === 'string' &&
  typeof value.time === 'string' &&
  typeof value.description === 'string';
const validHabit = (value: unknown): value is Habit =>
  record(value) &&
  typeof value.id === 'string' &&
  !!value.id &&
  typeof value.name === 'string' &&
  typeof value.tag === 'string' &&
  record(value.days) &&
  Object.values(value.days).every(day => day === true);
export function readPlan(raw: string | null): Plan {
  if (raw === null) return emptyPlan();
  const value: unknown = JSON.parse(raw);
  if (
    !record(value) ||
    value.v !== 1 ||
    !Array.isArray(value.tasks) ||
    !value.tasks.every(validTask) ||
    !Array.isArray(value.events) ||
    !value.events.every(validEvent) ||
    !Array.isArray(value.habits) ||
    !value.habits.every(validHabit) ||
    !Array.isArray(value.avoidance) ||
    !value.avoidance.every(validHabit)
  )
    throw new Error('Plan data could not be read. The saved value has been left unchanged.');
  return value as Plan;
}
