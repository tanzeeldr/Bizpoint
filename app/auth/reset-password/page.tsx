'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message);
    else { setDone(true); setTimeout(() => router.replace('/'), 1200); }
  }

  return <main className="auth-shell"><section className="auth-brand"><div className="auth-brand-mark">B<span>.</span></div><div className="auth-brand-copy"><span>BizPoint</span><p>Clarity for every business decision.</p></div><div className="auth-brand-foot">BUSINESS PERFORMANCE · PLANNING · INSIGHT</div></section><section className="auth-main"><div className="auth-card"><div className="auth-kicker">ACCOUNT SECURITY</div><h1>Choose a new password</h1><p className="auth-intro">Create a new password for your BizPoint account.</p><form onSubmit={submit}><label>New password<input type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required /></label>{error && <div className="auth-alert error">{error}</div>}{done && <div className="auth-alert success">Password updated. Redirecting…</div>}<button className="auth-submit" disabled={busy || done}>{busy ? 'Updating…' : 'Update password'} <span>→</span></button></form></div></section></main>;
}
