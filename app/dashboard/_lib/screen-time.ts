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

/** How many days back a missed day can still be filled in (Screen time, BUG-046). */
export const PAST_DAYS = 365;
/** Minutes logged before apps were recorded one by one, kept under this name when a day is edited. */
export const OTHER_APP: Pick<ScreenApp, 'id' | 'name'> = { id: 'earlier-total', name: 'Other' };

/**
 * The apps of an earlier day: the apps tracked now (0 minutes if not used that day) and the apps
 * used that day that are no longer tracked. A day saved only as a total shows it as "Other".
 */
export function appsOnDay(data: ScreenTimeData, date: string): ScreenApp[] {
  const history = data.appHistory?.[date] ?? [];
  const known = new Map(history.map(app => [app.id, app]));
  const apps = data.apps.map(app => known.get(app.id) ?? { ...app, minutes: 0 });
  const tracked = new Set(data.apps.map(app => app.id));
  apps.push(...history.filter(app => !tracked.has(app.id)));
  const unknown = (data.totals[date] ?? 0) - appMinutes(history);
  if (unknown > 0) apps.push({ ...OTHER_APP, minutes: unknown });
  return apps;
}

/** Changes one app's minutes on an earlier day (not today); the day's total follows. */
export function changePastMinutes(
  data: ScreenTimeData,
  date: string,
  app: Pick<ScreenApp, 'id' | 'name'>,
  delta: number
): ScreenTimeData {
  if (!isCalendarDate(date) || date >= data.day) return data;
  const apps = appsOnDay(data, date);
  const minutes = apps.find(item => item.id === app.id)?.minutes ?? 0;
  const total = appMinutes(apps);
  const next = Math.max(0, Math.min(1440 - total + minutes, minutes + delta));
  if (next === minutes) return data;
  const used = [
    ...apps.filter(item => item.id !== app.id),
    { id: app.id, name: app.name, minutes: next },
  ].filter(item => item.minutes > 0);
  const totals = { ...data.totals };
  const appHistory = { ...data.appHistory };
  if (used.length) {
    totals[date] = appMinutes(used);
    appHistory[date] = used;
  } else {
    delete totals[date];
    delete appHistory[date];
  }
  return { ...data, totals, appHistory: Object.keys(appHistory).length ? appHistory : undefined };
}
