'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import PlannerDialog from './planner-dialog';

export default function LegacyFinanceDialog<T>({ title, close, review, describe, save, writeError, imported, children }: {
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
  const [parseError, setParseError] = useState('');
  const importButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (preview !== undefined) importButton.current?.focus(); }, [preview]);

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setParseError('');
    try {
      setPreview(review(raw));
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'The financial records could not be validated.');
    }
  }

  return <PlannerDialog title={title} close={close}>
    {imported ? <>
      <div className="finance-dialog-body"><p>A legacy export has already been imported into this section.</p></div>
      <footer><button type="button" className="plan-button" onClick={close}>Close</button></footer>
    </> : <form onSubmit={check}>
      <div className="finance-dialog-body">
        {preview === undefined ? <>
          <p>In the original Mizan, open Settings and choose <strong>Copy data as JSON</strong>. Paste the export below to review the financial records.</p>
          {children}
          <label>Original Mizan JSON<textarea rows={5} required maxLength={8_000_000} value={raw} onChange={event => setRaw(event.target.value)} data-initial-focus /></label>
        </> : describe(preview)}
        {(parseError || writeError) && <p className="finance-feedback" role="alert">{parseError || writeError}</p>}
      </div>
      <footer>
        <button type="button" className="plan-button" onClick={close}>Cancel</button>
        {preview === undefined ? <button type="submit" className="plan-button primary">Review import</button>
          : <button type="button" className="plan-button primary" ref={importButton} onClick={() => save(preview)}>Import records</button>}
      </footer>
    </form>}
  </PlannerDialog>;
}
