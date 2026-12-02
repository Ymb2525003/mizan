'use client';

import { useState, type FormEvent } from 'react';
import { importLegacyReview, readReviews, REVIEW_KEY, writeReviews } from '../_lib/reviews';

export default function ReviewImport() {
  const [result, setResult] = useState<{ message: string; error?: boolean }>();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const raw = new FormData(form).get('export');
    if (typeof raw !== 'string') return;
    try {
      const snapshot = localStorage.getItem(REVIEW_KEY);
      const imported = importLegacyReview(raw, readReviews(snapshot));
      if (imported.added) writeReviews(imported.reviews, snapshot);
      setResult({ message: 'Imported ' + imported.added + ' review records.' });
      form.reset();
    } catch (error) {
      setResult({ error: true, message: error instanceof Error ? error.message : 'Review import failed.' });
    }
  }

  return <details className="review-import">
    <summary>Import legacy weekly review</summary>
    <p>In the original planner, open Settings and choose Copy data as JSON. Paste the export below to copy your review questions and answers into this browser.</p>
    <form onSubmit={submit}>
      <label>Legacy review planner JSON<textarea name="export" required rows={4} /></label>
      <button className="plan-button" type="submit">Import review copy</button>
    </form>
    {result && <p role={result.error ? 'alert' : 'status'}>{result.message}</p>}
  </details>;
}
