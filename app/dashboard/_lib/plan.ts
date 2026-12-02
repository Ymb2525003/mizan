export type Task = { id: string; title: string; date: string; time: string; tag: string; description: string; done: boolean; duration?: number; focus?: boolean };
export type Event = { id: string; title: string; date: string; time: string; description: string };
export type Habit = { id: string; name: string; tag: string; days: Record<string, true> };
export type Plan = { v: 1; tasks: Task[]; events: Event[]; habits: Habit[]; avoidance: Habit[] };

export const PLAN_KEY = 'mizan.preview.plan.v1';

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const addDays = (date: string, amount: number) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + amount); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const monday = (date: string) => { const d = new Date(`${date}T12:00:00`); return addDays(date, -(d.getDay() + 6) % 7); };
export const formatDay = (date: string, options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'short', day: 'numeric' }) => {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat('en-GB', options).format(parsed);
};

export const emptyPlan = (): Plan => ({ v: 1, tasks: [], events: [], habits: [], avoidance: [] });
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const validTask = (value: unknown): value is Task => record(value) && typeof value.id === 'string' && !!value.id && typeof value.title === 'string' && typeof value.date === 'string' && typeof value.time === 'string' && typeof value.tag === 'string' && typeof value.description === 'string' && typeof value.done === 'boolean' && (value.duration === undefined || (typeof value.duration === 'number' && Number.isInteger(value.duration) && value.duration >= 5 && value.duration <= 600)) && (value.focus === undefined || typeof value.focus === 'boolean');
const validEvent = (value: unknown): value is Event => record(value) && typeof value.id === 'string' && !!value.id && typeof value.title === 'string' && typeof value.date === 'string' && typeof value.time === 'string' && typeof value.description === 'string';
const validHabit = (value: unknown): value is Habit => record(value) && typeof value.id === 'string' && !!value.id && typeof value.name === 'string' && typeof value.tag === 'string' && record(value.days) && Object.values(value.days).every(day => day === true);
export function readPlan(raw: string | null): Plan {
  if (raw === null) return emptyPlan();
  const value: unknown = JSON.parse(raw);
  if (!record(value) || value.v !== 1 || !Array.isArray(value.tasks) || !value.tasks.every(validTask) || !Array.isArray(value.events) || !value.events.every(validEvent) || !Array.isArray(value.habits) || !value.habits.every(validHabit) || !Array.isArray(value.avoidance) || !value.avoidance.every(validHabit)) throw new Error('Plan data could not be read. The saved value has been left unchanged.');
  return value as Plan;
}
