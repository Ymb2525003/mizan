export const SCREEN_TIME_KEY = 'mizan.preview.screen-time.v1';

export type ScreenApp = { id: string; name: string; minutes: number };
export type ScreenTimeData = {
  day: string;
  limit: number;
  bedtime: string;
  apps: ScreenApp[];
  totals: Record<string, number>;
  removedApps?: ScreenApp[];
  appHistory?: Record<string, ScreenApp[]>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const isId = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= 200;
const isMinutes = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1440;
export const isScreenLimit = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 5 && value <= 1440;
export const isBedtime = (value: unknown) =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function isApp(value: unknown): value is ScreenApp {
  return (
    isRecord(value) &&
    isId(value.id) &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    value.name.length <= 200 &&
    isMinutes(value.minutes)
  );
}
function isTotals(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([date, minutes]) => isCalendarDate(date) && date <= localDate() && isMinutes(minutes)
    )
  );
}
function hasUniqueApps(apps: ScreenApp[]) {
  return new Set(apps.map(app => app.id)).size === apps.length;
}
function isAppList(value: unknown): value is ScreenApp[] {
  return Array.isArray(value) && value.every(isApp) && hasUniqueApps(value);
}
function appMinutes(apps: ScreenApp[]) {
  return apps.reduce((sum, app) => sum + app.minutes, 0);
}
export function totalMinutes(data: Pick<ScreenTimeData, 'apps' | 'removedApps'>) {
  return appMinutes(data.apps) + appMinutes(data.removedApps ?? []);
}
export function defaultScreenTime(): ScreenTimeData {
  return { day: localDate(), limit: 60, bedtime: '22:30', apps: [], totals: {} };
}
export function readScreenTime(): ScreenTimeData {
  const raw = localStorage.getItem(SCREEN_TIME_KEY);
  if (raw === null) return defaultScreenTime();
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    !isCalendarDate(value.day) ||
    value.day > localDate() ||
    !isScreenLimit(value.limit) ||
    !isBedtime(value.bedtime) ||
    !isAppList(value.apps) ||
    !isTotals(value.totals) ||
    (value.removedApps !== undefined && !isAppList(value.removedApps))
  )
    throw new Error('Invalid screen time data');
  const { day, totals } = value;
  if (
    value.appHistory !== undefined &&
    (!isRecord(value.appHistory) ||
      !Object.entries(value.appHistory).every(
        ([date, apps]) =>
          isCalendarDate(date) && date < day && isAppList(apps) && appMinutes(apps) === totals[date]
      ))
  )
    throw new Error('Invalid app usage history');
  if (
    !hasUniqueApps([...value.apps, ...(value.removedApps ?? [])]) ||
    totalMinutes(value as ScreenTimeData) > 1440
  )
    throw new Error('Invalid screen time data');
  return value as ScreenTimeData;
}
export function resetForNewDay(data: ScreenTimeData, day = localDate()): ScreenTimeData {
  if (data.day >= day) return data;
  const usedApps = [...data.apps, ...(data.removedApps ?? [])].filter(app => app.minutes > 0);
  return {
    ...data,
    day,
    apps: data.apps.map(app => ({ ...app, minutes: 0 })),
    removedApps: undefined,
    totals: { ...data.totals, [data.day]: totalMinutes(data) },
    appHistory: usedApps.length ? { ...data.appHistory, [data.day]: usedApps } : data.appHistory,
  };
}
