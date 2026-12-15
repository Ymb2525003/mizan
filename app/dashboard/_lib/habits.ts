export const HABIT_KEY = 'mizan.preview.habits.v1';
export const habitCategories = [
  'Uncategorized',
  'Work',
  'Health',
  'Soul',
  'Money',
  'Screen',
  'Personal',
] as const;

export type Habit = {
  id: string;
  name: string;
  tag: string;
  days: Record<string, true>;
  legacy?: Record<string, unknown>;
};
export type HabitStore = { positive: Habit[]; avoidance: Habit[] };

const isDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function isHabit(value: unknown): value is Habit {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !value.id ||
    typeof value.name !== 'string' ||
    !value.name.trim() ||
    typeof value.tag !== 'string' ||
    !isRecord(value.days)
  )
    return false;
  return Object.entries(value.days).every(([date, checked]) => isDate(date) && checked === true);
}

function validateCollection(value: unknown): Habit[] {
  if (!Array.isArray(value) || !value.every(isHabit)) throw new Error('Invalid habit data');
  const ids = value.map(habit => habit.id);
  if (new Set(ids).size !== ids.length) throw new Error('Invalid habit data');
  return value;
}

export function readHabits(): HabitStore {
  const raw = localStorage.getItem(HABIT_KEY);
  if (raw === null) return { positive: [], avoidance: [] };
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value)) throw new Error('Invalid habit data');
  return {
    positive: validateCollection(value.positive),
    avoidance: validateCollection(value.avoidance),
  };
}

function copyLegacyCollection(value: unknown, kind: 'positive' | 'avoidance'): Habit[] {
  if (!Array.isArray(value))
    throw new Error(
      'Expected positive and avoidance habit lists in a version 2 legacy planner export.'
    );
  const seen = new Set<string>();
  return value.map(item => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      !item.id ||
      seen.has(item.id) ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      (item.tag != null && typeof item.tag !== 'string') ||
      !isRecord(item.days) ||
      !Object.entries(item.days).every(([date, checked]) => isDate(date) && checked === true)
    )
      throw new Error('A legacy habit is invalid or has a duplicate ID; nothing was imported.');
    seen.add(item.id);
    return {
      id: `legacy:${kind}:${item.id}`,
      name: item.name,
      tag: typeof item.tag === 'string' ? item.tag : 'Uncategorized',
      days: item.days as Record<string, true>,
      legacy: item,
    };
  });
}

export function importLegacyHabits(
  raw: string,
  existing: HabitStore
): { habits: HabitStore; added: number } {
  const data: unknown = JSON.parse(raw);
  if (!isRecord(data) || data.v !== 2)
    throw new Error('Expected a version 2 legacy planner export.');
  const positive = copyLegacyCollection(data.habits, 'positive');
  const avoidance = copyLegacyCollection(data.badHabits, 'avoidance');
  const addMissing = (current: Habit[], incoming: Habit[]) => {
    const known = new Set(current.map(habit => habit.id));
    return incoming.filter(habit => !known.has(habit.id));
  };
  const positiveAdditions = addMissing(existing.positive, positive);
  const avoidanceAdditions = addMissing(existing.avoidance, avoidance);
  return {
    habits: {
      positive: [...existing.positive, ...positiveAdditions],
      avoidance: [...existing.avoidance, ...avoidanceAdditions],
    },
    added: positiveAdditions.length + avoidanceAdditions.length,
  };
}
