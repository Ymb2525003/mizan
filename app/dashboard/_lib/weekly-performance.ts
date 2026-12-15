import { cents, FINANCE_KEY, isCalendarDate, readFinance } from './finance';
import { FITNESS_KEY, readFitness } from './fitness';
import { addDays, PLAN_KEY, readPlan, repeatingBetween } from './plan';
import { readSpirituality, SPIRITUALITY_KEY } from './spirituality';

export const weeklySourceKeys = [PLAN_KEY, FITNESS_KEY, FINANCE_KEY, SPIRITUALITY_KEY];

export function readWeeklyActivity() {
  const errors: string[] = [];
  function read<T>(name: string, load: () => T) {
    try {
      return load();
    } catch {
      errors.push(name);
      return null;
    }
  }
  return {
    plan: read('Plan', () => readPlan(localStorage.getItem(PLAN_KEY))),
    fitness: read('Fitness', () =>
      localStorage.getItem(FITNESS_KEY) === null ? null : readFitness()
    ),
    finance: read('Expenses', () => readFinance()),
    sadaqah: read('linked Sadaqah', () => readSpirituality().sadaqah),
    errors,
  };
}

export function weeklyPerformance(
  activity: ReturnType<typeof readWeeklyActivity>,
  week: string,
  today: string
) {
  const end = addDays(week, 6);
  const inWeek = (date: string) => isCalendarDate(date) && date >= week && date <= end;
  const tasks = activity.plan
    ? [
        ...activity.plan.tasks.filter(task => !task.repeat && inWeek(task.date)),
        ...repeatingBetween(activity.plan.tasks, week, end),
      ]
    : [];
  const done = tasks.filter(task => task.done);
  const focus = done.reduce(
    (minutes, task) => minutes + (task.focus ? (task.duration ?? 30) : 0),
    0
  );
  const workoutSets =
    activity.fitness?.sessions
      .filter(session => inWeek(session.date))
      .map(session => session.exercises.flatMap(exercise => exercise.sets).filter(set => set.done))
      .filter(sets => sets.length > 0) ?? [];
  const volume = workoutSets.flat().reduce((total, set) => total + set.weight * set.reps, 0);
  const elapsed = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter(day => day <= today);
  const habits = activity.plan?.habits ?? [];
  const habitOpportunities = habits.length * elapsed.length;
  const habitCheckIns = habits.reduce(
    (count, habit) => count + elapsed.filter(day => habit.days[day]).length,
    0
  );

  // Legacy weighting uses positive habits only. Renormalize across applicable
  // categories and use the saved Fitness goal in place of the legacy fixed goal.
  let weighted = 0;
  let weights = 0;
  function account(weight: number, completed: number, goal: number) {
    if (goal <= 0) return;
    weighted += weight * Math.min(completed / goal, 1);
    weights += weight;
  }
  account(4, done.length, tasks.length);
  account(4, habitCheckIns, habitOpportunities);
  account(2, workoutSets.length, activity.fitness?.weeklyGoal ?? 0);

  const manual = activity.finance?.expenses.filter(expense => inWeek(expense.date)) ?? [];
  const savedCharityIds = new Set(
    manual.filter(expense => expense.sadaqah).map(expense => expense.id)
  );
  const linked =
    activity.sadaqah?.filter(
      entry =>
        entry.ledger && entry.amount > 0 && inWeek(entry.date) && !savedCharityIds.has(entry.id)
    ) ?? [];
  const spent =
    [...manual, ...linked].reduce((total, entry) => total + cents(entry.amount), 0) / 100;

  return {
    discipline: weights ? Math.round((100 * weighted) / weights) : 0,
    tasks: tasks.length,
    done: done.length,
    focus,
    workouts: workoutSets.length,
    volume,
    spent,
  };
}

export function focusDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? hours + 'h' : '', remainder || !hours ? remainder + 'm' : '']
    .filter(Boolean)
    .join(' ');
}
