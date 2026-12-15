export const TASK_KEY = 'mizan.preview.tasks.v1';
export const categories = [
  'Uncategorized',
  'Work',
  'Health',
  'Soul',
  'Money',
  'Screen',
  'Personal',
] as const;

export type Task = {
  id: string;
  title: string;
  date: string;
  time: string;
  tag: string;
  description: string;
  done: boolean;
  legacy?: Record<string, unknown>;
};

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isTime = (value: string) => value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function importLegacyTasks(raw: string, existing: Task[]): { tasks: Task[]; added: number } {
  const data: unknown = JSON.parse(raw);
  if (
    !data ||
    typeof data !== 'object' ||
    !('v' in data) ||
    data.v !== 2 ||
    !('tasks' in data) ||
    !Array.isArray(data.tasks)
  )
    throw new Error('Expected a version 2 legacy planner export with tasks.');
  const ids = new Set<string>();
  const converted: Task[] = data.tasks.map((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item))
      throw new Error('A task is invalid; nothing was imported.');
    const task = item as Record<string, unknown>;
    if (
      typeof task.id !== 'string' ||
      !task.id ||
      ids.has(task.id) ||
      typeof task.title !== 'string' ||
      !task.title.trim() ||
      typeof task.date !== 'string' ||
      !isDate(task.date) ||
      (task.start != null &&
        (typeof task.start !== 'number' ||
          !Number.isFinite(task.start) ||
          task.start < 0 ||
          task.start >= 24)) ||
      (task.done != null && typeof task.done !== 'boolean') ||
      (task.tag != null && typeof task.tag !== 'string') ||
      (task.description != null && typeof task.description !== 'string')
    )
      throw new Error('A task is invalid or has a duplicate ID; nothing was imported.');
    ids.add(task.id);
    const minutes = task.start == null ? null : Math.round((task.start as number) * 60);
    if (minutes !== null && minutes >= 1440)
      throw new Error('A task time is invalid; nothing was imported.');
    return {
      id: `legacy:${task.id}`,
      title: task.title,
      date: task.date,
      time:
        minutes === null
          ? ''
          : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
      tag: typeof task.tag === 'string' ? task.tag : 'Uncategorized',
      description: typeof task.description === 'string' ? task.description : '',
      done: task.done === true,
      legacy: task,
    };
  });
  const known = new Set(existing.map(task => task.id));
  const additions = converted.filter(task => !known.has(task.id));
  return { tasks: [...existing, ...additions], added: additions.length };
}

export function readTasks(): Task[] {
  const raw = localStorage.getItem(TASK_KEY);
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (
    !Array.isArray(value) ||
    !value.every(
      item =>
        item &&
        typeof item.id === 'string' &&
        item.id &&
        typeof item.title === 'string' &&
        item.title.trim() &&
        typeof item.date === 'string' &&
        isDate(item.date) &&
        typeof item.time === 'string' &&
        isTime(item.time) &&
        typeof item.tag === 'string' &&
        typeof item.description === 'string' &&
        typeof item.done === 'boolean'
    )
  )
    throw new Error('Invalid task data');
  const ids = value.map(item => item.id);
  if (new Set(ids).size !== ids.length) throw new Error('Invalid task data');
  return value;
}
