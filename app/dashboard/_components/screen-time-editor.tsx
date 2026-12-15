'use client';

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import {
  appsOnDay,
  changePastMinutes,
  defaultScreenTime,
  isBedtime,
  isScreenLimit,
  localDate,
  PAST_DAYS,
  readScreenTime,
  resetForNewDay,
  SCREEN_TIME_KEY,
  totalMinutes,
  type ScreenApp,
  type ScreenTimeData,
} from '../_lib/screen-time';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';

const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const fullDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});
const ringRadius = 46;
const ringLength = 2 * Math.PI * ringRadius;

function daysEnding(day: string) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(day + 'T12:00:00');
    date.setDate(date.getDate() - 6 + index);
    return date;
  });
}

/** The day `count` days after `day` (negative for earlier), as YYYY-MM-DD. */
function addDays(day: string, count: number) {
  const date = new Date(day + 'T12:00:00');
  date.setDate(date.getDate() + count);
  return localDate(date);
}

function ScreenHistory({
  data,
  used,
  shown,
  show,
}: {
  data: ScreenTimeData;
  used: number;
  shown: string;
  show: (day: string) => void;
}) {
  const days = daysEnding(data.day);
  const amounts = days.map((date, index) =>
    index === 6 ? used : (data.totals[localDate(date)] ?? 0)
  );
  const scale = Math.max(data.limit, ...amounts) * 1.24;
  const height = (value: number) => (100 * value) / scale + '%';
  return (
    <section className="life-card screen-chart-card" aria-labelledby="screen-history-heading">
      <header className="life-split">
        <h2 id="screen-history-heading">Last 7 days</h2>
        <p className="screen-limit-legend">
          <span aria-hidden="true">Limit {data.limit}m</span>
          <span className="sr-only">Current daily limit: {data.limit} minutes</span>
        </p>
      </header>
      <div className="screen-chart">
        <div
          className="screen-limit-line"
          style={{ bottom: height(data.limit) }}
          aria-hidden="true"
        />
        <ul aria-label="Daily screen time">
          {days.map((date, index) => {
            const amount = amounts[index];
            const today = index === 6;
            const key = localDate(date);
            const label = `${today ? 'Today' : fullDate.format(date)}: ${amount} minutes`;
            return (
              <li className={key === shown ? 'current' : undefined} key={key} aria-label={label}>
                {/* Choosing a day shows its apps above, so a missed day can be filled in (BUG-046). */}
                <button
                  type="button"
                  className="screen-day-button"
                  aria-pressed={key === shown}
                  onClick={() => show(key)}
                >
                  <span className="sr-only">{label}</span>
                  <div
                    className="screen-bar"
                    style={{ '--bar-height': height(amount) } as CSSProperties}
                    aria-hidden="true"
                  >
                    <strong>{amount}m</strong>
                  </div>
                  <span className="screen-day-label" aria-hidden="true">
                    {today ? 'Today' : weekday.format(date).slice(0, 2)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default function ScreenTimeEditor() {
  const [stored, setStored] = useState(defaultScreenTime);
  const [ready, setReady] = useState(false);
  const [day, setDay] = useState(localDate);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [name, setName] = useState('');
  const appInput = useRef<HTMLInputElement>(null);
  const { error: appError, check: checkApp, clear: clearApp } = useFieldError();
  const [deleting, setDeleting] = useState<ScreenApp | null>(null);
  const [limitDraft, setLimitDraft] = useState('60');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  /** The earlier day being filled in, or null for today. */
  const [pastDay, setPastDay] = useState<string | null>(null);

  useEffect(() => {
    const load = window.setTimeout(() => {
      try {
        const loaded = readScreenTime();
        setStored(loaded);
        setLimitDraft(String(loaded.limit));
        setSnapshot(localStorage.getItem(SCREEN_TIME_KEY));
        setReady(true);
      } catch {
        setError('Screen time data could not be read. No changes will be saved.');
      }
    }, 0);
    const refreshDay = () => setDay(localDate());
    const timer = window.setInterval(refreshDay, 15_000);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      window.clearTimeout(load);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, []);

  const data = resetForNewDay(stored, day);
  const used = totalMinutes(data);
  const past = pastDay && pastDay < data.day ? pastDay : null;
  const shownDay = past ?? data.day;
  const firstDay = addDays(data.day, -PAST_DAYS);
  /** Apps deleted today keep today's minutes; they stay listed so those minutes can be changed or cleared (BUG-049). */
  const removedToday = past ? [] : (data.removedApps ?? []).filter(app => app.minutes > 0);
  const removedIds = new Set(removedToday.map(app => app.id));
  const shownApps = past ? appsOnDay(data, past) : [...data.apps, ...removedToday];
  const trackedIds = new Set(data.apps.map(app => app.id));
  const shownTotal = past ? shownApps.reduce((sum, app) => sum + app.minutes, 0) : used;
  const shownName = past ? fullDate.format(new Date(past + 'T12:00:00')) : 'today';
  const showDay = (next: string) => {
    setPastDay(next < data.day ? next : null);
    setMessage(
      next < data.day
        ? 'Showing ' + fullDate.format(new Date(next + 'T12:00:00')) + '.'
        : 'Showing today.'
    );
  };
  const remaining = data.limit - used;
  const fraction = Math.min(used / data.limit, 1);
  const limitStatus =
    remaining === 0
      ? 'Daily limit reached'
      : remaining > 0
        ? `${remaining}m left today`
        : `${-remaining}m over limit`;

  function update(change: (current: ScreenTimeData) => ScreenTimeData) {
    try {
      if (localStorage.getItem(SCREEN_TIME_KEY) !== snapshot) {
        setError(
          'Screen time changed in another tab. Reload before saving; your changes were not saved.'
        );
        return false;
      }
      const current = resetForNewDay(stored);
      const next = change(current);
      if (next === stored) return true;
      const raw = JSON.stringify(next);
      localStorage.setItem(SCREEN_TIME_KEY, raw);
      setSnapshot(raw);
      setStored(next);
      setDay(next.day);
      setError('');
      return true;
    } catch {
      setError('Screen time changes could not be saved. Please check browser storage.');
      return false;
    }
  }

  function addApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkApp(event.currentTarget)) return;
    const label = name.trim();
    if (!label) return;
    if (
      update(current => ({
        ...current,
        apps: [...current.apps, { id: crypto.randomUUID(), name: label, minutes: 0 }],
      }))
    ) {
      setName('');
      setMessage(label + ' is now being tracked.');
    }
  }

  function adjustApp(app: ScreenApp, delta: number) {
    if (past) {
      update(current => changePastMinutes(current, past, app, delta));
      return;
    }
    update(current => {
      const removed = current.removedApps ?? [];
      const tracked = current.apps.some(item => item.id === app.id);
      const minutes =
        (tracked ? current.apps : removed).find(item => item.id === app.id)?.minutes ?? 0;
      const next = Math.max(0, Math.min(1440 - totalMinutes(current) + minutes, minutes + delta));
      if (tracked)
        return {
          ...current,
          apps: current.apps.map(item => (item.id === app.id ? { ...item, minutes: next } : item)),
        };
      // An app deleted today: change its kept minutes; at 0 it is gone for good.
      const left = removed
        .map(item => (item.id === app.id ? { ...item, minutes: next } : item))
        .filter(item => item.minutes > 0);
      return { ...current, removedApps: left.length ? left : undefined };
    });
  }

  /** Typed minutes (BUG-048): set the value at once instead of tapping ± many times. */
  function typeMinutes(app: ScreenApp, input: HTMLInputElement) {
    const value = Number(input.value);
    if (input.value.trim() === '' || !Number.isInteger(value) || value < 0 || value > 1440) {
      input.value = String(app.minutes);
      setError('Minutes must be a whole number from 0 to 1440.');
      return;
    }
    if (value === app.minutes) return;
    setError('');
    adjustApp(app, value - app.minutes);
  }

  function updateLimit(value: string) {
    setLimitDraft(value);
    const limit = Number(value);
    if (isScreenLimit(limit) && limit !== data.limit) update(current => ({ ...current, limit }));
  }

  function validateLimit() {
    if (isScreenLimit(Number(limitDraft))) return;
    setLimitDraft(String(data.limit));
    setError('Daily limit must be a whole number from 5 to 1440 minutes.');
  }

  /** Stops tracking an app. Today's minutes are kept (still counted today) unless clearToday is set (BUG-049). */
  function removeApp(clearToday = false) {
    if (!deleting) return;
    const id = deleting.id;
    if (
      update(current => {
        const app = current.apps.find(item => item.id === id);
        if (!app) return current;
        const keep = app.minutes > 0 && !clearToday;
        return {
          ...current,
          apps: current.apps.filter(item => item.id !== id),
          removedApps: keep ? [...(current.removedApps ?? []), app] : current.removedApps,
        };
      })
    ) {
      setDeleting(null);
      setMessage(
        deleting.name +
          (clearToday
            ? ' removed and today’s minutes cleared.'
            : ' removed. Logged minutes are kept in history.')
      );
    }
  }
  const deletingToday = deleting
    ? (data.apps.find(app => app.id === deleting.id)?.minutes ?? 0)
    : 0;

  return (
    <section
      className="plan-page life-page screen-page"
      id="screen-time"
      aria-labelledby="screen-time-heading"
    >
      <header className="plan-header">
        <div>
          <p>Screen time boundaries</p>
          <h1 id="screen-time-heading">Protect your attention</h1>
        </div>
      </header>
      {error && !deleting && (
        <p className="life-feedback" role="alert">
          {error}
        </p>
      )}
      {ready && (
        <div className="life-columns screen-columns">
          <section className="life-card screen-usage" aria-label="Today’s screen time">
            <div className={'screen-ring' + (remaining < 0 ? ' over' : '')}>
              <svg viewBox="0 0 110 110" aria-hidden="true">
                <circle className="screen-ring-track" cx="55" cy="55" r={ringRadius} />
                {used > 0 && (
                  <circle
                    className="screen-ring-progress"
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    pathLength={ringLength}
                    strokeDasharray={ringLength}
                    strokeDashoffset={ringLength * (1 - fraction)}
                    transform="rotate(-90 55 55)"
                  />
                )}
              </svg>
              <div>
                <strong>{used}m</strong>
                <span>of {data.limit}m</span>
              </div>
            </div>
            <output className={'life-badge screen-allowance' + (remaining < 0 ? ' overdue' : '')}>
              {limitStatus}
            </output>
            <div className="plan-form-pair life-fields screen-settings">
              <label>
                Daily limit (min)
                <input
                  type="number"
                  min="5"
                  max="1440"
                  step="1"
                  inputMode="numeric"
                  value={limitDraft}
                  onChange={event => updateLimit(event.target.value)}
                  onBlur={validateLimit}
                />
              </label>
              <label>
                Phone off at
                <input
                  type="time"
                  value={data.bedtime}
                  onChange={event => {
                    const bedtime = event.target.value;
                    if (isBedtime(bedtime)) update(current => ({ ...current, bedtime }));
                  }}
                />
              </label>
            </div>
            <p>
              Bedtime cutoff {clock.format(new Date('2000-01-01T' + data.bedtime))}. Phone charges
              outside the bedroom.
            </p>
          </section>
          <div className="life-stack">
            <section className="life-card screen-apps" aria-labelledby="screen-apps-heading">
              <header className="life-split">
                <h2 id="screen-apps-heading">Social apps {past ? 'on ' + shownName : 'today'}</h2>
                <p>Tap ± for 5 minutes, or type the minutes</p>
              </header>
              <div className="screen-day-switch">
                <button
                  type="button"
                  className="plan-button compact screen-day-arrow"
                  aria-label="Previous day"
                  disabled={shownDay <= firstDay}
                  onClick={() => showDay(addDays(shownDay, -1))}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <strong>{past ? shownName : 'Today'}</strong>
                <button
                  type="button"
                  className="plan-button compact screen-day-arrow"
                  aria-label="Next day"
                  disabled={!past}
                  onClick={() => showDay(addDays(shownDay, 1))}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
                {past && (
                  <button
                    type="button"
                    className="plan-button compact"
                    onClick={() => showDay(data.day)}
                  >
                    Back to today
                  </button>
                )}
              </div>
              {shownApps.length > 0 ? (
                <ul>
                  {shownApps.map(app => (
                    <li key={app.id}>
                      <span className="screen-app-icon" aria-hidden="true">
                        {Array.from(app.name)[0]}
                      </span>
                      <div className="screen-app-info">
                        <strong>{app.name}</strong>
                        {removedIds.has(app.id) && (
                          <span className="screen-app-note">
                            No longer tracked · today’s minutes
                          </span>
                        )}
                        <div className="life-progress-line">
                          <progress
                            aria-label={`${app.name} usage toward the daily limit`}
                            value={Math.min(app.minutes, data.limit)}
                            max={data.limit}
                          />
                        </div>
                      </div>
                      <div className="life-stepper">
                        <button
                          type="button"
                          aria-label={`Five minutes less for ${app.name}`}
                          disabled={!app.minutes}
                          onClick={() => adjustApp(app, -5)}
                        >
                          −
                        </button>
                        <span className="screen-minutes">
                          <input
                            key={`${shownDay}-${app.id}-${app.minutes}`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={1440}
                            step={1}
                            defaultValue={app.minutes}
                            aria-label={`${app.name} minutes ${past ? 'on ' + shownName : 'today'}`}
                            onBlur={event => typeMinutes(app, event.currentTarget)}
                            onKeyDown={event => {
                              if (event.key === 'Enter') event.currentTarget.blur();
                            }}
                          />
                          <span aria-hidden="true">m</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Five minutes more for ${app.name}`}
                          disabled={shownTotal >= 1440}
                          onClick={() => adjustApp(app, 5)}
                        >
                          +
                        </button>
                      </div>
                      {past || removedIds.has(app.id) ? (
                        app.minutes > 0 ? (
                          <button
                            className="plan-icon-button"
                            type="button"
                            aria-label={`Clear ${app.name} ${past ? 'on ' + shownName : 'today'}`}
                            onClick={() => {
                              setError('');
                              adjustApp(app, -app.minutes);
                              setMessage(
                                `${app.name} cleared ${past ? 'on ' + shownName : 'today'}.`
                              );
                            }}
                          >
                            ×
                          </button>
                        ) : (
                          trackedIds.has(app.id) && (
                            // An earlier day with 0 minutes: the × stops tracking the app, as on Today (BUG-050).
                            <button
                              className="plan-icon-button"
                              type="button"
                              aria-label={`Delete ${app.name}`}
                              onClick={() => {
                                setError('');
                                setDeleting(data.apps.find(item => item.id === app.id) ?? app);
                              }}
                            >
                              ×
                            </button>
                          )
                        )
                      ) : (
                        <button
                          className="plan-icon-button"
                          type="button"
                          aria-label={`Delete ${app.name}`}
                          onClick={() => {
                            setError('');
                            setDeleting(app);
                          }}
                        >
                          ×
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="screen-empty empty-action">
                  <p>
                    Screen time shows how long you spend in each app, so you can stay under your
                    daily limit.
                  </p>
                  <button
                    className="plan-button compact"
                    type="button"
                    onClick={() => appInput.current?.focus()}
                  >
                    Track your first app
                  </button>
                </div>
              )}
              <form className="life-inline-form" noValidate onInput={clearApp} onSubmit={addApp}>
                <input
                  ref={appInput}
                  name="app"
                  aria-label="App name"
                  placeholder="Add an app to track"
                  maxLength={200}
                  required
                  pattern={String.raw`.*\S.*`}
                  data-error="Enter an app name"
                  value={name}
                  onChange={event => setName(event.target.value)}
                  {...fieldProps(appError, 'app')}
                />
                <button className="plan-button" type="submit" aria-label="Add app">
                  <Plus size={14} aria-hidden="true" /> Add
                </button>
                <FieldMessage error={appError} name="app" />
              </form>
            </section>
            <ScreenHistory data={data} used={used} shown={shownDay} show={showDay} />
          </div>
        </div>
      )}
      {message && (
        <p className="sr-only" role="status">
          {message}
        </p>
      )}
      {deleting && (
        <PlannerDialog title="Stop tracking app?" close={() => setDeleting(null)}>
          <p className="plan-dialog-message">
            Stop tracking {deleting.name}? Minutes from earlier days stay in your history.
            {deletingToday > 0 &&
              ` Today’s ${deletingToday}m can stay in today’s total or be cleared now.`}
          </p>
          {error && (
            <p className="plan-dialog-message" role="alert">
              {error}
            </p>
          )}
          <footer className={deletingToday > 0 ? 'screen-delete-choice' : undefined}>
            <button className="plan-button" type="button" onClick={() => setDeleting(null)}>
              Cancel deletion
            </button>
            {deletingToday > 0 && (
              <button className="plan-button danger" type="button" onClick={() => removeApp(true)}>
                Delete and clear today’s minutes
              </button>
            )}
            <button className="plan-button danger" type="button" onClick={() => removeApp()}>
              {deletingToday > 0 ? 'Delete, keep today’s minutes' : 'Confirm delete'}
            </button>
          </footer>
        </PlannerDialog>
      )}
    </section>
  );
}
