'use client';

import Link from 'next/link';
import './sign-in-scene.css';
import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { THEME_KEY } from './dashboard/_lib/settings';

/** The sign-in page uses the theme saved in Settings (light until the user picks dark), not the device setting. */
const onStorage = (change: () => void) => { window.addEventListener('storage', change); return () => window.removeEventListener('storage', change); };
const savedTheme = () => { try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } };
import { useRouter } from 'next/navigation';
import { ArrowRight, Scale } from 'lucide-react';

type FormErrors = { email?: string; password?: string };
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

export default function SignInScreen({ mode, failed }: {
  mode: 'preview' | 'google' | 'unavailable';
  failed: boolean;
}) {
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
  const [submitted, setSubmitted] = useState(false); const [showPassword, setShowPassword] = useState(false); const [resetNote, setResetNote] = useState(false); const router = useRouter();
  const [pending, setPending] = useState(false);
  const [signInFailed, setSignInFailed] = useState(failed);

  async function startGoogleSignIn() {
    setPending(true);
    setSignInFailed(false);
    try {
      const { signIn } = await import('next-auth/react');
      await signIn('google', { callbackUrl: '/dashboard' });
    } catch {
      setSignInFailed(true);
      setPending(false);
    }
  }
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const email = String(form.get('email') ?? '').trim(); const password = String(form.get('password') ?? ''); const nextErrors: FormErrors = {};
    if (!email) nextErrors.email = 'Email address is required.'; if (!password) nextErrors.password = 'Password is required.'; setErrors(nextErrors); setSubmitted(Object.keys(nextErrors).length === 0);
    if (Object.keys(nextErrors).length === 0) window.setTimeout(() => router.push('/dashboard'), 350);
  }
  return <main className="sign-in-shell" data-theme={theme}><title>Mizan</title>
    <section className="sign-in-story" ref={story} aria-labelledby="mizan-title"><div className="story-brand"><BalanceMark /><strong>Mizan</strong></div><BalanceScene /><div className="story-copy"><p>A quieter way to run a full life</p><h1 id="mizan-title">Make room<br />for what<br /><em>matters.</em></h1><span className="story-index">LIFE, IN ORDER</span></div></section>
    <section className="sign-in-panel" aria-label="Sign in to Mizan"><div className="sign-in-form-wrap"><div className="sign-in-kicker"><span>Your planning space</span><b>01</b></div><h2>Pick up where your<br />day left off.</h2>
      {mode === 'preview' ? <>
      <p className="sign-in-intro">Sign in to see your plans, habits, and the room you have made for them.</p>
      <form method="post" noValidate onSubmit={handleSubmit} aria-describedby="migration-notice"><label htmlFor="email">Email address</label><input aria-describedby={errors.email ? 'email-error' : undefined} id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" spellCheck={false} />{errors.email && <p className="field-error" id="email-error" role="alert">{errors.email}</p>}<label htmlFor="password">Password</label><div className="password-wrap"><input aria-describedby={errors.password ? 'password-error' : undefined} id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password" /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(x => !x)}>{showPassword ? 'Hide' : 'Show'}</button></div>{errors.password && <p className="field-error" id="password-error" role="alert">{errors.password}</p>}<div className="sign-in-options"><label className="remember"><input type="checkbox" defaultChecked />Remember me</label><button className="text-button" type="button" onClick={() => setResetNote(true)}>Forgot password?</button></div><button className="sign-in-submit" type="submit">Sign in</button><div className="auth-divider">or</div><button className="google-button" type="button" disabled title="Google sign-in is not connected in this demo">G <span>Continue with Google</span></button></form>
      {resetNote && <p className="migration-notice" role="status">Password reset is not available in this demo. Any valid email and password opens the preview.</p>}{submitted && <p className="success" role="status">Demo sign-in accepted; opening the local planner preview.</p>}<p className="migration-notice" id="migration-notice">Demo mode: any valid email and password opens this local preview. No real authentication or Google sign-in is connected.</p><Link className="preview-link" href="/dashboard">Open planner preview <span aria-hidden="true"><ArrowRight size={16} aria-hidden="true" /></span></Link>
      </> : mode === 'google' ? <>
        <button className="sign-in-submit" disabled={pending} onClick={startGoogleSignIn} type="button">
          {pending ? 'Opening Google…' : 'Continue with Google'}
        </button>
        {signInFailed && <p className="field-error" role="alert">Google sign-in could not be completed. Try again.</p>}
      </> : <p className="migration-notice">Sign-in is currently unavailable.</p>}
    </div></section>
  </main>;
}
