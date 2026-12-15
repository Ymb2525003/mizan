'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';

export default function LegacyFinanceDialog<T>({
  title,
  close,
  review,
  describe,
  save,
  writeError,
  imported,
  children,
}: {
  title: string;
  close: () => void;
  review: (raw: string) => T;
  describe: (preview: T) => ReactNode;
  save: (preview: T) => void;
  writeError: string;
  imported: boolean;
  children?: ReactNode;
}) {
  const [raw, setRaw] = useState('');
  const [preview, setPreview] = useState<T>();
  const { error: fieldError, check: checkField, clear } = useFieldError();
  const importButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (preview !== undefined) importButton.current?.focus();
  }, [preview]);

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!checkField(form)) return;
    try {
      setPreview(review(raw));
    } catch (error) {
      (form.elements.namedItem('json') as HTMLTextAreaElement).setCustomValidity(
        error instanceof Error ? error.message : 'The financial records could not be validated.'
      );
      checkField(form);
    }
  }

  return (
    <PlannerDialog title={title} close={close}>
      {imported ? (
        <>
          <div className="finance-dialog-body">
            <p>A legacy export has already been imported into this section.</p>
          </div>
          <footer>
            <button type="button" className="plan-button" onClick={close}>
              Close
            </button>
          </footer>
        </>
      ) : (
        <form noValidate onInput={clear} onSubmit={check}>
          <div className="finance-dialog-body">
            {preview === undefined ? (
              <>
                <p>
                  In the original Mizan, open Settings and choose <strong>Copy data as JSON</strong>
                  . Paste the export below to review the financial records.
                </p>
                {children}
                <label>
                  Original Mizan JSON
                  <textarea
                    name="json"
                    rows={5}
                    required
                    maxLength={8_000_000}
                    value={raw}
                    onChange={event => setRaw(event.target.value)}
                    data-error="Paste the Mizan JSON export"
                    data-initial-focus
                    {...fieldProps(fieldError, 'json')}
                  />
                  <FieldMessage error={fieldError} name="json" />
                </label>
              </>
            ) : (
              describe(preview)
            )}
            {writeError && (
              <p className="finance-feedback" role="alert">
                {writeError}
              </p>
            )}
          </div>
          <footer>
            <button type="button" className="plan-button" onClick={close}>
              Cancel
            </button>
            {preview === undefined ? (
              <button type="submit" className="plan-button primary">
                Review import
              </button>
            ) : (
              <button
                type="button"
                className="plan-button primary"
                ref={importButton}
                onClick={() => save(preview)}
              >
                Import records
              </button>
            )}
          </footer>
        </form>
      )}
    </PlannerDialog>
  );
}
