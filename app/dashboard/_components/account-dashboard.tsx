'use client';

import { useState } from 'react';

export default function AccountDashboard({ name }: { name?: string | null }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function endSession() {
    setPending(true);
    setFailed(false);
    try {
      const { signOut } = await import('next-auth/react');
      await signOut({ callbackUrl: '/' });
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return <main className="sign-in-shell" data-theme="light">
    <section className="sign-in-panel" aria-labelledby="account-title">
      <div className="sign-in-form-wrap">
        <h1 id="account-title">Your Mizan account</h1>
        <p>{name ? `Signed in as ${name}.` : 'Signed in with Google.'}</p>
        <p className="sign-in-intro">Your account is ready. Account-based planner storage is still in development.</p>
        <button className="sign-in-submit" disabled={pending} onClick={endSession} type="button">
          {pending ? 'Signing out…' : 'Sign out'}
        </button>
        {failed && <p className="field-error" role="alert">Sign-out could not be completed. Try again.</p>}
      </div>
    </section>
  </main>;
}
