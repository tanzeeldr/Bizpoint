'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

type AuthMode = 'signin' | 'signup' | 'reset' | 'verify' | 'recover';

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function changeMode(next: AuthMode) {
    setMode(next); setError(''); setMessage(''); setToken('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          router.replace('/onboarding'); router.refresh();
        } else {
          setMode('verify');
          setMessage('A verification code has been sent to your email. Enter it below to activate your account.');
        }
      } else if (mode === 'verify') {
        const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'signup' });
        if (error) throw error;
        router.replace('/onboarding'); router.refresh();
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (error) throw error;
        setMode('recover');
        setMessage('If an account exists for this email, a password recovery code has been sent.');
      } else if (mode === 'recover') {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          email: email.trim(), token: token.trim(), type: 'recovery',
        });
        if (verifyError) throw verifyError;
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setMode('signin'); setPassword(''); setToken('');
        setMessage('Your password has been updated. Sign in with your new password.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        const nextPath = new URLSearchParams(window.location.search).get('next');
        router.replace(nextPath?.startsWith('/') ? nextPath : '/onboarding');
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  async function resendCode() {
    setBusy(true); setError(''); setMessage('');
    try {
      const supabase = createClient();
      const { error } = mode === 'recover'
        ? await supabase.auth.resetPasswordForEmail(email.trim())
        : await supabase.auth.resend({ type: 'signup', email: email.trim() });
      if (error) throw error;
      setMessage('A new code has been requested. Check your inbox.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resend the code.');
    } finally { setBusy(false); }
  }

  const title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : mode === 'verify' ? 'Verify your email' : mode === 'recover' ? 'Choose a new password' : 'Welcome back';
  const needsCode = mode === 'verify' || mode === 'recover';
  return <main className="auth-shell">
    <section className="auth-brand">
      <div className="auth-brand-mark">B<span>.</span></div>
      <div className="auth-brand-copy"><span>BizPoint</span><p>Clarity for every business decision.</p></div>
      <div className="auth-brand-foot">BUSINESS PERFORMANCE · PLANNING · INSIGHT</div>
    </section>
    <section className="auth-main">
      <div className="auth-card">
        <div className="auth-mobile-logo">BizPoint<span>.</span></div>
        <div className="auth-kicker">{mode === 'signup' ? 'GET STARTED' : mode === 'reset' || mode === 'recover' ? 'ACCOUNT RECOVERY' : mode === 'verify' ? 'EMAIL VERIFICATION' : 'YOUR WORKSPACE'}</div>
        <h1>{title}</h1>
        <p className="auth-intro">{mode === 'signup' ? 'Set up your account to start building your workspace.' : mode === 'reset' ? 'Enter your email and we’ll send a secure recovery code.' : mode === 'verify' ? `Enter the verification code sent to ${email}.` : mode === 'recover' ? 'Enter the recovery code from your email and choose a new password.' : 'Sign in to continue to your business workspace.'}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Full name<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" maxLength={120} required /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" required /></label>
          {needsCode && <label>Recovery code<input inputMode="numeric" autoComplete="one-time-code" value={token} onChange={e=>setToken(e.target.value)} placeholder="Enter your email code" required /></label>}
          {(mode === 'signin' || mode === 'signup' || mode === 'recover') && <label>{mode === 'recover' ? 'New password' : 'Password'}<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>}
          {mode === 'signin' && <button type="button" className="auth-text-button forgot" onClick={()=>changeMode('reset')}>Forgot password?</button>}
          {error && <div className="auth-alert error">{error}</div>}
          {message && <div className="auth-alert success">{message}</div>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send recovery code' : mode === 'verify' ? 'Verify email' : mode === 'recover' ? 'Update password' : 'Sign in'} <span>→</span></button>
        </form>
        {needsCode && <button type="button" className="auth-text-button" onClick={resendCode} disabled={busy}>Resend code</button>}
        <div className="auth-switch">{mode === 'signup' ? 'Already have an account?' : mode === 'reset' || mode === 'verify' || mode === 'recover' ? 'Back to sign in?' : 'New to BizPoint?'} <button type="button" className="auth-text-button" onClick={()=>changeMode(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signup' || mode === 'reset' || mode === 'verify' || mode === 'recover' ? 'Sign in' : 'Create an account'}</button></div>
        <div className="auth-legal">By continuing, you agree to use BizPoint responsibly and keep your account credentials secure.</div>
      </div>
    </section>
  </main>;
}
