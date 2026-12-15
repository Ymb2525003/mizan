export const FITNESS_KEY = 'mizan.preview.fitness.v1';

export type FitnessSet = { id: string; weight: number; reps: number; done: boolean };
export type FitnessExercise = { id: string; name: string; sets: FitnessSet[] };
export type FitnessRoutine = { id: string; name: string; exercises: FitnessExercise[] };
export type FitnessSession = {
  id: string;
  routineName: string;
  date: string;
  exercises: FitnessExercise[];
};
export type FitnessObjective = 'Gain weight' | 'Maintain' | 'Lose weight';
export type FitnessTracker = {
  id: string;
  name: string;
  type: 'check' | 'percent' | 'number' | 'counter';
  unit: string;
  target?: number;
  archived?: boolean;
};
export type FitnessDay = {
  weight?: number;
  water?: number;
  values?: Record<string, number | boolean>;
};
export type FitnessHealth = {
  objective?: FitnessObjective;
  targetWeight?: number;
  waterGoal: number;
  trackers: FitnessTracker[];
  days: Record<string, FitnessDay>;
};
export type FitnessData = {
  weeklyGoal: number;
  routines: FitnessRoutine[];
  sessions: FitnessSession[];
  health?: FitnessHealth;
};
export const emptyFitnessHealth: FitnessHealth = { waterGoal: 2500, trackers: [], days: {} };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isId = (value: unknown) => typeof value === 'string' && value.length > 0;
export function isFitnessDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const isPositiveInteger = (value: unknown, maximum: number) =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= maximum;
const isNonnegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
export const isBodyWeight = (value: unknown): value is number =>
  isNonnegative(value) && value > 0 && value <= 1000;

export function fitnessDate(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function isTracker(value: unknown): value is FitnessTracker {
  return (
    isRecord(value) &&
    isId(value.id) &&
    typeof value.name === 'string' &&
    !!value.name.trim() &&
    (value.type === 'check' ||
      value.type === 'number' ||
      value.type === 'percent' ||
      value.type === 'counter') &&
    typeof value.unit === 'string' &&
    (value.target === undefined || isNonnegative(value.target)) &&
    (value.archived === undefined || typeof value.archived === 'boolean')
  );
}

function isHealth(value: unknown): value is FitnessHealth {
  if (
    !isRecord(value) ||
    !isPositiveInteger(value.waterGoal, 50_000) ||
    !Array.isArray(value.trackers) ||
    !value.trackers.every(isTracker) ||
    !isRecord(value.days) ||
    (value.targetWeight !== undefined && !isBodyWeight(value.targetWeight)) ||
    (value.objective !== undefined &&
      value.objective !== 'Gain weight' &&
      value.objective !== 'Maintain' &&
      value.objective !== 'Lose weight')
  )
    return false;
  const trackers = new Map(value.trackers.map(tracker => [tracker.id, tracker]));
  if (trackers.size !== value.trackers.length) return false;
  return Object.entries(value.days).every(
    ([date, day]) =>
      isFitnessDate(date) &&
      isRecord(day) &&
      (day.weight === undefined || isBodyWeight(day.weight)) &&
      (day.water === undefined || (isNonnegative(day.water) && Number.isSafeInteger(day.water))) &&
      (day.values === undefined ||
        (isRecord(day.values) &&
          Object.entries(day.values).every(([id, entry]) => {
            const tracker = trackers.get(id);
            if (!tracker) return false;
            if (tracker.type === 'check') return typeof entry === 'boolean';
            return (
              isNonnegative(entry) &&
              (tracker.type !== 'percent' || entry <= 100) &&
              (tracker.type !== 'counter' || Number.isSafeInteger(entry))
            );
          })))
  );
}

function isSet(value: unknown): value is FitnessSet {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isPositiveInteger(value.weight, 10_000) &&
    isPositiveInteger(value.reps, 1_000) &&
    typeof value.done === 'boolean'
  );
}

function isExercise(value: unknown): value is FitnessExercise {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    typeof value.name !== 'string' ||
    !value.name.trim() ||
    !Array.isArray(value.sets) ||
    !value.sets.length ||
    !value.sets.every(isSet)
  )
    return false;
  return new Set(value.sets.map(set => set.id)).size === value.sets.length;
}

function isRoutine(value: unknown): value is FitnessRoutine {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    typeof value.name !== 'string' ||
    !value.name.trim() ||
    !Array.isArray(value.exercises) ||
    !value.exercises.length ||
    !value.exercises.every(isExercise)
  )
    return false;
  return new Set(value.exercises.map(exercise => exercise.id)).size === value.exercises.length;
}

function isSession(value: unknown): value is FitnessSession {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    typeof value.routineName !== 'string' ||
    !value.routineName.trim() ||
    !isFitnessDate(value.date) ||
    !Array.isArray(value.exercises) ||
    !value.exercises.length ||
    !value.exercises.every(isExercise)
  )
    return false;
  return new Set(value.exercises.map(exercise => exercise.id)).size === value.exercises.length;
}

export function readFitness(): FitnessData {
  const raw = localStorage.getItem(FITNESS_KEY);
  if (raw === null) return { weeklyGoal: 3, routines: [], sessions: [] };
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    !isPositiveInteger(value.weeklyGoal, 14) ||
    !Array.isArray(value.routines) ||
    !value.routines.every(isRoutine) ||
    !Array.isArray(value.sessions) ||
    !value.sessions.every(isSession)
  )
    throw new Error('Invalid fitness data');
  if (value.health !== undefined && !isHealth(value.health))
    throw new Error('Invalid fitness history');
  if (
    new Set(value.routines.map(routine => routine.id)).size !== value.routines.length ||
    new Set(value.sessions.map(session => session.id)).size !== value.sessions.length
  )
    throw new Error('Invalid fitness data');
  return value as FitnessData;
}

export function mondayOf(date: Date) {
  const value = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const offset = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - offset);
  return value.toISOString().slice(0, 10);
}
