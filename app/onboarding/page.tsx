'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('PKR');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await createClient().rpc('get_my_workspaces');
      if (active && !error && data?.length) router.replace('/');
    })();
    return () => { active = false; };
  }, [router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Your session has expired. Please sign in again.');
      const { error: rpcError } = await supabase.rpc('create_workspace_with_owner', {
        p_name: name, p_default_currency: currency, p_timezone: timezone,
      });
      if (rpcError) throw new Error(rpcError.message.includes('create_workspace_with_owner')
        ? 'Workspace setup is not ready yet. The database migration needs to be applied first.'
        : rpcError.message);
      router.replace('/');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create your workspace.');
    } finally { setBusy(false); }
  }

  return <main className="auth-shell">
    <section className="auth-brand"><div className="auth-brand-mark">B<span>.</span></div><div className="auth-brand-copy"><span>BizPoint</span><p>Clarity for every business decision.</p></div><div className="auth-brand-foot">BUSINESS PERFORMANCE · PLANNING · INSIGHT</div></section>
    <section className="auth-main"><div className="auth-card">
      <div className="auth-kicker">FIRST-TIME SETUP</div><h1>Create your workspace</h1>
      <p className="auth-intro">Start with your business workspace. You’ll become its Owner and can invite teammates later.</p>
      <form onSubmit={submit}>
        <label>Workspace / business name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Acme Trading" minLength={1} maxLength={120} required /></label>
        <label>Reporting currency<select value={currency} onChange={e=>setCurrency(e.target.value)}>{['PKR','USD','AED','SAR','GBP','EUR','INR'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Timezone<select value={timezone} onChange={e=>setTimezone(e.target.value)}>{['Asia/Karachi','Asia/Dubai','Asia/Riyadh','Europe/London','America/New_York','UTC'].map(v=><option key={v}>{v}</option>)}</select></label>
        {error && <div className="auth-alert error">{error}</div>}
        <button className="auth-submit" disabled={busy}>{busy ? 'Creating workspace…' : 'Create workspace'} <span>→</span></button>
      </form>
    </div></section>
  </main>;
}
