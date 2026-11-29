export const SCREEN_TIME_KEY = 'mizan.preview.screen-time.v1';

export type ScreenApp = { id: string; name: string; minutes: number };
export type ScreenTimeData = { day: string; limit: number; bedtime: string; apps: ScreenApp[]; totals: Record<string, number> };

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function isCalendarDate(value: unknown): value is string { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value; }
const isId = (value: unknown) => typeof value === 'string' && value.length > 0 && value.length <= 200;
const isMinutes = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1440;
const isLimit = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 5 && value <= 1440;
const isTime = (value: unknown) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function isApp(value: unknown): value is ScreenApp {
  return isRecord(value) && isId(value.id) && typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 200 && isMinutes(value.minutes);
}
function isTotals(value: unknown): value is Record<string, number> {
  return isRecord(value) && Object.entries(value).every(([date, minutes]) => isCalendarDate(date) && date <= localDate() && isMinutes(minutes));
}
export function totalMinutes(data: Pick<ScreenTimeData, 'apps'>) { return data.apps.reduce((sum, app) => sum + app.minutes, 0); }
export function readScreenTime(): ScreenTimeData {
  const raw = localStorage.getItem(SCREEN_TIME_KEY);
  if (raw === null) return { day: localDate(), limit: 60, bedtime: '22:30', apps: [], totals: {} };
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || !isCalendarDate(value.day) || value.day > localDate() || !isLimit(value.limit) || !isTime(value.bedtime) || !Array.isArray(value.apps) || !value.apps.every(isApp) || !isTotals(value.totals)) throw new Error('Invalid screen time data');
  const ids = value.apps.map((app) => app.id);
  if (new Set(ids).size !== ids.length || totalMinutes(value as ScreenTimeData) > 1440) throw new Error('Invalid screen time data');
  return value as ScreenTimeData;
}
export function resetForNewDay(data: ScreenTimeData, day = localDate()): ScreenTimeData {
  if (data.day >= day) return data;
  return { ...data, day, apps: data.apps.map((app) => ({ ...app, minutes: 0 })), totals: { ...data.totals, [data.day]: totalMinutes(data) } };
}
