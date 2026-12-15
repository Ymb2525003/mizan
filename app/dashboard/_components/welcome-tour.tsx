'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, Check, Scale } from 'lucide-react';
import { useModal } from './planner-dialog';
import './welcome.css';

/** Milestone 011: the five welcome cards. Loaded only when they are shown (next/dynamic). */
const cards = [
  {
    eyebrow: 'Welcome',
    title: 'Make room for what matters.',
    body: 'Mizan is one calm place for your day, your habits and your money. Here is a 30-second look.',
  },
  {
    eyebrow: '1 · Plan',
    title: 'Plan your day in seconds.',
    body: 'Type a task like “Call bank @3pm 15m” and Mizan sets the time and length for you. Tasks can repeat every week too.',
  },
  {
    eyebrow: '2 · Habits',
    title: 'Build habits that stick.',
    body: 'Check in each day and watch your streak grow. Track the habits you want to stop, too.',
  },
  {
    eyebrow: '3 · Life areas',
    title: 'Your whole life, in balance.',
    body: 'Work, fitness, spirituality, screen time, expenses and debt, each with its own simple dashboard.',
  },
  {
    eyebrow: '4 · Everywhere',
    title: 'Same planner on every device.',
    body: 'Everything saves to your account. Sign in on your phone and pick up where you left off.',
  },
];
const SWIPE_PX = 50;

export default function WelcomeTour({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useModal(dialog);
  const [index, setIndex] = useState(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const last = index === cards.length - 1;
  const card = cards[index];
  const go = (step: number) =>
    setIndex(current => Math.min(cards.length - 1, Math.max(0, current + step)));
  const next = () => (last ? close() : go(1));

  const startSwipe = (event: PointerEvent) => {
    swipe.current = { x: event.clientX, y: event.clientY };
  };
  const endSwipe = (event: PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
    if (dx < 0 && !last) go(1);
    if (dx > 0) go(-1);
  };

  return (
    <dialog
      ref={dialog}
      className="welcome-dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      aria-describedby="welcome-body"
      onCancel={event => {
        event.preventDefault(); // Esc = Skip
        close();
      }}
      onKeyDown={event => {
        if (event.key === 'ArrowRight' && !last) go(1);
        else if (event.key === 'ArrowLeft') go(-1);
        else return;
        event.preventDefault();
      }}
      onPointerDown={startSwipe}
      onPointerUp={endSwipe}
      onPointerCancel={() => (swipe.current = null)}
    >
      <div className="welcome-top">
        <span className="welcome-brand">
          <span className="welcome-mark" aria-hidden="true">
            <Scale size={18} strokeWidth={2} />
          </span>
          Mizan
        </span>
        <div
          className="welcome-steps"
          role="img"
          aria-label={`Step ${index + 1} of ${cards.length}`}
        >
          {cards.map((item, step) => (
            <span key={item.eyebrow} className={step <= index ? 'on' : ''} />
          ))}
        </div>
        <button type="button" className="welcome-skip" onClick={close}>
          Skip
        </button>
      </div>
      <div className="welcome-art" data-card={index} key={'art' + index} aria-hidden="true">
        <CardArt index={index} />
      </div>
      <div className="welcome-text" key={'text' + index} aria-live="polite">
        <p className="welcome-eyebrow">{card.eyebrow}</p>
        <h2 id="welcome-title">{card.title}</h2>
        <p id="welcome-body">{card.body}</p>
      </div>
      <footer className="welcome-actions">
        <span className="welcome-tip">
          Tip: use the <kbd>←</kbd> <kbd>→</kbd> keys
        </span>
        <button
          type="button"
          className="welcome-back"
          aria-label="Back"
          disabled={index === 0}
          onClick={() => go(-1)}
        >
          <ArrowLeft size={20} aria-hidden="true" />
          <span>Back</span>
        </button>
        <button type="button" className="welcome-next" data-initial-focus onClick={next}>
          {last ? 'Let’s start' : 'Next'}
        </button>
      </footer>
    </dialog>
  );
}

/** The picture of each card. Decoration only: the numbers in it are examples, not the person's data. */
function CardArt({ index }: { index: number }) {
  if (index === 0)
    return (
      <>
        <span className="welcome-balance">
          <Scale strokeWidth={1.6} />
        </span>
        <span className="welcome-chip a">
          Today <small>3 tasks left</small>
        </span>
        <span className="welcome-chip b">
          <i /> Fajr <small>5:42 am</small>
        </span>
        <span className="welcome-chip c">
          Water <small>1.8 of 2.5 L</small>
        </span>
        <span className="welcome-chip d">
          Budget <small>On track</small>
        </span>
      </>
    );
  if (index === 1)
    return (
      <>
        <span className="welcome-input">
          Call bank <b>@3pm 15m #money</b>
          <i />
        </span>
        <span className="welcome-rows">
          <span className="done">
            <i>
              <Check size={14} strokeWidth={3} />
            </i>
            <b>07:00</b> <span>Morning run</span>
          </span>
          <span>
            <i />
            <b>10:00</b> <span>Team meeting</span>
          </span>
          <span className="new">
            <i />
            <b>15:00</b> <span>Call bank</span> <em>Money · 15m</em>
          </span>
        </span>
        <span className="welcome-tags">
          <span>@time</span>
          <span>15m length</span>
          <span>#area</span>
          <span>! focus</span>
        </span>
      </>
    );
  if (index === 2)
    return (
      <>
        <b className="welcome-habit">Read Quran · 20 min</b>
        <span className="welcome-days">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, n) => (
            <span key={n}>{day}</span>
          ))}
          {[1, 2, 3, 4, 5, 6, 7].map(day => (
            <i key={day} className={day <= 5 ? 'done' : ''} />
          ))}
        </span>
        <span className="welcome-streaks">
          <span>
            <b>5</b> day streak
          </span>
          <span>
            <b>12</b> days without sugar
          </span>
        </span>
      </>
    );
  if (index === 3)
    return (
      <>
        <span className="welcome-area">
          <b>Work &amp; projects</b>
          <small>3 milestones</small>
          <i>
            <em />
          </i>
        </span>
        <span className="welcome-area">
          <b>Fitness &amp; energy</b>
          <strong>4 / 5</strong>
          <small>workouts this week</small>
        </span>
        <span className="welcome-area">
          <b>Spirituality</b>
          <small>Prayers 4 of 5 · Quran p. 212</small>
        </span>
        <span className="welcome-area">
          <b>Expenses &amp; debt</b>
          <strong>62%</strong>
          <small>of income left</small>
        </span>
      </>
    );
  return (
    <>
      <span className="welcome-laptop">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="welcome-stand" />
      <span className="welcome-phone">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="welcome-saved">Saved to your account</span>
    </>
  );
}
