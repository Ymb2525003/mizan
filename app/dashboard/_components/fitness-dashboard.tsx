'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import {
  emptyFitnessHealth,
  fitnessDate,
  isBodyWeight,
  isFitnessDate,
  type FitnessData,
  type FitnessDay,
  type FitnessObjective,
  type FitnessTracker,
} from '../_lib/fitness';
import { Activity, Droplets, Plus, Scale, Target } from 'lucide-react';

type Editor =
  | { kind: 'focus' | 'goals' }
  | { kind: 'weight' | 'water' | 'day'; date: string }
  | { kind: 'tracker'; tracker?: FitnessTracker }
  | { kind: 'value'; tracker: FitnessTracker; date: string }
  | { kind: 'remove'; tracker: FitnessTracker };

const trackerTypes: { value: FitnessTracker['type']; label: string }[] = [
  { value: 'check', label: 'Checklist' },
  { value: 'percent', label: 'Percentage' },
  { value: 'number', label: 'Measurement' },
  { value: 'counter', label: 'Counter' },
];
const objectives: FitnessObjective[] = ['Gain weight', 'Maintain', 'Lose weight'];
const kg = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('en');
const liters = (milliliters: number) =>
  `${(milliliters / 1000).toLocaleString('en', { minimumFractionDigits: 1, maximumFractionDigits: 3 })} L`;
const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date(`${date}T12:00:00`)
  );
const weekEnding = (date: string, offset = 0) =>
  Array.from({ length: 7 }, (_, index) => {
    const day = new Date(`${date}T12:00:00`);
    day.setDate(day.getDate() - offset * 7 - 6 + index);
    return fitnessDate(day);
  });

function trackerValue(tracker: FitnessTracker, value: number | boolean | undefined) {
  if (value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Done' : 'Not done';
  return tracker.type === 'percent'
    ? value + '%'
    : [number.format(value), tracker.unit].filter(Boolean).join(' ');
}

function FitnessStat({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
}) {
  return (
    <section className="life-card life-stat">
      <div>
        <span>{label}</span>
        <span aria-hidden="true">{icon}</span>
      </div>
      <strong>{value}</strong>
      <p>{note}</p>
    </section>
  );
}

function HistoryValue({
  metric,
  value,
  date,
  edit,
}: {
  metric: string;
  value: string;
  date: string;
  edit: () => void;
}) {
  return (
    <button
      className="plan-button compact fitness-value"
      type="button"
      aria-label={`${metric} ${value} for ${date}`}
      onClick={edit}
    >
      <span>{metric}</span> {value}
    </button>
  );
}

function WeightTrend({
  dates,
  weights,
  logWeight,
}: {
  dates: string[];
  weights: Record<string, FitnessDay>;
  logWeight: () => void;
}) {
  const measured = dates.flatMap((date, index) =>
    isBodyWeight(weights[date]?.weight) ? [{ date, index, weight: weights[date].weight! }] : []
  );
  const low = Math.min(...measured.map(entry => entry.weight));
  const high = Math.max(...measured.map(entry => entry.weight));
  const first = measured[0]?.weight;
  const last = measured[measured.length - 1]?.weight;
  const direction = first === last ? 'Steady' : last > first ? 'Up' : 'Down';
  const points = measured.map(entry => ({
    ...entry,
    x: 24 + entry.index * 112,
    y: 120 - (high === low ? 50 : ((entry.weight - low) / (high - low)) * 92),
  }));
  return (
    <section className="life-card fitness-trend">
      <header className="life-card-heading">
        <div>
          <p className="plan-eyebrow">7-day analytics</p>
          <h2>Weight trend</h2>
        </div>
        {measured.length >= 2 && <span className="life-badge">{direction}</span>}
      </header>
      {measured.length < 2 ? (
        <div className="fitness-chart-empty">
          <div>
            <p>Log two weigh-ins to see your trend.</p>
            <button className="plan-button compact" type="button" onClick={logWeight}>
              {measured.length ? 'Log another weigh-in' : 'Log first weigh-in'}
            </button>
          </div>
        </div>
      ) : (
        <svg
          className="fitness-chart"
          viewBox="0 0 720 144"
          role="img"
          aria-label={measured
            .map(entry => `${shortDate(entry.date)}, ${kg.format(entry.weight)} kg`)
            .join('; ')}
        >
          <polyline points={points.map(point => `${point.x},${point.y}`).join(' ')} />
          {points.map(point => (
            <circle key={point.date} cx={point.x} cy={point.y} r={5} />
          ))}
        </svg>
      )}
      <div className="fitness-chart-dates">
        {[dates[0], dates[3], dates[6]].map(day => (
          <span key={day}>{shortDate(day)}</span>
        ))}
      </div>
      <div className="fitness-insight">
        <span className="fitness-symbol" aria-hidden="true">
          <Activity size={16} aria-hidden="true" />
        </span>
        <div>
          <strong>Trend insight</strong>
          <p>
            {measured.length < 2
              ? measured.length
                ? 'Record another weigh-in to compare changes.'
                : 'Add your first weigh-in to see trends.'
              : `${kg.format(first)} kg on ${shortDate(measured[0].date)} to ${kg.format(last)} kg on ${shortDate(measured.at(-1)!.date)}.`}
          </p>
        </div>
      </div>
    </section>
  );
}

export default function FitnessDashboard({
  data,
  persist,
}: {
  data: FitnessData;
  persist: (next: FitnessData, message?: string) => boolean;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState('');
  const { error: fieldError, check, clear } = useFieldError();
  const [historyOffset, setHistoryOffset] = useState(0);
  const [trackerType, setTrackerType] = useState<FitnessTracker['type']>('check');
  const [today, setToday] = useState(fitnessDate);
  useEffect(() => {
    const refresh = () => setToday(fitnessDate());
    const timer = window.setInterval(refresh, 15_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const health = data.health ?? emptyFitnessHealth;
  const dates = weekEnding(today);
  const water = health.days[today]?.water ?? 0;
  const percent = Math.round((water / health.waterGoal) * 100);
  const consistency = dates.filter(
    date => (health.days[date]?.water ?? 0) >= health.waterGoal
  ).length;
  const trackers = health.trackers.filter(tracker => !tracker.archived);
  const weights = Object.entries(health.days)
    .filter(([date, entry]) => date <= today && isBodyWeight(entry.weight))
    .sort(([first], [second]) => second.localeCompare(first))
    .map(([, entry]) => entry.weight!);
  const change = weights.length >= 2 ? weights[0] - weights[1] : null;
  const history = weekEnding(today, historyOffset);
  const visibleTrackers = health.trackers.filter(
    tracker =>
      !tracker.archived ||
      history.some(date => health.days[date]?.values?.[tracker.id] !== undefined)
  );

  function open(next: Editor) {
    setError('');
    clear();
    if (next.kind === 'tracker') setTrackerType(next.tracker?.type ?? 'check');
    setEditor(next);
  }
  const close = () => {
    setEditor(null);
    setError('');
  };

  function saveDay(date: string, patch: Partial<FitnessDay>) {
    return persist({
      ...data,
      health: { ...health, days: { ...health.days, [date]: { ...health.days[date], ...patch } } },
    });
  }
  function changeWater(amount: number) {
    const day = fitnessDate();
    const previous = health.days[day]?.water ?? 0;
    const next = Math.max(0, previous + amount);
    if (next !== previous && Number.isSafeInteger(next)) saveDay(day, { water: next });
    if (day !== today) setToday(day);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !check(event.currentTarget)) return;
    const fields = new FormData(event.currentTarget);
    const field = (key: string) => String(fields.get(key) ?? '').trim();
    let saved = false;
    switch (editor.kind) {
      case 'focus':
      case 'goals': {
        const objective = field('objective') as FitnessObjective;
        const weeklyGoal = Number(field('weeklyGoal'));
        const waterGoal = Number(field('waterGoal'));
        const target = field('targetWeight');
        if (
          !Number.isInteger(weeklyGoal) ||
          weeklyGoal < 1 ||
          weeklyGoal > 14 ||
          !Number.isInteger(waterGoal) ||
          waterGoal < 1 ||
          waterGoal > 50_000 ||
          (target && !isBodyWeight(Number(target)))
        ) {
          setError('Check your goal values and try again.');
          return;
        }
        const next =
          editor.kind === 'focus'
            ? { objective: objectives.includes(objective) ? objective : undefined }
            : { targetWeight: target ? Number(target) : undefined };
        saved = persist(
          { ...data, weeklyGoal, health: { ...health, ...next, waterGoal } },
          'Fitness goals updated.'
        );
        break;
      }
      case 'weight':
      case 'water':
      case 'day': {
        const date = editor.kind === 'weight' ? field('date') : editor.date;
        const weight = field('weight');
        const waterAmount = Number(field('water'));
        if (
          !isFitnessDate(date) ||
          date > today ||
          (weight && !isBodyWeight(Number(weight))) ||
          (editor.kind !== 'weight' && (!Number.isSafeInteger(waterAmount) || waterAmount < 0))
        ) {
          setError('Enter valid measurements for today or an earlier date.');
          return;
        }
        saved = saveDay(date, {
          ...(editor.kind !== 'water' && { weight: weight ? Number(weight) : undefined }),
          ...(editor.kind !== 'weight' && { water: waterAmount }),
        });
        break;
      }
      case 'tracker': {
        const name = field('name');
        const target = field('target');
        if (!name || (target && (!Number.isFinite(Number(target)) || Number(target) < 0))) {
          setError('Enter a tracker name and a valid target if needed.');
          return;
        }
        const tracker: FitnessTracker = {
          id: editor.tracker?.id ?? crypto.randomUUID(),
          name,
          type: trackerType,
          unit: trackerType === 'check' || trackerType === 'percent' ? '' : field('unit'),
          target: trackerType !== 'check' && target ? Number(target) : undefined,
        };
        const next = editor.tracker
          ? health.trackers.map(entry => (entry.id === tracker.id ? tracker : entry))
          : [...health.trackers, tracker];
        saved = persist({ ...data, health: { ...health, trackers: next } });
        break;
      }
      case 'value': {
        const { tracker, date } = editor;
        const raw = field('value');
        const numeric = Number(raw);
        if (
          raw &&
          (!Number.isFinite(numeric) ||
            numeric < 0 ||
            (tracker.type === 'percent' && numeric > 100) ||
            (tracker.type === 'counter' && !Number.isSafeInteger(numeric)))
        ) {
          setError('Enter a valid tracker value.');
          return;
        }
        const values = { ...health.days[date]?.values };
        if (tracker.type === 'check') values[tracker.id] = fields.has('checked');
        else if (raw) values[tracker.id] = numeric;
        else delete values[tracker.id];
        saved = saveDay(date, { values });
        break;
      }
      case 'remove':
        saved = persist({
          ...data,
          health: {
            ...health,
            trackers: health.trackers.map(tracker =>
              tracker.id === editor.tracker.id ? { ...tracker, archived: true } : tracker
            ),
          },
        });
        break;
    }
    if (saved) close();
    else
      setError(
        'Fitness changes could not be saved. Check browser storage or reload to see changes from another tab.'
      );
  }

  function renderEditor() {
    if (!editor) return null;
    let title: string;
    let fields;
    switch (editor.kind) {
      case 'focus':
      case 'goals':
        title = editor.kind === 'focus' ? 'Fitness check-in' : 'Fitness goals';
        fields = (
          <>
            {editor.kind === 'focus' ? (
              <label>
                Fitness objective
                <select name="objective" defaultValue={health.objective ?? ''} data-initial-focus>
                  <option value="">Choose an objective</option>
                  {objectives.map(item => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Target weight (kg)
                <input
                  name="targetWeight"
                  type="number"
                  min=".01"
                  max="1000"
                  step="any"
                  defaultValue={health.targetWeight}
                  data-error="Enter a target weight from 0.01 to 1000 kg"
                  data-initial-focus
                  {...fieldProps(fieldError, 'targetWeight')}
                />
                <FieldMessage error={fieldError} name="targetWeight" />
              </label>
            )}
            <div className="plan-form-pair">
              <label>
                Weekly workout goal
                <input
                  name="weeklyGoal"
                  type="number"
                  min="1"
                  max="14"
                  required
                  defaultValue={data.weeklyGoal}
                  data-error="Enter a weekly workout goal from 1 to 14"
                  {...fieldProps(fieldError, 'weeklyGoal')}
                />
                <FieldMessage error={fieldError} name="weeklyGoal" />
              </label>
              <label>
                Daily water goal (ml)
                <input
                  name="waterGoal"
                  type="number"
                  min="1"
                  max="50000"
                  required
                  defaultValue={health.waterGoal}
                  data-error="Enter a daily water goal from 1 to 50000 ml"
                  {...fieldProps(fieldError, 'waterGoal')}
                />
                <FieldMessage error={fieldError} name="waterGoal" />
              </label>
            </div>
            {editor.kind === 'goals' && trackers.length > 0 && (
              <div className="fitness-tracker-settings">
                <h3>Custom trackers</h3>
                {trackers.map(tracker => (
                  <div key={tracker.id}>
                    <span>
                      {tracker.name}
                      {tracker.target !== undefined && (
                        <small>Goal {trackerValue(tracker, tracker.target)}</small>
                      )}
                    </span>
                    <button
                      className="plan-button compact"
                      type="button"
                      aria-label={`Edit ${tracker.name}`}
                      onClick={() => open({ kind: 'tracker', tracker })}
                    >
                      Edit
                    </button>
                    <button
                      className="plan-button compact danger"
                      type="button"
                      aria-label={`Remove ${tracker.name}`}
                      onClick={() => open({ kind: 'remove', tracker })}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        );
        break;
      case 'weight':
      case 'water':
      case 'day': {
        title =
          editor.kind === 'weight'
            ? 'Log weight'
            : editor.kind === 'water'
              ? 'Log water'
              : `Check-in · ${shortDate(editor.date)}`;
        const entry = health.days[editor.date];
        fields = (
          <>
            {editor.kind !== 'water' && (
              <label>
                Weight (kg)
                <input
                  name="weight"
                  type="number"
                  min=".01"
                  max="1000"
                  step="any"
                  defaultValue={entry?.weight}
                  required={editor.kind === 'weight'}
                  data-error="Enter your weight"
                  data-initial-focus
                  {...fieldProps(fieldError, 'weight')}
                />
                <FieldMessage error={fieldError} name="weight" />
              </label>
            )}
            {editor.kind === 'weight' && (
              <label>
                Measurement date
                <input
                  name="date"
                  type="date"
                  defaultValue={editor.date}
                  max={today}
                  required
                  data-error="Enter a measurement date, today or earlier"
                  {...fieldProps(fieldError, 'date')}
                />
                <FieldMessage error={fieldError} name="date" />
              </label>
            )}
            {editor.kind !== 'weight' && (
              <label>
                Water (ml)
                <input
                  name="water"
                  type="number"
                  min="0"
                  required
                  defaultValue={entry?.water ?? 0}
                  data-error="Enter water in ml, 0 or more"
                  {...fieldProps(fieldError, 'water')}
                />
                <FieldMessage error={fieldError} name="water" />
              </label>
            )}
          </>
        );
        break;
      }
      case 'tracker':
        title = editor.tracker ? 'Edit tracker' : 'Add a tracker';
        fields = (
          <>
            <label>
              Tracker name
              <input
                name="name"
                maxLength={200}
                defaultValue={editor.tracker?.name}
                required
                pattern={String.raw`.*\S.*`}
                data-error="Enter a tracker name"
                data-initial-focus
                {...fieldProps(fieldError, 'name')}
              />
              <FieldMessage error={fieldError} name="name" />
            </label>
            <label>
              Tracker type
              <select
                value={trackerType}
                onChange={event => setTrackerType(event.target.value as FitnessTracker['type'])}
                disabled={!!editor.tracker}
              >
                {trackerTypes.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </label>
            {(trackerType === 'number' || trackerType === 'counter') && (
              <label>
                Unit
                <input name="unit" maxLength={20} defaultValue={editor.tracker?.unit} />
              </label>
            )}
            {trackerType !== 'check' && (
              <label>
                Daily target
                <input
                  name="target"
                  type="number"
                  min="0"
                  max={trackerType === 'percent' ? 100 : undefined}
                  step={trackerType === 'counter' ? 1 : 'any'}
                  defaultValue={editor.tracker?.target}
                  data-error={
                    trackerType === 'percent'
                      ? 'Enter a daily target from 0 to 100'
                      : 'Enter a daily target of 0 or more'
                  }
                  {...fieldProps(fieldError, 'target')}
                />
                <FieldMessage error={fieldError} name="target" />
              </label>
            )}
          </>
        );
        break;
      case 'value': {
        const { tracker, date } = editor;
        const value = health.days[date]?.values?.[tracker.id];
        title = `Log ${tracker.name} · ${shortDate(date)}`;
        fields =
          tracker.type === 'check' ? (
            <label className="fitness-boolean">
              <input
                name="checked"
                type="checkbox"
                defaultChecked={value === true}
                data-initial-focus
              />{' '}
              Completed
            </label>
          ) : (
            <label>
              {tracker.name}
              {tracker.unit && ` (${tracker.unit})`}
              <input
                name="value"
                type="number"
                min="0"
                step={tracker.type === 'counter' ? 1 : 'any'}
                max={tracker.type === 'percent' ? 100 : undefined}
                defaultValue={typeof value === 'number' ? value : undefined}
                data-error={
                  tracker.type === 'percent'
                    ? 'Enter a value from 0 to 100'
                    : 'Enter a value of 0 or more'
                }
                data-initial-focus
                {...fieldProps(fieldError, 'value')}
              />
              <FieldMessage error={fieldError} name="value" />
            </label>
          );
        break;
      }
      case 'remove':
        title = 'Remove tracker';
        fields = (
          <p>
            Remove {editor.tracker.name} from daily check-ins? Existing entries will remain in your
            history.
          </p>
        );
        break;
    }
    return (
      <PlannerDialog key={editor.kind} title={title} close={close}>
        <form noValidate onInput={clear} onSubmit={submit}>
          <div className="plan-form">
            {error && <p role="alert">{error}</p>}
            {fields}
          </div>
          <footer>
            <button className="plan-button" type="button" onClick={close}>
              Cancel
            </button>
            <button
              className={`plan-button ${editor.kind === 'remove' ? 'danger' : 'primary'}`}
              type="submit"
            >
              {editor.kind === 'remove' ? 'Remove tracker' : 'Save'}
            </button>
          </footer>
        </form>
      </PlannerDialog>
    );
  }

  return (
    <>
      <header className="plan-header">
        <div>
          <p>Fitness &amp; Energy</p>
          <h1 id="fitness-heading">Body, fuel &amp; momentum</h1>
        </div>
        <div className="plan-actions">
          <button className="plan-button" type="button" onClick={() => open({ kind: 'focus' })}>
            Fitness check-in
          </button>
          <button className="plan-button" type="button" onClick={() => open({ kind: 'goals' })}>
            Goals
          </button>
          <button
            className="plan-button primary"
            type="button"
            onClick={() => open({ kind: 'weight', date: today })}
          >
            <Plus size={14} aria-hidden="true" /> Log weight
          </button>
        </div>
      </header>
      <div className="life-stats fitness-stats">
        <FitnessStat
          label="Current weight"
          value={weights.length ? `${kg.format(weights[0])} kg` : '—'}
          note={
            change
              ? `${change > 0 ? '+' : '−'}${kg.format(Math.abs(change))} kg since last weigh-in`
              : 'No change yet'
          }
          icon={<Scale size={16} aria-hidden="true" />}
        />
        <FitnessStat
          label="Water today"
          value={liters(water)}
          note={`${percent}% of ${liters(health.waterGoal)} target`}
          icon={<Droplets size={16} aria-hidden="true" />}
        />
        <FitnessStat
          label="Custom trackers"
          value={String(trackers.length)}
          note="Add your own daily goals"
          icon={<Target size={16} aria-hidden="true" />}
        />
        <FitnessStat
          label="Hydration consistency"
          value={`${consistency}/7`}
          note="Days meeting your water goal"
          icon={<Activity size={16} aria-hidden="true" />}
        />
      </div>
      <div className="life-card fitness-focus fitness-insight">
        <span className="fitness-symbol" aria-hidden="true">
          <Target size={16} aria-hidden="true" />
        </span>
        <div>
          <strong>Your fitness focus</strong>
          <p>
            {[
              health.objective,
              `${data.weeklyGoal} sessions per week`,
              `${liters(health.waterGoal)} water goal`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <button
          className="plan-button compact"
          type="button"
          onClick={() => open({ kind: 'focus' })}
        >
          Update answers
        </button>
      </div>
      <div className="life-columns fitness-columns">
        <WeightTrend
          dates={dates}
          weights={health.days}
          logWeight={() => open({ kind: 'weight', date: today })}
        />
        <section className="life-card fitness-checkin">
          <p className="plan-eyebrow">Today’s check-in</p>
          <h2>Small actions, clear signal</h2>
          <div className="fitness-water">
            <div>
              <strong>Hydration</strong>
              <span>
                {number.format(water)} / {number.format(health.waterGoal)} ml
              </span>
            </div>
            <div className="life-progress-line">
              <progress
                aria-label="Today's hydration"
                value={Math.min(water, health.waterGoal)}
                max={health.waterGoal}
              />
            </div>
            <div className="plan-form-pair">
              <button className="plan-button" type="button" onClick={() => changeWater(-250)}>
                − 250 ml
              </button>
              <button
                className="plan-button primary"
                type="button"
                onClick={() => changeWater(250)}
              >
                + 250 ml
              </button>
            </div>
          </div>
        </section>
      </div>
      <section className="life-card fitness-history" aria-labelledby="fitness-history-heading">
        <header className="life-card-heading">
          <div>
            <p className="plan-eyebrow">Daily tracker</p>
            <h2 id="fitness-history-heading">Your last 7 days</h2>
          </div>
          <button
            className="plan-button compact"
            type="button"
            onClick={() => open({ kind: 'tracker' })}
          >
            <Plus size={14} aria-hidden="true" /> Add column
          </button>
        </header>
        <div className="fitness-history-nav">
          <strong>
            {shortDate(history[0])} – {shortDate(history[6])}
          </strong>
          <div className="plan-actions">
            <button
              className="plan-button compact"
              type="button"
              onClick={() => setHistoryOffset(historyOffset + 1)}
            >
              ‹ Older
            </button>
            <button
              className="plan-button compact"
              type="button"
              disabled={!historyOffset}
              onClick={() => setHistoryOffset(0)}
            >
              Today
            </button>
            <button
              className="plan-button compact"
              type="button"
              disabled={!historyOffset}
              onClick={() => setHistoryOffset(historyOffset - 1)}
            >
              Newer ›
            </button>
          </div>
        </div>
        <p>Tap a value to update it, or tap a date to open its check-in.</p>
        <ul>
          {[...history].reverse().map(date => {
            const day = health.days[date];
            const label = date === today ? 'Today' : shortDate(date);
            return (
              <li key={date} className={date === today ? 'current' : undefined}>
                <button
                  className="plan-button compact"
                  type="button"
                  onClick={() => open({ kind: 'day', date })}
                >
                  {label}
                </button>
                <HistoryValue
                  metric="Weight"
                  value={day?.weight ? `${kg.format(day.weight)} kg` : '—'}
                  date={label}
                  edit={() => open({ kind: 'weight', date })}
                />
                <HistoryValue
                  metric="Water"
                  value={liters(day?.water ?? 0)}
                  date={label}
                  edit={() => open({ kind: 'water', date })}
                />
                {visibleTrackers.map(tracker =>
                  tracker.archived ? (
                    <span key={tracker.id} className="fitness-value fitness-archived">
                      <span>{tracker.name}</span>
                      {trackerValue(tracker, day?.values?.[tracker.id])}
                    </span>
                  ) : (
                    <HistoryValue
                      key={tracker.id}
                      metric={tracker.name}
                      value={trackerValue(tracker, day?.values?.[tracker.id])}
                      date={label}
                      edit={() => open({ kind: 'value', tracker, date })}
                    />
                  )
                )}
              </li>
            );
          })}
        </ul>
      </section>
      {renderEditor()}
    </>
  );
}
