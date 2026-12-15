import { DEBT_KEY } from './debt';
import { EVENT_KEY } from './events';
import { FINANCE_KEY } from './finance';
import { HABIT_KEY } from './habits';
import { TASK_KEY } from './tasks';

/**
 * Milestone 011: what this account has seen of the welcome cards and the getting-started
 * checklist. It is saved to the account like any planner section, so it follows the person to
 * every device. Every field is the time (ms) something happened: two copies (two devices, or the
 * browser copy on the first visit) merge by keeping the later time of each field, so once the
 * welcome is seen or dismissed anywhere it stays that way, and the two copies never conflict.
 */
export const WELCOME_KEY = 'mizan.preview.welcome.v1';

export type WelcomeState = {
  /** The welcome cards were closed (finished or skipped). */
  tour?: number;
  /** The NEW bar for existing accounts was dismissed with ×. */
  bar?: number;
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

export function readWelcome(raw: string | null): WelcomeState {
  const value = parse(raw);
  const time = (field: unknown) => (typeof field === 'number' && field > 0 ? field : undefined);
  return { tour: time(value.tour), bar: time(value.bar) };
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
 * An account counts as existing once it has tasks, events, habits or money entries. Settings and
 * the theme do not count: the theme is carried into new accounts by this browser.
 */
export function hasPlannerData(read: (key: string) => string | null) {
  const sections: [string, (value: unknown) => boolean][] = [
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
