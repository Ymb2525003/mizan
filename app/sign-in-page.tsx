'use client';

import './sign-in-scene.css';
import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { THEME_KEY } from './dashboard/_lib/settings';

/** The sign-in page uses the theme saved in Settings (light until the user picks dark), not the device setting. */
const onStorage = (change: () => void) => { window.addEventListener('storage', change); return () => window.removeEventListener('storage', change); };
const savedTheme = () => { try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } };
import { useRouter } from 'next/navigation';
import { authClient } from './_lib/auth-client';
import { Scale } from 'lucide-react';

type FormErrors = { name?: string; email?: string; password?: string };
type Mode = 'sign-in' | 'sign-up';
const MIN_PASSWORD = 8;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Turns server answers into short, plain messages. */
function explain(error: { code?: string; message?: string; status?: number }, mode: Mode) {
  if (error.status === 429) return 'Too many attempts. Wait a minute, then try again.';
  if (error.code === 'INVALID_EMAIL_OR_PASSWORD') return 'Email or password is incorrect.';
  if (error.code?.startsWith('USER_ALREADY_EXISTS')) return 'An account with this email already exists. Sign in instead.';
  if (error.code === 'PASSWORD_TOO_SHORT') return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (error.code === 'INVALID_EMAIL') return 'Enter a valid email address.';
  return (mode === 'sign-in' ? 'Sign-in' : 'Account creation') + ' failed. Check your connection and try again.';
}
/** The 3D balance (mizan): sways on its own; the whole scale leans toward the pointer. */
function BalanceScene() {
  const pan = (side: 'left' | 'right', weights: string[]) => <div className={'scale-arm ' + side}><span className="scale-string" /><div className="scale-pan">{weights.map((kind, index) => <b className={'scale-weight ' + kind} key={index} />)}</div></div>;
  const chips: [string, string, string][] = [['one', 'Today', '3 tasks left'], ['two', 'Fajr', '5:42 am'], ['three', 'Water', '1.8 of 2.5 L'], ['four', 'Budget', 'On track']];
  return <div className="scale-stage" aria-hidden="true">{chips.map(([place, title, detail]) => <span className={'scale-chip ' + place} key={place}><i /><b>{title}</b>{detail}</span>)}<div className="scale-tilt"><div className="scale-3d">
    <div className="scale-base"><i /><i /><i /></div>
    <div className="scale-post" />
    <div className="scale-beam">{pan('left', ['cube', 'cube small'])}{pan('right', ['orb'])}<span className="scale-pivot" /></div>
  </div></div></div>;
}
function BalanceMark() { return <span className="balance-mark" aria-hidden="true"><Scale size={18} aria-hidden="true" /></span>; }

export default function SignInPage() {
  const [errors, setErrors] = useState<FormErrors>({});
  const story = useRef<HTMLElement>(null);
  const theme = useSyncExternalStore(onStorage, savedTheme, () => 'light');
  useEffect(() => {
    const element = story.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0;
    const tick = () => {
      x += (targetX - x) * .08; y += (targetY - y) * .08;
      element.style.setProperty('--ry', (x * 18).toFixed(2) + 'deg');
      element.style.setProperty('--rx', (y * -12).toFixed(2) + 'deg');
      frame = Math.abs(targetX - x) + Math.abs(targetY - y) > .001 ? requestAnimationFrame(tick) : 0;
    };
    const aim = (nextX: number, nextY: number) => { targetX = nextX; targetY = nextY; if (!frame) frame = requestAnimationFrame(tick); };
    const move = (event: PointerEvent) => { const box = element.getBoundingClientRect(); aim((event.clientX - box.left) / box.width - .5, (event.clientY - box.top) / box.height - .5); };
    const leave = () => aim(0, 0);
    element.addEventListener('pointermove', move); element.addEventListener('pointerleave', leave);
    return () => { element.removeEventListener('pointermove', move); element.removeEventListener('pointerleave', leave); cancelAnimationFrame(frame); };
  }, []);
  const [mode, setMode] = useState<Mode>('sign-in');
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [formError, setFormError] = useState(''); const [showPassword, setShowPassword] = useState(false); const [resetNote, setResetNote] = useState(false);
  const signUp = mode === 'sign-up'; const router = useRouter();
  function switchMode(next: Mode) { setMode(next); setErrors({}); setFormError(''); setResetNote(false); }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget); const name = String(form.get('name') ?? '').trim(); const email = String(form.get('email') ?? '').trim(); const password = String(form.get('password') ?? ''); const nextErrors: FormErrors = {};
    if (signUp && !name) nextErrors.name = 'Name is required.';
    if (!email) nextErrors.email = 'Email address is required.'; else if (!emailPattern.test(email)) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Password is required.'; else if (signUp && password.length < MIN_PASSWORD) nextErrors.password = `Password must be at least ${MIN_PASSWORD} characters.`;
    setErrors(nextErrors); setFormError('');
    if (Object.keys(nextErrors).length) return;
    setBusy(true);
    try {
      const { error } = signUp ? await authClient.signUp.email({ name, email, password }) : await authClient.signIn.email({ email, password, rememberMe: form.get('remember') === 'on' });
      if (error) { setFormError(explain(error, mode)); setBusy(false); return; }
      setDone(true);
      router.replace('/dashboard');
    } catch {
      setFormError(explain({}, mode)); setBusy(false);
    }
  }
  return <main className="sign-in-shell" data-theme={theme}><title>Mizan</title>
    <section className="sign-in-story" ref={story} aria-labelledby="mizan-title"><div className="story-brand"><BalanceMark /><strong>Mizan</strong></div><BalanceScene /><div className="story-copy"><p>A quieter way to run a full life</p><h1 id="mizan-title">Make room<br />for what<br /><em>matters.</em></h1><span className="story-index">LIFE, IN ORDER</span></div></section>
    <section className="sign-in-panel" aria-label={signUp ? 'Create your Mizan account' : 'Sign in to Mizan'}><div className="sign-in-form-wrap"><div className="sign-in-kicker"><span>Your planning space</span><b>{signUp ? '02' : '01'}</b></div>{signUp ? <h2>Make your<br />Mizan account.</h2> : <h2>Pick up where your<br />day left off.</h2>}<p className="sign-in-intro">{signUp ? 'One account keeps your plans, habits, and money in one place.' : 'Sign in to see your plans, habits, and the room you have made for them.'}</p>
      <form method="post" noValidate onSubmit={handleSubmit} aria-busy={busy} aria-describedby="data-notice">
        {signUp && <><label htmlFor="name">Name</label><input aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} id="name" name="name" type="text" placeholder="Your name" autoComplete="name" maxLength={80} />{errors.name && <p className="field-error" id="name-error" role="alert">{errors.name}</p>}</>}
        <label htmlFor="email">Email address</label><input aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" spellCheck={false} maxLength={254} />{errors.email && <p className="field-error" id="email-error" role="alert">{errors.email}</p>}
        <label htmlFor="password">Password</label><div className="password-wrap"><input aria-invalid={Boolean(errors.password)} aria-describedby={[errors.password ? 'password-error' : '', signUp ? 'password-hint' : ''].filter(Boolean).join(' ') || undefined} id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder={signUp ? 'At least 8 characters' : 'Enter your password'} autoComplete={signUp ? 'new-password' : 'current-password'} maxLength={128} /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(x => !x)}>{showPassword ? 'Hide' : 'Show'}</button></div>{signUp && <p className="password-hint" id="password-hint">Use 8 or more characters.</p>}{errors.password && <p className="field-error" id="password-error" role="alert">{errors.password}</p>}
        {!signUp && <div className="sign-in-options"><label className="remember"><input type="checkbox" name="remember" defaultChecked />Remember me</label><button className="text-button" type="button" onClick={() => setResetNote(true)}>Forgot password?</button></div>}
        {formError && <p className="field-error form-error" role="alert">{formError}</p>}
        <button className="sign-in-submit" type="submit" disabled={busy}>{busy ? (signUp ? 'Creating account…' : 'Signing in…') : (signUp ? 'Create account' : 'Sign in')}</button>
      </form>
      {resetNote && <p className="migration-notice" role="status">Password reset is not available yet, so a forgotten password cannot be recovered. Keep your password somewhere safe.</p>}{done && <p className="success" role="status">Signed in. Opening your planner…</p>}
      <p className="auth-switch">{signUp ? 'Already have an account? ' : 'New to Mizan? '}<button className="text-button" type="button" onClick={() => switchMode(signUp ? 'sign-in' : 'sign-up')}>{signUp ? 'Sign in' : 'Create an account'}</button></p>
      <p className="migration-notice" id="data-notice">Your planner is saved to your account, so it is the same on every device where you sign in.</p>
    </div></section>
  </main>;
}
