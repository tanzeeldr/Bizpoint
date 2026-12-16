'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, Building2 } from 'lucide-react';

export default function SignUpPage() {
  const [showPassword, setShowPassword] = useState(false);
  return <main className="auth-page">
    <div className="auth-orb auth-orb-one" /><div className="auth-orb auth-orb-two" />
    <div className="auth-top"><Link href="/" className="auth-brand"><span className="auth-brand-mark">b</span><span>biz<span>point</span></span></Link><span className="auth-top-note">A clearer way to run your business.</span></div>
    <section className="auth-layout auth-layout-signup">
      <div className="auth-story"><div className="auth-kicker">START WITH CLARITY</div><h1>Your next<br/><span>chapter starts here.</span></h1><p>Create your workspace and bring your business performance, planning and financial insights together.</p>
        <div className="auth-feature-list"><div><i>01</i><span><b>One connected workspace</b><small>Keep your business essentials organised.</small></span></div><div><i>02</i><span><b>Insights that make sense</b><small>See the story behind your numbers.</small></span></div><div><i>03</i><span><b>Room to grow</b><small>Build a stronger foundation for decisions.</small></span></div></div>
        <div className="auth-story-foot">YOUR BUSINESS. YOUR NUMBERS. YOUR NEXT MOVE.</div>
      </div>
      <div className="auth-card"><div className="auth-card-head"><div className="auth-card-icon"><Building2 size={19}/></div><div className="auth-eyebrow">GET STARTED</div><h2>Create your account</h2><p>Set up your BizPoint access in a few steps.</p></div>
        <form className="auth-form" onSubmit={e=>e.preventDefault()}>
          <label>Full name<span className="auth-input"><UserRound size={16}/><input type="text" placeholder="Your full name" required /></span></label>
          <label>Work email<span className="auth-input"><Mail size={16}/><input type="email" placeholder="you@company.com" required /></span></label>
          <label>Business name<span className="auth-input"><Building2 size={16}/><input type="text" placeholder="Your business name" required /></span></label>
          <label>Password<span className="auth-input"><LockKeyhole size={16}/><input type={showPassword?'text':'password'} placeholder="Create a password" minLength={8} required/><button type="button" aria-label="Toggle password visibility" onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>
          <label className="auth-check auth-terms"><input type="checkbox" required/> I agree to the <a href="#" onClick={e=>e.preventDefault()}>Terms of Service</a> and <a href="#" onClick={e=>e.preventDefault()}>Privacy Policy</a>.</label>
          <button className="auth-submit" type="submit">Create account <ArrowRight size={16}/></button>
        </form>
        <div className="auth-switch">Already have an account? <Link href="/sign-in">Sign in</Link></div>
        <div className="auth-legal">Your business information stays within your workspace.</div>
      </div>
    </section>
    <footer className="auth-footer"><span>© 2026 BizPoint</span><span>Business clarity, built around your numbers.</span></footer>
  </main>;
}
