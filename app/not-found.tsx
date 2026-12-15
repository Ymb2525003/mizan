import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found · Mizan' };

/** Unknown addresses get a Mizan page with a way back, instead of Next's plain 404. */
export default function NotFound() {
  return (
    <main className="page-error">
      <div className="page-error-card">
        <p className="page-error-kicker">Mizan · 404</p>
        <h1>This page doesn&rsquo;t exist.</h1>
        <p>The link may be old or mistyped. Your plans are where you left them.</p>
        <div className="page-error-actions">
          <Link className="page-error-retry" href="/">
            Open Mizan
          </Link>
        </div>
      </div>
    </main>
  );
}
