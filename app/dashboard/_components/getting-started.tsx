'use client';

import { Check } from 'lucide-react';
import { CHECKLIST_STEPS, type ChecklistStep, type WelcomeState } from '../_lib/welcome';
import './getting-started.css';

const labels: Record<ChecklistStep, string> = {
  task: 'Add your first task',
  habit: 'Check in a habit',
  expense: 'Log an expense',
  repeat: 'Make a task repeat',
  dark: 'Try dark mode',
};

/**
 * Milestone 011: the getting-started checklist on Today. Steps tick themselves when the planner
 * data shows them done (dashboard-shell.tsx); "Show me" opens the place where each one is done.
 */
export default function GettingStarted({
  state,
  show,
  hide,
  close,
  replay,
}: {
  state: WelcomeState;
  show: (step: ChecklistStep) => void;
  hide: () => void;
  close: () => void;
  replay: () => void;
}) {
  const done = state.list?.done ?? {};
  const count = CHECKLIST_STEPS.filter(step => done[step]).length;
  if (count === CHECKLIST_STEPS.length)
    return (
      <section className="getting-started-done" aria-labelledby="getting-started-done-title">
        <span className="getting-started-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <p className="getting-started-eyebrow">5 of 5 done</p>
        <h2 id="getting-started-done-title">You’re all set!</h2>
        <p>You’ve tried the main parts of Mizan. Your planner is ready.</p>
        <div>
          <button type="button" className="getting-started-close" onClick={close}>
            Close
          </button>
          <button type="button" className="getting-started-replay" onClick={replay}>
            Replay welcome
          </button>
        </div>
      </section>
    );
  const percent = Math.round((count / CHECKLIST_STEPS.length) * 100);
  return (
    <section className="getting-started" aria-labelledby="getting-started-title">
      <header>
        <h2 id="getting-started-title">Get started with Mizan</h2>
        <span className="getting-started-count">
          {count} of {CHECKLIST_STEPS.length} done
        </span>
        <i
          className="getting-started-bar"
          role="progressbar"
          aria-label="Getting started progress"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <em style={{ width: percent + '%' }} />
        </i>
        <button type="button" className="getting-started-hide" onClick={hide}>
          Hide
        </button>
      </header>
      <ul>
        {CHECKLIST_STEPS.map(step => (
          <li key={step} className={done[step] ? 'done' : undefined}>
            <span className="getting-started-box" aria-hidden="true">
              {done[step] && <Check size={15} strokeWidth={3} />}
            </span>
            <strong>
              {labels[step]}
              {done[step] && <span className="sr-only"> (done)</span>}
            </strong>
            {done[step] ? (
              <span className="getting-started-state" aria-hidden="true">
                Done
              </span>
            ) : (
              <button
                type="button"
                className="getting-started-show"
                aria-label={`Show me: ${labels[step]}`}
                onClick={() => show(step)}
              >
                Show me <span aria-hidden="true">→</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shown once right after Hide, so the person knows where the checklist went. */
export function ChecklistHidden({ replay }: { replay: () => void }) {
  return (
    <p className="getting-started-hidden" role="status">
      Checklist hidden. You can bring it back or{' '}
      <button type="button" onClick={replay}>
        replay the welcome
      </button>{' '}
      any time in Settings.
    </p>
  );
}
