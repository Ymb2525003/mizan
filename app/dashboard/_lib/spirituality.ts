export const SPIRITUALITY_KEY = 'mizan.preview.spirituality.v1';
export const SADAQAH_CHANGED = 'mizan:sadaqah-changed';

export const practiceCategories = [
  'Physical Worship',
  'Spoken Worship',
  'Heart Worship',
  'Financial & Social Worship',
] as const;
export type PracticeCategory = (typeof practiceCategories)[number];
export type SpiritualPractice = {
  id: string;
  title: string;
  time: string;
  category: PracticeCategory;
  prayer: boolean;
  done: boolean;
};
export type SadaqahEntry = {
  id: string;
  date: string;
  amount: number;
  note: string;
  ledger?: boolean;
};
export type SpiritualityData = {
  practiceDay: string;
  practices: SpiritualPractice[];
  practiceHistory?: Record<string, string[]>;
  prayerZone?: string;
  quran: { today: number; goal: number; page: number; history?: Record<string, number> };
  sadaqah: SadaqahEntry[];
};
export const QURAN_PAGES = 604;
export const validPrayerZone = (value: string) => value === '' || /^[A-Z]{3}\d{2}$/.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const isId = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= 200;
const isWhole = (value: unknown, minimum: number, maximum: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum;
export const isPracticeTime = (value: unknown) =>
  typeof value === 'string' && (value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value));

function isPractice(value: unknown): value is SpiritualPractice {
  return (
    isRecord(value) &&
    isId(value.id) &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    isPracticeTime(value.time) &&
    typeof value.category === 'string' &&
    practiceCategories.includes(value.category as PracticeCategory) &&
    typeof value.prayer === 'boolean' &&
    typeof value.done === 'boolean'
  );
}
function isSadaqah(value: unknown): value is SadaqahEntry {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isCalendarDate(value.date) &&
    value.date <= localDate() &&
    typeof value.amount === 'number' &&
    Number.isFinite(value.amount) &&
    value.amount >= 0 &&
    value.amount <= 1_000_000 &&
    typeof value.note === 'string' &&
    value.note.length <= 300 &&
    (value.amount > 0 || value.note.trim().length > 0) &&
    (value.ledger === undefined ||
      value.ledger === false ||
      (value.ledger === true &&
        value.amount > 0 &&
        Math.abs(value.amount * 100 - Math.round(value.amount * 100)) < 0.000001))
  );
}
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function defaultSpirituality(): SpiritualityData {
  return {
    practiceDay: localDate(),
    practices: [],
    quran: { today: 0, goal: 4, page: 1 },
    sadaqah: [],
  };
}
export function readSpirituality(): SpiritualityData {
  const raw = localStorage.getItem(SPIRITUALITY_KEY);
  if (raw === null) return defaultSpirituality();
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    !isCalendarDate(value.practiceDay) ||
    !Array.isArray(value.practices) ||
    !value.practices.every(isPractice) ||
    !isRecord(value.quran) ||
    !isWhole(value.quran.today, 0, QURAN_PAGES) ||
    !isWhole(value.quran.goal, 1, 40) ||
    !isWhole(value.quran.page, 1, QURAN_PAGES) ||
    !Array.isArray(value.sadaqah) ||
    !value.sadaqah.every(isSadaqah) ||
    (value.prayerZone !== undefined &&
      (typeof value.prayerZone !== 'string' || !validPrayerZone(value.prayerZone))) ||
    (value.practiceHistory !== undefined &&
      (!isRecord(value.practiceHistory) ||
        !Object.entries(value.practiceHistory).every(
          ([date, ids]) => isCalendarDate(date) && Array.isArray(ids) && ids.every(isId)
        ))) ||
    (value.quran.history !== undefined &&
      (!isRecord(value.quran.history) ||
        !Object.entries(value.quran.history).every(
          ([date, pages]) => isCalendarDate(date) && isWhole(pages, 0, QURAN_PAGES)
        )))
  )
    throw new Error('Invalid spirituality data');
  const practiceIds = value.practices.map(practice => practice.id),
    sadaqahIds = value.sadaqah.map(entry => entry.id);
  if (
    new Set(practiceIds).size !== practiceIds.length ||
    new Set(sadaqahIds).size !== sadaqahIds.length
  )
    throw new Error('Invalid spirituality data');
  return value as SpiritualityData;
}
export function resetForNewDay(data: SpiritualityData, day = localDate()): SpiritualityData {
  if (data.practiceDay === day) return data;
  const completed = data.practices.filter(practice => practice.done).map(practice => practice.id);
  const practiceHistory = completed.length
    ? { ...data.practiceHistory, [data.practiceDay]: completed }
    : data.practiceHistory;
  const history = data.quran.today
    ? { ...data.quran.history, [data.practiceDay]: data.quran.today }
    : data.quran.history;
  return {
    ...data,
    practiceDay: day,
    practices: data.practices.map(practice => ({ ...practice, done: false })),
    practiceHistory,
    quran: { ...data.quran, today: 0, history },
  };
}
