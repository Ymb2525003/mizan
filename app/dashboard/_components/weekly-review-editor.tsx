'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Modal from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import { addDays, formatDay, monday, today } from '../_lib/plan';
import {
  answersForWeek,
  reflectionRating,
  REVIEW_KEY,
  readReviews,
  writeReviews,
  type ReviewAnswer,
  type ReviewQuestion,
  type ReviewStore,
} from '../_lib/reviews';
import {
  focusDuration,
  readWeeklyActivity,
  weeklyPerformance,
  weeklySourceKeys,
} from '../_lib/weekly-performance';
import './weekly-review.css';
import { BookOpen, Check, Dumbbell, Plus, Target, Zap } from 'lucide-react';
const reviewIcons: Record<string, ReactNode> = {
  target: <Target size={16} aria-hidden="true" />,
  check: <Check size={16} aria-hidden="true" />,
  zap: <Zap size={16} aria-hidden="true" />,
  dumbbell: <Dumbbell size={16} aria-hidden="true" />,
  book: <BookOpen size={16} aria-hidden="true" />,
};

function weekLabel(start: string) {
  const end = addDays(start, 6);
  const yearsDiffer = start.slice(0, 4) !== end.slice(0, 4);
  const options = {
    month: 'short',
    day: 'numeric',
    year: yearsDiffer ? 'numeric' : undefined,
  } as const;
  return formatDay(start, options) + ' – ' + formatDay(end, options);
}

type QuestionDialog = { action: 'add' } | { action: 'edit' | 'remove'; question: ReviewQuestion };

export default function WeeklyReviewEditor({ currency }: { currency: string }) {
  const [data, setData] = useState<ReviewStore | null>(null);
  const [activity, setActivity] = useState<ReturnType<typeof readWeeklyActivity> | null>(null);
  const [date, setDate] = useState('');
  const [selection, setSelection] = useState('');
  const [dialog, setDialog] = useState<QuestionDialog | null>(null);
  const { error: questionError, check: checkQuestion, clear: clearQuestion } = useFieldError();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const snapshot = useRef<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function refreshActivity() {
      setActivity(readWeeklyActivity());
      setDate(today());
    }
    const startup = window.setTimeout(() => {
      refreshActivity();
      try {
        const raw = localStorage.getItem(REVIEW_KEY);
        setData(readReviews(raw));
        snapshot.current = raw;
      } catch {
        setError('Review data could not be read. The saved copy was preserved.');
      }
    }, 0);
    const tick = window.setInterval(() => setDate(today()), 1000);
    function onStorage(event: StorageEvent) {
      if (event.key === null || weeklySourceKeys.some(key => key === event.key)) refreshActivity();
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refreshActivity);
    return () => {
      window.clearTimeout(startup);
      window.clearInterval(tick);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refreshActivity);
    };
  }, []);

  const currentWeek = date ? monday(date) : '';
  const week = selection || currentWeek;
  const isCurrent = week === currentWeek;
  const range = week ? weekLabel(monday(week)) : '';
  const saved = data?.completed.find(entry => entry.week === week);
  // A past week that was skipped (nothing saved or drafted) gets this week's questions,
  // so it can still be filled in later (BUG-056).
  // A draft left empty on purpose (every question removed) stays empty instead of refilling.
  const skipped = !!data && !isCurrent && !saved && !Object.hasOwn(data.drafts, week);
  const answers = data && week ? answersForWeek(data, week, isCurrent || skipped) : [];
  const performance = activity && week ? weeklyPerformance(activity, monday(week), date) : null;
  const lastWeek = currentWeek ? addDays(currentWeek, -7) : '';
  const weekStart = week ? formatDay(week, { day: 'numeric', month: 'short' }) : '';
  const pastWeeks = data
    ? [
        ...new Set([
          ...Object.keys(data.drafts),
          ...data.completed.map(entry => entry.week),
          // Last week is always listed, even when it was skipped.
          ...(lastWeek ? [lastWeek] : []),
        ]),
      ]
        .filter(item => item < currentWeek)
        .sort()
        .reverse()
    : [];
  const spent =
    performance &&
    new Intl.NumberFormat('en-MY', { style: 'currency', currency }).format(performance.spent);

  function persist(next: ReviewStore) {
    try {
      snapshot.current = writeReviews(next, snapshot.current);
      setData(next);
      setError('');
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Review changes could not be saved.');
      return false;
    }
  }

  /** Every question shown for this week, with its answer, so a change keeps all the others. */
  function shownDraft() {
    return Object.fromEntries(
      answers.map(({ questionId: id, prompt, note, rating }) => [id, { prompt, note, rating }])
    );
  }

  /**
   * Questions on a past week belong to that week only: adding, rewording or removing one there
   * leaves this week's questions and every other week as they are.
   */
  function savePastQuestion(prompt: string) {
    if (!data || !dialog || dialog.action === 'remove') return;
    if (dialog.action === 'add') {
      // A question kept only for that week: stored archived, so it is not added to this week.
      const id = crypto.randomUUID();
      const next = {
        ...data,
        questions: [...data.questions, { id, prompt, archived: true }],
        drafts: {
          ...data.drafts,
          [week]: { ...shownDraft(), [id]: { prompt, note: '', rating: null } },
        },
      };
      if (persist(next)) setDialog(null);
      return;
    }
    const draft = shownDraft();
    const answer = draft[dialog.question.id];
    if (!answer) return;
    draft[dialog.question.id] = { ...answer, prompt };
    if (persist({ ...data, drafts: { ...data.drafts, [week]: draft } })) setDialog(null);
  }

  function removePastQuestion(question: ReviewQuestion) {
    if (!data) return;
    const draft = shownDraft();
    delete draft[question.id];
    const completed = data.completed.map(entry =>
      entry.week === week
        ? { ...entry, answers: entry.answers.filter(answer => answer.questionId !== question.id) }
        : entry
    );
    if (persist({ ...data, drafts: { ...data.drafts, [week]: draft }, completed })) {
      setDialog(null);
      queueMicrotask(() => addButton.current?.focus());
    }
  }

  function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !dialog || dialog.action === 'remove' || !checkQuestion(event.currentTarget))
      return;
    const prompt = (
      event.currentTarget.elements.namedItem('prompt') as HTMLInputElement
    ).value.trim();
    if (!isCurrent) {
      savePastQuestion(prompt);
      return;
    }
    if (dialog.action === 'add') {
      if (persist({ ...data, questions: [...data.questions, { id: crypto.randomUUID(), prompt }] }))
        setDialog(null);
      return;
    }
    const question = dialog.question;
    const questions = data.questions.map(item =>
      item.id === question.id ? { ...item, prompt } : item
    );
    const drafts = Object.fromEntries(
      Object.entries(data.drafts).map(([day, draft]) => {
        const answer = Object.hasOwn(draft, question.id) ? draft[question.id] : undefined;
        return [
          day,
          answer
            ? {
                ...draft,
                [question.id]: {
                  ...answer,
                  prompt: day === week ? prompt : (answer.prompt ?? question.prompt),
                },
              }
            : draft,
        ];
      })
    );
    if (persist({ ...data, questions, drafts })) setDialog(null);
  }

  function removeQuestion(question: ReviewQuestion) {
    if (!data) return;
    if (!isCurrent) {
      removePastQuestion(question);
      return;
    }
    const questions = data.questions.map(item =>
      item.id === question.id ? { ...item, archived: true } : item
    );
    if (persist({ ...data, questions })) {
      setDialog(null);
      queueMicrotask(() => addButton.current?.focus());
    }
  }

  function setAnswer(answer: ReviewAnswer, change: Partial<Pick<ReviewAnswer, 'note' | 'rating'>>) {
    if (!data) return;
    const { questionId, ...fields } = answer;
    // Filling a skipped week: keep every question shown, not only the one changed.
    const base = skipped ? shownDraft() : data.drafts[week];
    const draft = { ...base, [questionId]: { ...fields, ...change } };
    persist({ ...data, drafts: { ...data.drafts, [week]: draft } });
  }

  function completeReview() {
    if (!data || !answers.length) return;
    const activeIds = new Set(answers.map(answer => answer.questionId));
    const previous = saved?.answers.filter(answer => !activeIds.has(answer.questionId)) ?? [];
    const entry = { ...saved, week, at: date, answers: [...answers, ...previous] };
    const completed = [...data.completed.filter(review => review.week !== week), entry];
    if (persist({ ...data, completed }))
      setMessage(saved ? 'Weekly review updated.' : 'Weekly review saved.');
  }

  return (
    <section className="plan-page life-page review-page" aria-labelledby="review-heading">
      <header className="plan-header">
        <div>
          <p>Weekly review{range && ' · ' + range}</p>
          <h1 id="review-heading">Look back, then plan</h1>
        </div>
        {week && (
          <div className="plan-actions habit-week review-week">
            <button
              type="button"
              className="week-collapse"
              aria-label="Previous review week"
              onClick={() => {
                setMessage('');
                setSelection(addDays(week, -7));
              }}
            >
              ‹
            </button>
            <b>{range}</b>
            <button
              type="button"
              className="week-collapse"
              aria-label="Next review week"
              disabled={isCurrent}
              onClick={() => {
                setMessage('');
                const next = addDays(week, 7);
                setSelection(next >= currentWeek ? '' : next);
              }}
            >
              ›
            </button>
          </div>
        )}
      </header>
      <div className="life-stats review-stats" role="group" aria-label="Weekly performance">
        {[
          [
            'Discipline score',
            performance && performance.discipline + '%',
            'tasks, habits & training',
            'target',
          ],
          [
            'Tasks done',
            performance && activity?.plan && performance.done + '/' + performance.tasks,
            'this week',
            'check',
          ],
          [
            'Deep focus',
            performance && activity?.plan && focusDuration(performance.focus),
            'completed focus blocks',
            'zap',
          ],
          [
            'Workouts',
            performance && !activity?.errors.includes('Fitness') ? performance.workouts : null,
            performance && !activity?.errors.includes('Fitness')
              ? performance.volume.toLocaleString('en-MY') + ' kg lifted'
              : 'kg lifted',
            'dumbbell',
          ],
          ['Spent this week', activity?.finance && spent, 'from the ledger', 'book'],
        ].map(([title, value, detail, icon]) => (
          <div className="life-card life-stat" key={title}>
            <div>
              <span>{title}</span>
              <span aria-hidden="true">{reviewIcons[icon as string]}</span>
            </div>
            <strong>{value ?? '—'}</strong>
            <p>{detail}</p>
          </div>
        ))}
      </div>
      {activity?.errors.length ? (
        <p role="status">
          Some activity is unavailable from {activity.errors.join(', ')}. Weekly figures use the
          records that could be read.
        </p>
      ) : null}
      <section className="life-card review-questions" aria-labelledby="review-questions-heading">
        <div className="review-row">
          <div>
            <h2 id="review-questions-heading">Your review questions</h2>
            <p>
              Rate each question from 1 to 10. Your score is the average of the questions you rate.
            </p>
          </div>
          {data && (
            <button
              ref={addButton}
              type="button"
              className="plan-button"
              onClick={() => setDialog({ action: 'add' })}
            >
              <Plus size={14} aria-hidden="true" /> Add question
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {data && (
          <>
            {answers.length === 0 && (
              <p>
                {isCurrent
                  ? 'Add a question to start rating your week.'
                  : 'No questions for this week. Add one to fill this week in.'}
              </p>
            )}
            {answers.map(answer => {
              // On a past week the question is edited for that week only, with its wording there.
              const question = isCurrent
                ? data.questions.find(item => item.id === answer.questionId)
                : { id: answer.questionId, prompt: answer.prompt };
              return (
                <article className="review-question" key={week + ':' + answer.questionId}>
                  <div className="review-row">
                    <h3>{answer.prompt}</h3>
                    {question && (
                      <div className="review-actions">
                        <button
                          type="button"
                          className="plan-button compact"
                          aria-label={'Edit question: ' + answer.prompt}
                          onClick={() => setDialog({ action: 'edit', question })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="plan-button compact danger"
                          aria-label={'Remove question: ' + answer.prompt}
                          onClick={() => setDialog({ action: 'remove', question })}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                  <label className="review-rating">
                    Rating{' '}
                    <select
                      aria-label={'Rating for ' + answer.prompt}
                      value={answer.rating ?? ''}
                      onChange={event =>
                        setAnswer(answer, {
                          rating: event.target.value ? Number(event.target.value) : null,
                        })
                      }
                    >
                      <option value="">Unrated</option>
                      {Array.from({ length: 10 }, (_, index) => (
                        <option key={index + 1} value={index + 1}>
                          {index + 1}/10
                        </option>
                      ))}
                    </select>
                  </label>
                  <textarea
                    aria-label={'Note for ' + answer.prompt}
                    rows={2}
                    placeholder="Add a note (optional)"
                    defaultValue={answer.note}
                    onChange={event => setAnswer(answer, { note: event.target.value })}
                  />
                </article>
              );
            })}
            <div className="review-score">
              Your week rating <output aria-live="polite">{reflectionRating(answers)}</output>
            </div>
            {saved?.score !== undefined && !isCurrent && (
              <p>Recorded discipline score · {saved.score}%</p>
            )}
            {answers.length > 0 && (
              <div className="review-row review-footer">
                <p>
                  {saved
                    ? 'Review saved ' +
                      formatDay(saved.at, { day: 'numeric', month: 'short' }) +
                      '.'
                    : isCurrent
                      ? 'Answers save as you type.'
                      : 'You skipped this week. Answers save as you type.'}
                </p>
                <button
                  className="plan-button review-complete"
                  type="button"
                  onClick={completeReview}
                >
                  {saved ? 'Update review' : 'Complete review'}
                </button>
              </div>
            )}
            {message && <p role="status">{message}</p>}
          </>
        )}
      </section>
      {data && (
        <section className="life-card review-past" aria-labelledby="review-past-heading">
          <div className="review-row">
            <h2 id="review-past-heading">Past reviews</h2>
            {selection && (
              <button
                type="button"
                className="plan-button compact"
                onClick={() => {
                  setMessage('');
                  setSelection('');
                }}
              >
                Back to this week
              </button>
            )}
          </div>
          {pastWeeks.length === 0 ? (
            <p>
              Your past weekly reviews show here. A new week starts every Monday and the week before
              moves into this list.
            </p>
          ) : (
            <ul className="review-past-list">
              {pastWeeks.map(item => {
                const label =
                  'Week of ' + formatDay(item, { day: 'numeric', month: 'short', year: 'numeric' });
                const done = data.completed.some(entry => entry.week === item);
                const started = Object.hasOwn(data.drafts, item);
                return (
                  <li key={item}>
                    <span>
                      <strong>{label}</strong>
                      <small>
                        {done || started ? (
                          <>
                            {done ? 'Completed' : 'Draft'} · rating{' '}
                            {reflectionRating(answersForWeek(data, item, false))}
                          </>
                        ) : (
                          'Skipped · open it to fill it in'
                        )}
                      </small>
                    </span>
                    <button
                      type="button"
                      className="plan-button compact"
                      aria-pressed={selection === item}
                      aria-label={'Open review for ' + label}
                      onClick={() => {
                        setMessage('');
                        setSelection(item);
                        window.scrollTo({ top: 0 });
                      }}
                    >
                      {selection === item ? 'Showing' : 'Open'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {dialog && (
        <Modal
          title={
            dialog.action === 'add'
              ? 'Add question'
              : dialog.action === 'edit'
                ? 'Edit question'
                : 'Remove question'
          }
          close={() => {
            setDialog(null);
            clearQuestion();
          }}
        >
          {dialog.action === 'remove' ? (
            <>
              <p className="plan-dialog-message">
                {isCurrent
                  ? `Remove “${dialog.question.prompt}” from current and future reviews? Past answers will stay in your history.`
                  : `Remove “${dialog.question.prompt}” from the week of ${weekStart}? Its rating and note for that week are deleted. Other weeks keep it.`}
              </p>
              <footer>
                <button
                  className="plan-button"
                  type="button"
                  onClick={() => setDialog(null)}
                  data-initial-focus
                >
                  Cancel
                </button>
                <button
                  className="plan-button danger"
                  type="button"
                  onClick={() => removeQuestion(dialog.question)}
                >
                  Remove question
                </button>
              </footer>
            </>
          ) : (
            <form className="plan-form" noValidate onInput={clearQuestion} onSubmit={saveQuestion}>
              <div className="plan-dialog-fields">
                {!isCurrent && (
                  <p className="review-dialog-note">
                    Only the week of {weekStart} changes. This week and other weeks keep their
                    questions.
                  </p>
                )}
                <label>
                  Review question
                  <input
                    name="prompt"
                    defaultValue={dialog.action === 'edit' ? dialog.question.prompt : ''}
                    maxLength={200}
                    required
                    pattern={String.raw`.*\S.*`}
                    data-error="Enter a question"
                    data-initial-focus
                    {...fieldProps(questionError, 'prompt')}
                  />
                  <FieldMessage error={questionError} name="prompt" />
                </label>
              </div>
              <footer>
                <button
                  className="plan-button"
                  type="button"
                  onClick={() => {
                    setDialog(null);
                    clearQuestion();
                  }}
                >
                  Cancel
                </button>
                <button className="plan-button primary" type="submit">
                  Save question
                </button>
              </footer>
            </form>
          )}
          {error && (
            <p className="plan-dialog-message" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </section>
  );
}
