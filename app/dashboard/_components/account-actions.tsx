'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authClient } from '../../_lib/auth-client';
import { forgetAccount, SYNC_BACKUP_KEY } from '../_lib/sync';
import PlannerDialog from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';

type Dialog = 'password' | 'delete' | null;

/** Plain messages for Better Auth answers. */
function explain(error: { code?: string; status?: number }) {
  if (error.status === 429) return 'Too many attempts. Wait a minute, then try again.';
  if (error.code === 'INVALID_PASSWORD') return 'That password is not correct.';
  if (error.code === 'PASSWORD_TOO_SHORT') return 'The new password must be at least 8 characters.';
  return 'That did not work. Check your connection and try again.';
}

/** Settings → Account: change password and delete account (GAP-002). */
export default function AccountActions() {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');
  const fields = useFieldError();
  const router = useRouter();
  const open = (next: Dialog) => {
    setDialog(next);
    setProblem('');
    setDone('');
    fields.clear();
  };
  const close = () => {
    if (!busy) setDialog(null);
  };

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy || !fields.check(form)) return;
    const data = new FormData(form);
    setBusy(true);
    setProblem('');
    try {
      const { error } = await authClient.changePassword({
        currentPassword: String(data.get('current')),
        newPassword: String(data.get('next')),
        revokeOtherSessions: true,
      });
      if (error) {
        setProblem(explain(error));
        (
          form.elements.namedItem(
            error.code === 'PASSWORD_TOO_SHORT' ? 'next' : 'current'
          ) as HTMLInputElement | null
        )?.focus();
        return;
      }
      setDialog(null);
      setDone('Password changed. Other devices were signed out.');
    } catch {
      setProblem(explain({}));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy || !fields.check(form)) return;
    setBusy(true);
    setProblem('');
    try {
      const { error } = await authClient.deleteUser({
        password: String(new FormData(form).get('password')),
      });
      if (error) {
        setProblem(explain(error));
        (form.elements.namedItem('password') as HTMLInputElement | null)?.focus();
        setBusy(false);
        return;
      }
      // The account and its planner data are gone; remove this browser's copy too.
      forgetAccount();
      localStorage.removeItem(SYNC_BACKUP_KEY);
      router.replace('/');
      router.refresh();
    } catch {
      setProblem(explain({}));
      setBusy(false);
    }
  }

  const alert = problem && (
    <p className="field-error" role="alert">
      {problem}
    </p>
  );
  const cancel = (
    <button className="plan-button" type="button" disabled={busy} onClick={close}>
      Cancel
    </button>
  );
  return (
    <>
      <div className="reflect-settings-actions">
        <button className="plan-button" type="button" onClick={() => open('password')}>
          Change password
        </button>
        <button className="plan-button danger" type="button" onClick={() => open('delete')}>
          Delete account
        </button>
      </div>
      {done && <p role="status">{done}</p>}
      {dialog === 'password' && (
        <PlannerDialog title="Change password" close={close}>
          <form noValidate onInput={fields.clear} onSubmit={changePassword} aria-busy={busy}>
            <div className="plan-form">
              <label>
                Current password
                <input
                  name="current"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  required
                  data-initial-focus
                  {...fieldProps(fields.error, 'current')}
                />
                <FieldMessage error={fields.error} name="current" />
              </label>
              <label>
                New password
                <input
                  name="next"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  data-error="Use 8 or more characters for the new password"
                  {...fieldProps(fields.error, 'next')}
                />
                <FieldMessage error={fields.error} name="next" />
              </label>
              <p>
                Use 8 or more characters. Other devices signed in to this account will be signed
                out.
              </p>
              {alert}
            </div>
            <footer>
              {cancel}
              <button className="plan-button primary" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Change password'}
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
      {dialog === 'delete' && (
        <PlannerDialog title="Delete your account?" close={close}>
          <form noValidate onInput={fields.clear} onSubmit={deleteAccount} aria-busy={busy}>
            <div className="plan-form">
              <p>
                This deletes your account and everything saved in it, on every device. It cannot be
                undone. Download a backup first if you want to keep a copy.
              </p>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  required
                  data-error="Enter your password to delete your account"
                  data-initial-focus
                  {...fieldProps(fields.error, 'password')}
                />
                <FieldMessage error={fields.error} name="password" />
              </label>
              {alert}
            </div>
            <footer>
              {cancel}
              <button className="plan-button danger" type="submit" disabled={busy}>
                {busy ? 'Deleting…' : 'Delete account'}
              </button>
            </footer>
          </form>
        </PlannerDialog>
      )}
    </>
  );
}
