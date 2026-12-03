'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Scale } from 'lucide-react';

type FormErrors = { email?: string; password?: string };
function BalanceMark() { return <span className="balance-mark" aria-hidden="true"><Scale size={18} aria-hidden="true" /></span>; }

export default function Home() {
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false); const [showPassword, setShowPassword] = useState(false); const [resetNote, setResetNote] = useState(false); const router = useRouter();
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const email = String(form.get('email') ?? '').trim(); const password = String(form.get('password') ?? ''); const nextErrors: FormErrors = {};
    if (!email) nextErrors.email = 'Email address is required.'; if (!password) nextErrors.password = 'Password is required.'; setErrors(nextErrors); setSubmitted(Object.keys(nextErrors).length === 0);
    if (Object.keys(nextErrors).length === 0) window.setTimeout(() => router.push('/dashboard'), 350);
  }
  return <main className="sign-in-shell"><title>Mizan</title>
    <section className="sign-in-story" aria-labelledby="mizan-title"><div className="story-brand"><BalanceMark /><strong>Mizan</strong></div><div className="paper paper-one" aria-hidden="true" /><div className="paper paper-two" aria-hidden="true" /><div className="story-copy"><p>A quieter way to run a full life</p><h1 id="mizan-title">Make room<br />for what<br /><em>matters.</em></h1><span className="story-index">LIFE, IN ORDER</span></div></section>
    <section className="sign-in-panel" aria-label="Sign in to Mizan"><div className="sign-in-form-wrap"><div className="sign-in-kicker"><span>Your planning space</span><b>01</b></div><h2>Pick up where your<br />day left off.</h2><p className="sign-in-intro">Sign in to see your plans, habits, and the room you have made for them.</p>
      <form method="post" noValidate onSubmit={handleSubmit} aria-describedby="migration-notice"><label htmlFor="email">Email address</label><input aria-describedby={errors.email ? 'email-error' : undefined} id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" spellCheck={false} />{errors.email && <p className="field-error" id="email-error" role="alert">{errors.email}</p>}<label htmlFor="password">Password</label><div className="password-wrap"><input aria-describedby={errors.password ? 'password-error' : undefined} id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password" /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(x => !x)}>{showPassword ? 'Hide' : 'Show'}</button></div>{errors.password && <p className="field-error" id="password-error" role="alert">{errors.password}</p>}<div className="sign-in-options"><label className="remember"><input type="checkbox" defaultChecked />Remember me</label><button className="text-button" type="button" onClick={() => setResetNote(true)}>Forgot password?</button></div><button className="sign-in-submit" type="submit">Sign in</button><div className="auth-divider">or</div><button className="google-button" type="button" disabled title="Google sign-in is not connected in this demo">G <span>Continue with Google</span></button></form>
      {resetNote && <p className="migration-notice" role="status">Password reset is not available in this demo. Any valid email and password opens the preview.</p>}{submitted && <p className="success" role="status">Demo sign-in accepted; opening the local planner preview.</p>}<p className="migration-notice" id="migration-notice">Demo mode: any valid email and password opens this local preview. No real authentication or Google sign-in is connected.</p><Link className="preview-link" href="/dashboard">Open planner preview <span aria-hidden="true"><ArrowRight size={16} aria-hidden="true" /></span></Link>
    </div></section>
  </main>;
}
