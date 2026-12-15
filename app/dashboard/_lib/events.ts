export const EVENT_KEY = 'mizan.preview.events.v1';

export type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  time: string;
  description: string;
};

const isDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const isTime = (value: string) => value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function readEvents(): CalendarEvent[] {
  const raw = localStorage.getItem(EVENT_KEY);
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
        typeof item.description === 'string'
    )
  )
    throw new Error('Invalid event data');
  const ids = value.map(item => item.id);
  if (new Set(ids).size !== ids.length) throw new Error('Invalid event data');
  return value;
}
