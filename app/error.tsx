'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/**
 * Shown instead of Next's bare "This page couldn't load" when a page fails on the server,
 * for example when the database cannot be reached for a moment (BUG-037). Planner data
 * already saved is not affected; unsent changes stay in the browser and are sent later.
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : '';
  return (
    <main className="page-error">
      <div className="page-error-card" role="alert">
        <p className="page-error-kicker">Mizan</p>
        <h1>We couldn&rsquo;t load this page.</h1>
        <p>This is usually a short connection problem. Your saved plans are safe.</p>
        <div className="page-error-actions">
          <button type="button" className="page-error-retry" onClick={() => retry()}>
            Try again
          </button>
          <Link href="/">Go to sign-in</Link>
        </div>
        {digest && <p className="page-error-code">Error code {digest}</p>}
      </div>
    </main>
  );
}
