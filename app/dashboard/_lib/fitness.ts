export const FITNESS_KEY = 'mizan.preview.fitness.v1';

export type FitnessSet = { id: string; weight: number; reps: number; done: boolean };
export type FitnessExercise = { id: string; name: string; sets: FitnessSet[] };
export type FitnessRoutine = { id: string; name: string; exercises: FitnessExercise[] };
export type FitnessSession = { id: string; routineName: string; date: string; exercises: FitnessExercise[] };
export type FitnessData = { weeklyGoal: number; routines: FitnessRoutine[]; sessions: FitnessSession[] };

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isId = (value: unknown) => typeof value === 'string' && value.length > 0;
const isDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isPositiveInteger = (value: unknown, maximum: number) => typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= maximum;

function isSet(value: unknown): value is FitnessSet {
  return isRecord(value) && isId(value.id) && isPositiveInteger(value.weight, 10_000) && isPositiveInteger(value.reps, 1_000) && typeof value.done === 'boolean';
}

function isExercise(value: unknown): value is FitnessExercise {
  if (!isRecord(value) || !isId(value.id) || typeof value.name !== 'string' || !value.name.trim() || !Array.isArray(value.sets) || !value.sets.length || !value.sets.every(isSet)) return false;
  return new Set(value.sets.map((set) => set.id)).size === value.sets.length;
}

function isRoutine(value: unknown): value is FitnessRoutine {
  if (!isRecord(value) || !isId(value.id) || typeof value.name !== 'string' || !value.name.trim() || !Array.isArray(value.exercises) || !value.exercises.length || !value.exercises.every(isExercise)) return false;
  return new Set(value.exercises.map((exercise) => exercise.id)).size === value.exercises.length;
}

function isSession(value: unknown): value is FitnessSession {
  if (!isRecord(value) || !isId(value.id) || typeof value.routineName !== 'string' || !value.routineName.trim() || !isDate(value.date) || !Array.isArray(value.exercises) || !value.exercises.length || !value.exercises.every(isExercise)) return false;
  return new Set(value.exercises.map((exercise) => exercise.id)).size === value.exercises.length;
}

export function readFitness(): FitnessData {
  const raw = localStorage.getItem(FITNESS_KEY);
  if (raw === null) return { weeklyGoal: 3, routines: [], sessions: [] };
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || !isPositiveInteger(value.weeklyGoal, 14) || !Array.isArray(value.routines) || !value.routines.every(isRoutine) || !Array.isArray(value.sessions) || !value.sessions.every(isSession)) throw new Error('Invalid fitness data');
  if (new Set(value.routines.map((routine) => routine.id)).size !== value.routines.length || new Set(value.sessions.map((session) => session.id)).size !== value.sessions.length) throw new Error('Invalid fitness data');
  return value as FitnessData;
}

export function mondayOf(date: Date) {
  const value = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const offset = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - offset);
  return value.toISOString().slice(0, 10);
}
