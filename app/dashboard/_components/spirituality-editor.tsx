'use client';

import { useEffect, useState, type FormEvent } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import SadaqahCard, { sadaqahInWeek, sadaqahTotal, sadaqahWeek } from './sadaqah-card';
import {
  defaultSpirituality,
  isPracticeTime,
  localDate,
  practiceCategories,
  QURAN_PAGES,
  readSpirituality,
  resetForNewDay,
  SADAQAH_CHANGED,
  SPIRITUALITY_KEY,
  validPrayerZone,
  type PracticeCategory,
  type SpiritualityData,
  type SpiritualPractice,
} from '../_lib/spirituality';
import { BookOpen, Heart, Moon, Plus } from 'lucide-react';

const categoryIcons: Record<PracticeCategory, string> = {
  'Physical Worship': '🕌',
  'Spoken Worship': '📖',
  'Heart Worship': '🤍',
  'Financial & Social Worship': '🤲',
};
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timeLabel = (time: string) => clock.format(new Date('2000-01-01T' + time));
type Editor =
  | { kind: 'practice'; item?: SpiritualPractice }
  | { kind: 'delete'; item: SpiritualPractice }
  | { kind: 'zone' };

function Progress({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="life-progress-line">
      <progress aria-label={label} value={Math.min(value, max)} max={max || 1} />
    </div>
  );
}

export default function SpiritualityEditor({
  location,
  currency,
}: {
  location: string;
  currency: string;
}) {
  const [stored, setStored] = useState(defaultSpirituality);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState('');
  const { error: fieldError, check: checkField, clear: clearField } = useFieldError();
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    const load = window.setTimeout(() => {
      try {
        setStored(readSpirituality());
        setSnapshot(localStorage.getItem(SPIRITUALITY_KEY));
        setReady(true);
      } catch {
        setError('Spirituality data could not be read. No changes will be saved.');
      }
    }, 0);
    const refreshClock = () => setNow(new Date());
    const timer = window.setInterval(refreshClock, 15_000);
    document.addEventListener('visibilitychange', refreshClock);
    return () => {
      window.clearTimeout(load);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshClock);
    };
  }, []);

  const today = localDate(now);
  const data = resetForNewDay(stored, today);
  const weekEntries = sadaqahInWeek(data.sadaqah, sadaqahWeek(today));
  const money = new Intl.NumberFormat('en-MY', { currency, style: 'currency' });
  const prayers = data.practices.filter(practice => practice.prayer);
  const completed = prayers.filter(practice => practice.done).length;
  const timed = prayers
    .filter(practice => practice.time)
    .sort((a, b) => a.time.localeCompare(b.time));
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const upcoming = timed.find(practice => minutes(practice.time) > minutesNow);
  const countdown = upcoming ? minutes(upcoming.time) - minutesNow : 0;
  const practices = [...data.practices].sort((a, b) =>
    (a.time || '99').localeCompare(b.time || '99')
  );
  const { quran } = data;

  function persist(next: SpiritualityData) {
    try {
      if (localStorage.getItem(SPIRITUALITY_KEY) !== snapshot) {
        setError(
          'Spirituality changed in another tab. Reload before saving; your changes were not saved.'
        );
        return false;
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(SPIRITUALITY_KEY, raw);
      setSnapshot(raw);
      setStored(next);
      setError('');
      if (next.sadaqah !== data.sadaqah) window.dispatchEvent(new Event(SADAQAH_CHANGED));
      return true;
    } catch {
      setError('Spirituality changes could not be saved. Please check browser storage.');
      return false;
    }
  }

  function open(next: Editor) {
    setEditor(next);
    setError('');
    clearField();
  }
  const close = () => {
    setEditor(null);
    setError('');
  };

  function savePractice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== 'practice' || !checkField(event.currentTarget)) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title')).trim();
    const time = String(fields.get('time'));
    const category = practiceCategories.find(item => item === fields.get('category'));
    if (!title || !category || !isPracticeTime(time)) {
      setError('Enter a practice name, category, and a valid time if needed.');
      return;
    }
    const practice: SpiritualPractice = {
      id: editor.item?.id ?? crypto.randomUUID(),
      title,
      time,
      category,
      prayer: fields.has('prayer'),
      done: editor.item?.done ?? false,
    };
    const next = editor.item
      ? data.practices.map(item => (item.id === practice.id ? practice : item))
      : [...data.practices, practice];
    if (persist({ ...data, practices: next })) close();
  }

  function saveZone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkField(event.currentTarget)) return;
    const zone = String(new FormData(event.currentTarget).get('zone')).trim().toUpperCase();
    if (!validPrayerZone(zone)) {
      setError('Enter a three-letter zone code followed by two digits.');
      return;
    }
    if (persist({ ...data, prayerZone: zone || undefined })) close();
  }

  function adjustReading(direction: -1 | 1) {
    const page = Math.max(1, quran.page + direction);
    const today = quran.today + direction;
    if (page > QURAN_PAGES || today < 0 || today > QURAN_PAGES) return;
    persist({ ...data, quran: { ...quran, page, today } });
  }

  function renderEditor() {
    if (!editor) return null;
    if (editor.kind === 'practice') {
      const { item } = editor;
      return (
        <PlannerDialog title={item ? 'Edit practice' : 'Add practice'} close={close}>
          <form noValidate onInput={clearField} onSubmit={savePractice}>
            <div className="plan-form">
              {error && <p role="alert">{error}</p>}
              <label>
                Practice name
                <input
                  name="title"
                  defaultValue={item?.title}
                  required
                  pattern={String.raw`.*\S.*`}
                  maxLength={200}
                  data-error="Enter a practice name"
                  data-initial-focus
                  {...fieldProps(fieldError, 'title')}
                />
                <FieldMessage error={fieldError} name="title" />
              </label>
              <div className="plan-form-pair">
                <label>
                  Worship category
                  <select name="category" defaultValue={item?.category ?? 'Heart Worship'}>
                    {practiceCategories.map(category => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Practice time (optional)
                  <input name="time" type="time" defaultValue={item?.time} />
                </label>
              </div>
              <label className="fitness-boolean">
                <input name="prayer" type="checkbox" defaultChecked={item?.prayer} /> Counts as a
                prayer
              </label>
            </div>
            <footer>
              <button className="plan-button" type="button" onClick={close}>
                Cancel
              </button>
              <button className="plan-button primary" type="submit">
                {item ? 'Save practice' : 'Add practice'}
              </button>
            </footer>
          </form>
        </PlannerDialog>
      );
    }
    if (editor.kind === 'zone')
      return (
        <PlannerDialog title="Prayer settings" close={close}>
          <form noValidate onInput={clearField} onSubmit={saveZone}>
            <div className="plan-form">
              {error && <p role="alert">{error}</p>}
              <label>
                JAKIM zone (optional)
                <input
                  name="zone"
                  maxLength={5}
                  pattern="[A-Za-z]{3}[0-9]{2}"
                  defaultValue={data.prayerZone}
                  data-error="Enter a zone code like SGR01"
                  data-initial-focus
                  {...fieldProps(fieldError, 'zone')}
                />
                <FieldMessage error={fieldError} name="zone" />
              </label>
              <p>
                Prayer times follow your scheduled practices. Set each time in Today’s practices.
              </p>
            </div>
            <footer>
              <button className="plan-button" type="button" onClick={close}>
                Cancel
              </button>
              <button className="plan-button primary" type="submit">
                Save
              </button>
            </footer>
          </form>
        </PlannerDialog>
      );
    return (
      <PlannerDialog title="Delete practice?" close={close}>
        <p className="plan-dialog-message">Delete {editor.item.title}?</p>
        {error && (
          <p className="plan-dialog-message" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button className="plan-button" type="button" onClick={close}>
            Cancel deletion
          </button>
          <button
            className="plan-button danger"
            type="button"
            onClick={() => {
              if (
                persist({
                  ...data,
                  practices: data.practices.filter(practice => practice.id !== editor.item.id),
                })
              )
                close();
            }}
          >
            Confirm delete
          </button>
        </footer>
      </PlannerDialog>
    );
  }

  return (
    <section
      className="plan-page life-page spirituality-page"
      id="spirituality"
      aria-labelledby="spirituality-heading"
    >
      <header className="plan-header">
        <div>
          <p>
            {['Spirituality', data.prayerZone && 'JAKIM zone ' + data.prayerZone, location.trim()]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h1 id="spirituality-heading">Spiritual rhythm</h1>
        </div>
        <button
          className="plan-button primary"
          type="button"
          disabled={!ready}
          onClick={() => open({ kind: 'practice' })}
        >
          <Plus size={14} aria-hidden="true" /> Add practice
        </button>
      </header>
      {error && !editor && (
        <p className="life-feedback" role="alert">
          {error}
        </p>
      )}
      {ready && (
        <>
          <div className="life-stats spirituality-stats">
            <section className="life-card prayer-status" aria-label="Today's prayer status">
              <span className="prayer-icon" aria-hidden="true">
                <Moon size={16} aria-hidden="true" />
              </span>
              <div>
                <p>
                  {upcoming
                    ? 'Next prayer'
                    : timed.length
                      ? 'All prayer times have passed today'
                      : 'Prayer times unavailable'}
                </p>
                <strong>
                  {upcoming
                    ? upcoming.title + ' · ' + timeLabel(upcoming.time)
                    : timed.length
                      ? 'Rest well'
                      : 'Set your prayer times'}
                </strong>
                {upcoming && (
                  <p>
                    In {Math.floor(countdown / 60) ? Math.floor(countdown / 60) + 'h ' : ''}
                    {countdown % 60}m
                  </p>
                )}
                <button
                  type="button"
                  className="prayer-settings-link"
                  onClick={() => open({ kind: 'zone' })}
                >
                  Prayer settings
                </button>
              </div>
              <div className="prayer-progress">
                <div>
                  <span>Prayers today</span>
                  <strong>
                    {completed}/{prayers.length}
                  </strong>
                </div>
                <Progress label="Prayers completed today" value={completed} max={prayers.length} />
              </div>
            </section>
            <section className="life-card life-stat">
              <div>
                <span>Sadaqah this week</span>
                <span aria-hidden="true">
                  <Heart size={16} aria-hidden="true" />
                </span>
              </div>
              <strong>{money.format(sadaqahTotal(weekEntries))}</strong>
              <p>
                {weekEntries.length} good {weekEntries.length === 1 ? 'deed' : 'deeds'} logged
              </p>
            </section>
          </div>
          <div className="life-columns spirituality-columns">
            <section className="life-card" aria-labelledby="practices-heading">
              <header className="life-split">
                <h2 id="practices-heading">Today’s practices</h2>
                <p>Times are editable</p>
              </header>
              {practices.length ? (
                <ul className="prayer-practices">
                  {practices.map(practice => (
                    <li key={practice.id}>
                      <label className={'prayer-practice-check' + (practice.done ? ' done' : '')}>
                        <input
                          type="checkbox"
                          aria-label={'Complete ' + practice.title}
                          checked={practice.done}
                          onChange={() =>
                            persist({
                              ...data,
                              practices: data.practices.map(item =>
                                item.id === practice.id ? { ...item, done: !item.done } : item
                              ),
                            })
                          }
                        />
                        <span>
                          <strong>{practice.title}</strong>
                          <small>
                            <span aria-hidden="true">{categoryIcons[practice.category]} </span>
                            {practice.category} ·{' '}
                            {practice.time ? timeLabel(practice.time) : 'Flexible'}
                          </small>
                        </span>
                      </label>
                      <button
                        className="plan-button compact"
                        type="button"
                        aria-label={'Edit ' + practice.title}
                        onClick={() => open({ kind: 'practice', item: practice })}
                      >
                        Edit
                      </button>
                      <button
                        className="plan-icon-button"
                        type="button"
                        aria-label={'Delete ' + practice.title}
                        onClick={() => open({ kind: 'delete', item: practice })}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty empty-action">
                  <p>Practices are the prayers, reading and habits you keep each day.</p>
                  <button
                    type="button"
                    className="plan-button compact"
                    disabled={!ready}
                    onClick={() => open({ kind: 'practice' })}
                  >
                    Add first practice
                  </button>
                </div>
              )}
            </section>
            <div className="life-stack">
              <section className="life-card quran-card" aria-labelledby="quran-heading">
                <header className="life-split">
                  <div className="life-title-line">
                    <span aria-hidden="true">
                      <BookOpen size={16} aria-hidden="true" />
                    </span>
                    <h2 id="quran-heading">Quran</h2>
                  </div>
                  <p>Goal {quran.goal} pages/day</p>
                </header>
                <div className="quran-reading">
                  <div className="life-stepper" aria-label="Pages read today">
                    <button
                      type="button"
                      aria-label="One page less"
                      disabled={!quran.today}
                      onClick={() => adjustReading(-1)}
                    >
                      −
                    </button>
                    <output aria-live="polite" aria-label="Quran pages today">
                      {quran.today}
                    </output>
                    <button
                      type="button"
                      aria-label="One page more"
                      disabled={quran.page === QURAN_PAGES || quran.today === QURAN_PAGES}
                      onClick={() => adjustReading(1)}
                    >
                      +
                    </button>
                  </div>
                  <div>
                    <strong>
                      {quran.today >= quran.goal
                        ? 'Daily goal reached'
                        : quran.goal - quran.today + ' pages to goal'}
                    </strong>
                    <p>pages read today</p>
                  </div>
                </div>
                <Progress label="Daily Quran goal" value={quran.today} max={quran.goal} />
                <div className="life-split">
                  <p>Khatam progress</p>
                  <p>
                    Page {quran.page} of {QURAN_PAGES}
                  </p>
                </div>
                <Progress label="Khatam progress" value={quran.page} max={QURAN_PAGES} />
                <div className="plan-actions">
                  <button
                    className="plan-button compact"
                    type="button"
                    disabled={quran.goal === 1}
                    onClick={() => persist({ ...data, quran: { ...quran, goal: quran.goal - 1 } })}
                  >
                    Goal −1
                  </button>
                  <button
                    className="plan-button compact"
                    type="button"
                    disabled={quran.goal === 40}
                    onClick={() => persist({ ...data, quran: { ...quran, goal: quran.goal + 1 } })}
                  >
                    Goal +1
                  </button>
                </div>
              </section>
              <SadaqahCard
                entries={data.sadaqah}
                today={today}
                money={money}
                update={sadaqah => persist({ ...data, sadaqah })}
              />
            </div>
          </div>
        </>
      )}
      {renderEditor()}
    </section>
  );
}
