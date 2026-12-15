'use client';

import { useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react';
import AccountActions from './account-actions';
import Modal from './planner-dialog';
import ReviewImport from './review-import';
import { currencies, SETTINGS_KEY, THEME_KEY, type Settings, type Theme } from '../_lib/settings';
import { PLAN_KEY } from '../_lib/plan';
import { REVIEW_KEY } from '../_lib/reviews';
import { TASK_KEY } from '../_lib/tasks';
import { EVENT_KEY } from '../_lib/events';
import { HABIT_KEY } from '../_lib/habits';
import { PROJECT_KEY } from '../_lib/projects';
import { FITNESS_KEY } from '../_lib/fitness';
import { SPIRITUALITY_KEY } from '../_lib/spirituality';
import { SCREEN_TIME_KEY } from '../_lib/screen-time';
import { FINANCE_KEY } from '../_lib/finance';
import { DEBT_KEY } from '../_lib/debt';
import './settings-page.css';

const previewKeys = [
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
];
const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' });
const noSubscribe = () => () => {};
const sun =
  'M12 3v2m0 14v2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M3 12h2m14 0h2M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z';
const moon = 'M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5Z';

type Props = {
  theme: Theme;
  settings: Settings;
  error: string;
  changeTheme: (theme: Theme) => void;
  updateSettings: (field: keyof Settings, value: string) => void;
  replayWelcome: () => void;
  showChecklist: () => void;
};

export default function SettingsPage({
  theme,
  settings,
  error,
  changeTheme,
  updateSettings,
  replayWelcome,
  showChecklist,
}: Props) {
  const dark = theme === 'dark';
  // Server and browser ICU data differ (names, time zone), so both render plain text until hydration is done.
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false
  );
  const timeZone =
    (hydrated && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'Device local time';
  const options = currencies.includes(settings.currency)
    ? currencies
    : [...currencies, settings.currency].sort();
  const [copyFallback, setCopyFallback] = useState('');
  const [feedback, setFeedback] = useState('');
  const [dataError, setDataError] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [restore, setRestore] = useState<Record<string, string> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function readBackup() {
    setDataError(false);
    setCopyFallback('');
    try {
      const stores = Object.fromEntries(
        previewKeys.flatMap(key => {
          const value = localStorage.getItem(key);
          return value === null ? [] : [[key, value]];
        })
      );
      return JSON.stringify({ format: 'mizan-preview', version: 1, stores }, null, 2);
    } catch {
      setDataError(true);
      setFeedback('Your data could not be read.');
      return null;
    }
  }

  function downloadData() {
    const backup = readBackup();
    if (backup === null) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
    link.download = 'mizan-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    URL.revokeObjectURL(link.href);
    setFeedback('Backup file downloaded.');
  }

  async function pickBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setDataError(false);
    try {
      const parsed = JSON.parse(await file.text());
      const stores =
        parsed?.format === 'mizan-preview' && parsed.stores && typeof parsed.stores === 'object'
          ? parsed.stores
          : null;
      // Only known Mizan keys with text values are restored; anything else in the file is ignored.
      const entries = stores
        ? Object.entries(stores).filter(
            ([key, value]) => previewKeys.includes(key) && typeof value === 'string'
          )
        : [];
      if (!entries.length) throw new Error('empty backup');
      setRestore(Object.fromEntries(entries) as Record<string, string>);
    } catch {
      setDataError(true);
      setFeedback('That file is not a Mizan backup.');
    }
  }

  function restoreData() {
    if (!restore) return;
    try {
      for (const key of previewKeys) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(restore)) localStorage.setItem(key, value);
      window.location.reload();
    } catch {
      setDataError(true);
      setFeedback('Could not finish restoring. Check browser storage.');
    }
  }

  async function copyData() {
    const backup = readBackup();
    if (backup === null) return;
    try {
      await navigator.clipboard.writeText(backup);
      setFeedback('Data copied.');
    } catch {
      setCopyFallback(backup);
      setFeedback('Select and copy the exported data below.');
    }
  }

  function resetData() {
    try {
      for (const key of previewKeys) localStorage.removeItem(key);
      window.history.replaceState(null, '', '/dashboard'); // reset lands on Today
      window.location.reload();
    } catch {
      setDataError(true);
      setFeedback('Could not finish erasing your data. Check browser storage.');
    }
  }

  return (
    <section className="plan-page life-page reflect-settings" aria-labelledby="settings-heading">
      <header className="plan-header">
        <div>
          <p>Settings</p>
          <h1 id="settings-heading">Make it yours</h1>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="reflect-settings-stack">
        <section className="life-card" aria-labelledby="appearance-heading">
          <div className="reflect-settings-row">
            <div>
              <h2 id="appearance-heading">Appearance</h2>
              <p>Switch between warm light and dark mode.</p>
            </div>
            <button
              type="button"
              className="reflect-theme-switch"
              role="switch"
              aria-checked={dark}
              aria-label="Toggle dark mode"
              onClick={() => changeTheme(dark ? 'light' : 'dark')}
            >
              {[sun, moon].map(path => (
                <span key={path}>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={path} />
                  </svg>
                </span>
              ))}
            </button>
          </div>
          <div className="reflect-theme-description">
            <div>
              <strong>{dark ? 'Dark mode' : 'Warm light mode'}</strong>
              <p>
                {dark ? 'Obsidian glass with ember accents' : 'Cream glass with terracotta accents'}
              </p>
            </div>
            <span aria-hidden="true" />
          </div>
        </section>
        <div className="reflect-settings-columns">
          <section className="life-card reflect-settings-fields" aria-labelledby="profile-heading">
            <h2 id="profile-heading">Profile</h2>
            <label>
              Full name
              <input
                maxLength={100}
                value={settings.name}
                autoComplete="name"
                onChange={event => updateSettings('name', event.target.value)}
              />
            </label>
            <label>
              Greeting name
              <input
                maxLength={100}
                value={settings.greeting}
                autoComplete="nickname"
                onChange={event => updateSettings('greeting', event.target.value)}
              />
            </label>
            <label>
              Location
              <input
                value={settings.location}
                onChange={event => updateSettings('location', event.target.value)}
              />
            </label>
          </section>
          <section
            className="life-card reflect-settings-fields"
            aria-labelledby="preferences-heading"
          >
            <h2 id="preferences-heading">Preferences</h2>
            <div>
              <label>
                Currency
                <select
                  value={settings.currency}
                  aria-describedby="currency-help"
                  onChange={event => updateSettings('currency', event.target.value)}
                >
                  {options.map(code => (
                    <option value={code} key={code}>
                      {hydrated ? code + ' · ' + currencyNames.of(code) : code}
                    </option>
                  ))}
                </select>
              </label>
              <p id="currency-help">
                Existing amounts keep their numeric values when you switch currency.
              </p>
            </div>
            <div>
              <h3>Time zone</h3>
              <strong>{timeZone}</strong>
              <p>Follows your device automatically. Daily tracking resets at local midnight.</p>
            </div>
            <div>
              <h3>Keyboard</h3>
              <p>
                <kbd>⌘K</kbd> or <kbd>Ctrl K</kbd> opens the command palette. <kbd>Esc</kbd> closes
                dialogs.
              </p>
            </div>
          </section>
        </div>
        <section className="life-card" aria-labelledby="getting-started-heading">
          <h2 id="getting-started-heading">Getting started</h2>
          <p>See the 30-second welcome again, or bring back the checklist on Today.</p>
          <div className="reflect-settings-actions">
            <button className="plan-button" type="button" onClick={replayWelcome}>
              Replay welcome
            </button>
            <button className="plan-button" type="button" onClick={showChecklist}>
              Show getting-started checklist
            </button>
          </div>
        </section>
        <section className="life-card" aria-labelledby="preview-account">
          <h2 id="preview-account">Account</h2>
          <p>
            You are signed in. Your planner is saved to your account, so it opens with the same data
            on any device where you sign in.
          </p>
          <AccountActions />
        </section>
        <section className="life-card" aria-labelledby="preview-data">
          <h2 id="preview-data">Your data</h2>
          <p>
            Your data is saved to your account and kept in this browser while you use it. Download a
            backup to keep your own copy.
          </p>
          <div className="reflect-settings-actions">
            <button className="plan-button" type="button" onClick={downloadData}>
              Download backup
            </button>
            <button
              className="plan-button"
              type="button"
              onClick={() => fileInput.current?.click()}
            >
              Restore from backup
            </button>
            <button className="plan-button" type="button" onClick={copyData}>
              Copy data as JSON
            </button>
            <button className="plan-button danger" type="button" onClick={() => setResetOpen(true)}>
              Erase all my data
            </button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Backup file"
            onChange={pickBackup}
          />
          {feedback && <p role={dataError ? 'alert' : 'status'}>{feedback}</p>}
          {copyFallback && (
            <label className="settings-export">
              Exported data
              <textarea
                readOnly
                rows={4}
                value={copyFallback}
                onFocus={event => event.currentTarget.select()}
              />
            </label>
          )}
          <ReviewImport />
        </section>
      </div>
      {resetOpen && (
        <Modal title="Erase all your data?" close={() => setResetOpen(false)}>
          <p className="plan-dialog-message">
            This removes your profile, settings, and planner records from your account on every
            device. Download a backup first if you want to keep a record.
          </p>
          {dataError && (
            <p className="plan-dialog-message" role="alert">
              {feedback}
            </p>
          )}
          <footer>
            <button
              className="plan-button"
              type="button"
              data-initial-focus
              onClick={() => setResetOpen(false)}
            >
              Cancel
            </button>
            <button className="plan-button danger" type="button" onClick={resetData}>
              Erase all my data
            </button>
          </footer>
        </Modal>
      )}
      {restore && (
        <Modal title="Restore from backup?" close={() => setRestore(null)}>
          <p className="plan-dialog-message">
            This replaces everything in your account with the backup file. Download a backup of the
            current data first if you want to keep it.
          </p>
          <footer>
            <button
              className="plan-button"
              type="button"
              data-initial-focus
              onClick={() => setRestore(null)}
            >
              Cancel
            </button>
            <button className="plan-button danger" type="button" onClick={restoreData}>
              Replace my data
            </button>
          </footer>
        </Modal>
      )}
    </section>
  );
}
