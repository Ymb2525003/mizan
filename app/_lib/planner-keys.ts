import { DEBT_KEY } from '../dashboard/_lib/debt';
import { EVENT_KEY } from '../dashboard/_lib/events';
import { FINANCE_KEY } from '../dashboard/_lib/finance';
import { FITNESS_KEY } from '../dashboard/_lib/fitness';
import { HABIT_KEY } from '../dashboard/_lib/habits';
import { PLAN_KEY } from '../dashboard/_lib/plan';
import { PROJECT_KEY } from '../dashboard/_lib/projects';
import { REVIEW_KEY } from '../dashboard/_lib/reviews';
import { SCREEN_TIME_KEY } from '../dashboard/_lib/screen-time';
import { SETTINGS_KEY, THEME_KEY } from '../dashboard/_lib/settings';
import { SPIRITUALITY_KEY } from '../dashboard/_lib/spirituality';
import { TASK_KEY } from '../dashboard/_lib/tasks';
import { WELCOME_KEY } from '../dashboard/_lib/welcome';

/**
 * Every planner section saved to the signed-in account (milestone 006). Each one is a whole
 * JSON text, exactly as the planner keeps it in the browser, so the server never reshapes it.
 */
export const PLANNER_KEYS = [
  SETTINGS_KEY,
  THEME_KEY,
  PLAN_KEY,
  REVIEW_KEY,
  TASK_KEY,
  EVENT_KEY,
  HABIT_KEY,
  PROJECT_KEY,
  FITNESS_KEY,
  SPIRITUALITY_KEY,
  SCREEN_TIME_KEY,
  FINANCE_KEY,
  DEBT_KEY,
  WELCOME_KEY,
] as const;
export type PlannerKey = (typeof PLANNER_KEYS)[number];
export const isPlannerKey = (value: unknown): value is PlannerKey =>
  typeof value === 'string' && (PLANNER_KEYS as readonly string[]).includes(value);

/** A section as the server holds it. Version 0 with a null value means "never saved". */
export type StoredSection = { value: string | null; version: number };
export type PlannerSnapshot = Partial<Record<PlannerKey, StoredSection>>;

/** Largest section accepted, in characters. Browsers keep about 5 MB for the whole site. */
export const MAX_SECTION_LENGTH = 2_000_000;
/**
 * Largest total of all sections of one account, in characters (about 5 MB). A browser cannot hold
 * more than this for the site anyway, so it only stops misuse of the free database.
 */
export const MAX_ACCOUNT_LENGTH = 5_000_000;
