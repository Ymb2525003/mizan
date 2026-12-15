'use client';

import { X } from 'lucide-react';
import './welcome-bar.css';

/** Milestone 011: shown on Today to accounts that had data before the welcome cards existed. */
export default function WelcomeBar({ show, dismiss }: { show: () => void; dismiss: () => void }) {
  return (
    <section className="welcome-bar" aria-label="New in Mizan">
      <span className="welcome-bar-tag">New</span>
      <p>Take a 30-second tour of what Mizan can do.</p>
      <button type="button" className="welcome-bar-show" onClick={show}>
        Show me
      </button>
      <button type="button" className="welcome-bar-close" aria-label="Dismiss" onClick={dismiss}>
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
}
