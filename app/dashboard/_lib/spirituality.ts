export const SPIRITUALITY_KEY = 'mizan.preview.spirituality.v1';

export const practiceCategories = ['Physical Worship', 'Spoken Worship', 'Heart Worship', 'Financial & Social Worship'] as const;
export type PracticeCategory = (typeof practiceCategories)[number];
export type SpiritualPractice = { id: string; title: string; time: string; category: PracticeCategory; prayer: boolean; done: boolean };
export type SadaqahEntry = { id: string; date: string; amount: number; note: string };
export type SpiritualityData = { practiceDay: string; practices: SpiritualPractice[]; quran: { today: number; goal: number; page: number }; sadaqah: SadaqahEntry[] };

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export const isCalendarDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isId = (value: unknown) => typeof value === 'string' && value.length > 0 && value.length <= 200;
const isWhole = (value: unknown, minimum: number, maximum: number) => typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum;
const isTime = (value: unknown) => typeof value === 'string' && (value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value));

function isPractice(value: unknown): value is SpiritualPractice {
  return isRecord(value) && isId(value.id) && typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= 200 && isTime(value.time) && typeof value.category === 'string' && practiceCategories.includes(value.category as PracticeCategory) && typeof value.prayer === 'boolean' && typeof value.done === 'boolean';
}
function isSadaqah(value: unknown): value is SadaqahEntry {
  return isRecord(value) && isId(value.id) && isCalendarDate(value.date) && value.date <= localDate() && typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount >= 0 && value.amount <= 1_000_000 && typeof value.note === 'string' && value.note.length <= 300 && (value.amount > 0 || value.note.trim().length > 0);
}
export function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function readSpirituality(): SpiritualityData {
  const raw = localStorage.getItem(SPIRITUALITY_KEY);
  if (raw === null) return { practiceDay: localDate(), practices: [], quran: { today: 0, goal: 4, page: 1 }, sadaqah: [] };
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || !isCalendarDate(value.practiceDay) || !Array.isArray(value.practices) || !value.practices.every(isPractice) || !isRecord(value.quran) || !isWhole(value.quran.today, 0, 604) || !isWhole(value.quran.goal, 1, 40) || !isWhole(value.quran.page, 1, 604) || !Array.isArray(value.sadaqah) || !value.sadaqah.every(isSadaqah)) throw new Error('Invalid spirituality data');
  const practiceIds = value.practices.map((practice) => practice.id), sadaqahIds = value.sadaqah.map((entry) => entry.id);
  if (new Set(practiceIds).size !== practiceIds.length || new Set(sadaqahIds).size !== sadaqahIds.length) throw new Error('Invalid spirituality data');
  return value as SpiritualityData;
}
export function resetForNewDay(data: SpiritualityData, day = localDate()): SpiritualityData {
  return data.practiceDay === day ? data : { ...data, practiceDay: day, practices: data.practices.map((practice) => ({ ...practice, done: false })), quran: { ...data.quran, today: 0 } };
}
