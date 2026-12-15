'use client';

import { useState, type FormEvent } from 'react';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import { importLegacyReview, readReviews, REVIEW_KEY, writeReviews } from '../_lib/reviews';

export default function ReviewImport() {
  const [result, setResult] = useState('');
  const { error, check, clear } = useFieldError();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setResult('');
    if (!check(form)) return;
    const raw = new FormData(form).get('export');
    if (typeof raw !== 'string') return;
    try {
      const snapshot = localStorage.getItem(REVIEW_KEY);
      const imported = importLegacyReview(raw, readReviews(snapshot));
      if (imported.added) writeReviews(imported.reviews, snapshot);
      setResult('Imported ' + imported.added + ' review records.');
      form.reset();
    } catch (failure) {
      (form.elements.namedItem('export') as HTMLTextAreaElement).setCustomValidity(
        failure instanceof Error ? failure.message : 'Review import failed.'
      );
      check(form);
    }
  }

  return (
    <details className="review-import">
      <summary>Import legacy weekly review</summary>
      <p>
        In the original planner, open Settings and choose Copy data as JSON. Paste the export below
        to copy your review questions and answers into this browser.
      </p>
      <form noValidate onInput={clear} onSubmit={submit}>
        <label>
          Legacy review planner JSON
          <textarea
            name="export"
            required
            rows={4}
            data-error="Paste the review planner JSON export"
            {...fieldProps(error, 'export')}
          />
          <FieldMessage error={error} name="export" />
        </label>
        <button className="plan-button" type="submit">
          Import review copy
        </button>
      </form>
      {result && <p role="status">{result}</p>}
    </details>
  );
}
