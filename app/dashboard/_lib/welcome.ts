import { DEBT_KEY } from './debt';
import { EVENT_KEY } from './events';
import { FINANCE_KEY } from './finance';
import { HABIT_KEY } from './habits';
import { PLAN_KEY } from './plan';
import { TASK_KEY } from './tasks';
import { THEME_KEY } from './settings';

/**
 * Milestone 011: what this account has seen of the welcome cards and the getting-started
 * checklist. It is saved to the account like any planner section, so it follows the person to
 * every device. Every field is the time (ms) something happened: two copies (two devices, or the
 * browser copy on the first visit) merge by keeping the later time of each field, so once the
 * welcome is seen or dismissed anywhere it stays that way, and the two copies never conflict.
 */
export const WELCOME_KEY = 'mizan.preview.welcome.v1';

export const CHECKLIST_STEPS = ['task', 'habit', 'expense', 'repeat', 'dark'] as const;
export type ChecklistStep = (typeof CHECKLIST_STEPS)[number];

export type WelcomeState = {
  /** The welcome cards were closed (finished or skipped). */
  tour?: number;
  /** The NEW bar for existing accounts was dismissed with ×. */
  bar?: number;
  /** The getting-started checklist on Today. */
  list?: {
    /** It started: the first time the welcome cards were closed. */
    start?: number;
    /** Hide was pressed. */
    hidden?: number;
    /** Settings → Show getting-started checklist was pressed. */
    shown?: number;
    /** Close was pressed on the all-set card. */
    closed?: number;
    /** When each step was first seen done. Ticks stay even if the task is deleted later. */
    done?: Partial<Record<ChecklistStep, number>>;
  };
};

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function parse(raw: string | null): Json {
  if (raw === null) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return isRecord(value) ? value : {};
  } catch {
    return {};
  }
}

/** Later time wins for numbers; records merge field by field; anything else keeps a known value. */
function mergeValue(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (isRecord(a) && isRecord(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
    return Object.fromEntries(keys.map(key => [key, mergeValue(a[key], b[key])]));
  }
  if (typeof a === 'number' || isRecord(a)) return a;
  if (typeof b === 'number' || isRecord(b)) return b;
  return undefined;
}

/** Merges two saved copies. The result is the same text whichever order the copies come in. */
export function mergeWelcome(a: string | null, b: string | null): string | null {
  if (a === null && b === null) return null;
  return JSON.stringify(mergeValue(parse(a), parse(b)) ?? {});
}

const time = (field: unknown) => (typeof field === 'number' && field > 0 ? field : undefined);

export function readWelcome(raw: string | null): WelcomeState {
  const value = parse(raw);
  const list = isRecord(value.list) ? value.list : {};
  const done = isRecord(list.done) ? list.done : {};
  return {
    tour: time(value.tour),
    bar: time(value.bar),
    list: {
      start: time(list.start),
      hidden: time(list.hidden),
      shown: time(list.shown),
      closed: time(list.closed),
      done: Object.fromEntries(
        CHECKLIST_STEPS.flatMap(step => (time(done[step]) ? [[step, time(done[step])]] : []))
      ),
    },
  };
}

/**
 * The checklist is on once it started (the welcome cards were closed) or was turned on in
 * Settings, and stays on until Hide or Close is pressed later than that.
 */
export function checklistOn(state: WelcomeState) {
  const list = state.list ?? {};
  const on = Math.max(list.start ?? state.tour ?? 0, list.shown ?? 0);
  return on > 0 && on > Math.max(list.hidden ?? 0, list.closed ?? 0);
}

/** Which steps the planner data already shows as done (a task exists, dark mode is on, …). */
export function stepsDoneNow(read: (key: string) => string | null): ChecklistStep[] {
  const json = (key: string) => {
    try {
      const value: unknown = JSON.parse(read(key) ?? 'null');
      return isRecord(value) ? value : {};
    } catch {
      return {};
    }
  };
  const plan = json(PLAN_KEY);
  const tasks = Array.isArray(plan.tasks) ? plan.tasks.filter(isRecord) : [];
  const habits = [plan.habits, plan.avoidance].flatMap(list =>
    Array.isArray(list) ? list.filter(isRecord) : []
  );
  const finance = json(FINANCE_KEY);
  const done: Record<ChecklistStep, boolean> = {
    task: tasks.length > 0,
    habit: habits.some(habit => isRecord(habit.days) && Object.keys(habit.days).length > 0),
    expense: listed(finance.expenses),
    repeat: tasks.some(task => isRecord(task.repeat)),
    dark: read(THEME_KEY) === 'dark',
  };
  return CHECKLIST_STEPS.filter(step => done[step]);
}

/** Saves the given events into the browser copy; the planner sync then sends it to the account. */
export function recordWelcome(patch: WelcomeState) {
  try {
    localStorage.setItem(
      WELCOME_KEY,
      mergeWelcome(localStorage.getItem(WELCOME_KEY), JSON.stringify(patch)) ?? '{}'
    );
  } catch {
    /* storage blocked: the welcome may show again next time, which is harmless */
  }
}

const listed = (value: unknown) => Array.isArray(value) && value.length > 0;

/**
 * An account counts as existing once it has tasks, events, habits or money entries (BUG-047:
 * the planner keeps tasks, events and habits in `PLAN_KEY`; the other keys are older copies). Settings and
 * the theme do not count: the theme is carried into new accounts by this browser.
 */
export function hasPlannerData(read: (key: string) => string | null) {
  const sections: [string, (value: unknown) => boolean][] = [
    [
      PLAN_KEY,
      value =>
        isRecord(value) &&
        (listed(value.tasks) ||
          listed(value.events) ||
          listed(value.habits) ||
          listed(value.avoidance)),
    ],
    [TASK_KEY, listed],
    [EVENT_KEY, listed],
    [HABIT_KEY, value => isRecord(value) && (listed(value.positive) || listed(value.avoidance))],
    [
      FINANCE_KEY,
      value =>
        isRecord(value) &&
        (listed(value.expenses) ||
          (isRecord(value.income) && Object.values(value.income).some(amount => !!amount))),
    ],
    [DEBT_KEY, value => listed(value) || (isRecord(value) && listed(value.debts))],
  ];
  return sections.some(([key, has]) => {
    const raw = read(key);
    if (raw === null) return false;
    try {
      return has(JSON.parse(raw));
    } catch {
      return true; // unreadable data is still someone's data
    }
  });
}

/** What the planner offers when it opens: the cards for a new account, the NEW bar for an existing one. */
export function welcomeStart(state: WelcomeState, hasData: boolean): 'tour' | 'bar' | null {
  if (state.tour) return null;
  if (!hasData) return 'tour';
  return state.bar ? null : 'bar';
}
