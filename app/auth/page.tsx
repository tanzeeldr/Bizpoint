'use client';

import { FormEvent, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

type AuthMode = 'signin' | 'signup' | 'reset' | 'verify';

export default function AuthPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) throw error;
        if (data.session) router.replace('/onboarding');
        else {
          setMode('verify');
          setMessage('We sent a verification code to your email. Enter it below to activate your account.');
        }
      } else if (mode === 'verify') {
        const { error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
        if (error) throw error;
        router.replace('/onboarding');
        router.refresh();
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
        });
        if (error) throw error;
        setMessage('If an account exists for this email, a password reset link has been sent.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(params.get('next') || '/onboarding');
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  const title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : mode === 'verify' ? 'Verify your email' : 'Welcome back';
  return <main className="auth-shell">
    <section className="auth-brand">
      <div className="auth-brand-mark">B<span>.</span></div>
      <div className="auth-brand-copy"><span>BizPoint</span><p>Clarity for every business decision.</p></div>
      <div className="auth-brand-foot">BUSINESS PERFORMANCE · PLANNING · INSIGHT</div>
    </section>
    <section className="auth-main">
      <div className="auth-card">
        <div className="auth-mobile-logo">BizPoint<span>.</span></div>
        <div className="auth-kicker">{mode === 'signup' ? 'GET STARTED' : mode === 'reset' ? 'ACCOUNT RECOVERY' : mode === 'verify' ? 'EMAIL VERIFICATION' : 'YOUR WORKSPACE'}</div>
        <h1>{title}</h1>
        <p className="auth-intro">{mode === 'signup' ? 'Set up your account to start building your workspace.' : mode === 'reset' ? 'Enter your email and we’ll send you a secure reset link.' : mode === 'verify' ? `Enter the verification code sent to ${email}.` : 'Sign in to continue to your business workspace.'}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Full name<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required /></label>}
          {mode !== 'verify' && <label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" required /></label>}
          {mode === 'verify' && <label>Verification code<input inputMode="numeric" autoComplete="one-time-code" value={token} onChange={e=>setToken(e.target.value)} placeholder="Enter the code from your email" required /></label>}
          {mode !== 'reset' && mode !== 'verify' && <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>}
          {mode === 'signin' && <button type="button" className="auth-text-button forgot" onClick={()=>{setMode('reset');setError('');setMessage('');}}>Forgot password?</button>}
          {error && <div className="auth-alert error">{error}</div>}
          {message && <div className="auth-alert success">{message}</div>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'verify' ? 'Verify email' : 'Sign in'} <span>→</span></button>
        </form>
        <div className="auth-switch">{mode === 'signup' ? 'Already have an account?' : mode === 'reset' || mode === 'verify' ? 'Back to sign in?' : 'New to BizPoint?'} <button className="auth-text-button" onClick={()=>{setMode('signin');setError('');setMessage('');setToken('');}}>{mode === 'signup' || mode === 'reset' || mode === 'verify' ? 'Sign in' : 'Create an account'}</button></div>
        <div className="auth-legal">By continuing, you agree to use BizPoint responsibly and keep your account credentials secure.</div>
      </div>
    </section>
  </main>;
}
