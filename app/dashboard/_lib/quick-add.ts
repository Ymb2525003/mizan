import { addDays, type Habit } from './plan';

/** Task areas, in the order the planner lists them. */
export const categories = [
  'Work',
  'Health',
  'Soul',
  'Money',
  'Screen',
  'Personal',
  'Uncategorized',
];

export const blankTask = { title: '', date: '', time: '', tag: 'Uncategorized', description: '' };

/** Sorts by date, then time (untimed last), then title. */
export const ordered = <T extends { date: string; time: string; title?: string }>(items: T[]) =>
  [...items].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time || '99:99').localeCompare(b.time || '99:99') ||
      (a.title || '').localeCompare(b.title || '')
  );

/** Days in a row the habit was done, counting back from `date` (or from the day before, if `date` is not ticked yet). */
export function streak(habit: Habit, date: string) {
  let day = habit.days[date] ? date : addDays(date, -1);
  let count = 0;
  while (habit.days[day]) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

/**
 * Reads a quick-add line such as "Gym @6pm 1h #health !" into a task:
 * `@6pm` or `@18:30` time (a bare 1–5 means afternoon), `1h`/`45m` duration (5–600 minutes, default 30),
 * `#area` (or an alias such as #gym), `tomorrow`, and `!` for deep focus. Anything it cannot read stays in the title.
 */
export function parseQuick(value: string, date: string) {
  let time = '';
  let duration = 30;
  let tag = blankTask.tag;
  const aliases = new Map([
    ['gym', 'Health'],
    ['fitness', 'Health'],
    ['spirit', 'Soul'],
    ['finance', 'Money'],
  ]);
  const focus = /(?:^|\s)!(?=\s|$)/.test(value);
  const tomorrow = /(?:^|\s)tomorrow(?=\s|$)/i.test(value);
  const title = value
    .replace(
      /(?:^|\s)@(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=\s|$)/i,
      (match, hour, minute = '00', meridiem) => {
        const h = Number(hour);
        if (Number(minute) > 59 || (meridiem ? h < 1 || h > 12 : h > 23)) return match;
        const normalized = meridiem
          ? (h % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0)
          : h > 0 && h < 6
            ? h + 12
            : h;
        time = String(normalized).padStart(2, '0') + ':' + minute;
        return ' ';
      }
    )
    .replace(
      /(?:^|\s)(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)(?=\s|$)/i,
      (_, number, unit) => {
        duration = Math.max(
          5,
          Math.min(600, Math.round(Number(number) * (/^h/i.test(unit) ? 60 : 1)))
        );
        return ' ';
      }
    )
    .replace(/(?:^|\s)#(\w+)(?=\s|$)/i, (match, name: string) => {
      const category =
        categories.find(item => item.toLowerCase() === name.toLowerCase()) ??
        aliases.get(name.toLowerCase());
      if (!category) return match;
      tag = category;
      return ' ';
    })
    .replace(/(?:^|\s)(?:tomorrow|!)(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    ...blankTask,
    title,
    date: tomorrow ? addDays(date, 1) : date,
    time,
    duration,
    tag,
    focus,
  };
}
