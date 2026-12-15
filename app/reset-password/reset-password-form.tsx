'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { authClient } from '../_lib/auth-client';
import { AuthFrame } from '../sign-in-page';

const MIN_PASSWORD = 8;
const expired =
  'This link has expired or was already used. Go back to sign in and choose “Forgot password?” to get a new one.';

/** Choose a new password with the one-time token from the reset email. An empty token means the link is not usable. */
export default function ResetPasswordForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState(token ? '' : expired);
  const [changed, setChanged] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const newPassword = String(new FormData(event.currentTarget).get('password') ?? '');
    const problem = !newPassword
      ? 'New password is required.'
      : newPassword.length < MIN_PASSWORD
        ? `Password must be at least ${MIN_PASSWORD} characters.`
        : '';
    setFieldError(problem);
    setFormError('');
    if (problem) {
      document.getElementById('password')?.focus();
      return;
    }
    setBusy(true);
    try {
      const { error } = await authClient.resetPassword({ newPassword, token });
      if (!error) {
        setChanged(true);
        return;
      }
      if (error.status === 429) setFormError('Too many attempts. Wait a minute, then try again.');
      else if (error.code === 'PASSWORD_TOO_SHORT')
        setFieldError(`Password must be at least ${MIN_PASSWORD} characters.`);
      else if (error.code === 'INVALID_TOKEN' || error.code === 'USER_NOT_FOUND')
        setFormError(expired);
      else setFormError('The password could not be changed. Check your connection and try again.');
    } catch {
      setFormError('The password could not be changed. Check your connection and try again.');
    }
    setBusy(false);
  }

  return (
    <AuthFrame label="Choose a new Mizan password">
      <div className="sign-in-kicker">
        <span>Your planning space</span>
        <b>03</b>
      </div>
      <h2>
        Choose a new
        <br />
        password.
      </h2>
      {changed ? (
        <>
          <p className="success" role="status">
            Your password is changed. For your safety, Mizan signed you out on every device.
          </p>
          <p className="auth-switch">
            <Link className="text-button" href="/">
              Sign in with your new password
            </Link>
          </p>
        </>
      ) : (
        <>
          <p className="sign-in-intro">
            Pick a password you have not used for Mizan before. After this, sign in with the new one
            on every device.
          </p>
          {token && (
            <form method="post" noValidate onSubmit={handleSubmit} aria-busy={busy}>
              <label htmlFor="password">New password</label>
              <div className="password-wrap">
                <input
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={['password-hint', fieldError ? 'password-error' : '']
                    .filter(Boolean)
                    .join(' ')}
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  maxLength={128}
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(x => !x)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <p className="password-hint" id="password-hint">
                Use 8 or more characters.
              </p>
              {fieldError && (
                <p className="field-error" id="password-error" role="alert">
                  {fieldError}
                </p>
              )}
              <button className="sign-in-submit" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save new password'}
              </button>
            </form>
          )}
          {formError && (
            <p className="field-error form-error" role="alert">
              {formError}
            </p>
          )}
          <p className="auth-switch">
            <Link className="text-button" href="/">
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </AuthFrame>
  );
}
